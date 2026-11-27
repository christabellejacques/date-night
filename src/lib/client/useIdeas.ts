'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Account, Features, Idea, Votes } from '@/lib/types';
import type { IdeaCreateInput } from '@/lib/validation';
import { AuthError, NoCoupleError, api, errorMessage, type IdeaChanges, type PhotoInput } from './api';

export type Status = 'loading' | 'signed_out' | 'no_couple' | 'ready' | 'error';
export type Notify = (message: string, undo?: () => void) => void;

const POLL_MS = 30_000;
const NO_VOTES: Votes = { mine: {}, matches: [], partnerVoted: 0 };

type ListData = { ideas: Idea[]; features: Features; votes: Votes; account: Account };

const statusFor = (e: unknown): Status | null =>
  e instanceof AuthError ? 'signed_out' : e instanceof NoCoupleError ? 'no_couple' : null;

/** Holds the shared list, keeps it in sync with the server and exposes optimistic actions. */
export function useIdeas(notify: Notify) {
  const [status, setStatus] = useState<Status>('loading');
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [votes, setVotes] = useState<Votes>(NO_VOTES);
  const [account, setAccount] = useState<Account | null>(null);
  const [loadError, setLoadError] = useState('');
  const [syncedAt, setSyncedAt] = useState<Date | null>(null);
  const [features, setFeatures] = useState<Features>({ claude: false, photos: false });
  const ideasRef = useRef(ideas);
  useEffect(() => {
    ideasRef.current = ideas;
  }, [ideas]);

  // Bumped on every local change, so a background refresh that started earlier
  // can't overwrite (or duplicate) something you've just done.
  const version = useRef(0);

  const fail = useCallback(
    (e: unknown, what: string) => {
      const s = statusFor(e);
      if (s) setStatus(s);
      else notify(`${what}: ${errorMessage(e)}`);
    },
    [notify],
  );

  const applyList = useCallback((data: ListData) => {
    setIdeas(data.ideas);
    setFeatures(data.features);
    setVotes(data.votes);
    setAccount(data.account);
    setSyncedAt(new Date());
    setStatus('ready');
  }, []);

  const applyLoadError = useCallback((e: unknown) => {
    const s = statusFor(e);
    if (s) return setStatus(s);
    setLoadError(errorMessage(e));
    setStatus((cur) => (cur === 'loading' ? 'error' : cur));
  }, []);

  const refresh = useCallback(() => {
    const started = version.current;
    return api.list().then((data) => {
      if (version.current === started) applyList(data);
    }, applyLoadError);
  }, [applyList, applyLoadError]);

  // First load.
  useEffect(() => {
    let alive = true;
    api.list().then(
      (data) => alive && applyList(data),
      (e) => alive && applyLoadError(e),
    );
    return () => {
      alive = false;
    };
  }, [applyList, applyLoadError]);

  // Pick up your partner's changes: poll while the tab is visible, and refresh when you come back to it.
  useEffect(() => {
    if (status !== 'ready') return;
    const tick = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [status, refresh]);

  const update = useCallback(
    async (id: string, changes: IdeaChanges) => {
      const before = ideasRef.current.find((x) => x.id === id);
      if (!before) return;
      version.current += 1;
      setIdeas((list) => list.map((x) => (x.id === id ? { ...x, ...changes } : x)));
      try {
        const saved = await api.update(id, changes);
        version.current += 1;
        setIdeas((list) => list.map((x) => (x.id === id ? saved : x)));
      } catch (e) {
        setIdeas((list) => list.map((x) => (x.id === id ? before : x)));
        fail(e, 'Couldn’t save');
      }
    },
    [fail],
  );

  const create = useCallback(
    async (input: IdeaCreateInput & { autoPhoto?: boolean }): Promise<Idea | null> => {
      try {
        version.current += 1;
        const idea = await api.create(input);
        version.current += 1;
        setIdeas((list) => [idea, ...list.filter((x) => x.id !== idea.id)]);
        return idea;
      } catch (e) {
        fail(e, 'Couldn’t add');
        return null;
      }
    },
    [fail],
  );

  const remove = useCallback(
    async (id: string) => {
      const old = ideasRef.current.find((x) => x.id === id);
      if (!old) return;
      version.current += 1;
      setIdeas((list) => list.filter((x) => x.id !== id));
      try {
        await api.remove(id);
        version.current += 1;
        notify(`Removed “${old.title}”`, () => {
          const { id: _id, created_at: _created, couple_id: _c, created_by: _b, ...rest } = old;
          void create(rest);
        });
      } catch (e) {
        setIdeas((list) => [old, ...list]);
        fail(e, 'Couldn’t delete');
      }
    },
    [create, fail, notify],
  );

  /** Changes an idea's photo. Returns true on success. */
  const setPhoto = useCallback(
    async (id: string, input: PhotoInput): Promise<boolean> => {
      try {
        version.current += 1;
        const saved = await api.setPhoto(id, input);
        version.current += 1;
        setIdeas((list) => list.map((x) => (x.id === id ? saved : x)));
        return true;
      } catch (e) {
        fail(e, 'Couldn’t change the photo');
        return false;
      }
    },
    [fail],
  );

  /** Imports a link. Returns the idea (new or existing) or null on failure. */
  const importLink = useCallback(
    async (url: string): Promise<{ idea: Idea; duplicate: boolean } | null> => {
      try {
        version.current += 1;
        const { idea, duplicate = false } = await api.importLink(url);
        version.current += 1;
        if (!duplicate) setIdeas((list) => [idea, ...list.filter((x) => x.id !== idea.id)]);
        return { idea, duplicate };
      } catch (e) {
        fail(e, 'Couldn’t add that link');
        return null;
      }
    },
    [fail],
  );

  /** "Both say yes": records your vote. Returns true if it's a match. */
  const vote = useCallback(
    async (ideaId: string, yes: boolean): Promise<boolean> => {
      version.current += 1;
      setVotes((v) => ({ ...v, mine: { ...v.mine, [ideaId]: yes } }));
      try {
        const res = await api.vote(ideaId, yes);
        version.current += 1;
        setVotes(res.votes);
        return res.match;
      } catch (e) {
        setVotes((v) => {
          const mine = { ...v.mine };
          delete mine[ideaId];
          return { ...v, mine };
        });
        fail(e, 'Couldn’t save your answer');
        return false;
      }
    },
    [fail],
  );

  const clearVotes = useCallback(async () => {
    try {
      version.current += 1;
      setVotes(await api.clearVotes());
    } catch (e) {
      fail(e, 'Couldn’t start again');
    }
  }, [fail]);

  return {
    status,
    ideas,
    votes,
    account,
    setAccount,
    features,
    loadError,
    syncedAt,
    refresh,
    update,
    create,
    remove,
    setPhoto,
    importLink,
    vote,
    clearVotes,
  };
}
