import { shiftDayKey } from './daily';
import type { Lang } from './types';

/**
 * Everything the game remembers about a player, kept in the browser's
 * localStorage. There is no login: a random player id is made on the first
 * visit, and the player may give a nickname.
 */

export interface RouteRecord {
  startId: number;
  goalId: number;
  optimalSteps: number;
  /** Streets typed so far, in order (the start street not included). */
  steps: number[];
  status: 'playing' | 'done';
  reached: boolean;
  score: number;
  /** Set when the route ends: streets on the final route (start and goal
   *  included) and typed streets that were not on it. Missing from routes
   *  played before free choice was added. */
  chainLength?: number;
  uselessCount?: number;
  remaining?: number;
}

export interface DayRecord {
  /** One slot per daily route; null until the route is started. */
  routes: (RouteRecord | null)[];
}

export interface SaveData {
  version: 1;
  player: {
    id: string;
    nickname: string;
    createdAt: string;
  };
  settings: {
    lang: Lang;
    sound: boolean;
  };
  daily: Record<string, DayRecord>;
}

const STORAGE_KEY = 'kadut-peli:save';
export const NICKNAME_MAX = 20;

function makePlayerId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function freshSave(): SaveData {
  return {
    version: 1,
    player: { id: makePlayerId(), nickname: '', createdAt: new Date().toISOString() },
    settings: { lang: 'fi', sound: true },
    daily: {},
  };
}

class SaveStore {
  data: SaveData;

  constructor() {
    this.data = this.load();
    this.save();
  }

  private load(): SaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return freshSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const base = freshSave();
      return {
        version: 1,
        player: { ...base.player, ...parsed.player },
        settings: { ...base.settings, ...parsed.settings },
        daily: parsed.daily ?? {},
      };
    } catch {
      return freshSave();
    }
  }

  save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Private mode or full storage: the game still works, it just forgets.
    }
  }

  setNickname(name: string): void {
    this.data.player.nickname = name.trim().replace(/\s+/g, ' ').slice(0, NICKNAME_MAX);
    this.save();
  }

  setLang(lang: Lang): void {
    this.data.settings.lang = lang;
    this.save();
  }

  setSound(on: boolean): void {
    this.data.settings.sound = on;
    this.save();
  }

  day(key: string, routeCount: number): DayRecord {
    let rec = this.data.daily[key];
    if (!rec) {
      rec = { routes: new Array(routeCount).fill(null) };
      this.data.daily[key] = rec;
    }
    while (rec.routes.length < routeCount) rec.routes.push(null);
    return rec;
  }

  /** A day counts as played once at least one of its routes is finished. */
  isDayPlayed(key: string): boolean {
    return this.data.daily[key]?.routes.some((r) => r?.status === 'done') ?? false;
  }

  dayTotal(key: string): number {
    return (this.data.daily[key]?.routes ?? []).reduce((sum, r) => sum + (r?.status === 'done' ? r.score : 0), 0);
  }

  /** Played days in a row up to today; a streak stays alive until today ends. */
  currentStreak(today: string): number {
    let key = this.isDayPlayed(today) ? today : shiftDayKey(today, -1);
    let streak = 0;
    while (this.isDayPlayed(key)) {
      streak++;
      key = shiftDayKey(key, -1);
    }
    return streak;
  }

  bestStreak(): number {
    const days = Object.keys(this.data.daily)
      .filter((k) => this.isDayPlayed(k))
      .sort();
    let best = 0;
    let run = 0;
    let prev: string | null = null;
    for (const k of days) {
      run = prev !== null && shiftDayKey(prev, 1) === k ? run + 1 : 1;
      best = Math.max(best, run);
      prev = k;
    }
    return best;
  }

  /** Played days, newest first. */
  playedDays(): string[] {
    return Object.keys(this.data.daily)
      .filter((k) => this.isDayPlayed(k))
      .sort()
      .reverse();
  }
}

export const store = new SaveStore();
