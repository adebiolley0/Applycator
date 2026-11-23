import { useState } from 'react';
import { Languages } from 'lucide-react';
import { LOCALES, LOCALE_NAMES, chosenLocale, deviceLocale, setLocale, t, useLocale, type Locale } from '../i18n';
import { ICON_SMALL } from './common';

/**
 * Chooses the language of the app on this device. "Same as this device" follows the phone's or
 * browser's language. Each language is listed in its own name, so it can be found by someone who
 * cannot read the current one.
 */
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  useLocale();
  const [choice, setChoice] = useState<Locale | 'auto'>(chosenLocale);
  const select = (
    <select
      className={compact ? 'select-compact' : undefined}
      value={choice}
      aria-label={t('common.language')}
      onChange={(e) => {
        const next = e.target.value as Locale | 'auto';
        setChoice(next);
        void setLocale(next);
      }}
    >
      <option value="auto">{t('common.languageAuto', { language: LOCALE_NAMES[deviceLocale()] })}</option>
      {LOCALES.map((l) => (
        <option key={l} value={l} lang={l}>
          {LOCALE_NAMES[l]}
        </option>
      ))}
    </select>
  );
  if (!compact) return select;
  return (
    <label className="row language-picker" style={{ gap: 8 }}>
      <Languages {...ICON_SMALL} aria-hidden />
      {select}
    </label>
  );
}
