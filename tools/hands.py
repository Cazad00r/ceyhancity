#!/usr/bin/env python3
"""Makes the driver's hands and forearm (js/hands.js) out of bones with flesh round them: capsules that flow into each other, turned into a fine skin,
thinned out and packed. Needs: pip install numpy scikit-image fast-simplification. Run: python3 tools/hands.py [out.js]
A right hand round something that runs along x with radius r: +y is the back of the hand, +z goes to the wrist, the thumb is at -x. Metres."""
import numpy as np, sys, base64, json
from skimage.measure import marching_cubes
import fast_simplification as fs
V = lambda *a: np.array(a, float)
def cap(P, a, b, ra, rb):  # distance to a bone with flesh: round cone between a and b
    a, b = V(*a), V(*b); d = b - a; L = d @ d + 1e-12; t = np.clip(((P - a) @ d) / L, 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
def ell(P, c, r): q = (P - V(*c)) / V(*r); k = np.linalg.norm(q, axis=1); return (k - 1) * min(r)
def sm(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
WRIST = V(0, .031, .1)
FING = [  # x, how far the knuckle stands out above the bar's skin, its z, radius at the root and the tip, lengths of the three joints
    (-.0305, .0160, -.004, .0100, .0080, (.043, .026, .019)), (-.0100, .0175, -.007, .0104, .0084, (.047, .030, .020)), (.0108, .0165, -.004, .0099, .0079, (.043, .028, .020)), (.0305, .0135, .004, .0088, .0070, (.034, .021, .018))]
def chain(x, out, z, r0, r1, L, r, ball, close):
    """the joints of a finger that lies round the bar: each bone touches it"""
    R0 = (max(1e-4, (r + r0) ** 2 - (x * ball) ** 2) ** .5 if ball else r + r0) + (1 - close) * .012; P = [V(x, r + out + (1 - close) * .006, z)]; ang = None
    y, zz = P[0][1], -P[0][2]; a = np.arctan2(zz, y); rho = np.hypot(y, zz)
    for i, l in enumerate(L):
        R = R0 - (r0 - r1) * i / 3; rho = max(rho, R + 1e-5); tan = (rho * rho - R * R) ** .5; da = np.arccos(R / rho)
        if l <= tan: # does not reach the bar: ends on the tangent
            rest = tan - l; n = np.hypot(R, rest); a += da - np.arctan2(rest, R); rho = n
        else: rest = l - tan; a += da + np.arctan2(rest, R); rho = np.hypot(R, rest)
        xx = x * (1 - (.10 if ball else .02) * (i + 1)); P.append(V(xx, rho * np.cos(a), -rho * np.sin(a)))
    return P
def hand(kind):
    r, ball, close = dict(grip=(.0205, 0, 1.), loose=(.030, 0, .2), knob=(.0345, 1, 1.))[kind]; F = [chain(*f, r, ball, close) for f in FING]; top = r
    if kind == 'loose':   # open, on the way: the same bar, the fingers stand off it
        for p in F:
            for q in p: q[1] -= .0095
        top = .0205
    w = V(0, .031, .1)
    if kind == 'knob': th = [(-.021, top - .002, .070), (-.0385, top * .55, .048), (-.0445, top * .1, .018), (-.040, -top * .25, -.004)]
    elif kind == 'grip': th = [(-.021, top + .003, .074), (-.0420, top * .62, .0455), (-.0665, top * .25, .0350), (-.0885, -top * .02, .0325)]
    else: th = [(-.021, top + .003, .074), (-.0455, top * .95, .053), (-.066, top * .95, .037), (-.082, top * .95, .020)]
    rt = (.0165, .0128, .0118, .0094)
    def parts(P):
        d = np.full(len(P), 9.)
        for (x, out, z, r0, r1, L), p in zip(FING, F):
            k = p[0]; root = V(k[0] * .55, .030, .088); d = sm(d, cap(P, root, k + V(0, -.003, .004), .0135, .0118), .014)   # the bones of the palm
        d = sm(d, cap(P, (.014, top - .004, .080), (.030, top - .008, .030), .0155, .0125), .014)   # the edge of the hand
        d = sm(d, cap(P, th[0], th[1], .0185, .0150), .016); d = sm(d, cap(P, (0, .0305, .085), (0, .031, .118), .0185, .0165), .02)
        # the wrist is wider than thick
        q = P.copy(); q[:, 0] *= .70; d = sm(d, cap(q, (0, .0305, .084), (0, .031, .112), .0192, .0182), .016); fing = np.full(len(P), 9.)
        for (x, out, z, r0, r1, L), p in zip(FING, F):
            f = np.full(len(P), 9.); R = [r0 * 1.04, r0 * .97, (r0 + r1) / 2 * .98, r1]
            for i in range(3): f = sm(f, cap(P, p[i], p[i + 1], R[i], R[i + 1]), .004)
            f = sm(f, np.linalg.norm(P - p[1], axis=1) - r0 * 1.03, .004)   # the knuckles are a little thicker than what lies between
            f = np.minimum(f, 9); fing = sm(fing, f, .0022)
        d = sm(d, fing, .0075)
        for i in range(3):
            if i: d = sm(d, cap(P, th[i], th[i + 1], rt[i], rt[i + 1]), .0075)
        return d
    nails = []
    for p, f in zip(F, FING): a = p[3]; ax = (p[3] - p[2]); ax /= np.linalg.norm(ax); o = V(0, a[1], a[2]); o /= np.linalg.norm(o); o -= (o @ ax) * ax; o /= np.linalg.norm(o); nails.append((a + o * f[4] * .86 + ax * .001, ax, o, f[4] * .74, .0072))
    a, b = V(*th[2]), V(*th[3]); ax = (b - a) / np.linalg.norm(b - a); o = V(0, .25, 1) if kind == 'grip' else V(-1, .2, .3) if kind == 'knob' else V(0, 1, .3); o = o - (o @ ax) * ax; o /= np.linalg.norm(o); nails.append((b + o * rt[3] * .86 + ax * .001, ax, o, .0074, .0086))
    return parts, nails, (V(-.115, -.06, -.07), V(.065, .075, .135))
def fore():
    """elbow at y 0, wrist at y .275; x is the width of the hand (thumb at -x), z the back (+) and the inside (-)"""
    rows = [(-.03, .030, .030), (0, .044, .043), (.035, .0485, .0465), (.075, .0475, .0445), (.13, .0405, .0375), (.18, .0335, .0295), (.225, .0290, .0228), (.252, .0278, .0200), (.268, .0262, .0186), (.285, .0190, .0130)]; Y = np.array([q[0] for q in rows]); A = np.array([q[1] for q in rows]); B = np.array([q[2] for q in rows])
    def parts(P):
        y = P[:, 1]; a = np.interp(y, Y, A); b = np.interp(y, Y, B); cx = -.006 * np.exp(-((y - .07) / .05) ** 2); cz = .002 * np.exp(-((y - .09) / .06) ** 2); q = np.stack([(P[:, 0] - cx) / a, (P[:, 2] - cz) / b], 1); k = np.linalg.norm(q, axis=1); d = (k - 1) * np.minimum(a, b)
        d = np.maximum(d, np.maximum(-.03 - y, y - .285)); d = sm(d, cap(P, (.0165, .245, .010), (.0165, .262, .010), .0105, .0105), .008)   # the bone at the wrist
        return d
    return parts, [], (V(-.06, -.04, -.06), V(.06, .295, .06))
def skin(obj, h, want):
    f, nails, (lo, hi) = obj; n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); D = np.concatenate([f(G[i:i + 200000]) for i in range(0, len(G), 200000)]).reshape(n)
    v, t, _, _ = marching_cubes(D, 0, spacing=(h,) * 3); v = v + lo; v, t = fs.simplify(v.astype(np.float32), t.astype(np.int32), target_count=want, agg=3); v = v.astype(float)
    grad = lambda p, e=.0006: np.stack([f(p + V(*(e * (i == k) for k in range(3)))) - f(p - V(*(e * (i == k) for k in range(3)))) for i in range(3)], 1) / (2 * e)
    for _ in range(3): g = grad(v); g2 = (g * g).sum(1, keepdims=True) + 1e-9; v -= np.clip(f(v)[:, None] * g / g2, -.002, .002)
    g = grad(v, .0012); N = g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; out = (np.cross(b - a, c - a) * N[t].sum(1)).sum(1); t[out < 0] = t[out < 0][:, ::-1]
    # light: dark where the skin lies in a fold
    ao = np.ones(len(v)); 
    for s, w in ((.0035, .5), (.008, .45), (.018, .3)): ao -= w * (1 - np.clip(f(v + N * s) / s, 0, 1))
    kind = np.zeros(len(v))
    for c, axn, o, w, l in nails: q = v - c; s = np.cross(axn, o); kind = np.where((q @ s / w) ** 2 + (q @ axn / l) ** 2 + np.clip(-(N @ o) + .35, 0, 9) * 9 < 1, 1, kind)
    return v, N, np.clip(ao, .25, 1), kind, t
if __name__ == '__main__':
    out = {}
    for name, obj, h, want in [('grip', hand('grip'), .0016, 2700), ('loose', hand('loose'), .0016, 2700), ('knob', hand('knob'), .0016, 2500), ('fore', fore(), .004, 560)]:
        v, N, ao, kind, t = skin(obj, h, want); print(name, len(v), 'points', len(t), 'triangles', v.min(0).round(3), v.max(0).round(3))
        q = np.round(v * 1e5).astype('<i2')   # hundredths of a millimetre
        n8 = np.round(N * 127).astype('i1'); c8 = np.stack([np.round(ao * 255), kind * 255], 1).astype('u1'); enc = lambda a: base64.b64encode(a.tobytes()).decode(); out[name] = [enc(q), enc(n8), enc(c8), enc(t.astype('<u2'))]
    open(sys.argv[1] if len(sys.argv) > 1 else 'js/hands.js', 'w').write('// Made by tools/hands.py: hands round the rim, open, on the knob, and the forearm. [points in 0.01 mm, normals, [light, nail], triangles], base64\nexport const SKIN = ' + json.dumps(out) + ';\n')
