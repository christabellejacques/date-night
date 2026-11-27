'use client';

import { useState, type ClipboardEvent, type FormEvent } from 'react';
import { extractUrl } from '@/lib/text';

interface Props {
  busy: boolean;
  onImport: (url: string) => Promise<boolean>;
  onInvalid: () => void;
}

/** "Paste a TikTok link" bar. Pasting a link imports it straight away. */
export function LinkImporter({ busy, onImport, onInvalid }: Props) {
  const [value, setValue] = useState('');

  async function run(text: string) {
    const url = extractUrl(text);
    if (!url) return onInvalid();
    setValue(url);
    if (await onImport(url)) setValue('');
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!busy) void run(value);
  }

  function paste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text');
    if (!busy && extractUrl(text)) {
      e.preventDefault();
      void run(text);
    }
  }

  return (
    <section className="band importer">
      <div className="wrap">
        <form className={`link-bar${busy ? ' importing' : ''}`} onSubmit={submit} autoComplete="off">
          <label htmlFor="link-in">
            <strong>Saved something on TikTok?</strong> Paste the link and it’ll be added to the right category.
          </label>
          <div className="link-row">
            <input
              id="link-in"
              type="url"
              inputMode="url"
              placeholder="https://www.tiktok.com/@…/video/…"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onPaste={paste}
              readOnly={busy}
            />
            <button className="btn-c" type="submit" disabled={busy}>
              {busy ? 'Reading…' : 'Add link'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
