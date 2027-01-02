// "Kaldığın yerden": a trip that was cut off (the phone closed the game, a call came) goes on where it stood: same place on the street,
// same people on their seats and at the stops, same money, comfort, weather and time of day. Pure rules; main.js says when.
const R1 = n => Math.round(n * 100) / 100, one = p => [p.to, p.look, p.pupil ? 1 : 0, p.wishes ? 1 : 0, p.voice || 0, p.owner ? 1 : 0];
export const OLD = 24 * 3600e3;   // who comes back after a day starts at the menu
export function keep(trip, v, title, clock, wet, rain = 0) {
  if (!trip || trip.done || !trip.line) return null; const L = trip.line;
  return { at: Date.now(), line: L.def.id, len: Math.round(L.length), back: L.back ? 1 : 0, title, car: v.spec.id, x: R1(v.x), z: R1(v.z), yaw: R1(v.yaw), next: trip.next, served: trip.served === trip.stop ? 1 : 0, s: R1(trip.s), t: R1(trip.t), clock: R1(clock), wet: R1(wet), rain: R1(rain),
    n: [trip.cash, trip.tips, trip.carried, trip.missed, R1(trip.comfort), trip.silk || 0, trip.silkBest || 0, trip.crashes || 0, trip.wish.asked, trip.wish.kept, trip.desk?.best || 0, trip.rest ?? 1, trip.dodged || 0], aboard: trip.aboard.map(one), wait: L.stops.map(s => s.wait.map(one)) };
}
export const fresh = k => !!k && k.line && Date.now() - k.at < OLD && Array.isArray(k.aboard);
// puts the kept state into a new trip on the same line
export function back(k, trip) {
  const man = ([to, look, pupil, wishes, voice, owner]) => ({ id: Math.random(), to, look, pupil: !!pupil, wishes: !!wishes, ...(voice ? { voice } : {}), ...(owner ? { owner: true } : {}) }), F = trip.flow, S = trip.line.stops;
  F.people.length = 0; S.forEach((s, i) => { s.wait = (k.wait[i] || []).map(man); F.wait(s); });
  for (const a of k.aboard.slice(0, trip.seats)) { const p = man(a), q = F.pick(p); if (!q) break; q.p = p; p.seat = q; p.n = ++F.count; p.does = 'sits'; p.way = []; p.paid = 9; p.stop = S[0]; p.b = { bus: true, x: q.x, y: .48, z: q.z, yaw: 0, phase: p.look * 6, swing: 0, sit: 1, v: 0, lean: 0 }; F.people.push(p); trip.aboard.push(p); }
  trip.next = Math.min(k.next, S.length - 1); trip.s = k.s; trip.t = k.t; if (k.served) trip.served = trip.stop; const n = k.n; Object.assign(trip, { cash: n[0], tips: n[1], carried: n[2], missed: n[3], comfort: n[4], silk: n[5], silkBest: n[6], crashes: n[7], rest: n[11], dodged: n[12] || 0 }); trip.wish.asked = n[8]; trip.wish.kept = n[9];
  return trip;
}
