import React, { useMemo, useState } from 'react';
import { BookOpen, Edit3, Plus, Search, X } from 'lucide-react';
import type {
  ArticleStatus,
  KnowledgeArticle,
  RoleDefinition,
} from '../../shared/types.ts';
import { api, type ActiveSession } from '../services/api.ts';
import { formatDateFr } from '../utils/format.ts';

interface Props {
  session: ActiveSession;
  currentRole: RoleDefinition;
  articles: KnowledgeArticle[];
  onRefresh: () => Promise<void>;
}

const CATEGORIES: KnowledgeArticle['category'][] = [
  'Méthode',
  'Abjad maghrébin',
  'Transcription',
  'Quatre éléments',
  'Gouvernance',
  'FAQ',
];

const STATUS_LABELS: Record<ArticleStatus, string> = {
  BROUILLON: 'Brouillon',
  EN_VALIDATION: 'En validation',
  PUBLIE: 'Publié',
  ARCHIVE: 'Archivé',
};

export const LibraryPage: React.FC<Props> = ({
  session,
  currentRole,
  articles,
  onRefresh,
}) => {
  const [category, setCategory] = useState<'ALL' | KnowledgeArticle['category']>('ALL');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<KnowledgeArticle | null>(articles[0] || null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    category: 'Méthode' as KnowledgeArticle['category'],
    author: session.userName,
    status: 'EN_VALIDATION' as ArticleStatus,
    summary: '',
    arabicExcerpt: '',
    content: '',
    references: '',
  });
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      if (category !== 'ALL' && a.category !== category) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q) ||
          a.content.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [articles, category, query]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      title: '',
      category: 'Méthode',
      author: session.userName,
      status: 'EN_VALIDATION',
      summary: '',
      arabicExcerpt: '',
      content: '',
      references: '',
    });
    setModalOpen(true);
  };

  const openEdit = (article: KnowledgeArticle) => {
    setEditingId(article.id);
    setForm({
      title: article.title,
      category: article.category,
      author: article.author,
      status: article.status,
      summary: article.summary,
      arabicExcerpt: article.arabicExcerpt || '',
      content: article.content,
      references: article.references.join('\n'),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const payload = {
      title: form.title,
      category: form.category,
      author: form.author,
      status: form.status,
      summary: form.summary,
      arabicExcerpt: form.arabicExcerpt || undefined,
      content: form.content,
      references: form.references
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean),
    };
    try {
      const saved = editingId
        ? await api.updateArticle(session, editingId, payload)
        : await api.createArticle(session, payload);
      await onRefresh();
      setSelected(saved);
      setModalOpen(false);
      setFeedback({ type: 'ok', text: `Document « ${saved.title} » enregistré.` });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            Bibliothèque des enseignements
          </h1>
          <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
            Documentation méthodologique, règles de transcription, gouvernance et explications
            versionnées.
          </p>
        </div>

        {currentRole.canManageLibrary && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] hover:bg-[#0B4B2F] dark:hover:bg-[#D9B44E] cursor-pointer self-start whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nouvel article</span>
          </button>
        )}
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

      {/* Search & Category filter */}
      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8981]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher dans la bibliothèque..."
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] pl-9 pr-3 py-2 text-sm text-[#14201A] dark:text-[#F0EDE4]"
          />
        </div>
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEADF] dark:bg-[#13261E]">
          <button
            type="button"
            onClick={() => setCategory('ALL')}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
              category === 'ALL'
                ? 'bg-[#FFFDF8] dark:bg-[#0B1913] text-[#073521] dark:text-[#F3DF9E]'
                : 'text-[#5C6962] dark:text-[#96A79E]'
            }`}
          >
            Tous
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                category === cat
                  ? 'bg-[#FFFDF8] dark:bg-[#0B1913] text-[#073521] dark:text-[#F3DF9E]'
                  : 'text-[#5C6962] dark:text-[#96A79E]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Master / Detail layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] divide-y divide-[#EAE2D1] dark:divide-[#1B3127] overflow-hidden">
          {filtered.map((art) => {
            const active = selected?.id === art.id;
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => setSelected(art)}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F5EEDB] dark:bg-[#172B22]'
                    : 'hover:bg-[#FAF6ED] dark:hover:bg-[#13251D]'
                }`}
              >
                <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                  {art.category} · {STATUS_LABELS[art.status]} · v{art.version}
                </div>
                <div className="mt-1 text-sm font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                  {art.title}
                </div>
                <p className="mt-1 text-xs text-[#5E6C64] dark:text-[#A3B4AB] line-clamp-2">
                  {art.summary}
                </p>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="p-8 text-center text-sm text-[#66736C] dark:text-[#98A9A0]">
              Aucun article dans cette catégorie.
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          {selected ? (
            <article className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#EAE2D1] dark:border-[#1B3127] pb-4">
                <div className="space-y-1">
                  <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                    {selected.category} · {STATUS_LABELS[selected.status]} · v{selected.version}
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                    {selected.title}
                  </h2>
                  <div className="text-xs text-[#6B7971] dark:text-[#8FA097]">
                    {selected.author} · Mis à jour le {formatDateFr(selected.updatedAt)}
                  </div>
                </div>
                {currentRole.canManageLibrary && (
                  <button
                    type="button"
                    onClick={() => openEdit(selected)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-3 py-1.5 text-xs font-medium hover:border-[#C9A23F] cursor-pointer shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Éditer</span>
                  </button>
                )}
              </div>

              {selected.arabicExcerpt && (
                <div
                  dir="rtl"
                  className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] bg-[#FBF6E8] dark:bg-[#13251D] px-5 py-4 text-center font-arabic text-2xl font-bold text-[#073521] dark:text-[#F5E4A8]"
                >
                  {selected.arabicExcerpt}
                </div>
              )}

              <div className="text-sm leading-relaxed text-[#2C3A33] dark:text-[#D1DBD5] whitespace-pre-line">
                {selected.content}
              </div>

              {selected.references.length > 0 && (
                <div className="pt-4 border-t border-[#EAE2D1] dark:border-[#1B3127]">
                  <div className="text-xs font-medium text-[#5E6C64] dark:text-[#98A9A0] mb-1.5">
                    Références documentaires
                  </div>
                  <ul className="space-y-1 text-xs text-[#55635B] dark:text-[#A9B9B0]">
                    {selected.references.map((ref) => (
                      <li key={ref}>· {ref}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D4C9B2] dark:border-[#244033] p-10 text-center space-y-2">
              <BookOpen className="w-7 h-7 mx-auto text-[#C9A23F]" />
              <div className="text-sm text-[#66736C] dark:text-[#98A9A0]">
                Sélectionnez un document pour le consulter.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#C9A23F]/40 bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-semibold">
                {editingId ? 'Modifier le document' : 'Nouvel article pédagogique'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Titre</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Catégorie</label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as KnowledgeArticle['category'] })
                  }
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Statut éditorial</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as ArticleStatus })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                >
                  {Object.entries(STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Auteur / Source</label>
                <input
                  type="text"
                  value={form.author}
                  onChange={(e) => setForm({ ...form, author: e.target.value })}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Résumé court</label>
              <input
                type="text"
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Extrait arabe (optionnel)</label>
              <input
                dir="rtl"
                type="text"
                value={form.arabicExcerpt}
                onChange={(e) => setForm({ ...form, arabicExcerpt: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 font-arabic text-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Contenu</label>
              <textarea
                rows={7}
                required
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Références (une par ligne)</label>
              <textarea
                rows={2}
                value={form.references}
                onChange={(e) => setForm({ ...form, references: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
