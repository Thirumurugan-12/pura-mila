#!/usr/bin/env python3
"""Builds data/fps/<STATE>.csv.gz from the IMPDS fair price shop list.

Source: IMPDS (Dept. of Food & Public Distribution, Govt. of India), as archived on 21 June 2024 by
https://github.com/DigitalIndiaArchiver/FPS_Shops (ConsolidatedShops.csv). Only the shop code, village,
tehsil, district and coordinates are kept: dealer and owner names are dropped.

Usage: python3 scripts/build-fps.py /path/to/ConsolidatedShops.csv
"""
import csv, gzip, os, sys

STATES = {'9': 'UP', '10': 'BR', '33': 'TN'}
out_dir = os.path.join(os.path.dirname(__file__), '..', 'data', 'fps')
os.makedirs(out_dir, exist_ok=True)
writers, files, counts = {}, {}, {}
for code, st in STATES.items():
    files[st] = gzip.open(os.path.join(out_dir, f'{st}.csv.gz'), 'wt', newline='', encoding='utf-8')
    writers[st] = csv.writer(files[st])
    writers[st].writerow(['shop', 'village', 'tehsil', 'district', 'lat', 'lon'])
    counts[st] = 0

def coord(la, lo):
    try:
        la, lo = float(la), float(lo)
    except ValueError:
        return '', ''
    return (f'{la:.5f}', f'{lo:.5f}') if 6 < la < 37 and 68 < lo < 98 else ('', '')

clean = lambda s: ' '.join(str(s or '').split()).strip(' ,')
with open(sys.argv[1], newline='', encoding='utf-8', errors='replace') as f:
    for r in csv.DictReader(f):
        st = STATES.get(r['stateCode'])
        if not st or not clean(r['fpsCode']):
            continue
        la, lo = coord(r['latitude'], r['longitude'])
        writers[st].writerow([clean(r['fpsCode']).upper(), clean(r['villageName']).title(), clean(r['tehsilName']).title(), clean(r['districtName']).title(), la, lo])
        counts[st] += 1
for f in files.values():
    f.close()
print(counts)
