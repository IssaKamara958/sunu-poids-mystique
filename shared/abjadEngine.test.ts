import { runReferenceTests, MAGHREBI_LETTERS_V1 } from './abjadEngine.ts';
import {
  evaluateCompatibility,
  INITIAL_COMPATIBILITY_RULES,
} from './compatibilityEngine.ts';
import { INITIAL_ELEMENTS } from './seedData.ts';

const results = runReferenceTests(MAGHREBI_LETTERS_V1, INITIAL_ELEMENTS);
let failed = 0;

console.log('\n=== Sunu Poids Mystique — Suite de tests Abjad & Compatibilité ===\n');
for (const r of results) {
  const icon = r.passed ? 'OK  ' : 'FAIL';
  console.log(`[${icon}] (${r.category}) ${r.title}`);
  console.log(`       Attendu: ${r.expected} | Obtenu: ${r.actual}`);
  if (!r.passed) failed++;
}

// Compatibility tests
const compatChecks = [
  {
    name: 'Feu + Feu => COMPATIBLE_VIGILANCE (prioritaire)',
    res: evaluateCompatibility('FEU', 'NON_PRECISE', 'FEU', 'NON_PRECISE', INITIAL_COMPATIBILITY_RULES),
    ok: (r: ReturnType<typeof evaluateCompatibility>) => r.status === 'COMPATIBLE_VIGILANCE',
  },
  {
    name: 'Feu + Eau => NON_COMPATIBLE (symétrique)',
    res: evaluateCompatibility('EAU', 'HOMME', 'FEU', 'FEMME', INITIAL_COMPATIBILITY_RULES),
    ok: (r: ReturnType<typeof evaluateCompatibility>) => r.status === 'NON_COMPATIBLE',
  },
  {
    name: 'Terre (H) + Eau (F) => COMPATIBLE avec avantage homme Terre',
    res: evaluateCompatibility('TERRE', 'HOMME', 'EAU', 'FEMME', INITIAL_COMPATIBILITY_RULES),
    ok: (r: ReturnType<typeof evaluateCompatibility>) =>
      r.status === 'COMPATIBLE' && Boolean(r.genderPrecision?.includes('plus avantageuse')),
  },
  {
    name: 'Eau (H) + Terre (F) => COMPATIBLE (symétrique, note inverse)',
    res: evaluateCompatibility('EAU', 'HOMME', 'TERRE', 'FEMME', INITIAL_COMPATIBILITY_RULES),
    ok: (r: ReturnType<typeof evaluateCompatibility>) =>
      r.status === 'COMPATIBLE' && Boolean(r.genderPrecision?.includes('inverse')),
  },
  {
    name: 'Feu + Air => NON_CONFIGURE (pas de classement arbitraire)',
    res: evaluateCompatibility('FEU', 'NON_PRECISE', 'AIR', 'NON_PRECISE', INITIAL_COMPATIBILITY_RULES),
    ok: (r: ReturnType<typeof evaluateCompatibility>) => r.status === 'NON_CONFIGURE',
  },
  {
    name: 'Terre + Eau sans sexe => aucune déduction du prénom',
    res: evaluateCompatibility('TERRE', 'NON_PRECISE', 'EAU', 'NON_PRECISE', INITIAL_COMPATIBILITY_RULES),
    ok: (r: ReturnType<typeof evaluateCompatibility>) =>
      r.status === 'COMPATIBLE' && Boolean(r.genderPrecision?.includes('aucune déduction')),
  },
];

for (const c of compatChecks) {
  const passed = c.ok(c.res);
  console.log(`[${passed ? 'OK  ' : 'FAIL'}] (Compatibilité) ${c.name} -> ${c.res.status}`);
  if (!passed) failed++;
}

console.log(`\nBilan : ${results.length + compatChecks.length - failed}/${results.length + compatChecks.length} tests réussis.\n`);

if (failed > 0) {
  process.exit(1);
}
