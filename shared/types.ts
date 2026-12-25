export type ElementCode = 'TERRE' | 'FEU' | 'AIR' | 'EAU';

export type UserRole =
  | 'SUPER_ADMIN'
  | 'SEYDINA_EXPERT'
  | 'ADMIN'
  | 'RESEARCHER'
  | 'USER'
  | 'READER';

export type ArticleStatus = 'BROUILLON' | 'EN_VALIDATION' | 'PUBLIE' | 'ARCHIVE';

export type TranscriptionStatus = 'PROPOSEE' | 'SAISIE_DIRECTE' | 'VALIDEE';

export type SubscriptionType = 'PERSONNELLE' | 'COUPLE';

export type SexOption = 'HOMME' | 'FEMME' | 'NON_PRECISE';

export type DossierStatus =
  | 'NOUVELLE_INSCRIPTION'
  | 'EN_ATTENTE_TRANSCRIPTION'
  | 'TRANSCRIPTION_A_VALIDER'
  | 'CALCUL_A_EFFECTUER'
  | 'EN_COURS_VERIFICATION'
  | 'RESULTAT_VALIDE'
  | 'RESULTAT_PRET'
  | 'RESULTAT_TRANSMIS'
  | 'ARCHIVE';

export type CompatibilityStatus =
  | 'COMPATIBLE'
  | 'COMPATIBLE_VIGILANCE'
  | 'NON_COMPATIBLE'
  | 'NON_CONFIGURE';

export type PrivacyRequestType = 'ACCES' | 'RECTIFICATION' | 'SUPPRESSION';

export type PaymentStatus = 'ESSAI_24H' | 'PAIEMENT_EN_ATTENTE' | 'RENOUVELE' | 'EXPIRE';

export type NotificationRecipient = 'SUPER_ADMIN' | 'USER';

export type NotificationType =
  | 'NOUVELLE_SOUSCRIPTION'
  | 'RESULTAT_PRET'
  | 'RESULTAT_IMPRIME'
  | 'RESULTAT_MIS_A_JOUR'
  | 'DEMANDE_REUSE'
  | 'REUSE_VALIDE'
  | 'DEMANDE_CONFIDENTIALITE';

export interface AppNotification {
  id: string;
  recipient: NotificationRecipient;
  dossierId: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface RenewalRequest {
  reference: string;
  senderPhone: string;
  amountFcfa: number;
  requestedAt: string;
}

export interface AppSettings {
  officialPhone: string;
  whatsappPhone: string;
  waveEnabled: boolean;
  address: string;
  serviceZones: string[];
  renewalFeeFcfa: number;
  trialDurationHours: number;
  renewalDurationHours: number;
}

export interface PublicAppInfo extends AppSettings {
  adminName: string;
}

export interface RoleDefinition {
  code: UserRole;
  label: string;
  description: string;
  canEditAbjad: boolean;
  canEditElements: boolean;
  canValidateTranscriptions: boolean;
  canManageLibrary: boolean;
  canViewAudit: boolean;
  canManageBackups: boolean;
  canCreateAnalysis: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  lastLogin: string;
}

export interface AbjadLetter {
  letter: string;
  nameFr: string;
  transliteration: string;
  value: number;
  mashriqiValue: number;
  orderMaghrebi: number;
  group: 'unites' | 'dizaines' | 'centaines' | 'milliers';
  isMaghrebiSpecific: boolean;
  explanation: string;
}

export interface AbjadVersion {
  version: string;
  label: string;
  createdAt: string;
  createdBy: string;
  note: string;
  isActive: boolean;
  letters: AbjadLetter[];
}

export interface NormalizationStep {
  original: string;
  normalized: string;
  rule: string;
  count: number;
}

export interface CalculatedLetter {
  index: number;
  originalChar: string;
  letter: string;
  nameFr: string;
  value: number;
  isMaghrebiSpecific: boolean;
}

export interface ElementCorrespondence {
  code: ElementCode;
  name: string;
  nameAr: string;
  remainder: 0 | 1 | 2 | 3;
  day: string;
  colors: string[];
  charities: string[];
  zikrName: string;
  zikrArabic: string;
  zikrCount: number;
  description: string;
  referenceNote: string;
  validatedBy: string;
  version: string;
  updatedAt: string;
  active: boolean;
}

export interface AbjadCalculationResult {
  originalText: string;
  normalizedText: string;
  letters: CalculatedLetter[];
  normalizationSteps: NormalizationStep[];
  total: number;
  quotient: number;
  remainder: 0 | 1 | 2 | 3;
  elementCode: ElementCode;
  abjadVersion: string;
  formulaText: string;
}

export interface CompatibilityRule {
  id: string;
  elementA: ElementCode;
  elementB: ElementCode;
  status: CompatibilityStatus;
  title: string;
  interpretation: string;
  genderNote?: string;
  advantageWhenMale?: ElementCode;
  version: string;
  updatedAt: string;
  active: boolean;
}

export interface CompatibilityEvaluation {
  ruleId: string | null;
  elementA: ElementCode;
  elementB: ElementCode;
  status: CompatibilityStatus;
  label: string;
  interpretation: string;
  genderPrecision: string | null;
  rulesVersion: string;
  disclaimer: string;
}

export interface PersonProfile {
  lastName: string;
  firstName: string;
  sex: SexOption;
  whatsapp?: string;
  email?: string;
  country?: string;
  city?: string;
  pronunciationNote?: string;
  proposedArabic: string;
  arabicText: string;
  transcriptionMethod: string;
  transcriptionSource: 'dictionnaire' | 'phonetique' | 'manuelle';
  transcriptionStatus: TranscriptionStatus;
  validatedBy: string | null;
  calculation: (AbjadCalculationResult & { element: ElementCorrespondence }) | null;
}

export interface SubscriptionDossier {
  id: string;
  type: SubscriptionType;
  status: DossierStatus;
  consentGiven: boolean;
  accessCodeHash: string; // Stored strictly server-side (never returned in API responses)
  person1: PersonProfile;
  person2: PersonProfile | null;
  compatibility: CompatibilityEvaluation | null;
  abjadVersion: string;
  compatibilityRulesVersion: string;
  adminNotes: string;
  resultValidatedBy: string | null;
  resultValidatedAt: string | null;
  transmittedAt: string | null;
  transmissionChannel: 'WHATSAPP' | 'EMAIL' | 'ESPACE_PRIVE' | null;
  paymentStatus: PaymentStatus;
  accessExpiresAt: string;
  accessGrantedHours: number;
  renewalRequest: RenewalRequest | null;
  renewedAt: string | null;
  renewedCount: number;
  createdAt: string;
  updatedAt: string;
  suspended: boolean;
}

/** Public-safe view of a dossier (never includes accessCodeHash) */
export type PublicDossier = Omit<SubscriptionDossier, 'accessCodeHash'>;

export interface PrivacyRequest {
  id: string;
  dossierId: string;
  type: PrivacyRequestType;
  message: string;
  status: 'EN_ATTENTE' | 'TRAITEE';
  createdAt: string;
  resolvedAt: string | null;
  adminNote: string;
}

export interface AdminCredentialState {
  email: string;
  name: string;
  whatsapp: string;
  address: string;
  passwordHash: string | null; // scrypt salt:hash stored strictly server-side
  updatedAt: string | null;
}

export interface AnalysisRecord {
  id: string;
  label: string;
  originalName: string;
  arabicText: string;
  normalizedText: string;
  transcriptionMethod: string;
  transcriptionStatus: TranscriptionStatus;
  validatedBy: string | null;
  letters: CalculatedLetter[];
  normalizationSteps: NormalizationStep[];
  total: number;
  quotient: number;
  remainder: 0 | 1 | 2 | 3;
  element: ElementCorrespondence;
  abjadVersion: string;
  createdBy: string;
  createdByRole: UserRole;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  deleted: boolean;
  isReferenceExample?: boolean;
  notes: string;
  version: number;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  category:
    | 'Méthode'
    | 'Abjad maghrébin'
    | 'Transcription'
    | 'Quatre éléments'
    | 'Gouvernance'
    | 'FAQ';
  author: string;
  status: ArticleStatus;
  summary: string;
  content: string;
  arabicExcerpt?: string;
  references: string[];
  version: string;
  publishedAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  module: string;
  oldValue: string;
  newValue: string;
  result: 'SUCCES' | 'REFUSE' | 'ERREUR';
  reason: string;
}

export interface QualityTestCase {
  id: string;
  category: 'Alphabet' | 'Maghrébin' | 'Calcul' | 'Normalisation' | 'Compatibilité' | 'Sécurité';
  title: string;
  input: string;
  expected: string;
  actual: string;
  passed: boolean;
  note?: string;
}

export interface DashboardMetrics {
  totalUsers: number;
  activeUsers: number;
  totalAnalyses: number;
  analysesToday: number;
  analysesThisMonth: number;
  validatedTranscriptions: number;
  publishedArticles: number;
  totalArticles: number;
  abjadVersionsCount: number;
  auditEventsCount: number;
  activeVersion: string;
  byElement: Record<ElementCode, number>;
  recentActivity: { date: string; count: number }[];
}

export interface AdminDashboardStats {
  totalDossiers: number;
  personalCount: number;
  coupleCount: number;
  pendingCount: number;
  correctionNeededCount: number;
  completedCount: number;
  transmittedCount: number;
  archivedCount: number;
  pendingRenewalsCount: number;
  activeTrialsCount: number;
  expiredCount: number;
  openPrivacyRequests: number;
  unreadNotificationsCount: number;
  recentDossiers: PublicDossier[];
  recentAudit: AuditLogEntry[];
}

export interface StoreSnapshot {
  schemaVersion: string;
  exportedAt: string;
  abjadVersions: AbjadVersion[];
  elements: ElementCorrespondence[];
  compatibilityRules: CompatibilityRule[];
  compatibilityRulesVersion: string;
  appSettings: AppSettings;
  subscriptions: SubscriptionDossier[];
  notifications: AppNotification[];
  passwordCounters: Record<string, number>;
  privacyRequests: PrivacyRequest[];
  adminAuth: AdminCredentialState;
  analyses: AnalysisRecord[];
  articles: KnowledgeArticle[];
  users: UserAccount[];
  auditLogs: AuditLogEntry[];
  nextAnalysisSeq: number;
  nextDossierSeq: number;
}
