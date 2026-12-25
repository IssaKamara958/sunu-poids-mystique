import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Clock,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  HelpCircle,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AdminDashboardStats,
  AppNotification,
  AppSettings,
  AuditLogEntry,
  CompatibilityRule,
  CompatibilityStatus,
  DossierStatus,
  PaymentStatus,
  PrivacyRequest,
  PublicDossier,
  QualityTestCase,
  StoreSnapshot,
} from '../../shared/types.ts';
import { api, type ActiveSession } from '../services/api.ts';
import { NotificationPanel } from '../components/NotificationPanel.tsx';
import {
  downloadJson,
  ELEMENT_STYLES,
  formatDateTimeFr,
  formatNumberFr,
} from '../utils/format.ts';
import {
  COMPAT_STYLES,
  DOSSIER_STATUS_LABELS,
  DOSSIER_STATUS_OPTIONS,
  formatDurationFr,
  formatFcfa,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_STYLES,
  SEX_LABELS,
} from '../utils/dossierLabels.ts';
import { ElementIcon } from '../components/ElementIcon.tsx';

interface Props {
  session: ActiveSession;
  onAdminLogin: (token: string, adminName: string) => void;
  onAdminLogout: () => void;
  onRefreshAll: () => Promise<void>;
}

type AdminTab =
  | 'overview'
  | 'notifications'
  | 'dossiers'
  | 'compatibility'
  | 'privacy'
  | 'tests'
  | 'audit'
  | 'settings';

export const AdminPage: React.FC<Props> = ({
  session,
  onAdminLogin,
  onAdminLogout,
  onRefreshAll,
}) => {
  const token = session.adminToken || null;

  const [authStatus, setAuthStatus] = useState<{
    configured: boolean;
    envManaged: boolean;
    envVarDetected?: boolean;
    hasLocalHash?: boolean;
    authenticated: boolean;
    adminName: string;
    adminEmail: string;
    whatsapp: string;
    address: string;
    sessionIdleMinutes: number;
  } | null>(null);

  // Login / first-run claim state
  const [loginEmail, setLoginEmail] = useState('fallfatima001@gmail.com');
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Admin workspace state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [dossiers, setDossiers] = useState<PublicDossier[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const [dossierQuery, setDossierQuery] = useState('');
  const [dossierTypeFilter, setDossierTypeFilter] = useState<'ALL' | 'PERSONNELLE' | 'COUPLE'>('ALL');
  const [dossierStatusFilter, setDossierStatusFilter] = useState<'ALL' | DossierStatus>('ALL');
  const [dossierPaymentFilter, setDossierPaymentFilter] = useState<'ALL' | PaymentStatus>('ALL');
  const [activeDossier, setActiveDossier] = useState<PublicDossier | null>(null);
  const [p1ArabicEdit, setP1ArabicEdit] = useState('');
  const [p2ArabicEdit, setP2ArabicEdit] = useState('');
  const [adminNotesEdit, setAdminNotesEdit] = useState('');
  const [statusEdit, setStatusEdit] = useState<DossierStatus>('TRANSCRIPTION_A_VALIDER');
  const [draftModal, setDraftModal] = useState<{
    message: string;
    phone: string;
    waUrl: string;
    mailtoUrl: string;
    note: string;
  } | null>(null);

  const [compatVersion, setCompatVersion] = useState('compat-v1');
  const [compatRules, setCompatRules] = useState<CompatibilityRule[]>([]);
  const [editingRule, setEditingRule] = useState<CompatibilityRule | null>(null);
  const [ruleForm, setRuleForm] = useState({
    status: 'COMPATIBLE' as CompatibilityStatus,
    interpretation: '',
    genderNote: '',
    reason: '',
  });

  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [testsMeta, setTestsMeta] = useState<{
    activeVersion: string;
    compatibilityVersion: string;
    passedCount: number;
    totalCount: number;
    results: QualityTestCase[];
  } | null>(null);

  const [pwForm, setPwForm] = useState({ current: '', next: '' });
  const [settingsForm, setSettingsForm] = useState<
    AppSettings & { name: string; email: string }
  >({
    name: 'Seydina Fall',
    email: 'fallfatima001@gmail.com',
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
  });
  const [newZoneInput, setNewZoneInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadAuthStatus = async () => {
    try {
      const s = await api.getAdminAuthStatus(token);
      setAuthStatus(s);
      if (token && !s.authenticated) {
        onAdminLogout();
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadAuthStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const loadAdminData = async (currentToken: string) => {
    try {
      if (tab === 'overview') {
        const [s, allRes, settingsRes, notifRes] = await Promise.all([
          api.getAdminDashboard(currentToken),
          api.getAdminDossiers(currentToken),
          api.getAdminSettings(currentToken),
          api.getAdminNotifications(currentToken),
        ]);
        setStats(s);
        setDossiers(allRes.dossiers);
        setNotifications(notifRes.notifications);
        setUnreadNotifCount(notifRes.unreadCount);
        setSettingsForm({
          name: settingsRes.admin.name,
          email: settingsRes.admin.email,
          ...settingsRes.settings,
        });
      } else if (tab === 'notifications') {
        const [notifRes, allRes] = await Promise.all([
          api.getAdminNotifications(currentToken),
          api.getAdminDossiers(currentToken),
        ]);
        setNotifications(notifRes.notifications);
        setUnreadNotifCount(notifRes.unreadCount);
        setDossiers(allRes.dossiers);
      } else if (tab === 'dossiers') {
        const res = await api.getAdminDossiers(currentToken);
        setDossiers(res.dossiers);
      } else if (tab === 'compatibility') {
        const res = await api.getAdminCompatibility(currentToken);
        setCompatVersion(res.version);
        setCompatRules(res.rules);
      } else if (tab === 'privacy') {
        const res = await api.getPrivacyRequests(currentToken);
        setPrivacyRequests(res.requests);
      } else if (tab === 'audit') {
        const res = await api.getAudit(session);
        setAuditLogs(res.auditLogs);
      } else if (tab === 'tests') {
        const res = await api.runTests(session);
        setTestsMeta(res);
      } else if (tab === 'settings') {
        const res = await api.getAdminSettings(currentToken);
        setSettingsForm({
          name: res.admin.name,
          email: res.admin.email,
          ...res.settings,
        });
      }
      setLastSyncedAt(
        new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      );
    } catch (err) {
      const msg = (err as Error).message;
      if (msg.includes('Accès privé') || msg.includes('401')) {
        onAdminLogout();
      } else {
        setFeedback({ type: 'err', text: msg });
      }
    }
  };

  useEffect(() => {
    if (token) {
      void loadAdminData(token);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, tab]);

  const lastAdminNotifRef = useRef<string>('');

  // Dynamic live polling every 8s for new subscriptions, prints, and Re-use requests
  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => {
      void (async () => {
        try {
          const [notifRes, dashRes, allRes] = await Promise.all([
            api.getAdminNotifications(token),
            api.getAdminDashboard(token),
            api.getAdminDossiers(token),
          ]);
          const list = notifRes.notifications || [];
          const topId = list[0]?.id || '';
          if (topId && lastAdminNotifRef.current && topId !== lastAdminNotifRef.current) {
            setLiveToast(`${list[0].title} — ${list[0].message}`);
          }
          lastAdminNotifRef.current = topId;
          setNotifications(list);
          setUnreadNotifCount(notifRes.unreadCount || 0);
          setStats(dashRes);
          setDossiers(allRes.dossiers);
          setLastSyncedAt(
            new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
          );
        } catch {
          // ignore transient poll error
        }
      })();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [token]);

  useEffect(() => {
    if (notifications[0]?.id) {
      lastAdminNotifRef.current = notifications[0].id;
    }
  }, [notifications]);

  const handleMarkAdminNotificationsRead = async () => {
    if (!token) return;
    try {
      const res = await api.markAdminNotificationsRead(token);
      setNotifications(res.notifications);
      setUnreadNotifCount(res.unreadCount);
    } catch {
      // ignore
    }
  };

  const handleOpenDossierById = (id: string) => {
    const found = dossiers.find((d) => d.id === id);
    if (found) {
      openDossier(found);
    }
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await api.claimAdminPassword({
        email: loginEmail,
        password: loginPassword,
        confirmPassword,
      });
      setLoginPassword('');
      setConfirmPassword('');
      onAdminLogin(res.token, res.admin.name);
      await onRefreshAll();
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await api.loginAdmin({
        email: loginEmail,
        password: loginPassword,
      });
      setLoginPassword('');
      onAdminLogin(res.token, res.admin.name);
      await onRefreshAll();
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await api.logoutAdmin(token);
      } catch {
        // ignore
      }
    }
    onAdminLogout();
  };

  const openDossier = (d: PublicDossier) => {
    setActiveDossier(d);
    setP1ArabicEdit(d.person1.arabicText);
    setP2ArabicEdit(d.person2?.arabicText || '');
    setAdminNotesEdit(d.adminNotes);
    setStatusEdit(d.status);
    setDraftModal(null);
    setFeedback(null);
  };

  const refreshDossierList = async (updated?: PublicDossier) => {
    if (!token) return;
    const res = await api.getAdminDossiers(token);
    setDossiers(res.dossiers);
    const dash = await api.getAdminDashboard(token);
    setStats(dash);
    if (updated) {
      setActiveDossier(updated);
      setP1ArabicEdit(updated.person1.arabicText);
      setP2ArabicEdit(updated.person2?.arabicText || '');
      setAdminNotesEdit(updated.adminNotes);
      setStatusEdit(updated.status);
    }
  };

  // --- Unauthenticated Gate (Exclusive to Seydina Fall) ---
  if (!token) {
    const needsSetup = authStatus && !authStatus.configured;
    return (
      <div className="max-w-lg mx-auto py-6 sm:py-12 space-y-6">
        <div className="text-center space-y-2">
          <div className="h-12 w-12 mx-auto rounded-xl bg-[#073521] text-[#D4AF37] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            Espace privé — Seydina Fall
          </h1>
          <p className="text-sm text-[#5E6C64] dark:text-[#98A9A0]">
            {needsSetup
              ? 'Configuration initiale sécurisée : définissez votre mot de passe administrateur robuste.'
              : 'Authentification requise pour accéder aux souscriptions, transcriptions et validations.'}
          </p>
        </div>

        <form
          onSubmit={needsSetup ? handleClaim : handleLogin}
          className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 sm:p-8 space-y-4"
        >
          <div className="space-y-1">
            <label className="text-xs font-medium">Identifiant administrateur</label>
            <input
              type="email"
              required
              autoComplete="username"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">
              {needsSetup
                ? 'Choisir un mot de passe (min. 10 car., lettres et chiffres)'
                : 'Mot de passe'}
            </label>
            <div className="relative">
              <input
                type={showLoginPassword ? 'text' : 'password'}
                required
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] pl-3 pr-10 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowLoginPassword((v) => !v)}
                aria-label={showLoginPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#66736C] hover:text-[#073521] dark:text-[#98A9A0] dark:hover:text-[#E5C976] cursor-pointer"
              >
                {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {needsSetup && (
            <div className="space-y-1">
              <label className="text-xs font-medium">Confirmer le mot de passe</label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2.5 text-sm"
              />
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#3A1212] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={authBusy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2.5 text-sm font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer disabled:opacity-60"
          >
            <Shield className="w-4 h-4" />
            <span>
              {authBusy
                ? 'Vérification...'
                : needsSetup
                  ? 'Initialiser et ouvrir l’espace privé'
                  : 'Se connecter'}
            </span>
          </button>

          <p className="text-[11px] text-[#66736C] dark:text-[#8FA097] pt-2 text-center">
            Aucun mot de passe n’est stocké dans le navigateur. Session fermée automatiquement
            après {authStatus?.sessionIdleMinutes || 20} minutes d’inactivité.
          </p>
        </form>
      </div>
    );
  }

  // --- Authenticated Admin Workspace ---
  const filteredDossiers = dossiers.filter((d) => {
    if (dossierTypeFilter !== 'ALL' && d.type !== dossierTypeFilter) return false;
    if (dossierStatusFilter !== 'ALL' && d.status !== dossierStatusFilter) return false;
    if (dossierPaymentFilter !== 'ALL' && d.paymentStatus !== dossierPaymentFilter) return false;
    if (dossierQuery.trim()) {
      const q = dossierQuery.trim().toLowerCase();
      return (
        d.id.toLowerCase().includes(q) ||
        d.person1.firstName.toLowerCase().includes(q) ||
        d.person1.lastName.toLowerCase().includes(q) ||
        (d.person2?.firstName.toLowerCase().includes(q) ?? false) ||
        (d.person2?.lastName.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule) return;
    setFeedback(null);
    try {
      const res = await api.updateCompatibilityRule(token, editingRule.id, ruleForm);
      setCompatVersion(res.version);
      setCompatRules(res.rules);
      setEditingRule(null);
      setFeedback({ type: 'ok', text: `Règle « ${editingRule.title} » mise à jour (${res.version}).` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handleExportBackup = async () => {
    setFeedback(null);
    try {
      const snapshot = await api.exportBackup(session);
      downloadJson(
        `sunu-poids-mystique-backup-${new Date().toISOString().slice(0, 10)}.json`,
        snapshot
      );
      setFeedback({ type: 'ok', text: 'Sauvegarde JSON téléchargée (identifiants admin exclus).' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handleExportCsv = async () => {
    setFeedback(null);
    setExportingCsv(true);
    try {
      const blob = await api.exportDossiersCsv(token);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sunu-poids-mystique-dossiers-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback({ type: 'ok', text: 'Export CSV téléchargé (sécurisé pour Excel).' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setExportingCsv(false);
    }
  };

  const handleManualSync = async () => {
    if (manualRefreshing) return;
    setManualRefreshing(true);
    try {
      await loadAdminData(token);
    } finally {
      setManualRefreshing(false);
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const parsed = JSON.parse(await file.text()) as StoreSnapshot;
      await api.restoreBackup(session, parsed);
      await onRefreshAll();
      await loadAdminData(token);
      setFeedback({ type: 'ok', text: 'Sauvegarde restaurée avec succès.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await api.changeAdminPassword(token, {
        currentPassword: pwForm.current,
        newPassword: pwForm.next,
      });
      setPwForm({ current: '', next: '' });
      const refreshed = await api.getAdminAuthStatus(token);
      setAuthStatus(refreshed);
      setFeedback({
        type: 'ok',
        text: 'Mot de passe super administrateur (ADMIN_PASSCODE) mis à jour et chiffré.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSavingSettings(true);
    try {
      const res = await api.updateAdminSettings(token, settingsForm);
      setSettingsForm({
        name: res.admin.name,
        email: res.admin.email,
        ...res.settings,
      });
      await loadAuthStatus();
      setFeedback({
        type: 'ok',
        text: 'Paramètres officiels enregistrés et publiés immédiatement (numéro Wave, adresse, zones, tarifs et durées).',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddZone = () => {
    const clean = newZoneInput.trim();
    if (!clean) return;
    if (!settingsForm.serviceZones.some((z) => z.toLowerCase() === clean.toLowerCase())) {
      setSettingsForm({
        ...settingsForm,
        serviceZones: [...settingsForm.serviceZones, clean],
      });
    }
    setNewZoneInput('');
  };

  const handleRemoveZone = (zone: string) => {
    setSettingsForm({
      ...settingsForm,
      serviceZones: settingsForm.serviceZones.filter((z) => z !== zone),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
            Administration privée · {authStatus?.adminEmail || 'fallfatima001@gmail.com'}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            Centre de contrôle — Seydina Fall
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => void handleManualSync()}
            disabled={manualRefreshing}
            title="Synchroniser les données"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-3 py-2 text-xs font-medium hover:bg-[#EFEADF] dark:hover:bg-[#172B22] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${manualRefreshing ? 'animate-spin' : ''}`} />
            <span>{lastSyncedAt ? `Synchronisé ${lastSyncedAt}` : 'Actualiser'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2 text-xs font-medium hover:bg-[#EFEADF] dark:hover:bg-[#172B22] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Déconnexion sécurisée</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEADF] dark:bg-[#13261E] border border-[#DDD3BE] dark:border-[#1E352A]">
        {[
          { id: 'overview', label: 'Tableau de bord' },
          {
            id: 'notifications',
            label: unreadNotifCount > 0 ? `Notifications (${unreadNotifCount})` : 'Notifications',
          },
          { id: 'dossiers', label: 'Inscrits & dossiers' },
          { id: 'compatibility', label: 'Compatibilité' },
          { id: 'privacy', label: 'Confidentialité' },
          { id: 'tests', label: 'Tests qualité' },
          { id: 'audit', label: 'Audit' },
          { id: 'settings', label: 'Paramètres & sécurité' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id as AdminTab);
              setFeedback(null);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#FFFDF8] dark:bg-[#0B1913] text-[#073521] dark:text-[#F3DF9E]'
                : 'text-[#5C6962] dark:text-[#96A79E]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {liveToast && (
        <div className="rounded-lg border border-[#C9A23F]/45 bg-[#FBF6E8] dark:bg-[#16271C] px-4 py-2.5 text-xs text-[#073521] dark:text-[#F3DF9E] flex items-center justify-between gap-3">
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

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            feedback.type === 'ok'
              ? 'border-[#166534]/30 bg-[#F0FDF4] dark:bg-[#0E291A] text-[#166534] dark:text-[#4ADE80]'
              : 'border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#3A1212] text-[#991B1B] dark:text-[#FCA5A5]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 1. Overview Tab */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Inscrits (total)', stats?.totalDossiers ?? 0, `${stats?.personalCount ?? 0} pers. · ${stats?.coupleCount ?? 0} couples`],
              ['Paiements Wave à vérifier', stats?.pendingRenewalsCount ?? 0, `${stats?.expiredCount ?? 0} accès expirés`],
              ['Essais 24h actifs', stats?.activeTrialsCount ?? 0, `${stats?.completedCount ?? 0} résultats disponibles`],
              ['Demandes RGPD', stats?.openPrivacyRequests ?? 0, `${stats?.archivedCount ?? 0} archivés`],
            ].map(([label, val, sub]) => (
              <div
                key={String(label)}
                className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5"
              >
                <div className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">{label}</div>
                <div className="mt-2 font-mono-num text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                  {formatNumberFr(Number(val))}
                </div>
                <div className="mt-1 text-[11px] text-[#6B7971] dark:text-[#8FA097]">{sub}</div>
              </div>
            ))}
          </div>

          <NotificationPanel
            title="Notifications en direct"
            subtitle="Nouvelles souscriptions, impressions de résultats et demandes Re-use"
            notifications={notifications.slice(0, 6)}
            unreadCount={unreadNotifCount}
            onMarkAllRead={() => void handleMarkAdminNotificationsRead()}
            onSelectDossier={handleOpenDossierById}
            compact
          />

          {/* Element distribution & solo/couple overview chart (native CSS bars) */}
          {(() => {
            const counts: Record<'TERRE' | 'FEU' | 'AIR' | 'EAU', number> = {
              TERRE: 0,
              FEU: 0,
              AIR: 0,
              EAU: 0,
            };
            let soloCount = 0;
            let coupleCount = 0;
            for (const d of dossiers) {
              if (d.type === 'COUPLE') coupleCount += 1;
              else soloCount += 1;
              const c1 = d.person1.calculation?.element.code;
              if (c1 && c1 in counts) counts[c1] += 1;
              const c2 = d.person2?.calculation?.element.code;
              if (c2 && c2 in counts) counts[c2] += 1;
            }
            const totalElem = counts.TERRE + counts.FEU + counts.AIR + counts.EAU;
            const totalTypes = soloCount + coupleCount;
            const elemMeta: Array<{ code: 'TERRE' | 'FEU' | 'AIR' | 'EAU'; label: string; bar: string }> = [
              { code: 'TERRE', label: 'Terre', bar: 'bg-[#854D0E] dark:bg-[#CA8A04]' },
              { code: 'FEU', label: 'Feu', bar: 'bg-[#B91C1C] dark:bg-[#EF4444]' },
              { code: 'AIR', label: 'Air', bar: 'bg-[#0369A1] dark:bg-[#38BDF8]' },
              { code: 'EAU', label: 'Eau', bar: 'bg-[#073521] dark:bg-[#4ADE80]' },
            ];
            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                      Répartition par élément ({totalElem} profil{totalElem > 1 ? 's' : ''})
                    </h3>
                    <span className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                      Calculs maghrébins
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {elemMeta.map((el) => {
                      const count = counts[el.code];
                      const pct = totalElem > 0 ? Math.round((count / totalElem) * 100) : 0;
                      return (
                        <div key={el.code} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className={`inline-flex items-center gap-1.5 font-medium ${ELEMENT_STYLES[el.code].text}`}>
                              <ElementIcon code={el.code} className="w-3.5 h-3.5" />
                              {el.label}
                            </span>
                            <span className="font-mono-num text-[11px] text-[#55635B] dark:text-[#A9B9B0]">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[#EFEADF] dark:bg-[#172B22] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${el.bar}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="lg:col-span-4 rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="text-xs font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                      Personnelle vs Couple
                    </h3>
                    <p className="mt-1 text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                      Répartition des {totalTypes} souscription{totalTypes > 1 ? 's' : ''}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <div className="flex h-3 w-full rounded-full overflow-hidden bg-[#EFEADF] dark:bg-[#172B22]">
                      <div
                        className="bg-[#073521] dark:bg-[#C9A23F] transition-all duration-300"
                        style={{
                          width: `${totalTypes > 0 ? Math.round((soloCount / totalTypes) * 100) : 0}%`,
                        }}
                      />
                      <div
                        className="bg-[#B91C1C] dark:bg-[#F87171] transition-all duration-300"
                        style={{
                          width: `${totalTypes > 0 ? Math.round((coupleCount / totalTypes) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono-num">
                      <span className="text-[#073521] dark:text-[#E5C976]">
                        Personnelle : {soloCount}
                      </span>
                      <span className="text-[#B91C1C] dark:text-[#F87171]">
                        Couple : {coupleCount}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleExportCsv()}
                    disabled={exportingCsv}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#073521]/35 dark:border-[#C9A23F]/45 px-3 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] hover:bg-[#F3ECE0] dark:hover:bg-[#172B22] cursor-pointer disabled:opacity-60"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>{exportingCsv ? 'Export en cours...' : 'Exporter CSV (Excel)'}</span>
                  </button>
                </div>
              </div>
            );
          })()}

          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE2D1] dark:border-[#1B3127] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold">
                  Tous les utilisateurs souscrits ({dossiers.length})
                </h2>
                <p className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                  Visible exclusivement par vous. Communiquez via WhatsApp et validez le bouton{' '}
                  <strong>Re-use</strong> ({formatDurationFr(settingsForm.renewalDurationHours)} à
                  l’heure exacte de validation).
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleExportCsv()}
                  disabled={exportingCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-3 py-1.5 text-xs font-medium hover:bg-[#F3ECE0] dark:hover:bg-[#172B22] cursor-pointer disabled:opacity-60"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Exporter CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('dossiers')}
                  className="text-xs font-medium text-[#073521] dark:text-[#E5C976] hover:underline cursor-pointer"
                >
                  Rechercher / filtrer
                </button>
              </div>
            </div>
            {dossiers.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#66736C] dark:text-[#98A9A0]">
                Aucune souscription enregistrée pour le moment. Chaque nouvel inscrit apparaîtra ici
                exclusivement pour le super administrateur.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-[#5E6C64] dark:text-[#94A59C]">
                      <th className="px-5 py-3 font-medium">Utilisateur / Dossier</th>
                      <th className="px-4 py-3 font-medium">Contact</th>
                      <th className="px-4 py-3 font-medium">Statut &amp; accès</th>
                      <th className="px-4 py-3 font-medium">Expiration exacte</th>
                      <th className="px-5 py-3 font-medium text-right">Communiquer &amp; Re-use</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
                    {dossiers.map((d) => (
                      <tr key={d.id} className="hover:bg-[#F7F2E7] dark:hover:bg-[#13261E]">
                        <td className="px-5 py-3">
                          <div className="text-sm font-medium text-[#14201A] dark:text-[#F4F1E8]">
                            {d.person1.firstName} {d.person1.lastName}
                            {d.person2 ? ` & ${d.person2.firstName} ${d.person2.lastName}` : ''}
                          </div>
                          <div className="text-[11px] font-mono-num text-[#66736C] dark:text-[#98A9A0]">
                            {d.id} · {d.type === 'COUPLE' ? 'Couple' : 'Personnelle'}
                            {d.person1.calculation
                              ? ` · PM ${d.person1.calculation.total} (${d.person1.calculation.element.name})`
                              : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono-num text-[11px]">
                          <div>{d.person1.whatsapp || '—'}</div>
                          {d.person1.email && (
                            <div className="text-[#66736C] dark:text-[#98A9A0]">{d.person1.email}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 space-y-1">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 text-[10px] font-medium ${
                              PAYMENT_STATUS_STYLES[d.paymentStatus]
                            }`}
                          >
                            {PAYMENT_STATUS_LABELS[d.paymentStatus]}
                          </span>
                          {d.renewedCount > 0 && (
                            <div className="text-[10px] text-[#166534] dark:text-[#4ADE80]">
                              Réutilisé {d.renewedCount}×
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono-num text-[11px] whitespace-nowrap">
                          {formatDateTimeFr(d.accessExpiresAt)}
                          {d.renewalRequest && (
                            <div className="text-[10px] text-[#B45309] dark:text-[#FBBF24]">
                              Réf. {d.renewalRequest.reference}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void (async () => {
                                  try {
                                    const res = await api.getWhatsAppDraft(token, d.id, 'person1');
                                    openDossier(d);
                                    setDraftModal(res);
                                  } catch (err) {
                                    setFeedback({ type: 'err', text: (err as Error).message });
                                  }
                                })()
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#073521]/35 dark:border-[#C9A23F]/45 px-2.5 py-1.5 text-[11px] font-medium text-[#073521] dark:text-[#F3DF9E] cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Communiquer</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void (async () => {
                                  try {
                                    const res = await api.approveDossierRenewal(token, d.id, {
                                      hours: settingsForm.renewalDurationHours,
                                      fromValidationTime: true,
                                    });
                                    await refreshDossierList();
                                    setFeedback({
                                      type: 'ok',
                                      text: `Re-use validé pour ${d.person1.firstName} (${d.id}) : valable ${formatDurationFr(res.extendedHours)} jusqu’au ${formatDateTimeFr(res.accessExpiresAt)}.`,
                                    });
                                  } catch (err) {
                                    setFeedback({ type: 'err', text: (err as Error).message });
                                  }
                                })()
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-[#073521] dark:bg-[#C9A23F] px-2.5 py-1.5 text-[11px] font-semibold text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Re-use ({formatDurationFr(settingsForm.renewalDurationHours)})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openDossier(d)}
                              className="rounded-md border border-[#D4C9B2] dark:border-[#244033] px-2.5 py-1.5 text-[11px] cursor-pointer"
                            >
                              Détails
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 1b. Notifications Tab */}
      {tab === 'notifications' && (
        <NotificationPanel
          title="Centre de notifications — Super Admin"
          subtitle="Historique complet en direct des souscriptions, impressions, demandes Re-use et validations"
          notifications={notifications}
          unreadCount={unreadNotifCount}
          onMarkAllRead={() => void handleMarkAdminNotificationsRead()}
          onSelectDossier={handleOpenDossierById}
        />
      )}

      {/* 2. Dossiers Tab */}
      {tab === 'dossiers' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8981]" />
              <input
                type="text"
                value={dossierQuery}
                onChange={(e) => setDossierQuery(e.target.value)}
                placeholder="Rechercher par nom, prénom ou dossier..."
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={dossierTypeFilter}
                onChange={(e) => setDossierTypeFilter(e.target.value as typeof dossierTypeFilter)}
                className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] px-3 py-2 text-xs"
              >
                <option value="ALL">Tous types</option>
                <option value="PERSONNELLE">Personnelles</option>
                <option value="COUPLE">Couples</option>
              </select>
              <select
                value={dossierStatusFilter}
                onChange={(e) =>
                  setDossierStatusFilter(e.target.value as 'ALL' | DossierStatus)
                }
                className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] px-3 py-2 text-xs"
              >
                <option value="ALL">Tous statuts</option>
                {DOSSIER_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {DOSSIER_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
              <select
                value={dossierPaymentFilter}
                onChange={(e) =>
                  setDossierPaymentFilter(e.target.value as 'ALL' | PaymentStatus)
                }
                className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] px-3 py-2 text-xs"
              >
                <option value="ALL">Tous accès Wave</option>
                <option value="PAIEMENT_EN_ATTENTE">Wave à vérifier</option>
                <option value="ESSAI_24H">Essai gratuit 24h</option>
                <option value="RENOUVELE">Renouvelés</option>
                <option value="EXPIRE">Expirés</option>
              </select>
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                disabled={exportingCsv}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-3.5 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer disabled:opacity-60"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{exportingCsv ? 'Export...' : 'Exporter CSV'}</span>
              </button>
            </div>
          </div>

          {/* Quick filter chips */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              {
                label: 'Tous',
                active:
                  dossierTypeFilter === 'ALL' &&
                  dossierStatusFilter === 'ALL' &&
                  dossierPaymentFilter === 'ALL',
                onClick: () => {
                  setDossierTypeFilter('ALL');
                  setDossierStatusFilter('ALL');
                  setDossierPaymentFilter('ALL');
                },
              },
              {
                label: 'À valider Wave',
                active: dossierPaymentFilter === 'PAIEMENT_EN_ATTENTE',
                onClick: () => {
                  setDossierTypeFilter('ALL');
                  setDossierPaymentFilter('PAIEMENT_EN_ATTENTE');
                },
              },
              {
                label: 'Expirés',
                active: dossierPaymentFilter === 'EXPIRE',
                onClick: () => {
                  setDossierTypeFilter('ALL');
                  setDossierPaymentFilter('EXPIRE');
                },
              },
              {
                label: 'Couples',
                active: dossierTypeFilter === 'COUPLE',
                onClick: () => {
                  setDossierTypeFilter('COUPLE');
                  setDossierPaymentFilter('ALL');
                },
              },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.onClick}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                  chip.active
                    ? 'border-[#073521] bg-[#073521] text-[#F8F5EE] dark:border-[#C9A23F] dark:bg-[#C9A23F] dark:text-[#072417]'
                    : 'border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] text-[#44524B] dark:text-[#C0CCC5]'
                }`}
              >
                {chip.label}
              </button>
            ))}
            <span className="text-[11px] text-[#66736C] dark:text-[#98A9A0] ml-auto font-mono-num">
              {filteredDossiers.length} résultat{filteredDossiers.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-xs text-[#5E6C64] dark:text-[#94A59C]">
                    <th className="px-5 py-3 font-medium">Dossier</th>
                    <th className="px-4 py-3 font-medium">Souscripteur(s)</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Statut</th>
                    <th className="px-4 py-3 font-medium">PM / Élément</th>
                    <th className="px-5 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
                  {filteredDossiers.map((d) => (
                    <tr key={d.id} className="hover:bg-[#F7F2E7] dark:hover:bg-[#13261E]">
                      <td className="px-5 py-3 font-mono-num text-xs whitespace-nowrap">
                        {d.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {d.person1.firstName} {d.person1.lastName}
                          {d.person2 ? ` & ${d.person2.firstName} ${d.person2.lastName}` : ''}
                        </div>
                        <div className="text-[11px] text-[#66736C] dark:text-[#8FA097]">
                          {d.person1.whatsapp || d.person1.email || 'Contact non fourni'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {d.type === 'COUPLE' ? 'Couple' : 'Personnelle'}
                      </td>
                      <td className="px-4 py-3 text-xs space-y-1">
                        <div className="font-medium text-[#073521] dark:text-[#E5C976]">
                          {DOSSIER_STATUS_LABELS[d.status]}
                          {d.suspended ? ' (Suspendu)' : ''}
                        </div>
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                            PAYMENT_STATUS_STYLES[d.paymentStatus]
                          }`}
                        >
                          {PAYMENT_STATUS_LABELS[d.paymentStatus]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono-num">
                        {d.person1.calculation
                          ? `${d.person1.calculation.total} (${d.person1.calculation.element.name})`
                          : 'Non calculé'}
                        {d.compatibility ? ` · ${d.compatibility.label}` : ''}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openDossier(d)}
                          className="rounded-md border border-[#C9A23F]/50 px-3 py-1.5 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] cursor-pointer"
                        >
                          Ouvrir
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredDossiers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-sm text-[#66736C] dark:text-[#98A9A0]">
                        Aucun dossier trouvé.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Compatibility Rules Tab */}
      {tab === 'compatibility' && (
        <div className="space-y-4">
          <div className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">
            Grille centralisée active : <strong className="font-mono-num">{compatVersion}</strong>.
            La règle <strong>Feu + Feu = Compatible avec forte vigilance</strong> est prioritaire.
          </div>
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-[#5E6C64] dark:text-[#94A59C]">
                    <th className="px-5 py-3 font-medium">Association</th>
                    <th className="px-4 py-3 font-medium">Catégorie</th>
                    <th className="px-4 py-3 font-medium">Interprétation</th>
                    <th className="px-5 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
                  {compatRules.map((rule) => {
                    const style = COMPAT_STYLES[rule.status];
                    return (
                      <tr key={rule.id}>
                        <td className="px-5 py-3 font-semibold whitespace-nowrap">
                          {rule.title}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`font-medium ${style.text}`}>{style.label}</span>
                        </td>
                        <td className="px-4 py-3 max-w-md text-[#44524B] dark:text-[#C0CCC5]">
                          <div>{rule.interpretation}</div>
                          {rule.genderNote && (
                            <div className="mt-1 text-[11px] text-[#7A6B4A] dark:text-[#E5C976]">
                              {rule.genderNote}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRule(rule);
                              setRuleForm({
                                status: rule.status,
                                interpretation: rule.interpretation,
                                genderNote: rule.genderNote || '',
                                reason: '',
                              });
                            }}
                            className="rounded-md border border-[#D4C9B2] dark:border-[#244033] px-2.5 py-1.5 text-xs cursor-pointer"
                          >
                            Modifier
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. Privacy Requests Tab */}
      {tab === 'privacy' && (
        <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
          {privacyRequests.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#66736C] dark:text-[#98A9A0]">
              Aucune demande d’accès, de rectification ou de suppression en attente.
            </div>
          ) : (
            <div className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
              {privacyRequests.map((req) => (
                <div key={req.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono-num text-[#66736C] dark:text-[#98A9A0]">
                      {req.id} · Dossier {req.dossierId} · {req.type} ·{' '}
                      {formatDateTimeFr(req.createdAt)}
                    </div>
                    <div className="text-sm">{req.message}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-medium">
                      {req.status === 'TRAITEE' ? 'Traitée' : 'En attente'}
                    </span>
                    {req.status !== 'TRAITEE' && (
                      <button
                        type="button"
                        onClick={() =>
                          void (async () => {
                            await api.updatePrivacyRequest(token, req.id, {
                              status: 'TRAITEE',
                              adminNote: 'Traitée par Seydina Fall.',
                            });
                            await loadAdminData(token);
                          })()
                        }
                        className="rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-3 py-1.5 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                      >
                        Marquer traitée
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Tests Tab */}
      {tab === 'tests' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold">Suite de vérification (Abjad & Compatibilité)</div>
              <div className="text-xs text-[#66736C] dark:text-[#98A9A0] tabular-nums">
                {testsMeta
                  ? `${testsMeta.passedCount} / ${testsMeta.totalCount} réussis · ${testsMeta.activeVersion} · ${testsMeta.compatibilityVersion}`
                  : 'Chargement...'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadAdminData(token)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Relancer</span>
            </button>
          </div>
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left">
                  <th className="px-5 py-3">Statut</th>
                  <th className="px-4 py-3">Catégorie</th>
                  <th className="px-4 py-3">Contrôle</th>
                  <th className="px-4 py-3">Attendu</th>
                  <th className="px-5 py-3">Obtenu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
                {(testsMeta?.results || []).map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-2.5 whitespace-nowrap">
                      {r.passed ? (
                        <span className="inline-flex items-center gap-1 text-[#166534] dark:text-[#4ADE80] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          OK
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#B91C1C] dark:text-[#F87171] font-medium">
                          <XCircle className="w-3.5 h-3.5" />
                          Échec
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[#5E6C64] dark:text-[#98A9A0]">{r.category}</td>
                    <td className="px-4 py-2.5 font-medium">{r.title}</td>
                    <td className="px-4 py-2.5 font-mono-num">{r.expected}</td>
                    <td className="px-5 py-2.5 font-mono-num font-semibold">{r.actual}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. Audit Tab */}
      {tab === 'audit' && (
        <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left">
                <th className="px-5 py-3">Date</th>
                <th className="px-4 py-3">Acteur</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Détail</th>
                <th className="px-5 py-3">Résultat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-2.5 font-mono-num whitespace-nowrap">
                    {formatDateTimeFr(log.timestamp)}
                  </td>
                  <td className="px-4 py-2.5 font-medium">{log.actorName}</td>
                  <td className="px-4 py-2.5 font-mono-num">{log.action}</td>
                  <td className="px-4 py-2.5 max-w-md text-[#55635B] dark:text-[#B4C1BA]">
                    {log.newValue} — {log.reason}
                  </td>
                  <td className="px-5 py-2.5 font-medium">
                    <span
                      className={
                        log.result === 'SUCCES'
                          ? 'text-[#166534] dark:text-[#4ADE80]'
                          : 'text-[#B91C1C] dark:text-[#F87171]'
                      }
                    >
                      {log.result}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 7. Settings & Backups Tab */}
      {tab === 'settings' && (
        <div className="space-y-6">
          {/* Editable Official Info, Intervention Zones & Wave Pricing */}
          <form
            onSubmit={(e) => void handleSaveSettings(e)}
            className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D1] dark:border-[#1B3127] pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Paramètres officiels &amp; tarification Wave
                </h2>
                <p className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">
                  Modifiez à tout moment vos coordonnées, vos zones d’intervention, la durée
                  gratuite et les frais de renouvellement.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingSettings ? 'Enregistrement...' : 'Enregistrer tout'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium">Nom affiché</label>
                <input
                  type="text"
                  required
                  value={settingsForm.name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">E-mail administrateur</label>
                <input
                  type="email"
                  required
                  value={settingsForm.email}
                  onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Numéro officiel Wave (500 FCFA)</label>
                <input
                  type="tel"
                  required
                  value={settingsForm.officialPhone}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, officialPhone: e.target.value })
                  }
                  placeholder="+221 76 464 64 97"
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Numéro WhatsApp Super Admin</label>
                <input
                  type="tel"
                  required
                  value={settingsForm.whatsappPhone}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, whatsappPhone: e.target.value })
                  }
                  placeholder="+221 77 028 23 52"
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Adresse principale</label>
                <input
                  type="text"
                  required
                  value={settingsForm.address}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  placeholder="Casamance"
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Frais de renouvellement Wave (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  required
                  value={settingsForm.renewalFeeFcfa}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      renewalFeeFcfa: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Essai gratuit (h)</label>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    required
                    value={settingsForm.trialDurationHours}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        trialDurationHours: Number(e.target.value) || 24,
                      })
                    }
                    className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Durée renouvl. (h)</label>
                  <input
                    type="number"
                    min={1}
                    max={8760}
                    required
                    value={settingsForm.renewalDurationHours}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        renewalDurationHours: Number(e.target.value) || 24,
                      })
                    }
                    className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm font-mono-num"
                  />
                </div>
              </div>
            </div>

            {/* Editable Service Zones */}
            <div className="space-y-3 pt-2 border-t border-[#EAE2D1] dark:border-[#1B3127]">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <MapPin className="w-4 h-4 text-[#C9A23F]" />
                <span>Zones d’intervention directes (affichées aux souscripteurs)</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {settingsForm.serviceZones.map((zone) => (
                  <span
                    key={zone}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-2.5 py-1 text-xs"
                  >
                    <span>{zone}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveZone(zone)}
                      className="text-[#7C8981] hover:text-[#B91C1C] cursor-pointer"
                      aria-label={`Retirer ${zone}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={newZoneInput}
                  onChange={(e) => setNewZoneInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddZone();
                    }
                  }}
                  placeholder="Ajouter une ville ou région..."
                  className="flex-1 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddZone}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#073521] dark:border-[#C9A23F] px-3 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter</span>
                </button>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#55635B] dark:text-[#A9B9B0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.waveEnabled}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, waveEnabled: e.target.checked })
                  }
                />
                <span>Afficher le renouvellement par Wave ({formatFcfa(settingsForm.renewalFeeFcfa)})</span>
              </label>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
              <form onSubmit={handleChangePassword} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold">
                    Sécurité &amp; mot de passe (ADMIN_PASSCODE)
                  </div>
                  <span className="text-[11px] font-medium text-[#526058] dark:text-[#A3B4AB]">
                    {authStatus?.hasLocalHash
                      ? 'Empreinte locale active'
                      : authStatus?.envVarDetected
                        ? 'Variable serveur active'
                        : 'Non configuré'}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#66736C] dark:text-[#98A9A0]">
                  Définissez ou changez ici le mot de passe super administrateur de Seydina Fall. Il
                  est enregistré uniquement sous forme d’empreinte sécurisée (scrypt), jamais en
                  clair dans le code ni dans Git.
                </p>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Mot de passe actuel"
                  value={pwForm.current}
                  onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Nouveau mot de passe (min. 10 car., lettres + chiffres)"
                  value={pwForm.next}
                  onChange={(e) => setPwForm({ ...pwForm, next: e.target.value })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                >
                  Mettre à jour ADMIN_PASSCODE
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
              <div className="flex items-start gap-2.5">
                <Database className="w-5 h-5 text-[#C9A23F] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-lg font-semibold">Sauvegardes JSON</h2>
                  <p className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">
                    L’export inclut dossiers, paramètres officiels, règles de compatibilité, Abjad et
                    bibliothèque (les mots de passe administrateur sont exclus de l’export).
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void handleExportBackup()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2.5 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Télécharger sauvegarde</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2.5 text-xs font-medium cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Restaurer un JSON</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dossier Management Modal */}
      {activeDossier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#C9A23F]/40 bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#EAE2D1] dark:border-[#1B3127] pb-4">
              <div>
                <div className="font-mono-num text-xs text-[#66736C] dark:text-[#98A9A0]">
                  {activeDossier.id} · {activeDossier.type === 'COUPLE' ? 'Couple' : 'Personnelle'}
                </div>
                <h2 className="font-display text-xl font-semibold">
                  {activeDossier.person1.firstName} {activeDossier.person1.lastName}
                  {activeDossier.person2
                    ? ` & ${activeDossier.person2.firstName} ${activeDossier.person2.lastName}`
                    : ''}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveDossier(null)}
                className="p-1.5 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Wave Access & Renewal Management */}
            <div className="rounded-lg border border-[#B45309]/30 bg-[#FFFBEB] dark:bg-[#2B1F0A] p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 font-semibold text-[#78350F] dark:text-[#FDE68A]">
                  <Clock className="w-4 h-4" />
                  <span>Accès &amp; paiement Wave</span>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                    PAYMENT_STATUS_STYLES[activeDossier.paymentStatus]
                  }`}
                >
                  {PAYMENT_STATUS_LABELS[activeDossier.paymentStatus]}
                </span>
              </div>
              <div className="text-[#78350F] dark:text-[#FCD34D]">
                Expire le : <strong>{formatDateTimeFr(activeDossier.accessExpiresAt)}</strong>
                {activeDossier.renewedAt
                  ? ` · Dernier Re-use validé le ${formatDateTimeFr(activeDossier.renewedAt)}`
                  : ''}
                {activeDossier.renewedCount > 0
                  ? ` (${activeDossier.renewedCount}×)`
                  : ''}
              </div>
              {activeDossier.renewalRequest && (
                <div className="rounded border border-[#B45309]/25 bg-white/60 dark:bg-black/20 px-3 py-2 text-[#78350F] dark:text-[#FDE68A]">
                  Demande Re-use client : <strong>Réf. {activeDossier.renewalRequest.reference}</strong> ·
                  Tél. {activeDossier.renewalRequest.senderPhone} ·{' '}
                  {formatFcfa(activeDossier.renewalRequest.amountFcfa)} (le{' '}
                  {formatDateTimeFr(activeDossier.renewalRequest.requestedAt)})
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    label: `Valider Re-use (${formatDurationFr(settingsForm.renewalDurationHours)})`,
                    hours: settingsForm.renewalDurationHours,
                  },
                  { label: 'Valider Re-use (24h)', hours: 24 },
                  { label: 'Valider Re-use (30 jours)', hours: 720 },
                ].map((opt) => (
                  <button
                    key={`${opt.label}-${opt.hours}`}
                    type="button"
                    onClick={() =>
                      void (async () => {
                        try {
                          const res = await api.approveDossierRenewal(token, activeDossier.id, {
                            hours: opt.hours,
                            fromValidationTime: true,
                          });
                          await refreshDossierList(res.dossier);
                          setFeedback({
                            type: 'ok',
                            text: `Re-use validé à l’heure exacte de validation : valable ${formatDurationFr(res.extendedHours)} (expire le ${formatDateTimeFr(res.accessExpiresAt)}).`,
                          });
                        } catch (err) {
                          setFeedback({ type: 'err', text: (err as Error).message });
                        }
                      })()
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-3 py-1.5 text-[11px] font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
              <div className="text-[11px] text-[#92400E] dark:text-[#FCD34D]">
                La durée choisie (7 jours par défaut) démarre exactement à l’instant où vous
                cliquez sur <strong>Valider Re-use</strong>.
              </div>
            </div>

            {/* Step 1: Transcription verification */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] p-4 space-y-2">
                <div className="text-xs font-semibold">
                  Personne 1 : {activeDossier.person1.firstName} {activeDossier.person1.lastName}
                </div>
                <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                  Sexe : {SEX_LABELS[activeDossier.person1.sex]} · WhatsApp :{' '}
                  {activeDossier.person1.whatsapp || '—'}
                </div>
                {activeDossier.person1.pronunciationNote && (
                  <div className="text-[11px] italic text-[#55635B] dark:text-[#A9B9B0]">
                    Note prononciation : {activeDossier.person1.pronunciationNote}
                  </div>
                )}
                <input
                  dir="rtl"
                  type="text"
                  value={p1ArabicEdit}
                  onChange={(e) => setP1ArabicEdit(e.target.value)}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-1.5 font-arabic text-2xl font-bold text-[#073521] dark:text-[#F5E4A8]"
                />
                <div className="text-[10px] text-[#66736C]">
                  Statut : {activeDossier.person1.transcriptionStatus}
                </div>
              </div>

              {activeDossier.person2 && (
                <div className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] p-4 space-y-2">
                  <div className="text-xs font-semibold">
                    Personne 2 : {activeDossier.person2.firstName} {activeDossier.person2.lastName}
                  </div>
                  <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                    Sexe : {SEX_LABELS[activeDossier.person2.sex]} · WhatsApp :{' '}
                    {activeDossier.person2.whatsapp || '—'}
                  </div>
                  <input
                    dir="rtl"
                    type="text"
                    value={p2ArabicEdit}
                    onChange={(e) => setP2ArabicEdit(e.target.value)}
                    className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-1.5 font-arabic text-2xl font-bold text-[#073521] dark:text-[#F5E4A8]"
                  />
                  <div className="text-[10px] text-[#66736C]">
                    Statut : {activeDossier.person2.transcriptionStatus}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  void (async () => {
                    try {
                      const res = await api.updateDossierTranscription(token, activeDossier.id, {
                        person1Arabic: p1ArabicEdit,
                        person2Arabic: activeDossier.person2 ? p2ArabicEdit : undefined,
                        validate: true,
                      });
                      await refreshDossierList(res.dossier);
                      setFeedback({ type: 'ok', text: 'Transcription arabe validée.' });
                    } catch (err) {
                      setFeedback({ type: 'err', text: (err as Error).message });
                    }
                  })()
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#073521] dark:border-[#C9A23F] px-3.5 py-2 text-xs font-medium cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Valider transcription(s)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void (async () => {
                    try {
                      const res = await api.calculateDossierPM(token, activeDossier.id);
                      await refreshDossierList(res.dossier);
                      setFeedback({ type: 'ok', text: 'Poids mystique et compatibilité calculés côté serveur.' });
                    } catch (err) {
                      setFeedback({ type: 'err', text: (err as Error).message });
                    }
                  })()
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Calculer PM {activeDossier.type === 'COUPLE' ? '& Compatibilité' : ''}</span>
              </button>
            </div>

            {/* Calculation results preview */}
            {activeDossier.person1.calculation && (
              <div className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] bg-[#FAF7F0] dark:bg-[#0B1813] p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="font-semibold">
                      {activeDossier.person1.firstName} : PM {activeDossier.person1.calculation.total} (reste{' '}
                      {activeDossier.person1.calculation.remainder})
                    </div>
                    <div className={`inline-flex items-center gap-1 mt-0.5 font-medium ${ELEMENT_STYLES[activeDossier.person1.calculation.element.code].text}`}>
                      <ElementIcon code={activeDossier.person1.calculation.element.code} className="w-3.5 h-3.5" />
                      <span>
                        {activeDossier.person1.calculation.element.name} ·{' '}
                        {activeDossier.person1.calculation.element.day}
                      </span>
                    </div>
                  </div>
                  {activeDossier.person2?.calculation && (
                    <div>
                      <div className="font-semibold">
                        {activeDossier.person2.firstName} : PM {activeDossier.person2.calculation.total} (reste{' '}
                        {activeDossier.person2.calculation.remainder})
                      </div>
                      <div className={`inline-flex items-center gap-1 mt-0.5 font-medium ${ELEMENT_STYLES[activeDossier.person2.calculation.element.code].text}`}>
                        <ElementIcon code={activeDossier.person2.calculation.element.code} className="w-3.5 h-3.5" />
                        <span>
                          {activeDossier.person2.calculation.element.name} ·{' '}
                          {activeDossier.person2.calculation.element.day}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {activeDossier.compatibility && (
                  <div
                    className={`rounded-lg border p-3 text-xs space-y-1 ${
                      COMPAT_STYLES[activeDossier.compatibility.status].softBg
                    } ${COMPAT_STYLES[activeDossier.compatibility.status].border}`}
                  >
                    <div className={`inline-flex items-center gap-1.5 font-semibold ${COMPAT_STYLES[activeDossier.compatibility.status].text}`}>
                      {activeDossier.compatibility.status === 'COMPATIBLE' && <CheckCircle2 className="w-4 h-4" />}
                      {activeDossier.compatibility.status === 'COMPATIBLE_VIGILANCE' && <AlertTriangle className="w-4 h-4" />}
                      {activeDossier.compatibility.status === 'NON_COMPATIBLE' && <XCircle className="w-4 h-4" />}
                      {activeDossier.compatibility.status === 'NON_CONFIGURE' && <HelpCircle className="w-4 h-4" />}
                      <span>{activeDossier.compatibility.label}</span>
                    </div>
                    <div>{activeDossier.compatibility.interpretation}</div>
                    {activeDossier.compatibility.genderPrecision && (
                      <div className="font-medium">{activeDossier.compatibility.genderPrecision}</div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Admin status & observations */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#EAE2D1] dark:border-[#1B3127] pt-4">
              <div className="space-y-1">
                <label className="text-xs font-medium">Statut du dossier</label>
                <select
                  value={statusEdit}
                  onChange={(e) => setStatusEdit(e.target.value as DossierStatus)}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
                >
                  {DOSSIER_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {DOSSIER_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Observation administrative</label>
                <textarea
                  rows={2}
                  value={adminNotesEdit}
                  onChange={(e) => setAdminNotesEdit(e.target.value)}
                  placeholder="Observation visible par le souscripteur après validation..."
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void (async () => {
                      try {
                        const res = await api.updateDossierStatus(token, activeDossier.id, {
                          status: statusEdit,
                          adminNotes: adminNotesEdit,
                        });
                        await refreshDossierList(res.dossier);
                        setFeedback({ type: 'ok', text: `Dossier mis à jour (${DOSSIER_STATUS_LABELS[res.dossier.status]}).` });
                      } catch (err) {
                        setFeedback({ type: 'err', text: (err as Error).message });
                      }
                    })()
                  }
                  className="rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                >
                  Enregistrer statut & note
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void (async () => {
                      try {
                        const draft = await api.getWhatsAppDraft(token, activeDossier.id, 'person1');
                        setDraftModal(draft);
                      } catch (err) {
                        setFeedback({ type: 'err', text: (err as Error).message });
                      }
                    })()
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#166534]/40 px-3.5 py-2 text-xs font-medium text-[#166534] dark:text-[#4ADE80] cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Préparer WhatsApp / E-mail</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  void (async () => {
                    try {
                      await api.deleteDossier(token, activeDossier.id, 'Suppression administrative / RGPD.');
                      setActiveDossier(null);
                      await refreshDossierList();
                      setFeedback({ type: 'ok', text: 'Dossier supprimé définitivement.' });
                    } catch (err) {
                      setFeedback({ type: 'err', text: (err as Error).message });
                    }
                  })()
                }
                className="inline-flex items-center gap-1 text-xs text-[#B91C1C] dark:text-[#F87171] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Supprimer dossier</span>
              </button>
            </div>

            {draftModal && (
              <div className="rounded-lg border border-[#C9A23F]/45 bg-[#FBF6E8] dark:bg-[#16271C] p-4 space-y-3 text-xs">
                <div className="font-semibold text-[#073521] dark:text-[#F3DF9E]">
                  Message personnalisé prêt à partager ({draftModal.phone || 'numéro non fourni'})
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs text-[#2C3A33] dark:text-[#D5DFD9] bg-[#FFFDF8] dark:bg-[#0D1A14] p-3 rounded border border-[#E5DCC7] dark:border-[#1E352A]">
                  {draftModal.message}
                </pre>
                <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">{draftModal.note}</div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={draftModal.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#166534] px-3 py-1.5 text-white font-medium"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Ouvrir WhatsApp</span>
                  </a>
                  <a
                    href={draftModal.mailtoUrl}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#073521]/40 px-3 py-1.5 font-medium"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Ouvrir E-mail</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      void (async () => {
                        const res = await api.updateDossierStatus(token, activeDossier.id, {
                          status: 'RESULTAT_TRANSMIS',
                          transmissionChannel: 'WHATSAPP',
                        });
                        await refreshDossierList(res.dossier);
                        setDraftModal(null);
                      })()
                    }
                    className="rounded-lg border border-[#C9A23F] px-3 py-1.5 font-medium cursor-pointer"
                  >
                    Marquer comme transmis
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compatibility Rule Edit Modal */}
      {editingRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSaveRule}
            className="w-full max-w-md rounded-xl border border-[#C9A23F]/40 bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-semibold">{editingRule.title}</h3>
              <button type="button" onClick={() => setEditingRule(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Statut</label>
              <select
                value={ruleForm.status}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, status: e.target.value as CompatibilityStatus })
                }
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
              >
                <option value="COMPATIBLE">Compatible</option>
                <option value="COMPATIBLE_VIGILANCE">Compatible avec forte vigilance</option>
                <option value="NON_COMPATIBLE">Non compatible</option>
                <option value="NON_CONFIGURE">Non configuré</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Interprétation</label>
              <textarea
                rows={3}
                required
                value={ruleForm.interpretation}
                onChange={(e) => setRuleForm({ ...ruleForm, interpretation: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Précision selon le sexe (optionnelle)</label>
              <input
                type="text"
                value={ruleForm.genderNote}
                onChange={(e) => setRuleForm({ ...ruleForm, genderNote: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Motif (journal d’audit)</label>
              <input
                type="text"
                required
                value={ruleForm.reason}
                onChange={(e) => setRuleForm({ ...ruleForm, reason: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2 text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
