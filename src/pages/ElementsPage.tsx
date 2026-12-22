import React, { useState } from 'react';
import { Edit3, X } from 'lucide-react';
import type { ElementCorrespondence, RoleDefinition } from '../../shared/types.ts';
import { api, type ActiveSession } from '../services/api.ts';
import { ELEMENT_STYLES, formatDateFr, formatNumberFr } from '../utils/format.ts';
import { ElementIcon } from '../components/ElementIcon.tsx';

interface Props {
  session: ActiveSession;
  currentRole: RoleDefinition;
  elements: ElementCorrespondence[];
  onRefresh: () => Promise<void>;
}

export const ElementsPage: React.FC<Props> = ({
  session,
  currentRole,
  elements,
  onRefresh,
}) => {
  const [editing, setEditing] = useState<ElementCorrespondence | null>(null);
  const [form, setForm] = useState({
    day: '',
    colors: '',
    charities: '',
    zikrName: '',
    zikrArabic: '',
    zikrCount: '0',
    description: '',
    referenceNote: '',
    reason: '',
  });
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const openEdit = (el: ElementCorrespondence) => {
    setEditing(el);
    setForm({
      day: el.day,
      colors: el.colors.join(', '),
      charities: el.charities.join(', '),
      zikrName: el.zikrName,
      zikrArabic: el.zikrArabic,
      zikrCount: String(el.zikrCount),
      description: el.description,
      referenceNote: el.referenceNote,
      reason: '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFeedback(null);
    try {
      await api.updateElement(session, editing.code, {
        day: form.day.trim(),
        colors: form.colors
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        charities: form.charities
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        zikrName: form.zikrName.trim(),
        zikrArabic: form.zikrArabic.trim(),
        zikrCount: Number(form.zikrCount),
        description: form.description.trim(),
        referenceNote: form.referenceNote.trim(),
        reason: form.reason.trim() || `Mise à jour de la fiche ${editing.name}`,
      });
      await onRefresh();
      setEditing(null);
      setFeedback({ type: 'ok', text: `Fiche « ${editing.name} » mise à jour et journalisée.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  const sorted = [...elements].sort((a, b) => a.remainder - b.remainder);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
          Les quatre éléments et correspondances
        </h1>
        <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
          Fiches paramétrables associées au reste de la division euclidienne par quatre (R = 0, 1, 2
          ou 3). Seul le profil Seydina / Expert ou Super administrateur peut les modifier.
        </p>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {sorted.map((el) => {
          const style = ELEMENT_STYLES[el.code];
          return (
            <article
              key={el.code}
              className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4 border-b border-[#EAE2D1] dark:border-[#1B3127] pb-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 ${style.softBg} ${style.border} ${style.text}`}
                    >
                      <ElementIcon code={el.code} className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                        {el.name}
                      </h2>
                      <div className="text-xs text-[#66736C] dark:text-[#98A9A0] tabular-nums">
                        Reste {el.remainder} · {el.day} · {el.colors.join(' / ')}
                      </div>
                    </div>
                  </div>
                  <div dir="rtl" className="font-arabic text-2xl font-bold text-[#073521] dark:text-[#F5E4A8]">
                    {el.nameAr}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">Formule de Zikr</div>
                    <div className="font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                      {el.zikrName}
                    </div>
                    <div dir="rtl" className="font-arabic text-xl text-[#073521] dark:text-[#E5C976] text-right">
                      {el.zikrArabic}
                    </div>
                    <div className="font-mono-num text-xs text-[#55635B] dark:text-[#B8C5BE]">
                      {formatNumberFr(el.zikrCount)} répétitions
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                      Aumône communiquée
                    </div>
                    <ul className="space-y-1 text-sm text-[#14201A] dark:text-[#F0EDE4]">
                      {el.charities.map((c) => (
                        <li key={c}>· {c}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#55635B] dark:text-[#A9B9B0]">
                  {el.description}
                </p>
              </div>

              <div className="pt-4 border-t border-[#EAE2D1] dark:border-[#1B3127] flex items-center justify-between gap-3">
                <div className="text-[11px] text-[#6B7971] dark:text-[#8FA097]">
                  {el.version} · {el.validatedBy} · {formatDateFr(el.updatedAt)}
                </div>
                {currentRole.canEditElements && (
                  <button
                    type="button"
                    onClick={() => openEdit(el)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-3 py-1.5 text-xs font-medium hover:border-[#C9A23F] cursor-pointer shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Modifier</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <p className="text-xs text-[#66736C] dark:text-[#98A9A0]">
        Précision éthique : ces correspondances sont présentées comme des éléments culturels et
        spirituels propres à la méthode communiquée, et non comme des obligations religieuses
        universelles ni des conclusions scientifiques.
      </p>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-[#C9A23F]/40 bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-semibold">
                Modifier la fiche {editing.name} (reste {editing.remainder})
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-[#5E6C64] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Jour associé</label>
                <input
                  type="text"
                  required
                  value={form.day}
                  onChange={(e) => setForm({ ...form, day: e.target.value })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Couleurs (séparées par virgule)</label>
                <input
                  type="text"
                  required
                  value={form.colors}
                  onChange={(e) => setForm({ ...form, colors: e.target.value })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Formule de Zikr</label>
                <input
                  type="text"
                  required
                  value={form.zikrName}
                  onChange={(e) => setForm({ ...form, zikrName: e.target.value })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Nombre de répétitions</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={form.zikrCount}
                  onChange={(e) => setForm({ ...form, zikrCount: e.target.value })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 font-mono-num text-sm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Zikr en arabe</label>
              <input
                dir="rtl"
                type="text"
                value={form.zikrArabic}
                onChange={(e) => setForm({ ...form, zikrArabic: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 font-arabic text-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Aumônes (séparées par virgule)</label>
              <input
                type="text"
                required
                value={form.charities}
                onChange={(e) => setForm({ ...form, charities: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Motif de modification (audit)</label>
              <input
                type="text"
                required
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Ex. Confirmation reçue de Seydina Fall"
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2 text-xs font-medium cursor-pointer"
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
