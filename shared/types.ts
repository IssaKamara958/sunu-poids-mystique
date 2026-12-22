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
  category: 'Alphabet' | 'Maghrébin' | 'Calcul' | 'Normalisation' | 'Sécurité';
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

export interface StoreSnapshot {
  schemaVersion: string;
  exportedAt: string;
  abjadVersions: AbjadVersion[];
  elements: ElementCorrespondence[];
  analyses: AnalysisRecord[];
  articles: KnowledgeArticle[];
  users: UserAccount[];
  auditLogs: AuditLogEntry[];
  nextAnalysisSeq: number;
}
