"""Build the street adjacency graph used by the daily challenge.

Reads src/data/turku_center.json and writes src/data/street_graph.json, which
lists for every street (and bridge) the streets it meets on the map.

Two streets meet when
  * any of their segments cross or touch, or
  * an end point of one street's path lies within END_TOLERANCE map units of
    the other street (centre lines of a T-junction often stop a few units
    short of the crossing street; one map unit is roughly 2.5 m).

Run: python3 scripts/build_street_graph.py
"""

from __future__ import annotations

import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAP_PATH = ROOT / "src" / "data" / "turku_center.json"
OUT_PATH = ROOT / "src" / "data" / "street_graph.json"

END_TOLERANCE = 4.5
# Bridge ends always land on a street, but their centre lines often stop
# further from it, so bridges get a wider tolerance.
BRIDGE_END_TOLERANCE = 9.0
COORD_RE = re.compile(r"(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)")

Point = tuple[float, float]
Segment = tuple[Point, Point]


def parse_paths(paths: list[str]) -> tuple[list[Segment], list[Point]]:
    segments: list[Segment] = []
    ends: list[Point] = []
    for d in paths:
        # A path may hold several subpaths ("M..L..M..L.."); split on M.
        for sub in re.split(r"(?=M)", d):
            pts = [(float(x), float(y)) for x, y in COORD_RE.findall(sub)]
            if not pts:
                continue
            ends.extend([pts[0], pts[-1]])
            segments.extend(zip(pts, pts[1:]))
    return segments, ends


def ccw(a: Point, b: Point, c: Point) -> float:
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def segments_cross(s1: Segment, s2: Segment) -> bool:
    a, b = s1
    c, d = s2
    d1, d2 = ccw(c, d, a), ccw(c, d, b)
    d3, d4 = ccw(a, b, c), ccw(a, b, d)
    return d1 * d2 <= 0 and d3 * d4 <= 0 and not (d1 == d2 == d3 == d4 == 0)


def point_segment_distance(p: Point, s: Segment) -> float:
    (ax, ay), (bx, by) = s
    dx, dy = bx - ax, by - ay
    length_sq = dx * dx + dy * dy
    t = 0.0 if length_sq == 0 else max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / length_sq))
    return math.hypot(ax + t * dx - p[0], ay + t * dy - p[1])


def bbox(segments: list[Segment]) -> tuple[float, float, float, float]:
    xs = [p[0] for s in segments for p in s]
    ys = [p[1] for s in segments for p in s]
    return min(xs), min(ys), max(xs), max(ys)


def main() -> None:
    data = json.loads(MAP_PATH.read_text(encoding="utf-8"))
    streets = data["streets"]
    geo: dict[int, tuple[list[Segment], list[Point], tuple[float, float, float, float]]] = {}
    is_bridge = {s["id"]: s["kind"] == "bridge" for s in streets}
    for s in streets:
        segs, ends = parse_paths(s["paths"])
        if segs:
            geo[s["id"]] = (segs, ends, bbox(segs))

    adjacency: dict[int, set[int]] = {sid: set() for sid in geo}
    ids = sorted(geo)
    for i, a in enumerate(ids):
        segs_a, ends_a, (ax0, ay0, ax1, ay1) = geo[a]
        for b in ids[i + 1 :]:
            segs_b, ends_b, (bx0, by0, bx1, by1) = geo[b]
            tol_a = BRIDGE_END_TOLERANCE if is_bridge[a] else END_TOLERANCE
            tol_b = BRIDGE_END_TOLERANCE if is_bridge[b] else END_TOLERANCE
            tol = max(tol_a, tol_b)
            if ax1 + tol < bx0 or bx1 + tol < ax0 or ay1 + tol < by0 or by1 + tol < ay0:
                continue
            meets = any(segments_cross(s1, s2) for s1 in segs_a for s2 in segs_b)
            if not meets:
                meets = any(point_segment_distance(p, s) <= tol_a for p in ends_a for s in segs_b) or any(
                    point_segment_distance(p, s) <= tol_b for p in ends_b for s in segs_a
                )
            if meets:
                adjacency[a].add(b)
                adjacency[b].add(a)

    out = {
        "endTolerance": END_TOLERANCE,
        "bridgeEndTolerance": BRIDGE_END_TOLERANCE,
        "adjacency": {str(k): sorted(v) for k, v in sorted(adjacency.items())},
    }
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    # Short report
    names = {s["id"]: s["fi"] for s in streets}
    seen: set[int] = set()
    components: list[set[int]] = []
    for sid in ids:
        if sid in seen:
            continue
        comp: set[int] = set()
        stack = [sid]
        while stack:
            x = stack.pop()
            if x in comp:
                continue
            comp.add(x)
            stack.extend(adjacency[x])
        seen |= comp
        components.append(comp)
    components.sort(key=len, reverse=True)
    print(f"Wrote {OUT_PATH.relative_to(ROOT)}: {len(ids)} streets, components {[len(c) for c in components]}")
    for comp in components[1:]:
        print("  outside the main network:", ", ".join(sorted(names[c] for c in comp)))


if __name__ == "__main__":
    main()
