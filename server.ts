import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  AbjadValidationError,
  calculateAbjad,
  proposeArabicTranscription,
  runReferenceTests,
} from './shared/abjadEngine.ts';
import {
  evaluateCompatibility,
  INITIAL_COMPATIBILITY_RULES,
} from './shared/compatibilityEngine.ts';
import {
  ADMIN_PROFILE_DEFAULTS,
  createInitialStore,
  DEFAULT_APP_SETTINGS,
  INITIAL_ELEMENTS,
  ROLE_DEFINITIONS,
} from './shared/seedData.ts';
import type {
  AbjadLetter,
  AdminDashboardStats,
  AnalysisRecord,
  AppNotification,
  AppSettings,
  ArticleStatus,
  AuditLogEntry,
  CompatibilityRule,
  CompatibilityStatus,
  DashboardMetrics,
  DossierStatus,
  ElementCode,
  ElementCorrespondence,
  KnowledgeArticle,
  NotificationRecipient,
  NotificationType,
  PersonProfile,
  PrivacyRequest,
  PrivacyRequestType,
  PublicAppInfo,
  PublicDossier,
  QualityTestCase,
  SexOption,
  StoreSnapshot,
  SubscriptionDossier,
  SubscriptionType,
  TranscriptionStatus,
} from './shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

// Security: in-memory session store (no tokens persisted to client storage or plaintext files)
interface AdminSession {
  token: string;
  email: string;
  name: string;
  createdAt: number;
  lastActivity: number;
}

const SESSION_IDLE_MS = 20 * 60 * 1000; // 20 minutes inactivity timeout
const adminSessions = new Map<string, AdminSession>();

// Simple brute-force rate limiter in memory
const failedAttempts = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxAttempts: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || now > entry.resetAt) return true;
  return entry.count < maxAttempts;
}
function recordFailure(key: string, windowMs: number): void {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count += 1;
  }
}
function clearFailures(key: string): void {
  failedAttempts.delete(key);
}

// Scrypt password hashing & constant-time verification
function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecretHash(secret: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(secret, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function verifyPlainSecret(input: string, envSecret: string): boolean {
  const a = Buffer.from(input, 'utf-8');
  const b = Buffer.from(envSecret, 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function formatProperNoSpaces(raw: string): string {
  const words = raw
    .trim()
    .split(/[\s\-_'’]+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean);
  return words
    .map((w) => w.charAt(0).toLocaleUpperCase('fr-FR') + w.slice(1).toLocaleLowerCase('fr-FR'))
    .join('');
}

function buildUserPasswordBase(firstName: string, lastName: string): string {
  const combined = `${formatProperNoSpaces(firstName)}${formatProperNoSpaces(lastName)}`;
  return combined || 'Utilisateur';
}

function allocateUserPassword(
  store: StoreSnapshot,
  firstName: string,
  lastName: string
): { accessCode: string; passwordSuffix: string | null } {
  const base = buildUserPasswordBase(firstName, lastName);
  const baseKey = base.toLocaleLowerCase('fr-FR');
  if (!store.passwordCounters || typeof store.passwordCounters !== 'object') {
    store.passwordCounters = {};
  }
  const existingCount = store.subscriptions.filter(
    (d) =>
      buildUserPasswordBase(d.person1.firstName, d.person1.lastName).toLocaleLowerCase('fr-FR') ===
      baseKey
  ).length;
  const nextIndex = Math.max(existingCount, store.passwordCounters[baseKey] ?? 0);
  const passwordSuffix = nextIndex === 0 ? null : String(nextIndex - 1);
  const accessCode = passwordSuffix === null ? base : `${base}${passwordSuffix}`;
  store.passwordCounters[baseKey] = nextIndex + 1;
  return { accessCode, passwordSuffix };
}

function verifyDossierAccessCode(rawInput: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const trimmed = rawInput.trim();
  if (!trimmed) return false;
  const compact = trimmed.replace(/\s+/g, '');
  if (verifySecretHash(compact, storedHash)) return true;
  if (verifySecretHash(compact.toLocaleLowerCase('fr-FR'), storedHash)) return true;
  if (verifySecretHash(compact.toUpperCase(), storedHash)) return true;
  return verifySecretHash(trimmed, storedHash);
}

function createNotification(
  store: StoreSnapshot,
  recipient: NotificationRecipient,
  dossierId: string,
  type: NotificationType,
  title: string,
  message: string
): AppNotification {
  if (!Array.isArray(store.notifications)) {
    store.notifications = [];
  }
  const notif: AppNotification = {
    id: `NTF-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
    recipient,
    dossierId,
    type,
    title: title.slice(0, 140),
    message: message.slice(0, 500),
    read: false,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(notif);
  if (store.notifications.length > 500) {
    store.notifications.length = 500;
  }
  return notif;
}

function getUserNotifications(store: StoreSnapshot, dossierId: string): {
  notifications: AppNotification[];
  unreadCount: number;
} {
  const list = (store.notifications || [])
    .filter((n) => n.recipient === 'USER' && n.dossierId === dossierId)
    .slice(0, 50);
  return {
    notifications: list,
    unreadCount: list.filter((n) => !n.read).length,
  };
}

function getAdminNotifications(store: StoreSnapshot): {
  notifications: AppNotification[];
  unreadCount: number;
} {
  const list = (store.notifications || [])
    .filter((n) => n.recipient === 'SUPER_ADMIN')
    .slice(0, 100);
  return {
    notifications: list,
    unreadCount: list.filter((n) => !n.read).length,
  };
}

function stripSensitiveDossier(d: SubscriptionDossier): PublicDossier {
  const { accessCodeHash: _omitted, ...safe } = d;
  return safe;
}

function normalizePhoneDigits(raw: unknown): string {
  return String(raw || '').replace(/\D/g, '');
}

function getAccessRemainingSeconds(d: SubscriptionDossier): number {
  if (d.suspended) return 0;
  const expiresMs = Date.parse(d.accessExpiresAt);
  if (!Number.isFinite(expiresMs)) return 0;
  return Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
}

function isAccessActive(d: SubscriptionDossier): boolean {
  return getAccessRemainingSeconds(d) > 0;
}

function buildPublicAppInfo(store: StoreSnapshot): PublicAppInfo {
  const s = store.appSettings || DEFAULT_APP_SETTINGS;
  return {
    adminName: store.adminAuth.name,
    officialPhone: s.officialPhone,
    whatsappPhone: s.whatsappPhone || DEFAULT_APP_SETTINGS.whatsappPhone,
    waveEnabled: s.waveEnabled,
    address: s.address,
    serviceZones: Array.isArray(s.serviceZones) ? s.serviceZones : [...DEFAULT_APP_SETTINGS.serviceZones],
    renewalFeeFcfa: s.renewalFeeFcfa,
    trialDurationHours: s.trialDurationHours,
    renewalDurationHours: s.renewalDurationHours,
  };
}

function maskDossierForSubscriber(d: SubscriptionDossier, accessActive: boolean): PublicDossier {
  const safe = stripSensitiveDossier(d);
  const released =
    d.status === 'RESULTAT_VALIDE' ||
    d.status === 'RESULTAT_PRET' ||
    d.status === 'RESULTAT_TRANSMIS';
  const effectivePaymentStatus =
    !accessActive && d.paymentStatus !== 'PAIEMENT_EN_ATTENTE' ? 'EXPIRE' : d.paymentStatus;
  if (!released || !accessActive) {
    return {
      ...safe,
      paymentStatus: effectivePaymentStatus,
      adminNotes: '',
      compatibility: null,
      person1: {
        ...safe.person1,
        calculation: null,
      },
      person2: safe.person2
        ? {
            ...safe.person2,
            calculation: null,
          }
        : null,
    };
  }
  const sanitizePersonForSubscriber = (p: PublicDossier['person1']): PublicDossier['person1'] => ({
    ...p,
    transcriptionMethod: '',
    calculation: p.calculation
      ? {
          ...p.calculation,
          abjadVersion: '',
          letters: [],
          normalizationSteps: [],
          formulaText: '',
          quotient: 0,
          remainder: 0,
        }
      : null,
  });

  return {
    ...safe,
    abjadVersion: '',
    compatibilityRulesVersion: '',
    paymentStatus: effectivePaymentStatus,
    person1: sanitizePersonForSubscriber(safe.person1),
    person2: safe.person2 ? sanitizePersonForSubscriber(safe.person2) : null,
    compatibility: safe.compatibility
      ? {
          ...safe.compatibility,
          rulesVersion: '',
        }
      : null,
  };
}

function sanitizeServiceZones(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_APP_SETTINGS.serviceZones];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = String(item || '').trim().slice(0, 60);
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      out.push(clean);
    }
  }
  return out.slice(0, 50);
}

function sanitizeAppSettings(raw: Partial<AppSettings> | undefined): AppSettings {
  const base = DEFAULT_APP_SETTINGS;
  const fee = Number(raw?.renewalFeeFcfa);
  const trialH = Number(raw?.trialDurationHours);
  const renewH = Number(raw?.renewalDurationHours);
  return {
    officialPhone:
      typeof raw?.officialPhone === 'string' && sanitizePhone(raw.officialPhone)
        ? sanitizePhone(raw.officialPhone)
        : base.officialPhone,
    whatsappPhone:
      typeof raw?.whatsappPhone === 'string' && sanitizePhone(raw.whatsappPhone)
        ? sanitizePhone(raw.whatsappPhone)
        : base.whatsappPhone,
    waveEnabled: typeof raw?.waveEnabled === 'boolean' ? raw.waveEnabled : base.waveEnabled,
    address:
      typeof raw?.address === 'string' && raw.address.trim()
        ? raw.address.trim().slice(0, 120)
        : base.address,
    serviceZones:
      Array.isArray(raw?.serviceZones) && raw.serviceZones.length > 0
        ? sanitizeServiceZones(raw.serviceZones)
        : [...base.serviceZones],
    renewalFeeFcfa:
      Number.isFinite(fee) && fee >= 0 && fee <= 1_000_000 ? Math.round(fee) : base.renewalFeeFcfa,
    trialDurationHours:
      Number.isFinite(trialH) && trialH >= 1 && trialH <= 720 ? Math.round(trialH) : base.trialDurationHours,
    renewalDurationHours:
      Number.isFinite(renewH) && renewH >= 1 && renewH <= 8760
        ? Math.round(renewH)
        : base.renewalDurationHours,
  };
}

function migrateStoreIfNeeded(raw: Partial<StoreSnapshot>): StoreSnapshot {
  const base = createInitialStore();
  const isUpgradingFromOldDefaults =
    raw.schemaVersion !== '2.1.0' &&
    raw.schemaVersion !== '2.2.0' &&
    raw.schemaVersion !== '2.3.0' &&
    raw.schemaVersion !== '2.4.0' &&
    raw.schemaVersion !== '2.5.0';
  const isUpgradingTo220 =
    raw.schemaVersion !== '2.2.0' &&
    raw.schemaVersion !== '2.3.0' &&
    raw.schemaVersion !== '2.4.0' &&
    raw.schemaVersion !== '2.5.0';
  const isUpgradingTo250 = raw.schemaVersion !== '2.5.0';
  const rawWhatsapp = raw.adminAuth?.whatsapp || ADMIN_PROFILE_DEFAULTS.whatsapp;
  const rawAddress = raw.adminAuth?.address || ADMIN_PROFILE_DEFAULTS.address;

  const migratedAddress =
    isUpgradingFromOldDefaults && rawAddress.trim().toLowerCase() === 'casamance, bindjona'
      ? ADMIN_PROFILE_DEFAULTS.address
      : rawAddress;

  const appSettings = sanitizeAppSettings(raw.appSettings);
  if (isUpgradingFromOldDefaults && !raw.appSettings) {
    appSettings.officialPhone = DEFAULT_APP_SETTINGS.officialPhone;
    appSettings.address = migratedAddress;
  }
  if (isUpgradingTo250) {
    appSettings.officialPhone = DEFAULT_APP_SETTINGS.officialPhone;
    appSettings.whatsappPhone = DEFAULT_APP_SETTINGS.officialPhone;
  }
  const migratedWhatsapp = isUpgradingTo250
    ? DEFAULT_APP_SETTINGS.officialPhone
    : rawWhatsapp;
  // Upgrade old default 24h paid renewal duration to 7 days (168h)
  if (isUpgradingTo220 && appSettings.renewalDurationHours === 24) {
    appSettings.renewalDurationHours = 168;
  }

  const migratedSubscriptions: SubscriptionDossier[] = Array.isArray(raw.subscriptions)
    ? raw.subscriptions.map((d) => {
        const createdMs = Date.parse(d.createdAt || '') || Date.now();
        const trialHours =
          typeof d.accessGrantedHours === 'number' && d.accessGrantedHours > 0
            ? d.accessGrantedHours
            : appSettings.trialDurationHours;
        const accessExpiresAt =
          typeof d.accessExpiresAt === 'string' && Number.isFinite(Date.parse(d.accessExpiresAt))
            ? d.accessExpiresAt
            : new Date(createdMs + trialHours * 3600_000).toISOString();
        return {
          ...d,
          paymentStatus: d.paymentStatus || 'ESSAI_24H',
          accessExpiresAt,
          accessGrantedHours: trialHours,
          renewalRequest: d.renewalRequest ?? null,
          renewedAt: d.renewedAt ?? null,
          renewedCount: typeof d.renewedCount === 'number' ? d.renewedCount : 0,
        };
      })
    : [];

  const migratedCounters: Record<string, number> =
    raw.passwordCounters && typeof raw.passwordCounters === 'object'
      ? { ...raw.passwordCounters }
      : {};
  for (const d of migratedSubscriptions) {
    const k = buildUserPasswordBase(d.person1.firstName, d.person1.lastName).toLocaleLowerCase('fr-FR');
    migratedCounters[k] = Math.max(migratedCounters[k] ?? 0, 0);
  }

  const upgraded: StoreSnapshot = {
    schemaVersion: '2.5.0',
    exportedAt: raw.exportedAt || new Date().toISOString(),
    abjadVersions:
      Array.isArray(raw.abjadVersions) && raw.abjadVersions.length > 0
        ? raw.abjadVersions
        : base.abjadVersions,
    elements:
      Array.isArray(raw.elements) && raw.elements.length === 4
        ? raw.elements
        : INITIAL_ELEMENTS,
    compatibilityRules:
      Array.isArray(raw.compatibilityRules) && raw.compatibilityRules.length > 0
        ? raw.compatibilityRules
        : INITIAL_COMPATIBILITY_RULES,
    compatibilityRulesVersion: raw.compatibilityRulesVersion || 'compat-v1',
    appSettings,
    subscriptions: migratedSubscriptions,
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    passwordCounters: migratedCounters,
    privacyRequests: Array.isArray(raw.privacyRequests) ? raw.privacyRequests : [],
    adminAuth: raw.adminAuth?.email
      ? {
          email: raw.adminAuth.email,
          name: raw.adminAuth.name || ADMIN_PROFILE_DEFAULTS.name,
          whatsapp: migratedWhatsapp,
          address: migratedAddress,
          passwordHash: raw.adminAuth.passwordHash ?? null,
          updatedAt: raw.adminAuth.updatedAt ?? null,
        }
      : { ...ADMIN_PROFILE_DEFAULTS },
    analyses: Array.isArray(raw.analyses) ? raw.analyses : base.analyses,
    articles: Array.isArray(raw.articles) ? raw.articles : base.articles,
    users: Array.isArray(raw.users) ? raw.users : base.users,
    auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : base.auditLogs,
    nextAnalysisSeq:
      typeof raw.nextAnalysisSeq === 'number' ? raw.nextAnalysisSeq : base.nextAnalysisSeq,
    nextDossierSeq:
      typeof raw.nextDossierSeq === 'number' ? raw.nextDossierSeq : 1,
  };

  // Non-destructive update of default v1 element colors to updated v2 specification
  if (raw.schemaVersion !== '2.0.0' && raw.schemaVersion !== '2.1.0') {
    upgraded.elements = upgraded.elements.map((el) => {
      if (el.version === 'elements-v1') {
        const nextDef = INITIAL_ELEMENTS.find((d) => d.code === el.code);
        if (nextDef) {
          return {
            ...el,
            colors: nextDef.colors,
            version: 'elements-v2',
            referenceNote: nextDef.referenceNote,
            updatedAt: new Date().toISOString(),
          };
        }
      }
      return el;
    });
  }

  return upgraded;
}

function ensureStore(): StoreSnapshot {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialStore();
    saveStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreSnapshot>;
    const migrated = migrateStoreIfNeeded(parsed);
    if (parsed.schemaVersion !== '2.5.0') {
      saveStore(migrated);
    }
    return migrated;
  } catch {
    const fallback = createInitialStore();
    saveStore(fallback);
    return fallback;
  }
}

function saveStore(store: StoreSnapshot): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function appendAudit(
  store: StoreSnapshot,
  actorName: string,
  actorRole: AuditLogEntry['actorRole'],
  action: string,
  module: string,
  oldValue: string,
  newValue: string,
  result: AuditLogEntry['result'],
  reason: string
): void {
  const nextNum = store.auditLogs.length + 1;
  store.auditLogs.unshift({
    id: `AUD-${String(nextNum).padStart(4, '0')}`,
    timestamp: new Date().toISOString(),
    actorName,
    actorRole,
    action,
    module,
    oldValue,
    newValue,
    result,
    reason,
  });
}

function getActiveVersion(store: StoreSnapshot) {
  return store.abjadVersions.find((v) => v.isActive) || store.abjadVersions[0];
}

function formatAnalysisId(seq: number): string {
  const year = new Date().getFullYear();
  return `SPM-${year}-${String(seq).padStart(6, '0')}`;
}

function formatDossierId(seq: number): string {
  const year = new Date().getFullYear();
  return `DOS-${year}-${String(seq).padStart(6, '0')}`;
}

function sanitizeSex(raw: unknown): SexOption {
  const s = String(raw || '').toUpperCase();
  if (s === 'HOMME' || s === 'FEMME') return s;
  return 'NON_PRECISE';
}

function sanitizePhone(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/[^\d+\s()-]/g, '')
    .slice(0, 32);
}

function buildPersonProfile(input: {
  lastName: string;
  firstName: string;
  sex: unknown;
  whatsapp?: unknown;
  email?: unknown;
  country?: unknown;
  city?: unknown;
  pronunciationNote?: unknown;
  arabicText?: unknown;
}): PersonProfile {
  const firstName = String(input.firstName || '').trim().slice(0, 80);
  const lastName = String(input.lastName || '').trim().slice(0, 80);
  const manualArabic = String(input.arabicText || '').trim().slice(0, 120);
  const prop = proposeArabicTranscription(firstName);
  const proposedArabic = prop.primary || '';

  return {
    lastName,
    firstName,
    sex: sanitizeSex(input.sex),
    whatsapp: sanitizePhone(input.whatsapp),
    email: String(input.email || '').trim().slice(0, 120),
    country: String(input.country || '').trim().slice(0, 80),
    city: String(input.city || '').trim().slice(0, 80),
    pronunciationNote: String(input.pronunciationNote || '').trim().slice(0, 240),
    proposedArabic,
    arabicText: manualArabic || proposedArabic,
    transcriptionMethod: manualArabic
      ? 'Saisie arabe fournie par le souscripteur (à valider)'
      : prop.source === 'dictionnaire'
        ? 'Proposition lexique de référence (à valider)'
        : 'Approximation phonétique (à vérifier par Seydina Fall)',
    transcriptionSource: manualArabic ? 'manuelle' : prop.source,
    transcriptionStatus: 'PROPOSEE',
    validatedBy: null,
    calculation: null,
  };
}

function getAdminTokenFromReq(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

function getValidAdminSession(req: express.Request): AdminSession | null {
  const token = getAdminTokenFromReq(req);
  if (!token) return null;
  const session = adminSessions.get(token);
  if (!session) return null;
  const now = Date.now();
  if (now - session.lastActivity > SESSION_IDLE_MS) {
    adminSessions.delete(token);
    return null;
  }
  session.lastActivity = now;
  return session;
}

function isStrongPassword(pw: string): boolean {
  return pw.length >= 10 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
}

function buildCompatibilityTests(store: StoreSnapshot): QualityTestCase[] {
  const rules = store.compatibilityRules;
  const ver = store.compatibilityRulesVersion;
  const checks: QualityTestCase[] = [];

  const ff = evaluateCompatibility('FEU', 'NON_PRECISE', 'FEU', 'NON_PRECISE', rules, ver);
  checks.push({
    id: 'compat-ff',
    category: 'Compatibilité',
    title: 'Feu + Feu classé « Compatible avec forte vigilance »',
    input: 'FEU + FEU',
    expected: 'COMPATIBLE_VIGILANCE',
    actual: ff.status,
    passed: ff.status === 'COMPATIBLE_VIGILANCE',
    note: 'Prioritaire sur la catégorie générale Compatible.',
  });

  const fe = evaluateCompatibility('FEU', 'HOMME', 'EAU', 'FEMME', rules, ver);
  const ef = evaluateCompatibility('EAU', 'HOMME', 'FEU', 'FEMME', rules, ver);
  checks.push({
    id: 'compat-fe-sym',
    category: 'Compatibilité',
    title: 'Feu + Eau non compatible (symétrique)',
    input: 'FEU + EAU / EAU + FEU',
    expected: 'NON_COMPATIBLE / NON_COMPATIBLE',
    actual: `${fe.status} / ${ef.status}`,
    passed: fe.status === 'NON_COMPATIBLE' && ef.status === 'NON_COMPATIBLE',
  });

  const te = evaluateCompatibility('TERRE', 'HOMME', 'EAU', 'FEMME', rules, ver);
  checks.push({
    id: 'compat-te-gender',
    category: 'Compatibilité',
    title: 'Terre (homme) + Eau (femme) : précision avantageuse',
    input: 'TERRE (H) + EAU (F)',
    expected: 'COMPATIBLE + précision homme Terre',
    actual: `${te.status} (${te.genderPrecision ? 'précision active' : 'absente'})`,
    passed: te.status === 'COMPATIBLE' && Boolean(te.genderPrecision?.includes('plus avantageuse')),
  });

  const teNoSex = evaluateCompatibility('TERRE', 'NON_PRECISE', 'EAU', 'NON_PRECISE', rules, ver);
  checks.push({
    id: 'compat-no-sex-infer',
    category: 'Sécurité',
    title: 'Aucune déduction du sexe à partir du prénom',
    input: 'TERRE + EAU (sexe non précisé)',
    expected: 'Mention explicite sans déduction',
    actual: teNoSex.genderPrecision?.includes('aucune déduction') ? 'OK' : 'Manquante',
    passed: Boolean(teNoSex.genderPrecision?.includes('aucune déduction')),
  });

  const fa = evaluateCompatibility('FEU', 'NON_PRECISE', 'AIR', 'NON_PRECISE', rules, ver);
  checks.push({
    id: 'compat-unconfigured',
    category: 'Compatibilité',
    title: 'Association absente marquée « Non configuré »',
    input: 'FEU + AIR',
    expected: 'NON_CONFIGURE',
    actual: fa.status,
    passed: fa.status === 'NON_CONFIGURE',
  });

  return checks;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  // Basic security headers for API responses
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const store = ensureStore();

  const requireAdmin: express.RequestHandler = (req, res, next) => {
    const session = getValidAdminSession(req);
    if (!session) {
      res.status(401).json({
        error: 'Accès privé réservé à Seydina Fall. Veuillez vous connecter.',
      });
      return;
    }
    (req as express.Request & { adminSession?: AdminSession }).adminSession = session;
    next();
  };

  const api = express.Router();

  // --- Public Health & Reference ---
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Sunu Poids Mystique API', version: '2.5.0' });
  });

  api.get('/public/info', (_req, res) => {
    res.json(buildPublicAppInfo(store));
  });

  // Lightweight live preview for subscription form (no admin data or collision counts leaked)
  api.post('/public/preview-transcription', (req, res) => {
    const firstName = String(req.body?.firstName || '').trim().slice(0, 80);
    const lastName = String(req.body?.lastName || '').trim().slice(0, 80);
    const prop = firstName ? proposeArabicTranscription(firstName) : { primary: '', source: 'phonetique' as const };
    const passwordPreview = firstName || lastName ? buildUserPasswordBase(firstName, lastName) : '';
    res.json({
      proposedArabic: prop.primary || '',
      passwordPreview,
    });
  });

  // --- Super Admin Only: Roles, Compatibility Rules & Pedagogical Dashboard ---
  api.get('/roles', requireAdmin, (_req, res) => {
    res.json({ roles: Object.values(ROLE_DEFINITIONS) });
  });

  api.get('/compatibility/rules', requireAdmin, (_req, res) => {
    res.json({
      version: store.compatibilityRulesVersion,
      rules: store.compatibilityRules.filter((r) => r.active),
    });
  });

  api.get('/dashboard', requireAdmin, (_req, res) => {
    // Public pedagogical stats only — never exposes personal dossiers or identities
    const active = store.analyses.filter((a) => !a.deleted);
    const todayStr = new Date().toISOString().slice(0, 10);
    const monthStr = new Date().toISOString().slice(0, 7);

    const byElement: Record<ElementCode, number> = {
      TERRE: 0,
      FEU: 0,
      AIR: 0,
      EAU: 0,
    };
    let analysesToday = 0;
    let analysesThisMonth = 0;
    let validatedTranscriptions = 0;
    const dayCounts = new Map<string, number>();

    for (const a of active) {
      byElement[a.element.code] = (byElement[a.element.code] || 0) + 1;
      const d = a.createdAt.slice(0, 10);
      if (d === todayStr) analysesToday++;
      if (a.createdAt.slice(0, 7) === monthStr) analysesThisMonth++;
      if (a.transcriptionStatus === 'VALIDEE') validatedTranscriptions++;
      dayCounts.set(d, (dayCounts.get(d) || 0) + 1);
    }

    const recentActivity: { date: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      recentActivity.push({ date: key, count: dayCounts.get(key) || 0 });
    }

    const metrics: DashboardMetrics = {
      totalUsers: store.users.length,
      activeUsers: store.users.filter((u) => u.active).length,
      totalAnalyses: active.length,
      analysesToday,
      analysesThisMonth,
      validatedTranscriptions,
      publishedArticles: store.articles.filter((a) => a.status === 'PUBLIE').length,
      totalArticles: store.articles.length,
      abjadVersionsCount: store.abjadVersions.length,
      auditEventsCount: store.auditLogs.length,
      activeVersion: getActiveVersion(store).version,
      byElement,
      recentActivity,
    };

    res.json(metrics);
  });

  // --- Admin Auth (Exclusive to Seydina Fall: fallfatima001@gmail.com) ---
  api.get('/admin/auth/status', (req, res) => {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    const hasLocalHash = Boolean(store.adminAuth.passwordHash);
    const configured = hasLocalHash || Boolean(envPass);
    const session = getValidAdminSession(req);
    if (!session) {
      res.json({
        configured,
        authenticated: false,
        adminName: store.adminAuth.name,
        sessionIdleMinutes: Math.round(SESSION_IDLE_MS / 60000),
      });
      return;
    }
    res.json({
      configured,
      envManaged: Boolean(envPass) && !hasLocalHash,
      envVarDetected: Boolean(envPass),
      hasLocalHash,
      authenticated: true,
      adminName: store.adminAuth.name,
      adminEmail: store.adminAuth.email,
      whatsapp: store.adminAuth.whatsapp,
      address: store.adminAuth.address,
      sessionIdleMinutes: Math.round(SESSION_IDLE_MS / 60000),
    });
  });

  // One-time bootstrap claim when ADMIN_PASSCODE is unset and no hash saved yet
  api.post('/admin/auth/claim', (req, res) => {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPass || store.adminAuth.passwordHash) {
      res.status(409).json({
        error: 'Le mot de passe administrateur est déjà configuré.',
      });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const confirmPassword = String(req.body?.confirmPassword || '');

    if (email !== store.adminAuth.email.toLowerCase()) {
      res.status(403).json({
        error: 'Seul l’identifiant administrateur principal autorisé peut initialiser cet espace.',
      });
      return;
    }
    if (!isStrongPassword(password)) {
      res.status(400).json({
        error: 'Choisissez un mot de passe robuste (au moins 10 caractères, lettres et chiffres).',
      });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Les deux mots de passe ne correspondent pas.' });
      return;
    }

    store.adminAuth.passwordHash = hashSecret(password);
    store.adminAuth.updatedAt = new Date().toISOString();

    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    adminSessions.set(token, {
      token,
      email: store.adminAuth.email,
      name: store.adminAuth.name,
      createdAt: now,
      lastActivity: now,
    });

    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'INITIALISATION_ACCES_ADMIN',
      'Sécurité',
      'Non configuré',
      'Mot de passe haché enregistré',
      'SUCCES',
      'Configuration initiale sécurisée de l’espace privé de Seydina Fall.'
    );
    saveStore(store);

    res.status(201).json({
      token,
      admin: {
        name: store.adminAuth.name,
        email: store.adminAuth.email,
        whatsapp: store.adminAuth.whatsapp,
        address: store.adminAuth.address,
      },
    });
  });

  api.post('/admin/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    const rlKey = `admin-login:${ip}`;
    if (!checkRateLimit(rlKey, 5, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'Trop de tentatives échouées. Patientez 15 minutes avant de réessayer.',
      });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    const configured = Boolean(envPass) || Boolean(store.adminAuth.passwordHash);
    if (!configured) {
      res.status(409).json({
        error: 'Le mot de passe administrateur doit d’abord être initialisé.',
      });
      return;
    }

    const emailMatch = email === store.adminAuth.email.toLowerCase();
    // Local rotated scrypt hash takes precedence once set; ADMIN_PASSCODE serves as bootstrap/fallback
    const passOk = store.adminAuth.passwordHash
      ? verifySecretHash(password, store.adminAuth.passwordHash)
      : Boolean(envPass) && verifyPlainSecret(password, envPass);

    if (!emailMatch || !passOk) {
      recordFailure(rlKey, 15 * 60 * 1000);
      appendAudit(
        store,
        email || 'Inconnu',
        'USER',
        'CONNEXION_ADMIN_REFUSEE',
        'Sécurité',
        '—',
        'Identifiants invalides',
        'REFUSE',
        'Tentative d’accès refusée à l’espace privé.'
      );
      saveStore(store);
      res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
      return;
    }

    clearFailures(rlKey);
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    adminSessions.set(token, {
      token,
      email: store.adminAuth.email,
      name: store.adminAuth.name,
      createdAt: now,
      lastActivity: now,
    });

    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'CONNEXION_ADMIN',
      'Sécurité',
      '—',
      'Session privée ouverte',
      'SUCCES',
      'Authentification administrateur réussie.'
    );
    saveStore(store);

    res.json({
      token,
      admin: {
        name: store.adminAuth.name,
        email: store.adminAuth.email,
        whatsapp: store.adminAuth.whatsapp,
        address: store.adminAuth.address,
      },
    });
  });

  api.post('/admin/auth/logout', (req, res) => {
    const token = getAdminTokenFromReq(req);
    if (token) {
      adminSessions.delete(token);
      appendAudit(
        store,
        store.adminAuth.name,
        'SEYDINA_EXPERT',
        'DECONNEXION_ADMIN',
        'Sécurité',
        'Session active',
        'Session fermée',
        'SUCCES',
        'Déconnexion volontaire.'
      );
      saveStore(store);
    }
    res.json({ ok: true });
  });

  api.post('/admin/auth/change-password', requireAdmin, (req, res) => {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    const current = String(req.body?.currentPassword || '');
    const nextPw = String(req.body?.newPassword || '');
    const currentOk = store.adminAuth.passwordHash
      ? verifySecretHash(current, store.adminAuth.passwordHash)
      : Boolean(envPass) && verifyPlainSecret(current, envPass);
    if (!currentOk) {
      res.status(401).json({ error: 'Mot de passe actuel incorrect.' });
      return;
    }
    if (!isStrongPassword(nextPw)) {
      res.status(400).json({
        error: 'Le nouveau mot de passe doit contenir au moins 10 caractères, des lettres et des chiffres.',
      });
      return;
    }
    store.adminAuth.passwordHash = hashSecret(nextPw);
    store.adminAuth.updatedAt = new Date().toISOString();
    appendAudit(
      store,
      store.adminAuth.name,
      'SUPER_ADMIN',
      'CHANGEMENT_MOT_DE_PASSE',
      'Sécurité',
      'Ancien mot de passe',
      'Nouvelle empreinte scrypt enregistrée',
      'SUCCES',
      'Rotation du mot de passe super administrateur (ADMIN_PASSCODE) depuis Paramètres.'
    );
    saveStore(store);
    res.json({ updated: true });
  });

  // --- Public Subscriptions (Instant Self-Service Personal & Couple with 24h Access) ---
  api.post('/subscriptions', (req, res) => {
    const type: SubscriptionType =
      String(req.body?.type || '').toUpperCase() === 'COUPLE' ? 'COUPLE' : 'PERSONNELLE';
    const consentGiven = Boolean(req.body?.consentGiven);

    if (!consentGiven) {
      res.status(400).json({
        error: 'Veuillez accepter les conditions d’utilisation confidentielle avant de continuer.',
      });
      return;
    }

    const p1Input = req.body?.person1 || {};
    if (!String(p1Input.lastName || '').trim() || !String(p1Input.firstName || '').trim()) {
      res.status(400).json({
        error: 'Le nom et le prénom de la personne 1 sont obligatoires.',
      });
      return;
    }

    const p1Digits = normalizePhoneDigits(p1Input.whatsapp);
    const renewalInfo = buildPublicAppInfo(store);

    // Prevent endless free 24h trials on the exact same WhatsApp number after expiration
    if (p1Digits.length >= 8) {
      const expiredForPhone = store.subscriptions.find(
        (d) => normalizePhoneDigits(d.person1.whatsapp) === p1Digits && !isAccessActive(d)
      );
      if (expiredForPhone) {
        res.status(402).json({
          error: `Votre période gratuite de ${renewalInfo.trialDurationHours}h a déjà été utilisée avec ce numéro (${expiredForPhone.id}). Veuillez renouveler votre accès par Wave (${renewalInfo.renewalFeeFcfa} FCFA au ${renewalInfo.officialPhone}).`,
          code: 'RENEWAL_REQUIRED',
          existingDossierId: expiredForPhone.id,
          renewalInfo,
        });
        return;
      }
    }

    let person2: PersonProfile | null = null;
    if (type === 'COUPLE') {
      const p2Input = req.body?.person2 || {};
      if (!String(p2Input.lastName || '').trim() || !String(p2Input.firstName || '').trim()) {
        res.status(400).json({
          error: 'Le nom et le prénom de la personne 2 sont obligatoires pour une analyse de couple.',
        });
        return;
      }
      person2 = buildPersonProfile(p2Input);
    }

    const person1 = buildPersonProfile(p1Input);
    const activeVersion = getActiveVersion(store);

    // Automatic Abjad calculation & compatibility immediately upon subscription
    let calc1: ReturnType<typeof calculateAbjad>;
    let elem1: ElementCorrespondence;
    try {
      if (!person1.arabicText.trim()) {
        res.status(400).json({
          error: `Impossible de transcrire automatiquement le prénom « ${person1.firstName} ». Saisissez son écriture arabe dans le champ facultatif.`,
        });
        return;
      }
      calc1 = calculateAbjad(person1.arabicText, activeVersion.letters, activeVersion.version);
      elem1 = store.elements.find((e) => e.code === calc1.elementCode) || store.elements[0];
      person1.calculation = { ...calc1, element: { ...elem1 } };
      person1.transcriptionStatus = person1.transcriptionSource === 'manuelle' ? 'SAISIE_DIRECTE' : 'VALIDEE';
      person1.transcriptionMethod =
        person1.transcriptionSource === 'manuelle'
          ? 'Saisie arabe directe (calcul automatique immédiat)'
          : person1.transcriptionSource === 'dictionnaire'
            ? 'Translittération automatique — lexique (modifiable par Seydina Fall)'
            : 'Approximation phonétique automatique (modifiable par Seydina Fall)';
      person1.validatedBy = 'Calcul automatique instantané';
    } catch (err) {
      if (err instanceof AbjadValidationError) {
        res.status(400).json({
          error: `Transcription arabe invalide pour ${person1.firstName} : ${err.message}`,
          unsupportedChars: err.unsupportedChars,
        });
        return;
      }
      res.status(500).json({ error: 'Erreur lors du calcul automatique du poids mystique.' });
      return;
    }

    let compatibility = null;
    if (type === 'COUPLE' && person2) {
      try {
        if (!person2.arabicText.trim()) {
          res.status(400).json({
            error: `Impossible de transcrire automatiquement le prénom « ${person2.firstName} ». Saisissez son écriture arabe dans le champ facultatif.`,
          });
          return;
        }
        const calc2 = calculateAbjad(person2.arabicText, activeVersion.letters, activeVersion.version);
        const elem2 = store.elements.find((e) => e.code === calc2.elementCode) || store.elements[0];
        person2.calculation = { ...calc2, element: { ...elem2 } };
        person2.transcriptionStatus = person2.transcriptionSource === 'manuelle' ? 'SAISIE_DIRECTE' : 'VALIDEE';
        person2.transcriptionMethod =
          person2.transcriptionSource === 'manuelle'
            ? 'Saisie arabe directe (calcul automatique immédiat)'
            : person2.transcriptionSource === 'dictionnaire'
              ? 'Translittération automatique — lexique (modifiable par Seydina Fall)'
              : 'Approximation phonétique automatique (modifiable par Seydina Fall)';
        person2.validatedBy = 'Calcul automatique instantané';

        compatibility = evaluateCompatibility(
          elem1.code,
          person1.sex,
          elem2.code,
          person2.sex,
          store.compatibilityRules,
          store.compatibilityRulesVersion
        );
      } catch (err) {
        if (err instanceof AbjadValidationError) {
          res.status(400).json({
            error: `Transcription arabe invalide pour ${person2.firstName} : ${err.message}`,
            unsupportedChars: err.unsupportedChars,
          });
          return;
        }
        res.status(500).json({ error: 'Erreur lors du calcul automatique du couple.' });
        return;
      }
    }

    const id = formatDossierId(store.nextDossierSeq++);
    const { accessCode, passwordSuffix } = allocateUserPassword(
      store,
      person1.firstName,
      person1.lastName
    );
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const trialHours = store.appSettings.trialDurationHours;
    const accessExpiresAt = new Date(nowMs + trialHours * 3600_000).toISOString();

    const dossier: SubscriptionDossier = {
      id,
      type,
      status: 'RESULTAT_VALIDE',
      consentGiven: true,
      accessCodeHash: hashSecret(accessCode.toLocaleLowerCase('fr-FR')),
      person1,
      person2,
      compatibility,
      abjadVersion: activeVersion.version,
      compatibilityRulesVersion: store.compatibilityRulesVersion,
      adminNotes: '',
      resultValidatedBy: 'Calcul automatique (ajustable par Seydina Fall)',
      resultValidatedAt: now,
      transmittedAt: now,
      transmissionChannel: 'ESPACE_PRIVE',
      paymentStatus: 'ESSAI_24H',
      accessExpiresAt,
      accessGrantedHours: trialHours,
      renewalRequest: null,
      renewedAt: null,
      renewedCount: 0,
      createdAt: now,
      updatedAt: now,
      suspended: false,
    };

    store.subscriptions.unshift(dossier);

    const subscriberDisplay =
      type === 'COUPLE' && person2
        ? `${person1.firstName} ${person1.lastName} & ${person2.firstName} ${person2.lastName}`
        : `${person1.firstName} ${person1.lastName}`;
    const summaryLabel =
      type === 'COUPLE' && person2?.calculation && compatibility
        ? `PM1=${calc1.total} (${elem1.name}) · PM2=${person2.calculation.total} (${person2.calculation.element.name}) · ${compatibility.label}`
        : `PM=${calc1.total} (reste ${calc1.remainder} · ${elem1.name})`;

    createNotification(
      store,
      'SUPER_ADMIN',
      id,
      'NOUVELLE_SOUSCRIPTION',
      `Nouvelle souscription (${type === 'COUPLE' ? 'Couple' : 'Personnelle'})`,
      `${subscriberDisplay} (${id}) vient de souscrire — ${summaryLabel}${person1.whatsapp ? ` · ${person1.whatsapp}` : ''}.`
    );
    createNotification(
      store,
      'USER',
      id,
      'RESULTAT_PRET',
      'Votre résultat complet est prêt',
      `Bienvenue ${person1.firstName} ! Votre dossier ${id} est actif pendant ${trialHours}h (${summaryLabel}). Mot de passe de suivi : ${accessCode}.`
    );

    appendAudit(
      store,
      `${person1.firstName} ${person1.lastName}`,
      'USER',
      type === 'COUPLE' ? 'NOUVELLE_SOUSCRIPTION_COUPLE_INSTANTANEE' : 'NOUVELLE_SOUSCRIPTION_INSTANTANEE',
      'Souscriptions',
      '—',
      `${id} · PM1=${calc1.total} (${elem1.name}) · Essai ${trialHours}h`,
      'SUCCES',
      'Intégration et calcul automatiques immédiats avec notifications doubles (user + superAdmin).'
    );
    saveStore(store);

    const remainingSeconds = getAccessRemainingSeconds(dossier);
    const userNotifs = getUserNotifications(store, id);
    res.status(201).json({
      dossierId: id,
      accessCode,
      passwordSuffix,
      dossier: maskDossierForSubscriber(dossier, true),
      accessActive: true,
      accessExpired: false,
      accessRemainingSeconds: remainingSeconds,
      renewalInfo,
      notifications: userNotifs.notifications,
      unreadCount: userNotifs.unreadCount,
      message: `Votre analyse complète est disponible immédiatement pendant ${trialHours}h. Votre mot de passe de suivi est : ${accessCode}${passwordSuffix !== null ? ` (suffixe « ${passwordSuffix} » ajouté car ce prénom et nom existent déjà)` : ''}.`,
    });
  });

  // Subscriber private lookup (strictly requires dossierId + hashed accessCode + enforces 24h expiration)
  api.post('/subscriptions/lookup', (req, res) => {
    const ip = req.ip || 'unknown';
    const rlKey = `dossier-lookup:${ip}`;
    if (!checkRateLimit(rlKey, 10, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'Trop de tentatives. Veuillez patienter 15 minutes.',
      });
      return;
    }

    const dossierId = String(req.body?.dossierId || '').trim().toUpperCase();
    const accessCode = String(req.body?.accessCode || '').trim();
    if (!dossierId || !accessCode) {
      res.status(400).json({ error: 'Numéro de dossier et mot de passe de suivi requis.' });
      return;
    }

    const found = store.subscriptions.find((d) => d.id.toUpperCase() === dossierId);
    if (!found || !verifyDossierAccessCode(accessCode, found.accessCodeHash)) {
      recordFailure(rlKey, 15 * 60 * 1000);
      res.status(401).json({ error: 'Numéro de dossier ou mot de passe de suivi invalide.' });
      return;
    }

    clearFailures(rlKey);
    const remainingSeconds = getAccessRemainingSeconds(found);
    const accessActive = remainingSeconds > 0;
    const userNotifs = getUserNotifications(store, found.id);
    res.json({
      dossier: maskDossierForSubscriber(found, accessActive),
      accessActive,
      accessExpired: !accessActive,
      accessRemainingSeconds: remainingSeconds,
      renewalInfo: buildPublicAppInfo(store),
      notifications: userNotifs.notifications,
      unreadCount: userNotifs.unreadCount,
    });
  });

  // Subscriber notifications & read receipt
  api.post('/subscriptions/notifications', (req, res) => {
    const dossierId = String(req.body?.dossierId || '').trim().toUpperCase();
    const accessCode = String(req.body?.accessCode || '').trim();
    const found = store.subscriptions.find((d) => d.id.toUpperCase() === dossierId);
    if (!found || !verifyDossierAccessCode(accessCode, found.accessCodeHash)) {
      res.status(401).json({ error: 'Authentification du dossier invalide.' });
      return;
    }
    res.json(getUserNotifications(store, found.id));
  });

  api.post('/subscriptions/notifications/read', (req, res) => {
    const dossierId = String(req.body?.dossierId || '').trim().toUpperCase();
    const accessCode = String(req.body?.accessCode || '').trim();
    const notifId = typeof req.body?.id === 'string' ? req.body.id : null;
    const found = store.subscriptions.find((d) => d.id.toUpperCase() === dossierId);
    if (!found || !verifyDossierAccessCode(accessCode, found.accessCodeHash)) {
      res.status(401).json({ error: 'Authentification du dossier invalide.' });
      return;
    }
    let changed = false;
    for (const n of store.notifications || []) {
      if (n.recipient === 'USER' && n.dossierId === found.id && !n.read) {
        if (!notifId || n.id === notifId) {
          n.read = true;
          changed = true;
        }
      }
    }
    if (changed) saveStore(store);
    res.json(getUserNotifications(store, found.id));
  });

  // Notify BOTH superAdmin and user when the subscriber prints their result
  api.post('/subscriptions/notify-print', (req, res) => {
    const dossierId = String(req.body?.dossierId || '').trim().toUpperCase();
    const accessCode = String(req.body?.accessCode || '').trim();
    const found = store.subscriptions.find((d) => d.id.toUpperCase() === dossierId);
    if (!found || !verifyDossierAccessCode(accessCode, found.accessCodeHash)) {
      res.status(401).json({ error: 'Authentification du dossier invalide.' });
      return;
    }

    const displayName =
      found.type === 'COUPLE' && found.person2
        ? `${found.person1.firstName} ${found.person1.lastName} & ${found.person2.firstName} ${found.person2.lastName}`
        : `${found.person1.firstName} ${found.person1.lastName}`;
    const timeLabel = new Date().toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });

    createNotification(
      store,
      'SUPER_ADMIN',
      found.id,
      'RESULTAT_IMPRIME',
      'Résultat imprimé par un souscripteur',
      `${displayName} (${found.id}) a imprimé son rapport complet le ${timeLabel}.`
    );
    createNotification(
      store,
      'USER',
      found.id,
      'RESULTAT_IMPRIME',
      'Impression enregistrée',
      `Votre rapport complet (${found.id}) a été préparé pour impression le ${timeLabel}.`
    );
    appendAudit(
      store,
      displayName,
      'USER',
      'IMPRESSION_RAPPORT_USER',
      'Souscriptions',
      found.id,
      `Rapport imprimé le ${timeLabel}`,
      'SUCCES',
      'Notification transmise au super administrateur et à l’utilisateur.'
    );
    saveStore(store);

    const userNotifs = getUserNotifications(store, found.id);
    res.status(201).json({
      notified: true,
      notifications: userNotifs.notifications,
      unreadCount: userNotifs.unreadCount,
    });
  });

  // Subscriber Wave renewal declaration (manual verification by Seydina Fall — never self-activates)
  api.post('/subscriptions/request-renewal', (req, res) => {
    const dossierId = String(req.body?.dossierId || '').trim().toUpperCase();
    const accessCode = String(req.body?.accessCode || '').trim();
    const reference = String(req.body?.reference || '').trim().slice(0, 80);
    const senderPhone = sanitizePhone(req.body?.senderPhone);

    const found = store.subscriptions.find((d) => d.id.toUpperCase() === dossierId);
    if (!found || !verifyDossierAccessCode(accessCode, found.accessCodeHash)) {
      res.status(401).json({ error: 'Authentification du dossier invalide.' });
      return;
    }
    const isOneClickReuse = Boolean(req.body?.oneClickReuse);
    if (!isOneClickReuse && !reference && !senderPhone) {
      res.status(400).json({
        error: 'Indiquez la référence de transaction Wave ou le numéro de téléphone émetteur.',
      });
      return;
    }

    const now = new Date().toISOString();
    const fee = store.appSettings.renewalFeeFcfa;
    found.paymentStatus = 'PAIEMENT_EN_ATTENTE';
    found.renewalRequest = {
      reference: reference || 'Non précisée',
      senderPhone: senderPhone || found.person1.whatsapp || 'Non précisé',
      amountFcfa: fee,
      requestedAt: now,
    };
    found.updatedAt = now;

    createNotification(
      store,
      'SUPER_ADMIN',
      found.id,
      'DEMANDE_REUSE',
      'Demande Re-use Wave reçue',
      `${found.person1.firstName} ${found.person1.lastName} (${found.id}) demande un Re-use (${fee} FCFA · Réf. ${found.renewalRequest.reference} · Tél. ${found.renewalRequest.senderPhone}).`
    );
    createNotification(
      store,
      'USER',
      found.id,
      'DEMANDE_REUSE',
      'Demande Re-use transmise',
      `Votre demande de réutilisation (${fee} FCFA Wave) pour le dossier ${found.id} a été transmise à ${store.adminAuth.name}.`
    );

    appendAudit(
      store,
      `${found.person1.firstName} ${found.person1.lastName}`,
      'USER',
      'DEMANDE_RENOUVELLEMENT_WAVE',
      'Paiements',
      found.id,
      `${fee} FCFA · Réf: ${found.renewalRequest.reference} · Tél: ${found.renewalRequest.senderPhone}`,
      'SUCCES',
      'Déclaration de paiement Wave enregistrée (en attente de vérification manuelle par Seydina Fall).'
    );
    saveStore(store);

    const waDigits = normalizePhoneDigits(
      store.appSettings.whatsappPhone || store.adminAuth.whatsapp || store.appSettings.officialPhone
    );
    const reuseDaysLabel =
      store.appSettings.renewalDurationHours % 24 === 0
        ? `${store.appSettings.renewalDurationHours / 24} jours`
        : `${store.appSettings.renewalDurationHours}h`;
    const waProofText = [
      `Assalamou alaykoum ${store.adminAuth.name},`,
      `Je clique sur Re-use pour demander une réutilisation (${reuseDaysLabel}) sur Sunu Poids Mystique.`,
      `Dossier : ${found.id}`,
      `Montant Wave : ${fee} FCFA (numéro Wave : ${store.appSettings.officialPhone})`,
      `Référence : ${found.renewalRequest.reference}`,
      `Téléphone émetteur : ${found.renewalRequest.senderPhone}`,
    ].join('\n');
    const waProofUrl = waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waProofText)}`
      : `https://wa.me/?text=${encodeURIComponent(waProofText)}`;

    const remainingSeconds = getAccessRemainingSeconds(found);
    const accessActive = remainingSeconds > 0;
    const userNotifs = getUserNotifications(store, found.id);
    res.status(201).json({
      dossier: maskDossierForSubscriber(found, accessActive),
      accessActive,
      accessExpired: !accessActive,
      accessRemainingSeconds: remainingSeconds,
      renewalInfo: buildPublicAppInfo(store),
      notifications: userNotifs.notifications,
      unreadCount: userNotifs.unreadCount,
      waProofUrl,
      message:
        'Votre demande de renouvellement a été transmise à Seydina Fall. Votre accès sera réactivé après vérification manuelle du transfert Wave.',
    });
  });

  // Subscriber privacy / data rights request (access, rectification, deletion)
  api.post('/subscriptions/privacy-request', (req, res) => {
    const dossierId = String(req.body?.dossierId || '').trim().toUpperCase();
    const accessCode = String(req.body?.accessCode || '').trim();
    const type = String(req.body?.type || 'ACCES').toUpperCase() as PrivacyRequestType;
    const message = String(req.body?.message || '').trim().slice(0, 600);

    const found = store.subscriptions.find((d) => d.id.toUpperCase() === dossierId);
    if (!found || !verifyDossierAccessCode(accessCode, found.accessCodeHash)) {
      res.status(401).json({ error: 'Authentification du dossier invalide.' });
      return;
    }

    const allowed: PrivacyRequestType[] = ['ACCES', 'RECTIFICATION', 'SUPPRESSION'];
    const safeType = allowed.includes(type) ? type : 'ACCES';
    const request: PrivacyRequest = {
      id: `PRV-${String(store.privacyRequests.length + 1).padStart(4, '0')}`,
      dossierId: found.id,
      type: safeType,
      message: message || `Demande de ${safeType.toLowerCase()} soumise par le souscripteur.`,
      status: 'EN_ATTENTE',
      createdAt: new Date().toISOString(),
      resolvedAt: null,
      adminNote: '',
    };
    store.privacyRequests.unshift(request);
    createNotification(
      store,
      'SUPER_ADMIN',
      found.id,
      'DEMANDE_CONFIDENTIALITE',
      `Demande de confidentialité (${safeType})`,
      `${found.person1.firstName} ${found.person1.lastName} (${found.id}) : ${request.message}`
    );
    createNotification(
      store,
      'USER',
      found.id,
      'DEMANDE_CONFIDENTIALITE',
      'Demande de confidentialité enregistrée',
      `Votre demande ${request.id} (${safeType}) a bien été transmise à ${store.adminAuth.name}.`
    );
    appendAudit(
      store,
      `${found.person1.firstName} ${found.person1.lastName}`,
      'USER',
      `DEMANDE_${safeType}`,
      'Confidentialité',
      found.id,
      request.id,
      'SUCCES',
      'Demande relative aux données personnelles enregistrée.'
    );
    saveStore(store);

    res.status(201).json({ request });
  });

  // --- Admin Private Control Center (ALL strictly require verified admin Bearer token) ---
  api.get('/admin/dashboard', requireAdmin, (_req, res) => {
    const all = store.subscriptions;
    const pendingStatuses: DossierStatus[] = [
      'NOUVELLE_INSCRIPTION',
      'EN_ATTENTE_TRANSCRIPTION',
      'TRANSCRIPTION_A_VALIDER',
      'CALCUL_A_EFFECTUER',
      'EN_COURS_VERIFICATION',
    ];
    const completedStatuses: DossierStatus[] = [
      'RESULTAT_VALIDE',
      'RESULTAT_PRET',
      'RESULTAT_TRANSMIS',
    ];
    const stats: AdminDashboardStats = {
      totalDossiers: all.length,
      personalCount: all.filter((d) => d.type === 'PERSONNELLE').length,
      coupleCount: all.filter((d) => d.type === 'COUPLE').length,
      pendingCount: all.filter((d) => pendingStatuses.includes(d.status)).length,
      correctionNeededCount: all.filter(
        (d) =>
          d.status === 'EN_ATTENTE_TRANSCRIPTION' ||
          d.status === 'TRANSCRIPTION_A_VALIDER'
      ).length,
      completedCount: all.filter((d) => completedStatuses.includes(d.status)).length,
      transmittedCount: all.filter((d) => d.status === 'RESULTAT_TRANSMIS').length,
      archivedCount: all.filter((d) => d.status === 'ARCHIVE').length,
      pendingRenewalsCount: all.filter((d) => d.paymentStatus === 'PAIEMENT_EN_ATTENTE').length,
      activeTrialsCount: all.filter((d) => d.paymentStatus === 'ESSAI_24H' && isAccessActive(d)).length,
      expiredCount: all.filter((d) => !isAccessActive(d)).length,
      openPrivacyRequests: store.privacyRequests.filter((p) => p.status === 'EN_ATTENTE').length,
      unreadNotificationsCount: getAdminNotifications(store).unreadCount,
      recentDossiers: all.slice(0, 8).map(stripSensitiveDossier),
      recentAudit: store.auditLogs.slice(0, 10),
    };
    res.json(stats);
  });

  api.get('/admin/notifications', requireAdmin, (_req, res) => {
    res.json(getAdminNotifications(store));
  });

  api.post('/admin/notifications/read', requireAdmin, (req, res) => {
    const notifId = typeof req.body?.id === 'string' ? req.body.id : null;
    let changed = false;
    for (const n of store.notifications || []) {
      if (n.recipient === 'SUPER_ADMIN' && !n.read) {
        if (!notifId || n.id === notifId) {
          n.read = true;
          changed = true;
        }
      }
    }
    if (changed) saveStore(store);
    res.json(getAdminNotifications(store));
  });

  api.get('/admin/dossiers', requireAdmin, (_req, res) => {
    res.json({ dossiers: store.subscriptions.map(stripSensitiveDossier) });
  });

  // Formula-injection-safe UTF-8 CSV export for French Excel (Super Admin only)
  api.get('/admin/dossiers/export-csv', requireAdmin, (_req, res) => {
    const csvCell = (raw: unknown): string => {
      let val = String(raw ?? '').replace(/\r?\n/g, ' ').trim();
      if (/^[=+\-@\t\r]/.test(val)) {
        val = `'${val}`;
      }
      return `"${val.replace(/"/g, '""')}"`;
    };
    const header = [
      'Dossier',
      'Type',
      'Prénom 1',
      'Nom 1',
      'WhatsApp',
      'E-mail',
      'Ville',
      'PM 1',
      'Élément 1',
      'Personne 2',
      'PM 2',
      'Élément 2',
      'Compatibilité',
      'Statut accès',
      'Expiration',
      'Réf. Wave',
      'Nb Re-use',
      'Créé le',
    ];
    const rows = store.subscriptions.map((d) => [
      d.id,
      d.type,
      d.person1.firstName,
      d.person1.lastName,
      d.person1.whatsapp || '',
      d.person1.email || '',
      d.person1.city || '',
      d.person1.calculation?.total ?? '',
      d.person1.calculation?.element.name ?? '',
      d.person2 ? `${d.person2.firstName} ${d.person2.lastName}` : '',
      d.person2?.calculation?.total ?? '',
      d.person2?.calculation?.element.name ?? '',
      d.compatibility?.label ?? '',
      d.paymentStatus,
      d.accessExpiresAt,
      d.renewalRequest?.reference ?? '',
      d.renewedCount ?? 0,
      d.createdAt,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n');
    appendAudit(
      store,
      store.adminAuth.name,
      'SUPER_ADMIN',
      'EXPORT_CSV_DOSSIERS',
      'Souscriptions',
      '—',
      `${store.subscriptions.length} dossiers exportés en CSV`,
      'SUCCES',
      'Export CSV sécurisé (protection formules actives).'
    );
    saveStore(store);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sunu-poids-mystique-dossiers.csv"');
    res.send(csv);
  });

  api.get('/admin/dossiers/:id', requireAdmin, (req, res) => {
    const found = store.subscriptions.find((d) => d.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    res.json({ dossier: stripSensitiveDossier(found) });
  });

  api.put('/admin/dossiers/:id/transcription', requireAdmin, (req, res) => {
    const found = store.subscriptions.find((d) => d.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }

    const p1Arabic = typeof req.body?.person1Arabic === 'string' ? req.body.person1Arabic.trim() : undefined;
    const p2Arabic = typeof req.body?.person2Arabic === 'string' ? req.body.person2Arabic.trim() : undefined;
    const validate = Boolean(req.body?.validate);

    if (p1Arabic !== undefined && p1Arabic) {
      found.person1.arabicText = p1Arabic;
      found.person1.transcriptionMethod = 'Vérifiée et corrigée par Seydina Fall';
    }
    if (found.person2 && p2Arabic !== undefined && p2Arabic) {
      found.person2.arabicText = p2Arabic;
      found.person2.transcriptionMethod = 'Vérifiée et corrigée par Seydina Fall';
    }

    if (validate) {
      found.person1.transcriptionStatus = 'VALIDEE';
      found.person1.validatedBy = store.adminAuth.name;
      if (found.person2) {
        found.person2.transcriptionStatus = 'VALIDEE';
        found.person2.validatedBy = store.adminAuth.name;
      }
      if (
        found.status === 'NOUVELLE_INSCRIPTION' ||
        found.status === 'EN_ATTENTE_TRANSCRIPTION' ||
        found.status === 'TRANSCRIPTION_A_VALIDER'
      ) {
        found.status = 'CALCUL_A_EFFECTUER';
      }
    }

    found.updatedAt = new Date().toISOString();
    createNotification(
      store,
      'USER',
      found.id,
      'RESULTAT_MIS_A_JOUR',
      'Transcription arabe mise à jour',
      `${store.adminAuth.name} a ${validate ? 'validé' : 'ajusté'} la transcription arabe de votre dossier ${found.id}.`
    );
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      validate ? 'VALIDATION_TRANSCRIPTION_DOSSIER' : 'CORRECTION_TRANSCRIPTION_DOSSIER',
      'Souscriptions',
      found.id,
      `${found.person1.arabicText}${found.person2 ? ' / ' + found.person2.arabicText : ''}`,
      'SUCCES',
      validate ? 'Transcription arabe validée par Seydina Fall.' : 'Transcription ajustée.'
    );
    saveStore(store);

    res.json({ dossier: stripSensitiveDossier(found) });
  });

  api.post('/admin/dossiers/:id/calculate', requireAdmin, (req, res) => {
    const found = store.subscriptions.find((d) => d.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }

    const activeVersion = getActiveVersion(store);
    try {
      const calc1 = calculateAbjad(
        found.person1.arabicText,
        activeVersion.letters,
        activeVersion.version
      );
      const elem1 = store.elements.find((e) => e.code === calc1.elementCode) || store.elements[0];
      found.person1.calculation = { ...calc1, element: { ...elem1 } };

      if (found.type === 'COUPLE' && found.person2) {
        const calc2 = calculateAbjad(
          found.person2.arabicText,
          activeVersion.letters,
          activeVersion.version
        );
        const elem2 = store.elements.find((e) => e.code === calc2.elementCode) || store.elements[0];
        found.person2.calculation = { ...calc2, element: { ...elem2 } };

        found.compatibility = evaluateCompatibility(
          elem1.code,
          found.person1.sex,
          elem2.code,
          found.person2.sex,
          store.compatibilityRules,
          store.compatibilityRulesVersion
        );
        found.compatibilityRulesVersion = store.compatibilityRulesVersion;
      }

      found.abjadVersion = activeVersion.version;
      found.status = 'EN_COURS_VERIFICATION';
      found.updatedAt = new Date().toISOString();

      createNotification(
        store,
        'USER',
        found.id,
        'RESULTAT_MIS_A_JOUR',
        'Calcul du poids mystique actualisé',
        `${store.adminAuth.name} a recalculé votre dossier ${found.id} : PM1=${calc1.total} (${elem1.name}).`
      );
      appendAudit(
        store,
        store.adminAuth.name,
        'SEYDINA_EXPERT',
        'CALCUL_PM_DOSSIER',
        'Moteur Abjad',
        found.id,
        `PM1=${calc1.total} (${elem1.name})${
          found.person2?.calculation
            ? ` · PM2=${found.person2.calculation.total} (${found.person2.calculation.element.name}) · ${found.compatibility?.status}`
            : ''
        }`,
        'SUCCES',
        `Calcul serveur effectué sur ${activeVersion.version} / ${store.compatibilityRulesVersion}.`
      );
      saveStore(store);

      res.json({ dossier: stripSensitiveDossier(found) });
    } catch (err) {
      if (err instanceof AbjadValidationError) {
        res.status(400).json({ error: err.message, unsupportedChars: err.unsupportedChars });
        return;
      }
      res.status(500).json({ error: 'Erreur lors du calcul du poids mystique.' });
    }
  });

  api.put('/admin/dossiers/:id/status', requireAdmin, (req, res) => {
    const found = store.subscriptions.find((d) => d.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }

    const prevStatus = found.status;
    const allowed: DossierStatus[] = [
      'NOUVELLE_INSCRIPTION',
      'EN_ATTENTE_TRANSCRIPTION',
      'TRANSCRIPTION_A_VALIDER',
      'CALCUL_A_EFFECTUER',
      'EN_COURS_VERIFICATION',
      'RESULTAT_VALIDE',
      'RESULTAT_PRET',
      'RESULTAT_TRANSMIS',
      'ARCHIVE',
    ];
    const nextStatus = req.body?.status as DossierStatus | undefined;

    if (nextStatus && allowed.includes(nextStatus)) {
      if (
        (nextStatus === 'RESULTAT_VALIDE' ||
          nextStatus === 'RESULTAT_PRET' ||
          nextStatus === 'RESULTAT_TRANSMIS') &&
        !found.person1.calculation
      ) {
        res.status(400).json({
          error: 'Effectuez d’abord le calcul du poids mystique avant de valider ou transmettre le résultat.',
        });
        return;
      }
      found.status = nextStatus;
      if (nextStatus === 'RESULTAT_VALIDE' || nextStatus === 'RESULTAT_PRET') {
        found.resultValidatedBy = store.adminAuth.name;
        found.resultValidatedAt = new Date().toISOString();
      }
      if (nextStatus === 'RESULTAT_TRANSMIS') {
        found.resultValidatedBy = found.resultValidatedBy || store.adminAuth.name;
        found.resultValidatedAt = found.resultValidatedAt || new Date().toISOString();
        found.transmittedAt = new Date().toISOString();
        const ch = req.body?.transmissionChannel;
        found.transmissionChannel =
          ch === 'WHATSAPP' || ch === 'EMAIL' || ch === 'ESPACE_PRIVE' ? ch : 'WHATSAPP';
      }
    }

    if (typeof req.body?.adminNotes === 'string') {
      found.adminNotes = req.body.adminNotes.trim().slice(0, 1500);
    }
    if (typeof req.body?.suspended === 'boolean') {
      found.suspended = req.body.suspended;
    }

    found.updatedAt = new Date().toISOString();
    createNotification(
      store,
      'USER',
      found.id,
      'RESULTAT_MIS_A_JOUR',
      'Votre dossier a été mis à jour',
      `${store.adminAuth.name} a mis à jour votre dossier ${found.id} (statut : ${found.status.replace(/_/g, ' ').toLowerCase()}).`
    );
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'MISE_A_JOUR_STATUT_DOSSIER',
      'Souscriptions',
      `${found.id} (${prevStatus})`,
      `${found.id} (${found.status})`,
      'SUCCES',
      String(req.body?.reason || 'Action administrative de Seydina Fall.')
    );
    saveStore(store);

    res.json({ dossier: stripSensitiveDossier(found) });
  });

  api.post('/admin/dossiers/:id/whatsapp-draft', requireAdmin, (req, res) => {
    const found = store.subscriptions.find((d) => d.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }

    const firstName =
      found.type === 'COUPLE' && found.person2
        ? `${found.person1.firstName} & ${found.person2.firstName}`
        : found.person1.firstName;

    const fee = store.appSettings.renewalFeeFcfa;
    const officialPhone = store.appSettings.officialPhone;
    const hours = found.accessGrantedHours || store.appSettings.renewalDurationHours;
    const durLabel = hours % 24 === 0 ? `${hours / 24} jours` : `${hours}h`;
    const expiryStr = new Date(found.accessExpiresAt).toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });

    const isPendingOrExpired =
      found.paymentStatus === 'PAIEMENT_EN_ATTENTE' || !isAccessActive(found);

    const message = isPendingOrExpired
      ? [
          `Assalamou alaykoum ${firstName},`,
          '',
          `Suite à votre demande de réutilisation (Re-use) sur Sunu Poids Mystique (dossier : ${found.id}),`,
          `le renouvellement est de ${fee} FCFA via Wave au numéro officiel : ${officialPhone}.`,
          '',
          `Dès réception du transfert, je validerai votre accès pour ${durLabel} à partir de l’heure exacte de validation.`,
          '',
          store.adminAuth.name,
        ].join('\n')
      : found.paymentStatus === 'RENOUVELE'
        ? [
            `Assalamou alaykoum ${firstName},`,
            '',
            `Votre réutilisation (Re-use) sur Sunu Poids Mystique est validée.`,
            `Numéro de dossier : ${found.id}`,
            `Valable ${durLabel} — expire le : ${expiryStr}.`,
            '',
            'Vous pouvez consulter votre rapport dans « Suivre ma demande » avec votre code secret.',
            '',
            `Merci pour votre confiance — ${store.adminAuth.name}.`,
          ].join('\n')
        : [
            `Bonjour ${firstName},`,
            '',
            'Votre analyse Sunu Poids Mystique est prête.',
            `Numéro de dossier : ${found.id}`,
            '',
            `Votre rapport est accessible dans votre espace sécurisé avec votre code confidentiel (expire le ${expiryStr}).`,
            '',
            `Merci pour votre confiance — ${store.adminAuth.name}.`,
          ].join('\n');

    const rawPhone =
      req.body?.target === 'person2' && found.person2?.whatsapp
        ? found.person2.whatsapp
        : found.person1.whatsapp || '';
    const digits = rawPhone.replace(/\D/g, '');
    const waUrl = digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;

    const emailTo =
      req.body?.target === 'person2' && found.person2?.email
        ? found.person2.email
        : found.person1.email || '';
    const mailtoUrl = `mailto:${encodeURIComponent(emailTo)}?subject=${encodeURIComponent(
      `Sunu Poids Mystique — Résultat dossier ${found.id}`
    )}&body=${encodeURIComponent(message)}`;

    res.json({
      message,
      phone: rawPhone,
      officialPhone: store.appSettings.officialPhone,
      waUrl,
      mailtoUrl,
      note: 'Lien de partage prérempli uniquement : aucun message n’est envoyé automatiquement sans validation manuelle.',
    });
  });

  api.post('/admin/dossiers/:id/approve-renewal', requireAdmin, (req, res) => {
    const found = store.subscriptions.find((d) => d.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }

    const rawHours = Number(req.body?.hours);
    const hours =
      Number.isFinite(rawHours) && rawHours >= 1 && rawHours <= 8760
        ? Math.round(rawHours)
        : store.appSettings.renewalDurationHours;
    // Exact timestamp of Super Admin validation (7-day Re-use always starts at the exact validation time)
    const nowMs = Date.now();
    const fromValidationTime = req.body?.fromValidationTime !== false;
    const baseMs = fromValidationTime
      ? nowMs
      : Math.max(nowMs, Date.parse(found.accessExpiresAt) || 0);
    const nextExpiry = new Date(baseMs + hours * 3600_000).toISOString();
    const now = new Date(nowMs).toISOString();

    found.paymentStatus = 'RENOUVELE';
    found.accessExpiresAt = nextExpiry;
    found.accessGrantedHours = hours;
    found.renewedAt = now;
    found.renewedCount = (found.renewedCount || 0) + 1;
    found.suspended = false;
    found.updatedAt = now;

    if (typeof req.body?.note === 'string' && req.body.note.trim()) {
      found.adminNotes = [found.adminNotes, req.body.note.trim()].filter(Boolean).join('\n').slice(0, 1500);
    }

    const durationLabel = hours % 24 === 0 ? `${hours / 24} jour(s)` : `${hours}h`;
    const expiryLabel = new Date(nextExpiry).toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
    createNotification(
      store,
      'SUPER_ADMIN',
      found.id,
      'REUSE_VALIDE',
      `Re-use validé (${durationLabel})`,
      `${found.person1.firstName} ${found.person1.lastName} (${found.id}) — expire le ${expiryLabel}.`
    );
    createNotification(
      store,
      'USER',
      found.id,
      'REUSE_VALIDE',
      `Votre accès Re-use (${durationLabel}) est activé !`,
      `${store.adminAuth.name} a validé votre réutilisation pour le dossier ${found.id}. Votre rapport complet est accessible et imprimable jusqu’au ${expiryLabel}.`
    );
    appendAudit(
      store,
      store.adminAuth.name,
      'SUPER_ADMIN',
      'VALIDATION_REUSE_WAVE',
      'Paiements',
      found.id,
      `Re-use validé le ${now} pour ${durationLabel} (expire le ${nextExpiry})`,
      'SUCCES',
      String(
        req.body?.note ||
          `Réutilisation payante (${store.appSettings.renewalFeeFcfa} FCFA Wave) validée manuellement — valable ${durationLabel} à l’heure exacte de validation.`
      )
    );
    saveStore(store);

    res.json({
      dossier: stripSensitiveDossier(found),
      extendedHours: hours,
      validatedAt: now,
      accessExpiresAt: nextExpiry,
    });
  });

  // --- Admin General Settings (editable anytime by Seydina Fall) ---
  api.get('/admin/settings', requireAdmin, (_req, res) => {
    res.json({
      admin: {
        name: store.adminAuth.name,
        email: store.adminAuth.email,
        whatsapp: store.adminAuth.whatsapp,
        address: store.adminAuth.address,
      },
      settings: store.appSettings,
    });
  });

  api.put('/admin/settings', requireAdmin, (req, res) => {
    const body = req.body || {};
    const prevSummary = `${store.adminAuth.name} · ${store.appSettings.officialPhone} · ${store.appSettings.address} · ${store.appSettings.renewalFeeFcfa} FCFA`;

    if (typeof body.name === 'string' && body.name.trim()) {
      store.adminAuth.name = body.name.trim().slice(0, 80);
    }
    if (typeof body.email === 'string' && body.email.trim().includes('@')) {
      store.adminAuth.email = body.email.trim().toLowerCase().slice(0, 120);
    }

    const unifiedPhone =
      typeof body.officialPhone === 'string' && sanitizePhone(body.officialPhone)
        ? body.officialPhone
        : typeof body.whatsappPhone === 'string' && sanitizePhone(body.whatsappPhone)
          ? body.whatsappPhone
          : store.appSettings.officialPhone;

    const nextSettings = sanitizeAppSettings({
      officialPhone: unifiedPhone,
      whatsappPhone: unifiedPhone,
      waveEnabled: body.waveEnabled ?? store.appSettings.waveEnabled,
      address: body.address ?? store.appSettings.address,
      serviceZones: body.serviceZones ?? store.appSettings.serviceZones,
      renewalFeeFcfa: body.renewalFeeFcfa ?? store.appSettings.renewalFeeFcfa,
      trialDurationHours: body.trialDurationHours ?? store.appSettings.trialDurationHours,
      renewalDurationHours: body.renewalDurationHours ?? store.appSettings.renewalDurationHours,
    });

    store.appSettings = nextSettings;
    store.adminAuth.whatsapp = nextSettings.officialPhone;
    store.adminAuth.address = nextSettings.address;

    appendAudit(
      store,
      store.adminAuth.name,
      'SUPER_ADMIN',
      'MISE_A_JOUR_PARAMETRES_OFFICIELS',
      'Paramètres',
      prevSummary,
      `${store.adminAuth.name} · Wave & WhatsApp ${nextSettings.officialPhone} · ${nextSettings.address} · ${nextSettings.renewalFeeFcfa} FCFA`,
      'SUCCES',
      'Mise à jour du numéro officiel unique (Wave & WhatsApp), zones d’intervention et tarifs.'
    );
    saveStore(store);

    res.json({
      admin: {
        name: store.adminAuth.name,
        email: store.adminAuth.email,
        whatsapp: store.adminAuth.whatsapp,
        address: store.adminAuth.address,
      },
      settings: store.appSettings,
    });
  });

  api.delete('/admin/dossiers/:id', requireAdmin, (req, res) => {
    const idx = store.subscriptions.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Dossier introuvable.' });
      return;
    }
    const [removed] = store.subscriptions.splice(idx, 1);
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'SUPPRESSION_DEFINITIVE_DOSSIER',
      'Confidentialité',
      removed.id,
      'Supprimé',
      'SUCCES',
      String(req.body?.reason || 'Suppression à la suite d’une demande de confidentialité.')
    );
    saveStore(store);
    res.json({ deleted: true, id: removed.id });
  });

  // --- Admin Compatibility Rules Management ---
  api.get('/admin/compatibility', requireAdmin, (_req, res) => {
    res.json({
      version: store.compatibilityRulesVersion,
      rules: store.compatibilityRules,
    });
  });

  api.put('/admin/compatibility/:id', requireAdmin, (req, res) => {
    const idx = store.compatibilityRules.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Règle de compatibilité introuvable.' });
      return;
    }
    const prev = store.compatibilityRules[idx];
    const allowedStatuses: CompatibilityStatus[] = [
      'COMPATIBLE',
      'COMPATIBLE_VIGILANCE',
      'NON_COMPATIBLE',
      'NON_CONFIGURE',
    ];
    let nextStatus: CompatibilityStatus = allowedStatuses.includes(req.body?.status)
      ? req.body.status
      : prev.status;

    // Enforce priority rule: FEU + FEU cannot be downgraded silently to plain COMPATIBLE
    if (prev.elementA === 'FEU' && prev.elementB === 'FEU' && nextStatus === 'COMPATIBLE') {
      res.status(400).json({
        error:
          'Règle de cohérence : Feu + Feu doit rester en « Compatible avec forte vigilance » (ou « Non compatible »).',
      });
      return;
    }

    const nextVerNum = Number(store.compatibilityRulesVersion.replace(/\D/g, '') || 1) + 1;
    const nextVersion = `compat-v${nextVerNum}`;
    const updated: CompatibilityRule = {
      ...prev,
      status: nextStatus,
      interpretation:
        typeof req.body?.interpretation === 'string' && req.body.interpretation.trim()
          ? req.body.interpretation.trim()
          : prev.interpretation,
      genderNote:
        typeof req.body?.genderNote === 'string' ? req.body.genderNote.trim() : prev.genderNote,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
    };

    store.compatibilityRules[idx] = updated;
    store.compatibilityRulesVersion = nextVersion;

    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'MODIFICATION_REGLE_COMPATIBILITE',
      'Compatibilité',
      `${prev.title} (${prev.status})`,
      `${updated.title} (${updated.status}) · ${nextVersion}`,
      'SUCCES',
      String(req.body?.reason || 'Mise à jour de la grille officielle de compatibilité.')
    );
    saveStore(store);

    res.json({ version: nextVersion, rule: updated, rules: store.compatibilityRules });
  });

  // --- Admin Privacy Requests ---
  api.get('/admin/privacy-requests', requireAdmin, (_req, res) => {
    res.json({ requests: store.privacyRequests });
  });

  api.put('/admin/privacy-requests/:id', requireAdmin, (req, res) => {
    const found = store.privacyRequests.find((p) => p.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Demande introuvable.' });
      return;
    }
    found.status = req.body?.status === 'TRAITEE' ? 'TRAITEE' : 'EN_ATTENTE';
    found.adminNote = String(req.body?.adminNote || found.adminNote).trim().slice(0, 600);
    found.resolvedAt = found.status === 'TRAITEE' ? new Date().toISOString() : null;
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'TRAITEMENT_DEMANDE_CONFIDENTIALITE',
      'Confidentialité',
      `${found.id} (${found.dossierId})`,
      found.status,
      'SUCCES',
      found.adminNote || 'Demande traitée.'
    );
    saveStore(store);
    res.json({ request: found });
  });

  // --- Abjad Reference & Versions (Super Admin Only) ---
  api.get('/abjad', requireAdmin, (_req, res) => {
    res.json({
      activeVersion: getActiveVersion(store),
      versions: store.abjadVersions,
    });
  });

  api.get('/abjad/letters', requireAdmin, (req, res) => {
    const versionParam = typeof req.query.version === 'string' ? req.query.version : '';
    const target = versionParam
      ? store.abjadVersions.find((v) => v.version === versionParam)
      : getActiveVersion(store);
    if (!target) {
      res.status(404).json({ error: `Version Abjad introuvable : ${versionParam}` });
      return;
    }
    res.json({ version: target.version, letters: target.letters });
  });

  api.put('/abjad/letters/:letter', requireAdmin, (req, res) => {
    const letterChar = decodeURIComponent(req.params.letter);
    const newValue = Number(req.body?.value);
    const reason = String(req.body?.reason || '').trim();
    const explanation =
      typeof req.body?.explanation === 'string' ? req.body.explanation.trim() : undefined;

    if (!Number.isInteger(newValue) || newValue <= 0 || newValue > 100000) {
      res.status(400).json({ error: 'La valeur Abjad doit être un entier positif valide.' });
      return;
    }
    if (!reason) {
      res.status(400).json({ error: 'Un motif de modification est obligatoire.' });
      return;
    }

    const current = getActiveVersion(store);
    const existing = current.letters.find((l) => l.letter === letterChar);
    if (!existing) {
      res.status(404).json({ error: `Lettre introuvable : ${letterChar}` });
      return;
    }

    const newVersionNum = store.abjadVersions.length + 1;
    const newVersionId = `maghrebi-v${newVersionNum}`;
    const updatedLetters: AbjadLetter[] = current.letters.map((l) =>
      l.letter === letterChar
        ? { ...l, value: newValue, explanation: explanation ?? l.explanation }
        : { ...l }
    );

    store.abjadVersions.forEach((v) => {
      v.isActive = false;
    });
    const newVersion = {
      version: newVersionId,
      label: `Abjad maghrébin — Version v${newVersionNum}`,
      createdAt: new Date().toISOString(),
      createdBy: store.adminAuth.name,
      note: `Modification de « ${letterChar} » (${existing.value} → ${newValue}) : ${reason}`,
      isActive: true,
      letters: updatedLetters,
    };
    store.abjadVersions.unshift(newVersion);

    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'MODIFICATION_LETTRE_ABJAD',
      'Alphabet Abjad',
      `${current.version} · ${letterChar} = ${existing.value}`,
      `${newVersionId} · ${letterChar} = ${newValue}`,
      'SUCCES',
      reason
    );
    saveStore(store);

    res.json({ activeVersion: newVersion, versions: store.abjadVersions });
  });

  api.post('/abjad/versions/:version/restore', requireAdmin, (req, res) => {
    const targetId = req.params.version;
    const target = store.abjadVersions.find((v) => v.version === targetId);
    if (!target) {
      res.status(404).json({ error: `Version introuvable : ${targetId}` });
      return;
    }
    const prev = getActiveVersion(store);
    store.abjadVersions.forEach((v) => {
      v.isActive = v.version === targetId;
    });
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'RESTAURATION_VERSION_ABJAD',
      'Alphabet Abjad',
      prev.version,
      targetId,
      'SUCCES',
      String(req.body?.reason || `Restauration de la version ${targetId}.`)
    );
    saveStore(store);
    res.json({ activeVersion: target, versions: store.abjadVersions });
  });

  // --- Transcription & Calculation (Super Admin Only) ---
  api.post('/transcriptions/propose', requireAdmin, (req, res) => {
    const input = String(req.body?.text || '');
    res.json(proposeArabicTranscription(input));
  });

  api.post('/calculate', requireAdmin, (req, res) => {
    const arabicText = String(req.body?.arabic_text || req.body?.arabicText || '');
    const versionParam = req.body?.abjad_version || req.body?.abjadVersion;
    const systemMode = req.body?.system_mode === 'mashriqi' ? 'mashriqi' : 'maghrebi';
    const targetVersion = versionParam
      ? store.abjadVersions.find((v) => v.version === versionParam)
      : getActiveVersion(store);

    if (!targetVersion) {
      res.status(400).json({ error: `Version Abjad inconnue ou inactive : ${versionParam}` });
      return;
    }

    try {
      const calc = calculateAbjad(arabicText, targetVersion.letters, targetVersion.version, {
        normalizeAlifVariants: req.body?.options?.normalizeAlifVariants ?? true,
        normalizeTaMarbuta: req.body?.options?.normalizeTaMarbuta ?? true,
        normalizeAlifMaqsura: req.body?.options?.normalizeAlifMaqsura ?? true,
        stripTashkil: req.body?.options?.stripTashkil ?? true,
        ignoreStandaloneHamza: req.body?.options?.ignoreStandaloneHamza ?? true,
        systemMode,
      });
      const element = store.elements.find((e) => e.code === calc.elementCode) || store.elements[0];
      res.json({ ...calc, element, systemMode });
    } catch (err) {
      if (err instanceof AbjadValidationError) {
        res.status(400).json({ error: err.message, unsupportedChars: err.unsupportedChars });
        return;
      }
      res.status(500).json({ error: 'Erreur interne lors du calcul.' });
    }
  });

  // --- Analyses CRUD (Super Admin Only) ---
  api.get('/analyses', requireAdmin, (_req, res) => {
    res.json({ analyses: store.analyses });
  });

  api.post('/analyses', requireAdmin, (req, res) => {
    const arabicText = String(req.body?.arabicText || req.body?.arabic_text || '');
    const originalName = String(req.body?.originalName || arabicText).trim().slice(0, 120);
    const label = String(req.body?.label || originalName || 'Analyse Abjad').trim().slice(0, 140);
    const notes = String(req.body?.notes || '').trim().slice(0, 1000);
    const transcriptionMethod = String(
      req.body?.transcriptionMethod || 'Saisie arabe directe'
    ).trim();
    const rawStatus = String(req.body?.transcriptionStatus || 'SAISIE_DIRECTE').toUpperCase();
    const transcriptionStatus: TranscriptionStatus =
      rawStatus === 'VALIDEE'
        ? 'VALIDEE'
        : rawStatus === 'PROPOSEE'
          ? 'PROPOSEE'
          : 'SAISIE_DIRECTE';

    const activeVersion = getActiveVersion(store);
    try {
      const calc = calculateAbjad(arabicText, activeVersion.letters, activeVersion.version, {
        normalizeAlifVariants: req.body?.options?.normalizeAlifVariants ?? true,
        normalizeTaMarbuta: req.body?.options?.normalizeTaMarbuta ?? true,
        normalizeAlifMaqsura: req.body?.options?.normalizeAlifMaqsura ?? true,
        stripTashkil: req.body?.options?.stripTashkil ?? true,
        ignoreStandaloneHamza: req.body?.options?.ignoreStandaloneHamza ?? true,
      });

      const elem = store.elements.find((e) => e.code === calc.elementCode)!;
      const now = new Date().toISOString();
      const record: AnalysisRecord = {
        id: formatAnalysisId(store.nextAnalysisSeq++),
        label,
        originalName,
        arabicText: calc.originalText,
        normalizedText: calc.normalizedText,
        transcriptionMethod,
        transcriptionStatus,
        validatedBy: transcriptionStatus === 'VALIDEE' ? store.adminAuth.name : null,
        letters: calc.letters,
        normalizationSteps: calc.normalizationSteps,
        total: calc.total,
        quotient: calc.quotient,
        remainder: calc.remainder,
        element: { ...elem },
        abjadVersion: activeVersion.version,
        createdBy: store.adminAuth.name,
        createdByRole: 'SEYDINA_EXPERT',
        createdAt: now,
        updatedAt: now,
        archived: false,
        deleted: false,
        isReferenceExample: false,
        notes,
        version: 1,
      };

      store.analyses.unshift(record);
      appendAudit(
        store,
        store.adminAuth.name,
        'SEYDINA_EXPERT',
        'CREATION_ANALYSE',
        'Analyses',
        '—',
        `${record.id} · ${record.arabicText} = ${record.total} (${record.element.name})`,
        'SUCCES',
        `Calcul exécuté côté serveur sur ${activeVersion.version}.`
      );
      saveStore(store);

      res.status(201).json(record);
    } catch (err) {
      if (err instanceof AbjadValidationError) {
        res.status(400).json({ error: err.message, unsupportedChars: err.unsupportedChars });
        return;
      }
      res.status(500).json({ error: 'Impossible d’enregistrer l’analyse.' });
    }
  });

  api.post('/analyses/:id/validate-transcription', requireAdmin, (req, res) => {
    const found = store.analyses.find((a) => a.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Analyse introuvable.' });
      return;
    }
    found.transcriptionStatus = 'VALIDEE';
    found.validatedBy = store.adminAuth.name;
    found.updatedAt = new Date().toISOString();
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'VALIDATION_TRANSCRIPTION',
      'Transcription',
      found.id,
      'VALIDEE',
      'SUCCES',
      `Transcription « ${found.arabicText} » validée.`
    );
    saveStore(store);
    res.json(found);
  });

  api.post('/analyses/:id/duplicate', requireAdmin, (req, res) => {
    const src = store.analyses.find((a) => a.id === req.params.id);
    if (!src) {
      res.status(404).json({ error: 'Analyse introuvable.' });
      return;
    }
    const now = new Date().toISOString();
    const copy: AnalysisRecord = {
      ...src,
      id: formatAnalysisId(store.nextAnalysisSeq++),
      label: `${src.label} (copie)`,
      createdBy: store.adminAuth.name,
      createdByRole: 'SEYDINA_EXPERT',
      createdAt: now,
      updatedAt: now,
      archived: false,
      deleted: false,
      isReferenceExample: false,
      version: src.version + 1,
    };
    store.analyses.unshift(copy);
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'DUPLICATION_ANALYSE',
      'Analyses',
      src.id,
      copy.id,
      'SUCCES',
      'Duplication contrôlée.'
    );
    saveStore(store);
    res.status(201).json(copy);
  });

  api.patch('/analyses/:id/archive', requireAdmin, (req, res) => {
    const found = store.analyses.find((a) => a.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Analyse introuvable.' });
      return;
    }
    const nextArchived = Boolean(req.body?.archived);
    found.archived = nextArchived;
    found.updatedAt = new Date().toISOString();
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      nextArchived ? 'ARCHIVAGE_ANALYSE' : 'DESARCHIVAGE_ANALYSE',
      'Analyses',
      found.id,
      `archived=${nextArchived}`,
      'SUCCES',
      nextArchived ? 'Analyse archivée.' : 'Analyse désarchivée.'
    );
    saveStore(store);
    res.json(found);
  });

  api.delete('/analyses/:id', requireAdmin, (req, res) => {
    const found = store.analyses.find((a) => a.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Analyse introuvable.' });
      return;
    }
    found.deleted = true;
    found.updatedAt = new Date().toISOString();
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'SUPPRESSION_LOGIQUE_ANALYSE',
      'Analyses',
      found.id,
      'corbeille',
      'SUCCES',
      'Suppression logique réversible.'
    );
    saveStore(store);
    res.json(found);
  });

  api.post('/analyses/:id/restore', requireAdmin, (req, res) => {
    const found = store.analyses.find((a) => a.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Analyse introuvable.' });
      return;
    }
    found.deleted = false;
    found.archived = false;
    found.updatedAt = new Date().toISOString();
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'RESTAURATION_ANALYSE',
      'Analyses',
      found.id,
      'active',
      'SUCCES',
      'Analyse restaurée.'
    );
    saveStore(store);
    res.json(found);
  });

  // --- Elements & Correspondences (Super Admin Only) ---
  api.get('/elements', requireAdmin, (_req, res) => {
    res.json({ elements: store.elements });
  });

  api.put('/elements/:code', requireAdmin, (req, res) => {
    const code = req.params.code.toUpperCase() as ElementCode;
    const idx = store.elements.findIndex((e) => e.code === code);
    if (idx === -1) {
      res.status(404).json({ error: `Élément introuvable : ${code}` });
      return;
    }

    const prev = store.elements[idx];
    const body = req.body as Partial<ElementCorrespondence> & { reason?: string };
    const updated: ElementCorrespondence = {
      ...prev,
      day: typeof body.day === 'string' && body.day.trim() ? body.day.trim() : prev.day,
      colors: Array.isArray(body.colors) && body.colors.length > 0 ? body.colors.map(String) : prev.colors,
      charities:
        Array.isArray(body.charities) && body.charities.length > 0
          ? body.charities.map(String)
          : prev.charities,
      zikrName:
        typeof body.zikrName === 'string' && body.zikrName.trim()
          ? body.zikrName.trim()
          : prev.zikrName,
      zikrArabic:
        typeof body.zikrArabic === 'string' && body.zikrArabic.trim()
          ? body.zikrArabic.trim()
          : prev.zikrArabic,
      zikrCount:
        typeof body.zikrCount === 'number' && Number.isInteger(body.zikrCount) && body.zikrCount > 0
          ? body.zikrCount
          : prev.zikrCount,
      description: typeof body.description === 'string' ? body.description.trim() : prev.description,
      referenceNote:
        typeof body.referenceNote === 'string' ? body.referenceNote.trim() : prev.referenceNote,
      active: typeof body.active === 'boolean' ? body.active : prev.active,
      validatedBy: store.adminAuth.name,
      version: `elements-v${Number(prev.version.replace(/\D/g, '') || 2) + 1}`,
      updatedAt: new Date().toISOString(),
    };

    store.elements[idx] = updated;
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'MODIFICATION_CORRESPONDANCE',
      'Quatre éléments',
      `${prev.name} · ${prev.day} · ${prev.colors.join('/')}`,
      `${updated.name} · ${updated.day} · ${updated.colors.join('/')}`,
      'SUCCES',
      String(body.reason || 'Mise à jour de la fiche élément.')
    );
    saveStore(store);
    res.json({ element: updated, elements: store.elements });
  });

  // --- Knowledge Library (Super Admin Only) ---
  api.get('/knowledge', requireAdmin, (_req, res) => {
    res.json({ articles: store.articles });
  });

  api.post('/knowledge', requireAdmin, (req, res) => {
    const now = new Date().toISOString();
    const article: KnowledgeArticle = {
      id: `DOC-${String(store.articles.length + 1).padStart(3, '0')}`,
      title: String(req.body?.title || '').trim(),
      category: req.body?.category || 'Méthode',
      author: String(req.body?.author || store.adminAuth.name).trim(),
      status: (req.body?.status as ArticleStatus) || 'BROUILLON',
      summary: String(req.body?.summary || '').trim(),
      content: String(req.body?.content || '').trim(),
      arabicExcerpt: req.body?.arabicExcerpt ? String(req.body.arabicExcerpt).trim() : undefined,
      references: Array.isArray(req.body?.references)
        ? req.body.references.map(String).filter(Boolean)
        : [],
      version: '1.0',
      publishedAt: now,
      updatedAt: now,
    };
    if (!article.title || !article.content) {
      res.status(400).json({ error: 'Le titre et le contenu de l’article sont requis.' });
      return;
    }
    store.articles.unshift(article);
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'CREATION_ARTICLE',
      'Bibliothèque',
      '—',
      `${article.id} · ${article.title}`,
      'SUCCES',
      'Nouveau contenu ajouté.'
    );
    saveStore(store);
    res.status(201).json(article);
  });

  api.put('/knowledge/:id', requireAdmin, (req, res) => {
    const idx = store.articles.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Article introuvable.' });
      return;
    }
    const prev = store.articles[idx];
    const parts = prev.version.split('.').map(Number);
    const updated: KnowledgeArticle = {
      ...prev,
      title:
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim()
          : prev.title,
      category: req.body?.category || prev.category,
      author:
        typeof req.body?.author === 'string' && req.body.author.trim()
          ? req.body.author.trim()
          : prev.author,
      status: (req.body?.status as ArticleStatus) || prev.status,
      summary: typeof req.body?.summary === 'string' ? req.body.summary.trim() : prev.summary,
      content: typeof req.body?.content === 'string' ? req.body.content.trim() : prev.content,
      arabicExcerpt:
        typeof req.body?.arabicExcerpt === 'string'
          ? req.body.arabicExcerpt.trim()
          : prev.arabicExcerpt,
      references: Array.isArray(req.body?.references)
        ? req.body.references.map(String).filter(Boolean)
        : prev.references,
      version: `${parts[0] || 1}.${(parts[1] || 0) + 1}`,
      updatedAt: new Date().toISOString(),
    };
    store.articles[idx] = updated;
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'MODIFICATION_ARTICLE',
      'Bibliothèque',
      `${prev.id} v${prev.version}`,
      `${updated.id} v${updated.version}`,
      'SUCCES',
      'Mise à jour éditoriale.'
    );
    saveStore(store);
    res.json(updated);
  });

  // --- Audit & Tests ---
  api.get('/audit', requireAdmin, (_req, res) => {
    res.json({ auditLogs: store.auditLogs });
  });

  api.get('/tests', requireAdmin, (_req, res) => {
    const active = getActiveVersion(store);
    const abjadTests = runReferenceTests(active.letters, store.elements);
    const compatTests = buildCompatibilityTests(store);
    const all = [...abjadTests, ...compatTests];
    res.json({
      activeVersion: active.version,
      compatibilityVersion: store.compatibilityRulesVersion,
      executedAt: new Date().toISOString(),
      passedCount: all.filter((r) => r.passed).length,
      totalCount: all.length,
      results: all,
    });
  });

  // --- Backup Export & Restore (strictly admin, excludes admin passwordHash from download? Keep safely!) ---
  api.get('/export/backup', requireAdmin, (_req, res) => {
    const snapshot: StoreSnapshot = {
      ...store,
      adminAuth: { ...store.adminAuth, passwordHash: null },
      exportedAt: new Date().toISOString(),
    };
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'EXPORT_SAUVEGARDE',
      'Sauvegardes',
      '—',
      `Export JSON (${store.subscriptions.length} dossiers, ${store.analyses.length} analyses)`,
      'SUCCES',
      'Sauvegarde téléchargée (identifiants admin exclus).'
    );
    saveStore(store);
    res.setHeader('Content-Disposition', 'attachment; filename="sunu-poids-mystique-backup.json"');
    res.json(snapshot);
  });

  api.post('/export/restore', requireAdmin, (req, res) => {
    const incoming = req.body as Partial<StoreSnapshot>;
    if (
      !incoming ||
      !Array.isArray(incoming.abjadVersions) ||
      !Array.isArray(incoming.elements) ||
      !Array.isArray(incoming.analyses)
    ) {
      res.status(400).json({ error: 'Format de sauvegarde JSON invalide.' });
      return;
    }
    store.abjadVersions = incoming.abjadVersions;
    store.elements = incoming.elements;
    store.analyses = incoming.analyses;
    if (Array.isArray(incoming.compatibilityRules)) {
      store.compatibilityRules = incoming.compatibilityRules;
    }
    if (typeof incoming.compatibilityRulesVersion === 'string') {
      store.compatibilityRulesVersion = incoming.compatibilityRulesVersion;
    }
    if (incoming.appSettings) {
      store.appSettings = sanitizeAppSettings(incoming.appSettings);
      store.adminAuth.whatsapp = store.appSettings.officialPhone;
      store.adminAuth.address = store.appSettings.address;
    }
    if (Array.isArray(incoming.subscriptions)) store.subscriptions = incoming.subscriptions;
    if (Array.isArray(incoming.notifications)) store.notifications = incoming.notifications;
    if (incoming.passwordCounters && typeof incoming.passwordCounters === 'object') {
      store.passwordCounters = incoming.passwordCounters;
    }
    if (Array.isArray(incoming.privacyRequests)) store.privacyRequests = incoming.privacyRequests;
    if (Array.isArray(incoming.articles)) store.articles = incoming.articles;
    if (typeof incoming.nextAnalysisSeq === 'number') {
      store.nextAnalysisSeq = incoming.nextAnalysisSeq;
    }
    if (typeof incoming.nextDossierSeq === 'number') {
      store.nextDossierSeq = incoming.nextDossierSeq;
    }
    appendAudit(
      store,
      store.adminAuth.name,
      'SEYDINA_EXPERT',
      'RESTAURATION_SAUVEGARDE',
      'Sauvegardes',
      'État précédent',
      `Restauré (${store.subscriptions.length} dossiers, ${store.analyses.length} analyses)`,
      'SUCCES',
      'Restauration depuis un fichier de sauvegarde JSON (mot de passe admin conservé).'
    );
    saveStore(store);
    res.json({ restored: true, analysesCount: store.analyses.length });
  });

  app.use('/api/v1', api);

  // Dynamic SEO endpoints (robots.txt & sitemap.xml)
  const resolveBaseUrl = (req: express.Request): string => {
    const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (envUrl && /^https?:\/\//i.test(envUrl)) return envUrl;
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol;
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
    return host ? `${proto}://${host}` : 'http://localhost:3000';
  };

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain').send(
      [
        "# Sunu Poids Mystique — Politique d'indexation",
        'User-agent: *',
        'Allow: /',
        'Allow: /?page=subscriptions',
        'Disallow: /api/',
        'Disallow: /data/',
        'Disallow: /?page=tracking',
        'Disallow: /?page=admin',
        'Disallow: /?page=dashboard',
        'Disallow: /?page=new-analysis',
        'Disallow: /?page=history',
        'Disallow: /?page=abjad',
        'Disallow: /?page=elements',
        'Disallow: /?page=compatibility',
        'Disallow: /?page=library',
        'Disallow: /?page=documents',
        `Sitemap: ${baseUrl}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    const today = new Date().toISOString().slice(0, 10);
    const urls = [
      { loc: `${baseUrl}/`, changefreq: 'weekly', priority: '1.0' },
      { loc: `${baseUrl}/?page=subscriptions`, changefreq: 'weekly', priority: '0.95' },
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url>\n    <loc>${u.loc.replace(/&/g, '&amp;')}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n')}\n</urlset>\n`;
    res.type('application/xml').send(xml);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      try {
        const baseUrl = resolveBaseUrl(req);
        const page = typeof req.query.page === 'string' ? req.query.page : '';
        const canonical = page ? `${baseUrl}/?page=${encodeURIComponent(page)}` : `${baseUrl}/`;
        let html = fs.readFileSync(indexHtmlPath, 'utf-8');
        html = html
          .replace(/content="\/og-image\.png"/g, `content="${baseUrl}/og-image.png"`)
          .replace(
            '</head>',
            `    <link rel="canonical" href="${canonical}" />\n    <meta property="og:url" content="${canonical}" />\n  </head>`
          );
        res.type('html').send(html);
      } catch {
        res.sendFile(indexHtmlPath);
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Sunu Poids Mystique v2 running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
