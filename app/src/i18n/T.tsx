import { Fragment, type ReactNode } from 'react';
import { raw, type MessageKey, type Params } from './index';

/**
 * A translated message that contains marked parts, such as a link inside a sentence:
 *   en: "Tip: turn on AI in <link>Settings</link> to classify requirements."
 *   <T k="requirements.aiTip" tags={{ link: (text) => <Link to="/settings">{text}</Link> }} />
 * The word order stays the translator's; the screen only decides what each part becomes.
 */
export function T({ k, params, tags = {} }: { k: MessageKey; params?: Params; tags?: Record<string, (text: string) => ReactNode> }) {
  const text = raw(k, params);
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(/<(\w+)>(.*?)<\/\1>/gs)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const render = tags[m[1]];
    parts.push(<Fragment key={m.index}>{render ? render(m[2]) : m[2]}</Fragment>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
