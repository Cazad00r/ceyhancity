// The far side of js/trafficfar.js: world.js and traffic.js stand above (tools/app.py puts the three together as js/trafficwork.js).
const { Traffic, prepareTraffic } = TRAFFIC; let T = null, next = 0, ids = new Map(), stops = null, queue = [], busy = true;
const told = [], spec = { length: 7 }, CAR = 19, MAN = 14, id = o => { let n = ids.get(o); if (!n) ids.set(o, n = ++next); return n; }, known = new Set();
function answer(m) {
  const C = new Float32Array(T.cars.length * CAR), P = new Float32Array(T.walkers.length * MAN), newCars = [], newMen = [], now = new Set();
  T.cars.forEach((c, i) => { const n = id(c); now.add(c); if (!known.has(c)) newCars.push({ id: n, kind: c.kind, len: c.len, wide: c.wide, color: c.color, max: c.max }); C.set([n, c.x, c.y, c.z, c.yaw, c.pitch || 0, c.fx, c.fz, c.v, c.nod, c.lean, c.stop ? 1 : 0, c.turn || 0, c.halt, c.a, Math.min(c.still, 1e6), c.yield ? 1 : 0, c.ghost, c.lat], i * CAR); });
  T.walkers.forEach((w, i) => { const n = id(w); now.add(w); if (!known.has(w)) newMen.push({ id: n, seed: w.seed, pace: w.pace }); const q = Math.min(3, w.v) / (Math.hypot(w.fx, w.fz) || 1); P.set([n, w.x, w.z, w.fx * q, w.fz * q, w.fx, w.fz, w.yaw, w.swing, w.phase, w.v * 3.95 / Math.max(.3, w.swing), w.v, w.side, (w.onRoad ? 1 : 0) + (w.waiting ? 2 : 0)], i * MAN); });
  known.clear(); for (const o of now) known.add(o); for (const o of ids.keys()) if (!now.has(o)) ids.delete(o);
  self.postMessage({ k: 'state', seq: m.seq, now: m.now || 0, cars: C, men: P, newCars, newMen, events: told.splice(0) }, [C.buffer, P.buffer]);
}
function crew(f) { if (!f) { T.flow = null; return; } if (f.stops) stops = f.stops; T.flow = { people: f.people, line: { stops: stops || [] } }; }
function run(m) {
  if (m.k === 'clear') { T.clear(); known.clear(); ids.clear(); return answer(m); } m.v.spec = spec; T.level = m.level; crew(m.flow);
  if (m.k === 'fill') { known.clear(); ids.clear(); T.fill(m.v); told.length = 0; return answer(m); }
  for (const h of m.hits) for (const [o, n] of ids) if (n === h.id) { if (!T.cars.includes(o)) break; o.ox += h.ox; o.oz += h.oz; o.x += h.ox; o.z += h.oz; o.v = Math.min(o.v, h.v); o.halt = Math.max(o.halt, h.halt); if (h.knock) o.knock = h.knock; }
  for (const [n, p] of m.pace) for (const [o, k] of ids) if (k === n) o.pace = p;
  const dt = Math.min(.25, m.dt), n = Math.max(1, Math.ceil(dt * 60 - .1)); T.clock = m.clock - dt; for (let i = 0; i < n; i++) T.step(dt / n, m.v); answer(m);
}
self.onmessage = async e => {
  const m = e.data; if (m.k !== 'start') { if (busy) { if (m.k === 'step') queue = queue.filter(q => q.k !== 'step'); queue.push(m); } else try { run(m); } catch (x) { self.postMessage({ k: 'fail', why: String(x?.stack || x) }); } return; }
  try { globalThis.STAMP = m.stamp; await WORLD.load(() => 0); WORLD.W.roads.forEach((r, i) => { r.city = m.city[i] > 0; }); prepareTraffic(m.stops); T = new Traffic((k, a) => told.push([k, k === 'scare' ? id(a) : a]), m.touch); T.contact = () => 0; T.signal = () => 0; busy = false; for (const q of queue.splice(0)) run(q); } catch (x) { self.postMessage({ k: 'fail', why: String(x?.stack || x) }); }
};
