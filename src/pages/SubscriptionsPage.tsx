import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Heart,
  Lock,
  User,
} from 'lucide-react';
import type { SexOption, SubscriptionType } from '../../shared/types.ts';
import { api, type SubscriptionPayloadPerson } from '../services/api.ts';
import { LOGO_SRC } from '../utils/format.ts';
import { SEX_LABELS } from '../utils/dossierLabels.ts';

interface Props {
  onGoToTracking: (prefillId?: string, prefillCode?: string) => void;
}

const emptyPerson = (): SubscriptionPayloadPerson => ({
  lastName: '',
  firstName: '',
  sex: 'NON_PRECISE',
  whatsapp: '',
  email: '',
  country: 'Sénégal',
  city: '',
  pronunciationNote: '',
  arabicText: '',
});

export const SubscriptionsPage: React.FC<Props> = ({ onGoToTracking }) => {
  const [step, setStep] = useState<'choice' | 'form' | 'verify' | 'done'>('choice');
  const [type, setType] = useState<SubscriptionType>('PERSONNELLE');
  const [person1, setPerson1] = useState<SubscriptionPayloadPerson>(emptyPerson());
  const [person2, setPerson2] = useState<SubscriptionPayloadPerson>(emptyPerson());
  const [consentGiven, setConsentGiven] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const [confirmation, setConfirmation] = useState<{
    dossierId: string;
    accessCode: string;
    type: SubscriptionType;
    proposedArabic1: string;
    proposedArabic2: string | null;
    message: string;
  } | null>(null);

  const startType = (selected: SubscriptionType) => {
    setType(selected);
    setError(null);
    setStep('form');
  };

  const handleGoVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!person1.lastName.trim() || !person1.firstName.trim()) {
      setError('Le nom et le prénom de la personne 1 sont obligatoires.');
      return;
    }
    if (type === 'PERSONNELLE' && !person1.whatsapp?.trim()) {
      setError('Veuillez indiquer votre numéro WhatsApp pour recevoir le suivi.');
      return;
    }
    if (type === 'COUPLE' && (!person2.lastName.trim() || !person2.firstName.trim())) {
      setError('Le nom et le prénom de la personne 2 sont obligatoires.');
      return;
    }
    if (!consentGiven) {
      setError('Veuillez confirmer votre accord pour le traitement confidentiel de vos données.');
      return;
    }
    setStep('verify');
  };

  const handleConfirmSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.submitSubscription({
        type,
        consentGiven,
        person1,
        person2: type === 'COUPLE' ? person2 : null,
      });
      setConfirmation({
        dossierId: res.dossierId,
        accessCode: res.accessCode,
        type: res.type,
        proposedArabic1: res.proposedArabic1,
        proposedArabic2: res.proposedArabic2,
        message: res.message,
      });
      setStep('done');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentials = async () => {
    if (!confirmation) return;
    const text = `Sunu Poids Mystique\nDossier : ${confirmation.dossierId}\nCode secret : ${confirmation.accessCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl border border-[#D9CFBA] dark:border-[#1E352A] bg-[#073521] text-[#F8F5EE] overflow-hidden">
        <div className="heritage-lattice p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-medium tracking-wider text-[#E5C976]">
              Souscription confidentielle · Méthode Seydina Fall
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#FDFBF4] text-balance">
              Demander une analyse personnalisée
            </h1>
            <p className="text-sm text-[#D5E1DA] leading-relaxed">
              Choisissez une souscription personnelle ou en couple. Votre prénom sera conservé dans
              son orthographe d’origine, transcrit en arabe et vérifié par Seydina Fall avant toute
              validation définitive.
            </p>
          </div>
          <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-full overflow-hidden border-2 border-[#C9A23F]/75 shrink-0 bg-[#073521]">
            <img
              src={LOGO_SRC}
              alt="Logo Sunu Poids Mystique"
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </div>

      {/* Step 1: Choice cards */}
      {step === 'choice' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              type="button"
              onClick={() => startType('PERSONNELLE')}
              className="text-left rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-7 hover:border-[#C9A23F] transition-colors flex flex-col justify-between space-y-6 cursor-pointer group"
            >
              <div className="space-y-4">
                <div className="h-12 w-12 rounded-xl bg-[#073521]/10 dark:bg-[#C9A23F]/15 text-[#073521] dark:text-[#E5C976] flex items-center justify-center">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                    Souscription personnelle
                  </h2>
                  <p className="mt-2 text-sm text-[#5E6C64] dark:text-[#A3B4AB] leading-relaxed">
                    Pour obtenir le calcul de votre poids mystique (PM), votre reste de la division
                    par quatre, votre élément et vos correspondances traditionnelles validées.
                  </p>
                </div>
                <ul className="space-y-1.5 text-xs text-[#44524B] dark:text-[#C0CCC5]">
                  <li>· Conservation de votre nom et prénom d’origine</li>
                  <li>· Transcription arabe vérifiée par Seydina Fall</li>
                  <li>· Rapport individuel confidentiel accessible par code secret</li>
                </ul>
              </div>
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#073521] dark:text-[#E5C976] group-hover:translate-x-0.5 transition-transform">
                <span>Commencer une souscription personnelle</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => startType('COUPLE')}
              className="text-left rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-7 hover:border-[#C9A23F] transition-colors flex flex-col justify-between space-y-6 cursor-pointer group"
            >
              <div className="space-y-4">
                <div className="h-12 w-12 rounded-xl bg-[#B91C1C]/10 dark:bg-[#B91C1C]/20 text-[#B91C1C] dark:text-[#F87171] flex items-center justify-center">
                  <Heart className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                    Souscription en couple
                  </h2>
                  <p className="mt-2 text-sm text-[#5E6C64] dark:text-[#A3B4AB] leading-relaxed">
                    Pour analyser les poids mystiques de deux personnes et consulter leur
                    compatibilité selon la grille traditionnelle (avec forte vigilance pour Feu +
                    Feu).
                  </p>
                </div>
                <ul className="space-y-1.5 text-xs text-[#44524B] dark:text-[#C0CCC5]">
                  <li>· Calcul individuel des deux prénoms après validation arabe</li>
                  <li>· Comparaison symétrique sans déduction automatique du sexe</li>
                  <li>· Rapport commun de compatibilité confidentiel</li>
                </ul>
              </div>
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#073521] dark:text-[#E5C976] group-hover:translate-x-0.5 transition-transform">
                <span>Commencer une souscription en couple</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          </div>

          <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="w-4 h-4 text-[#C9A23F] shrink-0 mt-0.5" />
              <div className="text-xs text-[#55635B] dark:text-[#A9B9B0]">
                Vous avez déjà soumis une demande ? Consultez l’avancement ou votre résultat validé
                avec votre numéro de dossier et votre code secret.
              </div>
            </div>
            <button
              type="button"
              onClick={() => onGoToTracking()}
              className="rounded-lg border border-[#073521]/40 dark:border-[#C9A23F]/50 px-4 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] hover:bg-[#073521] hover:text-[#F8F5EE] dark:hover:bg-[#C9A23F] dark:hover:text-[#072417] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Suivre ma demande
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Form */}
      {step === 'form' && (
        <form
          onSubmit={handleGoVerify}
          className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#EAE2D1] dark:border-[#1B3127] pb-4">
            <div>
              <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                Étape 1 / 2 · Renseignements confidentiels
              </div>
              <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                {type === 'COUPLE' ? 'Souscription en couple' : 'Souscription personnelle'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep('choice');
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#5E6C64] dark:text-[#98A9A0] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Changer</span>
            </button>
          </div>

          <PersonFields
            title={type === 'COUPLE' ? 'Personne 1' : 'Vos informations'}
            person={person1}
            onChange={setPerson1}
            requireWhatsapp={type === 'PERSONNELLE'}
            showLocation={type === 'PERSONNELLE'}
          />

          {type === 'COUPLE' && (
            <div className="border-t border-[#EAE2D1] dark:border-[#1B3127] pt-6">
              <PersonFields
                title="Personne 2"
                person={person2}
                onChange={setPerson2}
                requireWhatsapp={false}
                showLocation={false}
              />
            </div>
          )}

          <div className="border-t border-[#EAE2D1] dark:border-[#1B3127] pt-5 space-y-4">
            <label className="flex items-start gap-3 text-xs text-[#3F4E46] dark:text-[#C5D1CA] cursor-pointer">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-0.5 rounded border-[#C9A23F]"
              />
              <span>
                J’accepte que ces renseignements soient conservés de manière confidentielle dans le
                cadre exclusif de mon analyse Sunu Poids Mystique par Seydina Fall. Je comprends
                que les résultats relèvent d’une interprétation traditionnelle et que je pourrai
                demander l’accès, la rectification ou la suppression de mes données.
                {type === 'COUPLE'
                  ? ' Je confirme également disposer de l’accord des deux personnes concernées.'
                  : ''}
              </span>
            </label>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#3A1212] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setStep('choice')}
                className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2.5 text-sm font-medium cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-5 py-2.5 text-sm font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
              >
                <span>Vérifier mes informations</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Step 3: Verification before submission */}
      {step === 'verify' && (
        <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#EAE2D1] dark:border-[#1B3127] pb-4">
            <div className="text-xs text-[#66736C] dark:text-[#98A9A0]">
              Étape 2 / 2 · Vérification avant enregistrement
            </div>
            <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
              Confirmez l’exactitude des informations
            </h2>
          </div>

          <div className={`grid grid-cols-1 ${type === 'COUPLE' ? 'md:grid-cols-2' : ''} gap-5`}>
            <PersonSummary title={type === 'COUPLE' ? 'Personne 1' : 'Souscripteur'} person={person1} />
            {type === 'COUPLE' && <PersonSummary title="Personne 2" person={person2} />}
          </div>

          <p className="text-xs text-[#55635B] dark:text-[#A9B9B0]">
            À la validation, une transcription arabe initiale sera proposée automatiquement et
            soumise à la vérification de Seydina Fall. Aucun résultat définitif ne sera diffusé
            avant sa validation.
          </p>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#3A1212] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep('form')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2.5 text-sm font-medium cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Modifier</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmSubmit()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-6 py-2.5 text-sm font-medium text-[#F8F5EE] dark:text-[#072417] disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? 'Enregistrement...' : 'Valider la souscription'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Confirmation & Secret Code */}
      {step === 'done' && confirmation && (
        <div className="rounded-xl border border-[#166534]/30 dark:border-[#4ADE80]/30 bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#166534] dark:text-[#4ADE80] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                Souscription enregistrée
              </h2>
              <p className="mt-1 text-sm text-[#55635B] dark:text-[#B4C1BA]">
                {confirmation.message}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#C9A23F]/45 bg-[#FBF6E8] dark:bg-[#16271C] p-5 space-y-4">
            <div className="text-xs font-medium text-[#7A5E18] dark:text-[#E5C976]">
              Conservez ces identifiants privés (affichés une seule fois)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                  Numéro de dossier
                </div>
                <div className="font-mono-num text-xl font-bold text-[#073521] dark:text-[#F5E4A8]">
                  {confirmation.dossierId}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#66736C] dark:text-[#98A9A0]">
                  Code secret personnel
                </div>
                <div className="font-mono-num text-xl font-bold text-[#073521] dark:text-[#F5E4A8]">
                  {confirmation.accessCode}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void copyCredentials()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#C9A23F]/50 px-3.5 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] hover:bg-[#F3E8C8] dark:hover:bg-[#1F3527] cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copié' : 'Copier mes identifiants'}</span>
            </button>
          </div>

          <div className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] p-4 space-y-2 text-sm">
            <div className="text-xs font-medium text-[#66736C] dark:text-[#98A9A0]">
              Prévisualisation de la transcription proposée (en attente de validation par Seydina Fall)
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <span className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                  {person1.firstName} :
                </span>{' '}
                <span dir="rtl" className="font-arabic text-2xl font-bold text-[#073521] dark:text-[#E5C976]">
                  {person1.arabicText || confirmation.proposedArabic1 || '—'}
                </span>
              </div>
              {confirmation.type === 'COUPLE' && (
                <div>
                  <span className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                    {person2.firstName} :
                  </span>{' '}
                  <span dir="rtl" className="font-arabic text-2xl font-bold text-[#073521] dark:text-[#E5C976]">
                    {person2.arabicText || confirmation.proposedArabic2 || '—'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onGoToTracking(confirmation.dossierId, confirmation.accessCode)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-5 py-2.5 text-sm font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
            >
              <span>Consulter le suivi de mon dossier</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPerson1(emptyPerson());
                setPerson2(emptyPerson());
                setConsentGiven(false);
                setConfirmation(null);
                setStep('choice');
              }}
              className="rounded-lg border border-[#D4C9B2] dark:border-[#244033] px-4 py-2.5 text-sm font-medium cursor-pointer"
            >
              Nouvelle demande
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const PersonFields: React.FC<{
  title: string;
  person: SubscriptionPayloadPerson;
  onChange: (next: SubscriptionPayloadPerson) => void;
  requireWhatsapp: boolean;
  showLocation: boolean;
}> = ({ title, person, onChange, requireWhatsapp, showLocation }) => {
  const update = (patch: Partial<SubscriptionPayloadPerson>) => onChange({ ...person, ...patch });

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-[#073521] dark:text-[#E5C976]">{title}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-medium">Nom *</label>
          <input
            type="text"
            required
            value={person.lastName}
            onChange={(e) => update({ lastName: e.target.value })}
            placeholder="Ex. Fall, Diop, Ndiaye..."
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Prénom *</label>
          <input
            type="text"
            required
            value={person.firstName}
            onChange={(e) => update({ firstName: e.target.value })}
            placeholder="Orthographe exacte"
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">
            Sexe (facultatif — jamais déduit)
          </label>
          <select
            value={person.sex}
            onChange={(e) => update({ sex: e.target.value as SexOption })}
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
          >
            {(['NON_PRECISE', 'HOMME', 'FEMME'] as SexOption[]).map((s) => (
              <option key={s} value={s}>
                {SEX_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">
            Téléphone WhatsApp {requireWhatsapp ? '*' : '(facultatif)'}
          </label>
          <input
            type="tel"
            required={requireWhatsapp}
            value={person.whatsapp || ''}
            onChange={(e) => update({ whatsapp: e.target.value })}
            placeholder="+221 77 000 00 00"
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm font-mono-num"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Adresse e-mail (facultative)</label>
          <input
            type="email"
            value={person.email || ''}
            onChange={(e) => update({ email: e.target.value })}
            placeholder="exemple@domaine.com"
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
          />
        </div>

        {showLocation && (
          <>
            <div className="space-y-1">
              <label className="text-xs font-medium">Pays (facultatif)</label>
              <input
                type="text"
                value={person.country || ''}
                onChange={(e) => update({ country: e.target.value })}
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Ville (facultative)</label>
              <input
                type="text"
                value={person.city || ''}
                onChange={(e) => update({ city: e.target.value })}
                placeholder="Ex. Dakar, Ziguinchor..."
                className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
              />
            </div>
          </>
        )}

        <div className="space-y-1">
          <label className="text-xs font-medium">Prononciation / note (facultatif)</label>
          <input
            type="text"
            value={person.pronunciationNote || ''}
            onChange={(e) => update({ pronunciationNote: e.target.value })}
            placeholder="Ex. « Ch » prononcé « dj »..."
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium">Prénom en arabe (si connu)</label>
          <input
            dir="rtl"
            type="text"
            value={person.arabicText || ''}
            onChange={(e) => update({ arabicText: e.target.value })}
            placeholder="اختياري"
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-1.5 font-arabic text-xl"
          />
        </div>
      </div>
    </div>
  );
};

const PersonSummary: React.FC<{ title: string; person: SubscriptionPayloadPerson }> = ({
  title,
  person,
}) => (
  <div className="rounded-lg border border-[#E5DCC7] dark:border-[#1E352A] bg-[#F8F5EE] dark:bg-[#0A1712] p-4 space-y-2 text-sm">
    <div className="text-xs font-semibold text-[#073521] dark:text-[#E5C976]">{title}</div>
    <div className="font-medium text-[#14201A] dark:text-[#F0EDE4]">
      {person.firstName} {person.lastName}
    </div>
    <div className="text-xs text-[#5E6C64] dark:text-[#98A9A0] space-y-1">
      <div>Sexe : {SEX_LABELS[person.sex]}</div>
      {person.whatsapp && <div>WhatsApp : {person.whatsapp}</div>}
      {person.email && <div>E-mail : {person.email}</div>}
      {(person.city || person.country) && (
        <div>
          Localisation : {[person.city, person.country].filter(Boolean).join(', ')}
        </div>
      )}
      {person.pronunciationNote && <div>Prononciation : {person.pronunciationNote}</div>}
      {person.arabicText && (
        <div>
          Arabe indiqué :{' '}
          <span dir="rtl" className="font-arabic text-lg text-[#073521] dark:text-[#E5C976]">
            {person.arabicText}
          </span>
        </div>
      )}
    </div>
  </div>
);
