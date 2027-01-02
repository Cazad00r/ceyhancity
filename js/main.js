// Starts everything and runs the loop. Physics runs once per drawn frame, or more often when a frame is long,
// so that motion is equally smooth on 60 Hz and 120 Hz screens. No step is longer than 1/60 s.
import * as T from '../vendor/three.module.min.js';
import { load, W, nearestNode, hillAt, buildingAt, groundAt, hoodAt, hyp } from './world.js';
import { squeezer, swap, PACKED } from './squeeze.js';
import { City } from './city.js';
import { Field } from './field.js'; import { breathe, through } from './breathe.js'; import { Look, U } from './look.js';
import { Vehicle } from './vehicle.js';
import { StopView, medal } from './busmodel.js';
import { Bus, RADIO, MIRROR } from './busbody.js';
import { Weather } from './weather.js';
import { FLEET, carOf } from './fleet.js';
import { bindSpeed } from './speed.js';
import { NEWS, news } from './news.js';
import { LINES, buildLine, Trip, pointAt } from './line.js';
import { Controls, driveSettings } from './controls.js';
import { Hud } from './hud.js';
import { Desk } from './change.js';
import { Till } from './till.js';
import { sign, purse, rows, stars, job, leads } from './panels.js';
import { CityMap } from './map.js';
import { Pace } from './pace.js'; import { Tea } from './tea.js'; import { First } from './first.js'; import { Lost } from './lost.js'; import { Photo } from './photo.js';
import { values, pixels, bind, FRESH } from './settings.js';
import { Economy, UPGRADES } from './economy.js';
import { Sound, STREET } from './sound.js'; import { callers } from './life.js'; import { MENU, OWN } from './radio.js'; import { Talk, CAST } from './talk.js'; import { Moods } from './mood.js'; import { PACK, VOICED } from './voices.js'; import { look as looks } from './people.js';
import { Traffic, prepareTraffic, LEVELS } from './traffic.js';
import { Puffs } from './puff.js'; import { Bumps } from './bumps.js';
import { keep, fresh, back as goOn } from './keep.js';
import { FarTraffic, beside } from './trafficfar.js';
import { TrafficView } from './trafficview.js';

const $ = s => document.querySelector(s), touch = matchMedia('(pointer:coarse)').matches;
const KEY = 'ceyhan-dolmus', save = { total: 0, trips: 0, auto: true, sound: true, car: 'dolmus', traffic: 'normal', time: 'gunduz', sky: 'degisken', change: 'ben', music: true, voices: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode */ }
save.gfx = { ...FRESH(), ...save.gfx }; save.gfx.since ??= Date.now(); if (Date.now() - save.gfx.since > 2592e5) Object.assign(save.gfx, { since: Date.now(), bad: -1 });   // what the phone could not hold is tried again after three days, one rung at a time and only at a stop. Not after every update: that made the first minutes of each new version stutter (iPhone 13, 0.31)
 delete save.quality; const gfx = save.gfx, known = save.trips > 0 || save.total > 0 || 'seen' in save || !!save.fuel;
const eco = new Economy(save);
let trip = null, keepT = 0, live = false; const store = () => { if (live) save.trip = keep(trip, v, title, weather.clock, weather.wet, weather.rain); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
document.body.classList.toggle('touch', touch);

// The page must not be mixed with the picture (alpha), and the screen's own picture needs no depth: everything is drawn into look.js's picture first.
const can = (() => { const g = document.createElement('canvas').getContext('webgl2'), ok = !!g && !!(g.getExtension('EXT_color_buffer_half_float') || g.getExtension('EXT_color_buffer_float')); g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok; })();
const context = $('#view').getContext('webgl2', { alpha: false, depth: !can, stencil: !can, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }) || undefined, renderer = new T.WebGLRenderer({ canvas: $('#view'), context, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .12, 6000); cam.layers.enable(2);
const look = new Look(renderer, scene), weather = new Weather(scene, look);

const v = new Vehicle(), hud = new Hud(), sound = new Sound(); let city, traffic, cars, bus, stops, map, ctl, puffs, lines = {}, mode = 'chase', running = false, last = 0, clock = 0, wetT = 0, revArm = true;
sound.on = save.sound; sound.music = save.music; sound.voices = save.voices; const talk = new Talk(Math.random, VOICED, save.past ??= {}); let gearWas = 0, spWas = 0; sound.id = carOf(save.car).id; v.auto = save.auto; v.spec = carOf(save.car); save.car = v.spec.id;

// The canvas always has the full resolution of the screen and is only touched when the window changes, because resizing it
// empties it. How much is really drawn (pace.js) changes behind it, so the player never sees a black frame.
const pace = new Pace(() => { gfx.step = pace.rung; gfx.bad = pace.bad; fit(); if (pace.low) hud.say('Telefon düşük güç modunda görünüyor. 60 kare için kapatabilirsin', 7); });
let box = [0, 0, 0], asked = false;
function fit() { const q = values(gfx, pace.level); if (city) Object.assign(city.opt, { view: q.view, trees: q.trees, grass: q.grass, shadow: q.shadow }); look.quality(q); MIRROR.on = !!q.mirror; const p = pixels(gfx, q, pace.scale); look.size(box[0] * p.screen * p.part, box[1] * p.screen * p.part, p.part); }
function size() {
  const w = $('#view').clientWidth, h = $('#view').clientHeight, q = values(gfx, pace.level), { screen } = pixels(gfx, q, 1); asked = false; if (!w || !h) return;
  if (box[0] !== w || box[1] !== h || box[2] !== screen) { if (ctl && (box[0] > box[1]) !== (w > h)) { ctl.release(); eye = null; } box = [w, h, screen]; renderer.setPixelRatio(screen); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); pace.rest(); hud.refit(); } fit(); still = 12; if (!$('#garage').hidden) parts();
}
function graphics(fresh) { pace.target = gfx.fps; if (fresh) gfx.bad = pace.bad = -1; if (!going() || fresh) gfx.slim = !fresh && gfx.step >= 3; gfx.full = gfx.preset === 'ultra' && !(gfx.bad > 0) && gfx.step === 0; { const q = values(gfx); pace.top = pixels(gfx, q, 1).part > .97 ? 1 : 0; } if (fresh) pace.reset(1); const q = values(gfx, pace.level); look.quality(q); size(); }
for (const e of ['resize', 'orientationchange', 'pageshow']) addEventListener(e, () => { asked = true; setTimeout(() => asked = true, 350); }); new ResizeObserver(() => asked = true).observe($('#view'));   // iOS tells half-turned sizes while the phone rotates, so the canvas itself is measured
// The phone may take the graphics memory away (another app, a long pause). three.js rebuilds everything when it comes back; if it does not, start again.
let gone = 0; const view = $('#view');
view.addEventListener('webglcontextlost', e => { e.preventDefault(); if (gone === 0) { gone = 1; $('#lost').hidden = false; v.horn = false; store(); wait(); } });
view.addEventListener('webglcontextrestored', () => { gone = 0; $('#lost').hidden = true; look.size(0, 0); pace.reset(pace.rung + 1); look.quality(values(gfx, pace.level)); renderer.shadowMap.needsUpdate = true; fit(); for (const s of look.sets) s.again?.(); still = 30; last = performance.now(); });
function wait(t = 0) { setTimeout(() => { if (!gone) return; if (document.hidden) return wait(t); if (t >= 5) location.reload(); else wait(t + 1); }, 1000); }

// ---------- placing the bus ----------
function putOnRoad(x, z) {
  const n = nearestNode(x, z, true), e = W.adj.get(n)[0], x0 = W.nx[n], z0 = W.nz[n], dx = (W.nx[e.to] - x0) / e.L, dz = (W.nz[e.to] - z0) / e.L, o = e.r.one ? 0 : Math.max(0, e.r.w / 2 - 1.6);
  v.reset(x0 + dx * Math.min(4, e.L / 2) - dz * o, z0 + dz * Math.min(4, e.L / 2) + dx * o, Math.atan2(-dx, -dz)); snap();
}
function snap(lim) { city.update(v.x, v.z, true, lim); traffic.fill(v); eye = null; }
function rescue() { if (trip) { const p = pointAt(trip.line, trip.s), g = groundAt(p.x, p.z, 1), o = g.road && !g.road.one ? Math.max(0, g.road.w / 2 - 1.6) : 0; v.reset(p.x - p.dz * o, p.z + p.dx * o, Math.atan2(-p.dx, -p.dz)); snap(); } else putOnRoad(v.x, v.z); hud.say('Araç yola geri kondu'); }

// ---------- choosing a vehicle ----------
let title = 'SERBEST', shown = '', still = 0;   // what the vehicle's sign says; still: see POSE
function choose(id) {
  const c = carOf(id); if (c === v.spec) return true; if (trip && !trip.done && trip.aboard.length) { hud.say('Araç yolcu varken değişmez'); return false; }
  const used = bus.used; v.spec = c; save.car = c.id; sound.vehicle(c.id); bus.dispose(); bus = new Bus(c); bus.used = used; scene.add(bus.g); bus.board(shown = title); still = 20; if (trip) { trip.seats = c.seats; trip.flow.vehicle(c, bus.k.seats); stops.clear(); } eye = null; store(); return true;
}
// ---------- trips ----------
function getLine(def, back) { const k = def.id + (back ? 'b' : ''); return lines[k] || (lines[k] = buildLine(def, back)); }
function start(def, back = false) {
  delete lines[def.id + (back ? 'b' : '')]; const line = getLine(def, back); if (!line) return hud.say('Bu hat geliştiriliyor');
  const s = line.stops[0], p = pointAt(line, Math.max(1, s.s - 24)), o = Math.max(0, (groundAt(p.x, p.z, 1).road?.w || 5) / 2 - 1.5); v.reset(p.x - p.dz * o, p.z + p.dx * o, Math.atan2(-p.dx, -p.dz));
  live = true; hud.later = null; trip = new Trip(line, event, v.spec, bus.k.seats); trip.desk = till.desk = new Desk(); talk.begin(); { const rest = tea.use(); trip.soft = eco.softness * rest; trip.rest = rest; } trip.s = Math.max(0, s.s - 24); lost.begin(trip); stops.show(line); stops.target(s); bus.board(title = def.name.split(' – ').at(back ? 0 : -1).toLocaleUpperCase('tr')); snap(); play(); hud.say(trip.rest < 1 ? `Çay iyi geldi, yolcular daha rahat. ${s.name} durağına yanaş` : first.on && !save.trips ? `Hoş geldin kaptan! Yolcular ileride, ${s.name} durağında` : `${s.name} durağına yanaş, dur ve kapıyı aç`, first.on ? 3.5 : 6);
}
// goes on with the trip that was cut off; false when that is not possible
function resume() {
  const k = save.trip, def = fresh(k) && LINES.find(d => d.id === k.line); if (!def) return false; if (v.spec.id !== k.car && !choose(k.car)) return false; const line = getLine(def, !!k.back); if (!line || line.stops.length !== k.wait.length) return false; /* an update may have moved the line to other streets */ { const q = pointAt(line, k.s); if (k.len ? Math.abs(k.len - line.length) > 2 : Math.hypot(q.x - k.x, q.z - k.z) > 30) return false; }
  v.reset(k.x, k.z, k.yaw); hud.later = null; trip = new Trip(line, event, v.spec, bus.k.seats); trip.desk = till.desk = new Desk(); trip.desk.best = k.n[10]; goOn(k, trip); trip.soft = eco.softness * trip.rest; talk.begin(); lost.at = null; { const o = trip.line.stops.find(s => s.wait.some(p => p.owner)); if (o) lost.at = o; }
  stops.show(line); stops.target(trip.stop); bus.board(title = k.title); weather.set(save.sky, true); live = true; weather.clock = k.clock; weather.rain = k.rain ?? weather.want(); weather.wet = Math.max(k.wet, weather.rain); weather.look.weather(weather.rain); U.uWet.value = weather.wet; bus.used = true; snap(); play(); const n = trip.aboard.length; hud.say(`Kaldığın yerden: ${n ? `${n} yolcunla ` : ''}${trip.stop.name} durağına devam`, 6); return true;
}
function free(x = 190, z = 240) { live = true; trip = till.desk = null; lost.at = null; if (lost.sign) lost.sign.visible = false; stops.show(getLine(LINES[0])); stops.target(null); bus.board(title = 'SERBEST'); putOnRoad(x, z); play(); }
// the cash desk: runs beside everything else. Driving off settles what is still open; upright it lies over the pedals, so closing the door puts it away
const till = new Till({ sound: k => sound.money(k), paid: o => { hear(o.kind === 'right' && o.tip >= 500 ? 'tip' : o.kind === 'much' ? '' : o.kind); trip.tips += o.tip / 100; if (o.kind === 'much') trip.cash = Math.max(0, trip.cash - o.by / 100); if (o.kind === 'short' || o.kind === 'late') trip.comfort = Math.max(0, trip.comfort - (o.kind === 'late' ? 2 : 1)); } });
function desk(dt) { const d = trip.desk; if (d.now && v.kmh > 5) { const n = d.settle(); if (n) hud.say(n > 1 ? `${n} ödemenin üstünü yolda verdin` : 'Para üstünü yolda verdin'); } till.step(dt); }
// what the people say (talk.js): who is there, what is going on, and the line that is due
const farEnd = /hastane/i; let tones = {};
// everybody aboard gets another voice, and every person a slightly different one each time (tone), so that it is never quite the same people
function voice(p) { if (p.voice) return p.voice; const on = (trip?.aboard || []).filter(q => q !== p && q.voice).map(q => q.voice), x = talk.voice(looks(p.look), on); tones[x] = 1 + (Math.random() - .5) * (on.includes(x) ? .16 : .07); return p.voice = x; }
const facts = off => ({ off, hospital: !!trip && farEnd.test(title.toLocaleLowerCase('tr')), night: U.uNight.value > .5, rain: weather.rain > .2, radio: sound.radio.on });
function hear(on, who = trip?.aboard, off = false) { return !!(on && who?.length && running && save.voices && talk.any) && talk.hear(on, who.map(voice), facts(off)); }
let stood = 0, lifeT = 0, nextLife = 20 + Math.random() * 50, lastEzan = -1e9, lastCall = ''; const EAR = { x: 0, z: 0, fx: 0, fz: -1 }, ahead3 = new T.Vector3();
// the sounds of the neighbourhood: birds and streets by day, crickets at night, cicadas in the heat; now and then, while you drive around, a melon seller, a wedding
// or, from the minaret of the nearest mosque, the call to prayer. Each comes from its place in the street
function around(dt) {
  cam.getWorldDirection(ahead3); EAR.x = cam.position.x; EAR.z = cam.position.z; EAR.fx = ahead3.x; EAR.fz = ahead3.z; sound.hear(EAR);
  if ((lifeT += dt) < .5) return; nextLife -= lifeT; lifeT = 0; const n = U.uNight.value, wet = weather.rain, calm = 1 - Math.min(1, v.kmh / 60) * .6; sound.around((1 - n * .6) * calm * (1 - wet * .5), n * calm * (1 - wet), (1 - n) * calm * (1 - Math.min(1, wet * 2)));
  if (nextLife > 0) return; nextLife = 6; if (talk.now || talk.wait) return; const what = calling(n, wet); if (!what || !sound.street(...what)) return; [lastCall] = what; if (lastCall === 'ezan') lastEzan = clock; nextLife = STREET[lastCall][2] + 35 + Math.random() * 120;
}
const closest = (l, r) => { let best = null; for (const q of l) { const d = Math.hypot(q.x - v.x, q.z - v.z); if (d < r) { r = d; best = q; } } return best; };
function calling(night, wet) {
  const m = clock - lastEzan > 600 && closest(W.buildings.filter(b => b.k === 'mosque'), 430); if (m) return ['ezan', m.call || { x: m.x, z: m.z }]; if (wet > .2) return null;
  const all = callers(), k = night > .5 || lastCall === 'karpuz' && Math.random() < .6 ? 'davul' : 'karpuz', own = closest(all[k], k === 'davul' ? 260 : 130); if (own) return [k, own]; if (k === 'karpuz' && night > .5) return null;
  // somebody with a cart a street away walks on slowly; the drums stay where they are
  for (let i = 0; i < 24; i++) { const a = Math.random() * 6.283, d = k === 'karpuz' ? 45 + Math.random() * 60 : 110 + Math.random() * 110, x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d; if (!buildingAt(x, z) && groundAt(x, z, 1).road) return [k, { x, z, vx: k === 'karpuz' ? Math.cos(a) * .9 : 0, vz: k === 'karpuz' ? -Math.sin(a) * .9 : 0 }]; } return null;
}
const moods = new Moods(), bumps = new Bumps((k, a) => {
  if (k === 'thud') return sound.thud(a); if (k === 'shake') moods.fright(trip.flow.people); const up = n => trip.comfort = Math.min(100, trip.comfort + n);
  if (k === 'shake') { up(-1); hear('rough'); hud.say(a === 'kasis' ? 'Kasise hızlı girdin, yolcular zıpladı' : 'Çukura hızlı girdin, yolcular sarsıldı', 3, 'bad'); }
  else if (k === 'gentle') { up(1); hud.say('Kasiste yavaşladın, yolcular memnun', 3, 'good'); }
  else { up(.5); trip.dodged = (trip.dodged || 0) + 1; if (trip.dodged % 4 === 1) hud.say('Çukurun yanından süzüldün, kimse sarsılmadı', 3, 'good'); }
});
function chatter(dt) {
  if (!talk.any) return; if (trip && !trip.done && trip.aboard.length) {
    const s = trip.stop, n = trip.aboard.filter(p => p.to === s.i); if (n.length && trip.asked !== s.i && trip.distance < 170 && trip.distance > 45 && v.kmh > 12) { trip.asked = s.i; hear('ask', n); }
    if (Math.abs(v.acc) > 5.2 || Math.abs(v.lat) > 4.4) hear('rough'); stood = trip.ready && v.doorOpen ? stood + dt : 0; if (stood > 14) { stood = 0; hear('dawdle'); }
    if (weather.rain > .5) hear('rain'); if (running && save.voices && trip.distance > 120 && !v.doorOpen && !trip.at && !trip.wish.now && !sound.outside) talk.chat(trip.aboard.map(voice), facts());
  }
  const l = talk.step(dt); if (l) sound.say(l.file, s => { talk.talking(s); if (s) { store(); hud.say(`${CAST[l.who].name}: ${l.text}`, s + .8, 'info'); } }, tones[l.who]);
}
// "Müsait bir yerde": the words on the screen when there is no recording of them
const WISH = { old: ['Evladım, müsait bir yerde iniver beni.', 'Yavrum, müsait bir yerde inecek var.', 'Evladım şurada, müsait bir yerde...'], young: ['Kaptan, müsait bir yerde inebilir miyim?', 'Müsait bir yerde inecek var kaptan!', 'Abi müsait bir yerde alalım.', 'Ustam, müsait bir yerde lütfen.'], stop: ['Kaptan, durakta inecek var!', 'İlk durakta alalım kaptan.'], thanks: ['Eyvallah kaptan, tam yerinde.', 'Allah razı olsun evladım.', 'Ellerine sağlık kaptan.'], no: ['Neyse kaptan, durakta inerim.', 'Geçtik be kaptan, yürürüz artık.'] };
function mutter(l, p) { p.mumble = 1.7; const n = CAST[voice(p)].name, old = /Dede|Amca|Teyze|Nine/.test(n); if (l === 'wish') l = WISH[old ? 'old' : 'young']; hud.say(`${n}: ${l[Math.floor(Math.random() * l.length)]}`, 4.5, 'info'); }
function wish(k, a) {
  if (k === 'wished') { if (a.why) a.p.sulk = 8; else moods.glad(a.p, 8); } else if (k === 'unwished') { a.sulk = 12; a.glad = 0; }
  if (k === 'wish') { trip.asked = trip.stop.i; if (!hear('ask', [a.p], a.off)) mutter(a.off ? 'wish' : WISH.stop, a.p); if (a.off && !save.wishTip) { save.wishTip = 1; hud.later = ['Sağa yanaş, yeşil yanınca dur ve kapıyı aç. İstersen durağa devam et', 7, 'info']; } }
  else if (k === 'unwished') { if (!hear('grumble', [a])) mutter(WISH.no, a); }
  else if (a.why) hud.say(a.why === 'Sağa yanaş' ? 'Yol ortasında indirdin, tehlikeli!' : `${a.why}: burada indirmek tehlikeli!`, 3.5, 'bad'); else if (!hear('thanks', [a.p])) mutter(WISH.thanks, a.p);
}
function event(k, a) {
  if (k === 'wish' || k === 'wished' || k === 'unwished') return wish(k, a);
  if (k === 'crash' || k === 'scare') moods.fright(trip?.flow.people || [], k === 'crash' ? 1 : .6); else if (k === 'off') moods.glad(a, 6); else if (k === 'silk' && a && a % 3 === 0) trip.aboard.forEach(p => moods.glad(p, 3));
  if (k === 'on') hear(a.pupil && Math.random() < .5 ? 'pupil' : Math.random() < .3 ? 'pay' : 'on', [a]); else if (k === 'off') hear('off', [a]); else if (k === 'crash' || k === 'missed') hear(k);
  if (k === 'on' && a.owner) { const q = lost.met(a); if (q) { trip.tips += q.tip; trip.found = q.thing; trip.comfort = Math.min(100, trip.comfort + 3); sound.money('right'); hud.later = null; hud.say(`${CAST[voice(a)].name}: ${q.thing.thanks} +${q.tip} TL`, 5.5, 'good'); store(); } }
  if (k === 'on') { if (trip.line.def.kind !== 'servis' && !(save.change === 'ben' && trip.desk.add(a.pupil))) sound.cash(); }
  else if (k === 'crash') { eco.crash(a); sound.crash(a); navigator.vibrate?.(Math.min(90, 20 + a * 10)); hud.say('Dikkat, çarptın!'); }
  else if (k === 'honk') sound.honk(a);
  else if (k === 'scare') { hud.say('Yayaya dikkat!'); trip?.scare(); }
  else if (k === 'red') { hud.say('Kırmızı ışıkta geçtin!'); trip?.scare(); }
  else if (k === 'silk') { if (a && a % 3 === 0) { const t = Math.min(30, 5 + a / 3 * 5); trip.tips += t; sound.money('right'); hud.say(`Yağ gibi durdun, üst üste ${a}. Yolcular memnun, +${t} TL`, 4, 'good'); } else if (a) hud.say(a > 1 ? `Yağ gibi durdun, üst üste ${a}` : 'Yağ gibi durdun', 2.2, 'good'); }
  else if (k === 'missed') hud.say(`${a.name} durağını kaçırdın`);
  else if (k === 'next') { stops.target(a); const q = lost.at === a && lost.thing; hud.say(q ? `Sıradaki durak: ${a.name}. ${q.of} sahibi orada bekliyor` : `Sıradaki durak: ${a.name}`, q ? 5 : undefined); }
  else if (k === 'done') { a.prize = eco.trip(a); a.lost = lost.end(a); store(); stops.target(null); setTimeout(() => trip === a && result(a), 900); }
}
const lost = new Lost(scene, save), first = new First(save), photo = new Photo($('#view'), { draw: () => { last = performance.now(); frame(last); }, time: t => look.set(t), back: () => menu(), clear: o => { let n = 0; for (let k = 2; k < 11; k += .7) { const x = v.x + Math.sin(v.yaw + o) * k, z = v.z + Math.cos(v.yaw + o) * k; if (buildingAt(x, z)) n += 3; if (W.trunk.at(x, z).some(t => Math.hypot(t[0] - x, t[1] - z) < 2.2)) n++; } return n; }, dirty: () => { still = Math.max(still, 3); wake(); }, plate: () => [trip ? trip.line.def.name : 'Müsait Bir Yerde', `${hoodAt(v.x, v.z)}, Ceyhan${trip ? '  ·  Müsait Bir Yerde' : ''}`] });
const tea = new Tea($('#tea'), $('#rTea'));
function result(t) {
  $('#rTitle').replaceChildren(t.line.def.name.split(' – ').join(', '), Object.assign(document.createElement('small'), { textContent: `${Math.floor(t.t / 60)} dk ${Math.floor(t.t % 60)} sn` })); stars(t);
  rows('#rRows', [['Taşınan yolcu', t.carried], ['Bilet', tl(t.cash)], ...(t.tips ? [['Bahşiş', `${tl(t.tips)}${t.desk.best > 1 ? `, seri ${t.desk.best}` : ''}`]] : []), ...(t.wish.asked ? [['Müsait bir yerde', `${t.wish.kept}/${t.wish.asked}`]] : []), ...(t.lost ? [['Koltukta unutulan', t.lost.name]] : t.found ? [['Sahibine ulaşan', t.found.name]] : []), ...(t.silkBest ? [['Yağ gibi duruş', `seri ${t.silkBest}`]] : []), ...(t.dodged ? [['Yanından geçilen çukur', t.dodged]] : []), ['Kaçan yolcu', t.missed], ['Konfor primi', `${t.bonus} TL`], ['Konfor', `%${Math.round(t.comfort)}`], ...(t.prize ? [['Günün görevi', `${t.prize} TL`]] : []), ['Toplam para', tl(save.total)]]);
  const back = $('#rBack'), serv = t.line.def.kind === 'servis'; back.textContent = serv ? 'Tekrar sür' : 'Dönüş seferine çık'; back.onclick = () => start(t.line.def, serv ? false : !t.line.back); tea.offer(); sheet('result');
}

// ---------- screens ----------
// Behind a menu stands one still picture of the vehicle in the evening. It is drawn a few times until everything is loaded, then
// nothing is drawn any more until something changes (still counts the pictures left). [camera, aim] in metres from the vehicle, angle
const POSE = { menu: [3.2, .75, -7.5, -.2, 1.75, 0, 46], garage: [5.6, 1.5, -6.6, .3, .95, -.3, 42], result: [5.5, 1.4, 5.5, -1, 1.5, -.5, 48], settings: [-1.2, 3.5, 11, -6.4, .8, -4, 52] }, PV = new T.Vector3(), PQ = new T.Vector3();
let disc = null, stage = null, side = 1, wide = 1, signs = [], turn = 0;
function sheet(id) {
  for (const s of document.querySelectorAll('.sheet')) s.hidden = s.id !== id; running = !id; document.body.classList.toggle('playing', running); if (!running) { v.horn = false; ctl?.release(); talk.hush(); sound.rest(true); }
  const was = stage; stage = running ? null : id in POSE ? id : id === 'photo' ? 'photo' : id === 'speed' ? 'settings' : 'menu'; still = 24; if (stage && stage !== was && stage !== 'photo') { let best = 1e9; for (const [q, w] of stage === 'settings' ? [[1, 1], [-1, 1]] : [[1, 1], [-1, 1], [1, .45], [-1, .45]]) { const n = hidden(stage, q, w); if (n < best) { best = n; side = q; wide = w; } } } $('#garage').classList.toggle('flip', side < 0); if (stage === 'garage') { if (!disc) scene.add(disc = medal()); disc.position.set(v.x, v.y + .05, v.z); } if (disc) disc.visible = stage === 'garage';
  const light = stage === 'photo' ? look.time : running || stage === 'settings' ? save.time : 'aksam'; if (look.time !== light) look.set(light); wake();
}
function spot(x, y, z, out) { const c = Math.cos(v.yaw), s = Math.sin(v.yaw); return out.set(v.x + x * c + z * s, v.y + y, v.z - x * s + z * c); }
// how much stands between the camera and the vehicle on this side; a house counts most. The narrow view (w) keeps to the lane
function hidden(id, s, w) { const p = POSE[id]; let n = 0; for (let k = 0; k < .9; k += .2) for (const o of [-1.2, 0, 1.2]) { spot((p[0] * w * (1 - k) + o) * s, 0, p[2] * (1.3 - .3 * w) * (1 - k * .7), PV); if (buildingAt(PV.x, PV.z)) n += 3; if (W.trunk.at(PV.x, PV.z).some(t => Math.hypot(t[0] - PV.x, t[1] - PV.z) < (k < .5 ? 3.4 : 1.7))) n++; } return n; }
function pose(id) {
  const [x, y, z, a, b, c, f] = POSE[id], k = id === 'settings' ? 1 : v.spec.length / 6.6, tall = cam.aspect < 1.2; spot(x * side * k * wide, y, z * k * (1.3 - .3 * wide), cam.position); spot(a * side + (id === 'menu' && side < 0 && !tall ? .9 : 0), b - (tall && id !== 'settings' ? (id === 'menu' ? 2 : .95) + Math.max(0, Math.min(.9, (cam.aspect - .46) * 8)) : 0), c, PQ); cam.up.set(0, 1, 0); cam.lookAt(PQ); cam.near = .3; cam.fov = tall ? Math.min(88, 2 * Math.atan(Math.tan(f * Math.PI / 360) * 1.3 / cam.aspect) * 180 / Math.PI) : f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
function play() { look.rest(); sheet(null); if (shown !== title) bus.board(shown = title); sound.start(); last = performance.now(); pace.rest(); }
function menu() {
  if (!signs.length) { const all = LINES.map(def => ({ def, line: getLine(def) })); signs = [...all.filter(q => q.line), { free: true }, ...all.filter(q => !q.line)]; } purse(save, eco.today());
  turn = going() ? Math.max(0, signs.findIndex(q => trip ? q.def === trip.line.def : q.free)) : Math.min(turn, signs.length - 1); store(); sheet('menu'); turnSign(0);
}
const going = () => bus.used && (trip ? !trip.done && trip : { free: true });
function turnSign(d) { turn = (turn + d + signs.length) % signs.length; const s = sign(signs, turn, going()); signs.here = s.here; bus.board(shown = s.text); still = Math.max(still, 8); wake(); }
function ignite() { const q = signs[turn]; if (signs.here) return play(); bus.used = true; if (q.free) free(); else if (q.line) start(q.def); }
// where the jobs of the garage sit on the vehicle
function parts() {
  pose('garage'); const c = v.spec, zf = c.axle - c.base / 2, zr = c.axle + c.base / 2, at = (x, y, z) => { spot(x * side, y, z, PV).project(cam); return [(PV.x + 1) / 2 * innerWidth, (1 - PV.y) / 2 * innerHeight]; };
  leads([at(1, 1.35, zr - .9), at(1.02, .72, zr - .75), at(1.02, .5, zr - 1.15), at(.25, 1.1, -c.length / 2 + .2), at(1.02, .5, zf + .1)]);
}
const tl = n => `${n.toLocaleString('tr')} TL`;
function garage() {
  const f = eco.fuelOffer(), r = eco.repairOffer(), row = (name, text, price, ok, act, level) => job(name, text, price, ok, () => { act(); store(); if (trip) trip.soft = eco.softness * (trip.rest || 1); garage(); }, level);
  $('#gMoney').textContent = tl(save.total); $('#gList').replaceChildren(
    row('Tamir et', `Araç durumu %${Math.floor(save.health)}`, r.need < 1 ? 'Bakımlı' : r.cost ? tl(r.cost) : 'Para yetmiyor', r.need >= 1 && r.cost > 0, () => eco.repair()),
    row('Yakıt al', `${Math.round(save.fuel)}/${eco.tank} litre`, f.need < .5 ? 'Depo dolu' : f.cost ? tl(f.cost) : 'Para yetmiyor', f.need >= .5 && f.cost > 0, () => eco.refuel()),
    ...['depo', 'motor', 'susp'].map(id => UPGRADES.find(u => u.id === id)).map(u => { const c = eco.upgradeCost(u); return row(u.name, u.text, c === null ? 'En üst' : tl(c), c !== null && c <= save.total, () => eco.upgrade(u), save.up[u.id]); }));
  $('#carName').textContent = v.spec.name; $('#carText').textContent = v.spec.text; $('#soon').hidden = true; $('#garage').classList.remove('locked'); at = FLEET.indexOf(v.spec); if ($('#garage').hidden) sheet('garage'); parts();
}
// the other vehicles are only a picture with a lock for now (fleet.js, soon)
let at = 0; function change(d) {
  at = (at + d + FLEET.length) % FLEET.length; const c = FLEET[at]; if (!c.soon) { $('#gNote').textContent = choose(c.id) ? '' : 'Araçta yolcu var. Önce seferi bitir.'; return garage(); }
  $('#gNote').textContent = ''; $('#soon img').src = `icons/${c.id}.webp`; $('#soon').hidden = false; $('#garage').classList.add('locked'); $('#carName').textContent = c.name; $('#carText').textContent = c.text;
}
const press = k => {
  if (k === 'menu') return running ? menu() : going() && play(); if (k === 'map') return running ? (sheet('map'), map.open(v, trip)) : !$('#map').hidden && $('#mapx').onclick(); if (!running) return;
  if (k === 'door') { if (!v.doorOpen && v.kmh > 4) return hud.say('Kapı hareket halindeyken açılmaz'); if (v.doorOpen && trip && (trip.flow.doorway || trip.flow.leaving)) return hud.say(trip.flow.doorway ? 'Kapıda yolcu var, biraz bekle' : 'Yolcu iniyor, biraz bekle'); v.doorOpen = !v.doorOpen; sound.door(v.doorOpen); if (!v.doorOpen && innerHeight > innerWidth) till.away = true; }
  else if (k === 'hand') { v.hand = !v.hand; sound.hand(); } else if (k === 'lights') v.lights = !v.lights; else if (k === 'wipers') v.wipers = !v.wipers; else if (k === 'hazard') v.hazard = !v.hazard;
  else if (k === 'left') v.signal = v.signal < 0 ? 0 : -1; else if (k === 'right') v.signal = v.signal > 0 ? 0 : 1; else if (k === 'camera') { setView((VIEWS.indexOf(seen()) + 1) % VIEWS.length); hud.say(`Kamera: ${seen().name}` + (save.camTip ? '' : '. Sürükle, bıraktığın yerde kalır. İki kez dokun, ortalanır'), save.camTip ? 1.8 : 5); save.camTip = 1; store(); } else if (k === 'centre') { Object.assign(ctl.look, { x: seen().x || 0, y: 0, z: 1 }); store(); } else if (k === 'seen') store(); else if (k === 'rescue') rescue(); else if (k === 'up') shift(1); else if (k === 'down') shift(-1);
};
function shift(d) { if (v.auto) { gear(d < 0 ? 'R' : 1); } else v.shift(d); }
function gear(g) { if (!running) return; if (v.auto) g = g === 'R' ? 'R' : g === 0 ? 0 : v.gear === 'R' || v.gear === 0 ? 1 : v.gear; const r = v.setGear(g); if (r === false) hud.say(`${g === 'R' ? 'Geri' : 'İleri'} vites${v.auto ? ` (${g === 'R' ? 'R' : 'D'})` : ''} için önce dur`); }

// ---------- camera ----------
// The views of the camera button. p: metres behind the vehicle, h: height, x: angle to the side it starts with, ahead: metres in front of the vehicle it looks at.
// From behind it looks well past the vehicle, so that the vehicle stands low in the picture and the road fills the middle; seen from the side or the front it looks at the vehicle itself.
// Every view keeps the angle and distance the player gave it (save.cams), until two quick taps put it back.
const VIEWS = [{ id: 'takip', name: 'takip', p: 11.5, h: 4.9, ahead: 9 }, { id: 'genis', name: 'geniş', p: 18, h: 8, ahead: 10 }, { id: 'ust', name: 'üstten', p: 12, h: 25, ahead: 7 }, { id: 'yan', name: 'yandan, serbest', p: 11, h: 3.2, x: .95, ahead: 1 }, { id: 'kabin', name: 'kabin' }];
function seen() { return VIEWS.find(q => q.id === save.cam) || VIEWS[0]; }
function setView(i) {
  const q = VIEWS[i], cabin = q.id === 'kabin', swap = cabin !== (mode === 'cabin'); save.cam = q.id; save.cams ||= {}; ctl.look = save.cams[q.id] ||= { x: q.x || 0, y: 0, z: 1 }; mode = cabin ? 'cabin' : 'chase';
  if (swap) { eye = null; document.body.classList.toggle('cabin', cabin); hud.refit(); }
}
const lens = [0, 0, 0];
const STILL = [.3, 150, 680, 0], CHASE = [.3, 150, 680, 3.6], CABIN = [.25, 110, 560, 0];   // depth of field: sharp from, blur starts, full blur (metres), leaves nearer than this give way
const HQ = new T.Quaternion(), HE = new T.Euler(0, 0, 0, 'YXZ'); let nightWas = false, eye = null, gaze = 0, rush = 0; const tgt = new T.Vector3(), want = new T.Vector3(), aim = new T.Vector3();
// upright screens: the angle that shows this much to each side (tangent of half the width), within limits
const tall = (w, a, b) => Math.max(a, Math.min(b, 2 * Math.atan(w / cam.aspect) * 180 / Math.PI));
// photo mode: round the vehicle, never inside a house or under the ground
function round() {
  const f = photo, s = Math.cos(f.up), o = v.yaw + f.a; PQ.set(v.x, v.y + f.high, v.z); let d = f.d; for (let k = 2.4; k <= f.d; k += .5) { const x = v.x + Math.sin(o) * s * k, z = v.z + Math.cos(o) * s * k, b = buildingAt(x, z); if (b && b.h + hillAt(b.x, b.z) > v.y + f.high + Math.sin(f.up) * k - .4) { d = Math.max(3, k - .8); break; } }
  cam.position.set(v.x + Math.sin(o) * s * d, v.y + f.high + Math.sin(f.up) * d, v.z + Math.cos(o) * s * d); cam.position.y = Math.max(cam.position.y, hillAt(cam.position.x, cam.position.z) + .35); cam.up.set(0, 1, 0); cam.lookAt(PQ); cam.near = .25; cam.fov = cam.aspect < 1 ? 62 : 44; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
// A parked car or the roof of a stop between the camera and the vehicle, or right in front of the lens: how much higher the camera has to be to look over it.
// It grows softly as the thing comes near, and the angle the player chose stays as it is.
function over(a, d, rise) {
  let up = 0; const s = Math.sin(a), c = Math.cos(a), S = (trip?.line.stops || []).filter(q => hyp(q.x - v.x, q.z - v.z) < d + 5);
  for (let k = 3.2; k < d + 1; k += .7) {
    const x = v.x + s * k, z = v.z + c * k, y = v.y + 1.1 + Math.max(0, rise * d - 1.1) * k / d, need = (top, l, r) => { if (l < r + 1.2) { const w = Math.min(1, (r + 1.2 - l) / 1.1); up = Math.max(up, (hillAt(x, z) + top + .4 - y) * Math.min(2, d / k) * w * w * (3 - 2 * w)); } };
    if (y - v.y < 2.5) for (const p of W.post.at(x, z)) if (p[2] === .86) need(1.8, hyp(p[0] - x, p[1] - z), 1); for (const q of S) need(2.8, hyp(q.x - x, q.z - z), 2.1);
  }
  return Math.min(3.2, up);
}
function camera(dt) {
  if (!running && stage) { lens[0] = 0; if (stage === 'photo') round(); else pose(stage); look.follow(v.x, v.y, v.z, 0, 0); const L2 = v.spec.length / 2; U.uHeadP.value.set(v.x + v.fx * L2, v.y + .9, v.z + v.fz * L2); U.uHeadD.value.set(v.fx, -.07, v.fz).normalize(); U.uHeadI.value = stage === 'settings' ? 0 : stage === 'photo' ? v.lights || U.uNight.value > .5 ? .12 + U.uNight.value * 1.5 : 0 : .6; return; }
  // the head looks a little into the bend before the body gets there, and the picture widens a little with speed. The angle the player chose stays as it is
  const L = ctl.look, e1 = 1 - Math.exp(-dt * 4.5); gaze += (Math.max(-.2, Math.min(.2, v.steer * .1 - v.turn * .22)) - gaze) * e1; rush += (Math.min(1, Math.max(0, v.kmh - 15) / 55) - rush) * (1 - Math.exp(-dt * 1.6));
  if (mode === 'cabin') {
    bus.body.updateWorldMatrix(true, false); const up = cam.aspect < 1, e = bus.k.eye, bow = Math.max(0, Math.min(1, (L.y - .1) / .7)) * (up ? .2 : .05) * Math.max(.5, Math.cos(L.x)); /* the head comes forward as it looks down */ cam.position.set(e[0] + (up ? .06 : 0) - v.lean * .3, e[1] + (up ? .05 : 0), e[2] + (up ? .06 : 0) - bow + v.nod * .3).applyMatrix4(bus.body.matrixWorld); L.x = Math.max(-2.6, Math.min(2.6, L.x)); cam.rotation.set(0, 0, 0);
    cam.quaternion.setFromRotationMatrix(bus.body.matrixWorld).multiply(HQ.setFromEuler(HE.set((up ? -.2 : -.315) - Math.min(L.y, 1 - .62 * Math.min(1, Math.max(0, Math.abs(L.x) - .8))) /* nobody can look down his own back */ * .8, -L.x - gaze - (up ? .2 : 0), 0))); cam.near = .12; cam.fov = Math.min(104, ((up ? tall(.56, 88, 102) : 66) + rush * 3) * Math.max(.6, Math.min(1.2, L.z)));   // upright: a wide view from a little further back, so that road, dashboard, hands and the inside mirror fit
  } else {
    const q = seen(), a = v.yaw - L.x, up = cam.aspect < 1, p = q.p * L.z * (up ? 1.13 : 1), h = Math.max(.6, q.h * (1 + L.y * (q.h > 12 ? .9 : 1.75)) * L.z); const on = 2.5 + (q.ahead - 2.5) * (up ? .62 : 1) * Math.max(0, Math.cos(L.x)) + rush * 2; tgt.set(v.x + v.fx * on, v.y + (up ? .9 : 1.1), v.z + v.fz * on); { const s = gaze * 5.5 * Math.max(0, Math.cos(L.x)); tgt.x -= v.fz * s; tgt.z += v.fx * s; } let d = p;
    for (let k = 3.5; k <= p; k += .8) { const X = v.x + Math.sin(a) * k, Z = v.z + Math.cos(a) * k, m = q.x ? k * .16 : 0, ox = Math.cos(a) * m, oz = -Math.sin(a) * m, b = buildingAt(X, Z) || m && (buildingAt(X + ox, Z + oz) || buildingAt(X - ox, Z - oz)); if (b && b.h + hillAt(b.x, b.z) > v.y + 1.5 + h * k / p) { d = Math.max(4, k - 1.2); break; } }
    want.set(v.x + Math.sin(a) * d, v.y + Math.max(1, q.h > 12 ? h : h * (d / p) ** .5) + (q.h > 12 ? 0 : over(a, d, h / p)), v.z + Math.cos(a) * d); want.y = Math.max(want.y, hillAt(want.x, want.z) + 1); if (!eye || eye.distanceToSquared(want) > 900) { eye = want.clone(); aim.copy(want); } else if (dt > 0) { const k = d < p ? 14 : 7, q = Math.exp(-dt * k), m = (1 - q) / (k * dt); eye.sub(aim).multiplyScalar(q).addScaledVector(aim, m).addScaledVector(want, 1 - m); aim.copy(want); }   // exact for a moving aim, so that uneven frames do not make the vehicle jump in the picture
    cam.position.copy(eye); cam.lookAt(tgt); cam.near = .6; cam.fov = (up ? tall(.36, 66, 78) : 56) + rush * (q.h > 12 ? 0 : 4);
  }
  // a blow shakes the picture for a moment
  if (v.shock > .02) { const k = v.shock * v.shock * (mode === 'cabin' ? .05 : .22), t = clock * 61; cam.position.x += Math.sin(t) * k; cam.position.y += Math.sin(t * 1.37 + 2) * k * .8; cam.rotateZ(Math.sin(t * .83 + 1) * k * .12); }
  if (cam.fov !== lens[0] || cam.near !== lens[1] || cam.aspect !== lens[2]) { lens[0] = cam.fov; lens[1] = cam.near; lens[2] = cam.aspect; cam.updateProjectionMatrix(); } const A = mode === 'cabin' ? 0 : ctl.look.x, ca = Math.cos(A), sa = Math.sin(A); look.follow(v.x, v.y, v.z, v.fx * ca + v.fz * -sa, v.fz * ca + v.fx * sa); const n = U.uNight.value, L2 = v.spec.length / 2; U.uHeadP.value.set(v.x + v.fx * L2, v.y + .9, v.z + v.fz * L2); U.uHeadD.value.set(v.fx, -.07 + v.dive, v.fz).normalize(); U.uHeadI.value = v.lights ? .12 + n * 1.5 : 0; if (n > .5 && !nightWas) v.lights = true; nightWas = n > .5;
}

// ---------- rain ----------
let told = false;
function rainy(dt) {
  weather.update(dt, v, cam, bus, running); v.slick = weather.wet; if (bus.screenRain.update(dt, v.wipers, Math.max(weather.rain, weather.wet * .6), mode === 'cabin') && running) sound.wipe(); sound.rain(running ? weather.rain : 0, mode === 'cabin'); sound.inside(mode === 'cabin'); if (running) around(dt);
  if (weather.rain > .2 && !told && running) { told = true; if (!v.wipers) hud.say('Yağmur başladı. Silecekleri aç, yol kaygan', 5); } else if (weather.rain < .02) told = false;
}

// ---------- loop ----------
function step(dt) {
  ctl.update(dt, v); const inp = { steer: ctl.steer, gas: ctl.gas, brake: ctl.brake };
  if (v.auto && !touch) { // keyboard: brake again at standstill to reverse, gas to go forward
    const b = ctl.down('KeyS', 'ArrowDown'); if (!b) revArm = v.kmh < 1; if (b && revArm && v.kmh < 1 && v.gear !== 'R') gear('R'); else if (v.gear === 'R' && ctl.down('KeyW', 'ArrowUp') && v.v > -1) gear(1);
    if (v.gear === 'R') { inp.gas = ctl.kb; inp.brake = ctl.kg; if (ctl.down('Space')) { inp.brake = 1; inp.gas = 0; } }
  }
  if (trip && (keepT += dt) > 4) { keepT = 0; store(); }   // the phone may close the game at any moment
  const o = v.signal, was = v.turned || 0; v.turned = Math.abs(v.steer) > .25 ? Math.sign(v.steer) : v.turned || 0; if (o && v.turned === o && Math.abs(v.steer) < .06) { v.signal = 0; v.turned = 0; } else if (!o) v.turned = 0;
  if (v.hand && inp.gas > .5 && v.gear && !v.warned) { hud.say('El freni çekili'); v.warned = true; } if (!v.hand) v.warned = false;
  if (v.doorOpen && inp.gas > .5 && !v.dw) { hud.say('Önce kapıyı kapat'); v.dw = true; } if (!v.doorOpen) v.dw = false;
  eco.step(dt, v, inp.gas); if (v.limp && !v.lw) hud.say('Yakıt bitti, yavaş gidebilirsin. Menüden garaja gir', 6); v.lw = v.limp;
  { const s = trip && !trip.done && trip.served !== trip.stop && trip.stop, a = s ? (s.px - v.x) * s.dx + (s.pz - v.z) * s.dz : 0; v.aim = a > 0 && a < 30 && Math.abs((v.x - s.px) * s.rx + (v.z - s.pz) * s.rz) < 4 ? a : 0; }
  v.step(dt, inp); bumps.step(dt, v, trip); if (trip) { trip.step(dt, v); desk(dt); } if (v.hit) { eco.crash(v.hit); sound.crash(v.hit); v.hit = 0; } traffic.flow = trip?.flow; if (trip) trip.flow.passers = traffic.walkers; traffic.step(dt, v);
  wetT = v.wet ? wetT + dt : 0; if (wetT > .8) { wetT = 0; rescue(); } if (v.edge && !v.ew) hud.say('Bu bölge geliştiriliyor'); v.ew = v.edge; return inp;
}
const DASH = [.3, 1.33, -2.42];   // where a forgotten thing rides
let skid = 0, jamT = 0, blinkWas = false, inp = { gas: 0, brake: 0 };
// The phone tells the time of a frame a little early or late although the screen shows all of them equally long. Followed to the letter, the road
// trembles; so the steps are evened out, and what is left over is given back in the next frames. Nothing is lost: the clock stays right.
let owed = 0, usual = 1 / 60;
function even(real) { if (!(real > 0) || real > .09) { owed = 0; return real; } usual += (real - usual) * .08; owed += real; const dt = Math.max(.002, usual + (owed - usual) * .2); owed -= dt; if (Math.abs(owed) > .05) { const o = dt + owed; owed = 0; return o; } return dt; }
export function frame(now) {
  if (gone) return; if (asked) size();
  const real = Math.max(0, (now - last) / 1000 || 0), dt = Math.min(.1, even(real)); last = now; clock += dt;
  if (running) { const n = Math.max(1, Math.ceil(dt * 60 - .1)); if (dt > .0005) for (let i = 0; i < n; i++) inp = step(dt / n); }
  const blink = clock % .8 < .4, sig = v.signal || v.hazard; if (running && sig && blink !== blinkWas) sound.tick(blink); blinkWas = blink;
  v.load = trip ? trip.aboard.length : 0; const inside = running && mode === 'cabin', lit = v.lights; if (!running && stage && stage !== 'settings' && (stage !== 'photo' || U.uNight.value > .5)) v.lights = true; bus.update(v, blink, inp.brake > .05, inside, dt); v.lights = lit; stops.update(trip, bus, v, cam.position, inside); lost.update(dt, bus, DASH, trip); cars.crowd.eye = cam.position; cars.bus = v; cars.update(traffic, blink); city.details.update(traffic.clock); camera(dt); rainy(dt); puffs.update(dt, v, cam, weather.wet, running, pace.level > 1); city.update(cam.position.x, cam.position.z); city.look(); sound.engine(v.rpm, running ? Math.min(1, v.thr * (v.shiftT > 0 ? .35 : .86 + Math.min(.14, v.load * .01) + Math.max(0, v.pitch) * 2)) : 0, v.horn, running, v.v);
  if (running) { if (v.gear !== gearWas) sound.gear(); const sp = Math.abs(v.v); if (sp < 2.2 && spWas >= 2.2 && inp.brake > .25) sound.brake(Math.min(1, .4 + inp.brake * .6)); spWas = sp; if (v.slide > .3 && sp > 6 && !v.off && now - skid > 420) { skid = now; sound.skid(Math.min(1, v.slide)); } } gearWas = v.gear;
  if (running) { hud.update(dt, v, trip, blink, save, eco.tank); till.draw(dt, !!trip && !trip.done && v.kmh < 5, !!trip?.at && v.doorOpen && !trip.ready); hud.screen(bus, mode === 'cabin', dt, v); } MIRROR.render(look, bus, inside, pace.level > 1 ? 5 : pace.level ? 4 : 2, weather.list, cam); look.render(cam, dt, inside ? CABIN : running ? CHASE : STILL);
  if (running) { const jam = inp.gas > .4 && v.kmh < 1 && v.gear && !v.hand && !v.doorOpen && !v.limp; jamT = jam ? jamT + dt : v.off ? Math.min(4, jamT + dt * .6) : Math.max(0, jamT - dt * 2); const r = $('#rescueBtn'), show = jamT > 2.5; if (r.hidden === show) r.hidden = !show; }
  if (running && first.on) first.step(dt, v, trip, till.open && trip?.desk.now, hud.t <= 0 && !talk.now, (...a) => hud.say(...a));
  if (running) { chatter(dt); if (trip) moods.step(dt, trip.flow.people, v, trip.comfort, talk.mouth); pace.may = v.kmh < 2; pace.tick(real); } if (gfx.show && running) count(real);
}

// Called on every refresh of the screen. Behind a menu the picture stands still and costs nothing; the map covers everything.
// When nothing is left to draw the loop itself stops as well, and is asked some times a second if there is something new.
let nap = 0; const loop = renderer.setAnimationLoop.bind(renderer); renderer.setAnimationLoop = f => { clearInterval(nap); nap = 0; loop(f); };
const idle = () => !running && (!$('#map').hidden || still <= 0) && !asked;
function wake() { if (nap && !idle()) { renderer.setAnimationLoop(tick); last = performance.now(); } }
function tick(now) { if (idle()) { last = now; loop(null); nap = nap || setInterval(wake, 120); return; } if (pace.due(now, running ? gfx.fps : 30)) { if (!look.field?.job) still--; frame(now); } }
let cn = 0, ct = 0, cw = 0; function count(dt) { cn++; ct += dt; cw = Math.max(cw, dt); if (ct < .5) return; $('#fps').textContent = `${Math.round(cn / ct)} kare/sn, en uzun ${Math.round(cw * 1000)} ms, ${look.w}×${look.h}`; cn = ct = cw = 0; }

async function boot() {
  const bar = $('#bar'); await Promise.all(['700 20px "Barlow Semi Condensed"', '600 20px "Saira Extra Condensed"', '400 20px "Saira Extra Condensed"', '900 20px Doto'].map(f => document.fonts?.load?.(f, 'aşğİı').catch(() => 0)).concat(load(p => bar.style.width = p * 50 + '%'))); $('#loadText').textContent = 'Ceyhan kuruluyor'; await breathe(true);
  const field = new Field(look.grain.data, look.grain.width, [look.stand('aksam'), ...save.time === 'aksam' || save.time === 'akan' ? [] : [look.stand(save.time)]]);   // beside all the rest
  squeezer(renderer); city = new City(scene, { ...values(gfx), order: W.meta.areas }); await breathe(true); await city.build(k => bar.style.width = 52 + k * 20 + '%'); puffs = new Puffs(scene); look.set('aksam'); look.bake(await field.make(through)); bar.style.width = '78%'; await breathe(true);
  sound.prepare(talk.any ? PACK : {}); prepareTraffic(LINES.flatMap(d => [getLine(d), getLine(d, true)]).flatMap(l => l ? l.stops : [])); city.along(LINES.map(d => getLine(d)).filter(Boolean).flatMap(l => { const o = []; for (let s = 0; s < l.stops.at(-1).s; s += 40) o.push(pointAt(l, s)); return o; })); await breathe(); city.parked(W.parked); city.details.zebras(); await breathe(); { const stops = LINES.flatMap(d => [getLine(d), getLine(d, true)]).flatMap(l => l ? l.stops : []); traffic = beside() ? new FarTraffic(event, touch, stops) : new Traffic(event, touch); } traffic.level = save.traffic in LEVELS ? save.traffic : 'normal'; cars = new TrafficView(scene, city); await breathe(); bus = new Bus(v.spec); await breathe(); scene.add(bus.g); stops = new StopView(scene, city.pack); map = new CityMap($('#map'), { go: p => { bus.used = true; free(p.x, p.z); } });
  ctl = new Controls({ press, gear, horn: on => v.horn = on && running, touch: () => running && sound.start() }); setView(Math.max(0, VIEWS.findIndex(q => q.id === save.cam))); pace.bad = gfx.bad ?? -1; pace.reset(gfx.step); bar.style.width = '82%'; await breathe(true); graphics(); look.ahead(cam); { const p = pointAt(getLine(LINES[0]), 825); await city.surround(p.x, p.z, 260); bar.style.width = '90%'; await breathe(true); v.reset(p.x - p.dz * 1.7, p.z + p.dx * 1.7, Math.atan2(-p.dx, -p.dz)); snap(260); } camera(.016); $('#loadText').textContent = 'Işıklar hazırlanıyor'; bar.style.width = '95%'; await breathe(true); await look.warm(cam); hud.nav.first(v.x, v.z);
  // behind the menu: the far houses and the rest of the shaders
  const rest = async () => { const nap = ms => new Promise(r => setTimeout(r, ms)); await nap(200); await city.fill(v.x, v.z, () => !running, () => { still = Math.max(still, 6); wake(); }); while (look.rest(8)) await nap(40); while (PACKED.left) { await nap(250); if (!running || v.kmh < 1) swap(() => true, 1); } await city.putAway(async () => { do await nap(1500); while (running); }); };
  for (const b of document.querySelectorAll('[data-k]')) b.onclick = () => { press(b.dataset.k); b.blur(); };
  const h = $('#bHorn'); h.onpointerdown = e => { h.setPointerCapture(e.pointerId); sound.start(); v.horn = running; h.classList.add('on'); }; h.onpointerup = h.onpointercancel = h.onlostpointercapture = () => { v.horn = false; h.classList.remove('on'); };
  $('#resume').onclick = $('#signGo').onclick = ignite; $('#signPrev').onclick = () => turnSign(-1); $('#signNext').onclick = () => turnSign(1); $('#carPrev').onclick = () => change(-1); $('#carNext').onclick = () => change(1); $('#moreOpen').onclick = () => { $('#rescueMenu').hidden = !going(); sheet('more'); }; $('#moreBack').onclick = menu; $('#phOpen').onclick = () => { photo.open(save.time); sheet('photo'); }; $('#settings').addEventListener('change', () => { still = 30; const t = save.time; if (look.time !== t) look.set(t); });
  addEventListener('keydown', e => { if (!$('#menu').hidden && /^Arrow(Left|Right)$/.test(e.code)) turnSign(e.code === 'ArrowLeft' ? -1 : 1); });
  $('#freeBtn').onclick = () => { bus.used = true; free(); }; $('#rMenu').onclick = menu; $('#garOpen').onclick = () => { $('#gNote').textContent = ''; garage(); }; $('#gBack').onclick = menu; $('#mapx').onclick = () => going() ? play() : menu(); $('#mapOpen').onclick = () => { sheet('map'); map.open(v, null); };
  const A = $('#sGear'), S = $('#sSound'); A.value = save.auto ? 'oto' : 'duz'; S.value = save.sound ? 'acik' : 'kapali'; const C = $('#sCash'); C.value = save.change; C.onchange = () => { save.change = C.value; if (trip) trip.desk.settle(); store(); }; const F = $('#sTraf'); F.value = traffic.level; F.onchange = () => { save.traffic = traffic.level = F.value; traffic.fill(v); store(); };
  const gate = () => document.body.classList.toggle('auto', v.auto); gate(); A.onchange = () => { v.auto = save.auto = A.value === 'oto'; gate(); store(); }; S.onchange = () => { save.sound = S.value === 'acik'; sound.mute(save.sound); store(); }; for (const [id, k, f] of [['#sMusic', 'music', on => sound.tunes(on)], ['#sTalk', 'voices', on => { sound.voices = on; if (!on) { talk.hush(); sound.hush(); } }]]) { const q = $(id); q.value = save[k] ? 'acik' : 'kapali'; q.onchange = () => { save[k] = q.value === 'acik'; f(save[k]); store(); }; } $('#sMusic').parentNode.hidden = !MENU; $('#sTalk').parentNode.hidden = !talk.any; sound.rest(!running);
  const H = $('#sTime'); H.value = save.time; H.onchange = () => { save.time = H.value; look.set(H.value); store(); };
  const Y = $('#sSky'); Y.value = save.sky; weather.set(save.sky, true); Y.onchange = () => { save.sky = Y.value; weather.set(Y.value, true); store(); };
  driveSettings(save, store); bind(gfx, { change: () => { pace.bad = gfx.bad = -1; graphics(true); gfx.step = 1; store(); }, back: () => menu() }); $('#setOpen').onclick = () => sheet('settings'); const speed = bindSpeed({ look, cam, city, scene, renderer, sheet, menu, focus: CHASE, version: NEWS[0].name, rung: () => pace.rung, road: () => getLine(LINES[0]), stop: () => renderer.setAnimationLoop(null), go: () => { last = performance.now(); renderer.setAnimationLoop(tick); }, logic: () => { const r = look.render; look.render = () => 0; running = true; const t = trip; frame(last + 16.7); running = false; look.render = r; },
    live: (sec, line) => new Promise(done => { const gaps = []; let t0 = 0, was = 0, at = 300; const back = [v.x, v.z, v.yaw]; gaps.code = 0; running = true; last = performance.now(); renderer.setAnimationLoop(now => { if (!pace.due(now, gfx.fps)) return; if (line && was) { at += Math.min(.1, (now - was) / 1000) * 13; const p = pointAt(line, at % (line.length - 20)); v.reset(p.x - p.dz * 1.7, p.z + p.dx * 1.7, Math.atan2(-p.dx, -p.dz)); }
      const c = performance.now(); frame(now); const own = performance.now() - c, free = line ? 5000 : 300; if (!t0) t0 = now; else if (now - t0 > free) { if (gaps.on) { gaps.push(now - was); gaps.code = Math.max(gaps.code, own); } gaps.on = true; } was = now; if (now - t0 > free + sec * 1000) { running = false; renderer.setAnimationLoop(null); if (line) { v.reset(...back); camera(.016); } done(gaps); } }); }) });
  const fs = $('#full'); if (!document.fullscreenEnabled) fs.hidden = true; fs.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { fs.hidden = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (running) menu(); sound.rest(true, true); } else if (!running) sound.rest(true); still = 12; wake(); });
  const R = $('#bRadio'), radio = sound.radio; let hold = 0, long = false; const song = () => { R.classList.toggle('on', radio.on); R.setAttribute('aria-pressed', radio.on); if (radio.on) hud.say(`${radio.title}. Basılı tut, sonraki parça`, 3, 'info'); }; radio.changed = song; RADIO.set = radio; R.hidden = !radio.ready;
  { const f = $('#ownFile'), n = $('#ownNote'), z = $('#ownOff'), word = n.textContent, show = k => { z.hidden = !k; n.textContent = k ? `Radyoda senin ${k} şarkın çalıyor. Yalnızca bu cihazda duruyorlar.` : word; };   // the player's own songs on the radio
    radio.mine().then(show); $('#ownAdd').onclick = () => f.click(); z.onclick = async () => { await OWN.clear().catch(() => 0); show(await radio.mine()); };
    f.onchange = async () => { const l = [...f.files]; f.value = ''; if (!l.length) return; try { await OWN.add(l); show(await radio.mine()); } catch { n.textContent = 'Bu şarkılar kaydedilemedi, cihazda yer kalmamış olabilir.'; } }; }
  { const c = $('#view'); let x = 0, y = 0; c.addEventListener('pointerdown', e => { x = e.clientX; y = e.clientY; }); c.addEventListener('click', e => { const r = c.getBoundingClientRect(); if (running && mode === 'cabin' && radio.ready && Math.hypot(e.clientX - x, e.clientY - y) < 12 && bus.onRadio(cam, (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, r.width / r.height)) radio.toggle(); }); }   // a tap on the radio in the cabin
  R.onpointerdown = () => { long = false; hold = setTimeout(() => long = true, 450); }; R.onpointercancel = () => { clearTimeout(hold); long = false; }; R.onpointerup = () => { clearTimeout(hold); if (long && radio.on) { radio.next(); hold = 'next'; } else hold = 0; long = false; }; R.onclick = () => { if (hold !== 'next') radio.toggle(); hold = 0; R.blur(); }; R.oncontextmenu = e => e.preventDefault();   // after a long press some phones send no click
  $('#rescueMenu').onclick = () => { rescue(); play(); }; $('#newsOpen').onclick = () => news(() => sheet('menu'), sheet); $('#ver').textContent = NEWS[0].name; $('#load').remove(); setTimeout(() => sound.radio.ahead(), 1500); if (save.seen !== NEWS[0].name && known) news(() => resume() || menu(), sheet); else if (!resume()) menu(); save.seen = NEWS[0].name; store(); rest(); window.game = { puffs, v, eco, sound, choose, get bus() { return bus; }, save, garage, menu, traffic, W, scene, renderer, cam, city, look, ctl, start, free, LINES, getLine, get trip() { return trip; }, till, set mode(m) { if (m !== mode) setView(m === 'cabin' ? 4 : 0); }, view: i => setView(i), step, frame, pace, gfx, weather, speed }; renderer.setAnimationLoop(tick);
}
boot().catch(e => { console.error(e); const t = $('#loadText'); if (t) t.textContent = 'Harita yüklenemedi. Sayfayı yenileyip tekrar dene.'; });
