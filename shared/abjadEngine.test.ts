import { runReferenceTests, MAGHREBI_LETTERS_V1 } from './abjadEngine.ts';
import { INITIAL_ELEMENTS } from './seedData.ts';

const results = runReferenceTests(MAGHREBI_LETTERS_V1, INITIAL_ELEMENTS);
let failed = 0;

console.log('\n=== Sunu Poids Mystique — Suite de tests Abjad maghrébin ===\n');
for (const r of results) {
  const icon = r.passed ? 'OK  ' : 'FAIL';
  console.log(`[${icon}] (${r.category}) ${r.title}`);
  console.log(`       Entrée: ${r.input} | Attendu: ${r.expected} | Obtenu: ${r.actual}`);
  if (r.note) {
    console.log(`       Note: ${r.note}`);
  }
  if (!r.passed) failed++;
}
console.log(`\nBilan : ${results.length - failed}/${results.length} tests réussis.\n`);

if (failed > 0) {
  process.exit(1);
}
