import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Lock,
  Printer,
  Shield,
  XCircle,
} from 'lucide-react';
import type {
  CompatibilityStatus,
  PersonProfile,
  PrivacyRequestType,
  PublicDossier,
} from '../../shared/types.ts';
import { api } from '../services/api.ts';
import {
  ELEMENT_STYLES,
  formatDateTimeFr,
  formatNumberFr,
  LOGO_SRC,
} from '../utils/format.ts';
import {
  COMPAT_STYLES,
  DOSSIER_STATUS_LABELS,
  SEX_LABELS,
} from '../utils/dossierLabels.ts';
import { ElementIcon } from '../components/ElementIcon.tsx';

interface Props {
  prefillId?: string;
  prefillCode?: string;
}

const CompatIcon: React.FC<{ status: CompatibilityStatus; className?: string }> = ({
  status,
  className = 'w-5 h-5',
}) => {
  switch (status) {
    case 'COMPATIBLE':
      return <CheckCircle2 className={className} />;
    case 'COMPATIBLE_VIGILANCE':
      return <AlertTriangle className={className} />;
    case 'NON_COMPATIBLE':
      return <XCircle className={className} />;
    case 'NON_CONFIGURE':
      return <HelpCircle className={className} />;
  }
};

export const TrackingPage: React.FC<Props> = ({ prefillId = '', prefillCode = '' }) => {
  const [dossierId, setDossierId] = useState(prefillId);
  const [accessCode, setAccessCode] = useState(prefillCode);
  const [dossier, setDossier] = useState<PublicDossier | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Privacy request form
  const [privacyType, setPrivacyType] = useState<PrivacyRequestType>('ACCES');
  const [privacyMessage, setPrivacyMessage] = useState('');
  const [privacyFeedback, setPrivacyFeedback] = useState<string | null>(null);

  const performLookup = async (id: string, code: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.lookupDossier(id.trim(), code.trim());
      setDossier(res.dossier);
    } catch (err) {
      setDossier(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (prefillId && prefillCode) {
      setDossierId(prefillId);
      setAccessCode(prefillCode);
      void performLookup(prefillId, prefillCode);
    }
  }, [prefillId, prefillCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(dossierId, accessCode);
  };

  const handlePrivacySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dossier) return;
    setPrivacyFeedback(null);
    try {
      const res = await api.submitPrivacyRequest({
        dossierId,
        accessCode,
        type: privacyType,
        message: privacyMessage,
      });
      setPrivacyFeedback(`Demande ${res.request.id} transmise à Seydina Fall.`);
      setPrivacyMessage('');
    } catch (err) {
      setPrivacyFeedback((err as Error).message);
    }
  };

  const isReleased =
    dossier &&
    (dossier.status === 'RESULTAT_VALIDE' ||
      dossier.status === 'RESULTAT_PRET' ||
      dossier.status === 'RESULTAT_TRANSMIS');

  const progressSteps = [
    { key: 'INSCR', label: 'Inscription', active: true },
    {
      key: 'TRANS',
      label: 'Transcription',
      active:
        dossier?.person1.transcriptionStatus === 'VALIDEE' ||
        dossier?.status === 'CALCUL_A_EFFECTUER' ||
        dossier?.status === 'EN_COURS_VERIFICATION' ||
        Boolean(isReleased),
    },
    {
      key: 'CALC',
      label: 'Calcul PM',
      active: dossier?.status === 'EN_COURS_VERIFICATION' || Boolean(isReleased),
    },
    { key: 'VAL', label: 'Résultat validé', active: Boolean(isReleased) },
  ];

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
          Suivi confidentiel de ma demande
        </h1>
        <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
          Saisissez votre numéro de dossier et votre code secret pour consulter l’avancement ou
          votre rapport validé par Seydina Fall.
        </p>
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={handleSubmit}
        className="no-print rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
      >
        <div className="sm:col-span-5 space-y-1">
          <label className="text-xs font-medium">Numéro de dossier</label>
          <input
            type="text"
            required
            value={dossierId}
            onChange={(e) => setDossierId(e.target.value)}
            placeholder="DOS-2026-000001"
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2.5 text-sm font-mono-num"
          />
        </div>
        <div className="sm:col-span-4 space-y-1">
          <label className="text-xs font-medium">Code secret personnel</label>
          <input
            type="password"
            required
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder="10 caractères"
            className="w-full rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2.5 text-sm font-mono-num"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2.5 text-sm font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>{loading ? 'Vérification...' : 'Consulter'}</span>
          </button>
        </div>
        {error && (
          <div
            role="alert"
            className="sm:col-span-12 flex items-center gap-2 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#3A1212] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Dossier Details */}
      {dossier && (
        <div className="space-y-6">
          {/* Status bar */}
          <div className="no-print rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-mono-num text-xs text-[#66736C] dark:text-[#98A9A0]">
                  {dossier.id} · {dossier.type === 'COUPLE' ? 'Souscription couple' : 'Souscription personnelle'}
                </div>
                <h2 className="font-display text-xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
                  Statut : {DOSSIER_STATUS_LABELS[dossier.status]}
                </h2>
              </div>
              {isReleased && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#073521] dark:bg-[#C9A23F] px-4 py-2 text-xs font-medium text-[#F8F5EE] dark:text-[#072417] cursor-pointer self-start"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimer / PDF A4</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {progressSteps.map((s) => (
                <div
                  key={s.key}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                    s.active
                      ? 'border-[#166534]/35 bg-[#F0FDF4] dark:bg-[#0E291A] text-[#166534] dark:text-[#4ADE80]'
                      : 'border-[#E5DCC7] dark:border-[#1E352A] text-[#6B7971] dark:text-[#8FA097]'
                  }`}
                >
                  {s.label}
                </div>
              ))}
            </div>

            {!isReleased && (
              <p className="text-xs text-[#55635B] dark:text-[#A9B9B0]">
                Votre dossier est actuellement en cours de traitement. Par souci de rigueur, aucun
                poids mystique ni verdict de compatibilité définitif n’est affiché tant que Seydina
                Fall n’a pas validé votre transcription arabe et le calcul final.
              </p>
            )}
          </div>

          {/* Released printable report */}
          {isReleased && (
            <div className="print-sheet mx-auto max-w-[820px] rounded-xl border border-[#D4C9B2] bg-[#FFFFFF] text-[#14201A] p-8 sm:p-10 space-y-7">
              <header className="flex items-center justify-between gap-4 border-b-2 border-[#073521] pb-5">
                <div className="flex items-center gap-3">
                  <img
                    src={LOGO_SRC}
                    alt="Sunu Poids Mystique"
                    className="h-14 w-14 rounded-full object-cover border border-[#C9A23F]"
                    referrerPolicy="no-referrer"
                  />
                  <div>
                    <div className="font-display text-lg font-bold text-[#073521]">
                      Sunu Poids Mystique
                    </div>
                    <div className="text-xs text-[#55635B]">
                      {dossier.type === 'COUPLE'
                        ? 'Rapport de compatibilité de couple'
                        : 'Rapport personnel validé par Seydina Fall'}
                    </div>
                  </div>
                </div>
                <div className="text-right text-xs text-[#55635B] tabular-nums">
                  <div className="font-mono-num font-semibold text-[#073521]">{dossier.id}</div>
                  <div>Validé le {formatDateTimeFr(dossier.resultValidatedAt || dossier.updatedAt)}</div>
                  <div>Réf. {dossier.abjadVersion}</div>
                </div>
              </header>

              {/* Person 1 */}
              <ReleasedPersonCard
                title={dossier.type === 'COUPLE' ? 'Personne 1' : 'Profil analysé'}
                person={dossier.person1}
              />

              {/* Person 2 */}
              {dossier.type === 'COUPLE' && dossier.person2 && (
                <ReleasedPersonCard title="Personne 2" person={dossier.person2} />
              )}

              {/* Couple Compatibility Report */}
              {dossier.type === 'COUPLE' && dossier.compatibility && (
                <section
                  className={`rounded-xl border p-5 space-y-3 ${
                    COMPAT_STYLES[dossier.compatibility.status].softBg
                  } ${COMPAT_STYLES[dossier.compatibility.status].border}`}
                >
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div
                      className={`inline-flex items-center gap-2 text-base font-semibold ${
                        COMPAT_STYLES[dossier.compatibility.status].text
                      }`}
                    >
                      <CompatIcon status={dossier.compatibility.status} className="w-5 h-5" />
                      <span>{dossier.compatibility.label}</span>
                    </div>
                    <div className="font-mono-num text-xs text-[#55635B]">
                      {dossier.compatibility.elementA} + {dossier.compatibility.elementB} ·{' '}
                      {dossier.compatibility.rulesVersion}
                    </div>
                  </div>
                  <p className="text-sm text-[#1F2D26] leading-relaxed">
                    {dossier.compatibility.interpretation}
                  </p>
                  {dossier.compatibility.genderPrecision && (
                    <p className="text-xs font-medium text-[#374151] pt-2 border-t border-black/10">
                      Précision selon le sexe : {dossier.compatibility.genderPrecision}
                    </p>
                  )}
                  <p className="text-[11px] text-[#55635B]">{dossier.compatibility.disclaimer}</p>
                </section>
              )}

              {dossier.adminNotes && (
                <section className="rounded-lg border border-[#E5DCC7] bg-[#FAF7F0] p-4 space-y-1">
                  <div className="text-xs font-semibold text-[#073521]">
                    Observation de Seydina Fall
                  </div>
                  <p className="text-sm text-[#2C3A33] whitespace-pre-line">{dossier.adminNotes}</p>
                </section>
              )}

              <footer className="border-t border-[#D4C9B2] pt-4 text-[10px] text-[#66736C] leading-relaxed">
                Les résultats ci-dessus reposent sur le référentiel Abjad maghrébin ({dossier.abjadVersion})
                et la grille traditionnelle ({dossier.compatibilityRulesVersion}). Ils ne constituent
                ni une évaluation scientifique ni une prédiction certaine.
              </footer>
            </div>
          )}

          {/* Privacy Rights Request */}
          <div className="no-print rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 space-y-4">
            <div className="flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-[#C9A23F] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold">Mes droits sur mes données personnelles</h3>
                <p className="text-xs text-[#66736C] dark:text-[#98A9A0]">
                  Vous pouvez adresser à Seydina Fall une demande d’accès, de rectification ou de
                  suppression définitive de ce dossier.
                </p>
              </div>
            </div>
            <form onSubmit={handlePrivacySubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <select
                value={privacyType}
                onChange={(e) => setPrivacyType(e.target.value as PrivacyRequestType)}
                className="sm:col-span-3 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
              >
                <option value="ACCES">Accès aux données</option>
                <option value="RECTIFICATION">Rectification</option>
                <option value="SUPPRESSION">Suppression</option>
              </select>
              <input
                type="text"
                value={privacyMessage}
                onChange={(e) => setPrivacyMessage(e.target.value)}
                placeholder="Précisez votre demande (facultatif)..."
                className="sm:col-span-6 rounded-lg border border-[#D4C9B2] dark:border-[#244033] bg-[#F8F5EE] dark:bg-[#0A1712] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="sm:col-span-3 rounded-lg border border-[#073521] dark:border-[#C9A23F] px-3 py-2 text-xs font-medium text-[#073521] dark:text-[#F3DF9E] cursor-pointer"
              >
                Envoyer la demande
              </button>
            </form>
            {privacyFeedback && (
              <div className="text-xs text-[#166534] dark:text-[#4ADE80]">{privacyFeedback}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const ReleasedPersonCard: React.FC<{ title: string; person: PersonProfile }> = ({
  title,
  person,
}) => {
  const calc = person.calculation;
  if (!calc) return null;
  const style = ELEMENT_STYLES[calc.element.code];

  return (
    <section className="rounded-xl border border-[#DED5C1] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE8DA] pb-3">
        <div>
          <div className="text-[11px] text-[#66736C]">{title}</div>
          <div className="font-display text-lg font-semibold text-[#14201A]">
            {person.firstName} {person.lastName}
          </div>
          <div className="text-xs text-[#66736C]">Sexe : {SEX_LABELS[person.sex]}</div>
        </div>
        <div dir="rtl" className="font-arabic text-4xl font-bold text-[#073521]">
          {person.arabicText}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <div>
          <div className="text-[11px] text-[#66736C]">Poids Mystique (PM)</div>
          <div className="font-mono-num text-xl font-bold text-[#14201A]">
            {formatNumberFr(calc.total)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#66736C]">Division par 4</div>
          <div className="font-mono-num text-sm font-semibold">
            {calc.total} = 4 × {calc.quotient} + {calc.remainder}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#66736C]">Élément</div>
          <div className={`inline-flex items-center gap-1.5 font-semibold ${style.text}`}>
            <ElementIcon code={calc.element.code} className="w-4 h-4" />
            <span>{calc.element.name}</span>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#66736C]">Jour · Couleurs</div>
          <div className="font-medium text-xs">
            {calc.element.day} · {calc.element.colors.join(' / ')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2" dir="rtl">
        {calc.letters.map((l) => (
          <div
            key={`${l.index}-${l.letter}`}
            className="rounded-md border border-[#E5DCC7] bg-[#FBF9F4] p-2 text-center"
          >
            <div className="font-arabic text-xl font-bold text-[#073521]">{l.letter}</div>
            <div className="font-mono-num text-xs font-semibold">{l.value}</div>
          </div>
        ))}
      </div>

      <div className="text-xs text-[#44524B] pt-2 border-t border-[#EFE8DA] flex flex-wrap gap-x-6 gap-y-1">
        <span>
          <strong>Zikr :</strong> {calc.element.zikrName} ({formatNumberFr(calc.element.zikrCount)})
        </span>
        <span>
          <strong>Aumône :</strong> {calc.element.charities.join(', ')}
        </span>
      </div>
    </section>
  );
};
