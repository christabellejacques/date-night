'use client';

import { countdown, downloadIcs, googleCalendarUrl, upcomingPlans, whenText } from '@/lib/calendar';
import type { Idea } from '@/lib/types';

interface Props {
  ideas: Idea[];
  onDone: (idea: Idea) => void;
  onPlan: (idea: Idea) => void;
}

/** The band under the tabs: your next planned date with a countdown, or "Did you go?" for one that's passed. */
export function UpNext({ ideas, onDone, onPlan }: Props) {
  // Only look at the clock once there's something planned (and never while the page is pre-built).
  if (!ideas.some((x) => x.planned_for && !x.done)) return null;
  const { next, overdue } = upcomingPlans(ideas);
  const past = overdue[0];

  if (past) {
    return (
      <section className="upnext is-past" aria-label="Did you go?">
        <p>
          Did you go to <strong>{past.idea.title}</strong> on {whenText(past.at)}?
        </p>
        <div className="upnext-actions">
          <button className="btn btn-sun" onClick={() => onDone(past.idea)}>
            Yes, we did
          </button>
          <button className="btn btn-glass" onClick={() => onPlan(past.idea)}>
            Not yet, change the date
          </button>
        </div>
      </section>
    );
  }

  if (!next) return null;
  const { idea, at } = next;
  return (
    <section className="upnext" aria-label="Your next date">
      <p>
        <span className="upnext-count">Next date night {countdown(at)}</span>
        <strong>{idea.title}</strong> <span className="upnext-when">on {whenText(at)}</span>
      </p>
      <div className="upnext-actions">
        <a className="text-btn on-dark" href={googleCalendarUrl(idea, at)} target="_blank" rel="noopener noreferrer">
          Google Calendar
        </a>
        <button className="text-btn on-dark" onClick={() => downloadIcs(idea, at)}>
          Apple or Outlook
        </button>
        <button className="text-btn on-dark" onClick={() => onPlan(idea)}>
          Change
        </button>
      </div>
    </section>
  );
}
