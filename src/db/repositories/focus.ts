import { db } from "@/db/database";
import type { FocusSession } from "@/lib/schemas";
import { nanoid } from "nanoid";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function getActiveSession(): Promise<FocusSession | undefined> {
  return db.focusSessions
    .where("status")
    .anyOf(["running", "paused"])
    .first();
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

/**
 * Start a new focus session with the given title.
 * Throws if a running or paused session already exists.
 */
export async function startSession(title: string): Promise<FocusSession> {
  const existing = await getActiveSession();
  if (existing) {
    throw new Error("A focus session is already active.");
  }

  const session: FocusSession = {
    id: nanoid(),
    title: title.trim() || "Focus session",
    status: "running",
    startedAt: new Date().toISOString(),
    runningSince: new Date().toISOString(),
    accumulatedMs: 0,
  };

  await db.focusSessions.add(session);
  return session;
}

/** Pause a running session, banking the elapsed time. */
export async function pauseSession(id: string): Promise<void> {
  await db.transaction("rw", db.focusSessions, async () => {
    const session = await db.focusSessions.get(id);
    if (!session || session.status !== "running") return;

    const now = new Date();
    const extra =
      session.runningSince != null
        ? Math.max(0, now.getTime() - new Date(session.runningSince).getTime())
        : 0;

    await db.focusSessions.update(id, {
      status: "paused",
      runningSince: null,
      accumulatedMs: session.accumulatedMs + extra,
    });
  });
}

/** Resume a paused session. */
export async function resumeSession(id: string): Promise<void> {
  await db.transaction("rw", db.focusSessions, async () => {
    const session = await db.focusSessions.get(id);
    if (!session || session.status !== "paused") return;

    await db.focusSessions.update(id, {
      status: "running",
      runningSince: new Date().toISOString(),
    });
  });
}

/** Finish a session, freezing the total duration. */
export async function finishSession(id: string): Promise<void> {
  await db.transaction("rw", db.focusSessions, async () => {
    const session = await db.focusSessions.get(id);
    if (!session || session.status === "finished") return;

    const now = new Date();
    const extra =
      session.runningSince != null
        ? Math.max(0, now.getTime() - new Date(session.runningSince).getTime())
        : 0;
    const durationMs = session.accumulatedMs + extra;

    await db.focusSessions.update(id, {
      status: "finished",
      runningSince: null,
      accumulatedMs: durationMs,
      finishedAt: now.toISOString(),
      durationMs,
    });
  });
}

/** Cancel and permanently delete an active session. */
export async function cancelSession(id: string): Promise<void> {
  await db.focusSessions.delete(id);
}

/** Delete a finished session from history. */
export async function deleteSession(id: string): Promise<void> {
  await db.focusSessions.delete(id);
}

/** Rename any session. */
export async function renameSession(id: string, title: string): Promise<void> {
  const trimmed = title.trim();
  if (!trimmed) return;
  await db.focusSessions.update(id, { title: trimmed });
}
