/**
 * Applying on the company's site: what is still missing, and opening the form with everything
 * prepared filled in (phone apps, Ashby and Greenhouse), or next to a panel to copy from.
 */
import { Capacitor } from '@capacitor/core';
import { db } from './db';
import type { Application, Profile, SubmitItem } from './core/types';
import { isTextItem } from './core/domain';
import { detectAts } from './core/ats';
import { fillScript, type FillData, type FillField } from './core/autofill';
import { FormFiller, canFillForms } from './native/formFiller';
import { t } from './i18n';

/** Whether an item has what the form needs. Marking it Ready or Submitted counts too. */
export function isComplete(item: SubmitItem): boolean {
  if (item.status === 'ready' || item.status === 'submitted') return true;
  if (item.options?.length) return Boolean(item.answer?.length);
  if (isTextItem(item.kind)) return Boolean(item.content.trim());
  if (item.kind === 'cv' || item.kind === 'file') return Boolean(item.documentId);
  return false;
}

export const stillToDo = (items: SubmitItem[]) => items.filter((i) => i.required && !isComplete(i));

/** Forms this app can fill in itself. */
export function fillableAts(url: string): 'ashby' | 'greenhouse' | undefined {
  const ref = detectAts(url);
  return ref.jobId && (ref.ats === 'ashby' || ref.ats === 'greenhouse') ? ref.ats : undefined;
}

export const canPrefill = (url: string) => Boolean(fillableAts(url)) && canFillForms();

/** Ashby shows the form on its own page; Greenhouse at the bottom of the job page. */
export function formUrl(url: string): string {
  const clean = url.trim().split('#')[0];
  if (fillableAts(clean) === 'ashby' && !/\/application\/?(\?|$)/.test(clean)) return clean.replace(/\/?(\?.*)?$/, '/application$1');
  return clean;
}

async function fileOf(documentId: string | undefined): Promise<FillField['file']> {
  const doc = documentId ? await db.documents.get(documentId) : undefined;
  if (!doc?.blob) return undefined;
  const bytes = new Uint8Array(await doc.blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const type = doc.mime || doc.blob.type || 'application/pdf';
  const name = /\.\w{2,4}$/.test(doc.name) ? doc.name : `${doc.name}.${type.includes('pdf') ? 'pdf' : 'docx'}`;
  return { name, type, base64: btoa(binary) };
}

/** Everything to put into the form, keyed the way the form names its fields. */
export async function fillData(ats: 'ashby' | 'greenhouse', items: SubmitItem[], profile: Profile): Promise<FillData> {
  const fields: FillField[] = [];
  const contact = (key: string, label: string, value: string) => value.trim() && fields.push({ key, label, input: 'text', value: value.trim(), optional: true });
  if (ats === 'ashby') {
    contact('_systemfield_name', 'Name', profile.name); // i18n-ignore: the form's own label
    contact('_systemfield_email', 'Email', profile.email); // i18n-ignore: the form's own label
    contact('_systemfield_phone', 'Phone', profile.phone); // i18n-ignore: the form's own label
  } else {
    const [first, ...rest] = profile.name.trim().split(/\s+/);
    contact('first_name', 'First Name', first ?? ''); // i18n-ignore: the form's own label
    contact('last_name', 'Last Name', rest.join(' ')); // i18n-ignore: the form's own label
    contact('email', 'Email', profile.email); // i18n-ignore: the form's own label
    contact('phone', 'Phone', profile.phone); // i18n-ignore: the form's own label
  }
  for (const item of items) {
    if (!item.fieldKey || !item.input) continue;
    const base = { key: item.fieldKey, label: item.label, input: item.input };
    if (item.input === 'file') {
      // A letter written in the app goes to a form that wants a file: listed for the person to attach.
      const file = await fileOf(item.documentId);
      if (file) fields.push({ ...base, file });
      else if (item.content.trim()) fields.push({ ...base, value: item.content.trim() });
    } else if (item.options?.length) {
      if (item.answer?.length) fields.push({ ...base, values: item.answer });
    } else if (item.content.trim()) {
      fields.push({ ...base, value: item.content.trim() });
    }
  }
  return { ats, fields, banner: { filled: t('submit.bannerFilled'), check: t('submit.bannerCheck'), yourself: t('submit.bannerYourself') } };
}

/** Opens the company's form. Resolves once the person is back (phone apps) or straight away (browser). */
export async function openForm(app: Application, items: SubmitItem[], profile: Profile, companyName: string): Promise<'filled' | 'opened'> {
  const url = formUrl(app.jobUrl);
  const ats = fillableAts(url);
  if (ats && canFillForms()) {
    const data = await fillData(ats, items, profile);
    await FormFiller.open({ url, script: fillScript(data), title: companyName || app.title, doneLabel: t('submit.formDone') });
    return 'filled';
  }
  if (Capacitor.isNativePlatform()) await (await import('@capacitor/browser')).Browser.open({ url });
  else window.open(url, '_blank', 'noopener');
  return 'opened';
}
