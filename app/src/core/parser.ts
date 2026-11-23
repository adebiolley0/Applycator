import type { RequirementKind } from './types';

export interface ParsedBullet {
  text: string;
  kind: RequirementKind;
  section: string;
}

export interface ParsedPosting {
  bullets: ParsedBullet[];
  deadline?: string;
  workModel?: string;
  salary?: string;
}

/**
 * Lower-cases and strips accents so keyword lists can be written once without diacritics
 * ("Profil recherché" → "profil recherche", "Wünschenswert" → "wunschenswert").
 */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’‘`´]/g, "'")
    .replace(/ß/g, 'ss')
    .toLowerCase();
}

/**
 * Builds a regex from folded keyword phrases. Every phrase must start at a word boundary
 * (Unicode-aware) and, unless it ends with `*` (prefix), end at one too, so short words
 * such as "plus" or "pré" only match as whole words. In a phrase, a space matches any
 * whitespace or a hyphen, a hyphen matches a hyphen, a space or nothing.
 */
function keywordRegex(phrases: string[]): RegExp {
  const parts = phrases.map((phrase) => {
    const prefix = phrase.endsWith('*');
    const body = Array.from(prefix ? phrase.slice(0, -1) : phrase, (ch) =>
      ch === ' ' ? '[\\s-]+' : ch === '-' ? '[\\s-]?' : ch === "'" ? "'\\s?" : ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    ).join('');
    return prefix ? body : `${body}(?![\\p{L}\\p{N}])`;
  });
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join('|')})`, 'u');
}

type HeadingKind = 'ignore' | 'nice' | 'must' | 'responsibility';

/** English heading rules (matched as substrings, against the folded heading). */
const EN_HEADINGS: Record<HeadingKind, RegExp> = {
  ignore:
    /benefit|perks?\b|what we offer|we offer|compensation|about (us|the company|the team)|who we are|equal opportunit|diversity|our (mission|values|culture)|how to apply|application process|interview process/i,
  nice: /nice[- ]to[- ]have|preferred|bonus|a plus|\bplus\b|ideally|desirable|in addition|would be great|good to have/i,
  must: /requirement|qualification|what you('|’)?ll bring|what you bring|you have|you should have|you('|’)?ll need|minimum|required|must[- ]have|essential|about you|who you are|skills|experience|your profile|what we('|’)?re looking for|in order to set you up/i,
  responsibility:
    /responsibilit|what you('|’)?ll do|what you will do|the role|your role|your impact|key (duties|tasks)|day[- ]to[- ]day|you will|you('|’)?ll be|about the (job|role|position)|mission/i,
};

/**
 * Heading phrases in other languages, written folded (lower case, no accents).
 * `*` at the end = prefix match; otherwise whole words only. Like the English rules,
 * benefits / what-we-offer / company intro / how-to-apply sections are 'ignore'.
 */
const HEADING_WORDS: Record<'fr' | 'de' | 'nl' | 'es' | 'it', Record<HeadingKind, string[]>> = {
  // French
  fr: {
    ignore: [
      'ce que nous offrons', 'ce que nous proposons', 'ce que nous vous offrons', 'ce que l\'on vous offre',
      'ce qu\'on t\'offre', 'nous offrons', 'nous proposons', 'nous vous offrons', 'nous t\'offrons',
      'avantages', 'conditions', 'remuneration', 'salaire', 'package', 'pourquoi nous rejoindre',
      'pourquoi rejoindre*', 'a propos', 'qui sommes-nous', 'qui nous sommes', 'l\'entreprise', 'notre entreprise',
      'la societe', 'notre societe', 'notre mission', 'nos valeurs', 'notre culture', 'comment postuler',
      'processus de recrutement', 'deroulement du recrutement', 'diversite', 'egalite des chances',
    ],
    nice: [
      'atout*', 'un plus', 'les plus', 'plus', 'serait un plus', 'apprecie*', 'souhaitable*', 'idealement',
      'competences appreciees', 'ce qui fera la difference', 'cerise sur le gateau',
    ],
    must: [
      'profil*', 'votre profil', 'ton profil', 'profil recherche', 'competences*', 'prerequis', 'pre-requis',
      'exigences', 'requis*', 'ce que nous recherchons', 'nous recherchons', 'qui recherchons-nous',
      'qui etes-vous', 'qui es-tu', 'vous etes', 'tu es', 'vous avez', 'tu as', 'ce que vous apportez',
      'ce que tu apportes', 'ce que nous attendons*', 'savoir-faire', 'savoir-etre', 'candidat ideal',
    ],
    responsibility: [
      'missions', 'mission', 'vos missions', 'tes missions', 'responsabilite*', 'taches', 'vos taches',
      'ce que vous ferez', 'ce que tu feras', 'le poste', 'votre role', 'ton role', 'le role',
      'descriptif du poste', 'description du poste', 'au quotidien', 'vos activites', 'activites principales',
    ],
  },
  // German (informal "du" and formal "Sie"; umlauts folded, plus "ae/oe/ue" spellings)
  de: {
    ignore: [
      'wir bieten', 'was wir bieten', 'was wir dir bieten', 'was wir ihnen bieten', 'das bieten wir*',
      'unser angebot', 'deine vorteile', 'ihre vorteile', 'vorteile', 'gehalt', 'vergutung', 'verguetung',
      'konditionen', 'uber uns', 'ueber uns', 'wer wir sind', 'wer sind wir', 'das unternehmen',
      'unternehmen*', 'unsere mission', 'unsere werte', 'unsere kultur', 'bewerbung*', 'deine bewerbung',
      'ihre bewerbung', 'kontakt', 'vielfalt', 'chancengleichheit',
    ],
    nice: [
      'wunschenswert*', 'wuenschenswert*', 'von vorteil', 'plus', 'ein plus', 'pluspunkt*',
      'idealerweise', 'optional', 'gerne gesehen', 'kein muss', 'nice-to-have',
    ],
    must: [
      'profil*', 'dein profil', 'ihr profil', 'anforderung*', 'voraussetzung*', 'qualifikation*',
      'was du mitbringst', 'was sie mitbringen', 'das bringst du mit', 'das bringen sie mit', 'mitbring*',
      'was wir erwarten', 'was wir von dir erwarten', 'was wir von ihnen erwarten', 'wen wir suchen',
      'kenntnisse', 'fahigkeiten', 'faehigkeiten', 'erfahrung*', 'kompetenzen', 'skillset',
      'das zeichnet dich aus', 'das zeichnet sie aus', 'was dich auszeichnet', 'was sie auszeichnet',
    ],
    responsibility: [
      'aufgabe*', 'deine aufgaben', 'ihre aufgaben', 'aufgabengebiet*', 'tatigkeit*', 'taetigkeit*',
      'deine rolle', 'ihre rolle', 'die rolle', 'verantwortung*', 'verantwortlichkeit*', 'das machst du',
      'was du tust', 'was du bewegst', 'dein job', 'deine mission', 'stellenbeschreibung', 'die stelle',
    ],
  },
  // Dutch
  nl: {
    ignore: [
      'wat bieden wij', 'wat bieden we', 'wat wij bieden', 'wat we bieden', 'wij bieden', 'we bieden',
      'ons aanbod', 'arbeidsvoorwaarden', 'salaris', 'wat krijg je*', 'wat mag je verwachten',
      'wat mag je van ons verwachten', 'over ons', 'wie zijn wij', 'wie zijn we', 'wie wij zijn',
      'over de organisatie', 'over het bedrijf', 'het bedrijf', 'de organisatie', 'bedrijfsprofiel',
      'onze missie', 'onze waarden', 'solliciteren', 'sollicitatie*', 'interesse', 'diversiteit',
    ],
    nice: [
      'pre', 'pre\'s', 'een pre', 'is een pre', 'pluspunt*', 'plus', 'wenselijk', 'bij voorkeur',
      'mooi meegenomen', 'strekt tot aanbeveling', 'aanbeveling', 'extra',
    ],
    must: [
      'wat vragen wij', 'wat vragen we', 'wat wij vragen', 'wat we vragen', 'wat vragen wij van jou',
      'profiel*', 'jouw profiel', 'uw profiel', 'functie-eisen', 'eisen', 'vereisten', 'vereist',
      'kwalificaties', 'ervaring', 'vaardigheden', 'competenties', 'kennis', 'wie ben jij', 'wie ben je',
      'wie zoeken wij', 'wie zoeken we', 'wat breng je mee', 'wat neem je mee', 'dit breng je mee',
      'wat jij meebrengt', 'jij bent', 'jij hebt',
    ],
    responsibility: [
      'wat ga je doen', 'wat ga jij doen', 'wat je gaat doen', 'dit ga je doen', 'taken', 'taak*',
      'verantwoordelijkheden', 'functieomschrijving', 'functiebeschrijving', 'de functie', 'over de functie',
      'functie', 'jouw rol', 'de rol', 'werkzaamheden', 'wat houdt de functie in',
    ],
  },
  // Spanish
  es: {
    ignore: [
      'que ofrecemos', 'lo que ofrecemos', 'ofrecemos', 'te ofrecemos', 'beneficios', 'condiciones',
      'salario', 'retribucion', 'remuneracion', 'sobre nosotros', 'quienes somos', 'acerca de nosotros',
      'la empresa', 'nuestra empresa', 'nuestra mision', 'nuestros valores', 'como aplicar', 'como postular',
      'como inscribirse', 'proceso de seleccion', 'igualdad de oportunidades', 'diversidad',
    ],
    nice: [
      'se valorara', 'se valora', 'valorable*', 'valoramos', 'deseable*', 'plus', 'un plus', 'sera un plus',
      'puntos extra', 'preferible*', 'idealmente', 'requisitos deseables',
    ],
    must: [
      'requisito*', 'perfil*', 'tu perfil', 'requerimientos', 'que buscamos', 'buscamos', 'a quien buscamos',
      'lo que necesitas', 'que necesitas', 'que pedimos', 'lo que pedimos', 'que esperamos', 'experiencia',
      'habilidades', 'conocimientos', 'competencias', 'imprescindible*', 'requerido*',
    ],
    responsibility: [
      'funciones', 'responsabilidades', 'tareas', 'que haras', 'lo que haras', 'tu rol', 'el puesto',
      'descripcion del puesto', 'sobre el puesto', 'tu dia a dia', 'mision', 'cometidos',
    ],
  },
  // Italian
  it: {
    ignore: [
      'cosa offriamo', 'offriamo', 'ti offriamo', 'si offre', 'cosa ti offriamo', 'retribuzione',
      'condizioni', 'inquadramento', 'chi siamo', 'l\'azienda', 'la nostra azienda', 'azienda',
      'la nostra missione', 'i nostri valori', 'come candidarsi', 'come candidarti', 'processo di selezione',
      'pari opportunita', 'diversita',
    ],
    nice: [
      'costituisce titolo preferenziale', 'titolo preferenziale', 'titoli preferenziali', 'preferenzial*',
      'gradit*', 'plus', 'e un plus', 'costituira un plus', 'auspicabile*', 'apprezzat*', 'idealmente',
    ],
    must: [
      'requisiti*', 'requisito', 'profilo*', 'profilo ricercato', 'chi cerchiamo', 'cosa cerchiamo',
      'cerchiamo', 'competenze', 'esperienza', 'conoscenze', 'qualifiche', 'il candidato ideale',
      'cosa ti chiediamo', 'cosa chiediamo', 'indispensabile', 'richiest*', 'capacita',
    ],
    responsibility: [
      'mansioni', 'responsabilita', 'attivita', 'compiti', 'cosa farai', 'il ruolo', 'il tuo ruolo',
      'descrizione del ruolo', 'descrizione della posizione', 'principali attivita', 'la posizione',
    ],
  },
};

/** Heading rules, first match wins, so order matters: 'nice' must beat generic 'profile/requirements'. */
const HEADING_RULES: { kind: HeadingKind; english: RegExp; words: RegExp }[] = (
  ['ignore', 'nice', 'must', 'responsibility'] as const
).map((kind) => ({
  kind,
  english: EN_HEADINGS[kind],
  words: keywordRegex(Object.values(HEADING_WORDS).flatMap((lang) => lang[kind])),
}));

export function classifyHeading(heading: string): RequirementKind | undefined {
  const h = fold(heading);
  for (const rule of HEADING_RULES) if (rule.english.test(h) || rule.words.test(h)) return rule.kind;
  return undefined;
}

/** Month names and abbreviations (folded) per language → month number. */
const MONTH_NAMES: Record<string, string[][]> = {
  // English
  en: [['january', 'jan'], ['february', 'feb'], ['march', 'mar'], ['april', 'apr'], ['may'], ['june', 'jun'],
    ['july', 'jul'], ['august', 'aug'], ['september', 'sep', 'sept'], ['october', 'oct'], ['november', 'nov'], ['december', 'dec']],
  // French
  fr: [['janvier', 'janv'], ['fevrier', 'fevr', 'fev'], ['mars'], ['avril', 'avr'], ['mai'], ['juin'],
    ['juillet', 'juil'], ['aout'], ['septembre'], ['octobre'], ['novembre'], ['decembre', 'dec']],
  // German (incl. Austrian "Jänner")
  de: [['januar', 'janner'], ['februar', 'feber'], ['marz', 'maerz', 'mrz'], ['april'], ['mai'], ['juni'],
    ['juli'], ['august'], ['september'], ['oktober', 'okt'], ['november'], ['dezember', 'dez']],
  // Dutch
  nl: [['januari'], ['februari'], ['maart', 'mrt'], ['april'], ['mei'], ['juni'],
    ['juli'], ['augustus'], ['september'], ['oktober', 'okt'], ['november'], ['december']],
  // Spanish
  es: [['enero', 'ene'], ['febrero'], ['marzo'], ['abril', 'abr'], ['mayo'], ['junio'],
    ['julio'], ['agosto', 'ago'], ['septiembre', 'setiembre'], ['octubre'], ['noviembre'], ['diciembre', 'dic']],
  // Italian
  it: [['gennaio', 'gen'], ['febbraio'], ['marzo'], ['aprile'], ['maggio', 'mag'], ['giugno', 'giu'],
    ['luglio', 'lug'], ['agosto'], ['settembre', 'set'], ['ottobre', 'ott'], ['novembre'], ['dicembre']],
};

const MONTH_INDEX = new Map<string, number>();
for (const months of Object.values(MONTH_NAMES))
  months.forEach((names, i) => names.forEach((n) => MONTH_INDEX.set(n, i + 1)));
// Longest first so "marzo" is not read as "mar".
const MONTH_ALT = [...MONTH_INDEX.keys()].sort((a, b) => b.length - a.length).join('|');
const MONTH = `(${MONTH_ALT})(?![\\p{L}])`;

const DMY_NAMED = new RegExp(
  `\\b(\\d{1,2})(?:st|nd|rd|th|er|e|º|°)?\\.?\\s+(?:of\\s+|de\\s+)?${MONTH}\\.?,?\\s+(?:de\\s+|del\\s+)?(20\\d{2})\\b`,
  'u',
);
const MDY_NAMED = new RegExp(`\\b${MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})\\b`, 'u');

/**
 * Finds one unambiguous date in a short piece of text. Returns YYYY-MM-DD.
 * Understands ISO, month names in en/fr/de/nl/es/it, and numeric dd/mm/yyyy, dd.mm.yyyy,
 * dd-mm-yyyy (day first, as in European postings; read as month first only when the
 * second number cannot be a month).
 */
export function parseDateLoose(text: string): string | undefined {
  const t = fold(text);
  // Try every format and keep the date that appears first in the text.
  const found: { index: number; date: string | undefined }[] = [];
  const add = (m: RegExpMatchArray | null, date: (m: RegExpMatchArray) => string | undefined) => {
    if (m) found.push({ index: m.index ?? 0, date: date(m) });
  };
  add(t.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})(?!\d)/), (m) => ymd(+m[1], +m[2], +m[3]));
  add(t.match(DMY_NAMED), (m) => ymd(+m[3], MONTH_INDEX.get(m[2]) ?? 0, +m[1]));
  add(t.match(MDY_NAMED), (m) => ymd(+m[3], MONTH_INDEX.get(m[1]) ?? 0, +m[2]));
  add(t.match(/(?<![\d./-])(\d{1,2})([./-])(\d{1,2})\2(20\d{2})(?!\d)/), (m) => {
    const [a, b] = [+m[1], +m[3]];
    return b > 12 && a <= 12 ? ymd(+m[4], a, b) : ymd(+m[4], b, a);
  });
  return found.filter((f) => f.date).sort((x, y) => x.index - y.index)[0]?.date;
}

function ymd(y: number, m: number, d: number): string | undefined {
  if (m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Phrases that introduce an application deadline (folded; whole words unless `*`). */
const DEADLINE_PHRASES: string[] = [
  // English
  'apply by', 'apply before', 'deadline', 'closing date', 'application closes', 'applications close',
  'applications will close', 'closes on', 'application due', 'applications are due', 'applications due',
  'submit by', 'submit your application by',
  // French
  'date limite*', 'postuler avant', 'postulez avant', 'candidater avant', 'candidature avant',
  'candidatures avant', 'candidatures jusqu\'au', 'candidature jusqu\'au', 'jusqu\'au', 'avant le',
  'date de cloture', 'cloture des candidatures', 'au plus tard',
  // German
  'bewerbungsfrist', 'bewerbung bis', 'bewerbungen bis', 'bewirb dich bis', 'bewerben sie sich bis',
  'bis zum', 'bis spatestens', 'bis spaetestens', 'spatestens', 'spaetestens', 'bewerbungsschluss',
  'einsendeschluss', 'frist',
  // Dutch
  'reageren voor', 'reageer voor', 'reageren tot', 'reageren kan tot', 'solliciteren tot',
  'solliciteren kan tot', 'solliciteren voor', 'solliciteer voor', 'sluitingsdatum', 'uiterlijk',
  // Spanish
  'plazo*', 'fecha limite', 'fecha de cierre', 'hasta el', 'antes del', 'inscripciones hasta',
  // Italian
  'scadenza', 'entro il', 'entro e non oltre', 'candidature entro', 'candidarsi entro', 'data di chiusura',
  'termine ultimo',
];
const DEADLINE_RE = new RegExp(keywordRegex(DEADLINE_PHRASES).source, 'gu');

/** A full stop that ends a sentence: not after a day/month number ("15.", "15.03") or a month abbreviation ("Dec."). */
const SENTENCE_END = new RegExp(`(?<!(?<!\\d)\\d{1,2}|(?<![\\p{L}])(?:${MONTH_ALT}))\\.(?=\\s|$)`, 'u');

export function findDeadline(text: string): string | undefined {
  const t = fold(text);
  for (const m of t.matchAll(DEADLINE_RE)) {
    const after = t.slice(m.index! + m[0].length);
    const [line, next = ''] = after.split('\n');
    // The date may sit on the next line when the phrase is a label ("Sluitingsdatum:\n15-03-2026").
    const scope = /^[\s:–—-]*$/.test(line) ? next : line;
    const date = parseDateLoose(m[0] + scope.slice(0, 80).split(SENTENCE_END)[0]);
    if (date) return date;
  }
  return undefined;
}

export function findWorkModel(text: string): string | undefined {
  if (/\bhybrid\b/i.test(text)) return 'Hybrid';
  if (/\b(fully remote|remote[- ]first|100% remote|work remotely|remote position|remote role)\b/i.test(text))
    return 'Remote';
  if (/\b(on[- ]site|onsite|in[- ]office)\b/i.test(text)) return 'On-site';
  return undefined;
}

export function findSalary(text: string): string | undefined {
  const cur = '[$£€]|USD|GBP|EUR|CHF';
  const num = '\\d{2,3}(?:[,.\\s]?\\d{3})*(?:\\.\\d+)?\\s?[kK]?';
  const range = new RegExp(`(?:${cur})\\s?${num}\\s?(?:-|–|—|to)\\s?(?:${cur})?\\s?${num}(?:\\s?(?:${cur}))?`);
  const m = text.match(range);
  return m ? m[0].replace(/\s+/g, ' ').trim() : undefined;
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

interface Block {
  type: 'heading' | 'item' | 'para';
  text: string;
}

const BLOCK_TAGS = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'TR']);

function htmlToBlocks(html: string): Block[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,noscript,nav,footer,header,form,svg,iframe').forEach((n) => n.remove());
  const blocks: Block[] = [];

  const hasBlockChild = (el: Element) => Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName));

  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      const tag = child.tagName;
      const text = clean(child.textContent ?? '');
      if (!text) continue;
      if (/^H[1-6]$/.test(tag)) {
        blocks.push({ type: 'heading', text });
      } else if (tag === 'LI') {
        if (hasBlockChild(child) && child.querySelector('li')) walk(child);
        else blocks.push({ type: 'item', text });
      } else if (hasBlockChild(child)) {
        walk(child);
      } else if (BLOCK_TAGS.has(tag) || tag === 'SPAN' || tag === 'STRONG' || tag === 'B') {
        const strong = child.querySelector('strong,b');
        const allBold = tag === 'STRONG' || tag === 'B' || (strong && clean(strong.textContent ?? '') === text);
        if (text.length <= 80 && (allBold || /:$/.test(text))) blocks.push({ type: 'heading', text });
        else blocks.push({ type: 'para', text });
      }
    }
  };
  walk(doc.body);
  return blocks;
}

function textToBlocks(text: string): Block[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const blocks: Block[] = [];
    // Symbol bullets (•, –, ▪, ✓, ►…), "1." / "1)" / "(1)", "a)" / "(a)". Plain "-", "*" and numbers need a space after.
  const bullet =
    /^(?:[•·▪▫●○◦‣⁃■□►▸▹➢➤➔➜→✓✔✗✘☑✅]\uFE0F?\s*|(?:[*–—−-]|\(?\d{1,2}[.)]|\(?[a-z]\))\s+)(.*\S.*)$/u;
  lines.forEach((line, i) => {
    if (!line) return;
    const b = line.match(bullet);
    if (b) {
      blocks.push({ type: 'item', text: clean(b[1]) });
      return;
    }
    const next = lines.slice(i + 1).find((l) => l);
    // A trailing "?" is allowed: question headings are common ("Wat vragen wij?", "Wer sind wir?").
    const short = line.length <= 70 && !/[.!,;]$/.test(line);
    const looksHeading =
      /:$/.test(line) ||
      (short && (classifyHeading(line) !== undefined || (next !== undefined && bullet.test(next)))) ||
      (short && line === line.toUpperCase() && /[A-Z]/.test(line));
    blocks.push({ type: looksHeading ? 'heading' : 'para', text: clean(line) });
  });
  return blocks;
}

/**
 * Splits a job posting into bullets and pre-classifies them from their section heading.
 * No AI: headings are matched against keyword rules. The user reviews the result.
 */
export function parsePosting(input: { html?: string; text?: string }): ParsedPosting {
  const blocks = input.html?.trim() ? htmlToBlocks(input.html) : textToBlocks(input.text ?? '');
  const bullets: ParsedBullet[] = [];
  let section = '';
  let kind: RequirementKind | undefined;

  for (const block of blocks) {
    if (block.type === 'heading') {
      section = block.text.replace(/\s*:$/, '');
      kind = classifyHeading(section);
      continue;
    }
    if (block.type === 'item') {
      bullets.push({ text: block.text, kind: kind ?? 'ignore', section });
    } else if (kind && kind !== 'ignore' && block.text.length <= 400 && block.text.length >= 25) {
      // Prose under a requirements-like heading: keep it, split into sentences when long.
      for (const sentence of splitSentences(block.text)) bullets.push({ text: sentence, kind, section });
    }
  }

  const fullText = blocks.map((b) => b.text).join('\n');
  return {
    bullets: dedupe(bullets),
    deadline: findDeadline(fullText),
    workModel: findWorkModel(fullText),
    salary: findSalary(fullText),
  };
}

function splitSentences(text: string): string[] {
  if (text.length <= 200) return [text];
  return text
    .split(/(?<=[.!?])\s+(?=\p{Lu})/u)
    .map(clean)
    .filter((s) => s.length >= 15);
}

function dedupe(bullets: ParsedBullet[]): ParsedBullet[] {
  const seen = new Set<string>();
  return bullets.filter((b) => {
    const key = b.text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function htmlToText(html: string): string {
  return htmlToBlocks(html)
    .map((b) => (b.type === 'item' ? `• ${b.text}` : b.type === 'heading' ? `\n${b.text}` : b.text))
    .join('\n')
    .trim();
}
