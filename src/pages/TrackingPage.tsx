import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Lock,
  MessageCircle,
  Printer,
  RefreshCw,
  RotateCcw,
  Share2,
  Shield,
} from 'lucide-react';
import type {
  AppNotification,
  PrivacyRequestType,
  PublicAppInfo,
  PublicDossier,
} from '../../shared/types.ts';
import { api } from '../services/api.ts';
import { formatDateTimeFr } from '../utils/format.ts';
import {
  buildSafeDossierSummary,
  DOSSIER_STATUS_LABELS,
  formatDurationFr,
  formatFcfa,
  formatPhoneForLink,
  formatRemainingTime,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_STYLES,
} from '../utils/dossierLabels.ts';
import { DossierReport } from '../components/DossierReport.tsx';
import { NotificationPanel } from '../components/NotificationPanel.tsx';

interface Props {
  prefillId?: string;
  prefillCode?: string;
}

export const TrackingPage: React.FC<Props> = ({ prefillId = '', prefillCode = '' }) => {
  const [dossierId, setDossierId] = useState(prefillId);
  const [accessCode, setAccessCode] = useState(prefillCode);
  const [activeCreds, setActiveCreds] = useState<{ id: string; code: string } | null>(null);
  const [dossier, setDossier] = useState<PublicDossier | null>(null);
  const [accessActive, setAccessActive] = useState(false);
  const [accessRemainingSeconds, setAccessRemainingSeconds] = useState(0);
  const [renewalInfo, setRenewalInfo] = useState<PublicAppInfo | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [printFeedback, setPrintFeedback] = useState<string | null>(null);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Wave renewal declaration form
  const [waveRef, setWaveRef] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [renewalSubmitting, setRenewalSubmitting] = useState(false);
  const [renewalFeedback, setRenewalFeedback] = useState<string | null>(null);
  const [waProofUrl, setWaProofUrl] = useState<string | null>(null);
  const [copiedPhone, setCopiedPhone] = useState(false);

  // Privacy request form
  const [privacyType, setPrivacyType] = useState<PrivacyRequestType>('ACCES');
  const [privacyMessage, setPrivacyMessage] = useState('');
  const [privacyFeedback, setPrivacyFeedback] = useState<string | null>(null);

  const performLookup = async (id: string, code: string) => {
    setError(null);
    setRenewalFeedback(null);
    setPrintFeedback(null);
    setWaProofUrl(null);
    setLoading(true);
    try {
      const cleanId = id.trim();
      const cleanCode = code.trim();
      const res = await api.lookupDossier(cleanId, cleanCode);
      setActiveCreds({ id: cleanId, code: cleanCode });
      setDossier(res.dossier);
      setAccessActive(res.accessActive);
      setAccessRemainingSeconds(res.accessRemainingSeconds);
      setRenewalInfo(res.renewalInfo);
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
      setLastSyncedAt(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
      if (res.dossier.person1.whatsapp && !senderPhone) {
        setSenderPhone(res.dossier.person1.whatsapp);
      }
    } catch (err) {
      setActiveCreds(null);
      setDossier(null);
      setAccessActive(false);
      setNotifications([]);
      setUnreadCount(0);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (prefillId) setDossierId(prefillId);
    if (prefillCode) setAccessCode(prefillCode);
    if (prefillId && prefillCode) {
      void performLookup(prefillId, prefillCode);
    }
  }, [prefillId, prefillCode]);

  // Dynamic 1-second access countdown ticker
  useEffect(() => {
    if (!dossier || !accessActive) return;
    const id = window.setInterval(() => {
      const expiresMs = Date.parse(dossier.accessExpiresAt);
      const nextSec = Number.isFinite(expiresMs)
        ? Math.max(0, Math.floor((expiresMs - Date.now()) / 1000))
        : 0;
      setAccessRemainingSeconds(nextSec);
      if (nextSec <= 0) setAccessActive(false);
    }, 1000);
    return () => window.clearInterval(id);
  }, [dossier?.accessExpiresAt, accessActive]);

  const lastTopNotifRef = React.useRef<string>('');

  // Dynamic live polling every 8s for dossier updates & notifications
  useEffect(() => {
    if (!activeCreds) return;
    const timer = window.setInterval(() => {
      void (async () => {
        try {
          const res = await api.lookupDossier(activeCreds.id, activeCreds.code);
          setDossier(res.dossier);
          setAccessActive(res.accessActive);
          setAccessRemainingSeconds(res.accessRemainingSeconds);
          setRenewalInfo(res.renewalInfo);
          const nextNotifs = res.notifications || [];
          const topId = nextNotifs[0]?.id || '';
          if (topId && lastTopNotifRef.current && topId !== lastTopNotifRef.current) {
            setLiveToast(`${nextNotifs[0].title} — ${nextNotifs[0].message}`);
          }
          lastTopNotifRef.current = topId;
          setNotifications(nextNotifs);
          setUnreadCount(res.unreadCount || 0);
          setLastSyncedAt(
            new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
          );
        } catch {
          // keep current view on transient network hiccup
        }
      })();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [activeCreds]);

  useEffect(() => {
    if (notifications[0]?.id) {
      lastTopNotifRef.current = notifications[0].id;
    }
  }, [notifications]);

  const handlePrintWithNotification = async () => {
    if (!activeCreds) {
      window.print();
      return;
    }
    try {
      const res = await api.notifyReportPrinted(activeCreds.id, activeCreds.code);
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
      setPrintFeedback(
        'Impression enregistrée : une notification a été transmise à Seydina Fall et à votre espace de suivi.'
      );
    } catch {
      // still allow printing
    }
    window.print();
  };

  const handleMarkNotificationsRead = async () => {
    if (!activeCreds) return;
    try {
      const res = await api.markUserNotificationsRead(activeCreds.id, activeCreds.code);
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(dossierId, accessCode);
  };

  const handleWaveRenewalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dossier) return;
    setRenewalFeedback(null);
    setRenewalSubmitting(true);
    try {
      const res = await api.requestRenewal({
        dossierId,
        accessCode,
        reference: waveRef,
        senderPhone,
      });
      setDossier(res.dossier);
      setAccessActive(res.accessActive);
      setAccessRemainingSeconds(res.accessRemainingSeconds);
      setRenewalInfo(res.renewalInfo);
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
      setWaProofUrl(res.waProofUrl);
      setRenewalFeedback(res.message);
      setWaveRef('');
    } catch (err) {
      setRenewalFeedback((err as Error).message);
    } finally {
      setRenewalSubmitting(false);
    }
  };

  const handleOneClickReuse = async () => {
    if (!dossier) return;
    setRenewalFeedback(null);
    setRenewalSubmitting(true);
    try {
      const res = await api.requestRenewal({
        dossierId,
        accessCode,
        reference: waveRef || 'Demande Re-use',
        senderPhone: senderPhone || dossier.person1.whatsapp || '',
        oneClickReuse: true,
      });
      setDossier(res.dossier);
      setAccessActive(res.accessActive);
      setAccessRemainingSeconds(res.accessRemainingSeconds);
      setRenewalInfo(res.renewalInfo);
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
      setWaProofUrl(res.waProofUrl);
      setRenewalFeedback(
        'Votre demande Re-use a bien été envoyée au super administrateur. Seul Seydina Fall peut la valider après réception du paiement Wave.'
      );
    } catch (err) {
      setRenewalFeedback((err as Error).message);
    } finally {
      setRenewalSubmitting(false);
    }
  };

  const copyOfficialPhone = async () => {
    const phone = renewalInfo?.officialPhone || '+221 76 464 64 97';
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const copySafeSummary = async () => {
    if (!dossier) return;
    const summary = buildSafeDossierSummary(dossier, {
      adminName: renewalInfo?.adminName || 'Seydina Fall',
      whatsappPhone: renewalInfo?.whatsappPhone || '+221 77 028 23 52',
    });
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // clipboard blocked
    }
  };

  const handleManualRefresh = async () => {
    if (!activeCreds || refreshing) return;
    setRefreshing(true);
    try {
      const res = await api.lookupDossier(activeCreds.id, activeCreds.code);
      setDossier(res.dossier);
      setAccessActive(res.accessActive);
      setAccessRemainingSeconds(res.accessRemainingSeconds);
      setRenewalInfo(res.renewalInfo);
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
      setLastSyncedAt(
        new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      );
    } catch {
      // keep existing state
    } finally {
      setRefreshing(false);
    }
  };

  const handlePrivacySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dossier) return;
    setPrivacyFeedback(null);
    try {
      const res = await api.submitPrivacyRequest({
        dossierId,
        accessCode,
        type: privacyType,
        message: privacyMessage,
      });
      setPrivacyFeedback(`Demande ${res.request.id} transmise à Seydina Fall.`);
      setPrivacyMessage('');
    } catch (err) {
      setPrivacyFeedback((err as Error).message);
    }
  };

  const isReleased =
    dossier &&
    (dossier.status === 'RESULTAT_VALIDE' ||
      dossier.status === 'RESULTAT_PRET' ||
      dossier.status === 'RESULTAT_TRANSMIS');

  const officialPhone = renewalInfo?.officialPhone || '+221 76 464 64 97';
  const whatsappPhone = renewalInfo?.whatsappPhone || '+221 77 028 23 52';
  const renewalFee = renewalInfo?.renewalFeeFcfa ?? 500;
  const trialHours = renewalInfo?.trialDurationHours ?? 24;
  const waDigits = formatPhoneForLink(whatsappPhone);
  const defaultWaUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Assalamou alaykoum ${renewalInfo?.adminName || 'Seydina Fall'}, je souhaite renouveler mon dossier ${dossier?.id || ''} par Wave (${formatFcfa(renewalFee)} au ${officialPhone}).`
      )}`
    : undefined;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
          Suivre ma demande & renouvellement
        </h1>
        <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
          Saisissez votre numéro de dossier et votre mot de passe de suivi (<strong>PrénomNom</strong>{' '}
          sans espace, avec suffixe 0, 1, 2... en cas d’homonyme) pour consulter et imprimer votre
          résultat complet.
        </p>
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={handleSubmit}
        className="no-print rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
      >
        <div className="sm:col-span-5 space-y-1">
          <label className="text-xs font-medium">Numéro de dossier</label>
          <input
            type="text"
            required
            value={dossierId}
            onChange={(e) => setDossierId(e.target.value)}
            placeholder="DOS-2026-000001"
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2.5 text-sm font-mono-num"
          />
        </div>
        <div className="sm:col-span-4 space-y-1">
          <label className="text-xs font-medium">Mot de passe (PrénomNom sans espace)</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              placeholder="Ex. MamadouDiallo ou MamadouDiallo0"
              className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] pl-3 pr-10 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#66736C] hover:text-[#073521] dark:text-[#98A9A0] dark:hover:text-[#E5C976] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2.5 text-sm font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>{loading ? 'Vérification...' : 'Consulter'}</span>
          </button>
        </div>
        {error && (
          <div
            role="alert"
            className="sm:col-span-12 flex items-center gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#3A1212] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Dossier Details */}
      {dossier && (
        <div className="space-y-6">
          {/* Status bar */}
          <div className="no-print rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-mono-num text-xs text-[#66736C] dark:text-[#98A9A0]">
                  {dossier.id} ·{' '}
                  {dossier.type === 'COUPLE' ? 'Analyse couple' : 'Analyse personnelle'}
                </div>
                <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                  {DOSSIER_STATUS_LABELS[dossier.status]}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                    PAYMENT_STATUS_STYLES[dossier.paymentStatus]
                  }`}
                >
                  {PAYMENT_STATUS_LABELS[dossier.paymentStatus]}
                </span>
                {accessActive && isReleased && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handlePrintWithNotification()}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Imprimer / PDF A4</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void copySafeSummary()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#073521]/35 dark:border-[#C9A23F]/45 px-3 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] cursor-pointer"
                    >
                      {copiedSummary ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedSummary ? 'Copié' : 'Copier le résumé'}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void handleManualRefresh()}
                  disabled={refreshing}
                  title="Actualiser le suivi"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-2.5 py-2 text-xs font-medium hover:bg-[#EFEADF] dark:hover:bg-[#172B22] cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  {lastSyncedAt && (
                    <span className="font-mono-num text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                      {lastSyncedAt}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {liveToast && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#C9A23F]/45 bg-[#FBF6E8] dark:bg-[#16271C] px-3.5 py-2.5 text-xs text-[#073521] dark:text-[#F3DF9E]">
                <span>{liveToast}</span>
                <button
                  type="button"
                  onClick={() => setLiveToast(null)}
                  className="underline text-[11px] cursor-pointer shrink-0"
                >
                  Fermer
                </button>
              </div>
            )}

            {printFeedback && (
              <div className="flex items-center gap-2 text-xs font-medium text-[#166534] dark:text-[#4ADE80]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{printFeedback}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#55635B] dark:text-[#A9B9B0]">
              <div className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C9A23F]" />
                <span>
                  {accessActive
                    ? `Accès actif — expire le ${formatDateTimeFr(dossier.accessExpiresAt)} (${formatRemainingTime(accessRemainingSeconds)} restantes)`
                    : `Accès expiré le ${formatDateTimeFr(dossier.accessExpiresAt)}`}
                </span>
              </div>
              {dossier.renewedCount > 0 && (
                <span>· Renouvelé {dossier.renewedCount} fois</span>
              )}
            </div>
          </div>

          <NotificationPanel
            title="Mes notifications"
            subtitle="Mises à jour en direct de votre dossier et confirmations d’impression"
            notifications={notifications}
            unreadCount={unreadCount}
            onMarkAllRead={() => void handleMarkNotificationsRead()}
            compact
          />

          {/* Wave Re-use Panel (prominently shown when expired, or accessible when awaiting verification) */}
          {(!accessActive || dossier.paymentStatus === 'PAIEMENT_EN_ATTENTE') && (
            <div className="no-print rounded-xl border border-[#B45309]/40 bg-[#FFFBEB] dark:bg-[#2B1F0A] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 max-w-2xl">
                  <Clock className="w-5 h-5 text-[#B45309] dark:text-[#FBBF24] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-[#78350F] dark:text-[#FDE68A]">
                      {dossier.paymentStatus === 'PAIEMENT_EN_ATTENTE'
                        ? 'Demande Re-use en attente de validation'
                        : `Votre accès de ${trialHours}h est expiré — Re-use (${formatDurationFr(renewalInfo?.renewalDurationHours ?? 168)})`}
                    </h3>
                    <p className="text-xs text-[#92400E] dark:text-[#FCD34D] leading-relaxed">
                      Pour réutiliser votre analyse (<strong>{formatDurationFr(renewalInfo?.renewalDurationHours ?? 168)}</strong> à
                      compter de l’heure exacte de validation), réglez{' '}
                      <strong>{formatFcfa(renewalFee)}</strong> via Wave au numéro officiel
                      ci-dessous. Seul <strong>{renewalInfo?.adminName || 'Seydina Fall'}</strong>{' '}
                      peut voir, communiquer et valider votre demande Re-use.
                    </p>
                  </div>
                </div>
                {dossier.paymentStatus !== 'PAIEMENT_EN_ATTENTE' && (
                  <button
                    type="button"
                    disabled={renewalSubmitting}
                    onClick={() => void handleOneClickReuse()}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2.5 text-xs font-semibold text-[#F8F5EE] dark:text-[#072417] disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Re-use ({formatDurationFr(renewalInfo?.renewalDurationHours ?? 168)})</span>
                  </button>
                )}
              </div>

              <div className="rounded-lg border border-[#B45309]/30 bg-white/75 dark:bg-[#171207]/70 p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] text-[#78350F] dark:text-[#FCD34D]">
                    Numéro officiel Wave ({renewalInfo?.address || 'Casamance'})
                  </div>
                  <div className="font-mono-num text-2xl font-bold text-[#14201A] dark:text-[#FDFBF4]">
                    {officialPhone}
                  </div>
                  <div className="text-xs text-[#78350F] dark:text-[#FCD34D]">
                    Montant : <strong>{formatFcfa(renewalFee)}</strong> · Validité :{' '}
                    <strong>{formatDurationFr(renewalInfo?.renewalDurationHours ?? 168)}</strong> dès
                    l’heure exacte de validation · WhatsApp preuve :{' '}
                    <strong className="font-mono-num">{whatsappPhone}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyOfficialPhone()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#B45309]/40 px-3.5 py-2 text-xs font-medium text-[#78350F] dark:text-[#FDE68A] cursor-pointer"
                  >
                    {copiedPhone ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedPhone ? 'Copié' : 'Copier le numéro'}</span>
                  </button>
                  {(waProofUrl || defaultWaUrl) && (
                    <a
                      href={waProofUrl || defaultWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-3.5 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Envoyer la preuve sur WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>

              {dossier.renewalRequest && (
                <div className="text-xs text-[#78350F] dark:text-[#FDE68A] rounded-lg border border-[#B45309]/25 px-3.5 py-2.5">
                  Dernière déclaration : <strong>Réf. {dossier.renewalRequest.reference}</strong> ·
                  Tél. {dossier.renewalRequest.senderPhone} ·{' '}
                  {formatFcfa(dossier.renewalRequest.amountFcfa)} (soumise le{' '}
                  {formatDateTimeFr(dossier.renewalRequest.requestedAt)})
                </div>
              )}

              <form
                onSubmit={(e) => void handleWaveRenewalSubmit(e)}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
              >
                <div className="sm:col-span-5 space-y-1">
                  <label className="text-xs font-medium text-[#78350F] dark:text-[#FDE68A]">
                    Référence / ID de transaction Wave
                  </label>
                  <input
                    type="text"
                    value={waveRef}
                    onChange={(e) => setWaveRef(e.target.value)}
                    placeholder="Ex. T_ABC123456"
                    className="w-full rounded-lg border border-[#B45309]/35 bg-white dark:bg-[#0A1712] px-3 py-2 text-sm text-[#14201A] dark:text-[#F4F1E8]"
                  />
                </div>
                <div className="sm:col-span-4 space-y-1">
                  <label className="text-xs font-medium text-[#78350F] dark:text-[#FDE68A]">
                    Votre numéro Wave émetteur
                  </label>
                  <input
                    type="tel"
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="+221 77 000 00 00"
                    className="w-full rounded-lg border border-[#B45309]/35 bg-white dark:bg-[#0A1712] px-3 py-2 text-sm font-mono-num text-[#14201A] dark:text-[#F4F1E8]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={renewalSubmitting}
                    className="w-full rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-semibold text-[#F8F5EE] dark:text-[#072417] disabled:opacity-60 cursor-pointer"
                  >
                    {renewalSubmitting ? 'Envoi...' : 'Déclarer mon paiement'}
                  </button>
                </div>
              </form>

              {renewalFeedback && (
                <div className="flex items-start gap-2 text-xs font-medium text-[#073521] dark:text-[#4ADE80]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{renewalFeedback}</span>
                </div>
              )}
            </div>
          )}

          {/* Released printable report (only visible while access is active) */}
          {accessActive && isReleased && (
            <DossierReport
              dossier={dossier}
              officialPhone={officialPhone}
              whatsappPhone={whatsappPhone}
              address={renewalInfo?.address}
            />
          )}

          {/* Privacy Rights Request */}
          <div className="no-print rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
            <div className="flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-[#C9A23F] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold">Mes droits sur mes données personnelles</h3>
                <p className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                  Vous pouvez adresser à {renewalInfo?.adminName || 'Seydina Fall'} une demande
                  d’accès, de rectification ou de suppression définitive de ce dossier.
                </p>
              </div>
            </div>
            <form onSubmit={handlePrivacySubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <select
                value={privacyType}
                onChange={(e) => setPrivacyType(e.target.value as PrivacyRequestType)}
                className="sm:col-span-3 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
              >
                <option value="ACCES">Accès aux données</option>
                <option value="RECTIFICATION">Rectification</option>
                <option value="SUPPRESSION">Suppression</option>
              </select>
              <input
                type="text"
                value={privacyMessage}
                onChange={(e) => setPrivacyMessage(e.target.value)}
                placeholder="Précisez votre demande (facultatif)..."
                className="sm:col-span-6 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="sm:col-span-3 rounded-lg border border-[#073521] dark:border-[#C9A23F] px-3 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] cursor-pointer"
              >
                Envoyer la demande
              </button>
            </form>
            {privacyFeedback && (
              <div className="text-xs text-[#166534] dark:text-[#4ADE80]">{privacyFeedback}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
