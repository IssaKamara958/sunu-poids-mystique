import type {
  CompatibilityStatus,
  DossierStatus,
  PaymentStatus,
  SexOption,
} from '../../shared/types.ts';

export const DOSSIER_STATUS_LABELS: Record<DossierStatus, string> = {
  NOUVELLE_INSCRIPTION: 'Nouvelle inscription',
  EN_ATTENTE_TRANSCRIPTION: 'En attente de transcription',
  TRANSCRIPTION_A_VALIDER: 'Transcription à valider',
  CALCUL_A_EFFECTUER: 'Calcul à effectuer',
  EN_COURS_VERIFICATION: 'En cours de vérification',
  RESULTAT_VALIDE: 'Résultat disponible',
  RESULTAT_PRET: 'Résultat prêt à transmettre',
  RESULTAT_TRANSMIS: 'Résultat transmis',
  ARCHIVE: 'Archivé',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  ESSAI_24H: 'Accès gratuit (24h)',
  PAIEMENT_EN_ATTENTE: 'Demande Re-use (Wave à vérifier)',
  RENOUVELE: 'Re-use validé (actif)',
  EXPIRE: 'Expiré (Re-use requis)',
};

export function formatDurationFr(hours: number): string {
  if (hours >= 24 && hours % 24 === 0) {
    const days = hours / 24;
    return `${days} jour${days > 1 ? 's' : ''}`;
  }
  return `${hours} h`;
}

export const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  ESSAI_24H:
    'border-[#073521]/25 bg-[#073521]/10 text-[#073521] dark:border-[#C9A23F]/30 dark:bg-[#C9A23F]/10 dark:text-[#E5C97B]',
  PAIEMENT_EN_ATTENTE:
    'border-[#B45309]/35 bg-[#FFFBEB] text-[#B45309] dark:border-[#FBBF24]/35 dark:bg-[#2B1F0A] dark:text-[#FBBF24]',
  RENOUVELE:
    'border-[#166534]/30 bg-[#F0FDF4] text-[#166534] dark:border-[#4ADE80]/30 dark:bg-[#0E291A] dark:text-[#4ADE80]',
  EXPIRE:
    'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C] dark:border-[#F87171]/30 dark:bg-[#3A1212] dark:text-[#F87171]',
};

export function formatRemainingTime(seconds: number): string {
  if (seconds <= 0) return 'Expiré';
  const totalMinutes = Math.ceil(seconds / 60);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days} j ${hours} h`;
  if (hours > 0) return `${hours} h ${String(mins).padStart(2, '0')} min`;
  return `${mins} min`;
}

export function formatPhoneForLink(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function formatFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}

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

export function buildSafeDossierSummary(
  dossier: import('../../shared/types.ts').PublicDossier,
  options?: { adminName?: string; whatsappPhone?: string }
): string {
  const lines: string[] = [
    'Sunu Poids Mystique — Résumé d’analyse',
    `Dossier : ${dossier.id} (${dossier.type === 'COUPLE' ? 'Couple' : 'Personnelle'})`,
  ];
  const p1 = dossier.person1;
  if (p1.calculation) {
    lines.push(
      `• ${p1.firstName} ${p1.lastName} (${p1.arabicText}) — PM : ${p1.calculation.total} · Reste : ${p1.calculation.remainder} · Élément : ${p1.calculation.element.name}`
    );
  } else {
    lines.push(`• ${p1.firstName} ${p1.lastName}`);
  }
  if (dossier.type === 'COUPLE' && dossier.person2) {
    const p2 = dossier.person2;
    if (p2.calculation) {
      lines.push(
        `• ${p2.firstName} ${p2.lastName} (${p2.arabicText}) — PM : ${p2.calculation.total} · Reste : ${p2.calculation.remainder} · Élément : ${p2.calculation.element.name}`
      );
    } else {
      lines.push(`• ${p2.firstName} ${p2.lastName}`);
    }
    if (dossier.compatibility) {
      lines.push(`Compatibilité : ${dossier.compatibility.label}`);
    }
  }
  if (options?.adminName || options?.whatsappPhone) {
    lines.push(
      `Contact : ${[options.adminName, options.whatsappPhone ? `WhatsApp ${options.whatsappPhone}` : '']
        .filter(Boolean)
        .join(' · ')}`
    );
  }
  return lines.join('\n');
}

