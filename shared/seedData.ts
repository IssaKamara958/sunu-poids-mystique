import { calculateAbjad, MAGHREBI_LETTERS_V1 } from './abjadEngine.ts';
import { INITIAL_COMPATIBILITY_RULES } from './compatibilityEngine.ts';
import type {
  AbjadVersion,
  AdminCredentialState,
  AnalysisRecord,
  AppSettings,
  AuditLogEntry,
  ElementCorrespondence,
  KnowledgeArticle,
  RoleDefinition,
  StoreSnapshot,
  UserAccount,
  UserRole,
} from './types.ts';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  officialPhone: '+221 76 464 64 97',
  whatsappPhone: '+221 76 464 64 97',
  waveEnabled: true,
  address: 'Casamance',
  serviceZones: [
    'Dakar',
    'Thiès',
    'Touba',
    'Diourbel',
    'Mbour',
    'Tivaouane',
    'Linguère',
    'Saint-Louis',
    'Kaolack',
    'Ziguinchor',
  ],
  renewalFeeFcfa: 500,
  trialDurationHours: 24,
  renewalDurationHours: 168,
};

export const ADMIN_PROFILE_DEFAULTS: AdminCredentialState = {
  email: 'fallfatima001@gmail.com',
  name: 'Seydina Fall',
  whatsapp: '+221 76 464 64 97',
  address: 'Casamance',
  passwordHash: null, // Must be claimed via first-run form or overridden by ADMIN_PASSCODE env var
  updatedAt: null,
};

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  SUPER_ADMIN: {
    code: 'SUPER_ADMIN',
    label: 'Super administrateur',
    description: 'Gestion intégrale de la plateforme, des sauvegardes et des paramètres.',
    canEditAbjad: true,
    canEditElements: true,
    canValidateTranscriptions: true,
    canManageLibrary: true,
    canViewAudit: true,
    canManageBackups: true,
    canCreateAnalysis: true,
  },
  SEYDINA_EXPERT: {
    code: 'SEYDINA_EXPERT',
    label: 'Seydina / Expert',
    description:
      'Validation des règles Abjad, des transcriptions, des correspondances et des résultats.',
    canEditAbjad: true,
    canEditElements: true,
    canValidateTranscriptions: true,
    canManageLibrary: true,
    canViewAudit: true,
    canManageBackups: true,
    canCreateAnalysis: true,
  },
  ADMIN: {
    code: 'ADMIN',
    label: 'Administrateur',
    description: 'Gestion opérationnelle des comptes, de la bibliothèque et du suivi.',
    canEditAbjad: false,
    canEditElements: false,
    canValidateTranscriptions: false,
    canManageLibrary: true,
    canViewAudit: true,
    canManageBackups: true,
    canCreateAnalysis: true,
  },
  RESEARCHER: {
    code: 'RESEARCHER',
    label: 'Chercheur',
    description: 'Analyses comparatives et consultation avancée sans modification des règles officielles.',
    canEditAbjad: false,
    canEditElements: false,
    canValidateTranscriptions: false,
    canManageLibrary: false,
    canViewAudit: false,
    canManageBackups: false,
    canCreateAnalysis: true,
  },
  USER: {
    code: 'USER',
    label: 'Utilisateur',
    description: 'Souscription personnelle ou couple et consultation de ses propres résultats validés.',
    canEditAbjad: false,
    canEditElements: false,
    canValidateTranscriptions: false,
    canManageLibrary: false,
    canViewAudit: false,
    canManageBackups: false,
    canCreateAnalysis: true,
  },
  READER: {
    code: 'READER',
    label: 'Lecteur',
    description: 'Consultation des contenus publics et du référentiel Abjad uniquement.',
    canEditAbjad: false,
    canEditElements: false,
    canValidateTranscriptions: false,
    canManageLibrary: false,
    canViewAudit: false,
    canManageBackups: false,
    canCreateAnalysis: false,
  },
};

export const INITIAL_ELEMENTS: ElementCorrespondence[] = [
  {
    code: 'TERRE',
    name: 'Terre',
    nameAr: 'التراب',
    remainder: 0,
    day: 'Samedi',
    colors: ['Marron', 'Noir'],
    charities: ['Riz', 'Mil', 'Pain'],
    zikrName: 'Ya Razzaq',
    zikrArabic: 'يَا رَزَّاقُ',
    zikrCount: 308,
    description:
      'Correspondance associée au reste 0 de la division euclidienne du poids mystique par 4 dans le référentiel transmis.',
    referenceNote: 'Couleurs mises à jour selon l’extension (Marron / Noir).',
    validatedBy: 'Seydina Fall / Référentiel initial',
    version: 'elements-v2',
    updatedAt: '2026-12-21T19:00:00.000Z',
    active: true,
  },
  {
    code: 'FEU',
    name: 'Feu',
    nameAr: 'النار',
    remainder: 1,
    day: 'Mardi',
    colors: ['Rouge'],
    charities: ['Viande rouge', '7 colas rouges'],
    zikrName: 'Ya Qahhar',
    zikrArabic: 'يَا قَهَّارُ',
    zikrCount: 306,
    description:
      'Correspondance associée au reste 1 de la division euclidienne du poids mystique par 4 dans le référentiel transmis.',
    referenceNote: 'Données issues du référentiel communiqué — paramétrable par Seydina Fall.',
    validatedBy: 'Seydina Fall / Référentiel initial',
    version: 'elements-v2',
    updatedAt: '2026-12-21T19:00:00.000Z',
    active: true,
  },
  {
    code: 'AIR',
    name: 'Air',
    nameAr: 'الهواء',
    remainder: 2,
    day: 'Mercredi',
    colors: ['Jaune', 'Ciel', 'Bleu'],
    charities: ['Parfum', 'Encens', 'Habits propres'],
    zikrName: 'Ya Alim',
    zikrArabic: 'يَا عَلِيمُ',
    zikrCount: 150,
    description:
      'Correspondance associée au reste 2 de la division euclidienne du poids mystique par 4 dans le référentiel transmis.',
    referenceNote: 'Couleurs mises à jour selon l’extension (Jaune / Ciel / Bleu).',
    validatedBy: 'Seydina Fall / Référentiel initial',
    version: 'elements-v2',
    updatedAt: '2026-12-21T19:00:00.000Z',
    active: true,
  },
  {
    code: 'EAU',
    name: 'Eau',
    nameAr: 'الماء',
    remainder: 3,
    day: 'Lundi',
    colors: ['Blanc', 'Vert'],
    charities: ['Eau', 'Lait', 'Sucre blanc'],
    zikrName: 'Ya Latif',
    zikrArabic: 'يَا لَطِيفُ',
    zikrCount: 129,
    description:
      'Correspondance associée au reste 3 de la division euclidienne du poids mystique par 4 dans le référentiel transmis.',
    referenceNote: 'Couleurs mises à jour selon l’extension (Blanc / Vert).',
    validatedBy: 'Seydina Fall / Référentiel initial',
    version: 'elements-v2',
    updatedAt: '2026-12-21T19:00:00.000Z',
    active: true,
  },
];

export const INITIAL_ABJAD_VERSIONS: AbjadVersion[] = [
  {
    version: 'maghrebi-v1',
    label: 'Abjad maghrébin — Version initiale (v1)',
    createdAt: '2026-12-21T08:00:00.000Z',
    createdBy: 'Seydina Fall / Référentiel initial',
    note: 'Tableau officiel de 28 lettres incluant les six valeurs maghrébines (ص=60, ض=90, س=300, ظ=800, غ=900, ش=1000).',
    isActive: true,
    letters: MAGHREBI_LETTERS_V1,
  },
];

export const INITIAL_USERS: UserAccount[] = [
  {
    id: 'USR-001',
    name: 'Seydina Fall',
    email: 'fallfatima001@gmail.com',
    role: 'SEYDINA_EXPERT',
    active: true,
    lastLogin: '2026-12-21T19:00:00.000Z',
  },
];

function makeSeedAnalysis(
  id: string,
  label: string,
  originalName: string,
  arabicText: string,
  createdAt: string,
  notes: string,
  isReferenceExample = true
): AnalysisRecord {
  const calc = calculateAbjad(arabicText, MAGHREBI_LETTERS_V1, 'maghrebi-v1');
  const elem = INITIAL_ELEMENTS.find((e) => e.code === calc.elementCode)!;
  return {
    id,
    label,
    originalName,
    arabicText: calc.originalText,
    normalizedText: calc.normalizedText,
    transcriptionMethod: 'Saisie arabe directe (jeu de référence)',
    transcriptionStatus: 'VALIDEE',
    validatedBy: 'Jeu de test arithmétique',
    letters: calc.letters,
    normalizationSteps: calc.normalizationSteps,
    total: calc.total,
    quotient: calc.quotient,
    remainder: calc.remainder,
    element: elem,
    abjadVersion: 'maghrebi-v1',
    createdBy: 'Référentiel initial',
    createdByRole: 'SEYDINA_EXPERT',
    createdAt,
    updatedAt: createdAt,
    archived: false,
    deleted: false,
    isReferenceExample,
    notes,
    version: 1,
  };
}

export const INITIAL_ANALYSES: AnalysisRecord[] = [
  makeSeedAnalysis(
    'SPM-2026-000001',
    'Exemple pédagogique — Nour',
    'Nour (lumière)',
    'نور',
    '2026-12-21T09:15:00.000Z',
    'Exemple arithmétique de référence : 50 + 6 + 200 = 256 (reste 0, Terre).'
  ),
  makeSeedAnalysis(
    'SPM-2026-000002',
    'Contrôle arithmétique — Bab',
    'Bab (porte)',
    'باب',
    '2026-12-21T09:20:00.000Z',
    'Exemple arithmétique validant le reste 1 (Feu) : 2 + 1 + 2 = 5.'
  ),
  makeSeedAnalysis(
    'SPM-2026-000003',
    'Contrôle arithmétique — Kitab',
    'Kitab (livre)',
    'كتاب',
    '2026-12-20T15:10:00.000Z',
    'Exemple arithmétique validant le reste 3 (Eau) : 20 + 400 + 1 + 2 = 423.'
  ),
  makeSeedAnalysis(
    'SPM-2026-000004',
    'Correction de référence — Shams',
    'Shams (soleil)',
    'شمس',
    '2026-12-21T11:45:00.000Z',
    'Correction arithmétique intégrée : ش (1000) + م (40) + س (300) = 1 340 (et non 1 350). Reste 0 = Terre.'
  ),
  makeSeedAnalysis(
    'SPM-2026-000005',
    'Contrôle reste 2 — Ali',
    'Ali',
    'علي',
    '2026-12-19T16:00:00.000Z',
    'Exemple arithmétique complétant la couverture sur le reste 2 (Air) : 70 + 30 + 10 = 110.'
  ),
];

export const INITIAL_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'DOC-001',
    title: 'Présentation de la méthode Sunu Poids Mystique',
    category: 'Méthode',
    author: 'Seydina Fall',
    status: 'PUBLIE',
    summary:
      'Parcours complet : souscription personnelle ou en couple, transcription arabe validée, calcul numérique maghrébin et compatibilité.',
    content:
      'Sunu Poids Mystique centralise et documente de façon transparente la méthode traditionnelle enseignée par Seydina Fall.\n\nChaque analyse suit un protocole strict et reproductible :\n1. Conservation du nom et du prénom dans leur orthographe originale.\n2. Proposition de translittération arabe puis vérification/validation par Seydina Fall.\n3. Normalisation documentée (sans suppression silencieuse).\n4. Décompte des valeurs selon le référentiel Abjad maghrébin versionné.\n5. Division euclidienne PM = 4Q + R afin d’identifier le reste (0, 1, 2 ou 3) et l’élément correspondant.\n\nLes correspondances affichées (jour, couleurs, aumône, Zikr, compatibilité) relèvent d’un référentiel traditionnel paramétrable et ne sont jamais présentées comme des conclusions scientifiques.',
    arabicExcerpt: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ',
    references: ['Cahier des charges Sunu Poids Mystique — Extension fonctionnelle'],
    version: '1.1',
    publishedAt: '2026-12-21T08:30:00.000Z',
    updatedAt: '2026-12-21T19:00:00.000Z',
  },
  {
    id: 'DOC-002',
    title: 'Les six lettres spécifiques de l’Abjad maghrébin',
    category: 'Abjad maghrébin',
    author: 'Référentiel méthodologique',
    status: 'PUBLIE',
    summary:
      'Comprendre les différences exactes entre le classement maghrébin actif et le classement machriqi (oriental).',
    content:
      'Le moteur de calcul principal est verrouillé sur le système Abjad maghrébin :\n• ص (Sad) : 60 (90 en machriqi)\n• ض (Dad) : 90 (800 en machriqi)\n• س (Sin) : 300 (60 en machriqi)\n• ظ (Za) : 800 (900 en machriqi)\n• غ (Ghayn) : 900 (1 000 en machriqi)\n• ش (Shin) : 1 000 (300 en machriqi)\n\nCorrection de référence : شمس (Shams) = 1 000 + 40 + 300 = 1 340 (reste 0, Terre), et non 1 350.',
    arabicExcerpt: 'ص · ض · س · ظ · غ · ش',
    references: ['Module 02 — Bibliothèque Abjad maghrébin'],
    version: '1.1',
    publishedAt: '2026-12-21T09:00:00.000Z',
    updatedAt: '2026-12-21T11:45:00.000Z',
  },
  {
    id: 'DOC-003',
    title: 'Règles de compatibilité des couples',
    category: 'Quatre éléments',
    author: 'Seydina Fall',
    status: 'PUBLIE',
    summary:
      'Grille centralisée des associations : Compatible, Compatible avec forte vigilance (Feu + Feu), Non compatible (Feu + Eau) et Non configuré.',
    content:
      'Les associations de couple sont évaluées de façon symétrique à partir des éléments calculés :\n• Compatible : Terre + Eau (plus avantageuse si l’homme est Terre), Terre + Feu, Terre + Air, Terre + Terre, Eau + Air, Eau + Eau, Air + Air.\n• Compatible avec forte vigilance : Feu + Feu (catégorie unique prioritaire).\n• Non compatible : Feu + Eau.\n• Non configuré : toute association non encore définie explicitement par Seydina Fall (ex. Feu + Air).\n\nLe sexe n’est jamais déduit du prénom.',
    arabicExcerpt: 'التراب · النار · الهواء · الماء',
    references: ['Extension fonctionnelle — Section 3'],
    version: '1.0',
    publishedAt: '2026-12-21T19:00:00.000Z',
    updatedAt: '2026-12-21T19:00:00.000Z',
  },
  {
    id: 'DOC-004',
    title: 'Confidentialité et contrôle des données personnelles',
    category: 'Gouvernance',
    author: 'Direction du projet',
    status: 'PUBLIE',
    summary:
      'Accès strictement cloisonné par dossier, validation exclusive par Seydina Fall et droits d’accès, rectification et suppression.',
    content:
      'Chaque souscription génère un numéro de dossier unique et un code secret confidentiel (stocké de manière chiffrée/hachée côté serveur).\n\n1. Aucun utilisateur ne peut consulter les données ou résultats d’une autre personne.\n2. L’espace d’administration est réservé exclusivement à Seydina Fall (fallfatima001@gmail.com).\n3. Les résultats ne sont visibles par le souscripteur qu’après validation explicite par Seydina Fall.\n4. Les utilisateurs peuvent soumettre une demande d’accès, de rectification ou de suppression depuis leur suivi.',
    references: ['Extension fonctionnelle — Section 5'],
    version: '1.0',
    publishedAt: '2026-12-21T19:00:00.000Z',
    updatedAt: '2026-12-21T19:00:00.000Z',
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'AUD-0001',
    timestamp: '2026-12-21T08:00:00.000Z',
    actorName: 'Système',
    actorRole: 'SEYDINA_EXPERT',
    action: 'INITIALISATION_REFERENTIEL',
    module: 'Alphabet Abjad',
    oldValue: '—',
    newValue: 'maghrebi-v1 (28 lettres)',
    result: 'SUCCES',
    reason: 'Chargement du référentiel Abjad maghrébin initial.',
  },
  {
    id: 'AUD-0002',
    timestamp: '2026-12-21T11:45:00.000Z',
    actorName: 'Système',
    actorRole: 'SEYDINA_EXPERT',
    action: 'CORRECTION_TEST_REFERENCE',
    module: 'Qualité & Tests',
    oldValue: 'شمس = 1350 (reste 2)',
    newValue: 'شمس = 1340 (reste 0 · Terre)',
    result: 'SUCCES',
    reason: 'Correction arithmétique vérifiée : ش (1000) + م (40) + س (300) = 1340.',
  },
];

export function createInitialStore(): StoreSnapshot {
  return {
    schemaVersion: '2.4.0',
    exportedAt: new Date().toISOString(),
    abjadVersions: INITIAL_ABJAD_VERSIONS,
    elements: INITIAL_ELEMENTS,
    compatibilityRules: INITIAL_COMPATIBILITY_RULES,
    compatibilityRulesVersion: 'compat-v1',
    appSettings: {
      ...DEFAULT_APP_SETTINGS,
      serviceZones: [...DEFAULT_APP_SETTINGS.serviceZones],
    },
    subscriptions: [],
    notifications: [],
    passwordCounters: {},
    privacyRequests: [],
    adminAuth: { ...ADMIN_PROFILE_DEFAULTS },
    analyses: INITIAL_ANALYSES,
    articles: INITIAL_ARTICLES,
    users: INITIAL_USERS,
    auditLogs: INITIAL_AUDIT_LOGS,
    nextAnalysisSeq: 6,
    nextDossierSeq: 1,
  };
}
