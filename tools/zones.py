"""Which neighbourhoods can be driven: writes data/zones.json from tools/zones.json and the OSM boundaries.

  python3 tools/zones.py

ground  the area the player can drive in (rings, 0.1 m, x east, y north)
near    a little more than ground: buildings here get full detail, the rest of the city stays plain
gates   streets that leave the area: x, y, direction out (mrad from east), width (0.1 m)
"""
import json, math, pathlib
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import polygonize, unary_union
from shapely.validation import make_valid

R = pathlib.Path(__file__).resolve().parent.parent
cfg = json.loads((R / "tools/zones.json").read_text()); d = json.loads((R / "map-meters/ceyhan_meters.json").read_text())
N, W = d["nodes"], d["ways"]; load = lambda f: json.loads((R / f"data/{f}.json").read_text())
line = lambda w: [(N[n]["x"], N[n]["y"]) for n in w["nodes"] if n in N]
meta = load("meta")[0]; flat = [v for part in load("nodes") for v in part]; P = lambda i: (flat[2 * i] / 10, flat[2 * i + 1] / 10)

zones = {}
for r in d["relations"].values():
    t = r.get("tags") or {}
    if t.get("admin_level") != "8": continue
    ls = [LineString(line(W[m["ref"]])) for m in r["members"] if m["type"] == "way" and m["ref"] in W and len(line(W[m["ref"]])) > 1]
    p = list(polygonize(unary_union(ls))) if ls else []
    if p: zones[t["name"].replace(" Mahallesi", "")] = max(p, key=lambda q: q.area)
big = lambda g: max(getattr(g, "geoms", [g]), key=lambda q: q.area)
for k, v in cfg["hand"].items(): zones[k] = big(make_valid(Polygon(v["ring"])))
missing = [n for n in cfg["open"] if n not in zones]
if missing: raise SystemExit(f"Sınırı bulunamayan mahalle: {missing}. tools/zones.json içinde 'hand' altına çiz.")

# the boundary runs along the middle of boulevards: widen it, so that the whole boulevard belongs to the open side
g = unary_union([zones[n].buffer(20, join_style=2) for n in cfg["open"]]).buffer(4).buffer(-4)
bank = unary_union([LineString([(s[1][i] / 10, s[1][i + 1] / 10) for i in range(0, len(s[1]), 2)]).buffer(s[0] / 20 + 2, cap_style=2) for s in load("streams")])
# only a stream that runs along the edge is a border
keep = [q for q in getattr(g.difference(bank), "geoms", [g.difference(bank)]) if q.area > 20000]
g = unary_union(keep).buffer(-9).buffer(9)   # no thin strips on the far bank
g = unary_union([q for q in getattr(g, 'geoms', [g]) if q.area > 20000])
if cfg.get("extra"): g = unary_union([g] + [Polygon(e["ring"]) for e in cfg["extra"]])
rails = unary_union([LineString([(s[1][i] / 10, s[1][i + 1] / 10) for i in range(0, len(s[1]), 2)]).buffer(5) for s in load("rails") if s[0] != 1])
g = unary_union([q for q in getattr(g.difference(rails), "geoms", [g.difference(rails)]) if q.area > 20000])
g = Polygon(big(g).exterior).simplify(.6); near = Polygon(g.buffer(48).exterior).simplify(4)

foot = {"footway", "path", "steps", "pedestrian"}; gates = []
edge = g.exterior
for r in load("roads"):
    c = meta["classes"][r[0]]
    for a, b in zip(r[4], r[4][1:]):
        p, q = P(a), P(b)
        if g.contains(Point(p)) == g.contains(Point(q)): continue
        x = edge.intersection(LineString([p, q])); x = x if x.geom_type == "Point" else next(iter(getattr(x, "geoms", [])), None)
        if x is None: continue
        if g.contains(Point(q)): p, q = q, p
        a = math.atan2(q[1] - p[1], q[0] - p[0])
        if c not in foot: gates.append([round(x.x * 10), round(x.y * 10), round(a * 1000), r[1]])
ring = lambda p: [round(v * 10) for xy in p.exterior.coords[:-1] for v in xy]
out = dict(open=cfg["open"], ground=ring(g), near=ring(near), rings=[ring(big(zones[n])) for n in cfg["open"]], gates=gates)
(R / "data/zones.json").write_text(json.dumps([out], ensure_ascii=False, separators=(",", ":")))
print("open", cfg["open"], "km2", round(g.area / 1e6, 2), "gates", len(gates), "complete OSM borders:", sorted(zones))
