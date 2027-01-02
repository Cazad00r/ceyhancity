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
# street names that OSM lacks, from the addresses of the businesses along them (tools/details.json, "streets")
import heapq
adj = {}; RD = load("roads"); okc = [i for i, r in enumerate(RD) if meta["classes"][r[0]] not in foot | {"service"}]
for i in okc:
    for a, b in zip(RD[i][4], RD[i][4][1:]): w = math.dist(P(a), P(b)); adj.setdefault(a, []).append((b, w)); adj.setdefault(b, []).append((a, w))
def route(u, v):
    d = {u: 0}; q = [(0, u)]; pre = {}
    while q:
        c, n = heapq.heappop(q)
        if n == v: break
        if c > d[n]: continue
        for m, w in adj[n]:
            if c + w < d.get(m, 1e9): d[m] = c + w; pre[m] = n; heapq.heappush(q, (c + w, m))
    out = [v]
    while out[-1] != u: out.append(pre[out[-1]])
    return out[::-1]
nearn = lambda p: min(adj, key=lambda n: math.dist(P(n), p)); nms = {}
for st in cfg["streets"]:
    ns = [nearn(p) for p in st["via"]]; path = [ns[0]]
    for a, b in zip(ns, ns[1:]): path += route(a, b)[1:]
    if len(path) < 2: print("no street", st["name"]); continue
    L = LineString([P(n) for n in path]); zone = L.buffer(15 if st.get("wide") else 2.5); print(st["name"], round(L.length), "m", end="; ")
    for i in okc:
        r = RD[i]
        if r[2] >= 0 or i in nms or len(r[4]) < 2: continue
        g = LineString([P(n) for n in r[4]])
        if not g.intersects(zone) or g.intersection(zone).length < .72 * g.length: continue
        if st.get("wide") and g.length > 25:      # only ways that run along it, not the side streets
            m = g.interpolate(g.length / 2); t = L.project(m); a, b = L.interpolate(max(0, t - 6)), L.interpolate(min(L.length, t + 6)); c, e = g.interpolate(g.length / 2 - 5), g.interpolate(g.length / 2 + 5); u, v = (b.x - a.x, b.y - a.y), (e.x - c.x, e.y - c.y)
            if abs(u[0] * v[0] + u[1] * v[1]) < .8 * math.hypot(*u) * math.hypot(*v): continue
        elif st.get("wide") and meta["classes"][r[0]] not in ("primary", "secondary", "tertiary"): continue
        nms[i] = st["name"]
print()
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
# houses: real footprints; change height and colour where photos show them
import re
from shapely.prepared import prep
from shapely.geometry.polygon import orient
fills = load("fills"); real = load("buildings"); fa = [(Polygon(f["area"]), f) for f in cfg["facades"]]; cl = [Polygon(c["area"]) for c in cfg["clear"]]; gone = []; look = {}; cols = []; pn = prep(near)
def shape(f):
    if len(f) > 7: return Polygon(ring(f[7]))
    return translate(rotate(box(-f[2] / 20, -f[3] / 20, f[2] / 20, f[3] / 20), f[4] / 1000, origin=(0, 0), use_radians=True), f[0] / 10, f[1] / 10)
hood = {}      # every building of the open area: ("f", index) or ("b", index) -> outline
for i, f in enumerate(fills):
    p = Point(f[0] / 10, f[1] / 10)
    if not pn.contains(p): continue
    hood["f", i] = orient(shape(f))
    for a, s in fa:
        if a.contains(p) and f[6] != 2 and f[2] * f[3] > 9000:
            h = (i * 2654435761 >> 7) % 1000; c = s["colors"][h % len(s["colors"])]
            if c not in cols: cols.append(c)
            lo, hi = s["floors"]; look[i] = [lo + h // 7 % (hi - lo + 1), cols.index(c)]; break
for i, b in enumerate(real):
    g = Polygon(ring(b[3]))
    if g.is_valid and g.area > 20 and pn.contains(g.centroid): hood["b", i] = orient(g)

# single houses seen in photos: {"x","y" a point in or beside the house, "fl" floors, "c" "wall/balcony", "k" "shed" or "fuel" (canopy of a petrol station)}
own = {}; ht0 = STRtree([hood[k] for k in hood]); hk0 = list(hood)
for h in cfg["houses"]:
    p = Point(h["x"], h["y"]); i = int(ht0.nearest(p)); k = hk0[i]
    if hood[k].distance(p) > 14: print("no house at", h); continue
    c = h.get("c", "")
    if c and c not in cols: cols.append(c)
    own[k] = [h.get("fl", 0), cols.index(c) if c else -1, dict(shed=1, fuel=2).get(h.get("k"), 0)]
    if k[0] == "f": look[k[1]] = [h.get("fl") or fills[k[1]][5], cols.index(c) if c else (look.get(k[1]) or [0, -1])[1]] + ([2] if own[k][2] == 2 else [])
rlook = {k[1]: v for k, v in own.items() if k[0] == "b"}
# schools, kindergartens and parks: the boards with a "site" in tools/details.json get their own building and yard
siteb = {}
for q in cfg["boards"]:
    for p in q.get("site", {}).get("in", []):
        t = q["site"]; i = int(ht0.nearest(Point(p))); k = hk0[i]
        if hood[k].distance(Point(p)) > 6: print("no building for", q["name"], p); continue
        if t["c"] not in cols: cols.append(t["c"])
        siteb[k] = q["name"]; v = [t["fl"], cols.index(t["c"]), 0]
        if k[0] == "f": look[k[1]] = v[:2]
        else: rlook[k[1]] = v

# ---------- shops: businesses stand where they really are, on the wall that looks at the street ----------
KINDS = cfg["shopKinds"]; rules = [(re.compile(r), k) for k, r in cfg["shopRules"]]
low = lambda t: t.replace("İ", "i").replace("I", "ı").lower()
kind_of = lambda n, c: next((k for r, k in rules if r.search(low(n) + " #" + c)), None)
drive = [r for r in roads if r[0] not in foot and r[0] not in ("track",)]; dtree = STRtree([r[3] for r in drive]); hk = list(hood); htree = STRtree([hood[k] for k in hk])
MAINS = ("trunk", "primary", "secondary", "tertiary"); walls = []      # [outline key, edge, a, b, length, road class, gap to the road]
for k, g in hood.items():
    if k[0] == "f" and fills[k[1]][6] == 2 and g.area < 400: continue
    if k[0] == "b" and real[k[1]][0] in (2, 6, 7, 9): continue      # mosque, roof, greenhouse, station
    if k in siteb or own.get(k, [0, 0, 0])[2] == 2: continue
    q = list(g.exterior.coords)
    for e, (a, b) in enumerate(zip(q, q[1:])):
        L = math.dist(a, b)
        if L < 3.4: continue
        u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (u[1], -u[0]); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); best = None
        ray = LineString([(m[0] + n[0] * .3, m[1] + n[1] * .3), (m[0] + n[0] * 27, m[1] + n[1] * 27)])
        for i in dtree.query(ray, "intersects"):
            r = drive[i]; x = r[3].intersection(ray); d = Point(m).distance(x) - r[1] / 2
            if best is None or d < best[0]: best = (d, r[0])
        if not best or best[0] > (21 if best[1] in ("primary", "secondary") else 15): continue
        cut = LineString([(m[0] + n[0] * .3, m[1] + n[1] * .3), (m[0] + n[0] * max(.5, best[0]), m[1] + n[1] * max(.5, best[0]))])
        if any(hk[i] != k for i in htree.query(cut, "intersects")): continue
        walls.append([k, e, a, b, L, best[1], best[0]])
wtree = STRtree([LineString([w[2], w[3]]) for w in walls]); put = {}; unknown = []; boards = []; stats = {}
for n, c, x, y in json.loads((R / "map-meters/places.json").read_text()):
    p = Point(x / 10, y / 10)
    if not pn.contains(p) or n in cfg["skipPlaces"]: continue
    k = kind_of(n, c)
    if not k: unknown.append((n, c)); continue
    if k == "-": continue
    c2 = [(w[0] + (4 if walls[i][5] not in MAINS else 0), i) for i in wtree.query(p.buffer(45)) for w in [(LineString([walls[i][2], walls[i][3]]).distance(p),)]]
    if c2: i = min(c2)[1]; put.setdefault(i, []).append((LineString([walls[i][2], walls[i][3]]).project(p), k)); stats[k] = stats.get(k, 0) + 1
shops = []; fl_of = lambda k: (look.get(k[1]) or [fills[k[1]][5]])[0] if k[0] == "f" else (rlook.get(k[1]) or [0])[0] or max(1, round((real[k[1]][1] / 10 - .5) / 3.1))
plain = ("school", "hospital"); 
for i, w in enumerate(walls):
    k, e, a, b, L, c, gap = w; here = sorted(put.get(i, [])); h = lambda s: ((round(a[0] * 10) * 73856093 ^ round(a[1] * 10) * 19349663 ^ s * 83492791) * 2654435761 >> 5) % 1000 / 1000
    area = hood[k].area; filler = {"primary": .9, "secondary": .8, "tertiary": .45}.get(c, 0) if gap < (20 if c in ("primary", "secondary") else 9) and fl_of(k) > 2 and area > 120 and (k[0] == "f" or real[k[1]][0] in (1, 0, 5)) else 0
    if any(Polygon(x["area"]).contains(Point(a)) for x in cfg["noShops"]): filler = 0
    if filler and h(1) > filler: filler = 0
    if not here and not filler: continue
    n = max(1, round(L / 4.6)); slots = [None] * n
    for t, kd in here:
        s = min(n - 1, int(t / L * n)); free = [j for j in range(n) if slots[j] is None]
        if free: slots[min(free, key=lambda j: abs(j - s))] = kd
    for j in range(n):
        if slots[j] is None and filler: slots[j] = cfg["fillers"][int(h(10 + j) * len(cfg["fillers"]))]
    j = 0
    while j < n:      # neighbouring slots make one strip
        if slots[j] is None: j += 1; continue
        m = j
        while m < n and slots[m]: m += 1
        P2 = lambda t: (a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n); u, v = P2(j), P2(m); shops.append([dm(u[0]), dm(u[1]), dm(v[0]), dm(v[1])] + [KINDS.index(x) for x in slots[j:m]]); j = m

# ---------- garden walls: a house that stands back from the pavement has a low wall, a gate and something green ----------
yards = []; shopkey = {walls[i][0] for i in put}
solidb = unary_union([g.buffer(.15) for g in hood.values()]); carr = unary_union([r[3].buffer(r[1] / 2 + 2.35) for r in drive if r[0] != "service"] + [r[3].buffer(r[1] / 2 + .3) for r in roads if r[0] in foot or r[0] == "service"]); used = []
ps, pc = prep(solidb), prep(carr)
for i, w in sorted(enumerate(walls), key=lambda q: q[1][6]):
    k, e, a, b, L, c, gap = w; g = hood[k]
    if k[0] != "f" or k in shopkey or c in ("trunk", "service") or not 4.2 < gap < 13 or g.area < 55 or g.area > 900 or L < 5 or fills[k[1]][6] == 2: continue
    u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (u[1], -u[0]); d = gap - 2.75; P2 = lambda s, t: (a[0] + u[0] * s + n[0] * t, a[1] + u[1] * s + n[1] * t)
    while d > 1.4 and pc.intersects(LineString([P2(0, d), P2(L, d)])): d -= .5
    yard = Polygon([P2(.05, .2), P2(.05, d), P2(L - .05, d), P2(L - .05, .2)])
    if d <= 1.4 or any(yard.intersects(q) for q in used) or ps.intersects(yard.buffer(-.1)) : continue
    used.append(yard); yards.append([dm(v) for q in (P2(0, .1), P2(0, d), P2(L, d), P2(L, .1)) for v in q] + [1 if fl_of(k) < 4 else 2])

# ---------- ground of every block: paving around the buildings, gardens and dry lots behind, trees ----------
import random
rnd = random.Random(1909); z2 = Polygon(ring(z["ground"])); AR = load("areas"); keepa = {"park", "pitch", "paved", "grass", "yard", "water", "forest", "orchard", "cemetery"}
apoly = unary_union([Polygon(ring(a[1]), [ring(h) for h in a[2:]]).buffer(0) for a in AR if meta["areas"][a[0]] in keepa and len(a[1]) > 5]); railb = unary_union([LineString(ring(r[1])).buffer(7) for r in load("rails") if len(r[1]) > 3])
wet = unary_union([LineString(ring(q[1])).buffer(q[0] / 20 + 2) for q in load("streams")])
block = near.difference(unary_union([carr, apoly, railb, wet])); ground = []; treesx = {k: [] for k in ("plane", "small", "flower", "cypress", "orange", "broad")}; taken = {}
def tree(kind, x, y, gap):
    key = (int(x // 4), int(y // 4))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if any(math.dist((x, y), q) < gap for q in taken.get((key[0] + i, key[1] + j), [])): return
    taken.setdefault(key, []).append((x, y)); treesx[kind].append([dm(x), dm(y), rnd.randrange(628)])
# ---------- name boards of schools, parks, mosques and public offices, at the street in front of them ----------
bnames = []
for q in cfg["boards"]:
    p = Point(q["x"], q["y"]); rs = sorted((drive[i][3].distance(p) - drive[i][1] / 2, i) for i in dtree.query(p.buffer(q.get("reach", 90))) if drive[i][0] != "service")
    if not rs: print("no street for", q["name"]); continue
    r = drive[rs[0][1]]; t = r[3].project(p); m = r[3].interpolate(t); e = r[3].interpolate(min(r[3].length, t + 1)); o = r[3].interpolate(max(0, t - 1)); u = (e.x - o.x, e.y - o.y); l = math.hypot(*u); n = (-u[1] / l, u[0] / l); sd = 1 if n[0] * (p.x - m.x) + n[1] * (p.y - m.y) > 0 else -1; n = (n[0] * sd, n[1] * sd); d = r[1] / 2 + 2.9
    boards.append([dm(m.x + n[0] * d), dm(m.y + n[1] * d), round(math.atan2(-n[1], -n[0]) * 1000), q["name"], q.get("k", "school")])
# ---------- yards of schools and parks: fence line, gate, entrance, play area, court ----------
from shapely.ops import polylabel
sites = []; lawns = []; stones = []; sitep = []; ways = []; siteall = [g.buffer(.3) for g in hood.values() if g.area > 25]; takenp = unary_union(used + [Polygon(ring(m[1:])) for m in medians]); bigroads = [r for r in drive if r[0] != "service"]
biggest = lambda g: max((h for h in getattr(g, "geoms", [g]) if h.geom_type == "Polygon"), key=lambda h: h.area, default=None)
def spot(F, most, least):        # centre and radius of the largest free circle
    best = None
    for h in getattr(F, "geoms", [F]):
        if h.geom_type != "Polygon" or h.area < 9: continue
        c = polylabel(h, .4); d = h.exterior.distance(c)
        for i in h.interiors: d = min(d, i.distance(c))
        if d >= least and (not best or d > best[1]): best = (c, d)
    return best and (best[0], min(most, best[1]))
for q in cfg["boards"]:
    t = q.get("site")
    if not t: continue
    ks = [k for k, n in siteb.items() if n == q["name"]]; B = unary_union([hood[k] for k in ks]) if ks else Point(q["x"], q["y"]); rest = unary_union([g.buffer(1.4) for k, g in hood.items() if k not in ks and g.area > 45 and g.distance(B) < 90])
    Y = B.buffer(t["r"], join_style=2).intersection(near).difference(unary_union([carr, railb, takenp, rest] + sitep)).buffer(-1).buffer(1, join_style=2); Y = next((h for h in getattr(Y, "geoms", [Y]) if h.intersects(B)), biggest(Y))
    if Y is None or Y.is_empty: print("no yard", q["name"]); continue
    Y = orient(Polygon(Y.exterior).simplify(.5)); sitep.append(Y.buffer(.6)); ce = (B.centroid if ks else Y.centroid); E = []
    wall1 = prep(unary_union([h for h in siteall if h.distance(ce) < 150] + [Y]))
    for a, b in zip(Y.exterior.coords, Y.exterior.coords[1:]):
        L = math.dist(a, b)
        if L < 5: continue
        l = LineString([a, b]); m = l.interpolate(min(max(l.project(ce), 2.6), L - 2.6)); n = ((b[1] - a[1]) / L, (a[0] - b[0]) / L); o = (m.x + n[0] * 1.8, m.y + n[1] * 1.8); best = None
        for r in bigroads:      # shortest free way from here to a street
            if r[3].distance(m) > 75: continue
            for w in range(0, int(r[3].length) + 1, 4):
                e = r[3].interpolate(w); d = e.distance(m)
                if d > 78 or best and d - r[1] / 2 >= best[0]: continue
                c = LineString([o, e])
                if not wall1.intersects(c.buffer(1.3)): best = (d - r[1] / 2, LineString([(m.x, m.y), o, e]))
        if best: E.append((best[0] + .25 * m.distance(ce), m, n, best[1]))
    if not E: print("no gate", q["name"]); continue
    _, G, N, out = min(E, key=lambda v: v[0]); out = out.buffer(1.4, cap_style=2, join_style=2).difference(unary_union([carr.buffer(-1.2), Y])); stones += [h for h in getattr(out, "geoms", [out]) if h.geom_type == "Polygon" and h.area > 2]; ways.append(out.buffer(.6)); gate = [dm(G.x), dm(G.y), round(math.atan2(N[1], N[0]) * 1000)]; ent = []; items = []; free = Y.buffer(-1.7)
    if ks:
        W = []
        for g in [hood[k] for k in ks]:
            for a, b in zip(g.exterior.coords, g.exterior.coords[1:]):
                L = math.dist(a, b)
                if L < 5: continue
                m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); n = ((b[1] - a[1]) / L, (a[0] - b[0]) / L)
                if not Y.contains(Point(m[0] + n[0] * 1.4, m[1] + n[1] * 1.4)) or any(h.contains(Point(m[0] + n[0], m[1] + n[1])) for h in [hood[k] for k in ks]): continue
                W.append((math.dist(m, (G.x, G.y)) - .25 * L, m, n, L))
        if W:
            _, m, n, L = min(W, key=lambda v: v[0]); ent = [dm(m[0]), dm(m[1]), round(math.atan2(n[1], n[0]) * 1000), dm(L)]; o = (m[0] + n[0] * 2, m[1] + n[1] * 2); way = LineString([(G.x, G.y), (G.x - N[0] * 2, G.y - N[1] * 2), o, m]).buffer(1.5, cap_style=2, join_style=2).intersection(Y).difference(B); free = free.difference(way.buffer(.8))
            if t["k"] == "kinder": stones += [h for h in getattr(way, "geoms", [way]) if h.geom_type == "Polygon"]
        free = free.difference(B.buffer(2.4 if t["k"] == "kinder" else 3)).difference(Point(G.x, G.y).buffer(3))
    def add(kind, r, least, a=0):
        global free
        f = spot(free, r, least)
        if f: items.append([kind, dm(f[0].x), dm(f[0].y), a, dm(f[1])]); free = free.difference(f[0].buffer(f[1] + .8)); return f[0].buffer(f[1])
    if t["k"] == "school":
        g0 = B.minimum_rotated_rectangle.exterior.coords; ba = math.atan2(g0[1][1] - g0[0][1], g0[1][0] - g0[0][0]); x0, y0, x1, y1 = Y.bounds; hit = None; pf = prep(free)
        for w, d in ((13, 7), (10.5, 6), (8, 5)):
            for a in (ba, ba + math.pi / 2):
                for i in range(int((x1 - x0) / 1.5)):
                    for j in range(int((y1 - y0) / 1.5)):
                        b = rotate(box(-w, -d, w, d), a, origin=(0, 0), use_radians=True); b = translate(b, x0 + i * 1.5, y0 + j * 1.5)
                        if pf.contains(b): hit = hit or (x0 + i * 1.5, y0 + j * 1.5, a, w, d, b)
                    if hit: break
                if hit: break
            if hit: break
        if hit: items.append(["court", dm(hit[0]), dm(hit[1]), round(hit[2] * 1000), dm(hit[3]), dm(hit[4])]); free = free.difference(hit[5].buffer(1))
    f = add("flag", 1.2, 1) if t["k"] != "park" else None
    if t["k"] == "park": stones.append(Y.buffer(-3).difference(Y.buffer(-5.2))); free = Y.buffer(-6); stones.append(LineString([(G.x, G.y), (G.x - N[0] * 5, G.y - N[1] * 5)]).buffer(1.2, cap_style=2))
    if t["k"] != "school" or "İLKOKUL" in q["name"]:
        c = add("play", 7.5, 3.6)
        if c: stones.append(c)
    if t["k"] == "kinder":
        c = add("sand", 3.4, 1.9)
        if c: stones.append(c)
        c = add("table", 2.6, 1.6)
    if t["k"] == "park": add("arbor", 2.6, 2.4)
    siteall.append(Y.buffer(.2)); (stones if t["k"] == "school" else lawns).append(Y); sites.append([t["k"], q["name"], gate, ent, [dm(v) for xy in Y.exterior.coords[:-1] for v in xy], items])
    for b in boards:
        if b[3] == q["name"]: b[:3] = gate; b[5:] = [1]
    ex = biggest(Y.buffer(-1.25 if t["k"] != "park" else -1.6)).exterior
    for h in getattr(ex, "geoms", [ex]):
        for i in range(int(h.length / 6.5)):
            p = h.interpolate(i * 6.5 + 2)
            if p.distance(G) < 4 or p.distance(B) < (3.5 if ks else 0) or any(math.dist((p.x, p.y), (o[1] / 10, o[2] / 10)) < o[4] / 10 + 1.5 for o in items if o[0] != "court"): continue
            tree(("small", "orange", "flower")[i % 3] if t["k"] != "park" else ("broad", "small", "plane", "flower")[i % 4], p.x, p.y, 4)
    print(q["name"], t["k"], round(Y.area), "m2", [o[0] for o in items], "entrance" if ent else "-")
sitep = [y.buffer(.2) for y in sitep] + ways; lawnu = unary_union(lawns)
btall = [g for k, g in hood.items() if fl_of(k) > 3 and g.area > 90]; ttree = STRtree(btall); shopb = unary_union([LineString([(q[0] / 10, q[1] / 10), (q[2] / 10, q[3] / 10)]).buffer(7) for q in shops]); psolid = prep(unary_union([solidb.buffer(1.3), *[Polygon(ring(m[1:])).buffer(1.5) for m in medians], *[q.buffer(.3) for q in used], *sitep]))
for q in getattr(block, "geoms", [block]):
    if q.area < 20: continue
    hs = [hood[hk[i]] for i in htree.query(q, "intersects")]; built = sum(h.area for h in hs) / q.area; tall = [btall[i] for i in ttree.query(q, "intersects")]
    pave = unary_union([shopb] + [g.buffer(6.5, join_style=2) for g in tall] + [g.buffer(2.2, join_style=2) for g in hs]).intersection(q).difference(lawnu).simplify(.3) if hs else Polygon()
    kind = 1 if built < .05 else 0
    for g, k in ((q, kind), (pave, 2)):
        for r in getattr(g, "geoms", [g]):
            if r.geom_type == "Polygon" and r.area > 6: ground.append([k, [dm(v) for xy in r.simplify(.2).exterior.coords[:-1] for v in xy]] + [[dm(v) for xy in h.coords[:-1] for v in xy] for h in r.interiors if Polygon(h).area > 8])
    x0, y0, x1, y1 = q.bounds; pq = prep(q.buffer(-.8)); pv = prep(pave.buffer(-.5)) if not pave.is_empty else None
    for _ in range(int(q.area / (420 if kind else 95))):
        x, y = rnd.uniform(x0, x1), rnd.uniform(y0, y1); p = Point(x, y)
        if not pq.contains(p) or psolid.contains(p) or (pv and pv.contains(p) and rnd.random() < .7): continue
        if any(drive[i][3].distance(p) < drive[i][1] / 2 + 4.6 for i in dtree.query(p.buffer(10))): continue
        tree(rnd.choices(("broad", "small", "orange", "cypress", "flower", "plane"), (4, 3, 3, 1, 1, 2) if not kind else (3, 2, 0, 0, 0, 1))[0], x, y, 5.5)
# trees along the pavements of the boulevards and main streets
for r in drive:
    if r[0] not in ("primary", "secondary", "tertiary") or r[3].length < 20: continue
    for sd in (1, -1):
        if r[2] & 1 and sd > 0 and r[0] != "tertiary": continue      # the median side of a one-way carriageway
        t = 6
        while t < r[3].length - 5:
            m = r[3].interpolate(t); e = r[3].interpolate(t + 1); u = (e.x - m.x, e.y - m.y); l = math.hypot(*u) or 1; o = sd * (r[1] / 2 + 1.9); p = Point(m.x - u[1] / l * o, m.y + u[0] / l * o)
            if pn.contains(p) and not psolid.contains(p) and all(drive[i][3].distance(p) > drive[i][1] / 2 + 1.1 for i in dtree.query(p.buffer(9))): tree("small", p.x, p.y, 7)
            t += rnd.uniform(8, 12)

# ---------- street objects at the positions found in the photos ----------
posts = []; keep = cfg["objects"]; okind = list(keep)
for k, x, y in json.loads((R / "map-meters/objects.json").read_text()):
    p = Point(x / 10, y / 10)
    if k not in keep or not pn.contains(p): continue
    rs = sorted((drive[i][3].distance(p) - drive[i][1] / 2, i) for i in dtree.query(p.buffer(25)) if drive[i][0] != "service")
    if not rs: continue
    r = drive[rs[0][1]]; t = r[3].project(p); m = r[3].interpolate(t); e = r[3].interpolate(min(r[3].length, t + 1)); o = r[3].interpolate(max(0, t - 1)); u = (e.x - o.x, e.y - o.y); l = math.hypot(*u) or 1; u = (u[0] / l, u[1] / l); n = (-u[1], u[0]); sd = 1 if n[0] * (p.x - m.x) + n[1] * (p.y - m.y) > 0 else -1
    d = max(p.distance(m), r[1] / 2 + .7); q = Point(m.x + n[0] * sd * d, m.y + n[1] * sd * d)
    if ps.contains(q) or any(math.dist((q.x, q.y), z[:2]) < (18 if z[2] == k else 1.5) for z in posts): continue
    if any(drive[i][3].distance(q) < drive[i][1] / 2 + .35 for i in dtree.query(q.buffer(12))): continue
    fwd = -1 if r[2] & 1 or sd < 0 else 1     # a sign looks at the traffic that comes towards it
    posts.append((q.x, q.y, k, round(math.atan2(u[1] * fwd, u[0] * fwd) * 1000)))

strips = unary_union([Polygon(ring(m[1:])) for m in medians]).buffer(.8); no = []
for k, t in enumerate(load("trees")):
    for j in range(1, len(t), 2):
        p = Point(t[j] / 10, t[j + 1] / 10)
        if strips.contains(p) or any(c.contains(p) for c in cl[1:]) or k == 0 and pn.contains(p) and any(drive[i][3].distance(p) < drive[i][1] / 2 + 3.4 for i in dtree.query(p.buffer(9))): no += [k, (j - 1) // 2]
road = unary_union([r[3].buffer(r[1] / 2 + .2) for r in roads if r[0] not in foot]); bad = []
for t in cfg["things"]:
    w, d = t.get("w", {"cafe": 9, "ceyhan": 5}.get(t["k"], .5)), t.get("d", {"cafe": 5, "ceyhan": .6}.get(t["k"], .5)); b = translate(rotate(box(-w, -d, w, d), t["a"], origin=(0, 0)), t["x"], t["y"])
    if t["k"] != "flag" and b.intersects(road): bad.append((t["k"], t["x"], t["y"], round(b.intersection(road).area, 1)))
    for i in htree.query(b, "intersects"):
        if hk[i][0] == "f" and hk[i][1] not in gone: gone.append(hk[i][1]); bad.append(("house removed", t["k"], round(hood[hk[i]].area)))
# ---------- raised kerbs: the edge of all carriageways together, with rounded street corners ----------
U = unary_union([r[3].buffer(r[1] / 2, quad_segs=5) for r in roads if r[0] not in foot]); C = U.buffer(3.2, quad_segs=4).buffer(-3.2, quad_segs=4).union(U); medp = unary_union([Polygon(ring(m[1:])).buffer(0) for m in medians]); kerbs = []; fillets = []
for g in getattr(C.difference(U).intersection(near), "geoms", []):
    if g.geom_type == "Polygon" and .3 < g.area < 60 and not g.intersects(medp): fillets.append([dm(v) for xy in g.simplify(.08).exterior.coords[:-1] for v in xy])
keep = near.buffer(-1).difference(medp.buffer(2.4)).difference(solidb.buffer(.05))
for g in getattr(C, "geoms", [C]):
    for r in (orient(g).exterior, *orient(g).interiors):
        for l in (lambda q: getattr(q, "geoms", [q]))(r.simplify(.06).intersection(keep)):
            if l.geom_type == "LineString" and l.length > 1.5: kerbs.append([dm(v) for xy in l.coords for v in xy])
print("kerbs", len(kerbs), round(sum(LineString(ring(k)).length for k in kerbs)), "m, corners", len(fillets), sum(len(k) // 2 for k in kerbs), "points")
for k, l in ((0, lawns), (2, stones)):
    for g in l:
        for r in getattr(g, "geoms", [g]):
            if r.geom_type == "Polygon" and r.area > 3: ground.append([k, [dm(v) for xy in r.exterior.coords[:-1] for v in xy]] + [[dm(v) for xy in h.coords[:-1] for v in xy] for h in r.interiors])
out = dict(sites=sites, siteOf={k[0] + str(k[1]): next(i for i, z in enumerate(sites) if z[1] == n) for k, n in siteb.items() if any(z[1] == n for z in sites)}, kerbs=kerbs, fillets=fillets, widths=widths, names=nms, medians=medians, lights=lights, plants=plants, gone=sorted(gone), look=look, realLook=rlook, colors=cols, shopKinds=KINDS, shops=shops, boards=boards, yards=yards, ground=ground, trees=treesx, postKinds=okind, posts=[[okind.index(z[2]), dm(z[0]), dm(z[1]), z[3]] for z in posts], noTrees=no, things=[[t["k"], dm(t["x"]), dm(t["y"]), round(math.radians(t["a"]) * 1000), dm(t.get("w", 0)), dm(t.get("d", 0))] for t in cfg["things"]])
(R / "data/details.json").write_text(json.dumps([out], ensure_ascii=False, separators=(",", ":")))
print("walls", len(walls), "shop strips", len(shops), "yards", len(yards), "ground", len(ground), {k: len(v) for k, v in treesx.items()}, "posts", {k: sum(z[2] == k for z in posts) for k in okind}, "known shops", stats, "\nunknown", unknown)
print("medians", len(medians), {k: len(v) for k, v in plants.items()}, "lights", [len(l[4]) for l in lights], "gone", len(gone), "look", len(look), "noTrees", len(no) // 2, "ON ROAD", bad)
if "-v" in __import__("sys").argv:
    for m in medians: p = Polygon(ring(m[1:])); print(m[0], round(p.area), [round(v) for v in p.bounds])
