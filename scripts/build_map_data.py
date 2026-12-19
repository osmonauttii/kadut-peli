#!/usr/bin/env python3
"""Preprocess Turku open data (OGC API Features GeoJSON) into a compact retro-map JSON."""

import json
import math
import os
from collections import defaultdict

TARGET_DISTRICTS = {'001 I', '002 II', '003 III', '004 IV', '006 VI', '007 VII', '008 VIII'}
ALLOWED_LUOKKA = {
    'Pääkatu', 'Kokoojakatu', 'Tonttikatu', 'Pihakatu',
    'Kevyen liikenteen raitti', 'Puisto', 'Pyöräkatu', 'Kävelykatu'
}
EXCLUDED_LAJI = {
    'Portaat', 'Alikulkukäytävä', 'Odotustila',
    'Tonttiliittymä', 'Tasoristeys', 'Vuokra-alue', 'Pelastustie/Huoltotie', 'Välikaista'
}
PRIMARY_LAJI = {'Ajorata', 'Silta', 'Tunneli', 'Joukkoliikennekatu', 'Pyöräkatu'}
PEDESTRIAN_LAJI = {'Yhdistetty kevyen liikenteen väylä', 'Kävelytie', 'Pyörätie', 'Jalkakäytävä'}
PARK_LAJI = {'Viheralue', 'Niitty', 'Leikkialue', 'Oleskelualue', 'Hiekkakenttä'}
# Light-traffic routes (park paths, cycle/foot "raitti") are not part of the game.
PATH_LUOKKA = {'Puisto', 'Kevyen liikenteen raitti'}
# Pedestrian segments of a street that has a carriageway are only kept on these (e.g. Yliopistonkatu at Kauppatori).
WALKING_STREET_LUOKKA = {'Kävelykatu', 'Tori'}

SRC_DIR = os.environ.get('KADUT_SRC_DIR', '/tmp')

Pt = tuple[float, float]


# ---------------------------------------------------------------------------
# Street geometry clean-up helpers (all in projected pixel coordinates)
# ---------------------------------------------------------------------------

def poly_len(pts: list[Pt]) -> float:
    return sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))


def densify(pts: list[Pt], step: float) -> list[Pt]:
    out = [pts[0]]
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        n = max(1, int(math.dist(a, b) // step))
        for k in range(1, n + 1):
            t = k / n
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def unit(dx: float, dy: float) -> Pt:
    d = math.hypot(dx, dy)
    return (0.0, 0.0) if d == 0 else (dx / d, dy / d)


def dir_at(pts: list[Pt], i: int) -> Pt:
    a = pts[max(0, i - 1)]
    b = pts[min(len(pts) - 1, i + 1)]
    return unit(b[0] - a[0], b[1] - a[1])


def bbox_of(pts: list[Pt], pad: float = 0.0) -> tuple[float, float, float, float]:
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return (min(xs) - pad, min(ys) - pad, max(xs) + pad, max(ys) + pad)


def in_bbox(p: Pt, bb: tuple[float, float, float, float]) -> bool:
    return bb[0] <= p[0] <= bb[2] and bb[1] <= p[1] <= bb[3]


def nearest_on(p: Pt, pts: list[Pt]) -> tuple[float, Pt, Pt]:
    """Distance, closest point and unit direction of the closest piece of a polyline."""
    best = (float('inf'), pts[0], (0.0, 0.0))
    for i in range(len(pts) - 1):
        ax, ay = pts[i]
        bx, by = pts[i + 1]
        dx, dy = bx - ax, by - ay
        l2 = dx * dx + dy * dy
        t = 0.0 if l2 == 0 else max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2))
        q = (ax + t * dx, ay + t * dy)
        d = math.dist(p, q)
        if d < best[0]:
            best = (d, q, unit(dx, dy))
    return best


def side_by_side(p: Pt, pts: list[Pt]) -> tuple[float, Pt, Pt] | None:
    """Like nearest_on, but None when the closest point is an end of the polyline.

    A line that merely continues where another one ends is not running beside it.
    """
    d, q, u = nearest_on(p, pts)
    eps = 1e-6
    if math.dist(q, pts[0]) < eps or math.dist(q, pts[-1]) < eps:
        return None
    return d, q, u


def merge_parallel(polys: list[tuple[list[Pt], bool]], merge_px: float, step: float,
                   min_keep_px: float) -> list[list[Pt]]:
    """Collapse parallel lanes of one street (carriageways, sidewalks, bridge decks) into one centre line.

    Lines are accepted longest-first (carriageways before others); the parts of later lines that run
    parallel to an accepted line within merge_px are absorbed, and accepted lines are then moved to the
    middle of everything they absorbed.
    """
    cos_par = math.cos(math.radians(30))
    order = sorted(range(len(polys)), key=lambda i: (not polys[i][1], -poly_len(polys[i][0])))
    accepted: list[list[Pt]] = []
    acc_bb: list[tuple[float, float, float, float]] = []
    absorbed: list[list[Pt]] = []

    for i in order:
        pts = densify(polys[i][0], step)
        covered = []
        for k, p in enumerate(pts):
            dk = dir_at(pts, k)
            hit = False
            for acc, bb in zip(accepted, acc_bb):
                if not in_bbox(p, bb):
                    continue
                hit_info = side_by_side(p, acc)
                if hit_info is None:
                    continue
                d, _, adir = hit_info
                if d <= merge_px and abs(dk[0] * adir[0] + dk[1] * adir[1]) >= cos_par:
                    hit = True
                    break
            covered.append(hit)

        runs_free: list[list[Pt]] = []
        runs_cov: list[list[Pt]] = []
        start = 0
        for k in range(1, len(pts) + 1):
            if k == len(pts) or covered[k] != covered[start]:
                # each run also takes the first point of the next run so the pieces still touch
                piece = pts[start:k] + ([pts[k]] if k < len(pts) else [])
                (runs_cov if covered[start] else runs_free).append(piece)
                start = k

        for r in runs_cov:
            if len(r) >= 2:
                absorbed.append(r)
        for r in runs_free:
            if len(r) >= 2 and poly_len(r) >= min_keep_px:
                accepted.append(r)
                acc_bb.append(bbox_of(r, merge_px))

    if not absorbed:
        return accepted

    abs_bb = [bbox_of(a, merge_px) for a in absorbed]
    centred = []
    for acc in accepted:
        new_pts = []
        for k, p in enumerate(acc):
            dk = dir_at(acc, k)
            sx, sy, n = p[0], p[1], 1
            for a, bb in zip(absorbed, abs_bb):
                if not in_bbox(p, bb):
                    continue
                hit_info = side_by_side(p, a)
                if hit_info is None:
                    continue
                d, q, adir = hit_info
                if d <= merge_px and abs(dk[0] * adir[0] + dk[1] * adir[1]) >= cos_par:
                    sx += q[0]
                    sy += q[1]
                    n += 1
            new_pts.append((sx / n, sy / n))
        # smooth the shifts so partners coming and going along the line do not make it jitter
        shifts = [(q[0] - p[0], q[1] - p[1]) for p, q in zip(acc, new_pts)]
        win = 3
        smoothed = []
        for k, p in enumerate(acc):
            lo, hi = max(0, k - win), min(len(acc), k + win + 1)
            dx = sum(sh[0] for sh in shifts[lo:hi]) / (hi - lo)
            dy = sum(sh[1] for sh in shifts[lo:hi]) / (hi - lo)
            smoothed.append((p[0] + dx, p[1] + dy))
        centred.append(smoothed)
    return centred


def end_dir(pts: list[Pt], at_start: bool, back_px: float) -> Pt:
    """Direction pointing out of the polyline at one of its ends, measured over back_px."""
    seq = pts if at_start else pts[::-1]
    e = seq[0]
    ref = seq[-1]
    acc = 0.0
    for i in range(1, len(seq)):
        acc += math.dist(seq[i - 1], seq[i])
        if acc >= back_px:
            ref = seq[i]
            break
    return unit(e[0] - ref[0], e[1] - ref[1])


def bridge_own_gaps(lines: list[list[Pt]], max_px: float, back_px: float, close_px: float) -> list[list[Pt]]:
    """Reconnect pieces of one street that stop at both sides of an intersection area.

    The source data has no centre line inside intersection areas, so a street is cut 20-50 m
    short on both sides of every crossing. Two ends are joined when they face each other and the
    gap runs along both of them, or when they are closer than close_px.
    """
    cos_gap = math.cos(math.radians(25))
    cos_face = math.cos(math.radians(35))
    lines = [list(l) for l in lines]
    while True:
        ends = []
        for i, l in enumerate(lines):
            for at_start in (True, False):
                ends.append((i, at_start, l[0] if at_start else l[-1], end_dir(l, at_start, back_px)))
        best = None
        for x in range(len(ends)):
            i, sa, e, u = ends[x]
            for y in range(x + 1, len(ends)):
                j, sb, f, w = ends[y]
                if i == j:
                    continue
                d = math.dist(e, f)
                if d > max_px:
                    continue
                if d <= close_px:
                    # ends this close belong together unless joining them would fold the line back
                    if u[0] * w[0] + u[1] * w[1] > 0.3:
                        continue
                    if best is None or d < best[0]:
                        best = (d, i, sa, j, sb)
                    continue
                g = unit(f[0] - e[0], f[1] - e[1])
                if g[0] * u[0] + g[1] * u[1] < cos_gap:
                    continue
                if -(g[0] * w[0] + g[1] * w[1]) < cos_gap:
                    continue
                if -(u[0] * w[0] + u[1] * w[1]) < cos_face:
                    continue
                if best is None or d < best[0]:
                    best = (d, i, sa, j, sb)
        if best is None:
            return lines
        d, i, sa, j, sb = best
        li = lines[i][::-1] if sa else lines[i]   # li ends at the gap
        lj = lines[j] if sb else lines[j][::-1]   # lj starts at the gap
        if d <= close_px and len(li) > 1 and len(lj) > 1:
            # meet in the middle instead of drawing a small zig-zag
            mid = ((li[-1][0] + lj[0][0]) / 2, (li[-1][1] + lj[0][1]) / 2)
            joined = li[:-1] + [mid] + lj[1:]
        else:
            joined = li + lj
        lines = [l for k, l in enumerate(lines) if k not in (i, j)] + [joined]


def ray_hit(e: Pt, u: Pt, pts: list[Pt], max_t: float) -> float | None:
    best = None
    for i in range(len(pts) - 1):
        ax, ay = pts[i]
        bx, by = pts[i + 1]
        sx, sy = bx - ax, by - ay
        den = u[0] * sy - u[1] * sx
        if abs(den) < 1e-9:
            continue
        qx, qy = ax - e[0], ay - e[1]
        t = (qx * sy - qy * sx) / den
        v = (qx * u[1] - qy * u[0]) / den
        if 1e-6 < t <= max_t and -1e-6 <= v <= 1 + 1e-6 and (best is None or t < best):
            best = t
    return best


def extend_ends(lines: list[tuple[int, list[Pt]]], ray_px: float, near_px: float, touch_px: float,
                back_px: float) -> None:
    """Extend dangling ends straight ahead to the street they run into (T-junctions)."""
    snapshot = [(list(pts), bbox_of(pts, ray_px)) for _, pts in lines]
    cos_ahead = math.cos(math.radians(45))
    for li, (_, pts) in enumerate(lines):
        for at_start in (True, False):
            e = pts[0] if at_start else pts[-1]
            u = end_dir(pts, at_start, back_px)
            touching = False
            hit_t = None
            near = None
            for lj, (other, bb) in enumerate(snapshot):
                if lj == li or not in_bbox(e, bb):
                    continue
                d, q, _ = nearest_on(e, other)
                if d <= touch_px:
                    touching = True
                    break
                t = ray_hit(e, u, other, ray_px)
                if t is not None and (hit_t is None or t < hit_t):
                    hit_t = t
                if d <= near_px:
                    v = unit(q[0] - e[0], q[1] - e[1])
                    if v[0] * u[0] + v[1] * u[1] >= cos_ahead and (near is None or d < near[0]):
                        near = (d, q)
            if touching:
                continue
            if hit_t is not None:
                target = (e[0] + u[0] * hit_t, e[1] + u[1] * hit_t)
            elif near is not None:
                target = near[1]
            else:
                continue
            if at_start:
                pts.insert(0, target)
            else:
                pts.append(target)


def despike(pts: list[Pt], max_px: float) -> list[Pt]:
    """Remove short sharp spikes and end hooks left over where lanes and ramps were merged."""
    pts = list(pts)

    def turn_cos(a: Pt, b: Pt, c: Pt) -> float:
        u = unit(b[0] - a[0], b[1] - a[1])
        v = unit(c[0] - b[0], c[1] - b[1])
        return u[0] * v[0] + u[1] * v[1]

    changed = True
    while changed and len(pts) >= 3:
        changed = False
        # end hooks: a short last piece turning back more than ~100 degrees
        if math.dist(pts[0], pts[1]) < max_px and turn_cos(pts[0], pts[1], pts[2]) < -0.17:
            pts.pop(0)
            changed = True
            continue
        if math.dist(pts[-1], pts[-2]) < max_px and turn_cos(pts[-3], pts[-2], pts[-1]) < -0.17:
            pts.pop()
            changed = True
            continue
        # inner spikes: a vertex where the line turns back more than ~120 degrees over a short piece
        for i in range(1, len(pts) - 1):
            a, b, c = pts[i - 1], pts[i], pts[i + 1]
            if min(math.dist(a, b), math.dist(b, c)) < max_px and turn_cos(a, b, c) < -0.5:
                pts.pop(i)
                changed = True
                break
    return pts


def chain_lines(lines: list[list[Pt]], tol: float) -> list[list[Pt]]:
    """Join polylines end-to-end where exactly two line ends meet."""
    lines = [list(l) for l in lines]
    changed = True
    while changed:
        changed = False
        ends = []
        for i, l in enumerate(lines):
            ends.append((i, True, l[0]))
            ends.append((i, False, l[-1]))
        for a in range(len(ends)):
            i, ai, pa = ends[a]
            mates = [b for b in range(len(ends)) if b != a and math.dist(pa, ends[b][2]) <= tol]
            if len(mates) != 1:
                continue
            j, bj, _ = ends[mates[0]]
            if i == j:
                continue
            li = lines[i] if not ai else lines[i][::-1]   # li ends at pa
            lj = lines[j] if bj else lines[j][::-1]       # lj starts at pa
            merged = li + lj[1:]
            lines = [l for k, l in enumerate(lines) if k not in (i, j)] + [merged]
            changed = True
            break
    return lines


def point_in_ring(x: float, y: float, ring: list) -> bool:
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-15) + xi):
            inside = not inside
        j = i
    return inside


def point_in_poly(x: float, y: float, geom: dict) -> bool:
    t = geom['type']
    coords = geom['coordinates']
    if t == 'Polygon':
        if not point_in_ring(x, y, coords[0]):
            return False
        return not any(point_in_ring(x, y, h) for h in coords[1:])
    if t == 'MultiPolygon':
        for poly in coords:
            if point_in_ring(x, y, poly[0]) and not any(point_in_ring(x, y, h) for h in poly[1:]):
                return True
    return False


def rdp(pts: list[tuple[float, float]], eps: float) -> list[tuple[float, float]]:
    if len(pts) < 3:
        return pts
    ax, ay = pts[0]
    bx, by = pts[-1]
    dx, dy = bx - ax, by - ay
    denom = math.hypot(dx, dy)
    max_d = -1.0
    idx = 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        if denom == 0:
            d = math.hypot(px - ax, py - ay)
        else:
            d = abs(dy * px - dx * py + bx * ay - by * ax) / denom
        if d > max_d:
            max_d = d
            idx = i
    if max_d > eps:
        left = rdp(pts[:idx + 1], eps)
        right = rdp(pts[idx:], eps)
        return left[:-1] + right
    return [pts[0], pts[-1]]


def pts_to_path(pts: list[tuple[float, float]], closed: bool = False) -> str:
    if not pts:
        return ''
    parts = [f'M{pts[0][0]:.1f},{pts[0][1]:.1f}']
    for x, y in pts[1:]:
        parts.append(f'L{x:.1f},{y:.1f}')
    if closed:
        parts.append('Z')
    return ''.join(parts)


def min_dist_to_segments(px: float, py: float, segments: list[list[tuple[float, float]]]) -> float:
    best = float('inf')
    for seg in segments:
        for i in range(len(seg) - 1):
            ax, ay = seg[i]
            bx, by = seg[i + 1]
            dx, dy = bx - ax, by - ay
            l2 = dx * dx + dy * dy
            if l2 == 0:
                d = math.hypot(px - ax, py - ay)
            else:
                t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / l2))
                d = math.hypot(px - (ax + t * dx), py - (ay + t * dy))
            if d < best:
                best = d
    return best


def main() -> None:
    districts_raw = json.load(open(os.path.join(SRC_DIR, 'center_districts.json')))['features']
    keski_raw = json.load(open(os.path.join(SRC_DIR, 'turku_keskilinjat.json')))['features']
    nimisto_raw = json.load(open(os.path.join(SRC_DIR, 'turku_nimisto.json')))['features']
    buildings_raw = json.load(open(os.path.join(SRC_DIR, 'turku_rakennukset_full.json')))['features']
    water_raw = json.load(open(os.path.join(SRC_DIR, 'turku_vesi.json')))['features']
    parks_raw = json.load(open(os.path.join(SRC_DIR, 'turku_viheralueet.json')))['features']
    elev_raw = json.load(open(os.path.join(SRC_DIR, 'turku_korkeuspisteet.json')))['features']

    # Compute exact lon/lat bounds of target districts
    lons, lats = [], []
    for d in districts_raw:
        def walk(c):
            if isinstance(c[0], (int, float)):
                lons.append(c[0])
                lats.append(c[1])
            else:
                for x in c:
                    walk(x)
        walk(d['geometry']['coordinates'])

    min_lon, max_lon = min(lons), max(lons)
    min_lat, max_lat = min(lats), max(lats)
    mid_lat_rad = math.radians((min_lat + max_lat) / 2.0)
    cos_lat = math.cos(mid_lat_rad)

    width = 1200.0
    pad = 28.0
    lon_span = (max_lon - min_lon) * cos_lat
    lat_span = max_lat - min_lat
    scale = (width - 2 * pad) / lon_span
    height = round(lat_span * scale + 2 * pad, 1)

    # Approximate meters per projected pixel
    # 1 deg lat ~ 111320 m -> 1 px ~ 111320 / scale meters
    px_per_meter = scale / 111320.0

    def proj(lon: float, lat: float) -> tuple[float, float]:
        x = (lon - min_lon) * cos_lat * scale + pad
        y = (max_lat - lat) * scale + pad
        return (x, y)

    def get_district(lon: float, lat: float) -> str | None:
        for d in districts_raw:
            if point_in_poly(lon, lat, d['geometry']):
                return d['properties']['Nimi_FIN']
        return None

    # Build Finnish -> Swedish lookup from active Nimisto (now including bridges & tunnels)
    fin_to_sve: dict[str, str] = {}
    for f in nimisto_raw:
        p = f['properties']
        nl = p.get('Nimiluokka') or ''
        if 'Käytöstä poistettu' in nl or 'Ehdotettu' in nl:
            continue
        fin = (p.get('Nimi_suomeksi') or '').strip()
        sve = (p.get('Nimi_ruotsiksi') or '').strip()
        if fin and sve and fin not in fin_to_sve:
            fin_to_sve[fin] = sve

    # Group street segments by street name (also allow Tori/Aukio segments if the street has normal street segments)
    by_street: dict[str, list[tuple[str, str, str, list[list[float]]]]] = defaultdict(list)
    extra_tori_segs: dict[str, list[tuple[str, str, str, list[list[float]]]]] = defaultdict(list)
    for f in keski_raw:
        p = f['properties']
        name = (p.get('Kadunnimi') or '').strip()
        if not name or name == 'Ei tietoa' or name not in fin_to_sve:
            continue
        laji = p.get('Katuosalaji') or ''
        luokka = p.get('ToiminnallinenLuokka') or ''
        if laji in EXCLUDED_LAJI:
            continue
        geom = f['geometry']
        if geom['type'] != 'LineString':
            continue
        coords = geom['coordinates']
        if len(coords) < 2:
            continue
        mid = coords[len(coords) // 2]
        dist = get_district(mid[0], mid[1])
        if dist not in TARGET_DISTRICTS:
            # Check endpoints in case segment straddles a border
            dist = get_district(coords[0][0], coords[0][1]) or get_district(coords[-1][0], coords[-1][1])
        if dist not in TARGET_DISTRICTS:
            continue
        if luokka in ALLOWED_LUOKKA:
            by_street[name].append((laji, luokka, dist, coords))
        elif luokka == 'Tori' and laji in PEDESTRIAN_LAJI:
            extra_tori_segs[name].append((laji, luokka, dist, coords))

    for name, segs in extra_tori_segs.items():
        if name in by_street:
            by_street[name].extend(segs)

    def m(meters: float) -> float:
        return meters * px_per_meter

    # Pedestrian segment counts as a gap in the carriageway (e.g. Yliopistonkatu kävelykatu) beyond this
    gap_thresh_px = m(14.0)

    # 1) choose the segments of each street and collapse parallel lanes into one centre line
    street_meta: list[dict] = []
    street_lines: list[list[list[Pt]]] = []
    for name in sorted(by_street.keys()):
        named_bridge = name.lower().endswith('silta')
        segs = [s for s in by_street[name] if named_bridge or s[1] not in PATH_LUOKKA or s[0] == 'Silta']
        if not segs:
            continue  # park path / light-traffic route: not part of the game
        primary = [s for s in segs if s[0] in PRIMARY_LAJI]
        chosen = list(primary)
        if primary:
            prim_proj = [[proj(c[0], c[1]) for c in s[3]] for s in primary]
            for s in segs:
                if s[0] in PEDESTRIAN_LAJI and s[1] in WALKING_STREET_LUOKKA:
                    sp = densify([proj(c[0], c[1]) for c in s[3]], m(5.0))
                    mx, my = sp[len(sp) // 2]  # true middle, also for two-point lines
                    if min_dist_to_segments(mx, my, prim_proj) > gap_thresh_px:
                        chosen.append(s)
        else:
            chosen = [s for s in segs if s[0] in PEDESTRIAN_LAJI] or segs

        dist_counts: dict[str, int] = defaultdict(int)
        touched_dists: set[str] = set()
        for _, _, dist, coords in chosen:
            dist_counts[dist] += 1
            for pt in (coords[0], coords[len(coords) // 2], coords[-1]):
                td = get_district(pt[0], pt[1])
                if td in TARGET_DISTRICTS:
                    touched_dists.add(td.split()[-1])
        main_dist = max(dist_counts.items(), key=lambda x: x[1])[0].split()[-1]
        if not touched_dists:
            touched_dists.add(main_dist)

        is_bridge = named_bridge or all(s[0] == 'Silta' for s in chosen)
        polys = [([proj(c[0], c[1]) for c in s[3]], s[0] in PRIMARY_LAJI) for s in chosen]
        lines = merge_parallel(polys, merge_px=m(28.0), step=m(3.0), min_keep_px=m(6.0))
        if not lines:
            continue
        street_meta.append({
            'fi': name,
            'sv': fin_to_sve[name],
            'district': main_dist,
            'districts': sorted(touched_dists),
            'kind': 'bridge' if is_bridge else 'street',
        })
        street_lines.append(lines)

    # 2) make every crossing meet: join each street across intersection areas, then extend
    #    remaining ends straight ahead to the street they run into
    street_lines = [bridge_own_gaps(chain_lines(ls, tol=m(1.0)), max_px=m(70.0), back_px=m(12.0),
                                    close_px=m(10.0))
                    for ls in street_lines]
    flat: list[tuple[int, list[Pt]]] = [(si, l) for si, ls in enumerate(street_lines) for l in ls]
    extend_ends(flat, ray_px=m(32.0), near_px=m(10.0), touch_px=m(1.5), back_px=m(12.0))
    street_lines = [[l for si, l in flat if si == k] for k in range(len(street_lines))]

    # 3) per street: join pieces, drop short dangling stubs and loose fragments
    all_lines_flat = [l for ls in street_lines for l in ls]
    touch_tol = m(1.5)

    def free_end(p: Pt, own: list[Pt]) -> bool:
        for l in all_lines_flat:
            if l is own:
                continue
            if nearest_on(p, l)[0] <= touch_tol:
                return False
        return True

    for k in range(len(street_lines)):
        lines = chain_lines(street_lines[k], tol=m(1.0))
        changed = True
        while changed and len(lines) > 1:
            changed = False
            for i, l in enumerate(lines):
                if poly_len(l) < m(25.0) and (free_end(l[0], l) or free_end(l[-1], l)):
                    gone = l
                    lines = lines[:i] + lines[i + 1:]
                    all_lines_flat = [x for x in all_lines_flat if x is not gone]
                    lines = chain_lines(lines, tol=m(1.0))
                    changed = True
                    break

        lines = bridge_own_gaps(lines, max_px=m(70.0), back_px=m(12.0), close_px=m(12.0))

        # connected components of this street's own lines
        comp = list(range(len(lines)))

        def find(a: int) -> int:
            while comp[a] != a:
                comp[a] = comp[comp[a]]
                a = comp[a]
            return a

        for i in range(len(lines)):
            for j in range(i + 1, len(lines)):
                if any(nearest_on(p, lines[j])[0] <= touch_tol for p in (lines[i][0], lines[i][-1])) or \
                        any(nearest_on(p, lines[i])[0] <= touch_tol for p in (lines[j][0], lines[j][-1])):
                    comp[find(i)] = find(j)
        comp_len: dict[int, float] = defaultdict(float)
        for i, l in enumerate(lines):
            comp_len[find(i)] += poly_len(l)
        biggest = max(comp_len.values())
        keep = [l for i, l in enumerate(lines) if comp_len[find(i)] >= m(30.0) or comp_len[find(i)] == biggest]
        street_lines[k] = keep

    # 4) output
    streets_out = []
    for meta, lines in zip(street_meta, street_lines):
        paths = []
        all_pts: list[Pt] = []
        for l in lines:
            pts = despike(rdp(l, 0.4), m(25.0))
            all_pts.extend(pts)
            p_str = pts_to_path(pts, closed=False)
            if p_str:
                paths.append(p_str)
        if not paths:
            continue
        xs = [p[0] for p in all_pts]
        ys = [p[1] for p in all_pts]
        streets_out.append({
            'id': len(streets_out) + 1,
            **meta,
            'cx': round((min(xs) + max(xs)) / 2, 1),
            'cy': round((min(ys) + max(ys)) / 2, 1),
            'paths': paths,
        })

    # Districts outlines
    districts_out = []
    for d in sorted(districts_raw, key=lambda x: x['properties']['Nimi_FIN']):
        code = d['properties']['Nimi_FIN'].split()[-1]
        geom = d['geometry']
        polys = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
        d_paths = []
        for poly in polys:
            pts = rdp([proj(c[0], c[1]) for c in poly[0]], 0.8)
            d_paths.append(pts_to_path(pts, closed=True))
        districts_out.append({'code': code, 'paths': d_paths})

    # Buildings strictly inside target districts
    buildings_out = []
    for b in buildings_raw:
        geom = b['geometry']
        polys = [geom['coordinates']] if geom['type'] == 'Polygon' else (
            geom['coordinates'] if geom['type'] == 'MultiPolygon' else []
        )
        for poly in polys:
            ring = poly[0]
            cx = sum(c[0] for c in ring) / len(ring)
            cy = sum(c[1] for c in ring) / len(ring)
            if get_district(cx, cy) not in TARGET_DISTRICTS:
                continue
            pts = rdp([proj(c[0], c[1]) for c in ring], 0.6)
            if len(pts) >= 3:
                buildings_out.append(pts_to_path(pts, closed=True))

    # Elevation points (projected) for park contrast
    elev_pts: list[tuple[float, float, float]] = []
    for ep in elev_raw:
        coords = ep['geometry']['coordinates']
        try:
            z = float(ep['properties'].get('Z-arvo', 0))
        except (TypeError, ValueError):
            continue
        px, py = proj(coords[0], coords[1])
        elev_pts.append((px, py, z))

    def nearest_elev_level(px: float, py: float) -> int:
        best_d2 = float('inf')
        best_z = 8.0
        for ex, ey, ez in elev_pts:
            d2 = (px - ex) ** 2 + (py - ey) ** 2
            if d2 < best_d2:
                best_d2 = d2
                best_z = ez
        if best_z < 8.0:
            return 0
        if best_z < 16.0:
            return 1
        if best_z < 26.0:
            return 2
        return 3

    # Parks strictly inside target districts with elevation level 0..3
    parks_out = []
    for pk in parks_raw:
        p = pk['properties']
        if p.get('Viheralueosalaji') not in PARK_LAJI:
            continue
        try:
            area = float(p.get('LaskettuPintaAla', 0))
        except (TypeError, ValueError):
            area = 0.0
        if area < 35.0:
            continue
        geom = pk['geometry']
        polys = [geom['coordinates']] if geom['type'] == 'Polygon' else (
            geom['coordinates'] if geom['type'] == 'MultiPolygon' else []
        )
        for poly in polys:
            ring = poly[0]
            cx = sum(c[0] for c in ring) / len(ring)
            cy = sum(c[1] for c in ring) / len(ring)
            if get_district(cx, cy) not in TARGET_DISTRICTS:
                continue
            pts = rdp([proj(c[0], c[1]) for c in ring], 0.8)
            if len(pts) >= 3:
                px, py = proj(cx, cy)
                parks_out.append({
                    'd': pts_to_path(pts, closed=True),
                    'lvl': nearest_elev_level(px, py),
                })

    # Water polygons (keep those overlapping bbox; SVG clipPath clips them cleanly to districts)
    water_out = []
    for w in water_raw:
        geom = w['geometry']
        polys = [geom['coordinates']] if geom['type'] == 'Polygon' else (
            geom['coordinates'] if geom['type'] == 'MultiPolygon' else []
        )
        for poly in polys:
            ring = poly[0]
            if not any(min_lon - 0.005 <= c[0] <= max_lon + 0.005 and min_lat - 0.005 <= c[1] <= max_lat + 0.005 for c in ring):
                continue
            pts = rdp([proj(c[0], c[1]) for c in ring], 0.6)
            if len(pts) >= 3:
                water_out.append(pts_to_path(pts, closed=True))

    out_dir = '/Users/oskari/kadut-peli/src/data'
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, 'turku_center.json')
    payload = {
        'bounds': {'width': width, 'height': height},
        'districts': districts_out,
        'water': water_out,
        'parks': parks_out,
        'buildings': buildings_out,
        'streets': streets_out,
    }
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, separators=(',', ':'))

    size_kb = os.path.getsize(out_path) / 1024.0
    print(f'Wrote {out_path} ({size_kb:.1f} KB)')
    print(f'Bounds: {width}x{height}')
    print(f'Districts: {len(districts_out)}, Water: {len(water_out)}, Parks: {len(parks_out)}, Buildings: {len(buildings_out)}, Streets: {len(streets_out)}')
    for check in ['Yliopistonkatu', 'Auransilta', 'Martinsilta', 'Myllysilta', 'Tuomiokirkkosilta', 'Teatterisilta']:
        found = [s for s in streets_out if s['fi'] == check]
        print(f'  Check {check}: {len(found)} -> {found[0]["sv"] if found else "MISSING"}, paths={len(found[0]["paths"]) if found else 0}')


if __name__ == '__main__':
    main()
