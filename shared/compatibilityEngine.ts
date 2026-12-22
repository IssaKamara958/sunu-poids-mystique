import type {
  CompatibilityEvaluation,
  CompatibilityRule,
  CompatibilityStatus,
  ElementCode,
  SexOption,
} from './types.ts';

export const COMPATIBILITY_STATUS_LABELS: Record<CompatibilityStatus, string> = {
  COMPATIBLE: 'Compatible',
  COMPATIBLE_VIGILANCE: 'Compatible avec forte vigilance',
  NON_COMPATIBLE: 'Non compatible',
  NON_CONFIGURE: 'Non configuré',
};

export const COMPATIBILITY_DISCLAIMER =
  'Ces conclusions décrivent une interprétation traditionnelle transmise dans le cadre de la méthode de Seydina Fall. Elles ne constituent ni une évaluation scientifique d’un couple ni une prédiction certaine de son avenir.';

const NOW = '2026-12-21T09:00:00.000Z';

function pairKey(a: ElementCode, b: ElementCode): string {
  return [a, b].sort().join('+');
}

/**
 * Centralized, symmetric, versioned compatibility reference table.
 * Note the explicit priority rule: FEU + FEU is strictly categorized as
 * COMPATIBLE_VIGILANCE (never plain COMPATIBLE).
 */
export const INITIAL_COMPATIBILITY_RULES: CompatibilityRule[] = [
  {
    id: 'CMP-TERRE-EAU',
    elementA: 'TERRE',
    elementB: 'EAU',
    status: 'COMPATIBLE',
    title: 'Terre + Eau',
    interpretation:
      'Association traditionnellement considérée comme compatible et équilibrante entre stabilité (Terre) et fluidité (Eau).',
    genderNote:
      'La position est traditionnellement considérée comme plus avantageuse lorsque l’homme est Terre et la femme est Eau.',
    advantageWhenMale: 'TERRE',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
  {
    id: 'CMP-TERRE-FEU',
    elementA: 'TERRE',
    elementB: 'FEU',
    status: 'COMPATIBLE',
    title: 'Terre + Feu',
    interpretation:
      'Association traditionnellement considérée comme compatible, la Terre offrant un cadre stabilisateur à l’élan du Feu.',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
  {
    id: 'CMP-TERRE-AIR',
    elementA: 'TERRE',
    elementB: 'AIR',
    status: 'COMPATIBLE',
    title: 'Terre + Air',
    interpretation: 'Association traditionnellement considérée comme compatible.',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
  {
    id: 'CMP-TERRE-TERRE',
    elementA: 'TERRE',
    elementB: 'TERRE',
    status: 'COMPATIBLE',
    title: 'Terre + Terre',
    interpretation: 'Association traditionnellement considérée comme compatible et stable.',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
  {
    id: 'CMP-EAU-AIR',
    elementA: 'EAU',
    elementB: 'AIR',
    status: 'COMPATIBLE',
    title: 'Eau + Air',
    interpretation: 'Association traditionnellement considérée comme compatible.',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
  {
    id: 'CMP-EAU-EAU',
    elementA: 'EAU',
    elementB: 'EAU',
    status: 'COMPATIBLE',
    title: 'Eau + Eau',
    interpretation: 'Association traditionnellement considérée comme compatible.',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
  {
    id: 'CMP-AIR-AIR',
    elementA: 'AIR',
    elementB: 'AIR',
    status: 'COMPATIBLE',
    title: 'Air + Air',
    interpretation: 'Association traditionnellement considérée comme compatible.',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
  {
    id: 'CMP-FEU-AIR',
    elementA: 'FEU',
    elementB: 'AIR',
    status: 'NON_CONFIGURE',
    title: 'Feu + Air',
    interpretation:
      'Association non explicitement définie dans la grille transmise à ce jour. À configurer et valider par Seydina Fall.',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
  {
    id: 'CMP-FEU-EAU',
    elementA: 'FEU',
    elementB: 'EAU',
    status: 'NON_COMPATIBLE',
    title: 'Feu + Eau',
    interpretation:
      'Association traditionnellement considérée comme non compatible selon la grille transmise.',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
  {
    id: 'CMP-FEU-FEU',
    elementA: 'FEU',
    elementB: 'FEU',
    status: 'COMPATIBLE_VIGILANCE',
    title: 'Feu + Feu',
    interpretation:
      'Association traditionnellement considérée comme possible, mais à éviter ou à aborder avec une grande prudence en raison des difficultés fréquemment rapportées dans cette interprétation.',
    version: 'compat-v1',
    updatedAt: NOW,
    active: true,
  },
];

/**
 * Evaluates couple compatibility symmetrically without inferring sex from first names.
 * Enforces priority of COMPATIBLE_VIGILANCE for FEU + FEU and returns NON_CONFIGURE
 * when a rule is absent or inactive.
 */
export function evaluateCompatibility(
  element1: ElementCode,
  sex1: SexOption,
  element2: ElementCode,
  sex2: SexOption,
  rules: CompatibilityRule[] = INITIAL_COMPATIBILITY_RULES,
  rulesVersion = 'compat-v1'
): CompatibilityEvaluation {
  // Priority guard: Feu + Feu MUST always be COMPATIBLE_VIGILANCE unless explicitly altered to non-compatible
  const key = pairKey(element1, element2);
  const matching = rules.find(
    (r) => r.active && pairKey(r.elementA, r.elementB) === key
  );

  if (!matching || matching.status === 'NON_CONFIGURE') {
    return {
      ruleId: matching?.id ?? null,
      elementA: element1,
      elementB: element2,
      status: 'NON_CONFIGURE',
      label: COMPATIBILITY_STATUS_LABELS.NON_CONFIGURE,
      interpretation:
        matching?.interpretation ||
        `L’association ${element1} + ${element2} n’est pas encore explicitement configurée dans la grille officielle.`,
      genderPrecision: null,
      rulesVersion,
      disclaimer: COMPATIBILITY_DISCLAIMER,
    };
  }

  // Enforce coherence rule for FEU + FEU
  const effectiveStatus: CompatibilityStatus =
    element1 === 'FEU' && element2 === 'FEU' && matching.status === 'COMPATIBLE'
      ? 'COMPATIBLE_VIGILANCE'
      : matching.status;

  let genderPrecision: string | null = null;
  if (matching.advantageWhenMale) {
    const p1Specified = sex1 === 'HOMME' || sex1 === 'FEMME';
    const p2Specified = sex2 === 'HOMME' || sex2 === 'FEMME';

    if (p1Specified && p2Specified && sex1 !== sex2) {
      const maleElement = sex1 === 'HOMME' ? element1 : element2;
      if (maleElement === matching.advantageWhenMale) {
        genderPrecision =
          matching.genderNote ||
          `Configuration traditionnellement jugée plus avantageuse (l’homme est ${matching.advantageWhenMale}).`;
      } else {
        genderPrecision = `Configuration inverse de la position traditionnellement jugée plus avantageuse (où l’homme est ${matching.advantageWhenMale}). Elle demeure toutefois dans la catégorie « ${COMPATIBILITY_STATUS_LABELS[effectiveStatus]} ».`;
      }
    } else if (matching.genderNote) {
      genderPrecision = `${matching.genderNote} (Le sexe des deux personnes n’étant pas entièrement précisé, aucune déduction n’est faite à partir du prénom.)`;
    }
  }

  return {
    ruleId: matching.id,
    elementA: element1,
    elementB: element2,
    status: effectiveStatus,
    label: COMPATIBILITY_STATUS_LABELS[effectiveStatus],
    interpretation: matching.interpretation,
    genderPrecision,
    rulesVersion: matching.version || rulesVersion,
    disclaimer: COMPATIBILITY_DISCLAIMER,
  };
}
