/** Extracts the text of a PDF on the device, keeping line breaks. */
export async function extractPdfText(file: Blob): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const lines: string[] = [];
    let line = '';
    let lastY: number | undefined;
    for (const it of content.items as { str?: string; transform?: number[]; hasEOL?: boolean }[]) {
      if (it.str === undefined) continue;
      const y = it.transform?.[5];
      if (lastY !== undefined && y !== undefined && Math.abs(y - lastY) > 2 && line.trim()) {
        lines.push(line.trimEnd());
        line = '';
      }
      line += it.str;
      if (it.hasEOL) {
        lines.push(line.trimEnd());
        line = '';
      }
      if (y !== undefined) lastY = y;
    }
    if (line.trim()) lines.push(line.trimEnd());
    pages.push(lines.join('\n'));
  }
  return pages.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function extractText(file: File): Promise<string> {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return extractPdfText(file);
  if (file.type.startsWith('text/') || /\.(txt|md|tex)$/i.test(file.name)) return file.text();
  return '';
}
