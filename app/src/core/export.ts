import { Capacitor } from '@capacitor/core';
import type { Profile } from './types';
import { slugify } from './domain';
import { formatTag, t } from '../i18n';

export interface LetterData {
  profile: Profile;
  company: string;
  role: string;
  body: string;
  date: Date;
}

const contactLine = (p: Profile) => [p.email, p.phone, p.address, p.links].filter(Boolean).join('  ·  ');
const dateLine = (d: Date) => d.toLocaleDateString(formatTag(), { day: 'numeric', month: 'long', year: 'numeric' });
const paragraphs = (body: string) =>
  body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

export const letterFileName = (d: LetterData, ext: string) => {
  const start = t('exporting.letterFileName');
  return `${slugify(`${start} ${d.company} ${d.role}`).slice(0, 60) || slugify(start)}.${ext}`;
};

export function letterAsText(d: LetterData): string {
  const head = [d.profile.name, contactLine(d.profile)].filter(Boolean).join('\n');
  return [head, dateLine(d.date), d.company, d.body.trim()].filter(Boolean).join('\n\n') + '\n';
}

/** A simple, clean one-column letter. */
export async function letterAsPdf(d: LetterData): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 64;
  const width = pdf.internal.pageSize.getWidth() - margin * 2;
  const bottom = pdf.internal.pageSize.getHeight() - margin;
  let y = margin;

  const write = (text: string, size: number, style: 'normal' | 'bold', gapAfter: number, color = 20) => {
    pdf.setFont('helvetica', style);
    pdf.setFontSize(size);
    pdf.setTextColor(color);
    const lineHeight = size * 1.45;
    for (const line of pdf.splitTextToSize(text, width) as string[]) {
      if (y + lineHeight > bottom) {
        pdf.addPage();
        y = margin;
      }
      pdf.text(line, margin, y + size);
      y += lineHeight;
    }
    y += gapAfter;
  };

  if (d.profile.name) write(d.profile.name, 16, 'bold', 2);
  const contact = contactLine(d.profile);
  if (contact) write(contact, 9.5, 'normal', 18, 90);
  write(dateLine(d.date), 11, 'normal', 10);
  if (d.company) write(d.company, 11, 'normal', 14);
  for (const para of paragraphs(d.body)) {
    para.split('\n').forEach((line, i, all) => write(line, 11, 'normal', i === all.length - 1 ? 10 : 0));
  }
  return pdf.output('blob');
}

export async function letterAsDocx(d: LetterData): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun } = await import('docx');
  const para = (text: string, opts: { bold?: boolean; size?: number; color?: string; after?: number } = {}) =>
    new Paragraph({
      spacing: { after: opts.after ?? 200, line: 300 },
      children: text.split('\n').map(
        (line, i) =>
          new TextRun({ text: line, break: i ? 1 : 0, bold: opts.bold, size: opts.size ?? 22, color: opts.color, font: 'Calibri' }),
      ),
    });
  const children = [];
  if (d.profile.name) children.push(para(d.profile.name, { bold: true, size: 32, after: 40 }));
  const contact = contactLine(d.profile);
  if (contact) children.push(para(contact, { size: 19, color: '5A5A5A', after: 360 }));
  children.push(para(dateLine(d.date)));
  if (d.company) children.push(para(d.company, { after: 280 }));
  for (const p of paragraphs(d.body)) children.push(para(p));
  const doc = new Document({ sections: [{ properties: { page: { margin: { top: 1300, bottom: 1300, left: 1300, right: 1300 } } }, children }] });
  return Packer.toBlob(doc);
}

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Phone: opens the Android share sheet with the file. Browser: downloads it. */
export async function saveOrShare(name: string, blob: Blob): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const written = await Filesystem.writeFile({ path: name, data: await toBase64(blob), directory: Directory.Cache });
    await Share.share({ title: name, files: [written.uri] });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function shareText(title: string, text: string): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    const { Share } = await import('@capacitor/share');
    await Share.share({ title, text });
    return true;
  }
  if (navigator.share) {
    await navigator.share({ title, text });
    return true;
  }
  return false;
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    el.remove();
  }
}
