import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import type { CharacterAppearance, CharacterGender } from '../config/characterPresets';
import { db, handleFirestoreError, OperationType } from '../firebase';

const VISITOR_SESSION_KEY = 'caed-plaza-visitor-session-v1';
const LAST_CHECKIN_KEY = 'caed-plaza-last-checkin-v1';
const DEFAULT_VISITOR_NAME = 'Plaza Guest';

export interface VisitorRecord {
  id: string;
  visitorName: string;
  gender: CharacterGender;
  outfit: string;
  dateKey: string;
  sessionId: string;
  visitedAtMs: number;
}

export interface DailyVisitorCount {
  dateKey: string;
  label: string;
  count: number;
}

export interface VisitorDashboardState {
  todayDateKey: string;
  todayCount: number;
  totalVisits: number;
  dailyCounts: DailyVisitorCount[];
  visitors: VisitorRecord[];
  loading: boolean;
  error: string | null;
}

export function getTodayDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateKeyLabel(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Today';
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getOrCreateSessionId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
        : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
    const created = `v_${randomPart}`;
    window.localStorage.setItem(VISITOR_SESSION_KEY, created);
    return created;
  } catch {
    return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

interface StoredCheckInMarker {
  dateKey: string;
  visitorName: string;
  gender: CharacterGender;
  outfit: string;
}

function readLastCheckIn(): StoredCheckInMarker | null {
  try {
    const raw = window.localStorage.getItem(LAST_CHECKIN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredCheckInMarker;
  } catch {
    return null;
  }
}

function writeLastCheckIn(marker: StoredCheckInMarker): void {
  try {
    window.localStorage.setItem(LAST_CHECKIN_KEY, JSON.stringify(marker));
  } catch {
    // Ignore private browsing storage limits
  }
}

export async function recordVisitorCheckIn(appearance: CharacterAppearance): Promise<void> {
  const dateKey = getTodayDateKey();
  const sessionId = getOrCreateSessionId();
  const cleanName = (appearance.guestName.trim() || DEFAULT_VISITOR_NAME).slice(0, 24);
  const outfit = (appearance.outfit.trim() || 'jacket').slice(0, 24);
  const gender: CharacterGender = appearance.gender === 'female' ? 'female' : 'male';

  const prev = readLastCheckIn();
  if (
    prev &&
    prev.dateKey === dateKey &&
    prev.visitorName === cleanName &&
    prev.gender === gender &&
    prev.outfit === outfit
  ) {
    return;
  }

  // Unique immutable doc ID per check-in (passes ^[a-zA-Z0-9_-]{1,128}$)
  const suffix = Math.random().toString(36).slice(2, 8);
  const visitorDocId = `${dateKey}_${sessionId}_${Date.now().toString(36)}_${suffix}`.slice(0, 120);
  const docPath = `visitors/${visitorDocId}`;

  try {
    await setDoc(doc(db, 'visitors', visitorDocId), {
      visitorName: cleanName,
      gender,
      outfit,
      dateKey,
      sessionId,
      visitedAt: serverTimestamp(),
    });
    writeLastCheckIn({
      dateKey,
      visitorName: cleanName,
      gender,
      outfit,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

const VISITOR_QUERY_FLOOR = Timestamp.fromDate(new Date(Date.UTC(2020, 0, 1)));

export function subscribeToVisitors(
  onUpdate: (state: VisitorDashboardState) => void,
): () => void {
  const visitorsRef = collection(db, 'visitors');
  const visitorsQuery = query(
    visitorsRef,
    where('visitedAt', '>=', VISITOR_QUERY_FLOOR),
    orderBy('visitedAt', 'desc'),
    limit(500),
  );

  return onSnapshot(
    visitorsQuery,
    (snapshot) => {
      const todayDateKey = getTodayDateKey();
      const rawEntries: VisitorRecord[] = [];

      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const visitorName = typeof d.visitorName === 'string' ? d.visitorName : DEFAULT_VISITOR_NAME;
        const gender: CharacterGender = d.gender === 'female' ? 'female' : 'male';
        const outfit = typeof d.outfit === 'string' ? d.outfit : 'jacket';
        const dateKey = typeof d.dateKey === 'string' ? d.dateKey : todayDateKey;
        const sessionId = typeof d.sessionId === 'string' ? d.sessionId : docSnap.id;
        const ts = d.visitedAt as Timestamp | null | undefined;
        const visitedAtMs = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();

        rawEntries.push({
          id: docSnap.id,
          visitorName,
          gender,
          outfit,
          dateKey,
          sessionId,
          visitedAtMs,
        });
      });

      // Deduplicate same visitor session on the same day, preferring named check-ins & latest look
      const dedupedByDaySession = new Map<string, VisitorRecord>();
      for (const entry of rawEntries) {
        const key = `${entry.dateKey}__${entry.sessionId}`;
        const existing = dedupedByDaySession.get(key);
        if (!existing) {
          dedupedByDaySession.set(key, entry);
        } else {
          const existingIsDefault = existing.visitorName === DEFAULT_VISITOR_NAME;
          const entryIsDefault = entry.visitorName === DEFAULT_VISITOR_NAME;
          if (existingIsDefault && !entryIsDefault) {
            dedupedByDaySession.set(key, entry);
          } else if (existingIsDefault === entryIsDefault && entry.visitedAtMs > existing.visitedAtMs) {
            dedupedByDaySession.set(key, entry);
          }
        }
      }

      const visitors = Array.from(dedupedByDaySession.values()).sort(
        (a, b) => b.visitedAtMs - a.visitedAtMs,
      );

      // Aggregate unique visitors per calendar day
      const countsMap = new Map<string, number>();
      for (const v of visitors) {
        countsMap.set(v.dateKey, (countsMap.get(v.dateKey) ?? 0) + 1);
      }

      const dailyCounts: DailyVisitorCount[] = Array.from(countsMap.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([dateKey, count]) => ({
          dateKey,
          label: formatDateKeyLabel(dateKey, todayDateKey),
          count,
        }));

      const todayCount = countsMap.get(todayDateKey) ?? 0;

      onUpdate({
        todayDateKey,
        todayCount,
        totalVisits: visitors.length,
        dailyCounts,
        visitors,
        loading: false,
        error: null,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'visitors');
      } catch (wrappedErr) {
        onUpdate({
          todayDateKey: getTodayDateKey(),
          todayCount: 0,
          totalVisits: 0,
          dailyCounts: [],
          visitors: [],
          loading: false,
          error:
            wrappedErr instanceof Error
              ? 'Unable to load visitor records right now.'
              : 'Unable to load visitor records right now.',
        });
      }
    },
  );
}
