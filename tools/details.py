"""Medians, facades and landmarks of the open neighbourhoods: writes data/details.json.

  python3 tools/details.py      (after build_world.py and zones.py)

Every pair of one-way streets that runs side by side in opposite directions gets a planted median by itself.
tools/details.json only holds what was seen in photos: planting, house colours and heights, landmarks.
"""
import json, math, pathlib
from shapely.geometry import LineString, Point, Polygon, box
from shapely.affinity import rotate, translate
from shapely.ops import unary_union
from shapely.strtree import STRtree
R = pathlib.Path(__file__).resolve().parent.parent; cfg = json.loads((R / "tools/details.json").read_text()); load = lambda f: json.loads((R / f"data/{f}.json").read_text())
meta = load("meta")[0]; nd = [v for p in load("nodes") for v in p]; P = lambda i: (nd[2 * i] / 10, nd[2 * i + 1] / 10)
ring = lambda r: [(r[i] / 10, r[i + 1] / 10) for i in range(0, len(r), 2)]
z = load("zones")[0]; near = Polygon(ring(z["near"])); foot = {"footway", "path", "steps", "pedestrian", "track"}
roads = [(meta["classes"][r[0]], r[1] / 10, r[3], LineString([P(i) for i in r[4]]), k) for k, r in enumerate(load("roads")) if len(r[4]) > 1]; roads = [r for r in roads if r[3].intersects(near)]
one = [r for r in roads if r[2] & 1 and not r[2] & 6 and r[0] in ("primary", "secondary", "tertiary")]; tree = STRtree([r[3] for r in one])
def side(a, s):      # the other carriageway across from point s of a
    L = a[3]; p = L.interpolate(s); q = L.interpolate(min(L.length, s + 2)); o = L.interpolate(max(0, s - 2)); u = (q.x - o.x, q.y - o.y); best = None
    for i in tree.query(p.buffer(19)):
        b = one[i]
        if b is a: continue
        t = b[3].project(p); m = b[3].interpolate(t); w = m.distance(p); e = b[3].interpolate(min(b[3].length, t + 2)); f = b[3].interpolate(max(0, t - 2)); v = (e.x - f.x, e.y - f.y)
        cos = (u[0] * v[0] + u[1] * v[1]) / (math.hypot(*u) * math.hypot(*v) or 1)
        if cos < -.9 and 6.5 < w < 19 and (best is None or w < best[0]): best = (w, (p.x, p.y), (m.x, m.y))
    return best
# OSM gives no widths: where the two carriageways lie close together they are narrowed until a median fits between them
widths = {}; slim = []
for a in one:
    d = sorted(c[0] for c in (side(a, a[3].length * k / 12) for k in range(13)) if c); w = a[1]
    if len(d) > 3: w = max(5.6, min(a[1], round(d[len(d) // 4] - 2.6, 1)))
    if w < a[1]: widths[a[4]] = round(w * 10)
    slim.append((a[0], w, a[2], a[3], a[4]))
swap = {r[4]: r for r in slim}; roads = [swap.get(r[4], r) for r in roads]; one = slim
quads = []; mids = []
for a in one:
    last = None; n = max(2, int(a[3].length / 4))
    for k in range(n + 1):
        c = side(a, a[3].length * k / n)
        if c:
            mids.append(((c[1][0] + c[2][0]) / 2, (c[1][1] + c[2][1]) / 2))
            if last:
                q = Polygon([last[1], c[1], c[2], last[2]])
                if q.is_valid and q.area > 1: quads.append(q.buffer(.05))
        last = c
paved = unary_union([r[3].buffer(r[1] / 2 + .12) for r in roads if r[0] not in foot])
g = unary_union(quads).difference(paved).intersection(near).buffer(-.45).buffer(.45).simplify(.15)
style = [(Polygon(m["area"]), m) for m in cfg["medians"]]; medians = []; plants = {k: [] for k in ("plane", "small", "flower", "bush", "lamp", "arrow")}
dm = lambda v: round(v * 10); count = 0
for m in getattr(g, "geoms", [g]):
    if m.area < 14: continue
    m = Polygon(m.exterior); inner = m.buffer(-.55); pts = [p for p in mids if inner.contains(Point(p))]
    s = next((q for p, q in style if p.contains(m.representative_point())), {"kerb": "grey", "plant": "small"}); medians.append([1 if s["kerb"] == "redwhite" else 0] + [dm(v) for xy in m.exterior.coords[:-1] for v in xy])
    if not pts: continue
    # order the middle points from one end to the other, at least 6 m apart
    far = max(pts, key=lambda p: math.dist(p, pts[0])); path = [far]; rest = set(pts)
    while True:
        rest = {p for p in rest if math.dist(p, path[-1]) >= 6}
        if not rest: break
        nxt = min(rest, key=lambda p: math.dist(p, path[-1]))
        if math.dist(nxt, path[-1]) > 14: break
        path.append(nxt)
    for k, p in enumerate(path):
        o = path[k - 1] if k else path[min(1, len(path) - 1)]; a = math.atan2(p[1] - o[1], p[0] - o[0]) if p != o else 0; q = [dm(p[0]), dm(p[1]), round(a * 100)]; count += 1
        if k in (0, len(path) - 1) and len(path) > 3: plants["arrow"].append(q)
        elif k % 5 == 3: plants["lamp"].append(q)
        elif s["plant"] == "flower": plants[("bush", "flower", "plane", "lamp", "flower")[k % 5]].append(q)
        else: plants["small"].append(q)
# traffic lights: one signal where each street enters the junction
road_all = [r for r in roads if r[0] not in foot and r[0] != "service"]; lights = []
for l in cfg["lights"]:
    c = Point(l["x"], l["y"]); rim = c.buffer(l["r"]).exterior; ins = []
    for r in road_all:
        x = r[3].intersection(rim)
        for p in getattr(x, "geoms", [x]):
            if p.is_empty or p.geom_type != "Point": continue
            t = r[3].project(p); e = r[3].interpolate(min(r[3].length, t + 1.5)); f = r[3].interpolate(max(0, t - 1.5)); u = (e.x - f.x, e.y - f.y); n = math.hypot(*u); u = (u[0] / n, u[1] / n); into = u[0] * (c.x - p.x) + u[1] * (c.y - p.y) > 0
            if not into and r[2] & 1: continue
            if not into: u = (-u[0], -u[1])
            o = r[1] / 2 + .9; ins.append([dm(p.x), dm(p.y), dm(p.x + u[1] * o), dm(p.y - u[0] * o), round(math.atan2(u[1], u[0]) * 1000), dm(r[1])])
    lights.append([dm(l["x"]), dm(l["y"]), dm(l["r"]), round(math.radians(l["axis"]) * 1000), ins])
# houses: remove, or change height and colour
fills = load("fills"); fa = [(Polygon(f["area"]), f) for f in cfg["facades"]]; cl = [Polygon(c["area"]) for c in cfg["clear"]]; gone = []; look = {}; cols = []
for i, f in enumerate(fills):
    p = Point(f[0] / 10, f[1] / 10)
    if any(c.contains(p) for c in cl): gone.append(i); continue
    for a, s in fa:
        if a.contains(p) and f[6] != 2:
            h = (i * 2654435761 >> 7) % 1000; c = s["colors"][h % len(s["colors"])]
            if c not in cols: cols.append(c)
            lo, hi = s["floors"]; street = f[6] == 1; look[i] = [lo + h // 7 % (hi - lo + 1) if street else f[5], cols.index(c)]; break
strips = unary_union([Polygon(ring(m[1:])) for m in medians]).buffer(.8); no = []
for k, t in enumerate(load("trees")):
    for j in range(1, len(t), 2):
        p = Point(t[j] / 10, t[j + 1] / 10)
        if strips.contains(p) or any(c.contains(p) for c in cl[1:]): no += [k, (j - 1) // 2]
road = unary_union([r[3].buffer(r[1] / 2 + .2) for r in roads if r[0] not in foot]); bad = []
for t in cfg["things"]:
    w, d = t.get("w", {"cafe": 9, "ceyhan": 5}.get(t["k"], .5)), t.get("d", {"cafe": 5, "ceyhan": .6}.get(t["k"], .5)); b = translate(rotate(box(-w, -d, w, d), t["a"], origin=(0, 0)), t["x"], t["y"])
    if t["k"] != "flag" and b.intersects(road): bad.append((t["k"], t["x"], t["y"], round(b.intersection(road).area, 1)))
    hitf = [i for i, f in enumerate(fills) if i not in gone and abs(f[0] / 10 - t["x"]) < 40 and abs(f[1] / 10 - t["y"]) < 40 and translate(rotate(box(-f[2] / 20, -f[3] / 20, f[2] / 20, f[3] / 20), f[4] / 1000, origin=(0, 0), use_radians=True), f[0] / 10, f[1] / 10).intersects(b)]
    gone += hitf
out = dict(widths=widths, medians=medians, lights=lights, plants=plants, gone=sorted(gone), look=look, colors=cols, noTrees=no, things=[[t["k"], dm(t["x"]), dm(t["y"]), round(math.radians(t["a"]) * 1000), dm(t.get("w", 0)), dm(t.get("d", 0))] for t in cfg["things"]])
(R / "data/details.json").write_text(json.dumps([out], ensure_ascii=False, separators=(",", ":")))
print("medians", len(medians), {k: len(v) for k, v in plants.items()}, "lights", [len(l[4]) for l in lights], "gone", len(gone), "look", len(look), "noTrees", len(no) // 2, "ON ROAD", bad)
if "-v" in __import__("sys").argv:
    for m in medians: p = Polygon(ring(m[1:])); print(m[0], round(p.area), [round(v) for v in p.bounds])
