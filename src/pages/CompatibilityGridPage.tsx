import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import { COMPATIBILITY_DISCLAIMER } from '../../shared/compatibilityEngine.ts';
import type { CompatibilityRule, CompatibilityStatus } from '../../shared/types.ts';
import { api } from '../services/api.ts';
import { COMPAT_STYLES } from '../utils/dossierLabels.ts';

const StatusIcon: React.FC<{ status: CompatibilityStatus }> = ({ status }) => {
  switch (status) {
    case 'COMPATIBLE':
      return <CheckCircle2 className="w-4 h-4 shrink-0" />;
    case 'COMPATIBLE_VIGILANCE':
      return <AlertTriangle className="w-4 h-4 shrink-0" />;
    case 'NON_COMPATIBLE':
      return <XCircle className="w-4 h-4 shrink-0" />;
    case 'NON_CONFIGURE':
      return <HelpCircle className="w-4 h-4 shrink-0" />;
  }
};

interface Props {
  adminToken?: string | null;
}

export const CompatibilityGridPage: React.FC<Props> = ({ adminToken = null }) => {
  const [version, setVersion] = useState('compat-v1');
  const [rules, setRules] = useState<CompatibilityRule[]>([]);

  useEffect(() => {
    if (!adminToken) return;
    void api.getPublicCompatibilityRules(adminToken).then((res) => {
      setVersion(res.version);
      setRules(res.rules);
    });
  }, [adminToken]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14201A] dark:text-[#F4F1E8]">
          Grille de compatibilité des couples
        </h1>
        <p className="mt-1 text-sm text-[#5E6C64] dark:text-[#98A9A0]">
          Référentiel traditionnel versionné ({version}) — aucune donnée personnelle n’est affichée
          sur cette page.
        </p>
      </div>

      {/* Legend */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(['COMPATIBLE', 'COMPATIBLE_VIGILANCE', 'NON_COMPATIBLE', 'NON_CONFIGURE'] as CompatibilityStatus[]).map(
          (st) => {
            const style = COMPAT_STYLES[st];
            return (
              <div
                key={st}
                className={`rounded-lg border px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium ${style.softBg} ${style.border} ${style.text}`}
              >
                <StatusIcon status={st} />
                <span>{style.label}</span>
              </div>
            );
          }
        )}
      </div>

      <div className="rounded-xl border border-[#DDD3BE] dark:border-[#1E352A] bg-[#FFFDF8] dark:bg-[#0F1F18] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#EAE2D1] dark:border-[#1B3127] text-left text-xs text-[#5E6C64] dark:text-[#94A59C]">
                <th className="px-6 py-3 font-medium">Association</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-6 py-3 font-medium">Interprétation traditionnelle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DA] dark:divide-[#172B22]">
              {rules.map((r) => {
                const style = COMPAT_STYLES[r.status];
                return (
                  <tr key={r.id}>
                    <td className="px-6 py-3.5 font-semibold whitespace-nowrap">{r.title}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${style.text}`}>
                        <StatusIcon status={r.status} />
                        <span>{style.label}</span>
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-xs text-[#44524B] dark:text-[#C0CCC5] leading-relaxed">
                      <div>{r.interpretation}</div>
                      {r.genderNote && (
                        <div className="mt-1 font-medium text-[#7A5E18] dark:text-[#E5C976]">
                          Précision selon le sexe : {r.genderNote}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-[#66736C] dark:text-[#98A9A0]">
        {COMPATIBILITY_DISCLAIMER}
      </p>
    </div>
  );
};
