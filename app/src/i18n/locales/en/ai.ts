import type { Exceptions } from '../../../../../shared/i18n/check.ts';

export default {
  // Review of entries found in a document
  entriesAdded: { one: '{count} entry added to your vault', other: '{count} entries added to your vault' },
  entriesFound: { one: 'AI found {count} entry', other: 'AI found {count} entries' },
  entriesIntro: 'Check what to add. You can edit any entry later in the Vault. Likely duplicates of entries you already have are unchecked.',
  alreadyInVault: 'Already in vault',
  ongoing: 'now',
  uncheckAll: 'Uncheck all',
  checkAll: 'Check all',
  addCount: 'Add {count}',
  // Review of suggested evidence
  evidenceLogged: { one: 'AI evidence applied to {count} requirement', other: 'AI evidence applied to {count} requirements' },
  appliedTo: { one: 'Applied to {count} requirement', other: 'Applied to {count} requirements' },
  suggestedEvidence: 'Suggested evidence',
  evidenceIntro:
    '{counts}. Check the suggestions to apply: the rating is set and the entries are linked (your existing links are kept). Requirements you already worked on start unchecked.',
  entry: 'Entry',
  alreadyRated: 'You already rated or linked this one.',
  applyCount: 'Apply {count}',
  aboutCost: 'about ${cost}',
  // Settings
  sectionTitle: 'AI assistant',
  intro: 'Add a Claude API key to use AI: it analyses postings, suggests evidence for requirements and turns your CV into vault entries.',
  useAi: 'Use AI features',
  privacy: 'When you use an AI feature, only the text it needs (for example one job posting) goes from this device straight to the provider below. Nothing is sent otherwise.',
  claudeKeyLabel: 'Claude API key',
  providerKeyLabel: '{provider} API key',
  keyHint: '{hint}. Kept on this device only, never uploaded to your account. Create one at {url}',
  keyHintAnthropic: 'Starts with sk-ant-',
  keyHintMistral: 'From the Mistral console (La Plateforme)',
  advanced: 'Advanced',
  provider: 'Provider',
  model: 'Model',
  suggestedModels: 'Suggested: {models}',
  testing: 'Testing…',
  testConnection: 'Test connection',
  addKeyToStart: 'Add an API key to start.',
  connected: 'Connected. Model: {model}.',
  usage: {
    one: 'This month on this device: {count} AI request, {tokens} tokens.',
    other: 'This month on this device: {count} AI requests, {tokens} tokens.',
  },
  usageWithCost: {
    one: 'This month on this device: {count} AI request, {tokens} tokens, about ${cost}.',
    other: 'This month on this device: {count} AI requests, {tokens} tokens, about ${cost}.',
  },
  // Errors
  errorNotConfigured: 'AI is not set up. Add a provider and API key in Settings.',
  errorAuth: 'The API key was rejected. Check it in Settings.',
  errorRateLimit: 'The AI provider is busy or your usage limit was reached. Try again in a minute.',
  errorNetwork: 'Could not reach the AI provider. Check your internet connection.',
  errorRefused: 'The AI declined to answer this request.',
  errorTruncated: 'The answer was too long and got cut off.',
  errorInvalidOutput: 'The AI answer was not in the expected format. Try again.',
  errorBadRequest: 'The AI provider rejected the request (check the model name in Settings).',
  errorProvider: 'The AI provider had a problem. Try again later.',
};

/** Accepted differences from the usual checks (see shared/i18n/check.ts), by message name. */
export const exceptions: Exceptions = {
  // "Model" is the Dutch word too.
  same: { model: ['nl'] },
};
