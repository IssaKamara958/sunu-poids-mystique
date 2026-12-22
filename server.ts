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
import { createInitialStore, ROLE_DEFINITIONS } from './shared/seedData.ts';
import type {
  AbjadLetter,
  AnalysisRecord,
  ArticleStatus,
  AuditLogEntry,
  DashboardMetrics,
  ElementCode,
  ElementCorrespondence,
  KnowledgeArticle,
  StoreSnapshot,
  TranscriptionStatus,
  UserRole,
} from './shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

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
    return JSON.parse(raw) as StoreSnapshot;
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

function getActor(req: express.Request): { name: string; role: UserRole } {
  const rawRole = String(req.headers['x-spm-role'] || 'SUPER_ADMIN').toUpperCase();
  const validRole = (rawRole in ROLE_DEFINITIONS ? rawRole : 'USER') as UserRole;
  const rawName = req.headers['x-spm-user'];
  const name =
    typeof rawName === 'string' && rawName.trim()
      ? decodeURIComponent(rawName).slice(0, 80)
      : ROLE_DEFINITIONS[validRole].label;
  return { name, role: validRole };
}

function appendAudit(
  store: StoreSnapshot,
  actor: { name: string; role: UserRole },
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
    actorName: actor.name,
    actorRole: actor.role,
    action,
    module,
    oldValue,
    newValue,
    result,
    reason,
  });
}

function getActiveVersion(store: StoreSnapshot) {
  return (
    store.abjadVersions.find((v) => v.isActive) || store.abjadVersions[0]
  );
}

function formatAnalysisId(seq: number): string {
  const year = new Date().getFullYear();
  return `SPM-${year}-${String(seq).padStart(6, '0')}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  const store = ensureStore();

  // API v1
  const api = express.Router();

  api.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Sunu Poids Mystique API', version: '1.0.0' });
  });

  api.get('/roles', (_req, res) => {
    res.json({ roles: Object.values(ROLE_DEFINITIONS), users: store.users });
  });

  api.get('/dashboard', (_req, res) => {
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

  // Abjad Reference & Versions
  api.get('/abjad', (_req, res) => {
    res.json({
      activeVersion: getActiveVersion(store),
      versions: store.abjadVersions,
    });
  });

  api.get('/abjad/letters', (req, res) => {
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

  api.put('/abjad/letters/:letter', (req, res) => {
    const actor = getActor(req);
    const perms = ROLE_DEFINITIONS[actor.role];
    if (!perms.canEditAbjad) {
      appendAudit(
        store,
        actor,
        'MODIFICATION_ABJAD_REFUSEE',
        'Alphabet Abjad',
        req.params.letter,
        String(req.body?.value ?? ''),
        'REFUSE',
        'Rôle non autorisé à modifier le référentiel Abjad.'
      );
      saveStore(store);
      res.status(403).json({
        error: 'Seul le profil Seydina / Expert ou Super administrateur peut modifier le référentiel Abjad.',
      });
      return;
    }

    const letterChar = decodeURIComponent(req.params.letter);
    const newValue = Number(req.body?.value);
    const reason = String(req.body?.reason || '').trim();
    const explanation = typeof req.body?.explanation === 'string' ? req.body.explanation.trim() : undefined;

    if (!Number.isInteger(newValue) || newValue <= 0 || newValue > 100000) {
      res.status(400).json({ error: 'La valeur Abjad doit être un entier positif valide.' });
      return;
    }
    if (!reason) {
      res.status(400).json({ error: 'Un motif de modification est obligatoire pour la traçabilité.' });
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
        ? {
            ...l,
            value: newValue,
            explanation: explanation ?? l.explanation,
          }
        : { ...l }
    );

    store.abjadVersions.forEach((v) => {
      v.isActive = false;
    });
    const newVersion = {
      version: newVersionId,
      label: `Abjad maghrébin — Version v${newVersionNum}`,
      createdAt: new Date().toISOString(),
      createdBy: actor.name,
      note: `Modification de « ${letterChar} » (${existing.value} → ${newValue}) : ${reason}`,
      isActive: true,
      letters: updatedLetters,
    };
    store.abjadVersions.unshift(newVersion);

    appendAudit(
      store,
      actor,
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

  api.post('/abjad/versions/:version/restore', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canEditAbjad) {
      res.status(403).json({
        error: 'Seul le profil Seydina / Expert ou Super administrateur peut restaurer une version.',
      });
      return;
    }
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
      actor,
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

  // Transcription proposal helper
  api.post('/transcriptions/propose', (req, res) => {
    const input = String(req.body?.text || '');
    res.json(proposeArabicTranscription(input));
  });

  // Server-side calculation engine (does not persist unless POST /analyses)
  api.post('/calculate', (req, res) => {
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
      const element =
        store.elements.find((e) => e.code === calc.elementCode) || store.elements[0];
      res.json({ ...calc, element, systemMode });
    } catch (err) {
      if (err instanceof AbjadValidationError) {
        res.status(400).json({
          error: err.message,
          unsupportedChars: err.unsupportedChars,
        });
        return;
      }
      res.status(500).json({ error: 'Erreur interne lors du calcul.' });
    }
  });

  // Analyses CRUD + Archive + Logical Delete + Restore
  api.get('/analyses', (_req, res) => {
    res.json({ analyses: store.analyses });
  });

  api.get('/analyses/:id', (req, res) => {
    const found = store.analyses.find((a) => a.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Analyse introuvable.' });
      return;
    }
    res.json(found);
  });

  api.post('/analyses', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canCreateAnalysis) {
      res.status(403).json({ error: 'Le rôle Lecteur ne peut pas enregistrer de nouvelles analyses.' });
      return;
    }

    const arabicText = String(req.body?.arabicText || req.body?.arabic_text || '');
    const originalName = String(req.body?.originalName || arabicText).trim().slice(0, 120);
    const label = String(req.body?.label || originalName || 'Analyse Abjad').trim().slice(0, 140);
    const notes = String(req.body?.notes || '').trim().slice(0, 1000);
    const transcriptionMethod = String(
      req.body?.transcriptionMethod || 'Saisie arabe directe'
    ).trim();
    const rawStatus = String(req.body?.transcriptionStatus || 'SAISIE_DIRECTE').toUpperCase();
    const transcriptionStatus: TranscriptionStatus =
      rawStatus === 'VALIDEE' && ROLE_DEFINITIONS[actor.role].canValidateTranscriptions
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
        validatedBy: transcriptionStatus === 'VALIDEE' ? actor.name : null,
        letters: calc.letters,
        normalizationSteps: calc.normalizationSteps,
        total: calc.total,
        quotient: calc.quotient,
        remainder: calc.remainder,
        element: { ...elem },
        abjadVersion: activeVersion.version,
        createdBy: actor.name,
        createdByRole: actor.role,
        createdAt: now,
        updatedAt: now,
        archived: false,
        deleted: false,
        notes,
        version: 1,
      };

      store.analyses.unshift(record);
      appendAudit(
        store,
        actor,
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

  api.post('/analyses/:id/validate-transcription', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canValidateTranscriptions) {
      res.status(403).json({
        error: 'Seul le profil Seydina / Expert ou Super administrateur peut valider une transcription.',
      });
      return;
    }
    const found = store.analyses.find((a) => a.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Analyse introuvable.' });
      return;
    }
    const oldStatus = found.transcriptionStatus;
    found.transcriptionStatus = 'VALIDEE';
    found.validatedBy = actor.name;
    found.updatedAt = new Date().toISOString();
    appendAudit(
      store,
      actor,
      'VALIDATION_TRANSCRIPTION',
      'Transcription',
      `${found.id} (${oldStatus})`,
      `${found.id} (VALIDEE)`,
      'SUCCES',
      `Transcription « ${found.arabicText} » validée.`
    );
    saveStore(store);
    res.json(found);
  });

  api.post('/analyses/:id/duplicate', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canCreateAnalysis) {
      res.status(403).json({ error: 'Action non autorisée pour ce rôle.' });
      return;
    }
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
      createdBy: actor.name,
      createdByRole: actor.role,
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
      actor,
      'DUPLICATION_ANALYSE',
      'Analyses',
      src.id,
      copy.id,
      'SUCCES',
      'Duplication contrôlée d’une analyse existante.'
    );
    saveStore(store);
    res.status(201).json(copy);
  });

  api.patch('/analyses/:id/archive', (req, res) => {
    const actor = getActor(req);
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
      actor,
      nextArchived ? 'ARCHIVAGE_ANALYSE' : 'DESARCHIVAGE_ANALYSE',
      'Analyses',
      `${found.id} (archived=${!nextArchived})`,
      `${found.id} (archived=${nextArchived})`,
      'SUCCES',
      nextArchived ? 'Analyse archivée.' : 'Analyse restaurée depuis les archives.'
    );
    saveStore(store);
    res.json(found);
  });

  api.delete('/analyses/:id', (req, res) => {
    const actor = getActor(req);
    const found = store.analyses.find((a) => a.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Analyse introuvable.' });
      return;
    }
    found.deleted = true;
    found.updatedAt = new Date().toISOString();
    appendAudit(
      store,
      actor,
      'SUPPRESSION_LOGIQUE_ANALYSE',
      'Analyses',
      `${found.id} (active)`,
      `${found.id} (corbeille)`,
      'SUCCES',
      'Suppression logique réversible.'
    );
    saveStore(store);
    res.json(found);
  });

  api.post('/analyses/:id/restore', (req, res) => {
    const actor = getActor(req);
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
      actor,
      'RESTAURATION_ANALYSE',
      'Analyses',
      `${found.id} (corbeille)`,
      `${found.id} (active)`,
      'SUCCES',
      'Analyse restaurée.'
    );
    saveStore(store);
    res.json(found);
  });

  // Elements & Correspondences
  api.get('/elements', (_req, res) => {
    res.json({ elements: store.elements });
  });

  api.put('/elements/:code', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canEditElements) {
      appendAudit(
        store,
        actor,
        'MODIFICATION_ELEMENT_REFUSEE',
        'Quatre éléments',
        req.params.code,
        'Tentative non autorisée',
        'REFUSE',
        'Rôle non autorisé à modifier les correspondances.'
      );
      saveStore(store);
      res.status(403).json({
        error: 'Seul le profil Seydina / Expert ou Super administrateur peut modifier les correspondances.',
      });
      return;
    }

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
      validatedBy: actor.name,
      version: `elements-v${Number(prev.version.replace(/\D/g, '') || 1) + 1}`,
      updatedAt: new Date().toISOString(),
    };

    store.elements[idx] = updated;
    appendAudit(
      store,
      actor,
      'MODIFICATION_CORRESPONDANCE',
      'Quatre éléments',
      `${prev.name} · ${prev.day} · ${prev.zikrName} (${prev.zikrCount})`,
      `${updated.name} · ${updated.day} · ${updated.zikrName} (${updated.zikrCount})`,
      'SUCCES',
      String(body.reason || 'Mise à jour de la fiche élément.')
    );
    saveStore(store);
    res.json({ element: updated, elements: store.elements });
  });

  // Knowledge Library
  api.get('/knowledge', (_req, res) => {
    res.json({ articles: store.articles });
  });

  api.post('/knowledge', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canManageLibrary) {
      res.status(403).json({ error: 'Rôle non autorisé à publier dans la bibliothèque.' });
      return;
    }
    const now = new Date().toISOString();
    const article: KnowledgeArticle = {
      id: `DOC-${String(store.articles.length + 1).padStart(3, '0')}`,
      title: String(req.body?.title || '').trim(),
      category: req.body?.category || 'Méthode',
      author: String(req.body?.author || actor.name).trim(),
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
      actor,
      'CREATION_ARTICLE',
      'Bibliothèque',
      '—',
      `${article.id} · ${article.title} (${article.status})`,
      'SUCCES',
      'Nouveau contenu ajouté à la bibliothèque.'
    );
    saveStore(store);
    res.status(201).json(article);
  });

  api.put('/knowledge/:id', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canManageLibrary) {
      res.status(403).json({ error: 'Rôle non autorisé à modifier la bibliothèque.' });
      return;
    }
    const idx = store.articles.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Article introuvable.' });
      return;
    }
    const prev = store.articles[idx];
    const nextVerParts = prev.version.split('.').map(Number);
    const nextVer = `${nextVerParts[0] || 1}.${(nextVerParts[1] || 0) + 1}`;
    const updated: KnowledgeArticle = {
      ...prev,
      title: typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : prev.title,
      category: req.body?.category || prev.category,
      author: typeof req.body?.author === 'string' && req.body.author.trim() ? req.body.author.trim() : prev.author,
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
      version: nextVer,
      updatedAt: new Date().toISOString(),
    };
    store.articles[idx] = updated;
    appendAudit(
      store,
      actor,
      'MODIFICATION_ARTICLE',
      'Bibliothèque',
      `${prev.id} v${prev.version} (${prev.status})`,
      `${updated.id} v${updated.version} (${updated.status})`,
      'SUCCES',
      'Mise à jour éditoriale.'
    );
    saveStore(store);
    res.json(updated);
  });

  // Audit Log
  api.get('/audit', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canViewAudit) {
      res.status(403).json({
        error: 'Le journal d’audit est réservé aux profils administrateurs et Seydina / Expert.',
      });
      return;
    }
    res.json({ auditLogs: store.auditLogs });
  });

  // Quality Tests Runner
  api.get('/tests', (_req, res) => {
    const active = getActiveVersion(store);
    const results = runReferenceTests(active.letters, store.elements);
    res.json({
      activeVersion: active.version,
      executedAt: new Date().toISOString(),
      passedCount: results.filter((r) => r.passed).length,
      totalCount: results.length,
      results,
    });
  });

  // Backup Export & Restore
  api.get('/export/backup', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canManageBackups) {
      res.status(403).json({ error: 'Export de sauvegarde réservé aux administrateurs.' });
      return;
    }
    const snapshot: StoreSnapshot = {
      ...store,
      exportedAt: new Date().toISOString(),
    };
    appendAudit(
      store,
      actor,
      'EXPORT_SAUVEGARDE',
      'Sauvegardes',
      '—',
      `Export JSON (${store.analyses.length} analyses, ${store.abjadVersions.length} versions)`,
      'SUCCES',
      'Sauvegarde complète téléchargée.'
    );
    saveStore(store);
    res.setHeader('Content-Disposition', 'attachment; filename="sunu-poids-mystique-backup.json"');
    res.json(snapshot);
  });

  api.post('/export/restore', (req, res) => {
    const actor = getActor(req);
    if (!ROLE_DEFINITIONS[actor.role].canManageBackups) {
      res.status(403).json({ error: 'Restauration réservée aux administrateurs.' });
      return;
    }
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
    if (Array.isArray(incoming.articles)) store.articles = incoming.articles;
    if (Array.isArray(incoming.users)) store.users = incoming.users;
    if (typeof incoming.nextAnalysisSeq === 'number') {
      store.nextAnalysisSeq = incoming.nextAnalysisSeq;
    }
    appendAudit(
      store,
      actor,
      'RESTAURATION_SAUVEGARDE',
      'Sauvegardes',
      'État précédent',
      `Restauré (${store.analyses.length} analyses, ${store.abjadVersions.length} versions)`,
      'SUCCES',
      'Restauration depuis un fichier de sauvegarde JSON.'
    );
    saveStore(store);
    res.json({ restored: true, analysesCount: store.analyses.length });
  });

  app.use('/api/v1', api);

  // Vite dev middleware vs static production serve
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Sunu Poids Mystique running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
