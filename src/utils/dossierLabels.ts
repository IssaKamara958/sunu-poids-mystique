import type { CompatibilityStatus, DossierStatus, SexOption } from '../../shared/types.ts';

export const DOSSIER_STATUS_LABELS: Record<DossierStatus, string> = {
  NOUVELLE_INSCRIPTION: 'Nouvelle inscription',
  EN_ATTENTE_TRANSCRIPTION: 'En attente de transcription',
  TRANSCRIPTION_A_VALIDER: 'Transcription à valider',
  CALCUL_A_EFFECTUER: 'Calcul à effectuer',
  EN_COURS_VERIFICATION: 'En cours de vérification',
  RESULTAT_VALIDE: 'Résultat validé',
  RESULTAT_PRET: 'Résultat prêt à transmettre',
  RESULTAT_TRANSMIS: 'Résultat transmis',
  ARCHIVE: 'Archivé',
};

export const DOSSIER_STATUS_OPTIONS: DossierStatus[] = [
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

export const SEX_LABELS: Record<SexOption, string> = {
  HOMME: 'Homme',
  FEMME: 'Femme',
  NON_PRECISE: 'Non précisé',
};

export const COMPAT_STYLES: Record<
  CompatibilityStatus,
  {
    label: string;
    text: string;
    softBg: string;
    border: string;
  }
> = {
  COMPATIBLE: {
    label: 'Compatible',
    text: 'text-[#166534] dark:text-[#4ADE80]',
    softBg: 'bg-[#F0FDF4] dark:bg-[#0E291A]',
    border: 'border-[#166534]/30 dark:border-[#4ADE80]/30',
  },
  COMPATIBLE_VIGILANCE: {
    label: 'Compatible avec forte vigilance',
    text: 'text-[#B45309] dark:text-[#FBBF24]',
    softBg: 'bg-[#FFFBEB] dark:bg-[#2B1F0A]',
    border: 'border-[#B45309]/35 dark:border-[#FBBF24]/35',
  },
  NON_COMPATIBLE: {
    label: 'Non compatible',
    text: 'text-[#B91C1C] dark:text-[#F87171]',
    softBg: 'bg-[#FEF2F2] dark:bg-[#3A1212]',
    border: 'border-[#B91C1C]/30 dark:border-[#F87171]/30',
  },
  NON_CONFIGURE: {
    label: 'Non configuré',
    text: 'text-[#4B5563] dark:text-[#9CA3AF]',
    softBg: 'bg-[#F3F4F6] dark:bg-[#1F2937]',
    border: 'border-[#9CA3AF]/35 dark:border-[#4B5563]/50',
  },
};
