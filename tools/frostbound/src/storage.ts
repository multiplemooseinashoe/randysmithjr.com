export interface HighScore {
  score: number;
  flakes: number;
  seconds: number;
  completed: boolean;
  at: string;
}

/** A board for each level and mode. The first level keeps the original keys, so nobody's scores are lost. */
export const SCORE_KEYS = {
  trail: { classic: 'frostbound:v1:highScores', adventure: 'frostbound:v1:adventureScores' },
  sea: { classic: 'frostbound:v1:seaScores', adventure: 'frostbound:v1:seaAdventureScores' },
  peak: { classic: 'frostbound:v1:peakScores', adventure: 'frostbound:v1:peakAdventureScores' },
  tower: { classic: 'frostbound:v1:towerScores', adventure: 'frostbound:v1:towerAdventureScores' },
  mill: { classic: 'frostbound:v1:millScores', adventure: 'frostbound:v1:millAdventureScores' },
};
const LIMIT = 10;

export function rank(a: HighScore, b: HighScore): number {
  return b.score - a.score || Number(b.completed) - Number(a.completed) || a.seconds - b.seconds;
}

const whole = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;

function valid(v: unknown): v is HighScore {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return whole(s.score, 1e6) && whole(s.flakes, 1000) && whole(s.seconds, 1e7) && typeof s.completed === 'boolean' && typeof s.at === 'string' && !Number.isNaN(Date.parse(s.at));
}

/** The levels that start out closed. */
export type LaterLevel = 'sea' | 'peak' | 'tower' | 'mill';
const OPEN_KEYS: Record<LaterLevel, string> = { sea: 'frostbound:v1:secondLevel', peak: 'frostbound:v1:thirdLevel', tower: 'frostbound:v1:fourthLevel', mill: 'frostbound:v1:fifthLevel' };
/** Whether a level is open. Anyone who had finished the one before it, even before this one existed, gets it too. */
export function levelOpen(getStore: () => Store, id: LaterLevel, boardsBefore: Scores[]): boolean {
  if (boardsBefore.some((b) => b.list.some((s) => s.completed))) return true;
  try {
    return getStore().getItem(OPEN_KEYS[id]) === '1';
  } catch {
    return false;
  }
}
/** Kept apart from the scores, so clearing those doesn't close it again. */
export function openLevel(getStore: () => Store, id: LaterLevel) {
  try {
    getStore().setItem(OPEN_KEYS[id], '1');
  } catch {
    // It stays open until the page closes.
  }
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The top ten runs. Falls back to this visit only when the browser won't store them. */
export class Scores {
  list: HighScore[] = [];
  persistent = true;

  constructor(private readonly getStore: () => Store, private readonly key: string = SCORE_KEYS.trail.classic) {
    try {
      const raw = getStore().getItem(this.key);
      // Touch the store with a write too: private windows can allow reads only.
      getStore().setItem(this.key + ':test', '1');
      getStore().removeItem(this.key + ':test');
      if (raw) this.list = this.parse(raw);
    } catch {
      this.persistent = false;
    }
  }

  private parse(raw: string): HighScore[] {
    try {
      const data: unknown = JSON.parse(raw);
      return Array.isArray(data) ? data.filter(valid).sort(rank).slice(0, LIMIT) : [];
    } catch {
      return [];
    }
  }

  get best(): number {
    return this.list[0]?.score ?? 0;
  }

  /** Adds a run and returns its place from 1, or 0 if it missed the list. */
  add(entry: HighScore): number {
    // Another tab may have saved a run since this one loaded.
    if (this.persistent)
      try {
        const raw = this.getStore().getItem(this.key);
        if (raw) this.list = this.parse(raw);
      } catch {
        this.persistent = false;
      }
    this.list = [...this.list, entry].sort(rank).slice(0, LIMIT);
    this.save();
    return this.list.indexOf(entry) + 1;
  }

  clear() {
    this.list = [];
    this.save();
  }

  private save() {
    if (!this.persistent) return;
    try {
      this.getStore().setItem(this.key, JSON.stringify(this.list));
    } catch {
      this.persistent = false;
    }
  }
}
