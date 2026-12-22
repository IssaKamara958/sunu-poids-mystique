import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AnalysisRecord, ElementCode, RoleDefinition } from '../../shared/types.ts';
import { api, type ActiveSession } from '../services/api.ts';
import {
  downloadCsv,
  ELEMENT_STYLES,
  formatDateTimeFr,
  formatNumberFr,
} from '../utils/format.ts';
import { ElementIcon } from '../components/ElementIcon.tsx';

interface Props {
  session: ActiveSession;
  currentRole: RoleDefinition;
  analyses: AnalysisRecord[];
  selectedAnalysis: AnalysisRecord | null;
  onSelectAnalysis: (analysis: AnalysisRecord | null) => void;
  onRefresh: () => Promise<void>;
  onOpenReport: (analysis: AnalysisRecord) => void;
}

export const HistoryPage: React.FC<Props> = ({
  session,
  currentRole,
  analyses,
  selectedAnalysis,
  onSelectAnalysis,
  onRefresh,
  onOpenReport,
}) => {
  const [query, setQuery] = useState('');
  const [elementFilter, setElementFilter] = useState<'ALL' | ElementCode>('ALL');
  const [scope, setScope] = useState<'active' | 'archived' | 'trash'>('active');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filtered = useMemo(() => {
    return analyses.filter((a) => {
      if (scope === 'active' && (a.deleted || a.archived)) return false;
      if (scope === 'archived' && (a.deleted || !a.archived)) return false;
      if (scope === 'trash' && !a.deleted) return false;
      if (elementFilter !== 'ALL' && a.element.code !== elementFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          a.id.toLowerCase().includes(q) ||
          a.label.toLowerCase().includes(q) ||
          a.originalName.toLowerCase().includes(q) ||
          a.arabicText.includes(query.trim())
        );
      }
      return true;
    });
  }, [analyses, elementFilter, query, scope]);

  const handleAction = async (fn: () => Promise<unknown>, okText: string) => {
    setFeedback(null);
    try {
      await fn();
      await onRefresh();
      setFeedback({ type: 'ok', text: okText });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'sunu-poids-mystique-analyses.csv',
      [
        'Référence',
        'Intitulé',
        'Nom original',
        'Arabe',
        'Total',
        'Quotient',
        'Reste',
        'Élément',
        'Version Abjad',
        'Statut transcription',
        'Date',
      ],
      filtered.map((a) => [
        a.id,
        a.label,
        a.originalName,
        a.arabicText,
        a.total,
        a.quotient,
        a.remainder,
        a.element.name,
        a.abjadVersion,
        a.transcriptionStatus,
        formatDateTimeFr(a.createdAt),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            Historique des analyses
          </h1>
          <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
            Chaque analyse conserve de façon immuable la version du référentiel Abjad utilisée lors
            du calcul.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] px-4 py-2 text-xs font-medium text-[#14201A] dark:text-[#F0EDE4] hover:bg-[#F3ECDA] dark:hover:bg-[#162D23] transition-colors cursor-pointer self-start whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exporter CSV</span>
        </button>
      </div>

      {/* Filters bar */}
      <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-4 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8981]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, arabe ou référence..."
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] pl-9 pr-3 py-2 text-sm text-[#14201A] dark:text-[#F0EDE4] focus:outline-none focus:ring-2 focus:ring-[#C9A23F]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFEADF] dark:bg-[#13261E]">
            {(['ALL', 'TERRE', 'FEU', 'AIR', 'EAU'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setElementFilter(code)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  elementFilter === code
                    ? 'bg-[#FFFDF8] dark:bg-[#0B1913] text-[#073521] dark:text-[#F3DF9E]'
                    : 'text-[#5C6962] dark:text-[#96A79E] hover:text-[#14201A] dark:hover:text-[#F0EDE4]'
                }`}
              >
                {code === 'ALL' ? 'Tous' : code.charAt(0) + code.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFEADF] dark:bg-[#13261E]">
            {[
              { id: 'active', label: 'Actives' },
              { id: 'archived', label: 'Archives' },
              { id: 'trash', label: 'Corbeille' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScope(s.id as 'active' | 'archived' | 'trash')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  scope === s.id
                    ? 'bg-[#FFFDF8] dark:bg-[#0B1913] text-[#073521] dark:text-[#F3DF9E]'
                    : 'text-[#5C6962] dark:text-[#96A79E] hover:text-[#14201A] dark:hover:text-[#F0EDE4]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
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

      {/* Table */}
      <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-xs text-[#5E6C64] dark:text-[#94A59C]">
                <th className="px-5 py-3 font-medium">Référence</th>
                <th className="px-4 py-3 font-medium">Intitulé</th>
                <th className="px-4 py-3 font-medium text-right">Arabe</th>
                <th className="px-4 py-3 font-medium text-right">Total</th>
                <th className="px-4 py-3 font-medium text-right">Reste</th>
                <th className="px-4 py-3 font-medium">Élément</th>
                <th className="px-4 py-3 font-medium">Transcription</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
              {filtered.map((a) => {
                const style = ELEMENT_STYLES[a.element.code];
                return (
                  <tr
                    key={a.id}
                    className="hover:bg-[#F7F2E7] dark:hover:bg-[#13261E] transition-colors"
                  >
                    <td className="px-5 py-3 font-mono-num text-xs text-[#5C6962] dark:text-[#99AAA1] whitespace-nowrap">
                      {a.id}
                    </td>
                    <td className="px-4 py-3 max-w-[220px]">
                      <button
                        type="button"
                        onClick={() => onSelectAnalysis(a)}
                        className="font-medium text-[#14201A] dark:text-[#F0EDE4] hover:underline truncate block max-w-full text-left cursor-pointer"
                      >
                        {a.label}
                      </button>
                      <div className="text-[11px] text-[#6B7971] dark:text-[#8FA097] tabular-nums">
                        {a.abjadVersion} · {formatDateTimeFr(a.createdAt)}
                      </div>
                    </td>
                    <td
                      dir="rtl"
                      className="px-4 py-3 text-right font-arabic text-2xl font-bold text-[#073521] dark:text-[#E5C976] whitespace-nowrap"
                    >
                      {a.arabicText}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-[#14201A] dark:text-[#F0EDE4] whitespace-nowrap">
                      {formatNumberFr(a.total)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-[#4D5C54] dark:text-[#B8C5BE] whitespace-nowrap">
                      {a.remainder}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${style.text}`}>
                        <ElementIcon code={a.element.code} className="w-3.5 h-3.5" />
                        <span>{a.element.name}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5E6C64] dark:text-[#98A9A0] whitespace-nowrap">
                      {a.transcriptionStatus === 'VALIDEE'
                        ? 'Validée'
                        : a.transcriptionStatus === 'PROPOSEE'
                          ? 'Proposée'
                          : 'Directe'}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenReport(a)}
                          className="p-1.5 rounded-md text-[#073521] dark:text-[#E5C976] hover:bg-[#EFEADF] dark:hover:bg-[#1B3328] cursor-pointer"
                          title="Rapport A4 / PDF"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        {!a.deleted && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void handleAction(
                                  () => api.duplicateAnalysis(session, a.id),
                                  'Analyse dupliquée.'
                                )
                              }
                              className="p-1.5 rounded-md text-[#55635B] dark:text-[#A3B4AB] hover:bg-[#EFEADF] dark:hover:bg-[#1B3328] cursor-pointer"
                              title="Dupliquer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleAction(
                                  () => api.archiveAnalysis(session, a.id, !a.archived),
                                  a.archived ? 'Analyse désarchivée.' : 'Analyse archivée.'
                                )
                              }
                              className="p-1.5 rounded-md text-[#55635B] dark:text-[#A3B4AB] hover:bg-[#EFEADF] dark:hover:bg-[#1B3328] cursor-pointer"
                              title={a.archived ? 'Désarchiver' : 'Archiver'}
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleAction(
                                  () => api.deleteAnalysis(session, a.id),
                                  'Analyse déplacée dans la corbeille.'
                                )
                              }
                              className="p-1.5 rounded-md text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEE2E2]/50 dark:hover:bg-[#7F1D1D]/20 cursor-pointer"
                              title="Supprimer (logique)"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {a.deleted && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleAction(
                                () => api.restoreAnalysis(session, a.id),
                                'Analyse restaurée.'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[#166534] dark:text-[#4ADE80] hover:bg-[#F0FDF4] dark:hover:bg-[#0E291A] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restaurer
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-10 text-center text-sm text-[#66736C] dark:text-[#98A9A0]"
                  >
                    Aucune analyse ne correspond aux filtres sélectionnés.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Analysis detail modal */}
      {selectedAnalysis && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#C9A23F]/35 bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#EAE2D1] dark:border-[#1B3127] pb-4">
              <div>
                <div className="font-mono-num text-xs text-[#66736C] dark:text-[#98A9A0]">
                  {selectedAnalysis.id} · {selectedAnalysis.abjadVersion}
                </div>
                <h2 className="mt-1 font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                  {selectedAnalysis.label}
                </h2>
                <div className="mt-1 text-xs text-[#66736C] dark:text-[#98A9A0]">
                  {selectedAnalysis.originalName} · {formatDateTimeFr(selectedAnalysis.createdAt)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectAnalysis(null)}
                className="p-1.5 rounded-lg text-[#5E6C64] hover:bg-[#EFEADF] dark:hover:bg-[#172B22] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div
                dir="rtl"
                className="font-arabic text-4xl font-bold text-[#073521] dark:text-[#F5E4A8]"
              >
                {selectedAnalysis.arabicText}
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">Total</div>
                  <div className="font-mono-num text-2xl font-semibold">
                    {formatNumberFr(selectedAnalysis.total)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">Reste</div>
                  <div className="font-mono-num text-2xl font-semibold">
                    {selectedAnalysis.remainder}
                  </div>
                </div>
                <div
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${
                    ELEMENT_STYLES[selectedAnalysis.element.code].softBg
                  } ${ELEMENT_STYLES[selectedAnalysis.element.code].border} ${
                    ELEMENT_STYLES[selectedAnalysis.element.code].text
                  }`}
                >
                  <ElementIcon code={selectedAnalysis.element.code} className="w-4 h-4" />
                  <span>{selectedAnalysis.element.name}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2" dir="rtl">
              {selectedAnalysis.letters.map((l) => (
                <div
                  key={`${l.index}-${l.letter}`}
                  className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] bg-[#F8F5EE] dark:bg-[#0B1813] p-2 text-center"
                >
                  <div className="font-arabic text-xl font-bold text-[#073521] dark:text-[#F5E4A8]">
                    {l.letter}
                  </div>
                  <div className="font-mono-num text-xs font-semibold">{l.value}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm border-t border-[#EAE2D1] dark:border-[#1B3127] pt-4">
              <div>
                <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">Jour & Couleurs</div>
                <div className="font-medium">
                  {selectedAnalysis.element.day} · {selectedAnalysis.element.colors.join(' / ')}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">Zikr</div>
                <div className="font-medium tabular-nums">
                  {selectedAnalysis.element.zikrName} ({selectedAnalysis.element.zikrCount})
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">Aumône communiquée</div>
                <div className="font-medium">{selectedAnalysis.element.charities.join(', ')}</div>
              </div>
              {selectedAnalysis.notes && (
                <div className="col-span-2">
                  <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">Notes</div>
                  <div className="text-sm text-[#3E4C44] dark:text-[#C5D1CA]">
                    {selectedAnalysis.notes}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE2D1] dark:border-[#1B3127] pt-4">
              <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                Transcription :{' '}
                <strong className="text-[#14201A] dark:text-[#F0EDE4]">
                  {selectedAnalysis.transcriptionStatus === 'VALIDEE'
                    ? `Validée (${selectedAnalysis.validatedBy || 'Expert'})`
                    : selectedAnalysis.transcriptionStatus}
                </strong>
              </div>
              <div className="flex items-center gap-2">
                {selectedAnalysis.transcriptionStatus !== 'VALIDEE' &&
                  currentRole.canValidateTranscriptions && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleAction(async () => {
                          const updated = await api.validateTranscription(
                            session,
                            selectedAnalysis.id
                          );
                          onSelectAnalysis(updated);
                        }, 'Transcription validée.')
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#166534]/40 px-3 py-2 text-xs font-medium text-[#166534] dark:text-[#4ADE80] hover:bg-[#F0FDF4] dark:hover:bg-[#0E291A] cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Valider la transcription</span>
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => {
                    onOpenReport(selectedAnalysis);
                    onSelectAnalysis(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Ouvrir rapport A4</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
