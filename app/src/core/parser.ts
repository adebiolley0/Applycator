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

/** Heading keywords → requirement kind. First match wins, so order matters. */
const HEADING_RULES: { kind: RequirementKind; words: RegExp }[] = [
  {
    kind: 'ignore',
    words:
      /benefit|perks?\b|what we offer|we offer|compensation|about (us|the company|the team)|who we are|equal opportunit|diversity|our (mission|values|culture)|how to apply|application process|interview process/i,
  },
  {
    kind: 'nice',
    words: /nice[- ]to[- ]have|preferred|bonus|a plus|\bplus\b|ideally|desirable|in addition|would be great|good to have/i,
  },
  {
    kind: 'must',
    words:
      /requirement|qualification|what you('|’)?ll bring|what you bring|you have|you should have|you('|’)?ll need|minimum|required|must[- ]have|essential|about you|who you are|skills|experience|your profile|what we('|’)?re looking for|in order to set you up/i,
  },
  {
    kind: 'responsibility',
    words:
      /responsibilit|what you('|’)?ll do|what you will do|the role|your role|your impact|key (duties|tasks)|day[- ]to[- ]day|you will|you('|’)?ll be|about the (job|role|position)|mission/i,
  },
];

export function classifyHeading(heading: string): RequirementKind | undefined {
  for (const rule of HEADING_RULES) if (rule.words.test(heading)) return rule.kind;
  return undefined;
}

const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december';
const MON_SHORT = 'jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec';

/** Finds one unambiguous date in a short piece of text. Returns YYYY-MM-DD. */
export function parseDateLoose(text: string): string | undefined {
  const iso = text.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})(?!\d)/);
  if (iso) return ymd(+iso[1], +iso[2], +iso[3]);
  const names = `${MONTHS}|${MON_SHORT}`;
  const dmy = text.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${names})\\.?,? (20\\d{2})\\b`, 'i'));
  if (dmy) return ymd(+dmy[3], monthIndex(dmy[2]), +dmy[1]);
  const mdy = text.match(new RegExp(`\\b(${names})\\.? (\\d{1,2})(?:st|nd|rd|th)?,? (20\\d{2})\\b`, 'i'));
  if (mdy) return ymd(+mdy[3], monthIndex(mdy[1]), +mdy[2]);
  return undefined;
}

function monthIndex(name: string): number {
  return ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(name.toLowerCase().slice(0, 3)) + 1;
}

function ymd(y: number, m: number, d: number): string | undefined {
  if (m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function findDeadline(text: string): string | undefined {
  const re =
    /(apply by|apply before|deadline|closing date|applications? (?:will )?closes?|closes on|applications? (?:are )?due|submit (?:your application )?by)[^\n.]{0,60}/gi;
  for (const m of text.matchAll(re)) {
    const date = parseDateLoose(m[0]);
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
  const bullet = /^(?:[•·▪●○◦‣*–—-]|\d{1,2}[.)])\s+(.*)$/;
  lines.forEach((line, i) => {
    if (!line) return;
    const b = line.match(bullet);
    if (b) {
      blocks.push({ type: 'item', text: clean(b[1]) });
      return;
    }
    const next = lines.slice(i + 1).find((l) => l);
    const short = line.length <= 70 && !/[.!?,;]$/.test(line);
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
      section = block.text.replace(/:$/, '');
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
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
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
