'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { CATEGORIES, type CategoryId } from '@/lib/categories';
import { shrinkPhoto, type IdeaChanges, type PhotoInput } from '@/lib/client/api';
import type { Features, Idea } from '@/lib/types';
import type { IdeaCreateInput } from '@/lib/validation';
import { Photo } from './Photo';

export type DialogMode = { type: 'create'; cat: CategoryId } | { type: 'edit'; idea: Idea };

interface Props {
  mode: DialogMode;
  features: Features;
  onCreate: (input: IdeaCreateInput & { autoPhoto?: boolean }) => Promise<Idea | null>;
  onUpdate: (id: string, changes: IdeaChanges) => void;
  onSetPhoto: (id: string, input: PhotoInput) => Promise<boolean>;
  onDelete: (id: string) => void;
  onClose: () => void;
}

/** Add a new idea, or edit one: name, place, note, category, cost and photo. */
export function IdeaDialog({ mode, features, onCreate, onUpdate, onSetPhoto, onDelete, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const editing = mode.type === 'edit' ? mode.idea : null;

  const [title, setTitle] = useState(editing?.title ?? '');
  const [location, setLocation] = useState(editing?.location ?? '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [cat, setCat] = useState<CategoryId>(editing?.cat ?? (mode.type === 'create' ? mode.cat : 'activities'));
  const [cost, setCost] = useState<Idea['cost']>(editing?.cost ?? 2);

  // Photo chosen while adding a new idea; uploaded once the idea exists.
  const [pending, setPending] = useState<{ blob: Blob; preview: string } | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState('');
  const [pendingLink, setPendingLink] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  useEffect(
    () => () => {
      if (pending) URL.revokeObjectURL(pending.preview);
    },
    [pending],
  );

  async function choosePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('Preparing photo…');
    const blob = await shrinkPhoto(file);
    if (editing) {
      setBusy('Uploading photo…');
      await onSetPhoto(editing.id, blob);
    } else {
      setPending({ blob, preview: URL.createObjectURL(blob) });
      setPendingLink('');
    }
    setBusy(null);
  }

  async function useLink() {
    const url = link.trim();
    if (!/^https:\/\//i.test(url)) return;
    if (editing) {
      setBusy('Saving photo…');
      if (await onSetPhoto(editing.id, { url })) {
        setLinkOpen(false);
        setLink('');
      }
      setBusy(null);
    } else {
      setPendingLink(url);
      setPending(null);
      setLinkOpen(false);
      setLink('');
    }
  }

  async function findPhoto() {
    if (!editing) return;
    setBusy('Finding a photo…');
    await onSetPhoto(editing.id, { auto: true });
    setBusy(null);
  }

  async function removePhoto() {
    if (editing) {
      setBusy('Removing photo…');
      await onSetPhoto(editing.id, { remove: true });
      setBusy(null);
    } else {
      setPending(null);
      setPendingLink('');
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const fields = { title: title.trim(), location: location.trim(), note: note.trim(), cat, cost };
    if (editing) {
      const changes: IdeaChanges = {};
      (Object.keys(fields) as (keyof typeof fields)[]).forEach((k) => {
        if (fields[k] !== editing[k]) (changes as Record<string, unknown>)[k] = fields[k];
      });
      if (Object.keys(changes).length) onUpdate(editing.id, changes);
      onClose();
      return;
    }
    setBusy('Saving…');
    // With our own photo on the way, skip the automatic stock photo.
    const created = await onCreate({ ...fields, autoPhoto: !pending && !pendingLink });
    if (created && pending) await onSetPhoto(created.id, pending.blob);
    if (created && pendingLink) await onSetPhoto(created.id, { url: pendingLink });
    setBusy(null);
    if (created) onClose();
  }

  const hasPhoto = editing ? !!(editing.photo || editing.thumb) : !!(pending || pendingLink);

  return (
    <dialog
      ref={ref}
      className="sheet"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      aria-labelledby="sheet-title"
    >
      <form className="sheet-in" onSubmit={submit}>
        <div className="sheet-photo">
          {pending ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="photo" src={pending.preview} alt="" />
          ) : pendingLink ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="photo" src={pendingLink} alt="" referrerPolicy="no-referrer" />
          ) : (
            <Photo idea={editing ?? { photo: null, thumb: null, cat }} />
          )}
          {busy && <div className="sheet-busy">{busy}</div>}
          <div className="photo-tools">
            <label className="btn btn-glass">
              {hasPhoto ? 'Change photo' : 'Upload a photo'}
              <input type="file" accept="image/*" onChange={choosePhoto} hidden disabled={!!busy} />
            </label>
            <button type="button" className="btn btn-glass" onClick={() => setLinkOpen((v) => !v)} disabled={!!busy}>
              Paste image link
            </button>
            {editing && features.photos && (
              <button type="button" className="btn btn-glass" onClick={findPhoto} disabled={!!busy}>
                Find a photo
              </button>
            )}
            {hasPhoto && (
              <button type="button" className="text-btn on-dark" onClick={removePhoto} disabled={!!busy}>
                Remove
              </button>
            )}
          </div>
          {linkOpen && (
            <div className="link-pop">
              <input
                type="url"
                placeholder="https://… (right-click a picture, Copy image address)"
                aria-label="Image link"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                autoFocus
              />
              <button
                type="button"
                className="btn btn-sun"
                onClick={useLink}
                disabled={!/^https:\/\//i.test(link.trim())}
              >
                Use this
              </button>
            </div>
          )}
        </div>

        <div className="sheet-fields">
          <div className="sheet-head">
            <h2 id="sheet-title">{editing ? 'Edit idea' : 'Add an idea'}</h2>
            <button type="button" className="close" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>

          <label className="field">
            <span>Name</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              required
              placeholder="e.g. Sushi at Dinings"
            />
          </label>
          <label className="field">
            <span>Where</span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              maxLength={120}
              placeholder="e.g. Marylebone, London"
            />
          </label>
          <label className="field">
            <span>Note</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder="What to book, when to go, what to order"
            />
          </label>

          <fieldset className="field">
            <legend>Category</legend>
            <div className="choices">
              {CATEGORIES.map((c) => (
                <label key={c.id} className="choice">
                  <input type="radio" name="cat" value={c.id} checked={cat === c.id} onChange={() => setCat(c.id)} />
                  <span>{c.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="field">
            <legend>Cost for two</legend>
            <div className="choices">
              {([1, 2, 3] as const).map((n) => (
                <label key={n} className="choice">
                  <input type="radio" name="cost" value={n} checked={cost === n} onChange={() => setCost(n)} />
                  <span>{n === 1 ? '£ Cheap or free' : n === 2 ? '££ Mid-range' : '£££ Splurge'}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {!editing && !hasPhoto && features.photos && (
            <p className="hint">No photo? We’ll find one that matches the name.</p>
          )}

          <div className="sheet-foot">
            {editing &&
              (confirmDelete ? (
                <span className="confirm">
                  Delete this idea?{' '}
                  <button
                    type="button"
                    className="text-btn danger"
                    onClick={() => {
                      onDelete(editing.id);
                      onClose();
                    }}
                  >
                    Yes, delete
                  </button>{' '}
                  <button type="button" className="text-btn" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </button>
                </span>
              ) : (
                <button type="button" className="text-btn danger" onClick={() => setConfirmDelete(true)}>
                  Delete
                </button>
              ))}
            <button type="submit" className="btn btn-cherry" disabled={!!busy || !title.trim()}>
              {editing ? 'Save changes' : 'Add idea'}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
