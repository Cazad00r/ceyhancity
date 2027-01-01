# No two buildings stand in each other, and none stands on a street: the smaller one is cut back to the wall of the larger one, a rest that is too small goes.
# Run after build_world.py and details.py, before tidy.py: python3 tools/apart.py . Needs shapely; running it twice changes nothing. Numbers of buildings stay, other files point to them.
import json, math
from shapely.geometry.polygon import orient
from shapely.geometry import Polygon, LineString, MultiPolygon
from shapely.strtree import STRtree
from shapely.ops import unary_union
load = lambda f: json.load(open(f"data/{f}.json")); bs, fs, D = load("buildings"), load("fills"), load("details"); d = D[0]; gone = set(d["gone"]); P = {}
def rect(f): w, h, a = f[2] / 2, f[3] / 2, f[4] / 1000; c, s = math.cos(a), math.sin(a); return [(f[0] + c * u - s * v, f[1] + s * u + c * v) for u, v in ((-w, -h), (w, -h), (w, h), (-w, h))]
pair = lambda l: list(zip(l[::2], l[1::2]))
for i, b in enumerate(bs): P["b", i] = Polygon(pair(b[3])).buffer(0)
for i, f in enumerate(fs):
    if i not in gone: P["f", i] = Polygon(pair(f[7]) if len(f) > 7 and f[7] else rect(f)).buffer(0)
def count():
    K = list(P); T = STRtree([P[k] for k in K]); return [(K[i], K[j]) for i in range(len(K)) for j in T.query(P[K[i]], "intersects") if j > i and P[K[i]].intersection(P[K[j]]).area > 5]   # 0,05 m2
def whole(g):      # the largest piece, without thin tongues and without more points than it needs
    g = g.buffer(-8, join_style=2).buffer(8, join_style=2, mitre_limit=3).intersection(g); g = max(g.geoms, key=lambda q: q.area) if isinstance(g, MultiPolygon) else g if g.geom_type == "Polygon" else max((q for q in getattr(g, "geoms", []) if q.geom_type == "Polygon"), key=lambda q: q.area, default=Polygon())
    return Polygon(g.exterior).simplify(1.2) if g.area else g
value = lambda k: (k[0] == "b", str(k[1]) in d["siteOf"] or f"{k[0]}{k[1]}" in d["siteOf"], P[k].area); before = len(count()); changed = set(); drop = set()
def cut(k, by):
    g = whole(P[k].difference(by.buffer(1.6, join_style=2)))
    if g.area < max(1500, P[k].area * .3) and k[0] == "f": drop.add(k); del P[k]; changed.discard(k)
    elif g.area: P[k] = Polygon([(round(x), round(y)) for x, y in g.exterior.coords]).buffer(0); changed.add(k)
for _ in range(6):
    l = count()
    if not l: break
    for a, b in l:
        if a in P and b in P and P[a].intersection(P[b]).area > 5: a, b = sorted((a, b), key=value); cut(a, P[b])
nd = [v for l in load("nodes") for v in l]; meta = load("meta")[0]; foot = {"footway", "path", "steps", "pedestrian"}; near = Polygon(pair(load("zones")[0]["near"])); R = []
for i, r in enumerate(load("roads")):
    if len(r[4]) < 2 or meta["classes"][r[0]] in foot or r[3] & 2: continue   # not the ones on a bridge
    l = LineString([(nd[2 * k], nd[2 * k + 1]) for k in r[4]])
    if l.intersects(near): R.append(l.buffer((d["widths"][i] if isinstance(d["widths"], list) else d["widths"].get(str(i), 0) or r[1]) / 2))
T = STRtree(R); road = lambda g: [R[j] for j in T.query(g, "intersects") if g.intersection(R[j]).area > 5]; on = [k for k in P if road(P[k]) and not (k[0] == "b" and meta["kinds"][bs[k[1]][0]] == "roof")]; print("on a street", [(k, round(sum(P[k].intersection(r).area for r in road(P[k])) / 100, 1)) for k in on])
for k in on: cut(k, unary_union(road(P[k])))
for k in changed:
    p = [round(v) for xy in orient(P[k]).exterior.coords[:-1] for v in xy]      # walls face outwards only when the corners run this way round
    if k[0] == "b": bs[k[1]][3] = p
    else:
        f = fs[k[1]]
        if len(f) > 7: f[7] = p
        else: f.append(p)
d["gone"] = sorted(gone | {k[1] for k in drop})
print("overlapping pairs", before, "->", len(count()), "cut", len(changed), "left out", len(drop), "on a street", len([k for k in on if k in P and road(P[k])]))
for n, v in (("buildings", bs), ("fills", fs), ("details", D)):
    open(f"data/{n}.json", "w").write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in v) + "\n]\n" if n != "details" else json.dumps(v, ensure_ascii=False, separators=(",", ":")))
