import React from 'react';
import { ArrowRight, Calculator, FileText, ScrollText } from 'lucide-react';
import type {
  AnalysisRecord,
  DashboardMetrics,
  ElementCode,
  ElementCorrespondence,
} from '../../shared/types.ts';
import { ELEMENT_STYLES, formatDateFr, formatNumberFr, LOGO_SRC } from '../utils/format.ts';
import { ElementIcon } from '../components/ElementIcon.tsx';
import type { NavRoute } from '../components/SidebarLayout.tsx';

interface Props {
  metrics: DashboardMetrics | null;
  elements: ElementCorrespondence[];
  analyses: AnalysisRecord[];
  onNavigate: (route: NavRoute) => void;
  onSelectAnalysis: (analysis: AnalysisRecord) => void;
  onOpenReport: (analysis: AnalysisRecord) => void;
  onQuickTestWord: (word: string, name: string) => void;
}

export const DashboardPage: React.FC<Props> = ({
  metrics,
  elements,
  analyses,
  onNavigate,
  onSelectAnalysis,
  onOpenReport,
  onQuickTestWord,
}) => {
  const recent = analyses.filter((a) => !a.deleted).slice(0, 6);
  const totalForChart = Math.max(
    1,
    Object.values(metrics?.byElement || { TERRE: 0, FEU: 0, AIR: 0, EAU: 0 }).reduce(
      (sum, v) => sum + v,
      0
    )
  );

  const referenceQuickChecks = [
    { arabic: 'نور', label: 'Nour', note: '256 · Reste 0 · Terre' },
    { arabic: 'باب', label: 'Bab', note: '5 · Reste 1 · Feu' },
    { arabic: 'علي', label: 'Ali', note: '110 · Reste 2 · Air' },
    { arabic: 'كتاب', label: 'Kitab', note: '423 · Reste 3 · Eau' },
    { arabic: 'شمس', label: 'Shams', note: '1 340 · Reste 0 · Terre' },
  ];

  const orderedElements: ElementCode[] = ['TERRE', 'FEU', 'AIR', 'EAU'];

  return (
    <div className="space-y-8">
      {/* Hero section with logo medallion */}
      <section className="rounded-xl border border-[#D9CFBA] dark:border-[#1E352A] bg-[#073521] text-[#F8F5EE] overflow-hidden">
        <div className="heritage-lattice grid grid-cols-1 lg:grid-cols-12 items-center gap-6 p-6 sm:p-8 lg:p-10">
          <div className="lg:col-span-8 space-y-4">
            <div className="text-xs font-medium tracking-wider text-[#E5C976]">
              Méthode traditionnelle · Référentiel Abjad maghrébin
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#FDFBF4] text-balance leading-tight">
              Sunu Poids Mystique
            </h1>
            <p className="text-base sm:text-lg text-[#D5E1DA] max-w-2xl leading-relaxed">
              Connais ton poids, connais ta force. Calculez les valeurs numériques arabes selon le
              classement maghrébin, vérifiez chaque transformation et documentez les correspondances
              enseignées par Seydina Fall.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('subscriptions')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#C9A23F] px-5 py-2.5 text-sm font-medium text-[#072417] hover:bg-[#DAB552] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowRight className="w-4 h-4" />
                <span>Souscription personnelle ou couple</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('new-analysis')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#C9A23F]/45 bg-[#0A4129] px-4 py-2.5 text-sm font-medium text-[#F3DF9E] hover:bg-[#0E5134] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Calculator className="w-4 h-4" />
                <span>Calculateur Abjad</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tracking')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#C9A23F]/30 bg-transparent px-4 py-2.5 text-sm font-medium text-[#E8DFC5] hover:bg-[#0E5134] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ScrollText className="w-4 h-4" />
                <span>Suivre ma demande</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="h-40 w-40 sm:h-48 sm:w-48 rounded-full overflow-hidden border-2 border-[#C9A23F]/75 bg-[#073521] shrink-0">
              <img
                src={LOGO_SRC}
                alt="Médaillon Sunu Poids Mystique — Connais ton poids, connais ta force"
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5">
          <div className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">Analyses actives</div>
          <div className="mt-2 font-mono-num text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            {formatNumberFr(metrics?.totalAnalyses ?? analyses.filter((a) => !a.deleted).length)}
          </div>
          <div className="mt-1 text-xs text-[#6B7971] dark:text-[#86978E] tabular-nums">
            {metrics?.analysesToday ?? 0} aujourd’hui · {metrics?.analysesThisMonth ?? 0} ce mois
          </div>
        </div>

        <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5">
          <div className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">Transcriptions validées</div>
          <div className="mt-2 font-mono-num text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            {formatNumberFr(metrics?.validatedTranscriptions ?? 0)}
          </div>
          <div className="mt-1 text-xs text-[#6B7971] dark:text-[#86978E]">
            Contrôlées avant archivage
          </div>
        </div>

        <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5">
          <div className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">Bibliothèque</div>
          <div className="mt-2 font-mono-num text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            {formatNumberFr(metrics?.publishedArticles ?? 0)}
            <span className="text-base font-normal text-[#6B7971] dark:text-[#86978E]">
              {' '}
              / {metrics?.totalArticles ?? 0}
            </span>
          </div>
          <div className="mt-1 text-xs text-[#6B7971] dark:text-[#86978E]">
            Enseignements publiés
          </div>
        </div>

        <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5">
          <div className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">Référentiel actif</div>
          <div className="mt-2 font-mono-num text-xl sm:text-2xl font-semibold text-[#073521] dark:text-[#E5C976] truncate">
            {metrics?.activeVersion || 'maghrebi-v1'}
          </div>
          <div className="mt-1 text-xs text-[#6B7971] dark:text-[#86978E] tabular-nums">
            {metrics?.abjadVersionsCount ?? 1} version(s) · {metrics?.activeUsers ?? 5} comptes
          </div>
        </div>
      </section>

      {/* Main split: Distribution chart + Reference quick checks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 flex flex-col">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                Répartition des analyses enregistrées
              </h2>
              <p className="mt-1 text-xs text-[#5E6C64] dark:text-[#98A9A0]">
                Indicateur d’activité de la plateforme uniquement — ne constitue pas une propriété
                personnelle.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('elements')}
              className="text-xs font-medium text-[#073521] dark:text-[#E5C976] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Voir les fiches
            </button>
          </div>

          <div className="mt-6 space-y-4 flex-1 flex flex-col justify-center">
            {orderedElements.map((code) => {
              const el = elements.find((item) => item.code === code);
              const count = metrics?.byElement[code] ?? 0;
              const pct = Math.round((count / totalForChart) * 100);
              const style = ELEMENT_STYLES[code];
              return (
                <div key={code} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={style.text}>
                        <ElementIcon code={code} className="w-4 h-4" />
                      </span>
                      <span className="font-medium text-[#14201A] dark:text-[#F0EDE4]">
                        {el?.name || code}
                      </span>
                      <span className="text-xs text-[#6B7971] dark:text-[#8FA097]">
                        Reste {el?.remainder ?? 0} · {el?.day}
                      </span>
                    </div>
                    <div className="font-mono-num text-xs text-[#44524B] dark:text-[#BCC8C1] shrink-0">
                      {count} ({pct}%)
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#EFEADF] dark:bg-[#172B22] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                      style={{ width: `${Math.max(count > 0 ? 4 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 flex flex-col">
          <h2 className="font-display text-lg font-semibold text-[#14201A] dark:text-[#F0EDE4]">
            Contrôles arithmétiques de référence
          </h2>
          <p className="mt-1 text-xs text-[#5E6C64] dark:text-[#98A9A0]">
            Exemples de vérification du moteur maghrébin (incluant شمس corrigé à 1 340).
          </p>

          <div className="mt-4 divide-y divide-[#EAE2D1] dark:divide-[#1B3127] flex-1">
            {referenceQuickChecks.map((item) => (
              <button
                key={item.arabic}
                type="button"
                onClick={() => onQuickTestWord(item.arabic, item.label)}
                className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#F7F2E7] dark:hover:bg-[#14281F] px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#14201A] dark:text-[#F0EDE4]">
                    {item.label}
                  </div>
                  <div className="text-xs font-mono-num text-[#66736C] dark:text-[#94A59C]">
                    {item.note}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    dir="rtl"
                    className="font-arabic text-2xl font-bold text-[#073521] dark:text-[#E5C976]"
                  >
                    {item.arabic}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#8A948D]" />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Analyses Table */}
      <section className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-[#EAE2D1] dark:border-[#1B3127]">
          <h2 className="font-display text-lg font-semibold text-[#14201A] dark:text-[#F0EDE4]">
            Analyses récentes
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-medium text-[#073521] dark:text-[#E5C976] hover:underline whitespace-nowrap cursor-pointer"
          >
            Tout consulter
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-xs text-[#5E6C64] dark:text-[#94A59C]">
                <th className="px-6 py-3 font-medium">Référence</th>
                <th className="px-4 py-3 font-medium">Nom / Intitulé</th>
                <th className="px-4 py-3 font-medium text-right">Arabe</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Reste</th>
                <th className="px-4 py-3 font-medium">Élément</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-6 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
              {recent.map((row) => {
                const style = ELEMENT_STYLES[row.element.code];
                return (
                  <tr
                    key={row.id}
                    className="hover:bg-[#F7F2E7] dark:hover:bg-[#13261E] transition-colors"
                  >
                    <td className="px-6 py-3 font-mono-num text-xs text-[#5C6962] dark:text-[#99AAA1] whitespace-nowrap">
                      {row.id}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#14201A] dark:text-[#F0EDE4] max-w-[220px] truncate">
                      <button
                        type="button"
                        onClick={() => onSelectAnalysis(row)}
                        className="hover:underline text-left cursor-pointer truncate block max-w-full"
                      >
                        {row.label}
                      </button>
                    </td>
                    <td
                      dir="rtl"
                      className="px-4 py-3 text-right font-arabic text-xl font-bold text-[#073521] dark:text-[#E5C976] whitespace-nowrap"
                    >
                      {row.arabicText}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-[#14201A] dark:text-[#F0EDE4] whitespace-nowrap">
                      {formatNumberFr(row.total)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-[#4D5C54] dark:text-[#B8C5BE] whitespace-nowrap">
                      {row.remainder}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${style.text}`}>
                        <ElementIcon code={row.element.code} className="w-3.5 h-3.5" />
                        <span>{row.element.name}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64726A] dark:text-[#93A49B] whitespace-nowrap tabular-nums">
                      {formatDateFr(row.createdAt)}
                    </td>
                    <td className="px-6 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenReport(row)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#073521] dark:text-[#E5C976] hover:underline cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Rapport</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
              {recent.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-sm text-[#64726A] dark:text-[#93A49B]">
                    Aucune analyse enregistrée pour le moment. Lancez votre premier calcul Abjad.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
