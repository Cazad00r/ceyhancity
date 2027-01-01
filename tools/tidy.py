# Last step after details.py: takes out what stands in each other and moves what ended up inside a wall. Run: python3 tools/tidy.py
# Needs shapely. Works on data/details.json only; running it twice changes nothing.
import json
from shapely.geometry import Point, Polygon, LineString
from shapely.strtree import STRtree
from shapely.ops import unary_union
from shapely import affinity
load = lambda f: json.load(open(f"data/{f}.json")); D = load("details"); d = D[0]; B = []
for b in load("buildings"): B.append(Polygon(list(zip(b[3][::2], b[3][1::2]))).buffer(0))
import math
gone = set(d["gone"])
for i, f in enumerate(load("fills")):
    if i in gone: continue
    if len(f) > 7 and f[7]: B.append(Polygon(list(zip(f[7][::2], f[7][1::2]))).buffer(0)); continue
    w, h, a = f[2] / 2, f[3] / 2, f[4] / 1000; c, s = math.cos(a), math.sin(a); B.append(Polygon([(f[0] + c * u - s * v, f[1] + s * u + c * v) for u, v in ((-w, -h), (w, -h), (w, h), (-w, h))]))
T = STRtree(B); inside = lambda x, y, m=0: [B[i] for i in T.query(Point(x, y).buffer(m) if m else Point(x, y), "intersects")]
n = {}
# big trees stay, the small ones beside or inside them go (and small ones in front of signs)
raw = load("trees"); cut = {}
for k in range(len(d["noTrees"]) // 2): cut.setdefault(d["noTrees"][2 * k], set()).add(d["noTrees"][2 * k + 1])
big = [(t[i], t[i + 1]) for k, t in enumerate(raw) for i in range(1, len(t), 2)]
for s in ("plants", "trees"):
    for k, l in d[s].items():
        if k != "small": big += [(p[0], p[1]) for p in l]
G = STRtree([Point(p) for p in big]); signs = STRtree([Point(p[1], p[2]) for p in d["posts"]] + [Point(p[0], p[1]) for p in d["boards"]])
for s in ("plants", "trees"):
    l = d[s].get("small", []); keep = [p for p in l if not len(G.query(Point(p[0], p[1]).buffer(16), "intersects")) and not len(signs.query(Point(p[0], p[1]).buffer(8), "intersects")) and not inside(p[0], p[1], 4)]; n["small " + s] = len(l) - len(keep); d[s]["small"] = keep
    for k, l in d[s].items():
        if k != "small": keep = [p for p in l if not inside(p[0], p[1])]; n[k + " " + s] = len(l) - len(keep); d[s][k] = keep
for k, t in enumerate(raw):        # the town's own trees: only what is inside a wall
    for i in range(1, len(t), 2):
        if (i - 1) // 2 not in cut.get(k, ()) and inside(t[i], t[i + 1]): d["noTrees"] += [k, (i - 1) // 2]; n["town"] = n.get("town", 0) + 1
q = sorted(zip(d["noTrees"][::2], d["noTrees"][1::2])); d["noTrees"] = [v for p in q for v in p]      # world.js takes them out from the end
for b in d["boards"]:
    for h in inside(b[0], b[1]):
        e = h.exterior; m = e.interpolate(e.project(Point(b[0], b[1]))); l = Point(b[0], b[1]).distance(m) or 1; b[0] = round(m.x + (m.x - b[0]) / l * 9); b[1] = round(m.y + (m.y - b[1]) / l * 9); n["boards"] = n.get("boards", 0) + 1
CLEAR = [(3040, -6100), (490, -6300), (-2950, -6900), (4870, -7440), (-1900, -10420), (9100, -9650)]      # bus shelters, a parked car and a farm track with a small tree on them
for s in ("plants", "trees"): l = d[s]["small"]; d[s]["small"] = [p for p in l if all(math.hypot(p[0] - x, p[1] - y) > 26 for x, y in CLEAR)]; n["cleared"] = n.get("cleared", 0) + len(l) - len(d[s]["small"])
for t in d["things"]:
    if t[:3] == ["flag", -5570, -5600]: t[1] += 16; n["flag"] = 1
def wall(s): m = LineString([s[:2], s[2:4]]).interpolate(.5, normalized=True); return B[T.nearest(m)].exterior.distance(m) < 15
k = [s for s in d["shops"] if wall(s)]; n["shops"] = len(d["shops"]) - len(k); d["shops"] = k
# the strip between the two carriageways of a street becomes a planted median with kerbs; slivers between streets become asphalt
ring = lambda a: list(zip([v / 10 for v in a[::2]], [v / 10 for v in a[1::2]])); dm = lambda v: round(v * 10)
foot = {"footway", "path", "steps", "pedestrian"}; meta = load("meta")[0]
near = Polygon(ring(load("zones")[0]["near"])); nd = [v for l in load("nodes") for v in l]; high = {meta["heights"][i] for i in range(0, len(meta["heights"]), 2) if meta["heights"][i + 1] > 0}; streets = []; ways = []; up = []
for i, r in enumerate(load("roads")):
    if len(r[4]) < 2: continue
    l = LineString([(nd[2 * k] / 10, nd[2 * k + 1] / 10) for k in r[4]])
    if not l.intersects(near): continue
    g = l.buffer((d["widths"][i] if isinstance(d["widths"], list) else d["widths"].get(str(i), 0) or r[1]) / 20, quad_segs=5); (ways if meta["classes"][r[0]] in foot else streets).append(g)
    if high & set(r[4]) or r[3] & 2: up.append(g.buffer(6))
U = unary_union(streets); C = U.buffer(3.2, quad_segs=4).buffer(-3.2, quad_segs=4).union(U); area = lambda l: unary_union([Polygon(ring(q)).buffer(0) for q in l]); walls = unary_union([affinity.scale(b, .1, .1, origin=(0, 0)) for b in B])
G = C.difference(U).intersection(near)
for cut, m in ((area([m[1:] for m in d["medians"]]), .3), (area(d["fillets"]), .2), (area([q[1] for q in d["ground"]]), .2), (unary_union(ways), .5), (walls, .5), (unary_union(up), 0)): G = G.difference(cut.buffer(m))
G = G.buffer(-.3).buffer(.3); G = G.difference(unary_union([Polygon(h).buffer(4) for g in getattr(G, 'geoms', [G]) for h in g.interiors])); spots = [Point(x / 10, y / 10) for x, y in big] + [Point(p[1] / 10, p[2] / 10) for p in d["posts"]]
for g in getattr(G, "geoms", [G]):
    w = 2 * g.area / g.length if g.area else 0
    if g.area < 3: continue
    if w < 1.2 or g.area < 12: d["fillets"].append([dm(v) for xy in g.buffer(.3).simplify(.08).exterior.coords[:-1] for v in xy]); n["slivers"] = n.get("slivers", 0) + 1; continue
    g = g.buffer(-.55).buffer(.4, quad_segs=3).simplify(.06)
    for g in getattr(g, "geoms", [g]):
        if g.area < 6 or g.interiors: continue
        d["medians"].append([0] + [dm(v) for xy in g.exterior.coords[:-1] for v in xy]); n["medians"] = n.get("medians", 0) + 1
        k = 0; e = g.buffer(-max(.5, w * .36))
        for e in getattr(e, "geoms", [e]):
            s = 0
            while e.area and s < e.exterior.length:
                p = e.exterior.interpolate(s); s += 3
                if g.exterior.distance(p) > .6 and all(p.distance(q) > 11 for q in spots) and U.difference(g).distance(p) < 9 and g.intersection(p.buffer(7)).area > 7 * w: k += 1; spots.append(p); d["plants"]["flower" if k % 4 == 0 else "small"].append([dm(p.x), dm(p.y)]); n["planted"] = n.get("planted", 0) + 1
json.dump(D, open("data/details.json", "w"), ensure_ascii=False, separators=(",", ":")); print({k: v for k, v in n.items() if v})
