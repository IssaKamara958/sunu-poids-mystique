import React, { useCallback, useEffect, useState } from 'react';
import { ROLE_DEFINITIONS } from '../shared/seedData.ts';
import type {
  AbjadVersion,
  AnalysisRecord,
  DashboardMetrics,
  ElementCorrespondence,
  KnowledgeArticle,
  RoleDefinition,
  UserAccount,
} from '../shared/types.ts';
import { api, type ActiveSession } from './services/api.ts';
import { SidebarLayout, type NavRoute } from './components/SidebarLayout.tsx';
import { OfflineIndicator } from './components/PWAInstallButton.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { NewAnalysisPage } from './pages/NewAnalysisPage.tsx';
import { HistoryPage } from './pages/HistoryPage.tsx';
import { AbjadPage } from './pages/AbjadPage.tsx';
import { ElementsPage } from './pages/ElementsPage.tsx';
import { LibraryPage } from './pages/LibraryPage.tsx';
import { DocumentsPage } from './pages/DocumentsPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

export default function App() {
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  // Dual Theme: Neural Dark / Heritage Light
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('spm-theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore storage errors
    }
    return false; // Heritage Light by default (ivory, emerald, gold)
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('spm-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('spm-theme', 'light');
    }
  }, [isDark]);

  // Active RBAC session (default Super administrateur for full initial exploration)
  const [session, setSession] = useState<ActiveSession>({
    userName: 'Issa Kamara',
    role: 'SUPER_ADMIN',
  });

  const [roles, setRoles] = useState<RoleDefinition[]>(Object.values(ROLE_DEFINITIONS));
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [activeVersion, setActiveVersion] = useState<AbjadVersion | null>(null);
  const [versions, setVersions] = useState<AbjadVersion[]>([]);
  const [elements, setElements] = useState<ElementCorrespondence[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [articles, setArticles] = useState<KnowledgeArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Cross-page selections
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisRecord | null>(null);
  const [reportAnalysis, setReportAnalysis] = useState<AnalysisRecord | null>(null);
  const [quickWord, setQuickWord] = useState<{ arabic: string; name: string }>({
    arabic: 'نور',
    name: 'Nour',
  });

  const currentRole =
    roles.find((r) => r.code === session.role) || ROLE_DEFINITIONS[session.role];

  const refreshAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [rolesRes, dashRes, abjadRes, elemRes, analRes, knowRes] = await Promise.all([
        api.getRoles(session),
        api.getDashboard(session),
        api.getAbjad(session),
        api.getElements(session),
        api.getAnalyses(session),
        api.getKnowledge(session),
      ]);
      setRoles(rolesRes.roles);
      setUsers(rolesRes.users);
      setMetrics(dashRes);
      setActiveVersion(abjadRes.activeVersion);
      setVersions(abjadRes.versions);
      setElements(elemRes.elements);
      setAnalyses(analRes.analyses);
      setArticles(knowRes.articles);
    } catch (err) {
      setLoadError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handleOpenReport = (record: AnalysisRecord) => {
    setReportAnalysis(record);
    setActiveRoute('documents');
  };

  const handleQuickTestWord = (arabic: string, name: string) => {
    setQuickWord({ arabic, name });
    setActiveRoute('new-analysis');
  };

  const handleSelectAnalysisFromDashboard = (record: AnalysisRecord) => {
    setSelectedAnalysis(record);
    setActiveRoute('history');
  };

  return (
    <>
      <SidebarLayout
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        currentUserName={session.userName}
        currentRole={currentRole}
      >
        {loadError && (
          <div className="mb-6 rounded-xl border border-[#B91C1C]/35 bg-[#FEF2F2] dark:bg-[#3A1212] p-4 text-sm text-[#991B1B] dark:text-[#FCA5A5] flex items-center justify-between gap-4">
            <span>Impossible de joindre l’API : {loadError}</span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="rounded-lg border border-[#B91C1C]/40 px-3 py-1.5 text-xs font-medium cursor-pointer shrink-0"
            >
              Réessayer
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-52 rounded-xl bg-[#EAE2D1] dark:bg-[#13261E]" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-[#EAE2D1] dark:bg-[#13261E]" />
              ))}
            </div>
            <div className="h-64 rounded-xl bg-[#EAE2D1] dark:bg-[#13261E]" />
          </div>
        ) : (
          <>
            {activeRoute === 'dashboard' && (
              <DashboardPage
                metrics={metrics}
                elements={elements}
                analyses={analyses}
                onNavigate={setActiveRoute}
                onSelectAnalysis={handleSelectAnalysisFromDashboard}
                onOpenReport={handleOpenReport}
                onQuickTestWord={handleQuickTestWord}
              />
            )}

            {activeRoute === 'new-analysis' && (
              <NewAnalysisPage
                session={session}
                currentRole={currentRole}
                activeVersion={activeVersion}
                elements={elements}
                initialArabic={quickWord.arabic}
                initialName={quickWord.name}
                onSaved={() => void refreshAll()}
                onOpenReport={handleOpenReport}
              />
            )}

            {activeRoute === 'history' && (
              <HistoryPage
                session={session}
                currentRole={currentRole}
                analyses={analyses}
                selectedAnalysis={selectedAnalysis}
                onSelectAnalysis={setSelectedAnalysis}
                onRefresh={refreshAll}
                onOpenReport={handleOpenReport}
              />
            )}

            {activeRoute === 'abjad' && (
              <AbjadPage
                session={session}
                currentRole={currentRole}
                activeVersion={activeVersion}
                versions={versions}
                onRefresh={refreshAll}
              />
            )}

            {activeRoute === 'elements' && (
              <ElementsPage
                session={session}
                currentRole={currentRole}
                elements={elements}
                onRefresh={refreshAll}
              />
            )}

            {activeRoute === 'library' && (
              <LibraryPage
                session={session}
                currentRole={currentRole}
                articles={articles}
                onRefresh={refreshAll}
              />
            )}

            {activeRoute === 'documents' && (
              <DocumentsPage
                analyses={analyses}
                activeVersion={activeVersion}
                elements={elements}
                initialReportAnalysis={reportAnalysis}
              />
            )}

            {activeRoute === 'admin' && (
              <AdminPage
                session={session}
                onChangeSession={setSession}
                roles={roles}
                users={users}
                currentRole={currentRole}
                onRefreshAll={refreshAll}
              />
            )}
          </>
        )}
      </SidebarLayout>

      <OfflineIndicator />
    </>
  );
}
