import { calculateAbjad, MAGHREBI_LETTERS_V1 } from './abjadEngine.ts';
import type {
  AbjadVersion,
  AnalysisRecord,
  AuditLogEntry,
  ElementCorrespondence,
  KnowledgeArticle,
  RoleDefinition,
  StoreSnapshot,
  UserAccount,
  UserRole,
} from './types.ts';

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
    description: 'Validation des règles Abjad, des transcriptions, des correspondances et des enseignements.',
    canEditAbjad: true,
    canEditElements: true,
    canValidateTranscriptions: true,
    canManageLibrary: true,
    canViewAudit: true,
    canManageBackups: false,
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
    description: 'Réalisation, sauvegarde et impression de ses propres analyses.',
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
    colors: ['Marron', 'Vert'],
    charities: ['Riz', 'Mil', 'Pain'],
    zikrName: 'Ya Razzaq',
    zikrArabic: 'يَا رَزَّاقُ',
    zikrCount: 308,
    description:
      'Correspondance associée au reste 0 de la division euclidienne du poids mystique par 4 dans le référentiel communiqué.',
    referenceNote: 'Données issues du cahier des charges initial — à confirmer formellement par Seydina.',
    validatedBy: 'Référentiel initial',
    version: 'elements-v1',
    updatedAt: '2026-12-21T09:00:00.000Z',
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
      'Correspondance associée au reste 1 de la division euclidienne du poids mystique par 4 dans le référentiel communiqué.',
    referenceNote: 'Données issues du cahier des charges initial — à confirmer formellement par Seydina.',
    validatedBy: 'Référentiel initial',
    version: 'elements-v1',
    updatedAt: '2026-12-21T09:00:00.000Z',
    active: true,
  },
  {
    code: 'AIR',
    name: 'Air',
    nameAr: 'الهواء',
    remainder: 2,
    day: 'Mercredi',
    colors: ['Jaune', 'Ciel'],
    charities: ['Parfum', 'Encens', 'Habits propres'],
    zikrName: 'Ya Alim',
    zikrArabic: 'يَا عَلِيمُ',
    zikrCount: 150,
    description:
      'Correspondance associée au reste 2 de la division euclidienne du poids mystique par 4 dans le référentiel communiqué.',
    referenceNote: 'Données issues du cahier des charges initial — à confirmer formellement par Seydina.',
    validatedBy: 'Référentiel initial',
    version: 'elements-v1',
    updatedAt: '2026-12-21T09:00:00.000Z',
    active: true,
  },
  {
    code: 'EAU',
    name: 'Eau',
    nameAr: 'الماء',
    remainder: 3,
    day: 'Lundi',
    colors: ['Blanc', 'Bleu'],
    charities: ['Eau', 'Lait', 'Sucre blanc'],
    zikrName: 'Ya Latif',
    zikrArabic: 'يَا لَطِيفُ',
    zikrCount: 129,
    description:
      'Correspondance associée au reste 3 de la division euclidienne du poids mystique par 4 dans le référentiel communiqué.',
    referenceNote: 'Données issues du cahier des charges initial — à confirmer formellement par Seydina.',
    validatedBy: 'Référentiel initial',
    version: 'elements-v1',
    updatedAt: '2026-12-21T09:00:00.000Z',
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
    email: 'seydina@sunupoids.local',
    role: 'SEYDINA_EXPERT',
    active: true,
    lastLogin: '2026-12-21T16:40:00.000Z',
  },
  {
    id: 'USR-002',
    name: 'Issa Kamara',
    email: 'admin@sunupoids.local',
    role: 'SUPER_ADMIN',
    active: true,
    lastLogin: '2026-12-21T17:15:00.000Z',
  },
  {
    id: 'USR-003',
    name: 'Aïssatou Diop',
    email: 'recherche@sunupoids.local',
    role: 'RESEARCHER',
    active: true,
    lastLogin: '2026-12-20T14:20:00.000Z',
  },
  {
    id: 'USR-004',
    name: 'Moussa Ndiaye',
    email: 'utilisateur@sunupoids.local',
    role: 'USER',
    active: true,
    lastLogin: '2026-12-19T10:05:00.000Z',
  },
  {
    id: 'USR-005',
    name: 'Invité Lecteur',
    email: 'lecteur@sunupoids.local',
    role: 'READER',
    active: true,
    lastLogin: '2026-12-18T11:30:00.000Z',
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
    createdBy: 'Issa Kamara',
    createdByRole: 'SUPER_ADMIN',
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
      'Vue d’ensemble du parcours complet : transcription arabe vérifiée, calcul numérique maghrébin, division par quatre et lecture documentaire.',
    content:
      'Sunu Poids Mystique centralise et documente de façon transparente la méthode traditionnelle enseignée par Seydina Fall.\n\nChaque analyse suit un protocole strict et reproductible :\n1. Conservation du nom original saisi.\n2. Vérification explicite de la transcription arabe et de ses éventuelles variantes.\n3. Normalisation documentée (sans suppression silencieuse).\n4. Décompte des valeurs selon le référentiel Abjad maghrébin versionné.\n5. Division euclidienne S = 4Q + R afin d’identifier le reste (0, 1, 2 ou 3) et l’élément correspondant.\n\nLes correspondances affichées (jour, couleurs, aumône, Zikr) relèvent d’un référentiel traditionnel paramétrable et ne sont jamais présentées comme des conclusions scientifiques.',
    arabicExcerpt: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ',
    references: ['Cahier des charges Sunu Poids Mystique — Section 1 & 8'],
    version: '1.0',
    publishedAt: '2026-12-21T08:30:00.000Z',
    updatedAt: '2026-12-21T08:30:00.000Z',
  },
  {
    id: 'DOC-002',
    title: 'Les six lettres spécifiques de l’Abjad maghrébin',
    category: 'Abjad maghrébin',
    author: 'Référentiel méthodologique',
    status: 'PUBLIE',
    summary:
      'Comprendre les différences exactes entre le classement maghrébin actif et le classement machriqi (oriental) pour éviter toute erreur de calcul.',
    content:
      'Le moteur de calcul principal est verrouillé sur le système Abjad maghrébin (Hisab al-Jummal maghrébin), utilisé traditionnellement en Afrique de l’Ouest et au Maghreb.\n\nSix lettres portent des valeurs différentes du système machriqi :\n• ص (Sad) : 60 en maghrébin (90 en machriqi)\n• ض (Dad) : 90 en maghrébin (800 en machriqi)\n• س (Sin) : 300 en maghrébin (60 en machriqi)\n• ظ (Za) : 800 en maghrébin (900 en machriqi)\n• غ (Ghayn) : 900 en maghrébin (1 000 en machriqi)\n• ش (Shin) : 1 000 en maghrébin (300 en machriqi)\n\nCorrection de référence intégrée : pour le mot شمس (Shams), la somme maghrébine est 1 000 (ش) + 40 (م) + 300 (س) = 1 340, soit un reste de 0 (Terre), et non 1 350.',
    arabicExcerpt: 'ص · ض · س · ظ · غ · ش',
    references: ['Module 02 — Bibliothèque Abjad maghrébin', 'Vérification arithmétique شمس = 1 340'],
    version: '1.1',
    publishedAt: '2026-12-21T09:00:00.000Z',
    updatedAt: '2026-12-21T11:45:00.000Z',
  },
  {
    id: 'DOC-003',
    title: 'Règles de transcription et de normalisation arabe',
    category: 'Transcription',
    author: 'Équipe technique & méthodologique',
    status: 'PUBLIE',
    summary:
      'Traitement documenté de la hamza, des variantes d’alif, du ta marbuta, de l’alif maqsura et des voyelles brèves (tashkil).',
    content:
      'Un prénom français ou wolof peut admettre plusieurs transcriptions arabes. L’application conserve toujours la graphie originale et détaille les transformations appliquées :\n\n• Variantes d’alif (أ، إ، آ، ٱ) → ا (valeur 1).\n• Ta marbuta (ة) → ت (valeur 400) selon la règle active par défaut.\n• Alif maqsura (ى) → ي (valeur 10).\n• Ligatures lam-alif (ﻻ) → ل + ا (30 + 1).\n• Voyelles et signes diacritiques (tashkil) : retirés avec trace explicite.\n• Caractères non arabes ou inconnus : rejetés immédiatement avec message d’erreur clair.\n\nAucune lettre inconnue n’est ignorée silencieusement.',
    arabicExcerpt: 'أ إ آ ٱ → ا  |  ة → ت  |  ى → ي',
    references: ['Module 03 — Transcription des noms en arabe'],
    version: '1.0',
    publishedAt: '2026-12-20T14:00:00.000Z',
    updatedAt: '2026-12-20T14:00:00.000Z',
  },
  {
    id: 'DOC-004',
    title: 'Correspondances traditionnelles des quatre éléments',
    category: 'Quatre éléments',
    author: 'Seydina Fall',
    status: 'EN_VALIDATION',
    summary:
      'Structure des fiches Terre (0), Feu (1), Air (2) et Eau (3) : jours, couleurs, formules de Zikr et aumônes communiquées.',
    content:
      'Après la division euclidienne du total S par 4 (S = 4Q + R), le reste R détermine l’élément :\n• Reste 0 — Terre : Samedi · Marron, Vert · Ya Razzaq (308) · Riz, mil, pain.\n• Reste 1 — Feu : Mardi · Rouge · Ya Qahhar (306) · Viande rouge, 7 colas rouges.\n• Reste 2 — Air : Mercredi · Jaune, Ciel · Ya Alim (150) · Parfum, encens, habits propres.\n• Reste 3 — Eau : Lundi · Blanc, Bleu · Ya Latif (129) · Eau, lait, sucre blanc.\n\nStatut : en attente de confirmation définitive ligne par ligne par Seydina Fall avant mise en production.',
    arabicExcerpt: 'التراب (٠) · النار (١) · الهواء (٢) · الماء (٣)',
    references: ['Module 05 — Gestion des quatre éléments'],
    version: '1.0',
    publishedAt: '2026-12-19T12:00:00.000Z',
    updatedAt: '2026-12-21T09:00:00.000Z',
  },
  {
    id: 'DOC-005',
    title: 'Gouvernance, confidentialité et précautions éthiques',
    category: 'Gouvernance',
    author: 'Direction du projet',
    status: 'PUBLIE',
    summary:
      'Cadre d’usage responsable, consentement pour les enseignements, absence de promesses surnaturelles et traçabilité.',
    content:
      'Les principes fondateurs encadrant l’utilisation de Sunu Poids Mystique sont :\n\n1. Consentement explicite pour l’enregistrement et la publication des enseignements de Seydina.\n2. Immutabilité des analyses historiques : une mise à jour du référentiel crée une nouvelle version sans altérer silencieusement les calculs déjà enregistrés.\n3. Présentation des Zikr et aumônes comme des correspondances communiquées dans le cadre de cette méthode, et non comme des obligations religieuses universelles ou des résultats scientifiques.\n4. Aucune promesse de résultat surnaturel, médical, financier ou personnel.\n5. Traçabilité intégrale des modifications sensibles dans le journal d’audit.',
    references: ['Section 26 — Gouvernance et précautions importantes'],
    version: '1.0',
    publishedAt: '2026-12-18T10:00:00.000Z',
    updatedAt: '2026-12-18T10:00:00.000Z',
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'AUD-0001',
    timestamp: '2026-12-21T08:00:00.000Z',
    actorName: 'Système',
    actorRole: 'SUPER_ADMIN',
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
    actorName: 'Issa Kamara',
    actorRole: 'SUPER_ADMIN',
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
    schemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    abjadVersions: INITIAL_ABJAD_VERSIONS,
    elements: INITIAL_ELEMENTS,
    analyses: INITIAL_ANALYSES,
    articles: INITIAL_ARTICLES,
    users: INITIAL_USERS,
    auditLogs: INITIAL_AUDIT_LOGS,
    nextAnalysisSeq: 6,
  };
}
