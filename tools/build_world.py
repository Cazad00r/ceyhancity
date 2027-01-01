"""Turn ceyhan_meters.json into the compact files that the game loads.

Usage: python3 tools/build_world.py <ceyhan_meters.json> data
Needs: pip install shapely

All lengths in the output are whole decimeters, x = east, y = north.
Streets, real buildings, water, green areas and named places come from OpenStreetMap.
"fills" (data/fills.json) are the real building footprints of map-meters/footprints.json (Microsoft ML Buildings),
turned towards their street: [x, y, width, depth, angle, floors, style, outline if not a plain rectangle].
Floors are a guess from the size. Without that file, houses are invented along the streets. Same seed, same city.
"""
import heapq, json, math, pathlib, random, sys
from collections import defaultdict
from shapely.geometry import LineString, Point, Polygon, MultiPolygon, box
from shapely.geometry.polygon import orient
from shapely.ops import polygonize, unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

src, out = sys.argv[1:3]
rnd = random.Random(1909)
d = json.load(open(src, encoding="utf-8"))
N, W, R = d["nodes"], d["ways"], d["relations"]
b = d["meta"]["export_bounds"]
B = (b["min_x"], b["min_y"], b["max_x"], b["max_y"])
AREA = box(*B)
CENTER = (-415, 699)  # OSM "Ceyhan" city node

def pts(w): return [(N[i]["x"], N[i]["y"]) for i in w["nodes"] if i in N]
def closed(w): return len(w["nodes"]) > 3 and w["nodes"][0] == w["nodes"][-1]
def dm(v): return round(v * 10)
def flat(ps): return [dm(c) for p in ps for c in p]
def polys(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    return [p for p in getattr(g, "geoms", []) if isinstance(p, Polygon)]
def wpoly(w):
    g = Polygon(pts(w))
    return g if g.is_valid else g.buffer(0)

names, name_ix = [], {}
def nm(s):
    if not s: return -1
    if s not in name_ix: name_ix[s] = len(names); names.append(s)
    return name_ix[s]

# ---------- streets ----------
WIDTH = dict(motorway=11.5, trunk=9.5, primary=10, secondary=9, tertiary=8, motorway_link=6.5, trunk_link=6.5,
             primary_link=6.5, secondary_link=7, tertiary_link=6, residential=6.4, living_street=5.6, unclassified=6,
             road=5.5, service=4.4, track=3.4, pedestrian=5, footway=2, path=1.8, steps=2.2)
CLS = {k: i for i, k in enumerate(WIDTH)}
FOOT = {"pedestrian", "footway", "path", "steps"}
MAIN = {"trunk", "primary", "secondary", "tertiary"}

def inside(i): n = N[i]; return B[0] <= n["x"] <= B[2] and B[1] <= n["y"] <= B[3]
def runs(ids):
    """Split a way at the map edge, keeping only the part inside."""
    cur = []
    for i in ids:
        if i in N and inside(i): cur.append(i)
        else:
            if len(cur) > 1: yield cur
            cur = []
    if len(cur) > 1: yield cur

lines = []   # [kind, tags, node ids]
for wid, w in W.items():
    t = w["tags"]
    hw, rw = t.get("highway"), t.get("railway")
    if hw in WIDTH and not (t.get("area") == "yes"):
        for r in runs(w["nodes"]): lines.append(["road", t, r])
    elif rw in ("rail", "construction"):
        for r in runs(w["nodes"]): lines.append(["rail", t, r])

xy = {i: (n["x"], n["y"]) for i, n in N.items()}
def geom(l): return LineString([xy[i] for i in l[2]])

# ---------- bridge heights ----------
geos = [geom(l) for l in lines]
tree = STRtree(geos)
fixed, pinned = {}, {}
for k, l in enumerate(lines):
    t = l[1]
    if not t.get("bridge"): continue
    g, mine, over = geos[k], set(l[2]), False
    for j in tree.query(g):
        o = lines[j]
        if j == k or o[1].get("bridge") or o[1].get("highway") in FOOT or o[0] == "rail" and l[0] == "rail": continue
        if mine & set(o[2]): continue
        if g.crosses(geos[j]):
            over = True
            for a, c in zip(o[2], o[2][1:]):
                if LineString([xy[a], xy[c]]).distance(g) < 4: pinned[a] = pinned[c] = 0
    big = "Viyad" in t.get("name", "")
    h = 6.6 if over or big else 2.2 if g.length > 60 and l[0] == "road" else 0
    l.append(h)
    if h:
        for i in l[2]: fixed[i] = max(h, fixed.get(i, 0))

# cut long pieces near ramps so slopes are smooth
new_id = 0
def densify(ids, step):
    global new_id
    o = [ids[0]]
    for a, c in zip(ids, ids[1:]):
        (x0, y0), (x1, y1) = xy[a], xy[c]
        n = max(1, math.ceil(math.hypot(x1 - x0, y1 - y0) / step))
        for q in range(1, n):
            new_id += 1; i = f"n{new_id}"; xy[i] = (x0 + (x1 - x0) * q / n, y0 + (y1 - y0) * q / n); o.append(i)
        o.append(c)
    return o
hot = [xy[i] for i in fixed]
hot_tree = STRtree([Point(p) for p in hot])
for l in lines:
    if l[0] == "road" and len(hot_tree.query(geom(l).buffer(110))): l[2] = densify(l[2], 10)

def spread(start, slope, sign):
    adj = defaultdict(list)
    for l in lines:
        if l[0] != "road": continue
        for a, c in zip(l[2], l[2][1:]):
            L = math.dist(xy[a], xy[c]); adj[a].append((c, L)); adj[c].append((a, L))
    best = dict(start); q = [(-v * sign, i) for i, v in start.items()]; heapq.heapify(q)
    while q:
        v, i = heapq.heappop(q); v = -v * sign
        if best.get(i) != v: continue
        for c, L in adj[i]:
            nv = v - sign * slope * L
            if sign > 0 and nv > max(0, best.get(c, 0)) or sign < 0 and nv < best.get(c, 7): best[c] = nv; heapq.heappush(q, (-nv * sign, c))
    return best
up = spread(fixed, .065, 1)
low = spread({i: 0 for i in pinned if i not in fixed}, .3, -1)
H = {i: (fixed[i] if i in fixed else min(v, low.get(i, 99))) for i, v in up.items()}
H = {i: v for i, v in H.items() if v > .05}

idx, nodes, nodeh = {}, [], []
def nid(i):
    if i not in idx:
        idx[i] = len(idx); nodes.extend(dm(c) for c in xy[i])
        if i in H: nodeh.extend((idx[i], dm(H[i])))
    return idx[i]
roads, rails = [], []
for l in lines:
    t = l[1]; ids = l[2]
    if l[0] == "rail":
        rails.append([0 if t["railway"] == "rail" else 1, flat(xy[i] for i in ids)]); continue
    hw = t["highway"]; ow = t.get("oneway")
    one = ow in ("yes", "1", "true") or t.get("junction") == "roundabout" or hw.startswith("motorway")
    if ow == "-1": ids = ids[::-1]; one = True
    w = WIDTH[hw]
    if hw in ("trunk", "primary", "secondary") and not one: w += 1.5
    roads.append([CLS[hw], dm(w), nm(t.get("name")), (1 if one else 0) | (2 if t.get("bridge") else 0) | (4 if t.get("junction") == "roundabout" else 0), [nid(i) for i in ids]])

# ---------- areas ----------
def area_kind(t):
    lu, na, le, am = t.get("landuse"), t.get("natural"), t.get("leisure"), t.get("amenity")
    if na == "water": return "water"
    if le == "swimming_pool": return "pool"
    if le in ("pitch", "stadium"): return "pitch"
    if le in ("park", "garden", "playground", "common"): return "park"
    if lu in ("grass", "village_green") or na == "grassland": return "grass"
    if lu == "forest" or na == "wood": return "forest"
    if na in ("scrub", "heath", "wetland"): return "scrub"
    if lu == "orchard": return "orchard"
    if lu in ("farmland", "farmyard"): return "farm"
    if lu == "cemetery": return "cemetery"
    if lu in ("industrial", "commercial", "retail", "construction"): return "industry"
    if lu == "quarry": return "quarry"
    if am in ("school", "hospital", "bus_station") or le in ("schoolyard", "sports_centre"): return "yard"
    if am in ("parking", "fuel") or t.get("place") == "square": return "paved"
    if lu == "residential": return "city"
by = defaultdict(list)
for w in W.values():
    k = area_kind(w["tags"])
    if k and closed(w) and "building" not in w["tags"]: by[k].extend(polys(wpoly(w).intersection(AREA)))
for r in R.values():
    k = area_kind(r["tags"])
    if r["tags"].get("type") != "multipolygon" or not k: continue
    rings = {"outer": [], "inner": []}
    for m in r["members"]:
        if m["ref"] in W: rings[m["role"] or "outer"].append(LineString(pts(W[m["ref"]])))
    o = unary_union(list(polygonize(unary_union(rings["outer"]))))
    if rings["inner"]: o = o.difference(unary_union(list(polygonize(unary_union(rings["inner"])))))
    by[k].extend(polys(o.intersection(AREA)))
ORDER = ["city", "farm", "orchard", "scrub", "forest", "industry", "quarry", "yard", "grass", "park", "cemetery", "paved", "pitch", "water", "pool"]
areas = []
for k in ORDER:
    for p in by[k]:
        p = p.simplify(.3)
        for q in polys(p): areas.append([ORDER.index(k), flat(q.exterior.coords[:-1]), *[flat(i.coords[:-1]) for i in q.interiors]])
STREAM = dict(canal=9, stream=5, drain=3, ditch=2.6)
streams = []
for w in W.values():
    k = STREAM.get(w["tags"].get("waterway"))
    if k and w["tags"].get("tunnel") is None:
        for r in runs(w["nodes"]): streams.append([dm(k), flat(xy[i] for i in r)])

# ---------- real buildings ----------
KINDS = ["house", "apartments", "mosque", "school", "industrial", "commercial", "roof", "greenhouse", "hospital", "station"]
KMAP = dict(yes="house", train_station="station", farm="house", sports_hall="industrial", guardhouse="house")
HEIGHT = dict(apartments=24, mosque=9, school=12, industrial=8, commercial=9, roof=5, greenhouse=4, hospital=18, station=9)
buildings, solid = [], []
for w in W.values():
    t = w["tags"]; v = t.get("building")
    if not v or v in ("no", "razed") or not closed(w): continue
    p = wpoly(w)
    if p.is_empty or not isinstance(p, Polygon) or not AREA.contains(p.centroid): continue
    k = KMAP.get(v, v); k = "roof" if "Gişe" in t.get("name", "") else k; k = k if k in KINDS else "house"
    lv = t.get("building:levels")
    near = math.dist(p.centroid.coords[0], CENTER) < 2500
    if k == "house" and 180 < p.area < 1200 and near: k = "apartments"
    h = float(lv) * 3.1 + 1 if lv and lv.isdigit() else HEIGHT.get(k) or 3.4 * (1 + (p.area > 90) + (near and p.area > 120))
    if k == "apartments" and not lv: h = 3.1 * rnd.randint(5, 9) + 1
    p = p.simplify(.15); ring = list(Polygon(p.exterior).normalize().exterior.coords)[:-1][::-1]  # counter-clockwise
    buildings.append([KINDS.index(k), dm(h), nm(t.get("name")), flat(ring)]); solid.append(p)

walls = []
drive = unary_union([LineString([(nodes[2 * i] / 10, nodes[2 * i + 1] / 10) for i in r[4]]).buffer(r[1] / 20 + 1.5) for r in roads if list(WIDTH)[r[0]] not in FOOT])
for w in W.values():
    k = w["tags"].get("barrier")
    if k in ("wall", "fence", "city_wall", "hedge"):
        for r in runs(w["nodes"]):   # OSM draws some walls across streets; leave a gap there
            g = LineString([xy[i] for i in r]).difference(drive)
            for q in getattr(g, "geoms", [g]):
                if q.length > 1: walls.append([["wall", "fence", "city_wall", "hedge"].index(k), flat(q.coords)])

# ---------- invented houses along real streets ----------
city = unary_union(by["city"])
rl = [(r, LineString([(nodes[2 * i] / 10, nodes[2 * i + 1] / 10) for i in r[4]])) for r in roads]
cls_name = list(WIDTH)
village = []
for n in N.values():
    if n.get("tags", {}).get("place") == "village":
        c = Point(n["x"], n["y"]); near = [g for r, g in rl if cls_name[r[0]] in ("residential", "living_street", "unclassified", "tertiary") and g.distance(c) < 450]
        if near: village.append(unary_union(near).intersection(c.buffer(600)).buffer(30))
urban = unary_union([city, *village]).buffer(0)
blocked = []
for k in ("water", "farm", "orchard", "forest", "yard", "grass", "park", "cemetery", "paved", "pitch", "quarry", "industry", "scrub"): blocked += [p for p in by[k]]
blocked += [g.buffer(r[1] / 20 + 1.6, cap_style=2, quad_segs=2) for r, g in rl]
railgeo = [LineString([(a / 10, c / 10) for a, c in zip(r[1][::2], r[1][1::2])]).buffer(13) for r in rails]
blocked += railgeo + [LineString([(a / 10, c / 10) for a, c in zip(s[1][::2], s[1][1::2])]).buffer(s[0] / 20 + 2) for s in streams]
blocked += [p.buffer(2.5) for p in solid]
btree = STRtree(blocked); pu = prep(urban); pcity = prep(city)
cell, grid = 30, defaultdict(list)
def free(p):
    for j in btree.query(p):
        if blocked[j].intersects(p): return False
    x0, y0, x1, y1 = p.bounds
    for gx in range(int(x0 // cell), int(x1 // cell) + 1):
        for gy in range(int(y0 // cell), int(y1 // cell) + 1):
            for q in grid[gx, gy]:
                if q.intersects(p): return False
    return True
def rect(cx, cy, w, dd, a):
    c, s = math.cos(a), math.sin(a)
    return Polygon([(cx + c * u - s * v, cy + s * u + c * v) for u, v in ((-w/2, -dd/2), (w/2, -dd/2), (w/2, dd/2), (-w/2, dd/2))])
fills = []
def place(x, y, w, dd, a, floors, style):
    p = rect(x, y, w, dd, a)
    if not pu.contains(p) or not free(p.buffer(.6, join_style=2)): return False
    x0, y0, x1, y1 = p.bounds
    for gx in range(int(x0 // cell), int(x1 // cell) + 1):
        for gy in range(int(y0 // cell), int(y1 // cell) + 1): grid[gx, gy].append(p)
    fills.append([dm(x), dm(y), dm(w), dm(dd), round(a * 1000), floors, style]); return True
# The real footprints (tools/footprints.py) are used when they are there; houses are only invented without them.
real = pathlib.Path(src).parent / "footprints.json"
if real.exists():
    drv = [(r, g.buffer(r[1] / 20 + (.7 if cls_name[r[0]] not in ("service", "track") else .1), cap_style=2)) for r, g in rl if cls_name[r[0]] not in FOOT]
    hit = [q[1] for q in drv] + [p.buffer(.5) for p in solid] + by["water"] + [LineString([(a / 10, c / 10) for a, c in zip(r[1][::2], r[1][1::2])]).buffer(3.2) for r in rails]
    ht = STRtree(hit); line = [(r, g) for r, g in rl if cls_name[r[0]] not in FOOT and cls_name[r[0]] not in ("service", "track")]; lt = STRtree([g for _, g in line]); drop = 0
    industry = prep(unary_union(by["industry"])) if by["industry"] else None
    def pieces(g):       # the satellite data joins houses that touch: cut long rows into single buildings
        m = list(g.minimum_rotated_rectangle.exterior.coords); e0, e1 = math.dist(m[0], m[1]), math.dist(m[1], m[2])
        if e0 < e1: m = m[1:4] + [m[1]]; e0, e1 = e1, e0
        n = round(e0 / 21) if e0 > 31 and e1 < 30 and g.area > 260 else 1
        if n < 2: return [g]
        u = ((m[1][0] - m[0][0]) / e0, (m[1][1] - m[0][1]) / e0); v = ((m[2][0] - m[1][0]), (m[2][1] - m[1][1])); cut = []
        for k in range(n):
            s, t = e0 * k / n, e0 * (k + 1) / n; q = [(m[0][0] + u[0] * d, m[0][1] + u[1] * d) for d in (s, t)]
            c = g.intersection(Polygon([q[0], q[1], (q[1][0] + v[0], q[1][1] + v[1]), (q[0][0] + v[0], q[0][1] + v[1])]))
            cut += [x for x in polys(c) if x.area > 30]
        return cut
    for f in json.loads(real.read_text()):
        g = Polygon([(f[i] / 10, f[i + 1] / 10) for i in range(0, len(f), 2)]).buffer(0); full = g.area
        for k in ht.query(g, "intersects"): g = g.difference(hit[k])
        g = max(getattr(g, "geoms", [g]), key=lambda q: q.area) if not g.is_empty else g
        if g.is_empty or g.area < 14 or g.area < full * .45: drop += 1; continue
        g = g.simplify(.4); c = g.centroid
        if not (B[0] < c.x < B[2] and B[1] < c.y < B[3]): continue
        ind = industry and industry.contains(c); town = math.dist((c.x, c.y), CENTER) < 4200; row_h = rnd.random()
        for g in (pieces(g) if town and not ind else [g]):
            c = g.centroid; mr = g.minimum_rotated_rectangle; m = list(mr.exterior.coords); e0, e1 = math.dist(m[0], m[1]), math.dist(m[1], m[2])
            if min(e0, e1) < 2.6: drop += 1; continue
            # the front (+v side) looks at the nearest street
            near = lt.nearest(c); rr, rg = line[near]; q = rg.interpolate(rg.project(c)); a = math.atan2(m[1][1] - m[0][1], m[1][0] - m[0][0]); w, dd = e0, e1
            best = max(range(4), key=lambda k: math.cos(a + k * math.pi / 2 + math.pi / 2 - math.atan2(q.y - c.y, q.x - c.x))); a += best * math.pi / 2
            if best % 2: w, dd = dd, w
            a = math.atan2(math.sin(a), math.cos(a)); o = mr.centroid; A = g.area; lo, hi = sorted((w, dd)); h = rnd.random()
            if A < 32 or lo < 4: fl = 1
            elif ind: fl = 2
            elif A < 95: fl = 1 + (h < .25 and town)
            elif A < 170: fl = 1 + (h < .75) + (h < .25 and town)
            elif not town: fl = 1 + (h < .4)
            elif full > 420 and lo < 22 and A > 200: fl = 5 + int(row_h * 2.99) - (h < .2)     # apartment rows keep one height
            elif lo > 26: fl = 2 + int(h * 2)                                     # big halls, markets, schools
            else: fl = 3 + int(h * 3)
            style = 2 if (ind and A > 60) or (not town and A > 260) or lo > 32 else 0
            row = [dm(o.x), dm(o.y), dm(w), dm(dd), round(a * 1000), int(fl), style]
            if g.area < mr.area * .86 or any(hit[k].intersection(mr).area > .05 for k in ht.query(mr, "intersects")): row.append(flat(list(orient(g).exterior.coords)[:-1]))
            fills.append(row)
    # tall buildings the satellite data misses, measured from street photos: [x, y, width, depth, degrees, floors, colours]
    for x, y, w, dd, deg, fl, _ in json.loads((real.parent / "added.json").read_text()):
        p = Point(x, y); rg = line[lt.nearest(p)][1]; q = rg.interpolate(rg.project(p)); a = math.radians(deg)
        best = max(range(4), key=lambda k: math.cos(a + k * math.pi / 2 + math.pi / 2 - math.atan2(q.y - y, q.x - x))); a += best * math.pi / 2
        if best % 2: w, dd = dd, w
        fills.append([dm(x), dm(y), dm(w), dm(dd), round(math.atan2(math.sin(a), math.cos(a)) * 1000), fl, 0])
    print("real footprints", len(fills), "left out", drop)
else:
    order = sorted(rl, key=lambda q: q[0][0])
    for r, g in order:
        c = cls_name[r[0]]
        if c not in ("trunk", "primary", "secondary", "tertiary", "residential", "living_street", "unclassified", "road"): continue
        if not pu.intersects(g): continue
        L = g.length
        for side in (1, -1):
            s = rnd.uniform(2, 7)
            while s < L - 3:
                p = g.interpolate(s); far = math.dist((p.x, p.y), CENTER); town = pcity.contains(p) and far < 4200
                main = c in MAIN
                w = rnd.uniform(13, 21) if main and town else rnd.uniform(9.5, 15) if town else rnd.uniform(9, 13)
                q = g.interpolate(min(L, s + w)); a = math.atan2(q.y - p.y, q.x - p.x); m = g.interpolate(min(L, s + w / 2))
                core = max(0, 1 - far / 3000)
                if town: fl = 1 + int(rnd.random() * 2.2 + core * rnd.uniform(1, 4) + (rnd.uniform(1, 3) if main else 0))
                else: fl = rnd.choice((1, 1, 2, 2))
                ok = False
                for dd in (rnd.uniform(10, 15), 8):
                    off = r[1] / 20 + 3 + dd / 2 + (0 if main else rnd.choice((0, 0, 1.5)))
                    x, y = m.x - math.sin(a) * off * side, m.y + math.cos(a) * off * side
                    if place(x, y, w - 1.2, dd, a if side < 0 else a + math.pi, fl, (1 if main and town and fl > 1 or core > .72 and rnd.random() < .4 else 0)): ok = True; break
                s += w + (rnd.choice((.2, .2, 2, 5)) if town else rnd.uniform(4, 14)) if ok else 4
    # sheds in industrial areas
    blocked2 = [p for p in by["industry"]]
    skip = [q for q in by["industry"]]
    btree = STRtree([q for q in blocked if not any(q is s for s in skip)]); blocked = [q for q in blocked if not any(q is s for s in skip)]
    pu = prep(unary_union(blocked2).buffer(-2))
    for p in blocked2:
        x0, y0, x1, y1 = p.bounds
        mr = list(p.minimum_rotated_rectangle.exterior.coords); a = math.atan2(mr[1][1] - mr[0][1], mr[1][0] - mr[0][0])
        for _ in range(min(260, int(p.area / 260))):
            place(rnd.uniform(x0, x1), rnd.uniform(y0, y1), rnd.uniform(14, 30), rnd.uniform(11, 18), a, 2, 2)

# ---------- trees and lamps ----------
# 0 broadleaf, 1 palm, 2 orange, 3 pine, 4 cypress, 5 street lamp, 6 poplar
hard = [g.buffer(r[1] / 20 + .5) for r, g in rl] + solid + railgeo
hard += [rect(f[0] / 10, f[1] / 10, f[2] / 10 + 1, f[3] / 10 + 1, f[4] / 1000) for f in fills] + by["water"]
htree = STRtree(hard); trees = []; tgrid = set()
def tree_at(k, x, y, gap=3):
    if not (B[0] < x < B[2] and B[1] < y < B[3]): return
    key = (int(x // gap), int(y // gap), gap)
    if key in tgrid: return
    p = Point(x, y)
    for j in htree.query(p):
        if hard[j].contains(p): return
    tgrid.add(key); trees.append([k, dm(x), dm(y)])
def scatter(ps, kinds, per, cap):
    for p in ps:
        n = int(min(cap, p.area / per)); x0, y0, x1, y1 = p.bounds; pp = prep(p); tries = 0
        while n > 0 and tries < 9000:
            tries += 1; x, y = rnd.uniform(x0, x1), rnd.uniform(y0, y1)
            if pp.contains(Point(x, y)): tree_at(rnd.choice(kinds), x, y); n -= 1
for r, g in rl:
    c = cls_name[r[0]]
    if c in ("trunk", "primary", "secondary", "tertiary") and not r[3] & 2:
        s, k = 8, 0
        while s < g.length:
            p, q = g.interpolate(s), g.interpolate(min(g.length, s + 1)); a = math.atan2(q.y - p.y, q.x - p.x); k += 1
            if pcity.contains(p):
                for side in (1, -1):
                    o = (r[1] / 20 + 1.3) * side; kind = (1 if c != "tertiary" else 0) if k % 2 else (5 if side > 0 else -1)
                    if kind >= 0: tree_at(kind, p.x - math.sin(a) * o, p.y + math.cos(a) * o, 4)
            s += 14
scatter(by["park"], (0, 0, 1, 3), 130, 260); scatter(by["grass"], (0, 0, 1), 220, 60)
scatter(by["cemetery"], (4, 4, 3), 110, 500); scatter(by["forest"], (3, 3, 0), 150, 420)
scatter(by["yard"], (0, 3), 420, 30); scatter(by["scrub"], (0,), 900, 120); scatter(polys(city), (0, 0, 2), 620, 2600)
scatter([v for g in village for v in polys(g)], (0, 2, 6), 700, 120)
for p in by["orchard"]:
    step = 8 if p.area < 60000 else 11
    x0, y0, x1, y1 = p.bounds; pp = prep(p.buffer(-3)); x = x0
    while x < x1:
        y = y0
        while y < y1:
            if pp.contains(Point(x, y)): tree_at(2, x, y, 4)
            y += step
        x += step
for p in by["water"]:
    if p.area > 60000:
        e = p.buffer(9).exterior; s = 0
        while s < e.length:
            q = e.interpolate(s); tree_at(rnd.choice((6, 6, 0)), q.x + rnd.uniform(-4, 4), q.y + rnd.uniform(-4, 4)); s += rnd.uniform(12, 45)

# ---------- power lines, places ----------
towers, wires = [], []
for w in W.values():
    k = w["tags"].get("power")
    if k in ("line", "minor_line"):
        for r in runs(w["nodes"]): wires.append([0 if k == "line" else 1, flat(xy[i] for i in r)])
pois, hoods = [], []
def poi_kind(t): return t.get("amenity") or t.get("shop") or t.get("tourism") or t.get("leisure") or t.get("railway") or t.get("building") or ""
SKIP = {"level_crossing", "fuel_line", ""}
def add(t, x, y):
    k = poi_kind(t)
    if t.get("name") and k and B[0] < x < B[2] and B[1] < y < B[3] and "boundary" not in t and "highway" not in t and "power" not in t and k not in ("rail", "construction"):
        pois.append([t["name"], k, dm(x), dm(y)])
for n in N.values():
    t = n.get("tags", {})
    if t.get("place") in ("suburb", "village") and B[0] < n["x"] < B[2] and B[1] < n["y"] < B[3]: hoods.append([t["name"], dm(n["x"]), dm(n["y"])])
    elif "place" not in t: add(t, n["x"], n["y"])
for w in W.values():
    if len(w["nodes"]) > 2 and w["tags"].get("name"): c = LineString(pts(w)).envelope.centroid; add(w["tags"], c.x, c.y)

# hills: top from OSM peaks; the radius stops short of the nearest through road, river or railway
through = [g for r, g in rl if cls_name[r[0]] not in ("service", "track", "path", "footway", "steps")] + railgeo + [p for p in by["water"] if p.area > 20000]
hills = []
for x, y, h, rmax in ((-6535.98, -461.63, 130, 560), (6671.54, 921.47, 190, 760), (-7735, -2425, 48, 260)):
    rr = min(rmax, min(g.distance(Point(x, y)) for g in through) - 14)
    if rr > 150: hills.append([dm(x), dm(y), dm(h), dm(rr)])

# villages get the same built-up ground as the city; drawn first, everything else goes over it
areas[:0] = [[0, flat(q.exterior.coords[:-1])] for p in village for q in polys(p.buffer(10).simplify(2))]

def dump(name, rows):
    with open(f"{out}/{name}.json", "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n")
for k, v in dict(roads=roads, areas=areas, buildings=buildings, fills=fills, streams=streams, rails=rails, walls=walls, wires=wires, places=pois, hoods=hoods).items(): dump(k, v)
dump("nodes", [nodes[i:i + 60] for i in range(0, len(nodes), 60)])
dump("trees", [[k] + [c for t in trees if t[0] == k for c in t[1:]][:] for k in range(7)])
dump("meta", [{"origin": d["meta"]["origin"], "bounds": [dm(c) for c in B], "attribution": d["meta"]["attribution"], "classes": cls_name,
               "areas": ORDER, "kinds": KINDS, "names": names, "heights": nodeh, "hills": hills}])
print(dict(roads=len(roads), nodes=len(nodes) // 2, raised=len(nodeh) // 2, real=len(buildings), fills=len(fills), trees=len(trees), places=len(pois), hills=hills))
