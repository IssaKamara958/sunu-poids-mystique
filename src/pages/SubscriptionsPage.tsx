import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  FileCheck2,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  Share2,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react';
import type {
  AppNotification,
  PublicAppInfo,
  PublicDossier,
  SexOption,
  SubscriptionType,
} from '../../shared/types.ts';
import { api, ApiError, type SubscriptionPayloadPerson } from '../services/api.ts';
import { formatDateTimeFr, LOGO_SRC } from '../utils/format.ts';
import {
  buildSafeDossierSummary,
  formatFcfa,
  formatPhoneForLink,
  formatRemainingTime,
  SEX_LABELS,
} from '../utils/dossierLabels.ts';
import { DossierReport } from '../components/DossierReport.tsx';
import { NotificationPanel } from '../components/NotificationPanel.tsx';

interface Props {
  onGoToTracking: (prefillId?: string, prefillCode?: string) => void;
}

const emptyPerson = (): SubscriptionPayloadPerson => ({
  lastName: '',
  firstName: '',
  sex: 'NON_PRECISE',
  whatsapp: '',
  email: '',
  country: 'Sénégal',
  city: '',
  pronunciationNote: '',
  arabicText: '',
});

const FALLBACK_INFO: PublicAppInfo = {
  adminName: 'Seydina Fall',
  officialPhone: '+221 76 464 64 97',
  whatsappPhone: '+221 77 028 23 52',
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

export const SubscriptionsPage: React.FC<Props> = ({ onGoToTracking }) => {
  const [publicInfo, setPublicInfo] = useState<PublicAppInfo>(FALLBACK_INFO);
  const [step, setStep] = useState<'choice' | 'form' | 'done'>('choice');
  const [type, setType] = useState<SubscriptionType>('PERSONNELLE');
  const [person1, setPerson1] = useState<SubscriptionPayloadPerson>(emptyPerson());
  const [person2, setPerson2] = useState<SubscriptionPayloadPerson>(emptyPerson());
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [consentGiven, setConsentGiven] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renewalPrompt, setRenewalPrompt] = useState<{
    message: string;
    existingDossierId?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [livePreview, setLivePreview] = useState<{
    proposedArabic: string;
    source: 'dictionnaire' | 'phonetique' | 'manuelle';
    passwordPreview: string;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [result, setResult] = useState<{
    dossierId: string;
    accessCode: string;
    passwordSuffix: string | null;
    dossier: PublicDossier;
    accessRemainingSeconds: number;
    notifications: AppNotification[];
    unreadCount: number;
    message: string;
  } | null>(null);
  const [printNotified, setPrintNotified] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getPublicInfo()
      .then((info) => {
        if (active) setPublicInfo(info);
      })
      .catch(() => {
        // keep safe fallback
      });
    return () => {
      active = false;
    };
  }, []);

  // Dynamic 1-second countdown ticker while viewing the active subscription result
  useEffect(() => {
    if (!result || result.accessRemainingSeconds <= 0) return;
    const id = window.setInterval(() => {
      setResult((prev) => {
        if (!prev) return prev;
        const expiresMs = Date.parse(prev.dossier.accessExpiresAt);
        const nextSec = Number.isFinite(expiresMs)
          ? Math.max(0, Math.floor((expiresMs - Date.now()) / 1000))
          : Math.max(0, prev.accessRemainingSeconds - 1);
        return nextSec === prev.accessRemainingSeconds
          ? prev
          : { ...prev, accessRemainingSeconds: nextSec };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [result?.dossierId]);

  // Debounced live Arabic transcription & password preview on the form
  useEffect(() => {
    if (step !== 'form') return;
    const fn = person1.firstName.trim();
    const ln = person1.lastName.trim();
    if (!fn && !ln) {
      setLivePreview(null);
      setPreviewLoading(false);
      return;
    }
    let cancelled = false;
    setPreviewLoading(true);
    const timer = window.setTimeout(() => {
      api
        .previewTranscription(fn, ln)
        .then((res) => {
          if (!cancelled) setLivePreview(res);
        })
        .catch(() => {
          if (!cancelled) setLivePreview(null);
        })
        .finally(() => {
          if (!cancelled) setPreviewLoading(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [step, person1.firstName, person1.lastName]);

  const startType = (selected: SubscriptionType) => {
    setType(selected);
    setError(null);
    setRenewalPrompt(null);
    setStep('form');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRenewalPrompt(null);
    if (!person1.lastName.trim() || !person1.firstName.trim()) {
      setError('Le nom et le prénom sont obligatoires.');
      return;
    }
    if (type === 'COUPLE' && (!person2.lastName.trim() || !person2.firstName.trim())) {
      setError('Le nom et le prénom de la personne 2 sont obligatoires.');
      return;
    }
    if (!consentGiven) {
      setError('Veuillez accepter les conditions d’utilisation confidentielle.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitSubscription({
        type,
        consentGiven,
        person1,
        person2: type === 'COUPLE' ? person2 : null,
      });
      setPublicInfo(res.renewalInfo);
      setResult({
        dossierId: res.dossierId,
        accessCode: res.accessCode,
        passwordSuffix: res.passwordSuffix,
        dossier: res.dossier,
        accessRemainingSeconds: res.accessRemainingSeconds,
        notifications: res.notifications,
        unreadCount: res.unreadCount,
        message: res.message,
      });
      setPrintNotified(null);
      setStep('done');
    } catch (err) {
      if (err instanceof ApiError && err.status === 402 && err.code === 'RENEWAL_REQUIRED') {
        if (err.renewalInfo) setPublicInfo(err.renewalInfo);
        setRenewalPrompt({
          message: err.message,
          existingDossierId: err.existingDossierId,
        });
      } else {
        setError((err as Error).message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentials = async () => {
    if (!result) return;
    const text = `Sunu Poids Mystique\nDossier : ${result.dossierId}\nMot de passe de suivi : ${result.accessCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const handlePrintResult = async () => {
    if (!result) return;
    try {
      const res = await api.notifyReportPrinted(result.dossierId, result.accessCode);
      setResult((prev) =>
        prev
          ? { ...prev, notifications: res.notifications, unreadCount: res.unreadCount }
          : prev
      );
      setPrintNotified(
        'Notification d’impression transmise à Seydina Fall et à votre suivi.'
      );
    } catch {
      // still allow print even if notification call fails
    }
    window.print();
  };

  const handleMarkDoneNotifsRead = async () => {
    if (!result) return;
    try {
      const res = await api.markUserNotificationsRead(result.dossierId, result.accessCode);
      setResult((prev) =>
        prev
          ? { ...prev, notifications: res.notifications, unreadCount: res.unreadCount }
          : prev
      );
    } catch {
      // ignore
    }
  };

  const copyOfficialPhone = async () => {
    try {
      await navigator.clipboard.writeText(publicInfo.officialPhone);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const copyWhatsappPhone = async () => {
    try {
      await navigator.clipboard.writeText(publicInfo.whatsappPhone);
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const copySafeSummary = async () => {
    if (!result) return;
    const summary = buildSafeDossierSummary(result.dossier, {
      adminName: publicInfo.adminName,
      whatsappPhone: publicInfo.whatsappPhone,
    });
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // clipboard blocked
    }
  };

  const waDigits = formatPhoneForLink(publicInfo.whatsappPhone);
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Assalamou alaykoum ${publicInfo.adminName}, je vous contacte depuis Sunu Poids Mystique.`
      )}`
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print rounded-xl border border-[#D9CFBA] dark:border-[#1E352A] bg-[#073521] text-[#F8F5EE] overflow-hidden">
        <div className="heritage-lattice p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-medium tracking-wider text-[#E5C976]">
              Accès immédiat · Gratuit pendant {publicInfo.trialDurationHours}h · Méthode{' '}
              {publicInfo.adminName}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#FDFBF4] text-balance">
              Obtenez votre analyse instantanément
            </h1>
            <p className="text-sm text-[#D5E1DA] leading-relaxed">
              Souscrivez en quelques secondes pour obtenir aussitôt votre poids mystique, votre
              élément ou votre compatibilité de couple sans attente. Après{' '}
              {publicInfo.trialDurationHours}h d’accès gratuit, le renouvellement s’effectue par
              Wave ({formatFcfa(publicInfo.renewalFeeFcfa)}).
            </p>
          </div>
          <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-full overflow-hidden border-2 border-[#C9A23F]/75 shrink-0 bg-[#073521]">
            <img
              src={LOGO_SRC}
              alt="Logo Sunu Poids Mystique"
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </div>

      {/* Step 1: Choice cards + Official Contact & Zones */}
      {step === 'choice' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              type="button"
              onClick={() => startType('PERSONNELLE')}
              className="text-left rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-7 hover:border-[#C9A23F] transition-colors flex flex-col justify-between space-y-6 cursor-pointer group"
            >
              <div className="space-y-4">
                <div className="h-12 w-12 rounded-xl bg-[#073521]/10 dark:bg-[#C9A23F]/15 text-[#073521] dark:text-[#E5C976] flex items-center justify-center">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                    Analyse personnelle immédiate
                  </h2>
                  <p className="mt-2 text-sm text-[#5E6C64] dark:text-[#A3B4AB] leading-relaxed">
                    Obtenez tout de suite votre poids mystique (PM), le reste de la division par
                    quatre, votre élément, vos couleurs, votre jour, votre Zikr et votre aumône.
                  </p>
                </div>
                <ul className="space-y-1.5 text-xs text-[#44524B] dark:text-[#C0CCC5]">
                  <li>· Résultat immédiat dès validation du formulaire</li>
                  <li>· Transcription arabe automatique (modifiable si besoin)</li>
                  <li>· Accès gratuit pendant {publicInfo.trialDurationHours}h + rapport PDF A4</li>
                </ul>
              </div>
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#073521] dark:text-[#E5C976] group-hover:translate-x-0.5 transition-transform">
                <span>Commencer mon analyse personnelle</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => startType('COUPLE')}
              className="text-left rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-7 hover:border-[#C9A23F] transition-colors flex flex-col justify-between space-y-6 cursor-pointer group"
            >
              <div className="space-y-4">
                <div className="h-12 w-12 rounded-xl bg-[#B91C1C]/10 dark:bg-[#B91C1C]/20 text-[#B91C1C] dark:text-[#F87171] flex items-center justify-center">
                  <Heart className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                    Compatibilité de couple immédiate
                  </h2>
                  <p className="mt-2 text-sm text-[#5E6C64] dark:text-[#A3B4AB] leading-relaxed">
                    Comparez instantanément les poids mystiques et éléments des deux partenaires
                    selon la grille traditionnelle (avec forte vigilance pour Feu + Feu).
                  </p>
                </div>
                <ul className="space-y-1.5 text-xs text-[#44524B] dark:text-[#C0CCC5]">
                  <li>· Calcul individuel des deux prénoms en une seule étape</li>
                  <li>· Comparaison symétrique sans déduction automatique du sexe</li>
                  <li>· Rapport commun imprimable accessible {publicInfo.trialDurationHours}h</li>
                </ul>
              </div>
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#073521] dark:text-[#E5C976] group-hover:translate-x-0.5 transition-transform">
                <span>Analyser un couple maintenant</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          </div>

          {/* Existing dossier lookup callout */}
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="w-4 h-4 text-[#C9A23F] shrink-0 mt-0.5" />
              <div className="text-xs text-[#55635B] dark:text-[#A9B9B0]">
                Déjà inscrit ? Consultez ou imprimez votre résultat avec votre numéro de dossier et
                votre mot de passe de suivi (<strong>PrénomNom</strong> sans espace, ou avec suffixe
                0, 1, 2... en cas d’homonyme).
              </div>
            </div>
            <button
              type="button"
              onClick={() => onGoToTracking()}
              className="rounded-lg border border-[#073521]/40 dark:border-[#C9A23F]/50 px-4 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] hover:bg-[#073521] hover:text-[#F8F5EE] dark:hover:bg-[#C9A23F] dark:hover:text-[#072417] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Suivre / Renouveler mon dossier
            </button>
          </div>

          {/* Official Wave + WhatsApp Contact & Direct Intervention Zones */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#073521] dark:text-[#E5C976]">
                <Phone className="w-4 h-4" />
                <span>Contacts officiels · {publicInfo.adminName}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] bg-[#F8F5EE] dark:bg-[#0A1712] p-3 space-y-2">
                  <div className="text-[11px] font-medium text-[#166534] dark:text-[#4ADE80] inline-flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp officiel</span>
                  </div>
                  <div className="font-mono-num text-base font-bold text-[#14201A] dark:text-[#F4F1E8]">
                    {publicInfo.whatsappPhone}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyWhatsappPhone()}
                      className="inline-flex items-center gap-1 rounded-md border border-[#D4C9B2] dark:border-[#244033] px-2.5 py-1 text-[11px] font-medium hover:bg-[#EFEADF] dark:hover:bg-[#172B21] cursor-pointer"
                    >
                      {copiedWa ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedWa ? 'Copié' : 'Copier'}</span>
                    </button>
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md bg-[#166534] hover:bg-[#14532D] px-2.5 py-1 text-[11px] font-medium text-white"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>Discuter</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] bg-[#F8F5EE] dark:bg-[#0A1712] p-3 space-y-2">
                  <div className="text-[11px] font-medium text-[#073521] dark:text-[#E5C976] inline-flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Wave ({formatFcfa(publicInfo.renewalFeeFcfa)})</span>
                  </div>
                  <div className="font-mono-num text-base font-bold text-[#14201A] dark:text-[#F4F1E8]">
                    {publicInfo.officialPhone}
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyOfficialPhone()}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4C9B2] dark:border-[#244033] px-2.5 py-1 text-[11px] font-medium hover:bg-[#EFEADF] dark:hover:bg-[#172B21] cursor-pointer"
                  >
                    {copiedPhone ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedPhone ? 'Copié' : 'Copier Wave'}</span>
                  </button>
                </div>
              </div>

              <p className="text-xs text-[#55635B] dark:text-[#A9B9B0] leading-relaxed">
                <strong>{publicInfo.adminName}</strong> — {publicInfo.address}. Première utilisation
                gratuite pendant <strong>{publicInfo.trialDurationHours}h</strong>, puis
                renouvellement à <strong>{formatFcfa(publicInfo.renewalFeeFcfa)}</strong> via Wave
                (valable 7 jours dès validation manuelle).
              </p>
            </div>

            <div className="lg:col-span-6 rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#073521] dark:text-[#E5C976]">
                <MapPin className="w-4 h-4" />
                <span>Siège &amp; zones d’intervention directe</span>
              </div>
              <p className="text-xs text-[#55635B] dark:text-[#A9B9B0]">
                Basé en <strong>{publicInfo.address}</strong>, avec interventions et consultations
                directes dans les zones suivantes :
              </p>
              <div className="flex flex-wrap gap-2">
                {publicInfo.serviceZones.map((zone) => (
                  <span
                    key={zone}
                    className="rounded-md border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-2.5 py-1 text-xs font-medium text-[#14201A] dark:text-[#E9E4D8]"
                  >
                    {zone}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 4-Step "Comment ça marche" guide */}
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#073521] dark:text-[#E5C976]">
              <Sparkles className="w-4 h-4" />
              <span>Comment ça marche</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  num: '01',
                  title: 'Choisissez votre formule',
                  desc: 'Analyse personnelle ou compatibilité de couple selon vos besoins.',
                  icon: User,
                },
                {
                  num: '02',
                  title: 'Renseignez votre identité',
                  desc: 'Prévisualisation arabe en direct et création de votre mot de passe PrénomNom.',
                  icon: FileCheck2,
                },
                {
                  num: '03',
                  title: 'Résultat immédiat (24h)',
                  desc: 'PM, élément, Zikr, aumône et rapport PDF A4 disponibles instantanément.',
                  icon: Clock,
                },
                {
                  num: '04',
                  title: 'Suivi & Re-use 7 jours',
                  desc: `Renouvellement simple à ${formatFcfa(publicInfo.renewalFeeFcfa)} par Wave après ${publicInfo.trialDurationHours}h.`,
                  icon: Wallet,
                },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.num}
                    className="rounded-lg border border-[#EAE2D1] dark:border-[#1B3127] bg-[#FBF8F1] dark:bg-[#0A1712] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-[11px] font-bold text-[#C9A23F]">
                        {s.num}
                      </span>
                      <Icon className="w-4 h-4 text-[#073521] dark:text-[#E5C976]" />
                    </div>
                    <div className="text-xs font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                      {s.title}
                    </div>
                    <p className="text-[11px] text-[#55635B] dark:text-[#A9B9B0] leading-relaxed">
                      {s.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Collapsible FAQ Accordion */}
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#14201A] dark:text-[#F4F1E8]">
              Questions fréquentes
            </h2>
            <div className="divide-y divide-[#EAE2D1] dark:divide-[#1B3127]">
              {[
                {
                  q: 'Quel est mon mot de passe pour suivre ma demande ?',
                  a: 'Votre mot de passe correspond à votre PrénomNom en lettres propres sans espace (exemple : MamadouDiallo). Si un homonyme existe déjà, un suffixe numérique (0, 1, 2…) est ajouté automatiquement et affiché immédiatement après souscription.',
                },
                {
                  q: 'Quelle différence entre le numéro Wave et le numéro WhatsApp ?',
                  a: `Le numéro Wave (${publicInfo.officialPhone}) sert uniquement au paiement des frais de renouvellement (${formatFcfa(publicInfo.renewalFeeFcfa)}). Le numéro WhatsApp (${publicInfo.whatsappPhone}) est la ligne directe de ${publicInfo.adminName} pour toute question ou envoi de justificatif.`,
                },
                {
                  q: 'Comment fonctionne la réutilisation (Re-use) après 24h ?',
                  a: `Depuis la page Suivre ma demande, cliquez sur Re-use puis effectuez votre transfert Wave de ${formatFcfa(publicInfo.renewalFeeFcfa)}. Dès validation par ${publicInfo.adminName}, votre accès est prolongé pour 7 jours complets à compter de l’heure exacte de validation.`,
                },
                {
                  q: 'Quelle méthode de calcul Abjad est utilisée ?',
                  a: 'L’application applique la table traditionnelle maghrébine utilisée par Seydina Fall (avec division par 4 pour déterminer l’élément : Terre, Feu, Air ou Eau). Le sexe n’est jamais déduit automatiquement à partir du prénom.',
                },
              ].map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-3 text-left text-xs font-semibold text-[#14201A] dark:text-[#F4F1E8] py-1 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[#C9A23F] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-1.5 text-xs text-[#55635B] dark:text-[#A9B9B0] leading-relaxed pr-6">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Streamlined 1-step form */}
      {step === 'form' && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#EAE2D1] dark:border-[#1B3127] pb-4">
            <div>
              <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                Formulaire rapide · Résultat instantané
              </div>
              <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                {type === 'COUPLE'
                  ? 'Analyse de couple immédiate'
                  : 'Analyse personnelle immédiate'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep('choice');
                setError(null);
                setRenewalPrompt(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#5E6C64] dark:text-[#98A9A0] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Changer</span>
            </button>
          </div>

          <PersonFields
            title={type === 'COUPLE' ? 'Personne 1' : 'Vos informations'}
            person={person1}
            onChange={setPerson1}
            showOptional={showAdvanced}
            showLocation={showAdvanced}
            zones={publicInfo.serviceZones}
          />

          {type === 'COUPLE' && (
            <div className="border-t border-[#EAE2D1] dark:border-[#1B3127] pt-6">
              <PersonFields
                title="Personne 2"
                person={person2}
                onChange={setPerson2}
                showOptional={showAdvanced}
                showLocation={false}
                zones={publicInfo.serviceZones}
              />
            </div>
          )}

          {/* Live Arabic & tracking password preview */}
          {(previewLoading || livePreview) && (
            <div className="rounded-xl border border-[#C9A23F]/40 bg-[#FBF6E8] dark:bg-[#16271C] p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1">
                <div className="text-[11px] font-medium text-[#7A5E18] dark:text-[#E5C976] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Aperçu de la transcription arabe</span>
                </div>
                <div
                  dir="rtl"
                  className="font-arabic text-2xl font-bold text-[#073521] dark:text-[#F5E4A8] min-h-[2rem]"
                >
                  {previewLoading && !livePreview
                    ? '...'
                    : livePreview?.proposedArabic || '—'}
                </div>
                {livePreview && (
                  <div className="text-[10px] text-[#66736C] dark:text-[#A3B4AB]">
                    Source :{' '}
                    {livePreview.source === 'dictionnaire'
                      ? 'Dictionnaire traditionnel'
                      : livePreview.source === 'phonetique'
                        ? 'Phonétique automatique'
                        : 'Saisie manuelle'}{' '}
                    (ajustable par Seydina Fall)
                  </div>
                )}
              </div>
              <div className="space-y-1 sm:border-l sm:border-[#C9A23F]/30 sm:pl-4">
                <div className="text-[11px] font-medium text-[#7A5E18] dark:text-[#E5C976]">
                  Aperçu de votre futur mot de passe de suivi
                </div>
                <div className="font-mono-num text-lg font-bold text-[#073521] dark:text-[#F5E4A8]">
                  {livePreview?.passwordPreview || '—'}
                </div>
                <div className="text-[10px] text-[#66736C] dark:text-[#A3B4AB]">
                  Un suffixe (0, 1, 2…) sera ajouté automatiquement uniquement en cas d’homonyme.
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="text-xs font-medium text-[#073521] dark:text-[#E5C976] hover:underline cursor-pointer"
            >
              {showAdvanced
                ? 'Masquer les champs facultatifs (e-mail, ville, arabe...)'
                : '+ Ajouter des précisions facultatives (e-mail, ville, orthographe arabe)'}
            </button>
          </div>

          <div className="border-t border-[#EAE2D1] dark:border-[#1B3127] pt-5 space-y-4">
            <label className="flex items-start gap-3 text-xs text-[#3F4E46] dark:text-[#C5D1CA] cursor-pointer">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-0.5 rounded border-[#C9A23F]"
              />
              <span>
                J’accepte le traitement confidentiel de ces informations pour mon analyse Sunu Poids
                Mystique. J’ai compris que l’accès gratuit dure {publicInfo.trialDurationHours}h et
                que son renouvellement coûte {formatFcfa(publicInfo.renewalFeeFcfa)} par Wave au{' '}
                <strong>{publicInfo.officialPhone}</strong>.
              </span>
            </label>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#3A1212] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {renewalPrompt && (
              <div
                role="alert"
                className="rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] dark:bg-[#2B1F0A] p-4 space-y-3 text-xs text-[#78350F] dark:text-[#FDE68A]"
              >
                <div className="font-semibold flex items-center gap-2">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Renouvellement Wave requis ({formatFcfa(publicInfo.renewalFeeFcfa)})</span>
                </div>
                <p>{renewalPrompt.message}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onGoToTracking(renewalPrompt.existingDossierId, '')}
                    className="rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-3.5 py-2 font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                  >
                    Renouveler mon dossier existant
                  </button>
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-[#B45309]/40 px-3.5 py-2 font-medium"
                    >
                      Contacter sur WhatsApp ({publicInfo.whatsappPhone})
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setStep('choice')}
                className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2.5 text-sm font-medium cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-5 py-2.5 text-sm font-medium text-[#F8F5EE] dark:text-[#072417] disabled:opacity-60 cursor-pointer"
              >
                <span>
                  {submitting ? 'Calcul en cours...' : 'Obtenir mon résultat immédiatement'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Step 3: Instant Full Result + 24h Access Credentials */}
      {step === 'done' && result && (
        <div className="space-y-6">
          <div className="no-print rounded-xl border border-[#166534]/30 dark:border-[#4ADE80]/30 bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#166534] dark:text-[#4ADE80] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                    Votre analyse est prête
                  </h2>
                  <p className="mt-1 text-sm text-[#55635B] dark:text-[#B4C1BA]">
                    {result.message}
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[#073521]/25 bg-[#073521]/10 dark:border-[#C9A23F]/35 dark:bg-[#C9A23F]/10 px-3 py-1.5 text-xs font-medium text-[#073521] dark:text-[#E5C97B]">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  Accès actif : {formatRemainingTime(result.accessRemainingSeconds)} restantes
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#C9A23F]/45 bg-[#FBF6E8] dark:bg-[#16271C] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-medium text-[#7A5E18] dark:text-[#E5C976]">
                  Conservez ces identifiants (requis pour revenir et renouveler après{' '}
                  {publicInfo.trialDurationHours}h)
                </div>
                <div className="text-[11px] text-[#7A5E18]/80 dark:text-[#E5C976]/80">
                  Expire le {formatDateTimeFr(result.dossier.accessExpiresAt)}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                    Numéro de dossier
                  </div>
                  <div className="font-mono-num text-xl font-bold text-[#073521] dark:text-[#F5E4A8]">
                    {result.dossierId}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                    Mot de passe de suivi (PrénomNom sans espace)
                  </div>
                  <div className="font-mono-num text-xl font-bold text-[#073521] dark:text-[#F5E4A8]">
                    {result.accessCode}
                  </div>
                  {result.passwordSuffix !== null && (
                    <div className="text-[11px] text-[#7A5E18] dark:text-[#E5C976] mt-0.5">
                      Suffixe « {result.passwordSuffix} » ajouté automatiquement (homonyme détecté).
                    </div>
                  )}
                </div>
              </div>
              {printNotified && (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534] dark:text-[#4ADE80]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{printNotified}</span>
                </div>
              )}
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void copyCredentials()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#C9A23F]/50 px-3.5 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] hover:bg-[#F3E8C8] dark:hover:bg-[#1F3527] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copié' : 'Copier mes identifiants'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handlePrintResult()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-3.5 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer / PDF A4</span>
                </button>
                <button
                  type="button"
                  onClick={() => void copySafeSummary()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#073521]/35 dark:border-[#C9A23F]/45 px-3.5 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] hover:bg-[#F3E8C8] dark:hover:bg-[#1F3527] cursor-pointer"
                >
                  {copiedSummary ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{copiedSummary ? 'Résumé copié' : 'Copier le résumé'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTracking(result.dossierId, result.accessCode)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-3.5 py-2 text-xs font-medium cursor-pointer"
                >
                  <span>Ouvrir dans Suivre ma demande</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPerson1(emptyPerson());
                    setPerson2(emptyPerson());
                    setResult(null);
                    setStep('choice');
                  }}
                  className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-3.5 py-2 text-xs font-medium cursor-pointer"
                >
                  Nouvelle analyse
                </button>
              </div>
            </div>

            <p className="text-xs text-[#55635B] dark:text-[#A9B9B0]">
              Besoin d’ajuster la transcription arabe ? Écrivez à{' '}
              <strong>{publicInfo.adminName}</strong> sur WhatsApp au{' '}
              <strong className="font-mono-num">{publicInfo.whatsappPhone}</strong>. Renouvellement
              après {publicInfo.trialDurationHours}h ({formatFcfa(publicInfo.renewalFeeFcfa)}) par
              Wave au <strong className="font-mono-num">{publicInfo.officialPhone}</strong>.
            </p>
          </div>

          <NotificationPanel
            title="Notifications transmises"
            subtitle="Une alerte a été envoyée simultanément à Seydina Fall et à votre suivi"
            notifications={result.notifications}
            unreadCount={result.unreadCount}
            onMarkAllRead={() => void handleMarkDoneNotifsRead()}
            compact
          />

          <DossierReport
            dossier={result.dossier}
            officialPhone={publicInfo.officialPhone}
            whatsappPhone={publicInfo.whatsappPhone}
            address={publicInfo.address}
          />
        </div>
      )}
    </div>
  );
};

const PersonFields: React.FC<{
  title: string;
  person: SubscriptionPayloadPerson;
  onChange: (next: SubscriptionPayloadPerson) => void;
  showOptional: boolean;
  showLocation: boolean;
  zones: string[];
}> = ({ title, person, onChange, showOptional, showLocation, zones }) => {
  const update = (patch: Partial<SubscriptionPayloadPerson>) => onChange({ ...person, ...patch });

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-[#073521] dark:text-[#E5C976]">{title}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-medium">Nom *</label>
          <input
            type="text"
            required
            value={person.lastName}
            onChange={(e) => update({ lastName: e.target.value })}
            placeholder="Ex. Fall, Diop, Ndiaye..."
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Prénom *</label>
          <input
            type="text"
            required
            value={person.firstName}
            onChange={(e) => update({ firstName: e.target.value })}
            placeholder="Orthographe exacte"
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Sexe (facultatif — jamais déduit)</label>
          <select
            value={person.sex}
            onChange={(e) => update({ sex: e.target.value as SexOption })}
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
          >
            {(['NON_PRECISE', 'HOMME', 'FEMME'] as SexOption[]).map((s) => (
              <option key={s} value={s}>
                {SEX_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Téléphone WhatsApp (recommandé)</label>
          <input
            type="tel"
            value={person.whatsapp || ''}
            onChange={(e) => update({ whatsapp: e.target.value })}
            placeholder="+221 76 000 00 00"
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm font-mono-num"
          />
        </div>

        {showOptional && (
          <>
            <div className="space-y-1">
              <label className="text-xs font-medium">Adresse e-mail (facultative)</label>
              <input
                type="email"
                value={person.email || ''}
                onChange={(e) => update({ email: e.target.value })}
                placeholder="exemple@domaine.com"
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            {showLocation && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Pays (facultatif)</label>
                  <input
                    type="text"
                    value={person.country || ''}
                    onChange={(e) => update({ country: e.target.value })}
                    className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Ville / Zone (facultative)</label>
                  <input
                    type="text"
                    list="service-zones-list"
                    value={person.city || ''}
                    onChange={(e) => update({ city: e.target.value })}
                    placeholder="Ex. Dakar, Thiès, Casamance..."
                    className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                  />
                  <datalist id="service-zones-list">
                    {zones.map((z) => (
                      <option key={z} value={z} />
                    ))}
                  </datalist>
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium">Prononciation / note (facultatif)</label>
              <input
                type="text"
                value={person.pronunciationNote || ''}
                onChange={(e) => update({ pronunciationNote: e.target.value })}
                placeholder="Ex. « Ch » prononcé « dj »..."
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Prénom en arabe (si connu)</label>
              <input
                dir="rtl"
                type="text"
                value={person.arabicText || ''}
                onChange={(e) => update({ arabicText: e.target.value })}
                placeholder="اختياري"
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-1.5 font-arabic text-xl"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
