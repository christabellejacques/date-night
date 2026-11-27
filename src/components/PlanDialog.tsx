'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { downloadIcs, googleCalendarUrl, suggestedStart, toInputs, whenText } from '@/lib/calendar';
import type { IdeaChanges } from '@/lib/client/api';
import type { Idea } from '@/lib/types';
import { Photo } from './Photo';

interface Props {
  idea: Idea;
  onSave: (id: string, changes: IdeaChanges) => void;
  onClose: () => void;
}

/** "Plan it": pick a day and time, add a note, then add it to your calendar. */
export function PlanDialog({ idea, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const initial = toInputs(idea.planned_for ? new Date(idea.planned_for) : suggestedStart());
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [note, setNote] = useState(idea.plan_note ?? '');
  const [saved, setSaved] = useState<Date | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const start = new Date(`${date}T${time || '19:30'}`);
  const valid = !Number.isNaN(start.getTime());

  function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    onSave(idea.id, { planned_for: start.toISOString(), plan_note: note.trim() });
    setSaved(start);
  }

  function unplan() {
    onSave(idea.id, { planned_for: null, plan_note: '' });
    onClose();
  }

  const planned = { ...idea, plan_note: note.trim() };

  return (
    <dialog
      ref={ref}
      className="sheet plan"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="plan-title"
    >
      <div className="sheet-in">
        <div className="sheet-photo">
          <Photo idea={idea} />
          <div className="plan-photo-text">
            <p>{saved ? 'It’s a date' : 'Plan a date'}</p>
            <h3>{idea.title}</h3>
          </div>
        </div>
        <div className="sheet-fields">
          <div className="sheet-head">
            <h2 id="plan-title">{saved ? 'Booked in' : 'When are you going?'}</h2>
            <button type="button" className="close" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>

          {saved ? (
            <>
              <p className="plan-when">{whenText(saved)}</p>
              <p className="hint">Add it to your calendar. Your partner can do the same from the home page.</p>
              <div className="cal-buttons">
                <a
                  className="btn btn-cherry"
                  href={googleCalendarUrl(planned, saved)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google Calendar
                </a>
                <button type="button" className="btn btn-outline" onClick={() => downloadIcs(planned, saved)}>
                  Apple or Outlook
                </button>
              </div>
              <div className="sheet-foot">
                <button type="button" className="text-btn" onClick={() => setSaved(null)}>
                  Change the time
                </button>
                <button type="button" className="btn btn-cherry" onClick={onClose}>
                  Done
                </button>
              </div>
            </>
          ) : (
            <form className="plan-form" onSubmit={save}>
              <div className="plan-row">
                <label className="field">
                  <span>Day</span>
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
                </label>
                <label className="field">
                  <span>Time</span>
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required step={300} />
                </label>
              </div>
              {valid && <p className="plan-when">{whenText(start)}</p>}
              <label className="field">
                <span>Anything to remember?</span>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={200}
                  rows={2}
                  placeholder="e.g. Table booked under Christabelle, dress code smart"
                />
              </label>
              <div className="sheet-foot">
                {idea.planned_for && (
                  <button type="button" className="text-btn danger" onClick={unplan}>
                    Cancel this plan
                  </button>
                )}
                <button type="submit" className="btn btn-cherry" disabled={!valid}>
                  {idea.planned_for ? 'Save new time' : 'Plan it'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </dialog>
  );
}
