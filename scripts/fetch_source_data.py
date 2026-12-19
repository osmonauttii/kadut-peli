#!/usr/bin/env python3
"""Download the Turku open data (OGC API Features) that build_map_data.py reads.

Usage: python3 scripts/fetch_source_data.py [target_dir]   (default /tmp)
"""

import json
import os
import sys
import urllib.parse
import urllib.request

API = 'https://turku.asiointi.fi/TrimbleOGCApi/collections'
# Slightly larger than the central districts so border segments are included.
BBOX = '22.225,60.428,22.305,60.468'
TARGET_DISTRICTS = {'001 I', '002 II', '003 III', '004 IV', '006 VI', '007 VII', '008 VIII'}

SOURCES = {
    'turku_keskilinjat.json': ('GIS:Keskilinjat', True),
    'turku_nimisto.json': ('GIS:Nimisto', False),
    'turku_rakennukset_full.json': ('GIS:Rakennukset', True),
    'turku_vesi.json': ('GIS:Kanta_Vesikohde_alueet', True),
    'turku_viheralueet.json': ('GIS:Viheralueet', True),
    'turku_korkeuspisteet.json': ('GIS:Kanta_Korkeuspiste', True),
}


def fetch_all(collection: str, bbox: str | None) -> list[dict]:
    params = {'f': 'application/geo+json', 'limit': '1000'}
    if bbox:
        params['bbox'] = bbox
    url = f'{API}/{urllib.parse.quote(collection)}/items?{urllib.parse.urlencode(params)}'
    features: list[dict] = []
    while url:
        req = urllib.request.Request(url, headers={'User-Agent': 'kadut-peli-data-fetch/1.0'})
        with urllib.request.urlopen(req, timeout=120) as r:
            page = json.load(r)
        batch = page.get('features', [])
        features.extend(batch)
        url = next((l['href'] for l in page.get('links', []) if l.get('rel') == 'next'), None)
        if not batch:
            break
    return features


def main() -> None:
    out_dir = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
    os.makedirs(out_dir, exist_ok=True)

    districts = [
        f for f in fetch_all('GIS:Kaupunginosat', None)
        if f['properties'].get('Nimi_FIN') in TARGET_DISTRICTS
    ]
    with open(os.path.join(out_dir, 'center_districts.json'), 'w', encoding='utf-8') as fh:
        json.dump({'type': 'FeatureCollection', 'features': districts}, fh, ensure_ascii=False)
    print(f'center_districts.json: {len(districts)} features')

    for fname, (collection, use_bbox) in SOURCES.items():
        feats = fetch_all(collection, BBOX if use_bbox else None)
        with open(os.path.join(out_dir, fname), 'w', encoding='utf-8') as fh:
            json.dump({'type': 'FeatureCollection', 'features': feats}, fh, ensure_ascii=False)
        print(f'{fname}: {len(feats)} features')


if __name__ == '__main__':
    main()
