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
FALLBACK_LAJI = {'Jalkakäytävä'}
PARK_LAJI = {'Viheralue', 'Niitty', 'Leikkialue', 'Oleskelualue', 'Hiekkakenttä'}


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
    districts_raw = json.load(open('/tmp/center_districts.json'))['features']
    keski_raw = json.load(open('/tmp/turku_keskilinjat.json'))['features']
    nimisto_raw = json.load(open('/tmp/turku_nimisto.json'))['features']
    buildings_raw = json.load(open('/tmp/turku_rakennukset_full.json'))['features']
    water_raw = json.load(open('/tmp/turku_vesi.json'))['features']
    parks_raw = json.load(open('/tmp/turku_viheralueet.json'))['features']
    elev_raw = json.load(open('/tmp/turku_korkeuspisteet.json'))['features']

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

    # Threshold in px (~14m) to detect pedestrian-only gaps (e.g. Yliopistonkatu kävelykatu)
    gap_thresh_px = 14.0 * px_per_meter

    streets_out = []
    for idx, name in enumerate(sorted(by_street.keys())):
        segs = by_street[name]
        primary = [s for s in segs if s[0] in PRIMARY_LAJI]
        chosen = list(primary)

        if primary:
            prim_proj = [[proj(c[0], c[1]) for c in s[3]] for s in primary]
            # Add pedestrian/cycleway segments where there is no nearby carriageway (like Yliopistonkatu kävelykatu)
            for s in segs:
                if s[0] in PEDESTRIAN_LAJI:
                    mid_c = s[3][len(s[3]) // 2]
                    mx, my = proj(mid_c[0], mid_c[1])
                    if min_dist_to_segments(mx, my, prim_proj) > gap_thresh_px:
                        chosen.append(s)
        else:
            ped = [s for s in segs if s[0] in PEDESTRIAN_LAJI]
            chosen = ped if ped else [s for s in segs if s[0] in FALLBACK_LAJI]
            if not chosen:
                chosen = segs

        dist_counts: dict[str, int] = defaultdict(int)
        touched_dists: set[str] = set()
        luokka_counts: dict[str, int] = defaultdict(int)
        paths = []
        all_pts: list[tuple[float, float]] = []
        for _, luokka, dist, coords in chosen:
            dist_counts[dist] += 1
            for pt in (coords[0], coords[len(coords) // 2], coords[-1]):
                td = get_district(pt[0], pt[1])
                if td in TARGET_DISTRICTS:
                    touched_dists.add(td.split()[-1])
            luokka_counts[luokka] += 1
            pts = rdp([proj(c[0], c[1]) for c in coords], 0.4)
            all_pts.extend(pts)
            p_str = pts_to_path(pts, closed=False)
            if p_str:
                paths.append(p_str)

        if not paths:
            continue

        main_dist = max(dist_counts.items(), key=lambda x: x[1])[0].split()[-1]
        if not touched_dists:
            touched_dists.add(main_dist)
        main_luokka = max(luokka_counts.items(), key=lambda x: x[1])[0]
        kind = 'park' if main_luokka in {'Puisto', 'Kevyen liikenteen raitti'} and not primary else 'street'
        xs = [p[0] for p in all_pts]
        ys = [p[1] for p in all_pts]
        streets_out.append({
            'id': idx + 1,
            'fi': name,
            'sv': fin_to_sve[name],
            'district': main_dist,
            'districts': sorted(touched_dists),
            'kind': kind,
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
