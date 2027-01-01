"""Real building footprints and business locations of Ceyhan: writes map-meters/footprints.json and map-meters/places.json.

  python3 tools/footprints.py <folder with building.parquet and place.parquet>

The parquet files are the Overture Maps rows (release 2026-12-16.0, themes buildings/building and places/place) inside
lon 35.722..35.940, lat 36.979..37.075. Buildings: Microsoft ML Buildings, ODbL. Places: Meta, Foursquare and others, CDLA-Permissive / Apache-2.0 / CC0.
Buildings that come from OpenStreetMap are left out, they are in ceyhan_meters.json already.
"""
import json, math, pathlib, sys
import pyarrow.parquet as Q, shapely, numpy as np
R = pathlib.Path(__file__).resolve().parent.parent; src = pathlib.Path(sys.argv[1]); O = json.loads((R / "data/meta.json").read_text())[0]["origin"]; f = math.radians(O["lat"])
KY = 111132.92 - 559.82 * math.cos(2 * f) + 1.175 * math.cos(4 * f); KX = 111412.84 * math.cos(f) - 93.5 * math.cos(3 * f)
tf = lambda w: shapely.transform(shapely.from_wkb(w), lambda a: np.c_[(a[:, 0] - O["lon"]) * KX, (a[:, 1] - O["lat"]) * KY])
out = []
for b in Q.read_table(src / "building.parquet").to_pylist():
    if b["sources"][0]["dataset"] == "OpenStreetMap": continue
    for g in getattr(tf(b["geometry"]), "geoms", None) or [tf(b["geometry"])]:
        g = shapely.geometry.polygon.orient(g.simplify(.25)); out.append([round(v * 10) for xy in list(g.exterior.coords)[:-1] for v in xy])
out.sort(key=lambda r: (r[0] // 2000, r[1]))
places = []
for p in Q.read_table(src / "place.parquet").to_pylist():
    n = (p["names"] or {}).get("primary"); g = tf(p["geometry"])
    if n and p["confidence"] >= .4: places.append([n, p.get("basic_category") or "", round(g.x * 10), round(g.y * 10)])   # no phones, mails or addresses
places.sort(key=lambda p: (p[2] // 2000, p[3]))
w = lambda f, rows: (R / "map-meters" / f).write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n", encoding="utf-8")
w("footprints.json", out); w("places.json", places); print(len(out), "footprints", len(places), "places")
