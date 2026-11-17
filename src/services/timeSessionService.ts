import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { TimeSession } from '../types/timeSession';
import { normalizeCompanyName } from '../utils/companyUtils';

const COLLECTION_NAME = 'time_sessions';
const LOCAL_STORAGE_KEY = 'ticketator_time_sessions';

function readLocalSessions(): TimeSession[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalSessions(sessions: TimeSession[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // ignore quota errors
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ts_${crypto.randomUUID()}`;
  }
  return `ts_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function cleanPayload<T extends object>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      (out as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}

export interface StartTimerInput {
  projectName: string;
  subSection?: string;
  note?: string;
  devId: string;
  devName: string;
  devEmail?: string;
}

export interface AddManualSessionInput extends StartTimerInput {
  startedAt: string;
  endedAt: string;
}

export const timeSessionService = {
  subscribeSessions(callback: (sessions: TimeSession[]) => void): () => void {
    try {
      const q = query(collection(db, COLLECTION_NAME), orderBy('startedAt', 'desc'));
      return onSnapshot(
        q,
        (snapshot) => {
          const list: TimeSession[] = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TimeSession, 'id'>)
          }));
          writeLocalSessions(list);
          callback(list);
        },
        (err) => {
          console.warn('Error subscribing to time_sessions, using local fallback:', err);
          callback(readLocalSessions());
        }
      );
    } catch (e) {
      console.warn('Fallback subscribing time_sessions:', e);
      callback(readLocalSessions());
      return () => {};
    }
  },

  async startTimer(input: StartTimerInput): Promise<TimeSession> {
    const nowIso = new Date().toISOString();
    const id = generateId();
    const session: TimeSession = {
      id,
      projectName: normalizeCompanyName(input.projectName) || input.projectName.trim() || 'Sin proyecto',
      ...(input.subSection?.trim() ? { subSection: input.subSection.trim() } : {}),
      ...(input.note?.trim() ? { note: input.note.trim() } : {}),
      devId: input.devId,
      devName: input.devName,
      ...(input.devEmail ? { devEmail: input.devEmail } : {}),
      startedAt: nowIso,
      source: 'timer',
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const local = readLocalSessions();
    writeLocalSessions([session, ...local]);

    try {
      await setDoc(doc(db, COLLECTION_NAME, id), cleanPayload(session));
    } catch (err) {
      console.warn('Could not persist startTimer to Firestore (kept locally):', err);
    }

    return session;
  },

  async stopTimer(sessionId: string, customEndedAtIso?: string): Promise<void> {
    const nowIso = customEndedAtIso || new Date().toISOString();
    const local = readLocalSessions();
    const updatedLocal = local.map((s) =>
      s.id === sessionId ? { ...s, endedAt: nowIso, updatedAt: nowIso } : s
    );
    writeLocalSessions(updatedLocal);

    try {
      await updateDoc(doc(db, COLLECTION_NAME, sessionId), {
        endedAt: nowIso,
        updatedAt: nowIso
      });
    } catch (err) {
      console.warn('Could not persist stopTimer to Firestore:', err);
    }
  },

  async addManualSession(input: AddManualSessionInput): Promise<TimeSession> {
    const nowIso = new Date().toISOString();
    const id = generateId();
    const session: TimeSession = {
      id,
      projectName: normalizeCompanyName(input.projectName) || input.projectName.trim() || 'Sin proyecto',
      ...(input.subSection?.trim() ? { subSection: input.subSection.trim() } : {}),
      ...(input.note?.trim() ? { note: input.note.trim() } : {}),
      devId: input.devId,
      devName: input.devName,
      ...(input.devEmail ? { devEmail: input.devEmail } : {}),
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      source: 'manual',
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const local = readLocalSessions();
    writeLocalSessions([session, ...local]);

    try {
      await setDoc(doc(db, COLLECTION_NAME, id), cleanPayload(session));
    } catch (err) {
      console.warn('Could not persist manual session to Firestore (kept locally):', err);
    }

    return session;
  },

  async updateSession(
    sessionId: string,
    patch: Partial<Pick<TimeSession, 'projectName' | 'subSection' | 'note' | 'startedAt' | 'endedAt'>>
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    const normalizedPatch: Record<string, unknown> = {
      ...patch,
      ...(patch.projectName !== undefined
        ? { projectName: normalizeCompanyName(patch.projectName) || patch.projectName.trim() || 'Sin proyecto' }
        : {}),
      updatedAt: nowIso
    };

    const local = readLocalSessions();
    writeLocalSessions(
      local.map((s) => (s.id === sessionId ? { ...s, ...normalizedPatch } as TimeSession : s))
    );

    try {
      await updateDoc(doc(db, COLLECTION_NAME, sessionId), cleanPayload(normalizedPatch));
    } catch (err) {
      console.warn('Could not update session in Firestore:', err);
    }
  },

  async deleteSession(sessionId: string): Promise<void> {
    const local = readLocalSessions();
    writeLocalSessions(local.filter((s) => s.id !== sessionId));

    try {
      await deleteDoc(doc(db, COLLECTION_NAME, sessionId));
    } catch (err) {
      console.warn('Could not delete session from Firestore:', err);
    }
  }
};
