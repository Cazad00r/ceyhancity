"""Convert an OSM XML export to JSON in meters around a chosen origin.

Usage: python3 osm_to_meters.py map.osm out.json [origin_lat origin_lon]
Needs: pip install pyproj
x = meters east, y = meters north (WGS84 transverse Mercator centered on the origin).
With no origin given, the center of roundabout way 113271903 is used.
"""
import json, sys, xml.etree.ElementTree as ET
from pyproj import Transformer

ORIGIN_WAY = "113271903"  # roundabout: Orhan Ekinci Bulvari / Inonu Bulvari
src, out = sys.argv[1:3]
root = ET.parse(src).getroot()
tags = lambda e: {t.get("k"): t.get("v") for t in e.findall("tag")}
ll = {n.get("id"): (float(n.get("lat")), float(n.get("lon"))) for n in root.findall("node")}

if len(sys.argv) >= 5:
    lat0, lon0 = map(float, sys.argv[3:5])
else:
    way = next(w for w in root.findall("way") if w.get("id") == ORIGIN_WAY)
    ring = [ll[i] for i in {nd.get("ref") for nd in way.findall("nd")}]
    # middle of the bounding box, so uneven node spacing does not pull the center
    lat0, lon0 = ((min(c) + max(c)) / 2 for c in zip(*ring))
    lat0, lon0 = round(lat0, 7), round(lon0, 7)

proj = f"+proj=tmerc +lat_0={lat0} +lon_0={lon0} +k=1 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs"
tf = Transformer.from_crs("EPSG:4326", proj, always_xy=True)
def xy(lat, lon):
    x, y = tf.transform(lon, lat)
    return round(x, 2) + 0.0, round(y, 2) + 0.0

nodes = {}
for n in root.findall("node"):
    x, y = xy(*ll[n.get("id")])
    nodes[n.get("id")] = {"x": x, "y": y, **({"tags": t} if (t := tags(n)) else {})}
ways = {w.get("id"): {"nodes": [nd.get("ref") for nd in w.findall("nd")], "tags": tags(w)} for w in root.findall("way")}
rels = {r.get("id"): {"members": [{k: m.get(k) for k in ("type", "ref", "role")} for m in r.findall("member")],
                      "tags": tags(r)} for r in root.findall("relation")}
b = root.find("bounds")
mnx, mny = xy(float(b.get("minlat")), float(b.get("minlon")))
mxx, mxy = xy(float(b.get("maxlat")), float(b.get("maxlon")))
doc = {"meta": {"units": "meters", "axes": "x = east, y = north", "origin": {"lat": lat0, "lon": lon0},
                "projection": proj, "export_bounds": {"min_x": mnx, "min_y": mny, "max_x": mxx, "max_y": mxy},
                "attribution": "© OpenStreetMap contributors, ODbL 1.0"},
       "nodes": nodes, "ways": ways, "relations": rels}
with open(out, "w", encoding="utf-8") as f:
    json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
print(len(nodes), "nodes", len(ways), "ways", len(rels), "relations; origin", lat0, lon0)
