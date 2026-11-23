// Lists English typed straight into screens instead of going through t(). Not part of the tests:
// run it after adding a screen.   npm run i18n:scan
// A line can opt out with "i18n-ignore" and a reason (names, sample values, debug messages).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const src = new URL('../src/', import.meta.url).pathname;
const TEXT_NODE = />([^<>{}\n]*\p{L}{2,}[^<>{}\n]*)</gu;
const PROP = /\b(aria-label|placeholder|title|label|alt|hint|confirmLabel|cancelLabel|message|sub|ariaLabel)="([^"]*\p{L}{2,}[^"]*)"/gu;
const TEXT_LINE = /^\s*(?=[^\n]*\p{L}{2})\p{L}[\p{L}\p{N} ,.’!?:…–—/&%+-]*$/u;
const IDENTIFIER = /^\s*(?:[a-z_$][\w$]*,?|[A-Z][\w$]*,|[a-z_$][\w$]*:\s.*|.*[a-z]\w+\.[a-z]\w+.*)\s*$/;
const CODE_WORD = /^(else|return|default|break|continue|try|finally|async|await|export|import|from|type|interface|const|let|var|readonly|private|public|protected)\b/;
const STRING = /(['"])((?:[A-Z][\p{L}’]*|[A-Z]{2,})(?:[ ,][\p{L}\p{N}’,.…?!:()%/+-]+)+|[A-Z][a-z]{2,}[.!?…]?)\1/gu;
const NOT_TEXT = /^(Escape|Enter|Tab|Backspace|Arrow\w+|Content-Type|GET|POST|PUT|PATCH|DELETE|HEAD|Promise|Error|TypeError|AbortError|Instrument Sans Variable|Instrument Serif|Georgia|Helvetica|Calibri|Arial|Applycator|Google|Mistral|Anthropic|LinkedIn|GitHub|Chrome|Firefox|Safari|Edge|Windows|Linux|macOS|Android|iPhone|iPad|iOS)$/;

const files = [
  ...readdirSync(join(src, 'ui')).filter((f) => f.endsWith('.tsx')).map((f) => `ui/${f}`),
  'App.tsx',
  'core/domain.ts', 'core/reminders.ts', 'core/templates.ts', 'core/export.ts', 'actions.ts', 'notify.ts', 'db.ts',
  'sync/engine.ts', 'sync/google.ts', 'sync/session.ts', 'sync/api.ts', 'ai/types.ts',
];

let total = 0;
for (const file of files) {
  const found = [];
  readFileSync(join(src, file), 'utf8').split('\n').forEach((line, i) => {
    if (line.includes('i18n-ignore') || /^\s*(\/\/|\*|\/\*|\{\s*\/\*)/.test(line) || /\b(import|from) ['"]/.test(line)) return;
    for (const m of line.matchAll(STRING)) if (!NOT_TEXT.test(m[2]) && line[m.index - 1] !== '=') found.push(`${i + 1}: ${m[0]}`);
    for (const m of line.matchAll(TEXT_NODE)) {
      const text = m[1].trim();
      if (!text || /[=()&|;?!]|^(Promise|Partial|Record|Array|Set|Map|Readonly)\b/.test(text) || line[m.index - 1] === '=') continue;
      found.push(`${i + 1}: ${text}`);
    }
    if (TEXT_LINE.test(line) && !IDENTIFIER.test(line) && !CODE_WORD.test(line.trim())) found.push(`${i + 1}: ${line.trim()}`);
    for (const m of line.matchAll(PROP)) found.push(`${i + 1}: ${m[1]}="${m[2]}"`);
  });
  if (found.length) console.log(`${file}\n  ${found.join('\n  ')}`);
  total += found.length;
}
console.log(total ? `\n${total} line(s) to look at.` : 'No typed-in English found.');
process.exitCode = total ? 1 : 0;
