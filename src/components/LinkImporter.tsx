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
    <form className={`importer${busy ? ' is-busy' : ''}`} onSubmit={submit} autoComplete="off">
      <label htmlFor="link-in" className="importer-label">
        Saw something on TikTok? Paste the link and we’ll file it under the right tab, with its picture.
      </label>
      <div className="importer-row">
        <input
          id="link-in"
          type="url"
          inputMode="url"
          placeholder="Paste a TikTok, Instagram or website link"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPaste={paste}
          readOnly={busy}
        />
        <button className="btn btn-cherry" type="submit" disabled={busy}>
          {busy ? 'Adding…' : 'Add link'}
        </button>
      </div>
    </form>
  );
}
