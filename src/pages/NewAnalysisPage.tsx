import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Calculator,
  Check,
  Columns2,
  FileText,
  Keyboard,
  Languages,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  calculateAbjad,
  type NormalizationOptions,
  type TranscriptionProposal,
} from '../../shared/abjadEngine.ts';
import type {
  AbjadCalculationResult,
  AbjadVersion,
  AnalysisRecord,
  ElementCorrespondence,
  RoleDefinition,
} from '../../shared/types.ts';
import { api, type ActiveSession } from '../services/api.ts';
import { ELEMENT_STYLES, formatNumberFr } from '../utils/format.ts';
import { ElementIcon } from '../components/ElementIcon.tsx';

interface Props {
  session: ActiveSession;
  currentRole: RoleDefinition;
  activeVersion: AbjadVersion | null;
  elements: ElementCorrespondence[];
  initialArabic?: string;
  initialName?: string;
  onSaved: (record: AnalysisRecord) => void;
  onOpenReport: (record: AnalysisRecord) => void;
}

type CalcPayload = AbjadCalculationResult & {
  element: ElementCorrespondence;
  systemMode: 'maghrebi' | 'mashriqi';
};

export const NewAnalysisPage: React.FC<Props> = ({
  session,
  currentRole,
  activeVersion,
  elements,
  initialArabic = 'نور',
  initialName = 'Nour',
  onSaved,
  onOpenReport,
}) => {
  const [tab, setTab] = useState<'single' | 'compare'>('single');
  const [originalName, setOriginalName] = useState(initialName);
  const [label, setLabel] = useState('');
  const [arabicText, setArabicText] = useState(initialArabic);
  const [notes, setNotes] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [options, setOptions] = useState<NormalizationOptions>({
    normalizeAlifVariants: true,
    normalizeTaMarbuta: true,
    normalizeAlifMaqsura: true,
    stripTashkil: true,
    ignoreStandaloneHamza: true,
  });

  const [proposal, setProposal] = useState<TranscriptionProposal | null>(null);
  const [transcriptionMethod, setTranscriptionMethod] = useState('Saisie arabe directe');
  const [calcResult, setCalcResult] = useState<CalcPayload | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedRecord, setSavedRecord] = useState<AnalysisRecord | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Comparator state
  const [compareItems, setCompareItems] = useState<{ id: number; label: string; arabic: string }[]>([
    { id: 1, label: 'Fatima (ta marbuta)', arabic: 'فاطمة' },
    { id: 2, label: 'Fatou (phonétique)', arabic: 'فاتو' },
    { id: 3, label: 'Shams (maghrébin)', arabic: 'شمس' },
  ]);
  const [compareResults, setCompareResults] = useState<
    { id: number; label: string; arabic: string; result?: CalcPayload; error?: string }[]
  >([]);

  // Sync when quick test clicked from Dashboard
  useEffect(() => {
    setArabicText(initialArabic);
    setOriginalName(initialName);
    setSavedRecord(null);
    setSaveMessage(null);
    if (initialArabic.trim()) {
      void runCalculation(initialArabic);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialArabic, initialName]);

  const runCalculation = async (textOverride?: string) => {
    const target = (textOverride ?? arabicText).trim();
    setCalcError(null);
    setSaveMessage(null);
    setSavedRecord(null);
    if (!target) {
      setCalcResult(null);
      setCalcError('Veuillez saisir un mot ou un nom en arabe.');
      return;
    }
    setIsCalculating(true);
    try {
      const res = await api.calculate(session, {
        arabicText: target,
        options,
        systemMode: 'maghrebi',
      });
      setCalcResult(res);
    } catch (err) {
      // Offline fallback to the exact same pure Abjad engine
      if (!navigator.onLine && activeVersion) {
        try {
          const local = calculateAbjad(target, activeVersion.letters, activeVersion.version, options);
          const elem = elements.find((e) => e.code === local.elementCode) || elements[0];
          setCalcResult({ ...local, element: elem, systemMode: 'maghrebi' });
          return;
        } catch (localErr) {
          setCalcError((localErr as Error).message);
          setCalcResult(null);
          return;
        }
      }
      setCalcError((err as Error).message);
      setCalcResult(null);
    } finally {
      setIsCalculating(false);
    }
  };

  const handlePropose = async () => {
    if (!originalName.trim()) {
      setCalcError('Saisissez d’abord un prénom ou un nom en lettres latines.');
      return;
    }
    setCalcError(null);
    try {
      const res = await api.proposeTranscription(session, originalName);
      setProposal(res);
      if (res.primary) {
        setArabicText(res.primary);
        setTranscriptionMethod(
          res.source === 'dictionnaire'
            ? 'Proposition lexique (à valider)'
            : 'Approximation phonétique (à vérifier)'
        );
        void runCalculation(res.primary);
      }
    } catch (err) {
      setCalcError((err as Error).message);
    }
  };

  const handleSave = async () => {
    if (!calcResult) return;
    if (!currentRole.canCreateAnalysis) {
      setCalcError('Le rôle Lecteur ne peut pas enregistrer de nouvelles analyses.');
      return;
    }
    setIsSaving(true);
    setCalcError(null);
    try {
      const record = await api.createAnalysis(session, {
        label: label.trim() || originalName.trim() || calcResult.originalText,
        originalName: originalName.trim() || calcResult.originalText,
        arabicText: calcResult.originalText,
        transcriptionMethod,
        transcriptionStatus:
          transcriptionMethod === 'Saisie arabe directe' ? 'SAISIE_DIRECTE' : 'PROPOSEE',
        notes,
        options,
      });
      setSavedRecord(record);
      setSaveMessage(`Analyse enregistrée sous la référence ${record.id}.`);
      onSaved(record);
    } catch (err) {
      setCalcError((err as Error).message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunCompare = () => {
    if (!activeVersion) return;
    const out = compareItems.map((item) => {
      if (!item.arabic.trim()) {
        return { ...item, error: 'Texte vide' };
      }
      try {
        const res = calculateAbjad(
          item.arabic,
          activeVersion.letters,
          activeVersion.version,
          options
        );
        const element = elements.find((e) => e.code === res.elementCode) || elements[0];
        return { ...item, result: { ...res, element, systemMode: 'maghrebi' as const } };
      } catch (err) {
        return { ...item, error: (err as Error).message };
      }
    });
    setCompareResults(out);
  };

  useEffect(() => {
    if (tab === 'compare' && activeVersion) {
      handleRunCompare();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, activeVersion]);

  const arabicLetters = activeVersion?.letters || [];
  const elemStyle = calcResult ? ELEMENT_STYLES[calcResult.element.code] : null;

  return (
    <div className="space-y-6">
      {/* Page header + mode tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
            Nouvelle analyse Abjad
          </h1>
          <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
            Calcul serveur sur le référentiel maghrébin actif ({activeVersion?.version || 'maghrebi-v1'})
            avec trace complète de normalisation.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFEADF] dark:bg-[#13261E] border border-[#DDD3BE] dark:border-[#1E352A] self-start">
          <button
            type="button"
            onClick={() => setTab('single')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'single'
                ? 'bg-[#FFFDF8] dark:bg-[#0B1913] text-[#073521] dark:text-[#F3DF9E]'
                : 'text-[#55635B] dark:text-[#98A9A0] hover:text-[#14201A] dark:hover:text-[#F0EDE4]'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Calcul individuel</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('compare')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'compare'
                ? 'bg-[#FFFDF8] dark:bg-[#0B1913] text-[#073521] dark:text-[#F3DF9E]'
                : 'text-[#55635B] dark:text-[#98A9A0] hover:text-[#14201A] dark:hover:text-[#F0EDE4]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Comparateur de graphies</span>
          </button>
        </div>
      </div>

      {tab === 'single' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Input Column */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-5">
              {/* Step 1: Original name & transcription proposal */}
              <div className="space-y-2">
                <label
                  htmlFor="orig-name"
                  className="block text-xs font-medium text-[#44524B] dark:text-[#B8C5BE]"
                >
                  1. Prénom, nom ou mot d’origine (optionnel)
                </label>
                <div className="flex gap-2">
                  <input
                    id="orig-name"
                    type="text"
                    value={originalName}
                    onChange={(e) => setOriginalName(e.target.value)}
                    placeholder="Ex. Fatou, Moussa, Amadou, Seydina..."
                    className="flex-1 min-w-0 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3.5 py-2.5 text-sm text-[#14201A] dark:text-[#F0EDE4] focus:outline-none focus:ring-2 focus:ring-[#C9A23F]"
                  />
                  <button
                    type="button"
                    onClick={handlePropose}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A23F]/50 bg-[#FBF6E8] dark:bg-[#1A2D21] px-3 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] hover:bg-[#F3E8C8] dark:hover:bg-[#233D2D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Proposer une transcription arabe"
                  >
                    <Languages className="w-3.5 h-3.5" />
                    <span>Transcrire</span>
                  </button>
                </div>

                {proposal && proposal.variants.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                      {proposal.note}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {proposal.variants.map((v) => (
                        <button
                          key={v.arabic}
                          type="button"
                          onClick={() => {
                            setArabicText(v.arabic);
                            setTranscriptionMethod(`Variante sélectionnée (${v.note})`);
                            void runCalculation(v.arabic);
                          }}
                          className={`rounded-lg border px-3 py-1.5 text-right transition-colors cursor-pointer ${
                            arabicText === v.arabic
                              ? 'border-[#073521] bg-[#073521]/8 dark:border-[#C9A23F] dark:bg-[#C9A23F]/15'
                              : 'border-[#DDD3BE] dark:border-[#244033] hover:border-[#C9A23F]'
                          }`}
                        >
                          <div dir="rtl" className="font-arabic text-lg font-bold text-[#073521] dark:text-[#F3DF9E]">
                            {v.arabic}
                          </div>
                          <div className="text-[10px] text-[#66736C] dark:text-[#98A9A0]">
                            {v.note}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2: Arabic Text */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="arabic-input"
                    className="block text-xs font-medium text-[#44524B] dark:text-[#B8C5BE]"
                  >
                    2. Transcription arabe à calculer
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowKeyboard((s) => !s)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#073521] dark:text-[#E5C976] hover:underline cursor-pointer"
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    <span>{showKeyboard ? 'Masquer clavier' : 'Clavier arabe'}</span>
                  </button>
                </div>

                <input
                  id="arabic-input"
                  dir="rtl"
                  type="text"
                  value={arabicText}
                  onChange={(e) => {
                    setArabicText(e.target.value);
                    setTranscriptionMethod('Saisie arabe directe');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void runCalculation();
                    }
                  }}
                  placeholder="أدخل الاسم أو الكلمة بالعربية"
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-4 py-3 font-arabic text-3xl font-bold text-[#073521] dark:text-[#F5E4A8] focus:outline-none focus:ring-2 focus:ring-[#C9A23F]"
                />

                {/* Collapsible 28-letter Arabic keypad */}
                {showKeyboard && (
                  <div className="pt-2 rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] bg-[#FBF8F1] dark:bg-[#0A1712] p-3">
                    <div className="grid grid-cols-7 gap-1.5" dir="rtl">
                      {arabicLetters.map((ltr) => (
                        <button
                          key={ltr.letter}
                          type="button"
                          onClick={() => {
                            setArabicText((prev) => prev + ltr.letter);
                            setTranscriptionMethod('Saisie au clavier arabe intégré');
                          }}
                          className="rounded-md border border-[#DED5C1] dark:border-[#233B2F] bg-[#FFFDF8] dark:bg-[#12241C] py-1.5 hover:border-[#C9A23F] hover:bg-[#F5EBD0] dark:hover:bg-[#1B3529] transition-colors cursor-pointer"
                          title={`${ltr.nameFr} (${ltr.value})`}
                        >
                          <div className="font-arabic text-lg font-bold leading-none text-[#14201A] dark:text-[#F0EDE4]">
                            {ltr.letter}
                          </div>
                          <div className="font-mono-num text-[9px] text-[#6B7971] dark:text-[#8FA097] mt-0.5">
                            {ltr.value}
                          </div>
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setArabicText((prev) => prev + ' ')}
                        className="flex-1 rounded-md border border-[#DED5C1] dark:border-[#233B2F] py-1.5 text-xs text-[#44524B] dark:text-[#B8C5BE] hover:bg-[#EFEADF] dark:hover:bg-[#172B22] cursor-pointer"
                      >
                        Espace
                      </button>
                      <button
                        type="button"
                        onClick={() => setArabicText((prev) => prev.slice(0, -1))}
                        className="rounded-md border border-[#DED5C1] dark:border-[#233B2F] px-3 py-1.5 text-xs text-[#44524B] dark:text-[#B8C5BE] hover:bg-[#EFEADF] dark:hover:bg-[#172B22] cursor-pointer"
                      >
                        Effacer 1
                      </button>
                      <button
                        type="button"
                        onClick={() => setArabicText('')}
                        className="rounded-md border border-[#DED5C1] dark:border-[#233B2F] px-3 py-1.5 text-xs text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEE2E2]/50 dark:hover:bg-[#7F1D1D]/20 cursor-pointer"
                      >
                        Vider
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Quick sample buttons */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[#66736C] dark:text-[#8FA097] mr-1">Exemples :</span>
                {['نور', 'باب', 'علي', 'كتاب', 'شمس', 'فَاطِمَة'].map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => {
                      setArabicText(word);
                      setOriginalName(word);
                      setTranscriptionMethod('Exemple pédagogique');
                      void runCalculation(word);
                    }}
                    className="rounded-md border border-[#E0D6C1] dark:border-[#233B2F] bg-[#F8F5EE] dark:bg-[#0D1C16] px-2.5 py-1 font-arabic text-base text-[#073521] dark:text-[#E5C976] hover:border-[#C9A23F] cursor-pointer"
                  >
                    {word}
                  </button>
                ))}
              </div>

              {/* Normalization Rules accordion */}
              <div className="border-t border-[#EAE2D1] dark:border-[#1B3127] pt-4">
                <button
                  type="button"
                  onClick={() => setShowRules((s) => !s)}
                  className="text-xs font-medium text-[#526058] dark:text-[#A3B4AB] hover:text-[#073521] dark:hover:text-[#F3DF9E] cursor-pointer"
                >
                  {showRules
                    ? 'Masquer les règles de normalisation'
                    : 'Configurer les règles de normalisation'}
                </button>
                {showRules && (
                  <div className="mt-3 space-y-2 text-xs text-[#3E4C44] dark:text-[#C0CCC5]">
                    {[
                      {
                        key: 'normalizeAlifVariants',
                        label: 'Convertir أ، إ، آ، ٱ vers ا (valeur 1)',
                      },
                      {
                        key: 'normalizeTaMarbuta',
                        label: 'Convertir ta marbuta (ة) vers ت (valeur 400)',
                      },
                      {
                        key: 'normalizeAlifMaqsura',
                        label: 'Convertir alif maqsura (ى) vers ي (valeur 10)',
                      },
                      {
                        key: 'stripTashkil',
                        label: 'Ignorer voyelles et diacritiques (tashkil)',
                      },
                      {
                        key: 'ignoreStandaloneHamza',
                        label: 'Exclure la hamza isolée (ء) du calcul',
                      },
                    ].map((opt) => (
                      <label key={opt.key} className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(options[opt.key as keyof NormalizationOptions])}
                          onChange={(e) =>
                            setOptions((prev) => ({
                              ...prev,
                              [opt.key]: e.target.checked,
                            }))
                          }
                          className="rounded border-[#C9A23F] text-[#073521] focus:ring-[#C9A23F]"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Calculate button */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void runCalculation()}
                  disabled={isCalculating}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-5 py-2.5 text-sm font-medium text-[#F8F5EE] dark:text-[#072417] hover:bg-[#0B4B2F] dark:hover:bg-[#D9B44E] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Calculator className="w-4 h-4" />
                  <span>{isCalculating ? 'Calcul...' : 'Calculer le poids'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOriginalName('');
                    setArabicText('');
                    setLabel('');
                    setNotes('');
                    setProposal(null);
                    setCalcResult(null);
                    setCalcError(null);
                    setSavedRecord(null);
                    setSaveMessage(null);
                  }}
                  className="inline-flex items-center justify-center h-10 w-10 rounded-lg border border-[#D4C9B2] dark:border-[#244033] text-[#4D5C54] dark:text-[#A9B9B0] hover:bg-[#EFEADF] dark:hover:bg-[#162B22] cursor-pointer"
                  aria-label="Réinitialiser"
                  title="Réinitialiser le formulaire"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {calcError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#3A1212] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{calcError}</span>
                </div>
              )}
            </div>

            {/* Save Form (only when calculation ready) */}
            {calcResult && (
              <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 space-y-3">
                <div className="text-xs font-medium text-[#44524B] dark:text-[#B8C5BE]">
                  Enregistrer dans l’historique
                </div>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={`Intitulé (ex. Analyse de ${originalName || calcResult.originalText})`}
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm text-[#14201A] dark:text-[#F0EDE4] focus:outline-none focus:ring-2 focus:ring-[#C9A23F]"
                />
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observations ou contexte (optionnel)"
                  className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm text-[#14201A] dark:text-[#F0EDE4] focus:outline-none focus:ring-2 focus:ring-[#C9A23F]"
                />
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={isSaving || !currentRole.canCreateAnalysis}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#073521] dark:border-[#C9A23F] px-4 py-2 text-sm font-medium text-[#073521] dark:text-[#F3DF9E] hover:bg-[#073521] hover:text-[#F8F5EE] dark:hover:bg-[#C9A23F] dark:hover:text-[#072417] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <BookmarkCheck className="w-4 h-4" />
                  <span>{isSaving ? 'Enregistrement...' : 'Sauvegarder l’analyse'}</span>
                </button>
                {!currentRole.canCreateAnalysis && (
                  <p className="text-[11px] leading-relaxed text-[#66736C] dark:text-[#98A9A0]">
                    L’enregistrement dans l’historique officiel est réservé à l’espace privé de
                    Seydina Fall. Pour obtenir une étude personnalisée validée, passez par la
                    rubrique Souscriptions.
                  </p>
                )}
                {saveMessage && (
                  <div className="flex items-center justify-between gap-2 text-xs text-[#166534] dark:text-[#4ADE80]">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      {saveMessage}
                    </span>
                    {savedRecord && (
                      <button
                        type="button"
                        onClick={() => onOpenReport(savedRecord)}
                        className="inline-flex items-center gap-1 font-medium underline cursor-pointer shrink-0"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Rapport A4
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Result Column */}
          <div className="lg:col-span-7 space-y-5">
            {calcResult && elemStyle ? (
              <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
                {/* Summary Header */}
                <div className="p-6 border-b border-[#EAE2D1] dark:border-[#1B3127] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="space-y-1">
                    <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                      Résultat du calcul · {calcResult.abjadVersion}
                    </div>
                    <div className="flex items-baseline gap-4 flex-wrap">
                      <span
                        dir="rtl"
                        className="font-arabic text-4xl font-bold text-[#073521] dark:text-[#F5E4A8]"
                      >
                        {calcResult.originalText}
                      </span>
                      {originalName && originalName !== calcResult.originalText && (
                        <span className="text-sm text-[#5E6C64] dark:text-[#98A9A0]">
                          {originalName}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#66736C] dark:text-[#8FA097]">
                      {transcriptionMethod}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                        Poids total
                      </div>
                      <div className="font-mono-num text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                        {formatNumberFr(calcResult.total)}
                      </div>
                    </div>
                    <div
                      className={`rounded-xl border px-4 py-2.5 flex items-center gap-2.5 ${elemStyle.softBg} ${elemStyle.border}`}
                    >
                      <span className={elemStyle.text}>
                        <ElementIcon code={calcResult.element.code} className="w-6 h-6" />
                      </span>
                      <div>
                        <div className={`text-sm font-semibold ${elemStyle.text}`}>
                          {calcResult.element.name}
                        </div>
                        <div className="font-mono-num text-[11px] text-[#55635B] dark:text-[#B8C5BE]">
                          Reste {calcResult.remainder}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Euclidean Formula */}
                <div className="px-6 py-4 bg-[#F7F3EA] dark:bg-[#0B1712] border-b border-[#EAE2D1] dark:border-[#1B3127]">
                  <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                    Division euclidienne (S = 4Q + R)
                  </div>
                  <div className="mt-1 font-mono-num text-sm text-[#14201A] dark:text-[#F0EDE4] break-words">
                    {calcResult.formulaText}
                  </div>
                </div>

                {/* Letter Breakdown Table */}
                <div className="p-6 space-y-5">
                  <div>
                    <div className="text-xs font-medium text-[#44524B] dark:text-[#B8C5BE] mb-3">
                      Décomposition lettre par lettre ({calcResult.letters.length})
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5" dir="rtl">
                      {calcResult.letters.map((l) => (
                        <div
                          key={`${l.index}-${l.letter}`}
                          className={`rounded-lg border p-2.5 text-center ${
                            l.isMaghrebiSpecific
                              ? 'border-[#C9A23F]/60 bg-[#FBF6E8] dark:bg-[#1D2B1E]'
                              : 'border-[#E5DCC7] dark:border-[#1E352A] bg-[#F8F5EE] dark:bg-[#0B1813]'
                          }`}
                        >
                          <div className="font-arabic text-2xl font-bold text-[#073521] dark:text-[#F5E4A8]">
                            {l.letter}
                          </div>
                          <div className="font-mono-num text-sm font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                            {formatNumberFr(l.value)}
                          </div>
                          <div className="text-[10px] text-[#66736C] dark:text-[#98A9A0]" dir="ltr">
                            {l.nameFr}
                            {l.isMaghrebiSpecific ? ' · M' : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                    {calcResult.letters.some((l) => l.isMaghrebiSpecific) && (
                      <div className="mt-2 text-[11px] text-[#8A6D22] dark:text-[#E5C976]">
                        Les cases dorées (« M ») correspondent aux valeurs spécifiques du système
                        Abjad maghrébin.
                      </div>
                    )}
                  </div>

                  {/* Normalization Steps */}
                  {calcResult.normalizationSteps.length > 0 && (
                    <div className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] bg-[#FBF8F1] dark:bg-[#0B1813] p-4 space-y-2">
                      <div className="text-xs font-medium text-[#44524B] dark:text-[#B8C5BE]">
                        Transformations appliquées (aucune suppression silencieuse)
                      </div>
                      <ul className="space-y-1 text-xs text-[#55635B] dark:text-[#A9B9B0]">
                        {calcResult.normalizationSteps.map((s, idx) => (
                          <li key={idx} className="flex items-center gap-2 flex-wrap">
                            <span dir="rtl" className="font-arabic font-bold text-base text-[#073521] dark:text-[#E5C976]">
                              {s.original}
                            </span>
                            <span>→</span>
                            <span className="font-medium text-[#14201A] dark:text-[#F0EDE4]">
                              {s.normalized}
                            </span>
                            <span className="text-[#6B7971] dark:text-[#8FA097]">
                              ({s.rule} × {s.count})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Traditional Correspondences */}
                  <div className="border-t border-[#EAE2D1] dark:border-[#1B3127] pt-5 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-base font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                        Correspondances traditionnelles — {calcResult.element.name}
                      </h3>
                      <span dir="rtl" className="font-arabic text-xl text-[#073521] dark:text-[#E5C976]">
                        {calcResult.element.nameAr}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div className="space-y-1">
                        <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">Jour associé</div>
                        <div className="font-medium text-[#14201A] dark:text-[#F0EDE4]">
                          {calcResult.element.day}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">Couleurs</div>
                        <div className="font-medium text-[#14201A] dark:text-[#F0EDE4]">
                          {calcResult.element.colors.join(' / ')}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">Formule de Zikr</div>
                        <div className="font-medium text-[#14201A] dark:text-[#F0EDE4] flex items-center gap-2 flex-wrap">
                          <span>{calcResult.element.zikrName}</span>
                          <span className="text-[#8E9892]">·</span>
                          <span className="font-mono-num">
                            {formatNumberFr(calcResult.element.zikrCount)} répétitions
                          </span>
                        </div>
                        <div dir="rtl" className="font-arabic text-lg text-[#073521] dark:text-[#E5C976] text-right">
                          {calcResult.element.zikrArabic}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                          Aumône communiquée
                        </div>
                        <div className="font-medium text-[#14201A] dark:text-[#F0EDE4]">
                          {calcResult.element.charities.join(', ')}
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] leading-relaxed text-[#66736C] dark:text-[#8FA097] pt-2 border-t border-[#EFE8DA] dark:border-[#182B23]">
                      Avertissement : ces correspondances relèvent de la tradition culturelle et
                      spirituelle enseignée par Seydina Fall ({calcResult.element.version}). Elles ne
                      constituent pas des vérités scientifiques ni des obligations religieuses
                      universelles.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#D4C9B2] dark:border-[#244033] bg-[#FFFDF8] dark:bg-[#0F1F18] p-10 text-center space-y-2">
                <Calculator className="w-8 h-8 mx-auto text-[#C9A23F]" />
                <div className="font-display text-lg font-medium text-[#14201A] dark:text-[#F0EDE4]">
                  En attente d’une saisie arabe
                </div>
                <p className="text-sm text-[#66736C] dark:text-[#98A9A0] max-w-md mx-auto">
                  Entrez un nom en arabe ou utilisez l’outil de transcription à gauche, puis cliquez
                  sur « Calculer le poids ».
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Comparator Tab */
        <div className="space-y-6">
          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                  Comparateur de transcriptions arabes
                </h2>
                <p className="text-xs text-[#5E6C64] dark:text-[#98A9A0]">
                  Comparez plusieurs graphies d’un même nom pour visualiser l’impact sur la somme et
                  l’élément.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCompareItems((prev) => [
                      ...prev,
                      { id: Date.now(), label: `Variante ${prev.length + 1}`, arabic: '' },
                    ]);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-3 py-2 text-xs font-medium text-[#14201A] dark:text-[#F0EDE4] hover:bg-[#EFEADF] dark:hover:bg-[#172B22] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter une ligne</span>
                </button>
                <button
                  type="button"
                  onClick={handleRunCompare}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] hover:bg-[#0B4B2F] dark:hover:bg-[#D9B44E] cursor-pointer"
                >
                  <span>Comparer</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {compareItems.map((item) => (
                <div key={item.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      setCompareItems((prev) =>
                        prev.map((row) =>
                          row.id === item.id ? { ...row, label: e.target.value } : row
                        )
                      )
                    }
                    placeholder="Libellé de la variante"
                    className="sm:col-span-5 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm text-[#14201A] dark:text-[#F0EDE4]"
                  />
                  <input
                    dir="rtl"
                    type="text"
                    value={item.arabic}
                    onChange={(e) =>
                      setCompareItems((prev) =>
                        prev.map((row) =>
                          row.id === item.id ? { ...row, arabic: e.target.value } : row
                        )
                      )
                    }
                    placeholder="الكلمة"
                    className="sm:col-span-6 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-1.5 font-arabic text-2xl text-[#073521] dark:text-[#F5E4A8]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCompareItems((prev) => prev.filter((row) => row.id !== item.id))
                    }
                    disabled={compareItems.length <= 1}
                    className="sm:col-span-1 inline-flex items-center justify-center h-9 rounded-lg border border-[#D4C9B2] dark:border-[#244033] text-[#66736C] hover:text-[#B91C1C] disabled:opacity-30 cursor-pointer"
                    aria-label="Supprimer cette ligne"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-xs text-[#5E6C64] dark:text-[#94A59C]">
                    <th className="px-6 py-3 font-medium">Variante</th>
                    <th className="px-4 py-3 font-medium text-right">Graphie arabe</th>
                    <th className="px-4 py-3 font-medium">Décomposition</th>
                    <th className="px-4 py-3 font-medium text-right">Total</th>
                    <th className="px-4 py-3 font-medium text-right">Reste</th>
                    <th className="px-6 py-3 font-medium">Élément</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
                  {compareResults.map((row) => {
                    const style = row.result ? ELEMENT_STYLES[row.result.element.code] : null;
                    return (
                      <tr key={row.id}>
                        <td className="px-6 py-3 font-medium text-[#14201A] dark:text-[#F0EDE4]">
                          {row.label}
                        </td>
                        <td
                          dir="rtl"
                          className="px-4 py-3 text-right font-arabic text-2xl font-bold text-[#073521] dark:text-[#E5C976]"
                        >
                          {row.arabic || '—'}
                        </td>
                        <td className="px-4 py-3 font-mono-num text-xs text-[#526058] dark:text-[#B8C5BE]">
                          {row.error ? (
                            <span className="text-[#B91C1C] dark:text-[#F87171]">{row.error}</span>
                          ) : (
                            row.result?.letters.map((l) => `${l.letter}(${l.value})`).join(' + ')
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num font-semibold text-[#14201A] dark:text-[#F0EDE4]">
                          {row.result ? formatNumberFr(row.result.total) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num text-[#4D5C54] dark:text-[#B8C5BE]">
                          {row.result ? row.result.remainder : '—'}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          {row.result && style ? (
                            <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${style.text}`}>
                              <ElementIcon code={row.result.element.code} className="w-3.5 h-3.5" />
                              <span>{row.result.element.name}</span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
