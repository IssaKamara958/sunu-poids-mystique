import React from 'react';
import {
  BookOpen,
  Calculator,
  Compass,
  FileText,
  HeartHandshake,
  History,
  KeyRound,
  LayoutDashboard,
  Menu,
  MessageCircle,
  Moon,
  Plus,
  Scale,
  ScrollText,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { LOGO_SRC } from '../utils/format.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import type { RoleDefinition } from '../../shared/types.ts';

export type NavRoute =
  | 'subscriptions'
  | 'tracking'
  | 'dashboard'
  | 'new-analysis'
  | 'history'
  | 'abjad'
  | 'elements'
  | 'compatibility'
  | 'library'
  | 'documents'
  | 'admin';

type NavGroup = 'Souscriptions' | 'Travail' | 'Référentiels' | 'Gouvernance';

export const NAV_ITEMS: {
  id: NavRoute;
  label: string;
  breadcrumb: string;
  icon: React.FC<{ className?: string }>;
  group: NavGroup;
}[] = [
  {
    id: 'subscriptions',
    label: 'Souscriptions',
    breadcrumb: 'Personnelle & couple',
    icon: HeartHandshake,
    group: 'Souscriptions',
  },
  {
    id: 'tracking',
    label: 'Suivi dossier',
    breadcrumb: 'Espace confidentiel',
    icon: KeyRound,
    group: 'Souscriptions',
  },
  {
    id: 'dashboard',
    label: 'Tableau de bord',
    breadcrumb: 'Vue générale',
    icon: LayoutDashboard,
    group: 'Travail',
  },
  {
    id: 'new-analysis',
    label: 'Nouvelle analyse',
    breadcrumb: 'Calcul Abjad',
    icon: Calculator,
    group: 'Travail',
  },
  {
    id: 'history',
    label: 'Mes analyses',
    breadcrumb: 'Historique',
    icon: History,
    group: 'Travail',
  },
  {
    id: 'abjad',
    label: 'Alphabet Abjad',
    breadcrumb: 'Référentiel maghrébin',
    icon: ScrollText,
    group: 'Référentiels',
  },
  {
    id: 'elements',
    label: 'Quatre éléments',
    breadcrumb: 'Correspondances',
    icon: Compass,
    group: 'Référentiels',
  },
  {
    id: 'compatibility',
    label: 'Compatibilité',
    breadcrumb: 'Grille des couples',
    icon: Scale,
    group: 'Référentiels',
  },
  {
    id: 'library',
    label: 'Bibliothèque',
    breadcrumb: 'Enseignements',
    icon: BookOpen,
    group: 'Référentiels',
  },
  {
    id: 'documents',
    label: 'Documents',
    breadcrumb: 'Rapports A4',
    icon: FileText,
    group: 'Gouvernance',
  },
  {
    id: 'admin',
    label: 'Espace Seydina',
    breadcrumb: 'Administration privée',
    icon: ShieldCheck,
    group: 'Gouvernance',
  },
];

interface Props {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  currentUserName: string;
  currentRole: RoleDefinition;
  isAdminAuthenticated?: boolean;
  whatsappPhone?: string;
  children: React.ReactNode;
}

export const SidebarLayout: React.FC<Props> = ({
  activeRoute,
  onNavigate,
  isDark,
  onToggleTheme,
  mobileOpen,
  setMobileOpen,
  currentUserName,
  currentRole,
  isAdminAuthenticated = false,
  whatsappPhone = '+221 76 464 64 97',
  children,
}) => {
  const waDigits = whatsappPhone.replace(/\D/g, '');
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        'Assalamou alaykoum Seydina Fall, je vous contacte depuis Sunu Poids Mystique.'
      )}`
    : null;
  const currentNav = NAV_ITEMS.find((n) => n.id === activeRoute) || NAV_ITEMS[0];
  const visibleItems = isAdminAuthenticated
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.id === 'subscriptions' || item.id === 'tracking');
  const groups: NavGroup[] = isAdminAuthenticated
    ? ['Souscriptions', 'Travail', 'Référentiels', 'Gouvernance']
    : ['Souscriptions'];

  const handleNavClick = (id: NavRoute) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#072B1B] text-[#F0EDE4]">
      {/* Brand header */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-[#C9A23F]/20">
        <div className="h-11 w-11 shrink-0 rounded-full overflow-hidden border border-[#C9A23F]/60 bg-[#073521]">
          <img
            src={LOGO_SRC}
            alt="Logo Sunu Poids Mystique"
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="min-w-0">
          <div className="font-display text-sm font-semibold tracking-wide text-[#F3DF9E] truncate">
            Sunu Poids Mystique
          </div>
          <div className="text-[11px] text-[#A8BCB1] truncate">
            Méthode Seydina Fall
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Navigation principale">
        {groups.map((group) => (
          <div key={group}>
            <div className="px-3 mb-2 text-[11px] font-medium tracking-wider text-[#92AA9D]">
              {isAdminAuthenticated ? group : 'Tableau de bord'}
            </div>
            <div className="space-y-1">
              {visibleItems.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                const displayLabel =
                  !isAdminAuthenticated && item.id === 'tracking'
                    ? 'Suivre ma demande'
                    : item.label;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
                      active
                        ? 'bg-[#10422C] text-[#F6E4A7] font-medium'
                        : 'text-[#C6D4CC] hover:bg-[#0D3825] hover:text-[#F6F2E9]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#D4AF37]' : 'text-[#8FA89B]'
                      }`}
                    />
                    <span className="truncate">{displayLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Active session summary / discreet super admin access */}
      <div className="px-4 py-4 border-t border-[#C9A23F]/20">
        <button
          type="button"
          onClick={() => handleNavClick('admin')}
          className="w-full text-left rounded-lg px-3 py-2.5 hover:bg-[#0D3825] transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-[#F0EDE4] truncate">
            {isAdminAuthenticated ? currentUserName : 'Seydina Fall'}
          </div>
          <div className="text-[11px] text-[#B7C7BE] truncate">
            {isAdminAuthenticated ? 'Super admin connecté' : 'Connexion super admin'}
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F5EE] dark:bg-[#091410] text-[#14201A] dark:text-[#F0EDE4]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 border-r border-[#D9CFBA] dark:border-[#1E352A] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 z-20 p-2 rounded-lg text-[#D7E2DC] hover:bg-[#10422C] cursor-pointer"
              aria-label="Fermer le menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, compact actions on right */}
        <header className="no-print sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 border-b border-[#DED5C1] dark:border-[#1B3026] bg-[#F8F5EE]/95 dark:bg-[#091410]/95 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg border border-[#D4C9B2] dark:border-[#244033] text-[#14201A] dark:text-[#F0EDE4] hover:bg-[#EFEADF] dark:hover:bg-[#13261E] cursor-pointer shrink-0"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[#66736C] dark:text-[#96A79E] hidden sm:inline whitespace-nowrap">
                {currentNav.label}
              </span>
              <span className="text-[#A89E8A] dark:text-[#445C50] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#14201A] dark:text-[#F0EDE4] truncate">
                {currentNav.breadcrumb}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#10231B] text-[#35453C] dark:text-[#E8D08B] hover:bg-[#F3ECDA] dark:hover:bg-[#163026] transition-colors cursor-pointer shrink-0"
              aria-label={isDark ? 'Passer au thème Heritage Light' : 'Passer au thème Neural Dark'}
              title={isDark ? 'Thème Heritage Light' : 'Thème Neural Dark'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {activeRoute !== 'subscriptions' && (
              <button
                type="button"
                onClick={() => onNavigate('subscriptions')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-3.5 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] hover:bg-[#0B4B2F] dark:hover:bg-[#D9B44E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Souscrire</span>
                <span className="sm:hidden">Demande</span>
              </button>
            )}
            {activeRoute === 'subscriptions' && (
              <button
                type="button"
                onClick={() => onNavigate('tracking')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-3.5 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] hover:bg-[#0B4B2F] dark:hover:bg-[#D9B44E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Suivre ma demande</span>
                <span className="sm:hidden">Suivi</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
      </div>

      {/* Discreet Floating WhatsApp Support Button (hidden on print & admin workspace) */}
      {!isAdminAuthenticated && waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Contacter Seydina Fall sur WhatsApp (${whatsappPhone})`}
          title={`Assistance WhatsApp : ${whatsappPhone}`}
          className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-[#C9A23F]/45 bg-[#073521] dark:bg-[#10422C] px-4 py-2.5 text-xs font-medium text-[#FDFBF4] shadow-lg hover:bg-[#0B4B2F] dark:hover:bg-[#145539] transition-colors"
        >
          <MessageCircle className="w-4 h-4 text-[#E5C976]" />
          <span className="hidden sm:inline">WhatsApp</span>
        </a>
      )}
    </div>
  );
};
