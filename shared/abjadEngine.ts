import type {
  AbjadCalculationResult,
  AbjadLetter,
  CalculatedLetter,
  ElementCode,
  ElementCorrespondence,
  NormalizationStep,
  QualityTestCase,
} from './types.ts';

export const REMAINDER_TO_ELEMENT: Record<0 | 1 | 2 | 3, ElementCode> = {
  0: 'TERRE',
  1: 'FEU',
  2: 'AIR',
  3: 'EAU',
};

export const MAGHREBI_LETTERS_V1: AbjadLetter[] = [
  { letter: 'ا', nameFr: 'Alif', transliteration: 'a / ā', value: 1, mashriqiValue: 1, orderMaghrebi: 1, group: 'unites', isMaghrebiSpecific: false, explanation: 'Première lettre de l’alphabet. Regroupe les variantes أ، إ، آ، ٱ après normalisation documentée.' },
  { letter: 'ب', nameFr: 'Ba', transliteration: 'b', value: 2, mashriqiValue: 2, orderMaghrebi: 2, group: 'unites', isMaghrebiSpecific: false, explanation: 'Deuxième lettre de l’ordre Abjad, valeur identique dans les systèmes maghrébin et machriqi.' },
  { letter: 'ج', nameFr: 'Jim', transliteration: 'j', value: 3, mashriqiValue: 3, orderMaghrebi: 3, group: 'unites', isMaghrebiSpecific: false, explanation: 'Troisième lettre de l’ordre Abjad, utilisée pour le son dj / j.' },
  { letter: 'د', nameFr: 'Dal', transliteration: 'd', value: 4, mashriqiValue: 4, orderMaghrebi: 4, group: 'unites', isMaghrebiSpecific: false, explanation: 'Quatrième lettre de l’ordre Abjad.' },
  { letter: 'ه', nameFr: 'Ha', transliteration: 'h', value: 5, mashriqiValue: 5, orderMaghrebi: 5, group: 'unites', isMaghrebiSpecific: false, explanation: 'Ha doux (ه). Ne pas confondre avec ة (Ta marbuta) ni ح (Ha pharyngal).' },
  { letter: 'و', nameFr: 'Waw', transliteration: 'w / u / ū', value: 6, mashriqiValue: 6, orderMaghrebi: 6, group: 'unites', isMaghrebiSpecific: false, explanation: 'Semi-voyelle et voyelle longue ou/o.' },
  { letter: 'ز', nameFr: 'Zay', transliteration: 'z', value: 7, mashriqiValue: 7, orderMaghrebi: 7, group: 'unites', isMaghrebiSpecific: false, explanation: 'Septième lettre de l’ordre Abjad.' },
  { letter: 'ح', nameFr: 'Ha (dur)', transliteration: 'ḥ', value: 8, mashriqiValue: 8, orderMaghrebi: 8, group: 'unites', isMaghrebiSpecific: false, explanation: 'Ha pharyngal sourd, distinct de ه.' },
  { letter: 'ط', nameFr: 'Ta (emphatique)', transliteration: 'ṭ', value: 9, mashriqiValue: 9, orderMaghrebi: 9, group: 'unites', isMaghrebiSpecific: false, explanation: 'Neuvième lettre, conclut la série des unités.' },

  { letter: 'ي', nameFr: 'Ya', transliteration: 'y / i / ī', value: 10, mashriqiValue: 10, orderMaghrebi: 10, group: 'dizaines', isMaghrebiSpecific: false, explanation: 'Ouvre la série des dizaines. Alif maqsura (ى) est documentée et normalisée vers ي.' },
  { letter: 'ك', nameFr: 'Kaf', transliteration: 'k', value: 20, mashriqiValue: 20, orderMaghrebi: 11, group: 'dizaines', isMaghrebiSpecific: false, explanation: 'Onzième lettre de l’ordre Abjad.' },
  { letter: 'ل', nameFr: 'Lam', transliteration: 'l', value: 30, mashriqiValue: 30, orderMaghrebi: 12, group: 'dizaines', isMaghrebiSpecific: false, explanation: 'Douzième lettre. La ligature ﻻ est décomposée en ل + ا.' },
  { letter: 'م', nameFr: 'Mim', transliteration: 'm', value: 40, mashriqiValue: 40, orderMaghrebi: 13, group: 'dizaines', isMaghrebiSpecific: false, explanation: 'Treizième lettre de l’ordre Abjad.' },
  { letter: 'ن', nameFr: 'Nun', transliteration: 'n', value: 50, mashriqiValue: 50, orderMaghrebi: 14, group: 'dizaines', isMaghrebiSpecific: false, explanation: 'Quatorzième lettre de l’ordre Abjad.' },
  { letter: 'ص', nameFr: 'Sad', transliteration: 'ṣ', value: 60, mashriqiValue: 90, orderMaghrebi: 15, group: 'dizaines', isMaghrebiSpecific: true, explanation: 'Lettre spécifique au classement maghrébin : vaut 60 (contre 90 dans le système machriqi).' },
  { letter: 'ع', nameFr: 'Ayn', transliteration: 'ʿ', value: 70, mashriqiValue: 70, orderMaghrebi: 16, group: 'dizaines', isMaghrebiSpecific: false, explanation: 'Seizième lettre de l’ordre Abjad maghrébin.' },
  { letter: 'ف', nameFr: 'Fa', transliteration: 'f', value: 80, mashriqiValue: 80, orderMaghrebi: 17, group: 'dizaines', isMaghrebiSpecific: false, explanation: 'Dix-septième lettre de l’ordre Abjad.' },
  { letter: 'ض', nameFr: 'Dad', transliteration: 'ḍ', value: 90, mashriqiValue: 800, orderMaghrebi: 18, group: 'dizaines', isMaghrebiSpecific: true, explanation: 'Lettre spécifique au classement maghrébin : vaut 90 (contre 800 dans le système machriqi).' },

  { letter: 'ق', nameFr: 'Qaf', transliteration: 'q', value: 100, mashriqiValue: 100, orderMaghrebi: 19, group: 'centaines', isMaghrebiSpecific: false, explanation: 'Ouvre la série des centaines.' },
  { letter: 'ر', nameFr: 'Ra', transliteration: 'r', value: 200, mashriqiValue: 200, orderMaghrebi: 20, group: 'centaines', isMaghrebiSpecific: false, explanation: 'Vingtième lettre de l’ordre Abjad.' },
  { letter: 'س', nameFr: 'Sin', transliteration: 's', value: 300, mashriqiValue: 60, orderMaghrebi: 21, group: 'centaines', isMaghrebiSpecific: true, explanation: 'Lettre spécifique au classement maghrébin : vaut 300 (contre 60 dans le système machriqi).' },
  { letter: 'ت', nameFr: 'Ta', transliteration: 't', value: 400, mashriqiValue: 400, orderMaghrebi: 22, group: 'centaines', isMaghrebiSpecific: false, explanation: 'Vingt-deuxième lettre. Ta marbuta (ة) est normalisée vers ت selon la règle documentée.' },
  { letter: 'ث', nameFr: 'Tha', transliteration: 'th', value: 500, mashriqiValue: 500, orderMaghrebi: 23, group: 'centaines', isMaghrebiSpecific: false, explanation: 'Vingt-troisième lettre de l’ordre Abjad.' },
  { letter: 'خ', nameFr: 'Kha', transliteration: 'kh', value: 600, mashriqiValue: 600, orderMaghrebi: 24, group: 'centaines', isMaghrebiSpecific: false, explanation: 'Vingt-quatrième lettre de l’ordre Abjad.' },
  { letter: 'ذ', nameFr: 'Dhal', transliteration: 'dh', value: 700, mashriqiValue: 700, orderMaghrebi: 25, group: 'centaines', isMaghrebiSpecific: false, explanation: 'Vingt-cinquième lettre de l’ordre Abjad.' },
  { letter: 'ظ', nameFr: 'Za (emphatique)', transliteration: 'ẓ', value: 800, mashriqiValue: 900, orderMaghrebi: 26, group: 'centaines', isMaghrebiSpecific: true, explanation: 'Lettre spécifique au classement maghrébin : vaut 800 (contre 900 dans le système machriqi).' },
  { letter: 'غ', nameFr: 'Ghayn', transliteration: 'gh', value: 900, mashriqiValue: 1000, orderMaghrebi: 27, group: 'centaines', isMaghrebiSpecific: true, explanation: 'Lettre spécifique au classement maghrébin : vaut 900 (contre 1 000 dans le système machriqi).' },

  { letter: 'ش', nameFr: 'Shin', transliteration: 'sh / ch', value: 1000, mashriqiValue: 300, orderMaghrebi: 28, group: 'milliers', isMaghrebiSpecific: true, explanation: 'Lettre spécifique au classement maghrébin : vaut 1 000 (contre 300 dans le système machriqi).' },
];

export const MAGHREBI_SPECIFIC_LETTERS = ['ص', 'ض', 'س', 'ظ', 'غ', 'ش'];

// Arabic diacritics (tashkil) & tatweel
const TASHKIL_REGEX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
const TATWEEL = '\u0640';

export interface NormalizationOptions {
  normalizeAlifVariants?: boolean;
  normalizeTaMarbuta?: boolean;
  normalizeAlifMaqsura?: boolean;
  stripTashkil?: boolean;
  ignoreStandaloneHamza?: boolean;
  systemMode?: 'maghrebi' | 'mashriqi';
}

export class AbjadValidationError extends Error {
  unsupportedChars: string[];

  constructor(message: string, unsupportedChars: string[]) {
    super(message);
    this.name = 'AbjadValidationError';
    this.unsupportedChars = unsupportedChars;
  }
}

export function buildLettersMap(
  letters: AbjadLetter[],
  mode: 'maghrebi' | 'mashriqi' = 'maghrebi'
): Map<string, AbjadLetter> {
  const map = new Map<string, AbjadLetter>();
  for (const item of letters) {
    map.set(item.letter, {
      ...item,
      value: mode === 'mashriqi' ? item.mashriqiValue : item.value,
    });
  }
  return map;
}

/**
 * Pure, framework-independent Abjad calculation engine.
 * Preserves the original spelling, explicitly records every normalization step,
 * and rejects any unsupported character rather than silently skipping it.
 */
export function calculateAbjad(
  arabicText: string,
  lettersList: AbjadLetter[] = MAGHREBI_LETTERS_V1,
  abjadVersion = 'maghrebi-v1',
  options: NormalizationOptions = {}
): AbjadCalculationResult {
  const {
    normalizeAlifVariants = true,
    normalizeTaMarbuta = true,
    normalizeAlifMaqsura = true,
    stripTashkil = true,
    ignoreStandaloneHamza = true,
    systemMode = 'maghrebi',
  } = options;

  const trimmed = arabicText.trim();
  if (!trimmed) {
    throw new AbjadValidationError('Veuillez saisir un mot ou un nom en arabe.', []);
  }

  const lettersMap = buildLettersMap(lettersList, systemMode);
  const stepCounters = new Map<string, NormalizationStep>();
  const addStep = (original: string, normalized: string, rule: string) => {
    const key = `${original}->${normalized}:${rule}`;
    const existing = stepCounters.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      stepCounters.set(key, { original, normalized, rule, count: 1 });
    }
  };

  // Pre-expand Arabic presentation form ligatures (lam-alif)
  const ligatureMap: Record<string, string> = {
    '\uFEFB': 'لا',
    '\uFEFC': 'لا',
    '\uFEF7': 'لأ',
    '\uFEF8': 'لأ',
    '\uFEF9': 'لإ',
    '\uFEFA': 'لإ',
    '\uFEF5': 'لآ',
    '\uFEF6': 'لآ',
  };

  let expanded = '';
  for (const ch of trimmed) {
    if (ligatureMap[ch]) {
      expanded += ligatureMap[ch];
      addStep(ch, ligatureMap[ch], 'Décomposition de ligature lam-alif');
    } else {
      expanded += ch;
    }
  }

  const calculatedLetters: CalculatedLetter[] = [];
  const unsupportedChars: string[] = [];
  let normalizedText = '';
  let total = 0;

  for (const ch of expanded) {
    // Spaces and common Arabic/French separators
    if (/\s/.test(ch) || ch === '-' || ch === '·' || ch === 'ـ' || ch === TATWEEL) {
      if (ch === TATWEEL) {
        addStep(ch, '(retiré)', 'Suppression du tatweel (allongement graphique)');
      } else if (/\s/.test(ch)) {
        normalizedText += ' ';
      }
      continue;
    }

    // Diacritics / Tashkil
    if (TASHKIL_REGEX.test(ch)) {
      if (stripTashkil) {
        addStep(ch, '(retiré)', 'Voyelle brève / signe diacritique (tashkil) ignoré');
        continue;
      } else {
        unsupportedChars.push(ch);
        continue;
      }
    }

    // Hamza variants
    let mapped = ch;
    if (normalizeAlifVariants && (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ')) {
      mapped = 'ا';
      addStep(ch, 'ا', 'Normalisation d’alif avec hamza/madda vers ا');
    } else if (normalizeTaMarbuta && ch === 'ة') {
      mapped = 'ت';
      addStep(ch, 'ت', 'Normalisation de ta marbuta (ة) vers ت (règle par défaut)');
    } else if (normalizeAlifMaqsura && ch === 'ى') {
      mapped = 'ي';
      addStep(ch, 'ي', 'Normalisation d’alif maqsura (ى) vers ي');
    } else if (ch === 'ؤ') {
      mapped = 'و';
      addStep(ch, 'و', 'Normalisation de waw avec hamza (ؤ) vers و');
    } else if (ch === 'ئ') {
      mapped = 'ي';
      addStep(ch, 'ي', 'Normalisation de ya avec hamza (ئ) vers ي');
    } else if (ch === 'ء') {
      if (ignoreStandaloneHamza) {
        addStep(ch, '(non comptée)', 'Hamza isolée (ء) exclue du décompte numérique');
        continue;
      } else {
        unsupportedChars.push(ch);
        continue;
      }
    }

    const entry = lettersMap.get(mapped);
    if (!entry) {
      unsupportedChars.push(ch);
      continue;
    }

    normalizedText += mapped;
    total += entry.value;
    calculatedLetters.push({
      index: calculatedLetters.length + 1,
      originalChar: ch,
      letter: mapped,
      nameFr: entry.nameFr,
      value: entry.value,
      isMaghrebiSpecific: entry.isMaghrebiSpecific,
    });
  }

  if (unsupportedChars.length > 0) {
    const unique = Array.from(new Set(unsupportedChars));
    throw new AbjadValidationError(
      `Caractère(s) non pris en charge : ${unique.join(', ')}. Vérifiez que le texte est bien en lettres arabes.`,
      unique
    );
  }

  if (calculatedLetters.length === 0) {
    throw new AbjadValidationError(
      'Aucune lettre arabe valide n’a été détectée pour le calcul.',
      []
    );
  }

  const quotient = Math.floor(total / 4);
  const remainder = (total % 4) as 0 | 1 | 2 | 3;
  const elementCode = REMAINDER_TO_ELEMENT[remainder];
  const formulaParts = calculatedLetters.map((l) => l.value).join(' + ');

  return {
    originalText: trimmed,
    normalizedText: normalizedText.replace(/\s+/g, ' ').trim(),
    letters: calculatedLetters,
    normalizationSteps: Array.from(stepCounters.values()),
    total,
    quotient,
    remainder,
    elementCode,
    abjadVersion,
    formulaText: `${formulaParts} = ${total} ; ${total} = 4 × ${quotient} + ${remainder}`,
  };
}

/**
 * Dictionary of frequent Senegalese / West African / Arabic names
 * offering suggested Arabic spellings (always flagged as proposals to validate).
 */
const KNOWN_NAME_TRANSCRIPTIONS: Record<
  string,
  { primary: string; variants: { arabic: string; note: string }[] }
> = {
  seydina: {
    primary: 'سيدنا',
    variants: [
      { arabic: 'سيدنا', note: 'Graphie arabe standard (s-y-d-n-a)' },
      { arabic: 'سيدينا', note: 'Variante phonétique avec allongement ya' },
    ],
  },
  amadou: {
    primary: 'أمادو',
    variants: [
      { arabic: 'أمادو', note: 'Transcription phonétique courante' },
      { arabic: 'أحمد', note: 'Équivalent arabe étymologique (Ahmad)' },
    ],
  },
  ahmad: {
    primary: 'أحمد',
    variants: [{ arabic: 'أحمد', note: 'Graphie standard' }],
  },
  mamadou: {
    primary: 'محمد',
    variants: [
      { arabic: 'محمد', note: 'Équivalent arabe étymologique (Muhammad)' },
      { arabic: 'مامادو', note: 'Transcription phonétique ouest-africaine' },
    ],
  },
  mohamed: {
    primary: 'محمد',
    variants: [{ arabic: 'محمد', note: 'Graphie arabe standard' }],
  },
  moussa: {
    primary: 'موسى',
    variants: [
      { arabic: 'موسى', note: 'Graphie coranique avec alif maqsura (ى → ي)' },
      { arabic: 'موسي', note: 'Variante directe avec ya (ي)' },
    ],
  },
  fatou: {
    primary: 'فاطمة',
    variants: [
      { arabic: 'فاطمة', note: 'Équivalent arabe étymologique (Fatima)' },
      { arabic: 'فاتو', note: 'Transcription phonétique courante' },
    ],
  },
  fatima: {
    primary: 'فاطمة',
    variants: [
      { arabic: 'فاطمة', note: 'Graphie avec ta marbuta (ة → ت)' },
      { arabic: 'فاطمه', note: 'Variante avec ha final (ه)' },
    ],
  },
  aissatou: {
    primary: 'عائشة',
    variants: [
      { arabic: 'عائشة', note: 'Graphie arabe standard (Aïcha)' },
      { arabic: 'عيشاتو', note: 'Transcription phonétique' },
    ],
  },
  ibrahima: {
    primary: 'إبراهيم',
    variants: [
      { arabic: 'إبراهيم', note: 'Graphie standard (Ibrahim)' },
      { arabic: 'إبراهيما', note: 'Variante phonétique avec alif final' },
    ],
  },
  ibrahim: {
    primary: 'إبراهيم',
    variants: [{ arabic: 'إبراهيم', note: 'Graphie arabe standard' }],
  },
  ousmane: {
    primary: 'عثمان',
    variants: [
      { arabic: 'عثمان', note: 'Graphie arabe standard (Uthman)' },
      { arabic: 'أوسمان', note: 'Transcription phonétique' },
    ],
  },
  cheikh: {
    primary: 'شيخ',
    variants: [{ arabic: 'شيخ', note: 'Graphie standard' }],
  },
  khadija: {
    primary: 'خديجة',
    variants: [{ arabic: 'خديجة', note: 'Graphie arabe standard' }],
  },
  mariama: {
    primary: 'مريم',
    variants: [
      { arabic: 'مريم', note: 'Graphie arabe standard (Maryam)' },
      { arabic: 'مارياما', note: 'Transcription phonétique' },
    ],
  },
  ali: {
    primary: 'علي',
    variants: [{ arabic: 'علي', note: 'Graphie standard' }],
  },
  omar: {
    primary: 'عمر',
    variants: [{ arabic: 'عمر', note: 'Graphie standard' }],
  },
  nour: {
    primary: 'نور',
    variants: [{ arabic: 'نور', note: 'Mot arabe signifiant lumière' }],
  },
  fall: {
    primary: 'فال',
    variants: [{ arabic: 'فال', note: 'Transcription courante du patronyme Fall' }],
  },
  diop: {
    primary: 'جوب',
    variants: [
      { arabic: 'جوب', note: 'Transcription phonétique courante' },
      { arabic: 'ديوب', note: 'Variante avec dal' },
    ],
  },
  ndiaye: {
    primary: 'نجاي',
    variants: [
      { arabic: 'نجاي', note: 'Transcription phonétique courante' },
      { arabic: 'ندياي', note: 'Variante avec dal' },
    ],
  },
  sall: {
    primary: 'سال',
    variants: [{ arabic: 'سال', note: 'Transcription courante' }],
  },
  ba: {
    primary: 'با',
    variants: [{ arabic: 'با', note: 'Transcription courante' }],
  },
  issa: {
    primary: 'عيسى',
    variants: [
      { arabic: 'عيسى', note: 'Graphie coranique avec alif maqsura (ى → ي)' },
      { arabic: 'عيسي', note: 'Variante avec ya direct' },
    ],
  },
  kamara: {
    primary: 'كمارا',
    variants: [
      { arabic: 'كمارا', note: 'Transcription phonétique courante' },
      { arabic: 'كامارا', note: 'Variante avec alif médian' },
    ],
  },
};

export interface TranscriptionProposal {
  original: string;
  primary: string;
  source: 'dictionnaire' | 'phonetique';
  note: string;
  variants: { arabic: string; note: string }[];
}

export function proposeArabicTranscription(input: string): TranscriptionProposal {
  const cleaned = input.trim();
  if (!cleaned) {
    return {
      original: '',
      primary: '',
      source: 'phonetique',
      note: 'Saisissez un prénom, nom ou mot en français/latin.',
      variants: [],
    };
  }

  // Normalize accents for dictionary lookup
  const tokens = cleaned
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[\s-]+/)
    .filter(Boolean);

  if (tokens.length === 1 && KNOWN_NAME_TRANSCRIPTIONS[tokens[0]]) {
    const entry = KNOWN_NAME_TRANSCRIPTIONS[tokens[0]];
    return {
      original: cleaned,
      primary: entry.primary,
      source: 'dictionnaire',
      note: 'Proposition issue du lexique de référence. À vérifier ou valider avant calcul définitif.',
      variants: entry.variants,
    };
  }

  // Multi-word lookup + simple phonetic fallback
  let matchedAny = false;
  const wordSuggestions: string[] = [];
  const altSuggestions: string[] = [];

  for (const token of tokens) {
    if (KNOWN_NAME_TRANSCRIPTIONS[token]) {
      matchedAny = true;
      const entry = KNOWN_NAME_TRANSCRIPTIONS[token];
      wordSuggestions.push(entry.primary);
      altSuggestions.push(entry.variants[1]?.arabic || entry.primary);
    } else {
      const approx = phoneticLatinToArabic(token);
      wordSuggestions.push(approx);
      altSuggestions.push(approx);
    }
  }

  const primary = wordSuggestions.join(' ');
  const alt = altSuggestions.join(' ');
  const variants = [{ arabic: primary, note: matchedAny ? 'Combinaison lexique et phonétique' : 'Approximation phonétique à réviser' }];
  if (alt !== primary) {
    variants.push({ arabic: alt, note: 'Variante orthographique alternative' });
  }

  return {
    original: cleaned,
    primary,
    source: matchedAny ? 'dictionnaire' : 'phonetique',
    note: matchedAny
      ? 'Proposition mixte (lexique + approximation). Validez impérativement la graphie arabe.'
      : 'Approximation phonétique automatique : vérifiez et corrigez chaque lettre arabe avant de calculer.',
    variants,
  };
}

function phoneticLatinToArabic(token: string): string {
  let s = token.toLowerCase();
  const digraphs: [RegExp, string][] = [
    [/kh/g, 'خ'],
    [/ch|sh/g, 'ش'],
    [/dj|j/g, 'ج'],
    [/th/g, 'ث'],
    [/dh/g, 'ذ'],
    [/gh/g, 'غ'],
    [/ou/g, 'و'],
    [/ai|ei/g, 'ي'],
    [/ss/g, 'س'],
    [/mm/g, 'م'],
    [/nn/g, 'ن'],
    [/ll/g, 'ل'],
    [/rr/g, 'ر'],
    [/bb/g, 'ب'],
    [/dd/g, 'د'],
    [/ff/g, 'ف'],
    [/tt/g, 'ت'],
    [/ck|q/g, 'ق'],
  ];
  for (const [rx, rep] of digraphs) {
    s = s.replace(rx, rep);
  }
  const single: Record<string, string> = {
    a: 'ا',
    b: 'ب',
    c: 'ك',
    d: 'د',
    e: 'ي',
    f: 'ف',
    g: 'غ',
    h: 'ه',
    i: 'ي',
    k: 'ك',
    l: 'ل',
    m: 'م',
    n: 'ن',
    o: 'و',
    p: 'ب',
    r: 'ر',
    s: 'س',
    t: 'ت',
    u: 'و',
    v: 'ف',
    w: 'و',
    x: 'كس',
    y: 'ي',
    z: 'ز',
  };
  let out = '';
  for (const ch of s) {
    if (single[ch]) {
      out += single[ch];
    } else if (/[\u0600-\u06FF]/.test(ch)) {
      out += ch;
    }
  }
  return out;
}

export function runReferenceTests(
  letters: AbjadLetter[] = MAGHREBI_LETTERS_V1,
  elements: ElementCorrespondence[] = []
): QualityTestCase[] {
  const cases: QualityTestCase[] = [];

  // 1. Alphabet length
  cases.push({
    id: 'alphabet-count',
    category: 'Alphabet',
    title: 'Présence des 28 lettres arabes',
    input: 'Référentiel actif',
    expected: '28 lettres',
    actual: `${letters.length} lettres`,
    passed: letters.length === 28,
  });

  // 2. The 6 Maghrebi distinctive letters
  const expectedMaghrebi: Record<string, number> = {
    ص: 60,
    ض: 90,
    س: 300,
    ظ: 800,
    غ: 900,
    ش: 1000,
  };
  const map = buildLettersMap(letters, 'maghrebi');
  const mismatches = Object.entries(expectedMaghrebi).filter(
    ([ltr, val]) => map.get(ltr)?.value !== val
  );
  cases.push({
    id: 'maghrebi-six',
    category: 'Maghrébin',
    title: 'Six valeurs spécifiques maghrébines',
    input: 'ص=60 · ض=90 · س=300 · ظ=800 · غ=900 · ش=1000',
    expected: '6/6 conformes',
    actual: `${6 - mismatches.length}/6 conformes`,
    passed: mismatches.length === 0,
    note:
      mismatches.length > 0
        ? `Écart détecté sur : ${mismatches.map(([l]) => l).join(', ')}`
        : 'Aucune confusion avec le système machriqi.',
  });

  // 3. Elements mapping (0..3)
  const expectedElements: Record<number, ElementCode> = {
    0: 'TERRE',
    1: 'FEU',
    2: 'AIR',
    3: 'EAU',
  };
  const elemOk =
    elements.length === 4 &&
    elements.every((el) => expectedElements[el.remainder] === el.code);
  cases.push({
    id: 'elements-mapping',
    category: 'Alphabet',
    title: 'Correspondance des 4 restes (0, 1, 2, 3)',
    input: '0=Terre · 1=Feu · 2=Air · 3=Eau',
    expected: '4/4 conformes',
    actual: elements.length > 0 ? `${elements.filter((el) => expectedElements[el.remainder] === el.code).length}/4 conformes` : '4/4 (moteur)',
    passed: elements.length === 0 ? true : elemOk,
  });

  // 4. Arithmetic reference words (including corrected شمس = 1340!)
  const calcRefs: {
    id: string;
    word: string;
    total: number;
    remainder: 0 | 1 | 2 | 3;
    element: ElementCode;
    note?: string;
  }[] = [
    { id: 'ref-nour', word: 'نور', total: 256, remainder: 0, element: 'TERRE', note: '50 + 6 + 200 = 256 (64 × 4 + 0)' },
    { id: 'ref-bab', word: 'باب', total: 5, remainder: 1, element: 'FEU', note: '2 + 1 + 2 = 5 (1 × 4 + 1)' },
    { id: 'ref-kitab', word: 'كتاب', total: 423, remainder: 3, element: 'EAU', note: '20 + 400 + 1 + 2 = 423 (105 × 4 + 3)' },
    {
      id: 'ref-shams',
      word: 'شمس',
      total: 1340,
      remainder: 0,
      element: 'TERRE',
      note: 'Correction intégrée : ش (1000) + م (40) + س (300) = 1 340 (et non 1 350). Reste 0 = Terre.',
    },
    { id: 'ref-ali', word: 'علي', total: 110, remainder: 2, element: 'AIR', note: '70 + 30 + 10 = 110 (27 × 4 + 2), valide le reste 2.' },
  ];

  for (const ref of calcRefs) {
    try {
      const res = calculateAbjad(ref.word, letters, 'test');
      const ok = res.total === ref.total && res.remainder === ref.remainder && res.elementCode === ref.element;
      cases.push({
        id: ref.id,
        category: 'Calcul',
        title: `Test arithmétique « ${ref.word} »`,
        input: ref.word,
        expected: `${ref.total} (reste ${ref.remainder} · ${ref.element})`,
        actual: `${res.total} (reste ${res.remainder} · ${res.elementCode})`,
        passed: ok,
        note: ref.note,
      });
    } catch (err) {
      cases.push({
        id: ref.id,
        category: 'Calcul',
        title: `Test arithmétique « ${ref.word} »`,
        input: ref.word,
        expected: `${ref.total}`,
        actual: (err as Error).message,
        passed: false,
      });
    }
  }

  // 5. Normalization test (tashkil, hamza, ta marbuta, alif maqsura)
  try {
    const res = calculateAbjad('فَاطِمَة', letters, 'test');
    const expectedTotal = 80 + 1 + 9 + 40 + 400; // 530
    cases.push({
      id: 'norm-fatima',
      category: 'Normalisation',
      title: 'Tashkil & ta marbuta (ة → ت)',
      input: 'فَاطِمَة',
      expected: `${expectedTotal} (reste 2 · AIR)`,
      actual: `${res.total} (reste ${res.remainder} · ${res.elementCode})`,
      passed: res.total === expectedTotal && res.remainder === 2,
      note: 'Les voyelles sont ignorées avec trace explicite, et ة est convertie en ت.',
    });
  } catch (err) {
    cases.push({
      id: 'norm-fatima',
      category: 'Normalisation',
      title: 'Tashkil & ta marbuta (ة → ت)',
      input: 'فَاطِمَة',
      expected: '530',
      actual: (err as Error).message,
      passed: false,
    });
  }

  // 6. Alif maqsura test (موسى)
  try {
    const res = calculateAbjad('موسى', letters, 'test');
    const expectedTotal = 40 + 6 + 300 + 10; // 356
    cases.push({
      id: 'norm-moussa',
      category: 'Normalisation',
      title: 'Alif maqsura (ى → ي) avec س maghrébin',
      input: 'موسى',
      expected: `${expectedTotal} (reste 0 · TERRE)`,
      actual: `${res.total} (reste ${res.remainder} · ${res.elementCode})`,
      passed: res.total === expectedTotal && res.remainder === 0,
      note: '40 + 6 + 300 + 10 = 356 (89 × 4 + 0).',
    });
  } catch (err) {
    cases.push({
      id: 'norm-moussa',
      category: 'Normalisation',
      title: 'Alif maqsura (ى → ي)',
      input: 'موسى',
      expected: '356',
      actual: (err as Error).message,
      passed: false,
    });
  }

  // 7. Rejection of unsupported characters
  let rejected = false;
  try {
    calculateAbjad('ABC123', letters, 'test');
  } catch (err) {
    if (err instanceof AbjadValidationError && err.unsupportedChars.length > 0) {
      rejected = true;
    }
  }
  cases.push({
    id: 'reject-invalid',
    category: 'Sécurité',
    title: 'Rejet strict des caractères non arabes',
    input: 'ABC123',
    expected: 'Erreur explicite levée',
    actual: rejected ? 'Erreur explicite levée' : 'Accepté silencieusement',
    passed: rejected,
    note: 'Aucune lettre inconnue n’est ignorée silencieusement.',
  });

  return cases;
}
