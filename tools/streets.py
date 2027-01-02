# The ground plan of the open neighbourhoods, made once and for all from the street lines: run after tidy.py.  python3 tools/streets.py
# Writes data/details.json["street"]: asphalt, pavement, medians, kerbs and road paint that fit each other. Running it twice changes nothing. Needs shapely.
# tools/details.json["drives"]: {"area": [[x, y], ...]} asphalt across the pavement, as at a petrol station
#   road    pieces of the carriageways [big street?, ring, holes...] in cm, cut into squares; walk the same for the pavement
#   medians [red and white?, paved?, ring] in dm; kerbs, drops (lowered kerb) lines in cm
#   paint   [x0, y0, x1, y1, width] in cm, yield [x, y, angle], arrow [x, y, angle, kind 0 ahead, 1 ahead and right, 2 ahead and left]
import json, math
from shapely.geometry import Point, Polygon, LineString, MultiPoint, box
from shapely.ops import unary_union, linemerge, substring
from shapely.strtree import STRtree
from shapely.geometry.polygon import orient
load = lambda f: json.load(open(f"data/{f}.json")); D = load("details"); d = D[0]; meta = load("meta")[0]; RD = load("roads")
nd = [v for l in load("nodes") for v in l]; P = lambda i: (nd[2 * i] / 10, nd[2 * i + 1] / 10); ring = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
near = Polygon(ring(load("zones")[0]["near"])); H = meta["heights"]; high = {H[i]: H[i + 1] / 10 for i in range(0, len(H), 2)}; hills = [[v / 10 for v in h] for h in meta["hills"]]
# Two bridges over the canal and a street beside the station were lifted six metres by build_world.py, only because a farm track and a footbridge meet them. They lie on the ground.
link = {}
for r in RD:
    if meta["classes"][r[0]] in ("footway", "path", "steps", "pedestrian"): continue
    for a, b in zip(r[4], r[4][1:]): link.setdefault(a, set()).add(b); link.setdefault(b, set()).add(a)
todo = [n for n in high if n in link and near.buffer(60).contains(Point(P(n)))]; flat = set()
while todo:
    n = todo.pop()
    if n in flat: continue
    flat.add(n); todo += [m for m in link[n] if m in high and m not in flat]
if flat:
    high = {n: h for n, h in high.items() if n not in flat}; M0 = load("meta"); M0[0]["heights"] = [v for i in range(0, len(H), 2) if H[i] not in flat for v in (H[i], H[i + 1])]; json.dump(M0, open("data/meta.json", "w"), ensure_ascii=False, separators=(",", ":")); print("laid on the ground:", len(flat))
up = lambda n: high.get(n, 0) > .05 or any(math.dist(P(n), h[:2]) < h[3] * .97 for h in hills)
geoms = lambda g: [q for q in getattr(g, "geoms", [g]) if not q.is_empty]; polys = lambda g: [q for q in geoms(g) if q.geom_type == "Polygon"]
NO = {"footway", "path", "steps", "pedestrian", "track"}; BIG = ("motorway", "trunk", "primary", "secondary", "tertiary"); rank = lambda c: 3 if c.startswith(("primary", "trunk", "motorway")) else 2 if c.startswith(("secondary", "tertiary")) else 1 if c != "service" else 0
R = []; nb = {}
for i, r in enumerate(RD):
    c = meta["classes"][r[0]]
    if c in NO or len(r[4]) < 2: continue
    L = LineString([P(n) for n in r[4]])
    if not L.intersects(near.buffer(30)): continue
    w = (d["widths"].get(str(i)) or r[1]) / 10; R.append(dict(c=c, w=w, one=r[3] & 1, bridge=r[3] & 2, round=r[3] & 4, n=r[4], k=rank(c), id=i))
    for a, b in zip(r[4], r[4][1:]): nb.setdefault(a, []).append((b, len(R) - 1)); nb.setdefault(b, []).append((a, len(R) - 1))
# ---------- carriageways ----------
big = []; small = []; lifted = []
for r in R:
    run = []
    def end():
        if len(run) > 1: (big if r["k"] > 1 else small).append(LineString([P(n) for n in run]).buffer(r["w"] / 2, quad_segs=6))
    for a, b in zip(r["n"], r["n"][1:]):
        if up(a) or up(b): end(); run = []; lifted.append(LineString([P(a), P(b)]).buffer(r["w"] / 2 + .5)); continue
        if not run: run = [a]
        run.append(b)
    end()
# a change of width is spread over some metres
for n, l in nb.items():
    if len(l) != 2 or up(n): continue
    (a, i), (b, j) = l; u, v = R[i], R[j]
    if u["w"] == v["w"]: continue
    if u["w"] > v["w"]: a, b, u, v = b, a, v, u
    q = LineString([P(n), P(a)]); s = min(q.length, (v["w"] - u["w"]) * 6); big.append if v["k"] > 1 else 0
    (big if u["k"] > 1 else small).append(unary_union([Point(P(n)).buffer(v["w"] / 2), q.interpolate(s).buffer(u["w"] / 2)]).convex_hull)
close = lambda g, r: g.buffer(r, quad_segs=6).buffer(-r, quad_segs=6)
houses = []
for b in load("buildings"): houses.append(Polygon(ring(b[3])).buffer(0))
gone = set(d["gone"])
for i, f in enumerate(load("fills")):
    if i in gone: continue
    if len(f) > 7 and f[7]: houses.append(Polygon(ring(f[7])).buffer(0)); continue
    w, h, a = f[2] / 20, f[3] / 20, f[4] / 1000; c, s = math.cos(a), math.sin(a); houses.append(Polygon([(f[0] / 10 + c * u - s * v, f[1] / 10 + s * u + c * v) for u, v in ((-w, -h), (w, -h), (w, h), (-w, h))]))
houses = unary_union([h.buffer(.25, join_style=2) for h in houses if h.intersects(near)])
UB = unary_union(big); U = unary_union([UB, *small]); UP = unary_union(lifted)
holes = lambda g: [Polygon(h) for q in polys(g) for h in q.interiors]; rings = unary_union([LineString([P(n) for n in r["n"]]).buffer(r["w"] / 2 + 1) for r in R if r["round"]])
strips = [h for h in holes(U) if near.contains(h.representative_point()) and (h.buffer(-5.5).is_empty or h.area < 900 and h.exterior.intersection(rings).length > .6 * h.length)]; real = unary_union([h.buffer(.01) for h in holes(U) if h.area > 14])
A = unary_union([U, close(U, 3.4).difference(houses)]); wide = close(UB, 7).difference(real); A = unary_union([A, wide.difference(houses)])      # large streets get wide corners
# ---------- medians and islands: what is enclosed by asphalt and narrow ----------
old = [(m[0], Polygon(ring(m[1:])).buffer(0)) for m in d["medians"]]; om = STRtree([q for _, q in old]); med = []; isl = []; fill = []
gap = unary_union([q.buffer(.35) for _, q in old] + [h.buffer(.02) for h in strips]).difference(U.buffer(.02)).intersection(near)
for g in polys(gap.buffer(.8).buffer(-.8).difference(U.buffer(.02)).buffer(-.3).buffer(.3)):
    if g.intersects(houses) or g.intersects(UP): 
        g = biggest = max(polys(g.difference(houses.buffer(2.4)).difference(UP)), key=lambda q: q.area, default=None)
        if not g: continue
    w = 2 * g.area / g.length
    if g.area < 7 or w < .55: fill.append(g.buffer(.5)); continue
    # no notches, round noses: wide parts get a large curve, narrow ones what fits
    s = close(Polygon(g.exterior), 9).difference(U.buffer(-.55)).buffer(-.12); wd = s.buffer(-1.1).buffer(1.1, quad_segs=5); s = unary_union([wd, *(q for q in polys(s.buffer(-.42).buffer(.42, quad_segs=4).difference(wd.buffer(1.3))) if q.area > 5 and q.length > 13)]).buffer(.75).buffer(-.75).difference(U.buffer(-.55))
    for s in polys(s):
        if s.area < 5: fill.append(s.buffer(.4)); continue
        s = s.simplify(.05); red = 1 if any(old[i][0] and old[i][1].intersection(s).area > .3 * s.area for i in om.query(s)) else 0; med.append([red, 1 if 2 * s.area / s.length < 1.15 else 0, s])
M = unary_union([m[2] for m in med]) if med else Polygon()
A = unary_union([A, *fill, *[Polygon(h) for g in polys(A) for h in g.interiors if Polygon(h).area < 14 or Polygon(h).buffer(.3).difference(M.buffer(1)).area < 4]]); A = unary_union([A, M.buffer(1.2).difference(houses).intersection(close(A, 2))]).difference(M)
A = A.buffer(-.3).buffer(.3); A = A.intersection(near)
AB = wide.intersection(A); AS = A.difference(AB)
full = unary_union([A, M]); full = unary_union([Polygon(g.exterior, [h for h in g.interiors if Polygon(h).area > .5]) for g in polys(full)])
# ---------- pavement ----------
S = close(full.buffer(2.3, quad_segs=5), 1.2).difference(full.buffer(-.1)).difference(houses.buffer(-.1)).intersection(near)
# Narrow strips of lawn or bare ground that were left between the pavement and the paving around the houses looked like green scratches: they are pavement too
def rings(q, k=10): return Polygon([(q[0][i] / k, q[0][i + 1] / k) for i in range(0, len(q[0]), 2)], [[(h[i] / k, h[i + 1] / k) for i in range(0, len(h), 2)] for h in q[1:] if len(h) > 5]).buffer(0)
paved = unary_union([rings(q[1:]) for q in d["ground"] if q[0] == 2] + [houses]).intersection(near); both = unary_union([S, paved])
slits = both.buffer(.8, join_style=2).buffer(-.8, join_style=2).difference(both.buffer(.01)).difference(full.buffer(-.1)).intersection(near)
slits = unary_union([p.buffer(.06, join_style=2) for p in polys(slits) if p.area > .15 and p.distance(S) < 6 and p.area / p.length < .7]).difference(houses.buffer(-.1)).difference(full.buffer(-.1))
print("strips closed", len(polys(slits)), round(slits.area), "m2"); S = unary_union([S, slits])
def steps(l):      # the first point, then only the way to the next
    q = [round(v * 100) for xy in l for v in xy]; return q[:2] + [q[i] - q[i - 2] for i in range(2, len(q))]
pieces = lambda g, mark=None: [([mark] if mark is not None else []) + [steps(q.coords[:-1]) for q in (p.exterior, *p.interiors)] for p in g]
def squares(g, size=72):
    out = []; T = polys(g)
    for p in T:
        x0, y0, x1, y1 = p.bounds
        for i in range(math.floor(x0 / size), math.floor(x1 / size) + 1):
            for j in range(math.floor(y0 / size), math.floor(y1 / size) + 1):
                q = p.intersection(box(i * size, j * size, (i + 1) * size, (j + 1) * size)); out += [k for k in polys(q) if k.area > .05]
    return out
# asphalt beside the street, written by hand in details.json: where vehicles drive across the pavement, as at the petrol station; the kerb is lowered there
DRIVE = unary_union([Polygon(q["area"]).buffer(.9).buffer(-.9) for q in json.load(open("tools/details.json")).get("drives", [])]).intersection(near); DRIVE = unary_union([p for p in polys(DRIVE.difference(full)) if p.area > 1]); S = S.difference(DRIVE)
simp = lambda g: g.simplify(.06); big2, small2, walk2 = simp(AB), simp(unary_union([AS.buffer(.04), DRIVE.buffer(.04).difference(AB)])), simp(S)
road = pieces(squares(small2), 0) + pieces(squares(big2), 1); walk = pieces(squares(walk2))
# ---------- road paint ----------
tree = []; paint = []; yields = []; arrows = []; zebra = [DRIVE.buffer(.5)]; inner = A.buffer(-.28)
def bar(a, b, w): 
    if inner.contains(LineString([a, b])): paint.append([round(v * 100) for v in (*a, *b, w)])
def frame(L, s):
    p = L.interpolate(s); a, b = L.interpolate(max(0, s - .6)), L.interpolate(min(L.length, s + .6)); l = math.dist(a.coords[0], b.coords[0]) or 1; return (p.x, p.y), ((b.x - a.x) / l, (b.y - a.y) / l)
off = lambda f, o: (f[0][0] + f[1][1] * o, f[0][1] - f[1][0] * o)      # o to the right
lights = [(l[0] / 10, l[1] / 10, l[2] / 10) for l in d["lights"]]
def zone(r, n):      # how far from crossing n the corner of street r ends, and the highest class that crosses there
    t = 0; k = -1
    a = next(i for i, m in enumerate(r["n"]) if m == n); q = r["n"][a - 1] if a else r["n"][1]; u = (P(q)[0] - P(n)[0], P(q)[1] - P(n)[1]); l = math.hypot(*u) or 1
    for m, j in nb[n]:
        o = R[j]
        if o is r and m in r["n"][max(0, a - 1):a + 2] and (a in (0, len(r["n"]) - 1)): continue
        v = (P(m)[0] - P(n)[0], P(m)[1] - P(n)[1]); e = math.hypot(*v) or 1; s = abs(u[0] * v[1] - u[1] * v[0]) / l / e
        if s < .35: continue
        t = max(t, (o["w"] / 2 + r["w"] / 2 * math.sqrt(max(0, 1 - s * s))) / s); k = max(k, o["k"] if o is not r else -1)
    return t, k
for r in R:
    L = LineString([P(n) for n in r["n"]]); w = r["w"]
    if r["round"] or any(up(n) for n in r["n"]) or not L.intersects(near): continue
    at = [0]
    for a, b in zip(r["n"], r["n"][1:]): at.append(at[-1] + math.dist(P(a), P(b)))
    cross = [(s, *zone(r, n)) for s, n in zip(at, r["n"]) if len(nb[n]) > 2]; free = lambda s, e=0: all(abs(s - c[0]) > c[1] + 3.2 + e for c in cross); T = L.length
    if r["k"] > 1 and w >= 5.9:
        mid = 0; s = 1
        while s < T - 3:      # dashes; unbroken before a crossing of a two-way street
            solid = not r["one"] and any(0 < abs(s - c[0]) - c[1] - 3 < 18 and c[2] > 0 for c in cross)
            e = 1.5 if solid else 3
            if free(s) and free(s + e): bar(frame(L, s)[0], frame(L, s + e)[0], .12)
            s += e if solid else 7.5
        cut = [0] + [v for c in cross for v in (c[0] - c[1] - 4.2, c[0] + c[1] + 4.2)] + [T]      # unbroken edge lines between the crossings
        for a, b in zip(cut[::2], cut[1::2]):
            a = max(0, a); b = min(T, b)
            if b - a < 3: continue
            l = substring(L, a, b).simplify(.06)
            for o in (-1, 1):
                e = l.offset_curve(o * (w / 2 - .38), join_style=2); e = getattr(e, "geoms", [e])
                for e in e:
                    c = list(e.simplify(.04).coords)
                    for u, v in zip(c, c[1:]):
                        n = max(1, math.ceil(math.dist(u, v) / 24)); q = [(u[0] + (v[0] - u[0]) * t / n, u[1] + (v[1] - u[1]) * t / n) for t in range(n + 1)]
                        for u2, v2 in zip(q, q[1:]): bar(u2, v2, .1)
    # where it meets a larger street: give way; zebra over the mouth on the boulevards
    for end, n, dr in ((0, r["n"][0], 1), (T, r["n"][-1], -1)):
        if len(nb[n]) < 3 or T < 16 or not near.contains(Point(P(n))): continue
        t, k = zone(r, n); back = t + 3.6
        if any(R[j]["round"] for _, j in nb[n]): k = 3
        if k < 2 or k < r["k"] or k == r["k"] and not any(R[j]["round"] for _, j in nb[n]) or back + 7 > T or any(math.dist(P(n), q[:2]) < q[2] + 6 for q in lights): continue
        z = (k == 3 or any(R[j]['one'] and R[j]['k'] > 1 for _, j in nb[n])) and r["k"] >= 1 and w > 4.5
        if z:
            f = frame(L, end + dr * (back + 1.5)); m = int((w - .9) // 1)
            for q in range(m): o = (q - (m - 1) / 2); a = off(f, o); bar((a[0] - f[1][0] * 1.4, a[1] - f[1][1] * 1.4), (a[0] + f[1][0] * 1.4, a[1] + f[1][1] * 1.4), .5)
            zebra.append(Point(f[0]).buffer(w / 2 + 3).intersection(LineString([off(f, -w), off(f, w)]).buffer(1.9))); back += 4
        if r["one"] and dr > 0: continue      # leads away from the crossing
        f = frame(L, end + dr * back); f = (f[0], (-f[1][0] * dr, -f[1][1] * dr)); x0, x1 = (-w / 2 + .5 if r["one"] else .15), w / 2 - .5; x = x0 + .3      # looking towards the crossing, traffic on the right
        while x < x1: p = off(f, x); yields.append([round(p[0] * 100), round(p[1] * 100), round(math.atan2(f[1][1], f[1][0]) * 1000)]); x += .78
    # arrows on the two lanes of a carriageway
    if r["one"] and r["k"] > 1 and w >= 6.2:
        for s, t, k in cross:
            b = s - t - 13
            if k < 1 or b < 4 or not all(c is s or abs(c - b) > e + 7 for c, e, _ in cross if c != s): continue
            n = r["n"][at.index(s)]; f = frame(L, b); side = 0
            for m, j in nb[n]:
                if R[j] is r or (R[j]["one"] and R[j]["n"][-1] == n): continue
                v = (P(m)[0] - P(n)[0], P(m)[1] - P(n)[1]); c = (f[1][0] * v[1] - f[1][1] * v[0]) / (math.hypot(*v) or 1); side |= 1 if c < -.5 else 2 if c > .5 else 0
            for o, kd in ((w / 4, 1 if side & 1 else 0), (-w / 4, 2 if side & 2 else 0)):
                p = off(f, o)
                if inner.contains(Point(p).buffer(1)): arrows.append([round(p[0] * 100), round(p[1] * 100), round(math.atan2(f[1][1], f[1][0]) * 1000), kd])
# ---------- kerbs: the edge of the asphalt; lowered where a zebra ends ----------
Z = unary_union(zebra) if zebra else Polygon(); free = near.buffer(-1).difference(M.buffer(.4)).difference(houses.buffer(.05)).difference(UP.buffer(.2)); kerbs = []; drops = []
for g in polys(full):
    for r in (orient(g).exterior, *orient(g).interiors):
        for lo, ar in ((0, free.difference(Z)), (1, free.intersection(Z))):
            l = r.simplify(.05).intersection(ar); l = linemerge(l) if l.geom_type == "MultiLineString" else l
            for l in geoms(l):
                if l.geom_type == "LineString" and l.length > (.4 if lo else 1): (drops if lo else kerbs).append(steps(l.coords))
# ---------- nothing stands on the asphalt ----------
n = {}; from shapely.prepared import prep
A = unary_union([A, DRIVE]); pa = prep(A.buffer(.15)); pm = prep(M.buffer(-.35))
for s in ("plants", "trees"):
    for k, l in d[s].items():
        keep = [p for p in l if not pa.contains(Point(p[0] / 10, p[1] / 10)) and (s == "trees" or pm.contains(Point(p[0] / 10, p[1] / 10)) or not near.contains(Point(p[0] / 10, p[1] / 10)))]; n[k] = len(l) - len(keep); d[s][k] = keep
# islands and medians that are still bare: a plane tree with a ring of bushes in the round ones, a row in the long ones
has = [Point(p[0] / 10, p[1] / 10) for l in d["plants"].values() for p in l]; ht = STRtree(has); put = lambda k, x, y, a=0: d["plants"][k].append([round(x * 10), round(y * 10), round(a * 100) % 628])
for _, _, s in med:
    if s.area < 30 or not near.contains(s.centroid): continue
    c = s.centroid; w = 2 * s.area / s.length
    if 4 * math.pi * s.area / s.length ** 2 > .7:
        if any(s.contains(has[i]) for i in ht.query(s)): continue
        n["planted"] = n.get("planted", 0) + 1
        r = math.sqrt(s.area / math.pi) * .62; put("plane", c.x, c.y)
        for k in range(7): put("bush" if k % 2 else "flower", c.x + math.cos(k * .8976) * r, c.y + math.sin(k * .8976) * r, k)
        continue
    b = list(s.minimum_rotated_rectangle.exterior.coords); e = max(zip(b, b[1:]), key=lambda q: math.dist(*q)); u = ((e[1][0] - e[0][0]) / math.dist(*e), (e[1][1] - e[0][1]) / math.dist(*e)); L = math.dist(*e); k = 0; t = -L / 2 + 4
    while t < L / 2 - 3:      # the middle of the strip at every step, also where it bends
        x, y = c.x + u[0] * t, c.y + u[1] * t; x = s.intersection(LineString([(x - u[1] * 60, y + u[0] * 60), (x + u[1] * 60, y - u[0] * 60)])); t += 9
        for x in geoms(x):
            if x.length > 1.4: m = x.interpolate(.5, normalized=True)
            else: continue
            if not len(ht.query(m.buffer(10), "intersects")): n["planted"] = n.get("planted", 0) + 1; put(("small", "flower", "bush", "flower")[k % 4], m.x, m.y, k); k += 1
cut = set(zip(d["noTrees"][::2], d["noTrees"][1::2]))      # the town's own trees
for k, t in enumerate(load("trees")):
    for i in range(1, len(t), 2):
        if (k, i // 2) not in cut and pa.contains(Point(t[i] / 10, t[i + 1] / 10)): cut.add((k, i // 2)); n["town trees"] = n.get("town trees", 0) + 1
d["noTrees"] = [v for q in sorted(cut) for v in q]
for p in d["posts"] + d["boards"]:
    o = 1 if p in d["posts"] else 0; q = Point(p[o] / 10, p[o + 1] / 10)
    if pa.contains(q) and not M.contains(q): b = A.boundary; m = b.interpolate(b.project(q)); l = q.distance(m) or 1; p[o] = round((m.x + (m.x - q.x) / l * .7) * 10); p[o + 1] = round((m.y + (m.y - q.y) / l * .7) * 10); n["posts"] = n.get("posts", 0) + 1
d["street"] = dict(road=road, walk=walk, medians=[[a, b] + [round(v * 10) for xy in s.exterior.coords[:-1] for v in xy] for a, b, s in med], kerbs=kerbs, drops=drops, paint=paint, give=yields, arrow=arrows, drive=[steps(p.exterior.coords[:-1]) for p in polys(DRIVE)])
json.dump(D, open("data/details.json", "w"), ensure_ascii=False, separators=(",", ":"))
pts = lambda l: sum(len(r) // 2 for p in l for r in p if isinstance(r, list)); print("road", len(road), pts(road), "walk", len(walk), pts(walk), "medians", len(med), "paved", sum(m[1] for m in med), "kerbs", len(kerbs), sum(len(k) // 2 for k in kerbs), "drops", len(drops), "paint", len(paint), "give way", len(yields), "arrows", len(arrows), {k: v for k, v in n.items() if v}, "bytes", len(json.dumps(d["street"], separators=(",", ":"))))
