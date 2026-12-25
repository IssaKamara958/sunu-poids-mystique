import React from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Printer,
  RotateCcw,
  Shield,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type { AppNotification, NotificationType } from '../../shared/types.ts';
import { formatDateTimeFr } from '../utils/format.ts';

interface Props {
  title: string;
  subtitle?: string;
  notifications: AppNotification[];
  unreadCount: number;
  onMarkAllRead?: () => void;
  onSelectDossier?: (dossierId: string) => void;
  compact?: boolean;
}

const NOTIF_ICON: Record<NotificationType, React.FC<{ className?: string }>> = {
  NOUVELLE_SOUSCRIPTION: UserPlus,
  RESULTAT_PRET: Sparkles,
  RESULTAT_IMPRIME: Printer,
  RESULTAT_MIS_A_JOUR: CheckCircle2,
  DEMANDE_REUSE: RotateCcw,
  REUSE_VALIDE: CheckCircle2,
  DEMANDE_CONFIDENTIALITE: Shield,
};

const NOTIF_ACCENT: Record<NotificationType, string> = {
  NOUVELLE_SOUSCRIPTION: 'text-[#073521] dark:text-[#4ADE80] bg-[#073521]/10 dark:bg-[#4ADE80]/15',
  RESULTAT_PRET: 'text-[#166534] dark:text-[#4ADE80] bg-[#166534]/10 dark:bg-[#4ADE80]/15',
  RESULTAT_IMPRIME: 'text-[#7A5E18] dark:text-[#E5C976] bg-[#C9A23F]/15 dark:bg-[#C9A23F]/20',
  RESULTAT_MIS_A_JOUR: 'text-[#1D4ED8] dark:text-[#60A5FA] bg-[#1D4ED8]/10 dark:bg-[#60A5FA]/15',
  DEMANDE_REUSE: 'text-[#B45309] dark:text-[#FBBF24] bg-[#B45309]/10 dark:bg-[#FBBF24]/15',
  REUSE_VALIDE: 'text-[#166534] dark:text-[#4ADE80] bg-[#166534]/10 dark:bg-[#4ADE80]/15',
  DEMANDE_CONFIDENTIALITE: 'text-[#6B21A8] dark:text-[#C084FC] bg-[#6B21A8]/10 dark:bg-[#C084FC]/15',
};

export const NotificationPanel: React.FC<Props> = ({
  title,
  subtitle,
  notifications,
  unreadCount,
  onMarkAllRead,
  onSelectDossier,
  compact = false,
}) => {
  return (
    <div className="no-print rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[#EAE2D1] dark:border-[#1B3127] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-[#073521]/10 dark:bg-[#C9A23F]/15 text-[#073521] dark:text-[#E5C976]">
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#B91C1C] text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </div>
          <div>
            <div className="text-sm font-semibold text-[#14201A] dark:text-[#F4F1E8] flex items-center gap-2">
              <span>{title}</span>
              {unreadCount > 0 && (
                <span className="text-[11px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
                  ({unreadCount} non lue{unreadCount > 1 ? 's' : ''})
                </span>
              )}
            </div>
            {subtitle && (
              <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">{subtitle}</div>
            )}
          </div>
        </div>
        {unreadCount > 0 && onMarkAllRead && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-3 py-1.5 text-[11px] font-medium hover:bg-[#F3ECE0] dark:hover:bg-[#172B21] cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Tout marquer lu</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="px-5 py-6 text-center text-xs text-[#66736C] dark:text-[#98A9A0]">
          Aucune notification pour le moment.
        </div>
      ) : (
        <ul
          className={`divide-y divide-[#EFE8DA] dark:divide-[#172B22] ${
            compact ? 'max-h-72 overflow-y-auto' : 'max-h-[420px] overflow-y-auto'
          }`}
        >
          {notifications.map((n) => {
            const Icon = NOTIF_ICON[n.type] || Bell;
            const accent = NOTIF_ACCENT[n.type] || NOTIF_ACCENT.RESULTAT_PRET;
            return (
              <li
                key={n.id}
                className={`px-5 py-3 flex items-start gap-3 transition-colors ${
                  n.read ? '' : 'bg-[#FBF6E8]/70 dark:bg-[#16271C]/60'
                }`}
              >
                <div
                  className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${accent}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                      {n.title}
                      {!n.read && (
                        <span
                          className="inline-block ml-1.5 h-1.5 w-1.5 rounded-full bg-[#C9A23F] align-middle"
                          aria-label="Non lue"
                        />
                      )}
                    </span>
                    <span className="text-[10px] font-mono-num text-[#66736C] dark:text-[#98A9A0]">
                      {formatDateTimeFr(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#44524B] dark:text-[#C0CCC5] leading-relaxed">
                    {n.message}
                  </p>
                  {onSelectDossier && (
                    <button
                      type="button"
                      onClick={() => onSelectDossier(n.dossierId)}
                      className="text-[11px] font-mono-num font-medium text-[#073521] dark:text-[#E5C976] hover:underline cursor-pointer pt-0.5"
                    >
                      Ouvrir {n.dossierId}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
