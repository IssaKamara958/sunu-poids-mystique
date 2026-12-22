import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  History,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { AbjadLetter, AbjadVersion, RoleDefinition } from '../../shared/types.ts';
import { api, type ActiveSession } from '../services/api.ts';
import { downloadCsv, formatDateTimeFr, formatNumberFr } from '../utils/format.ts';

interface Props {
  session: ActiveSession;
  currentRole: RoleDefinition;
  activeVersion: AbjadVersion | null;
  versions: AbjadVersion[];
  onRefresh: () => Promise<void>;
}

export const AbjadPage: React.FC<Props> = ({
  session,
  currentRole,
  activeVersion,
  versions,
  onRefresh,
}) => {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | 'maghrebi' | 'unites' | 'dizaines' | 'centaines' | 'milliers'>('all');
  const [compareMode, setCompareMode] = useState(true);
  const [editingLetter, setEditingLetter] = useState<AbjadLetter | null>(null);
  const [newVal, setNewVal] = useState('');
  const [newExplanation, setNewExplanation] = useState('');
  const [reason, setReason] = useState('');
  const [showVersions, setShowVersions] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const letters = activeVersion?.letters || [];

  const filtered = useMemo(() => {
    return letters.filter((l) => {
      if (group === 'maghrebi' && !l.isMaghrebiSpecific) return false;
      if (
        (group === 'unites' || group === 'dizaines' || group === 'centaines' || group === 'milliers') &&
        l.group !== group
      ) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          l.letter.includes(query.trim()) ||
          l.nameFr.toLowerCase().includes(q) ||
          l.transliteration.toLowerCase().includes(q) ||
          String(l.value).includes(q)
        );
      }
      return true;
    });
  }, [letters, group, query]);

  const handleSaveLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLetter) return;
    setFeedback(null);
    try {
      await api.updateAbjadLetter(session, editingLetter.letter, {
        value: Number(newVal),
        reason: reason.trim(),
        explanation: newExplanation.trim(),
      });
      await onRefresh();
      setEditingLetter(null);
      setFeedback({
        type: 'ok',
        text: `Nouvelle version du référentiel créée suite à la modification de « ${editingLetter.letter} ».`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handleRestore = async (versionId: string) => {
    setFeedback(null);
    try {
      await api.restoreAbjadVersion(session, versionId, `Restauration manuelle de ${versionId}`);
      await onRefresh();
      setFeedback({ type: 'ok', text: `Version ${versionId} restaurée comme référentiel actif.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `abjad-maghrebin-${activeVersion?.version || 'v1'}.csv`,
      ['Ordre', 'Lettre', 'Nom', 'Translittération', 'Valeur maghrébine', 'Valeur machriqi', 'Spécifique maghrébin', 'Explication'],
      letters.map((l) => [
        l.orderMaghrebi,
        l.letter,
        l.nameFr,
        l.transliteration,
        l.value,
        l.mashriqiValue,
        l.isMaghrebiSpecific ? 'Oui' : 'Non',
        l.explanation,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            Alphabet Abjad maghrébin
          </h1>
          <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
            28 lettres versionnées ({activeVersion?.version || 'maghrebi-v1'}) · Les 6 lettres
            distinctives du système maghrébin sont mises en évidence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={() => setShowVersions((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] px-3.5 py-2 text-xs font-medium text-[#14201A] dark:text-[#F0EDE4] hover:bg-[#F3ECDA] dark:hover:bg-[#162D23] cursor-pointer whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5" />
            <span>Versions ({versions.length})</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] px-3.5 py-2 text-xs font-medium text-[#14201A] dark:text-[#F0EDE4] hover:bg-[#F3ECDA] dark:hover:bg-[#162D23] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter CSV</span>
          </button>
        </div>
      </div>

      {/* Six Maghrébin letters highlight strip */}
      <section className="rounded-xl border border-[#C9A23F]/40 bg-[#FBF6E8] dark:bg-[#15241A] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-[#073521] dark:text-[#F3DF9E]">
            Les 6 lettres spécifiques du classement maghrébin
          </h2>
          <label className="inline-flex items-center gap-2 text-xs text-[#55635B] dark:text-[#B8C5BE] cursor-pointer">
            <input
              type="checkbox"
              checked={compareMode}
              onChange={(e) => setCompareMode(e.target.checked)}
              className="rounded border-[#C9A23F]"
            />
            <span>Afficher la comparaison machriqi</span>
          </label>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3" dir="rtl">
          {letters
            .filter((l) => l.isMaghrebiSpecific)
            .map((l) => (
              <div
                key={l.letter}
                className="rounded-lg border border-[#C9A23F]/40 bg-[#FFFDF8] dark:bg-[#0E1D16] p-3 text-center"
                dir="ltr"
              >
                <div className="font-arabic text-3xl font-bold text-[#073521] dark:text-[#F5E4A8]">
                  {l.letter}
                </div>
                <div className="text-xs font-medium text-[#44524B] dark:text-[#C4CFC8]">
                  {l.nameFr}
                </div>
                <div className="mt-1 font-mono-num text-base font-semibold text-[#073521] dark:text-[#E5C976]">
                  {formatNumberFr(l.value)}
                </div>
                {compareMode && (
                  <div className="font-mono-num text-[10px] text-[#7A6B4A] dark:text-[#98A9A0]">
                    Machriqi : {formatNumberFr(l.mashriqiValue)}
                  </div>
                )}
              </div>
            ))}
        </div>
      </section>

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

      {/* Version History panel */}
      {showVersions && (
        <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Historique des versions du référentiel</h2>
            <button
              type="button"
              onClick={() => setShowVersions(false)}
              className="text-xs text-[#66736C] hover:underline cursor-pointer"
            >
              Fermer
            </button>
          </div>
          <div className="divide-y divide-[#EAE2D1] dark:divide-[#1B3127]">
            {versions.map((v) => (
              <div key={v.version} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium text-[#14201A] dark:text-[#F0EDE4]">
                    <span className="font-mono-num">{v.version}</span>
                    {v.isActive && (
                      <span className="ml-2 text-xs text-[#166534] dark:text-[#4ADE80]">
                        · Active
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                    {v.note} · {v.createdBy} · {formatDateTimeFr(v.createdAt)}
                  </div>
                </div>
                {!v.isActive && currentRole.canEditAbjad && (
                  <button
                    type="button"
                    onClick={() => void handleRestore(v.version)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-3 py-1.5 text-xs font-medium hover:bg-[#EFEADF] dark:hover:bg-[#162D23] cursor-pointer self-start"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurer</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search and filter bar */}
      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8981]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une lettre, un nom ou une valeur..."
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] pl-9 pr-3 py-2 text-sm text-[#14201A] dark:text-[#F0EDE4] focus:outline-none focus:ring-2 focus:ring-[#C9A23F]"
          />
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEADF] dark:bg-[#13261E]">
          {[
            { id: 'all', label: '28 lettres' },
            { id: 'maghrebi', label: '6 maghrébines' },
            { id: 'unites', label: '1–9' },
            { id: 'dizaines', label: '10–90' },
            { id: 'centaines', label: '100–900' },
            { id: 'milliers', label: '1 000' },
          ].map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id as typeof group)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                group === g.id
                  ? 'bg-[#FFFDF8] dark:bg-[#0B1913] text-[#073521] dark:text-[#F3DF9E]'
                  : 'text-[#5C6962] dark:text-[#96A79E] hover:text-[#14201A] dark:hover:text-[#F0EDE4]'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Letters Table */}
      <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-xs text-[#5E6C64] dark:text-[#94A59C]">
                <th className="px-5 py-3 font-medium">N°</th>
                <th className="px-4 py-3 font-medium text-center">Lettre</th>
                <th className="px-4 py-3 font-medium">Nom</th>
                <th className="px-4 py-3 font-medium text-right">Maghrébin</th>
                {compareMode && (
                  <th className="px-4 py-3 font-medium text-right">Machriqi</th>
                )}
                <th className="px-4 py-3 font-medium">Notes méthodologiques</th>
                {currentRole.canEditAbjad && (
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
              {filtered.map((l) => {
                const diff = l.value !== l.mashriqiValue;
                return (
                  <tr
                    key={l.letter}
                    className={
                      l.isMaghrebiSpecific
                        ? 'bg-[#FBF6E8]/60 dark:bg-[#19281B]/60 hover:bg-[#F5ECD4]/70 dark:hover:bg-[#1F3122]'
                        : 'hover:bg-[#F7F2E7] dark:hover:bg-[#13261E]'
                    }
                  >
                    <td className="px-5 py-2.5 font-mono-num text-xs text-[#6B7971] dark:text-[#8FA097]">
                      {l.orderMaghrebi}
                    </td>
                    <td
                      dir="rtl"
                      className="px-4 py-2.5 text-center font-arabic text-2xl font-bold text-[#073521] dark:text-[#F5E4A8]"
                    >
                      {l.letter}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="font-medium text-[#14201A] dark:text-[#F0EDE4]">
                        {l.nameFr}
                      </div>
                      <div className="text-[11px] text-[#6B7971] dark:text-[#8FA097]">
                        {l.transliteration}
                        {l.isMaghrebiSpecific ? ' · Spécifique maghrébin' : ''}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono-num text-base font-semibold text-[#073521] dark:text-[#E5C976]">
                      {formatNumberFr(l.value)}
                    </td>
                    {compareMode && (
                      <td
                        className={`px-4 py-2.5 text-right font-mono-num text-sm ${
                          diff
                            ? 'text-[#B45309] dark:text-[#FBBF24] font-medium'
                            : 'text-[#6B7971] dark:text-[#8FA097]'
                        }`}
                      >
                        {formatNumberFr(l.mashriqiValue)}
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-xs text-[#55635B] dark:text-[#B4C1BA] max-w-md">
                      {l.explanation}
                    </td>
                    {currentRole.canEditAbjad && (
                      <td className="px-5 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLetter(l);
                            setNewVal(String(l.value));
                            setNewExplanation(l.explanation);
                            setReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D4C9B2] dark:border-[#244033] px-2.5 py-1.5 text-xs font-medium text-[#14201A] dark:text-[#F0EDE4] hover:border-[#C9A23F] cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Modifier</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit modal (authorized roles only) */}
      {editingLetter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSaveLetter}
            className="w-full max-w-md rounded-xl border border-[#C9A23F]/40 bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold">
                  Modifier la lettre {editingLetter.nameFr}
                </h3>
                <p className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                  Crée une nouvelle version du référentiel sans altérer les analyses historiques.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLetter(null)}
                className="p-1 text-[#5E6C64] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center font-arabic text-5xl font-bold text-[#073521] dark:text-[#F5E4A8]">
              {editingLetter.letter}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium">Nouvelle valeur numérique</label>
              <input
                type="number"
                required
                min={1}
                max={100000}
                value={newVal}
                onChange={(e) => setNewVal(e.target.value)}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 font-mono-num text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium">Explication documentaire</label>
              <textarea
                rows={3}
                value={newExplanation}
                onChange={(e) => setNewExplanation(e.target.value)}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium">Motif obligatoire (journal d’audit)</label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex. Correction validée par Seydina Fall"
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingLetter(null)}
                className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
              >
                Publier nouvelle version
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
