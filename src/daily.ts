import rawGraph from './data/street_graph.json';
import type { StreetFeature } from './types';

/**
 * Daily challenge: three routes a day, from street A to street B.
 *
 * Every player gets the same routes on the same day: they are drawn with a
 * random generator seeded by the date (Finnish time), so no server is needed.
 * Route length is counted in streets, the start and the goal included.
 */

export type RouteSize = 'short' | 'medium' | 'long';

export interface DailyRoute {
  size: RouteSize;
  startId: number;
  goalId: number;
  /** Fewest streets the player has to type to reach the goal (goal included). */
  optimalSteps: number;
}

interface RouteSpec {
  size: RouteSize;
  /** Route length in streets, start and goal included. */
  minStreets: number;
  maxStreets: number;
  /** Preferred length inside the range. */
  targetStreets: number;
  /** Start and goal on opposite sides of the river. */
  crossRiver: boolean;
}

const ROUTE_SPECS: RouteSpec[] = [
  { size: 'short', minStreets: 3, maxStreets: 4, targetStreets: 4, crossRiver: false },
  { size: 'medium', minStreets: 5, maxStreets: 7, targetStreets: 6, crossRiver: false },
  { size: 'long', minStreets: 9, maxStreets: 11, targetStreets: 10, crossRiver: true },
];

export const ROUTES_PER_DAY = ROUTE_SPECS.length;
export const MAX_ROUTE_SCORE = 100;

/** Districts across the river from the cathedral: the city centre, weighted up. */
const CENTRE_DISTRICTS = new Set(['VI', 'VII', 'VIII']);
const CENTRE_WEIGHT = 3;
/** Dead-end streets (one neighbour) make dull ends: the last step is forced. */
const DEAD_END_WEIGHT = 0.15;

const SEED_SALT = 'kadut-daily-v1';

const graph = rawGraph as { adjacency: Record<string, number[]> };

export class StreetGraph {
  readonly neighbours = new Map<number, Set<number>>();
  /** Streets of the largest connected network; routes are only drawn from it. */
  readonly mainNetwork = new Set<number>();
  private distCache = new Map<number, Map<number, number>>();

  constructor() {
    for (const [id, list] of Object.entries(graph.adjacency)) {
      this.neighbours.set(Number(id), new Set(list));
    }
    const seen = new Set<number>();
    let best = new Set<number>();
    for (const id of this.neighbours.keys()) {
      if (seen.has(id)) continue;
      const comp = new Set(this.distancesFrom(id).keys());
      comp.forEach((c) => seen.add(c));
      if (comp.size > best.size) best = comp;
    }
    best.forEach((id) => this.mainNetwork.add(id));
  }

  areNeighbours(a: number, b: number): boolean {
    return this.neighbours.get(a)?.has(b) ?? false;
  }

  /** Steps (street changes) from one street to every street it can reach. */
  distancesFrom(from: number): Map<number, number> {
    const cached = this.distCache.get(from);
    if (cached) return cached;
    const dist = new Map<number, number>([[from, 0]]);
    const queue = [from];
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      const d = dist.get(cur)!;
      for (const n of this.neighbours.get(cur) ?? []) {
        if (!dist.has(n)) {
          dist.set(n, d + 1);
          queue.push(n);
        }
      }
    }
    this.distCache.set(from, dist);
    return dist;
  }

  distance(a: number, b: number): number {
    return this.distancesFrom(a).get(b) ?? Infinity;
  }

  /** One shortest route from a to b, both included. */
  shortestPath(a: number, b: number): number[] {
    const fromB = this.distancesFrom(b);
    if (!fromB.has(a)) return [];
    const path = [a];
    let cur = a;
    while (cur !== b) {
      const d = fromB.get(cur)!;
      const next = [...(this.neighbours.get(cur) ?? [])].filter((n) => fromB.get(n) === d - 1).sort((x, y) => x - y)[0];
      path.push(next);
      cur = next;
    }
    return path;
  }
}

/** Date key YYYY-MM-DD in Finnish time: the challenge changes at midnight in Turku. */
export function todayKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Helsinki',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** The date key `days` days after (or before, if negative) the given one. */
export function shiftDayKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(items: T[], weight: (item: T) => number, rand: () => number): T | undefined {
  const total = items.reduce((sum, it) => sum + weight(it), 0);
  if (total <= 0) return undefined;
  let r = rand() * total;
  for (const it of items) {
    r -= weight(it);
    if (r < 0) return it;
  }
  return items[items.length - 1];
}

const isCentre = (s: StreetFeature) => s.districts.some((d) => CENTRE_DISTRICTS.has(d));
const sideOf = (s: StreetFeature) => (CENTRE_DISTRICTS.has(s.district) ? 'tois' : 'taa');

/** The three routes of a day. Same date, same map data → same routes for everyone. */
export function generateDailyRoutes(dayKey: string, streets: StreetFeature[], g: StreetGraph): DailyRoute[] {
  const rand = mulberry32(hashString(`${SEED_SALT}:${dayKey}`));
  const candidates = streets
    .filter((s) => s.kind === 'street' && g.mainNetwork.has(s.id))
    .sort((a, b) => a.id - b.id);
  const weight = (s: StreetFeature) =>
    (isCentre(s) ? CENTRE_WEIGHT : 1) * ((g.neighbours.get(s.id)?.size ?? 0) > 1 ? 1 : DEAD_END_WEIGHT);
  const used = new Set<number>();
  const routes: DailyRoute[] = [];

  for (const spec of ROUTE_SPECS) {
    // Try with all rules first; then let go of the river rule if nothing fits.
    for (const strictRiver of spec.crossRiver ? [true, false] : [false]) {
      const pairs: { a: StreetFeature; b: StreetFeature; steps: number }[] = [];
      const pairCount = new Map<number, number>();
      for (const a of candidates) {
        if (used.has(a.id)) continue;
        const dist = g.distancesFrom(a.id);
        for (const b of candidates) {
          if (b.id <= a.id || used.has(b.id)) continue;
          const steps = dist.get(b.id);
          if (steps === undefined || steps + 1 < spec.minStreets || steps + 1 > spec.maxStreets) continue;
          if (strictRiver && sideOf(a) === sideOf(b)) continue;
          pairs.push({ a, b, steps });
          pairCount.set(a.id, (pairCount.get(a.id) ?? 0) + 1);
          pairCount.set(b.id, (pairCount.get(b.id) ?? 0) + 1);
        }
      }
      // A street that ends many possible routes (often an outlying one) would
      // otherwise come up again and again; dividing by its pair count evens that out.
      const pair = pickWeighted(
        pairs,
        (p) =>
          (weight(p.a) * weight(p.b) * (p.steps + 1 === spec.targetStreets ? 2 : 1)) /
          Math.sqrt(pairCount.get(p.a.id)! * pairCount.get(p.b.id)!),
        rand
      );
      if (!pair) continue;
      const [start, goal] = rand() < 0.5 ? [pair.a, pair.b] : [pair.b, pair.a];
      routes.push({ size: spec.size, startId: start.id, goalId: goal.id, optimalSteps: pair.steps });
      used.add(start.id);
      used.add(goal.id);
      break;
    }
  }
  return routes;
}

/** Most streets a player may type on a route before it ends by itself. */
export function maxTypedFor(optimalSteps: number): number {
  return optimalSteps * 3;
}

/** Points lost for every typed street that is not part of the final route. */
export const USELESS_PENALTY = 5;

export interface RouteEvaluation {
  /** Streets joined to the start through typed streets (start included). */
  connected: Set<number>;
  /** The route: shortest chain through typed streets from the start to the goal,
   *  or, if the goal is not reached yet, to the street closest to it. */
  chain: number[];
  reached: boolean;
  /** Fewest streets still missing between the end of the chain and the goal. */
  remaining: number;
  /** Typed streets that are not on the chain. */
  useless: number[];
}

/**
 * The player may type any street. The goal counts as known, so the route is
 * complete as soon as the typed streets link the start to it.
 */
export function evaluateRoute(g: StreetGraph, startId: number, goalId: number, typed: number[]): RouteEvaluation {
  const allowed = new Set([startId, goalId, ...typed]);
  const parent = new Map<number, number | null>([[startId, null]]);
  const queue = [startId];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    if (cur === goalId) continue;
    for (const n of [...(g.neighbours.get(cur) ?? [])].sort((a, b) => a - b)) {
      if (allowed.has(n) && !parent.has(n)) {
        parent.set(n, cur);
        queue.push(n);
      }
    }
  }
  const connected = new Set(parent.keys());
  const reached = connected.has(goalId);
  let end = goalId;
  if (!reached) {
    // The joined street nearest to the goal; the earliest found wins a tie.
    end = startId;
    for (const id of queue) {
      if (g.distance(id, goalId) < g.distance(end, goalId)) end = id;
    }
  }
  const chain: number[] = [];
  for (let cur: number | null = end; cur !== null; cur = parent.get(cur) ?? null) chain.unshift(cur);
  const onChain = new Set(chain);
  return {
    connected,
    chain,
    reached,
    remaining: reached ? 0 : g.distance(end, goalId),
    useless: typed.filter((id) => !onChain.has(id)),
  };
}

/**
 * Points for one route, 0–100.
 *  - Reached the goal: 100 × shortest route / own route, in streets.
 *  - Stopped on the way: up to 49, by how much closer to the goal the route got.
 * Every useless street takes USELESS_PENALTY points off; never below 0.
 */
export function scoreRoute(optimalSteps: number, ev: RouteEvaluation): number {
  if (optimalSteps <= 0) return 0;
  let base: number;
  if (ev.reached) {
    base = Math.round((100 * (optimalSteps + 1)) / Math.max(ev.chain.length, optimalSteps + 1));
  } else {
    const progress = Math.max(0, optimalSteps - ev.remaining) / optimalSteps;
    base = Math.min(49, Math.round(50 * progress));
  }
  return Math.max(0, base - USELESS_PENALTY * ev.useless.length);
}
