import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Play,
  Shield,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  AuditLogEntry,
  QualityTestCase,
  RoleDefinition,
  StoreSnapshot,
  UserAccount,
} from '../../shared/types.ts';
import { api, type ActiveSession } from '../services/api.ts';
import { downloadJson, formatDateTimeFr } from '../utils/format.ts';

interface Props {
  session: ActiveSession;
  onChangeSession: (next: ActiveSession) => void;
  roles: RoleDefinition[];
  users: UserAccount[];
  currentRole: RoleDefinition;
  onRefreshAll: () => Promise<void>;
}

type AdminTab = 'tests' | 'roles' | 'audit' | 'backups';

export const AdminPage: React.FC<Props> = ({
  session,
  onChangeSession,
  roles,
  users,
  currentRole,
  onRefreshAll,
}) => {
  const [tab, setTab] = useState<AdminTab>('tests');
  const [testsMeta, setTestsMeta] = useState<{
    activeVersion: string;
    executedAt: string;
    passedCount: number;
    totalCount: number;
    results: QualityTestCase[];
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadTests = async () => {
    setFeedback(null);
    try {
      const res = await api.runTests(session);
      setTestsMeta(res);
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const loadAudit = async () => {
    setAuditError(null);
    try {
      const res = await api.getAudit(session);
      setAuditLogs(res.auditLogs);
    } catch (err) {
      setAuditLogs([]);
      setAuditError((err as Error).message);
    }
  };

  useEffect(() => {
    if (tab === 'tests') void loadTests();
    if (tab === 'audit') void loadAudit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, session.role]);

  const handleExportBackup = async () => {
    setFeedback(null);
    try {
      const snapshot = await api.exportBackup(session);
      downloadJson(
        `sunu-poids-mystique-backup-${new Date().toISOString().slice(0, 10)}.json`,
        snapshot
      );
      setFeedback({ type: 'ok', text: 'Sauvegarde JSON téléchargée et journalisée.' });
      if (currentRole.canViewAudit) void loadAudit();
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StoreSnapshot;
      const res = await api.restoreBackup(session, parsed);
      await onRefreshAll();
      setFeedback({
        type: 'ok',
        text: `Sauvegarde restaurée (${res.analysesCount} analyses).`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            Administration, tests et audit
          </h1>
          <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
            Contrôle qualité du moteur Abjad, gouvernance des rôles, traçabilité et sauvegardes.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEADF] dark:bg-[#13261E] border border-[#DDD3BE] dark:border-[#1E352A]">
        {[
          { id: 'tests', label: 'Tests qualité' },
          { id: 'roles', label: 'Rôles & comptes' },
          { id: 'audit', label: 'Journal d’audit' },
          { id: 'backups', label: 'Sauvegardes & cloud' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as AdminTab)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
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

      {/* Tests Tab */}
      {tab === 'tests' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                Suite de vérification arithmétique et sécurité
              </div>
              <div className="text-xs text-[#66736C] dark:text-[#98A9A0] tabular-nums">
                {testsMeta
                  ? `${testsMeta.passedCount} / ${testsMeta.totalCount} contrôles réussis sur ${testsMeta.activeVersion}`
                  : 'Chargement des résultats...'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadTests()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer self-start"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Relancer les tests</span>
            </button>
          </div>

          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-xs text-[#5E6C64] dark:text-[#94A59C]">
                    <th className="px-5 py-3 font-medium">Statut</th>
                    <th className="px-4 py-3 font-medium">Catégorie</th>
                    <th className="px-4 py-3 font-medium">Contrôle</th>
                    <th className="px-4 py-3 font-medium">Attendu</th>
                    <th className="px-5 py-3 font-medium">Obtenu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
                  {(testsMeta?.results || []).map((r) => (
                    <tr key={r.id}>
                      <td className="px-5 py-3 whitespace-nowrap">
                        {r.passed ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#166534] dark:text-[#4ADE80]">
                            <CheckCircle2 className="w-4 h-4" />
                            OK
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">
                            <XCircle className="w-4 h-4" />
                            Échec
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5E6C64] dark:text-[#98A9A0]">
                        {r.category}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#14201A] dark:text-[#F0EDE4]">
                          {r.title}
                        </div>
                        {r.note && (
                          <div className="text-[11px] text-[#66736C] dark:text-[#8FA097]">
                            {r.note}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono-num text-xs text-[#55635B] dark:text-[#B8C5BE]">
                        {r.expected}
                      </td>
                      <td className="px-5 py-3 font-mono-num text-xs font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                        {r.actual}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Roles & Accounts Tab */}
      {tab === 'roles' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-[#C9A23F] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Profil actif (simulation des autorisations RBAC)
                </h2>
                <p className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">
                  Sélectionnez un compte de démonstration pour vérifier que le serveur bloque
                  réellement les modifications non autorisées (Abjad, éléments, audit, sauvegardes).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {users.map((u) => {
                const roleDef = roles.find((r) => r.code === u.role);
                const active = session.role === u.role && session.userName === u.name;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      onChangeSession({ userName: u.name, role: u.role });
                      setFeedback({
                        type: 'ok',
                        text: `Session active basculée vers ${u.name} (${roleDef?.label || u.role}).`,
                      });
                    }}
                    className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#073521] bg-[#073521]/8 dark:border-[#C9A23F] dark:bg-[#C9A23F]/15'
                        : 'border-[#E0D6C1] dark:border-[#21382D] hover:border-[#C9A23F]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                      {u.name}
                    </div>
                    <div className="text-xs font-medium text-[#073521] dark:text-[#E5C976]">
                      {roleDef?.label || u.role}
                    </div>
                    <div className="mt-1 text-[11px] text-[#6B7971] dark:text-[#8FA097]">
                      {u.email}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-[#5E6C64] dark:text-[#94A59C]">
                    <th className="px-5 py-3 font-medium">Rôle</th>
                    <th className="px-3 py-3 font-medium text-center">Calculer</th>
                    <th className="px-3 py-3 font-medium text-center">Abjad</th>
                    <th className="px-3 py-3 font-medium text-center">4 éléments</th>
                    <th className="px-3 py-3 font-medium text-center">Bibliothèque</th>
                    <th className="px-3 py-3 font-medium text-center">Audit</th>
                    <th className="px-5 py-3 font-medium text-center">Sauvegardes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
                  {roles.map((r) => (
                    <tr key={r.code}>
                      <td className="px-5 py-3">
                        <div className="font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                          {r.label}
                        </div>
                        <div className="text-[11px] text-[#6B7971] dark:text-[#8FA097]">
                          {r.description}
                        </div>
                      </td>
                      {[
                        r.canCreateAnalysis,
                        r.canEditAbjad,
                        r.canEditElements,
                        r.canManageLibrary,
                        r.canViewAudit,
                        r.canManageBackups,
                      ].map((allowed, idx) => (
                        <td key={idx} className="px-3 py-3 text-center">
                          {allowed ? (
                            <span className="text-[#166534] dark:text-[#4ADE80] font-semibold">
                              Oui
                            </span>
                          ) : (
                            <span className="text-[#94A39B] dark:text-[#52695D]">—</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Audit Tab */}
      {tab === 'audit' && (
        <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
          {auditError ? (
            <div className="p-8 text-center text-sm text-[#B91C1C] dark:text-[#FCA5A5]">
              {auditError}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-[#5E6C64] dark:text-[#94A59C]">
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Acteur</th>
                    <th className="px-4 py-3 font-medium">Action / Module</th>
                    <th className="px-4 py-3 font-medium">Avant → Après</th>
                    <th className="px-5 py-3 font-medium">Résultat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-5 py-3 font-mono-num whitespace-nowrap text-[#66736C] dark:text-[#98A9A0]">
                        {formatDateTimeFr(log.timestamp)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#14201A] dark:text-[#F0EDE4]">
                          {log.actorName}
                        </div>
                        <div className="text-[10px] text-[#6B7971] dark:text-[#8FA097]">
                          {log.actorRole}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono-num font-medium">{log.action}</div>
                        <div className="text-[11px] text-[#6B7971] dark:text-[#8FA097]">
                          {log.module} · {log.reason}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-xs text-[#4D5C54] dark:text-[#B8C5BE]">
                        <div>{log.oldValue}</div>
                        <div className="text-[#073521] dark:text-[#E5C976] font-medium">
                          → {log.newValue}
                        </div>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap font-medium">
                        <span
                          className={
                            log.result === 'SUCCES'
                              ? 'text-[#166534] dark:text-[#4ADE80]'
                              : 'text-[#B91C1C] dark:text-[#F87171]'
                          }
                        >
                          {log.result === 'SUCCES' ? 'Succès' : log.result}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Backups & Cloud Architecture Tab */}
      {tab === 'backups' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-[#C9A23F] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Sauvegarde et restauration JSON
                </h2>
                <p className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">
                  Exportez l’intégralité des référentiels, analyses, correspondances et documents
                  pédagogiques avant toute migration structurelle.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleExportBackup()}
                disabled={!currentRole.canManageBackups}
                className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2.5 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] disabled:opacity-45 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger sauvegarde</span>
              </button>

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={!currentRole.canManageBackups}
                className="inline-flex items-center gap-2 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2.5 text-xs font-medium text-[#14201A] dark:text-[#F0EDE4] disabled:opacity-45 cursor-pointer"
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

            {!currentRole.canManageBackups && (
              <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">
                Action réservée aux profils Administrateur et Super administrateur.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">
              Architecture cloud cible (indépendante)
            </h2>
            <p className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">
              Le moteur Abjad (<span className="font-mono-num">shared/abjadEngine.ts</span>) et le
              contrat REST (<span className="font-mono-num">/api/v1/*</span>) sont découplés pour
              migrer facilement vers votre dépôt privé <strong className="text-[#14201A] dark:text-[#F0EDE4]">sunu-poids-mystique</strong>.
            </p>
            <div className="divide-y divide-[#EAE2D1] dark:divide-[#1B3127] text-xs">
              {[
                ['Dépôt & Branches', 'GitHub privé (main, develop, feature/*, release/*)'],
                ['Développement', 'GitHub Codespaces ou VS Code local'],
                ['Frontend / PWA', 'React + TypeScript + Vite → Cloudflare Pages'],
                ['Backend API', 'Django + DRF → Render (compatible /api/v1/*)'],
                ['Base relationnelle', 'PostgreSQL managé → Neon'],
                ['Documents & Médias', 'Stockage privé → Cloudflare R2'],
              ].map(([k, v]) => (
                <div key={k} className="py-2 flex items-center justify-between gap-4">
                  <span className="text-[#66736C] dark:text-[#98A9A0]">{k}</span>
                  <span className="font-medium text-right text-[#14201A] dark:text-[#F0EDE4]">
                    {v}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
