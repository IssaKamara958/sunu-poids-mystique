import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  HelpCircle,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Play,
  Search,
  Shield,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AdminDashboardStats,
  AuditLogEntry,
  CompatibilityRule,
  CompatibilityStatus,
  DossierStatus,
  PrivacyRequest,
  PublicDossier,
  QualityTestCase,
  StoreSnapshot,
} from '../../shared/types.ts';
import { api, type ActiveSession } from '../services/api.ts';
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
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Admin workspace state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [dossiers, setDossiers] = useState<PublicDossier[]>([]);
  const [dossierQuery, setDossierQuery] = useState('');
  const [dossierTypeFilter, setDossierTypeFilter] = useState<'ALL' | 'PERSONNELLE' | 'COUPLE'>('ALL');
  const [dossierStatusFilter, setDossierStatusFilter] = useState<'ALL' | DossierStatus>('ALL');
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
        const s = await api.getAdminDashboard(currentToken);
        setStats(s);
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
      }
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
            <input
              type="password"
              required
              autoComplete={needsSetup ? 'new-password' : 'current-password'}
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2.5 text-sm"
            />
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

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex items-center gap-2 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2 text-xs font-medium hover:bg-[#EFEADF] dark:hover:bg-[#172B22] cursor-pointer self-start"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Déconnexion sécurisée</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEADF] dark:bg-[#13261E] border border-[#DDD3BE] dark:border-[#1E352A]">
        {[
          { id: 'overview', label: 'Tableau de bord' },
          { id: 'dossiers', label: 'Inscrits & dossiers' },
          { id: 'compatibility', label: 'Compatibilité' },
          { id: 'privacy', label: 'Confidentialité' },
          { id: 'tests', label: 'Tests qualité' },
          { id: 'audit', label: 'Audit' },
          { id: 'settings', label: 'Sécurité & sauvegardes' },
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
              ['En attente', stats?.pendingCount ?? 0, `${stats?.correctionNeededCount ?? 0} à transcrire/valider`],
              ['Validés / Terminés', stats?.completedCount ?? 0, `${stats?.transmittedCount ?? 0} transmis`],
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

          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE2D1] dark:border-[#1B3127] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">Dernières inscriptions</h2>
              <button
                type="button"
                onClick={() => setTab('dossiers')}
                className="text-xs font-medium text-[#073521] dark:text-[#E5C976] hover:underline cursor-pointer"
              >
                Gérer tous les dossiers
              </button>
            </div>
            {(stats?.recentDossiers || []).length === 0 ? (
              <div className="p-8 text-center text-sm text-[#66736C] dark:text-[#98A9A0]">
                Aucune souscription enregistrée pour le moment. Les vraies demandes apparaîtront ici.
              </div>
            ) : (
              <div className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
                {stats?.recentDossiers.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setTab('dossiers');
                      openDossier(d);
                    }}
                    className="w-full px-6 py-3 flex items-center justify-between gap-4 hover:bg-[#F7F2E7] dark:hover:bg-[#13261E] text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-medium">
                        {d.person1.firstName} {d.person1.lastName}
                        {d.person2 ? ` & ${d.person2.firstName} ${d.person2.lastName}` : ''}
                      </div>
                      <div className="text-[11px] font-mono-num text-[#66736C] dark:text-[#98A9A0]">
                        {d.id} · {d.type === 'COUPLE' ? 'Couple' : 'Personnelle'} ·{' '}
                        {formatDateTimeFr(d.createdAt)}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#073521] dark:text-[#E5C976]">
                      {DOSSIER_STATUS_LABELS[d.status]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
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
            </div>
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
                      <td className="px-4 py-3 text-xs font-medium text-[#073521] dark:text-[#E5C976]">
                        {DOSSIER_STATUS_LABELS[d.status]}
                        {d.suspended ? ' (Suspendu)' : ''}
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Profil administrateur principal</h2>
            <div className="divide-y divide-[#EAE2D1] dark:divide-[#1B3127] text-xs">
              <div className="py-2 flex justify-between gap-4">
                <span className="text-[#66736C] dark:text-[#98A9A0]">Nom</span>
                <span className="font-medium">{authStatus?.adminName || 'Seydina Fall'}</span>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <span className="text-[#66736C] dark:text-[#98A9A0]">E-mail</span>
                <span className="font-medium">{authStatus?.adminEmail || 'fallfatima001@gmail.com'}</span>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <span className="text-[#66736C] dark:text-[#98A9A0]">WhatsApp</span>
                <span className="font-mono-num">{authStatus?.whatsapp || '+221 77 028 23 52'}</span>
              </div>
              <div className="py-2 flex justify-between gap-4">
                <span className="text-[#66736C] dark:text-[#98A9A0]">Adresse</span>
                <span className="font-medium">{authStatus?.address || 'Casamance, Bindjona'}</span>
              </div>
            </div>

            <form
              onSubmit={handleChangePassword}
              className="pt-4 border-t border-[#EAE2D1] dark:border-[#1B3127] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold">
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
                  L’export inclut dossiers, règles de compatibilité, Abjad et bibliothèque (les
                  mots de passe administrateur sont exclus de l’export).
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
