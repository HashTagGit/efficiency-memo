import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { CheckInWithTag, Session, StartSessionInput, Tag } from "../types";
import { dbExecute, dbSelect } from "../../../lib/db";
import { hasProgressChanged, unrecordedAfterPendingCheckIn } from "../session-math";
import type { UncertainInterval } from "../timer-gaps";
import {
  clearSessionProgress,
  readSessionProgress,
  writeSessionProgress,
} from "../session-progress";

function mapSession(row: Record<string, unknown>): Session {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    started_at: String(row.started_at),
    ended_at: row.ended_at ? String(row.ended_at) : null,
    interval_minutes: Number(row.interval_minutes),
    elapsed_seconds: Number(row.elapsed_seconds ?? 0),
    recorded_seconds: 0,
    activity: String(row.activity ?? ""),
    default_tag_id: row.default_tag_id ? String(row.default_tag_id) : null,
    is_favorite: Boolean(row.is_favorite),
    synced: Boolean(row.synced),
  };
}

export interface SessionState {
  activeSession: Session | null;
  pendingCheckIn: CheckInWithTag | null;
  restoredUncertainInterval: UncertainInterval | null;
  loadSessions: (userId: string) => Promise<void>;
  startSession: (input: StartSessionInput) => Promise<Session>;
  saveProgress: (
    elapsedSeconds: number,
    recordedSeconds: number,
    uncertainInterval?: UncertainInterval | null,
  ) => void;
  createCheckIn: (durationSeconds: number) => Promise<void>;
  completeCheckIn: (tagId: string | null, note: string) => Promise<void>;
  endSession: (elapsedSeconds: number, recordedSeconds: number) => Promise<Session | null>;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [pendingCheckIn, setPendingCheckIn] = useState<CheckInWithTag | null>(null);
  const [restoredUncertainInterval, setRestoredUncertainInterval] = useState<UncertainInterval | null>(null);
  const activeRef = useRef(activeSession);
  const pendingRef = useRef(pendingCheckIn);
  const completingRef = useRef(false);
  const startingRef = useRef(false);
  const endingRef = useRef(false);
  activeRef.current = activeSession;
  pendingRef.current = pendingCheckIn;

  const loadSessions = useCallback(async (userId: string) => {
    const rows = await dbSelect<Record<string, unknown>>(
      "SELECT * FROM ch_sessions WHERE user_id = $1 AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1",
      [userId],
    );
    const active = rows[0] ? mapSession(rows[0]) : null;
    const stored = active ? readSessionProgress(active.id) : null;
    setRestoredUncertainInterval(stored?.uncertainInterval ?? null);
    setActiveSession(
      active && stored
        ? { ...active, elapsed_seconds: stored.elapsedSeconds, recorded_seconds: stored.recordedSeconds }
        : active,
    );
    if (active) {
      const [pending] = await dbSelect<CheckInWithTag>(
        "SELECT ci.id, ci.session_id, ci.checked_at, ci.skipped, ci.note, ci.duration_seconds, ci.synced, NULL AS tag_id, NULL AS tag_name, NULL AS tag_color FROM ch_check_ins ci WHERE ci.session_id = $1 AND ci.skipped = 0 AND NOT EXISTS (SELECT 1 FROM ch_check_in_entries e WHERE e.check_in_id = ci.id) ORDER BY ci.checked_at ASC LIMIT 1",
        [active.id],
      );
      if (pending) {
        setPendingCheckIn({ ...pending, skipped: Boolean(pending.skipped), duration_seconds: Number(pending.duration_seconds) });
      }
    }
  }, []);

  const startSession = useCallback(async ({ userId, intervalMinutes, activity, defaultTagId, favorite }: StartSessionInput) => {
    if (activeRef.current) return activeRef.current;
    if (startingRef.current) throw new Error("A session is already starting.");
    startingRef.current = true;
    const session: Session = {
      id: crypto.randomUUID(),
      user_id: userId,
      started_at: new Date().toISOString(),
      ended_at: null,
      interval_minutes: intervalMinutes,
      elapsed_seconds: 0,
      recorded_seconds: 0,
      activity: activity.trim(),
      default_tag_id: defaultTagId,
      is_favorite: favorite,
      synced: false,
    };
    try {
      await dbExecute(
        "INSERT INTO ch_sessions (id, user_id, started_at, ended_at, interval_minutes, elapsed_seconds, activity, default_tag_id, is_favorite, synced) VALUES ($1, $2, $3, NULL, $4, 0, $5, $6, $7, 0)",
        [session.id, session.user_id, session.started_at, session.interval_minutes, session.activity, session.default_tag_id, session.is_favorite ? 1 : 0],
      );
      writeSessionProgress({
        sessionId: session.id,
        elapsedSeconds: 0,
        recordedSeconds: 0,
        uncertainInterval: null,
      });
      activeRef.current = session;
      setActiveSession(session);
      return session;
    } finally {
      startingRef.current = false;
    }
  }, []);

  const saveProgress = useCallback((
    elapsedSeconds: number,
    recordedSeconds: number,
    uncertainInterval: UncertainInterval | null = null,
  ) => {
    const current = activeRef.current;
    if (!current) return;
    writeSessionProgress({
      sessionId: current.id,
      elapsedSeconds,
      recordedSeconds,
      uncertainInterval,
    });
    setActiveSession((session) => {
      if (!session || !hasProgressChanged(
        session.elapsed_seconds,
        session.recorded_seconds,
        elapsedSeconds,
        recordedSeconds,
      )) return session;
      return { ...session, elapsed_seconds: elapsedSeconds, recorded_seconds: recordedSeconds };
    });
  }, []);

  const createCheckIn = useCallback(async (durationSeconds: number) => {
    const current = activeRef.current;
    if (!current || pendingCheckIn) return;
    const checkIn: CheckInWithTag = {
      id: crypto.randomUUID(),
      session_id: current.id,
      checked_at: new Date().toISOString(),
      skipped: false,
      note: "",
      duration_seconds: durationSeconds,
      synced: false,
      tag_id: null,
      tag_name: null,
      tag_color: null,
    };
    await dbExecute(
      "INSERT INTO ch_check_ins (id, session_id, checked_at, skipped, note, duration_seconds, synced) VALUES ($1, $2, $3, 0, '', $4, 0)",
      [checkIn.id, checkIn.session_id, checkIn.checked_at, checkIn.duration_seconds],
    );
    setPendingCheckIn(checkIn);
  }, [pendingCheckIn]);

  const completeCheckIn = useCallback(async (tagId: string | null, note: string) => {
    const current = pendingCheckIn;
    if (!current || completingRef.current) return;
    completingRef.current = true;
    try {
      await dbExecute(
        "UPDATE ch_check_ins SET skipped = $1, note = $2, synced = 0 WHERE id = $3",
        [tagId === null ? 1 : 0, note.trim(), current.id],
      );
      if (tagId) {
        await dbExecute(
          "INSERT INTO ch_check_in_entries (id, check_in_id, tag_id, percentage, synced) VALUES ($1, $2, $3, 100, 0)",
          [crypto.randomUUID(), current.id, tagId],
        );
      }
      const progress = readSessionProgress(current.session_id);
      if (progress) saveProgress(
        progress.elapsedSeconds,
        progress.recordedSeconds + current.duration_seconds,
        progress.uncertainInterval,
      );
      setPendingCheckIn(null);
    } finally {
      completingRef.current = false;
    }
  }, [pendingCheckIn, saveProgress]);

  const endSession = useCallback(async (elapsedSeconds: number, recordedSeconds: number) => {
    const current = activeRef.current;
    if (!current) return null;
    if (endingRef.current) return null;
    endingRef.current = true;
    try {
    const progress = readSessionProgress(current.id);
    const finalElapsed = progress?.elapsedSeconds ?? elapsedSeconds;
    const finalRecorded = progress?.recordedSeconds ?? recordedSeconds;
    const endedAt = new Date().toISOString();
    await dbExecute(
      "UPDATE ch_sessions SET ended_at = $1, elapsed_seconds = $2, synced = 0 WHERE id = $3",
      [endedAt, finalElapsed, current.id],
    );
    const pending = pendingRef.current?.session_id === current.id ? pendingRef.current : null;
    if (pending) {
      await dbExecute(
        "UPDATE ch_check_ins SET skipped = $1, note = '', synced = 0 WHERE id = $2",
        [current.default_tag_id ? 0 : 1, pending.id],
      );
      if (current.default_tag_id) {
        await dbExecute(
          "INSERT INTO ch_check_in_entries (id, check_in_id, tag_id, percentage, synced) VALUES ($1, $2, $3, 100, 0)",
          [crypto.randomUUID(), pending.id, current.default_tag_id],
        );
      }
    }
    const remainder = unrecordedAfterPendingCheckIn(
      finalElapsed,
      finalRecorded,
      pending?.duration_seconds ?? 0,
    );
    if (remainder > 0) {
      const checkInId = crypto.randomUUID();
      await dbExecute(
        "INSERT INTO ch_check_ins (id, session_id, checked_at, skipped, note, duration_seconds, synced) VALUES ($1, $2, $3, $4, '', $5, 0)",
        [checkInId, current.id, endedAt, current.default_tag_id ? 0 : 1, remainder],
      );
      if (current.default_tag_id) {
        await dbExecute(
          "INSERT INTO ch_check_in_entries (id, check_in_id, tag_id, percentage, synced) VALUES ($1, $2, $3, 100, 0)",
          [crypto.randomUUID(), checkInId, current.default_tag_id],
        );
      }
    }
    clearSessionProgress();
    setPendingCheckIn(null);
    setRestoredUncertainInterval(null);
    activeRef.current = null;
    setActiveSession(null);
    return { ...current, ended_at: endedAt, elapsed_seconds: finalElapsed };
    } finally {
      endingRef.current = false;
    }
  }, []);

  return (
    <SessionContext.Provider value={{ activeSession, pendingCheckIn, restoredUncertainInterval, loadSessions, startSession, saveProgress, createCheckIn, completeCheckIn, endSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSessionContext(): SessionState {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSessionContext must be used within SessionProvider");
  return context;
}

export interface TagsState {
  tags: Tag[];
  loadTags: (userId: string) => Promise<void>;
  addTag: (name: string, color: string, userId: string) => Promise<void>;
  renameTag: (id: string, name: string) => Promise<void>;
  updateTag: (id: string, name: string, color: string) => Promise<void>;
  archiveTag: (id: string) => Promise<void>;
  unarchiveTag: (id: string) => Promise<void>;
  activeTags: () => Tag[];
}

const TagsContext = createContext<TagsState | null>(null);

export function TagsProvider({ children }: { children: ReactNode }) {
  const [tags, setTags] = useState<Tag[]>([]);
  const tagsRef = useRef(tags);
  tagsRef.current = tags;

  const loadTags = useCallback(async (userId: string) => {
    const rows = await dbSelect<Record<string, unknown>>(
      "SELECT * FROM ch_tags WHERE user_id = $1 ORDER BY created_at ASC",
      [userId],
    );
    setTags(rows.map((row) => ({
      id: String(row.id), user_id: String(row.user_id), name: String(row.name), color: String(row.color),
      is_archived: Boolean(row.is_archived), created_at: String(row.created_at), synced: Boolean(row.synced),
    })));
  }, []);

  const addTag = useCallback(async (name: string, color: string, userId: string) => {
    const tag: Tag = { id: crypto.randomUUID(), user_id: userId, name, color, is_archived: false, created_at: new Date().toISOString(), synced: false };
    await dbExecute(
      "INSERT INTO ch_tags (id, user_id, name, color, is_archived, created_at, synced) VALUES ($1, $2, $3, $4, 0, $5, 0)",
      [tag.id, tag.user_id, tag.name, tag.color, tag.created_at],
    );
    setTags((existing) => [...existing, tag]);
  }, []);

  const renameTag = useCallback(async (id: string, name: string) => {
    await dbExecute("UPDATE ch_tags SET name = $1, synced = 0 WHERE id = $2", [name, id]);
    setTags((existing) => existing.map((tag) => tag.id === id ? { ...tag, name, synced: false } : tag));
  }, []);

  const updateTag = useCallback(async (id: string, name: string, color: string) => {
    const trimmed = name.trim();
    if (!trimmed || !/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error("invalid-tag");
    const owner = tagsRef.current.find((tag) => tag.id === id)?.user_id;
    await dbExecute(
      "UPDATE ch_tags SET name = $1, color = $2, synced = 0 WHERE id = $3" + (owner ? " AND user_id = $4" : ""),
      owner ? [trimmed, color, id, owner] : [trimmed, color, id],
    );
    setTags((existing) => existing.map((tag) => tag.id === id ? { ...tag, name: trimmed, color, synced: false } : tag));
  }, []);

  const archiveTag = useCallback(async (id: string) => {
    await dbExecute("UPDATE ch_tags SET is_archived = 1, synced = 0 WHERE id = $1", [id]);
    setTags((existing) => existing.map((tag) => tag.id === id ? { ...tag, is_archived: true, synced: false } : tag));
  }, []);

  const unarchiveTag = useCallback(async (id: string) => {
    const owner = tagsRef.current.find((tag) => tag.id === id)?.user_id;
    await dbExecute(
      "UPDATE ch_tags SET is_archived = 0, synced = 0 WHERE id = $1" + (owner ? " AND user_id = $2" : ""),
      owner ? [id, owner] : [id],
    );
    setTags((existing) => existing.map((tag) => tag.id === id ? { ...tag, is_archived: false, synced: false } : tag));
  }, []);

  const activeTags = useCallback(() => tagsRef.current.filter((tag) => !tag.is_archived), []);

  return (
    <TagsContext.Provider value={{ tags, loadTags, addTag, renameTag, updateTag, archiveTag, unarchiveTag, activeTags }}>
      {children}
    </TagsContext.Provider>
  );
}

export function useTagsContext(): TagsState {
  const context = useContext(TagsContext);
  if (!context) throw new Error("useTagsContext must be used within TagsProvider");
  return context;
}
