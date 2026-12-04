/**
 * Filling in a company's application form (Ashby, Greenhouse) with what the person prepared in
 * Applycator. The script runs inside the form's own page, in the app's form browser
 * (ui/formFiller.ts). It only fills: the person checks the page and presses Submit themselves.
 *
 * `fillForm` must stay self-contained (no imports, no outside variables): it is turned into text
 * with toString() and run in the other page.
 */

export interface FillField {
  /** The form's own key for the field: Ashby's field path, Greenhouse's field name. */
  key: string;
  /** The question as written on the form, used when the key is not found. */
  label: string;
  input: 'text' | 'longtext' | 'single' | 'multi' | 'boolean' | 'file';
  value?: string;
  values?: string[];
  file?: { name: string; type: string; base64: string };
  /** Contact details the form may or may not ask for: not listed as missing when absent. */
  optional?: boolean;
}

export interface FillData {
  ats: 'ashby' | 'greenhouse';
  fields: FillField[];
  /** Shown at the top of the form page, in the app's language. */
  banner: { filled: string; check: string; yourself: string };
}

/** Runs in the form's page. Returns how many fields it filled (also shown in a banner there). */
export function fillForm(data: FillData): Promise<number> {
  const done: Set<string> = ((window as any).__applycatorDone ??= new Set<string>());
  const attached: Set<string> = ((window as any).__applycatorAttached ??= new Set<string>());
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const norm = (s: string) => s.replace(/[*\s]+/g, ' ').trim().toLowerCase();
  const esc = (s: string) => (window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/["\\]/g, '\\$&'));

  // React and similar keep their own copy of a field's value: set it the way typing would.
  function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function byKey(key: string): HTMLElement | null {
    return document.getElementById(key) ?? document.querySelector<HTMLElement>(`[name="${esc(key)}"]`);
  }

  /** The block of the page that holds a question, found by its label text. */
  function blockByLabel(label: string): HTMLElement | null {
    const want = norm(label);
    if (!want) return null;
    for (const el of document.querySelectorAll<HTMLElement>('label, legend, [class*="label"], [class*="question"] > div, h3, p')) {
      const text = norm(el.textContent ?? '');
      if (text && (text === want || (want.length > 20 && text.startsWith(want.slice(0, 60))))) {
        let block: HTMLElement | null = el;
        for (let i = 0; i < 5 && block; i++) {
          if (block.querySelector('input, textarea, select, button[role], [role="radio"], [role="checkbox"], [role="combobox"]')) return block;
          block = block.parentElement;
        }
      }
    }
    return null;
  }

  function clickOption(scope: ParentNode, value: string): boolean {
    const want = norm(value);
    // A labelled checkbox or radio, a button, or a list option whose text is the answer.
    for (const input of scope.querySelectorAll<HTMLInputElement>('input[type="checkbox"], input[type="radio"]')) {
      const text = norm(input.labels?.[0]?.textContent ?? input.name ?? input.value ?? '');
      if (text === want) {
        if (!input.checked) input.click();
        return true;
      }
    }
    for (const el of scope.querySelectorAll<HTMLElement>('button, [role="option"], [role="radio"], [role="checkbox"], label')) {
      if (norm(el.textContent ?? '') === want) {
        if (el.getAttribute('aria-pressed') !== 'true' && el.getAttribute('aria-checked') !== 'true' && el.getAttribute('aria-selected') !== 'true') {
          el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
          el.click();
        }
        return true;
      }
    }
    return false;
  }

  /** Drop-downs that are text boxes with a list (Greenhouse's): type the answer, then pick it. */
  async function pickFromList(input: HTMLInputElement, value: string): Promise<boolean> {
    input.focus();
    input.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    type(input, value);
    for (let i = 0; i < 20; i++) {
      await sleep(100);
      const listId = input.getAttribute('aria-controls');
      const list = (listId && document.getElementById(listId)) || document;
      const options = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
      const match = options.find((o) => norm(o.textContent ?? '') === norm(value));
      if (match) {
        match.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        match.click();
        input.blur();
        return true;
      }
    }
    input.blur();
    return false;
  }

  function attach(input: HTMLInputElement, file: NonNullable<FillField['file']>) {
    const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], file.name, { type: file.type }));
    input.files = transfer.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function fillOne(f: FillField): Promise<boolean> {
    const el = byKey(f.key);
    const block = (el && (el.closest('fieldset, [class*="field"], [class*="question"]') as HTMLElement | null)) || blockByLabel(f.label);
    if (f.input === 'file') {
      const input =
        (el instanceof HTMLInputElement && el.type === 'file' ? el : null) ??
        block?.querySelector<HTMLInputElement>('input[type="file"]') ??
        null;
      // Some forms upload the file at once and replace the field with the file's name.
      if (attached.has(f.key) && (!input || !input.isConnected || input.files?.length)) return true;
      if (!input || !f.file) return false;
      if (input.files?.[0]?.name === f.file.name) return true;
      if (!input.files?.length) {
        attach(input, f.file);
        attached.add(f.key);
      }
      return false;
    }
    if (f.input === 'text' || f.input === 'longtext') {
      const input = (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el : null) ?? block?.querySelector<HTMLInputElement | HTMLTextAreaElement>('textarea, input[type="text"], input:not([type])');
      if (!input || !f.value) return false;
      if (input.value === f.value) return true;
      if (!input.value) type(input, f.value);
      return false;
    }
    const values = f.values ?? (f.value ? [f.value] : []);
    if (!values.length) return false;
    if (el instanceof HTMLInputElement && el.getAttribute('role') === 'combobox') {
      let all = true;
      for (const v of values) all = (await pickFromList(el, v)) && all;
      return all;
    }
    const scope = block ?? document;
    return values.every((v) => clickOption(scope, v));
  }

  function banner(count: number, missed: FillField[]) {
    let box = document.getElementById('applycator-banner');
    if (!box) {
      box = document.createElement('div');
      box.id = 'applycator-banner';
      box.setAttribute('role', 'status');
      box.style.cssText =
        'position:sticky;top:0;z-index:2147483647;padding:10px 14px;background:#1b1915;color:#fffdf8;font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.2)';
      document.body.prepend(box);
    }
    box.textContent = `${data.banner.filled.replace('{count}', String(count))} ${data.banner.check}`;
    if (missed.length) {
      // What could not be filled (some sites only accept real taps), with the answer prepared for it.
      const list = document.createElement('ul');
      list.style.cssText = 'margin:6px 0 0;padding-left:18px;font-weight:400';
      const title = document.createElement('div');
      title.style.cssText = 'margin-top:6px';
      title.textContent = data.banner.yourself;
      for (const f of missed) {
        const li = document.createElement('li');
        const full = f.file ? f.file.name : (f.values ?? [f.value ?? '']).join(', ');
        const answer = full.length > 90 ? `${full.slice(0, 87)}…` : full;
        li.textContent = `${f.label.length > 70 ? `${f.label.slice(0, 67)}…` : f.label} → ${answer}`;
        list.append(li);
        const el = byKey(f.key);
        const block = (el && (el.closest('fieldset, [class*="field"], [class*="question"]') as HTMLElement | null)) || blockByLabel(f.label);
        if (block) block.style.outline = '3px solid #ffd84a';
      }
      box.append(title, list);
    }
  }

  return (async () => {
    // Forms are drawn after the page loads: try for a while, filling whatever has appeared.
    // A page that is still starting may redraw itself and wipe what was filled; wait for it.
    for (let i = 0; i < 20 && document.readyState !== 'complete'; i++) await sleep(250);
    await sleep(600);
    for (let round = 0; round < 16; round++) {
      for (const f of data.fields) {
        if (done.has(f.key)) continue;
        try {
          if (await fillOne(f)) done.add(f.key);
        } catch {
          // A field that cannot be filled is left for the person.
        }
      }
      if (done.size >= data.fields.length) break;
      await sleep(500);
    }
    banner(done.size, data.fields.filter((f) => !done.has(f.key) && !f.optional));
    return done.size;
  })();
}

/** The script text to run in the form's page. */
export const fillScript = (data: FillData) => `(${fillForm.toString()})(${JSON.stringify(data)});`;
