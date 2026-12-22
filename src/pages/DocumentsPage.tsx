import React, { useState } from 'react';
import { Printer } from 'lucide-react';
import type {
  AbjadVersion,
  AnalysisRecord,
  ElementCorrespondence,
} from '../../shared/types.ts';
import { formatDateTimeFr, formatNumberFr, LOGO_SRC } from '../utils/format.ts';

interface Props {
  analyses: AnalysisRecord[];
  activeVersion: AbjadVersion | null;
  elements: ElementCorrespondence[];
  initialReportAnalysis: AnalysisRecord | null;
}

type DocType = 'analysis' | 'abjad' | 'elements' | 'history';

export const DocumentsPage: React.FC<Props> = ({
  analyses,
  activeVersion,
  elements,
  initialReportAnalysis,
}) => {
  const activeAnalyses = analyses.filter((a) => !a.deleted);
  const [docType, setDocType] = useState<DocType>('analysis');
  const [selectedId, setSelectedId] = useState<string>(
    initialReportAnalysis?.id || activeAnalyses[0]?.id || ''
  );

  const selectedAnalysis =
    activeAnalyses.find((a) => a.id === selectedId) || activeAnalyses[0] || null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Controls (hidden on print) */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            Documents et rapports A4
          </h1>
          <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
            Aperçu optimisé pour l’impression et l’export PDF A4 avec rendu arabe RTL.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-5 py-2.5 text-sm font-medium text-[#F8F5EE] dark:text-[#072417] hover:bg-[#0B4B2F] dark:hover:bg-[#D9B44E] cursor-pointer self-start whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          <span>Imprimer / Exporter PDF</span>
        </button>
      </div>

      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEADF] dark:bg-[#13261E] border border-[#DDD3BE] dark:border-[#1E352A]">
          {[
            { id: 'analysis', label: 'Rapport individuel' },
            { id: 'abjad', label: 'Fiche Abjad (28 lettres)' },
            { id: 'elements', label: 'Fiche 4 éléments' },
            { id: 'history', label: 'Rapport historique' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDocType(t.id as DocType)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                docType === t.id
                  ? 'bg-[#FFFDF8] dark:bg-[#0B1913] text-[#073521] dark:text-[#F3DF9E]'
                  : 'text-[#5C6962] dark:text-[#96A79E]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {docType === 'analysis' && activeAnalyses.length > 0 && (
          <select
            value={selectedAnalysis?.id || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] px-3 py-2 text-xs text-[#14201A] dark:text-[#F0EDE4]"
          >
            {activeAnalyses.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id} — {a.label} ({a.arabicText})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* A4 Printable Sheet */}
      <div className="print-sheet mx-auto max-w-[820px] rounded-xl border border-[#D4C9B2] bg-[#FFFFFF] text-[#14201A] p-8 sm:p-12 space-y-8 shadow-sm">
        {/* Report Header */}
        <header className="flex items-center justify-between gap-6 border-b-2 border-[#073521] pb-5">
          <div className="flex items-center gap-4">
            <img
              src={LOGO_SRC}
              alt="Logo Sunu Poids Mystique"
              className="h-16 w-16 rounded-full object-cover border border-[#C9A23F]"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="font-display text-xl font-bold text-[#073521]">
                Sunu Poids Mystique
              </div>
              <div className="text-xs text-[#55635B]">
                Connais ton poids, connais ta force · Méthode Seydina Fall
              </div>
            </div>
          </div>
          <div className="text-right text-xs text-[#55635B] tabular-nums">
            <div>Référentiel : {activeVersion?.version || 'maghrebi-v1'}</div>
            <div>Généré le {formatDateTimeFr(new Date().toISOString())}</div>
            {docType === 'analysis' && selectedAnalysis && (
              <div className="font-mono-num font-semibold text-[#073521]">
                {selectedAnalysis.id}
              </div>
            )}
          </div>
        </header>

        {/* Template: Individual Analysis */}
        {docType === 'analysis' && selectedAnalysis && (
          <div className="space-y-6">
            <div className="flex items-end justify-between gap-4 border-b border-[#E5DCC7] pb-4">
              <div>
                <div className="text-xs text-[#6B7971]">Rapport individuel d’analyse</div>
                <h2 className="mt-1 font-display text-2xl font-semibold text-[#14201A]">
                  {selectedAnalysis.label}
                </h2>
                <div className="text-xs text-[#55635B]">
                  Nom d’origine : {selectedAnalysis.originalName} · Méthode :{' '}
                  {selectedAnalysis.transcriptionMethod}
                </div>
              </div>
              <div dir="rtl" className="font-arabic text-5xl font-bold text-[#073521]">
                {selectedAnalysis.arabicText}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#073521] mb-3">
                1. Décomposition des lettres ({selectedAnalysis.abjadVersion})
              </h3>
              <table className="w-full text-sm border border-[#DED5C1]">
                <thead>
                  <tr className="bg-[#F8F5EE] text-xs text-[#44524B]">
                    <th className="px-3 py-2 border border-[#DED5C1] text-center">Rang</th>
                    <th className="px-3 py-2 border border-[#DED5C1] text-center">Lettre</th>
                    <th className="px-3 py-2 border border-[#DED5C1] text-left">Nom</th>
                    <th className="px-3 py-2 border border-[#DED5C1] text-right">Valeur</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedAnalysis.letters.map((l) => (
                    <tr key={`${l.index}-${l.letter}`}>
                      <td className="px-3 py-1.5 border border-[#DED5C1] text-center font-mono-num text-xs">
                        {l.index}
                      </td>
                      <td
                        dir="rtl"
                        className="px-3 py-1.5 border border-[#DED5C1] text-center font-arabic text-2xl font-bold text-[#073521]"
                      >
                        {l.letter}
                      </td>
                      <td className="px-3 py-1.5 border border-[#DED5C1] text-xs">
                        {l.nameFr}
                        {l.isMaghrebiSpecific ? ' (spécifique maghrébin)' : ''}
                      </td>
                      <td className="px-3 py-1.5 border border-[#DED5C1] text-right font-mono-num font-semibold">
                        {formatNumberFr(l.value)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[#F8F5EE] font-semibold">
                    <td colSpan={3} className="px-3 py-2 border border-[#DED5C1] text-right text-xs">
                      Somme totale (S)
                    </td>
                    <td className="px-3 py-2 border border-[#DED5C1] text-right font-mono-num">
                      {formatNumberFr(selectedAnalysis.total)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-3 gap-4 border border-[#DED5C1] rounded-lg p-4 bg-[#FBF9F4]">
              <div>
                <div className="text-[11px] text-[#66736C]">Division par 4</div>
                <div className="font-mono-num text-sm font-semibold mt-0.5">
                  {selectedAnalysis.total} = 4 × {selectedAnalysis.quotient} +{' '}
                  {selectedAnalysis.remainder}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#66736C]">Reste (R)</div>
                <div className="font-mono-num text-xl font-bold text-[#073521]">
                  {selectedAnalysis.remainder}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#66736C]">Élément</div>
                <div className="font-display text-xl font-bold text-[#073521]">
                  {selectedAnalysis.element.name}{' '}
                  <span className="font-arabic font-normal text-lg">
                    ({selectedAnalysis.element.nameAr})
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#073521] mb-3">
                2. Correspondances traditionnelles communiquées
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm border border-[#DED5C1] rounded-lg p-4">
                <div>
                  <div className="text-xs text-[#66736C]">Jour associé</div>
                  <div className="font-semibold">{selectedAnalysis.element.day}</div>
                </div>
                <div>
                  <div className="text-xs text-[#66736C]">Couleurs</div>
                  <div className="font-semibold">
                    {selectedAnalysis.element.colors.join(' / ')}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#66736C]">Formule de Zikr</div>
                  <div className="font-semibold">
                    {selectedAnalysis.element.zikrName} —{' '}
                    {formatNumberFr(selectedAnalysis.element.zikrCount)} répétitions
                  </div>
                  <div dir="rtl" className="font-arabic text-lg text-[#073521] text-right">
                    {selectedAnalysis.element.zikrArabic}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#66736C]">Aumône communiquée</div>
                  <div className="font-semibold">
                    {selectedAnalysis.element.charities.join(', ')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Template: Abjad Reference Sheet */}
        {docType === 'abjad' && activeVersion && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#073521]">
              Fiche officielle — Alphabet Abjad maghrébin ({activeVersion.version})
            </h2>
            <div className="grid grid-cols-2 gap-4">
              {[activeVersion.letters.slice(0, 14), activeVersion.letters.slice(14, 28)].map(
                (col, colIdx) => (
                  <table key={colIdx} className="w-full text-xs border border-[#DED5C1]">
                    <thead>
                      <tr className="bg-[#F8F5EE]">
                        <th className="px-2 py-1.5 border border-[#DED5C1] text-center">Lettre</th>
                        <th className="px-2 py-1.5 border border-[#DED5C1] text-left">Nom</th>
                        <th className="px-2 py-1.5 border border-[#DED5C1] text-right">Valeur</th>
                      </tr>
                    </thead>
                    <tbody>
                      {col.map((l) => (
                        <tr
                          key={l.letter}
                          className={l.isMaghrebiSpecific ? 'bg-[#FBF6E8]' : ''}
                        >
                          <td
                            dir="rtl"
                            className="px-2 py-1.5 border border-[#DED5C1] text-center font-arabic text-xl font-bold text-[#073521]"
                          >
                            {l.letter}
                          </td>
                          <td className="px-2 py-1.5 border border-[#DED5C1]">
                            {l.nameFr}
                            {l.isMaghrebiSpecific ? ' *' : ''}
                          </td>
                          <td className="px-2 py-1.5 border border-[#DED5C1] text-right font-mono-num font-semibold">
                            {formatNumberFr(l.value)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}
            </div>
            <p className="text-[11px] text-[#55635B]">
              * Les six lettres marquées d’un astérisque (ص=60, ض=90, س=300, ظ=800, غ=900, ش=1000)
              caractérisent le classement Abjad maghrébin.
            </p>
          </div>
        )}

        {/* Template: Elements Reference Sheet */}
        {docType === 'elements' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#073521]">
              Fiche de correspondances — Les quatre éléments
            </h2>
            <table className="w-full text-xs border border-[#DED5C1]">
              <thead>
                <tr className="bg-[#F8F5EE]">
                  <th className="px-3 py-2 border border-[#DED5C1] text-center">Reste</th>
                  <th className="px-3 py-2 border border-[#DED5C1] text-left">Élément</th>
                  <th className="px-3 py-2 border border-[#DED5C1] text-left">Jour</th>
                  <th className="px-3 py-2 border border-[#DED5C1] text-left">Couleurs</th>
                  <th className="px-3 py-2 border border-[#DED5C1] text-left">Zikr</th>
                  <th className="px-3 py-2 border border-[#DED5C1] text-left">Aumône</th>
                </tr>
              </thead>
              <tbody>
                {[...elements]
                  .sort((a, b) => a.remainder - b.remainder)
                  .map((e) => (
                    <tr key={e.code}>
                      <td className="px-3 py-2.5 border border-[#DED5C1] text-center font-mono-num font-bold">
                        {e.remainder}
                      </td>
                      <td className="px-3 py-2.5 border border-[#DED5C1] font-semibold">
                        {e.name} ({e.nameAr})
                      </td>
                      <td className="px-3 py-2.5 border border-[#DED5C1]">{e.day}</td>
                      <td className="px-3 py-2.5 border border-[#DED5C1]">
                        {e.colors.join(' / ')}
                      </td>
                      <td className="px-3 py-2.5 border border-[#DED5C1]">
                        {e.zikrName} ({e.zikrCount})
                      </td>
                      <td className="px-3 py-2.5 border border-[#DED5C1]">
                        {e.charities.join(', ')}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Template: History Report */}
        {docType === 'history' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#073521]">
              Rapport synthétique de l’historique ({activeAnalyses.length} analyses)
            </h2>
            <table className="w-full text-xs border border-[#DED5C1]">
              <thead>
                <tr className="bg-[#F8F5EE]">
                  <th className="px-2.5 py-2 border border-[#DED5C1] text-left">ID</th>
                  <th className="px-2.5 py-2 border border-[#DED5C1] text-left">Intitulé</th>
                  <th className="px-2.5 py-2 border border-[#DED5C1] text-right">Arabe</th>
                  <th className="px-2.5 py-2 border border-[#DED5C1] text-right">Total</th>
                  <th className="px-2.5 py-2 border border-[#DED5C1] text-right">Reste</th>
                  <th className="px-2.5 py-2 border border-[#DED5C1] text-left">Élément</th>
                </tr>
              </thead>
              <tbody>
                {activeAnalyses.map((a) => (
                  <tr key={a.id}>
                    <td className="px-2.5 py-1.5 border border-[#DED5C1] font-mono-num">{a.id}</td>
                    <td className="px-2.5 py-1.5 border border-[#DED5C1]">{a.label}</td>
                    <td
                      dir="rtl"
                      className="px-2.5 py-1.5 border border-[#DED5C1] text-right font-arabic text-base font-bold text-[#073521]"
                    >
                      {a.arabicText}
                    </td>
                    <td className="px-2.5 py-1.5 border border-[#DED5C1] text-right font-mono-num font-semibold">
                      {formatNumberFr(a.total)}
                    </td>
                    <td className="px-2.5 py-1.5 border border-[#DED5C1] text-right font-mono-num">
                      {a.remainder}
                    </td>
                    <td className="px-2.5 py-1.5 border border-[#DED5C1]">{a.element.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer disclaimer */}
        <footer className="border-t border-[#D4C9B2] pt-4 text-[10px] leading-relaxed text-[#66736C] space-y-1">
          <p>
            <strong>Mention méthodologique :</strong> Les calculs numériques suivent strictement le
            référentiel Abjad maghrébin versionné ({activeVersion?.version || 'maghrebi-v1'}). Les
            correspondances associées (jours, couleurs, Zikr, aumônes) sont des interprétations
            traditionnelles communiquées dans ce cadre et ne constituent pas des conclusions
            scientifiques ni des obligations religieuses universelles.
          </p>
          <p>Sunu Poids Mystique — Document généré pour consultation et archivage.</p>
        </footer>
      </div>
    </div>
  );
};
