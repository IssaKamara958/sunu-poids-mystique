import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  XCircle,
} from 'lucide-react';
import type {
  CompatibilityStatus,
  PersonProfile,
  PublicDossier,
} from '../../shared/types.ts';
import {
  ELEMENT_STYLES,
  formatDateTimeFr,
  formatNumberFr,
  LOGO_SRC,
} from '../utils/format.ts';
import { COMPAT_STYLES, SEX_LABELS } from '../utils/dossierLabels.ts';
import { ElementIcon } from './ElementIcon.tsx';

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

interface DossierReportProps {
  dossier: PublicDossier;
  officialPhone?: string;
  whatsappPhone?: string;
  address?: string;
}

export const DossierReport: React.FC<DossierReportProps> = ({
  dossier,
  officialPhone,
  whatsappPhone,
  address,
}) => {
  return (
    <div className="print-sheet mx-auto max-w-[820px] rounded-xl border border-[#D4C9B2] bg-[#FFFFFF] text-[#14201A] p-6 sm:p-10 space-y-7">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#073521] pb-5">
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
                : 'Rapport personnel — Méthode Seydina Fall'}
            </div>
            {(address || whatsappPhone || officialPhone) && (
              <div className="text-[11px] text-[#66736C] mt-0.5">
                {[
                  address,
                  officialPhone && whatsappPhone && officialPhone !== whatsappPhone
                    ? `WhatsApp : ${whatsappPhone} · Wave : ${officialPhone}`
                    : officialPhone || whatsappPhone
                      ? `Wave & WhatsApp : ${officialPhone || whatsappPhone}`
                      : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>
        </div>
        <div className="text-right text-xs text-[#55635B] tabular-nums">
          <div className="font-mono-num font-semibold text-[#073521]">{dossier.id}</div>
          <div>Édité le {formatDateTimeFr(dossier.resultValidatedAt || dossier.updatedAt)}</div>
          <div>Réf. {dossier.abjadVersion}</div>
        </div>
      </header>

      <ReleasedPersonCard
        title={dossier.type === 'COUPLE' ? 'Personne 1' : 'Profil analysé'}
        person={dossier.person1}
      />

      {dossier.type === 'COUPLE' && dossier.person2 && (
        <ReleasedPersonCard title="Personne 2" person={dossier.person2} />
      )}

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

      <footer className="border-t border-[#D4C9B2] pt-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num text-[#073521] bg-[#FAF7F0] border border-[#EAE2D1] rounded-md px-3 py-2">
          <span>Authentification : {dossier.id}</span>
          <span>Moteur : {dossier.abjadVersion} · Grille : {dossier.compatibilityRulesVersion}</span>
          <span>Valide jusqu’au : {formatDateTimeFr(dossier.accessExpiresAt)}</span>
        </div>
        <p className="text-[10px] text-[#66736C] leading-relaxed">
          Les résultats ci-dessus reposent sur le référentiel Abjad maghrébin ({dossier.abjadVersion})
          et la grille traditionnelle ({dossier.compatibilityRulesVersion}). Ils relèvent d’une
          lecture traditionnelle et peuvent être affinés par Seydina Fall si une variante
          orthographique arabe est souhaitée. * Lettre spécifique au système maghrébin.
        </p>
      </footer>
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
        <div className="space-y-0.5">
          <div className="text-[11px] text-[#66736C]">{title}</div>
          <div className="font-display text-lg font-semibold text-[#14201A]">
            {person.firstName} {person.lastName}
          </div>
          <div className="text-xs text-[#66736C]">
            Sexe : {SEX_LABELS[person.sex]}
            {person.whatsapp ? ` · Tél. ${person.whatsapp}` : ''}
            {person.city ? ` · ${person.city}` : ''}
          </div>
          <div className="text-[11px] text-[#66736C]">{person.transcriptionMethod}</div>
        </div>
        <div dir="rtl" className="text-right">
          <div className="font-arabic text-4xl font-bold text-[#073521]">{person.arabicText}</div>
          <div className="text-[11px] text-[#66736C]">{calc.element.nameAr}</div>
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
            <span>
              {calc.element.name} ({calc.element.nameAr})
            </span>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#66736C]">Jour · Couleurs</div>
          <div className="font-medium text-xs">
            {calc.element.day} · {calc.element.colors.join(' / ')}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-medium text-[#55635B]">
          Décomposition lettre par lettre (Abjad maghrébin)
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" dir="rtl">
          {calc.letters.map((l) => (
            <div
              key={`${l.index}-${l.letter}`}
              className="rounded-md border border-[#E5DCC7] bg-[#FBF9F4] p-2 text-center"
            >
              <div className="font-arabic text-xl font-bold text-[#073521]">{l.letter}</div>
              <div className="text-[10px] text-[#66736C]" dir="ltr">
                {l.nameFr}
              </div>
              <div className="font-mono-num text-xs font-semibold">
                {l.value}
                {l.isMaghrebiSpecific ? '*' : ''}
              </div>
            </div>
          ))}
        </div>
        <div className="text-[11px] text-[#55635B] font-mono-num">{calc.formulaText}</div>
      </div>

      {calc.normalizationSteps.length > 0 && (
        <div className="rounded-lg bg-[#FAF7F0] border border-[#EAE2D1] px-3 py-2 text-[11px] text-[#55635B]">
          <strong>Normalisation appliquée :</strong>{' '}
          {calc.normalizationSteps.map((s) => `${s.rule} (×${s.count})`).join(' · ')}
        </div>
      )}

      <div className="rounded-lg border border-[#EFE8DA] bg-[#FCFBF7] p-3.5 space-y-2 text-xs text-[#2C3A33]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong>Zikr recommandé :</strong> {calc.element.zikrName} (
            {formatNumberFr(calc.element.zikrCount)} fois)
          </div>
          <div dir="rtl" className="font-arabic text-lg font-bold text-[#073521]">
            {calc.element.zikrArabic}
          </div>
        </div>
        <div>
          <strong>Aumône :</strong> {calc.element.charities.join(', ')}
        </div>
        <p className="text-[11px] text-[#55635B] leading-relaxed">{calc.element.description}</p>
      </div>
    </section>
  );
};
