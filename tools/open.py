"""The data the game really loads: only what belongs to the open neighbourhoods. Writes data/open.json.

  python3 tools/open.py      after every change in data/*.json (details.py, apart.py, tidy.py, streets.py, zones.py)

The other files in data/ hold the whole city. They stay in the repository for the day more neighbourhoods open (tools/zones.json)
and are never sent to a phone. Everything outside the fence is left out: buildings, streets, trees, places, collisions, heights.
What is left of the closed part is "beyond": a fixed row of plain houses and trees behind the fence, and the big streets as thin
lines for the city map.
"""
import json, math, pathlib
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.validation import make_valid

R = pathlib.Path(__file__).resolve().parent.parent
L = {f: json.loads((R / f"data/{f}.json").read_text()) for f in ("meta", "nodes", "roads", "areas", "buildings", "fills", "streams", "rails", "walls", "wires", "places", "hoods", "trees", "zones", "details")}
pts = lambda a: list(zip(a[0::2], a[1::2])); flat = lambda ps: [round(v) for p in ps for v in p]
G = Polygon(pts(L["zones"][0]["ground"])); IN = G.buffer(60); SEE = G.buffer(900); pin, psee, pg = prep(IN), prep(SEE), prep(G)   # all in 0.1 m
meta, D = dict(L["meta"][0]), L["details"][0]; names = {}; old = meta["names"]
name = lambda i: -1 if i < 0 else names.setdefault(old[i], len(names))
near = lambda a, g=pin: g.intersects(Polygon(pts(a)) if len(a) > 5 else LineString(pts(a)) if len(a) > 3 else Point(a))
parts = lambda g, kind: [q for q in getattr(g, "geoms", [g]) if q.geom_type == kind and not q.is_empty]

# streets: cut a few metres behind the fence. The end of a cut street becomes a new node
nd = [v for part in L["nodes"] for v in part]; P = lambda i: (nd[2 * i], nd[2 * i + 1]); H0 = dict(zip(meta["heights"][0::2], meta["heights"][1::2]))
new, xy, heights, roads, widths, rnames = {}, [], [], [], {}, {}
def node(i):
    if i not in new:
        new[i] = len(xy) // 2; xy.extend(P(i))
        if i in H0: heights.extend([new[i], H0[i]])
    return new[i]
def cut(a, b):   # a inside, b outside
    x = LineString([P(a), P(b)]).intersection(IN.exterior); x = min(getattr(x, "geoms", [x]), key=lambda q: q.distance(Point(P(a))), default=None)
    if x is None or x.is_empty: return None
    xy.extend([round(x.x), round(x.y)]); return len(xy) // 2 - 1
ok = [pin.contains(Point(P(i))) for i in range(len(nd) // 2)]
for i, r in enumerate(L["roads"]):
    runs, run = [], []
    for k, n in enumerate(r[4]):
        p = r[4][k - 1] if k else None
        if ok[n]:
            if p is not None and not ok[p]: c = cut(n, p); run = [] if c is None else [c]
            run.append(node(n))
        elif p is not None and ok[p]:
            c = cut(p, n); runs.append(run + ([] if c is None else [c])); run = []
        elif p is not None and pin.intersects(LineString([P(p), P(n)])):   # crosses a corner of the area
            g = parts(LineString([P(p), P(n)]).intersection(IN), "LineString")
            for q in g: a = len(xy) // 2; xy.extend(flat([q.coords[0], q.coords[-1]])); runs.append([a, a + 1])
    runs.append(run)
    for q in runs:
        if len(q) < 2: continue
        if str(i) in D["widths"]: widths[len(roads)] = D["widths"][str(i)]
        if str(i) in D["names"]: rnames[len(roads)] = D["names"][str(i)]
        roads.append([r[0], r[1], name(r[2]), r[3], q])

# ground: everything up to the fence, the town itself a little further, so that the houses behind the fence do not stand in a field
areas = []
for a in L["areas"]:
    city = meta["areas"][a[0]] == "city"; water = meta["areas"][a[0]] in ("water", "pool"); g = Polygon(pts(a[1]), [pts(h) for h in a[2:]])
    if not psee.intersects(g) if city or water else not pin.intersects(g): continue
    g = make_valid(g).intersection(G.buffer(2200) if city else SEE if water else IN)
    for q in parts(g.simplify(40) if city else g, "Polygon") if g.geom_type != "GeometryCollection" else [q for h in g.geoms for q in parts(h, "Polygon")]:
        if q.area > 400: areas.append([a[0], *[flat(c.coords[:-1]) for c in (q.exterior, *q.interiors)]])
def clip(l, at, g):   # lines cut to an area
    out = []
    for s in l:
        for q in parts(LineString(pts(s[at])).intersection(g), "LineString"): out.append([*s[:at], flat(q.coords), *s[at + 1:]])
    return out

# a mosque right behind the fence stays, its minaret is seen from the boulevard
# houses keep their order, so that what the street photos told about them (details) finds them again
buildings, fills, real, site, look, far = [], [], {}, {}, {}, []
for i, b in enumerate(L["buildings"]):
    if not near(b[3], pg) and not (b[0] == 2 and G.distance(Polygon(pts(b[3]))) < 900): far.append((Polygon(pts(b[3])), b[1])); continue
    k = len(buildings); buildings.append([b[0], b[1], name(b[2]), b[3]])
    if str(i) in D["realLook"]: real[k] = D["realLook"][str(i)]
    if f"b{i}" in D["siteOf"]: site[f"b{k}"] = D["siteOf"][f"b{i}"]
gone = set(D["gone"])
def outline(f):
    if len(f) > 7 and f[7]: return Polygon(pts(f[7]))
    c, s, w, d = math.cos(f[4] / 1000), math.sin(f[4] / 1000), f[2] / 2, f[3] / 2; return Polygon([(f[0] + c * u - s * v, f[1] + s * u + c * v) for u, v in ((-w, -d), (w, -d), (w, d), (-w, d))])
for i, f in enumerate(L["fills"]):
    if i in gone: continue
    o = outline(f)
    if not pg.intersects(o): far.append((o, f[5] * 31 + 5)); continue
    k = len(fills); fills.append(f)
    if str(i) in D["look"]: look[k] = D["look"][str(i)]
    if f"f{i}" in D["siteOf"]: site[f"f{k}"] = D["siteOf"][f"f{i}"]

# behind the fence: houses in the first two rows that are not hidden by one that is already there, at their real places and heights
row, seen = [], []
for d, o, h in sorted(((G.distance(o), o, h) for o, h in far if o.area > 6000), key=lambda q: q[0]):
    if d < 90 or d > 3600 or len(row) >= 120: continue
    c = o.centroid
    if any(math.hypot(c.x - x, c.y - y) < 430 + d * .16 for x, y in seen): continue
    m = o.minimum_rotated_rectangle.exterior.coords; e = [(m[1][0] - m[0][0], m[1][1] - m[0][1]), (m[2][0] - m[1][0], m[2][1] - m[1][1])]
    row.append([round(c.x), round(c.y), round(math.hypot(*e[0])), round(math.hypot(*e[1])), round(math.atan2(e[0][1], e[0][0]) * 1000), h]); seen.append((c.x, c.y))

trees, drop = [], {}; no = D["noTrees"]
for k, i in zip(no[0::2], no[1::2]): drop.setdefault(k, set()).add(i)
blocks = prep(unary_union([outline([*q[:4], q[4], 0, 0]) for q in row]).buffer(15)) if row else None
for k, t in enumerate(L["trees"]):
    o = [t[0]]
    for i, p in enumerate(pts(t[1:])):
        if i in drop.get(k, ()): continue
        q = Point(p); inside = pin.contains(q)
        if inside or k < 5 and i % 2 == 0 and G.distance(q) < 450 and not blocks.contains(q): o += p
    trees.append(o)
# Uğur Mumcu Bulvarı has green broad-leaved trees in the street photos, no palms
ug = prep(Polygon(next([(10 * x, 10 * y) for x, y in m["area"]] for m in json.loads((R / "tools/details.json").read_text())["medians"] if m["name"].startswith("Uğur"))).buffer(120)); leaf = [p for p in pts(trees[1][1:]) if ug.contains(Point(p))]
trees[1] = [trees[1][0]] + [v for p in pts(trees[1][1:]) if not ug.contains(Point(p)) for v in p]; trees[0] += [v for p in leaf for v in p]; print("palms made broad-leaved", len(leaf))
pick = lambda l, f: [q for q in l if f(q)]; at = lambda a, b=1: lambda q: pin.contains(Point(q[a], q[a + b]))
details = {**D, "widths": widths, "names": rnames, "realLook": real, "siteOf": site, "look": look, "gone": [], "noTrees": [], "kerbs": pick(D["kerbs"], near), "fillets": pick(D["fillets"], near), "medians": pick(D["medians"], lambda m: near(m[1:])),
    "lights": pick(D["lights"], at(0)), "plants": {k: pick(v, at(0)) for k, v in D["plants"].items()}, "trees": {k: pick(v, at(0)) for k, v in D["trees"].items()}, "shops": pick(D["shops"], lambda q: near(q[:4])), "boards": pick(D["boards"], at(0)),
    "yards": pick(D["yards"], lambda q: near(q[:8])), "posts": pick(D["posts"], at(1)), "things": pick(D["things"], at(1)), "ground": pick(D["ground"], lambda q: near(q[1]))}
# street name plates: one pole on the pavement of every junction where a street with a known name begins or passes. [x, y, [name, angle of its street], ..], 0.1 m and 1/1000 rad
def walkd(a):
    o, x, y = [], 0, 0
    for dx, dy in pts(a): x += dx; y += dy; o.append((x / 10, y / 10))
    return o
st = D["street"]; fix = lambda q: make_valid(Polygon(walkd(q[0]), [walkd(h) for h in q[1:] if len(h) > 5])); ROAD = unary_union([fix(q[1:]) for q in st["road"]]); keep = unary_union([fix(q) for q in st["walk"]]).buffer(-4).difference(ROAD.buffer(5))
stuff = [Point(t[0], t[1]) for k in details["trees"].values() for t in k] + [Point(t[1], t[2]) for t in details["posts"]] + [Point(t[0], t[1]) for k in details["plants"].values() for t in k] + [Point(p) for t in trees for p in pts(t[1:])]
from shapely.strtree import STRtree
busy = STRtree(stuff); called = lambda i, r: rnames.get(i) or (list(names)[r[2]] if r[2] >= 0 else ""); arms = {}; FOOT = {"footway", "path", "steps", "cycleway", "pedestrian", "track", "service"}
for i, r in enumerate(roads):
    if meta["classes"][r[0]] in FOOT: continue
    for k, n in enumerate(r[4]):
        for m in r[4][max(0, k - 1):k] + r[4][k + 1:k + 2]: arms.setdefault(n, []).append((math.atan2(xy[2 * m + 1] - xy[2 * n + 1], xy[2 * m] - xy[2 * n]), called(i, r)))
plates, done = [], []
for n, l in sorted(arms.items(), key=lambda q: -len({x[1] for x in q[1]} - {""})):
    some = {x[1]: x[0] for x in l if x[1]}
    if len(l) < 3 or not some: continue
    c = (xy[2 * n], xy[2 * n + 1]); l.sort()
    if not pg.contains(Point(c)) or any(math.dist(c, q) < (700 if o >= set(some) else 250) for q, o in done): continue
    best = None
    for (a, _), (b, _) in zip(l, l[1:] + [(l[0][0] + 2 * math.pi, 0)]):
        if b - a > 2.6: continue
        h = (a + b) / 2; ray = LineString([c, (c[0] + math.cos(h) * 260, c[1] + math.sin(h) * 260)]).intersection(keep)
        if ray.is_empty: continue
        g = min(getattr(ray, "geoms", [ray]), key=lambda q: q.distance(Point(c))); q = Point(g.coords[0]); d = q.distance(Point(c)); t = stuff[busy.nearest(q)].distance(q)
        if t > 9 and (best is None or d < best[0]): best = (d, q)
    if best: plates.append([round(best[1].x), round(best[1].y), *[[k, round(a * 1000)] for k, a in list(some.items())[:2]]]); done.append((c, set(some)))
details["plates"] = plates; print("street name plates", len(plates), "names", len({q[0] for p in plates for q in p[2:]}))
big = {meta["classes"].index(c) for c in ("motorway", "trunk", "primary", "secondary", "tertiary")}; lines = []
for r in L["roads"]:
    if r[0] in big:
        q = LineString([P(i) for i in r[4]])
        if q.length > 300 and G.distance(q) < 30000:
            for s in parts(q.difference(G).simplify(60), "LineString"): lines.append([r[0], flat(s.coords)])
b = G.bounds; meta.update(names=None, heights=heights, hills=[h for h in meta["hills"] if G.distance(Point(h[0], h[1])) < h[3]], bounds=[round(b[0] - 400), round(b[1] - 400), round(b[2] + 400), round(b[3] + 400)])
W = dict(roads=roads, areas=areas, buildings=buildings, fills=fills, streams=clip(L["streams"], 1, SEE), rails=clip(L["rails"], 1, SEE), walls=clip(L["walls"], 1, IN), wires=clip(L["wires"], 1, SEE), places=[p for p in L["places"] if G.distance(Point(p[2], p[3])) < 1500], hoods=L["hoods"], trees=trees, zones=L["zones"], details=[details], nodes=[xy], beyond=dict(houses=row, lines=lines))
meta["names"] = list(names); W["meta"] = [meta]; s = json.dumps(W, ensure_ascii=False, separators=(",", ":")); (R / "data/open.json").write_text(s)
print("open.json", len(s.encode()) // 1024, "KB of", sum((R / f"data/{f}.json").stat().st_size for f in L) // 1024, "| streets", len(roads), "of", len(L["roads"]), "| houses", len(buildings) + len(fills), "of", len(L["buildings"]) + len(L["fills"]), "| trees", sum(len(t) // 2 for t in trees), "of", sum(len(t) // 2 for t in L["trees"]), "| beyond", len(row), "houses,", len(lines), "lines")
print({k: len(json.dumps(v, ensure_ascii=False)) // 1024 for k, v in W.items()}, {k: len(json.dumps(v)) // 1024 for k, v in details.items()})
