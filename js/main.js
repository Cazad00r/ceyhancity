// Starts everything and runs the loop. Physics runs once per drawn frame, or more often when a frame is long,
// so that motion is equally smooth on 60 Hz and 120 Hz screens. No step is longer than 1/60 s.
import * as T from '../vendor/three.module.min.js';
import { load, W, nearestNode, hillAt, buildingAt, groundAt } from './world.js';
import { City } from './city.js';
import { Look, U } from './look.js';
import { Vehicle } from './vehicle.js';
import { StopView } from './busmodel.js';
import { Bus, MIRROR } from './busbody.js';
import { Weather } from './weather.js';
import { FLEET, carOf } from './fleet.js';
import { bindSpeed } from './speed.js';
import { NEWS, news } from './news.js';
import { LINES, buildLine, Trip, pointAt } from './line.js';
import { Controls, driveSettings } from './controls.js';
import { Hud, km } from './hud.js';
import { CityMap } from './map.js';
import { Pace } from './pace.js';
import { values, pixels, bind, FRESH } from './settings.js';
import { Economy, UPGRADES, PRICE } from './economy.js';
import { Sound } from './sound.js';
import { Traffic, prepareTraffic, LEVELS } from './traffic.js';
import { TrafficView } from './trafficview.js';

const $ = s => document.querySelector(s), touch = matchMedia('(pointer:coarse)').matches;
const KEY = 'ceyhan-dolmus', save = { total: 0, trips: 0, auto: true, sound: true, car: 'dolmus', traffic: 'normal', time: 'gunduz', sky: 'degisken' };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode */ }
save.gfx = { ...FRESH(), ...save.gfx }; delete save.quality; const gfx = save.gfx, known = save.trips > 0 || save.total > 0 || 'seen' in save || !!save.fuel;
const eco = new Economy(save);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
document.body.classList.toggle('touch', touch);

const renderer = new T.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .12, 6000); cam.layers.enable(2);
const look = new Look(renderer, scene), weather = new Weather(scene, look);

const v = new Vehicle(), hud = new Hud(), sound = new Sound(); let city, traffic, cars, bus, stops, map, ctl, trip = null, lines = {}, mode = 'chase', running = false, last = 0, clock = 0, wetT = 0, revArm = true;
sound.on = save.sound; let gearWas = 0, spWas = 0; sound.id = carOf(save.car).id; v.auto = save.auto; v.spec = carOf(save.car); save.car = v.spec.id;

// The canvas always has the full resolution of the screen and is only touched when the window changes, because resizing it
// empties it. How much is really drawn (pace.js) changes behind it, so the player never sees a black frame.
const pace = new Pace(() => { gfx.rung = pace.rung; fit(); if (pace.low) hud.say('Telefon düşük güç modunda görünüyor. 60 kare için kapatabilirsin', 7); });
let box = [0, 0, 0], asked = false;
function fit() { const q = values(gfx, pace.level); if (city) Object.assign(city.opt, { view: q.view, trees: q.trees, grass: q.grass, shadow: q.shadow }); if (look.view !== q.view) look.range(q.view); const p = pixels(gfx, q, pace.scale); look.size(box[0] * p.screen * p.part, box[1] * p.screen * p.part, p.part); }
function size() {
  const w = innerWidth, h = Math.max(innerHeight, $('#view').clientHeight), q = values(gfx, pace.level), { screen } = pixels(gfx, q, 1); asked = false; if (!w || !h) return;
  if (box[0] !== w || box[1] !== h || box[2] !== screen) { box = [w, h, screen]; renderer.setPixelRatio(screen); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); pace.rest(); hud.refit(); } fit();
}
function graphics(fresh) { pace.target = gfx.fps; pace.detail = gfx.preset === 'oto' && !gfx.own.view; if (fresh) pace.reset(0); const q = values(gfx, pace.level); look.quality(q); MIRROR.on = !!q.mirror; size(); }
addEventListener('resize', () => asked = true);
// The phone may take the graphics memory away (another app, a long pause). three.js rebuilds everything when it comes back; if it does not, start again.
let gone = 0; const view = $('#view');
view.addEventListener('webglcontextlost', e => { e.preventDefault(); if (gone === 0) { gone = 1; $('#lost').hidden = false; v.horn = false; store(); wait(); } });
view.addEventListener('webglcontextrestored', () => { gone = 0; $('#lost').hidden = true; look.size(0, 0); pace.reset(Math.min(pace.rung + 1, 2)); look.quality(values(gfx, pace.level)); renderer.shadowMap.needsUpdate = true; fit(); last = performance.now(); });
function wait(t = 0) { setTimeout(() => { if (!gone) return; if (document.hidden) return wait(t); if (t >= 5) location.reload(); else wait(t + 1); }, 1000); }

// ---------- placing the bus ----------
function putOnRoad(x, z) {
  const n = nearestNode(x, z, true), e = W.adj.get(n)[0], x0 = W.nx[n], z0 = W.nz[n], dx = (W.nx[e.to] - x0) / e.L, dz = (W.nz[e.to] - z0) / e.L, o = e.r.one ? 0 : Math.max(0, e.r.w / 2 - 1.6);
  v.reset(x0 + dx * Math.min(4, e.L / 2) - dz * o, z0 + dz * Math.min(4, e.L / 2) + dx * o, Math.atan2(-dx, -dz)); snap();
}
function snap() { city.update(v.x, v.z, true); traffic.fill(v); eye = null; }
function rescue() { if (trip) { const p = pointAt(trip.line, trip.s), g = groundAt(p.x, p.z, 1), o = g.road && !g.road.one ? Math.max(0, g.road.w / 2 - 1.6) : 0; v.reset(p.x - p.dz * o, p.z + p.dx * o, Math.atan2(-p.dx, -p.dz)); snap(); } else putOnRoad(v.x, v.z); hud.say('Araç yola geri kondu'); }

// ---------- choosing a vehicle ----------
let title = 'SERBEST';
function choose(id) {
  const c = carOf(id); if (c === v.spec) return true; if (trip && !trip.done && trip.aboard.length) { hud.say('Araç yolcu varken değişmez'); return false; }
  const used = bus.used; v.spec = c; save.car = c.id; sound.vehicle(c.id); bus.dispose(); bus = new Bus(c); bus.used = used; scene.add(bus.g); bus.board(title); if (trip) { trip.seats = c.seats; trip.flow.vehicle(c, bus.k.seats); stops.clear(); } eye = null; store(); return true;
}
// small pictures for the garage, each drawn once with the real model
const shots = {};
function picture(car) {
  if (shots[car.id]) return shots[car.id]; const W = 480, H = 270, s = new T.Scene(), c = new T.PerspectiveCamera(19, W / H, 1, 60), b = car === v.spec ? null : new Bus(car), g = (b || bus).g, home = g.parent, q = [g.position.clone(), g.quaternion.clone()], rt = new T.WebGLRenderTarget(W, H, { samples: 4, colorSpace: T.SRGBColorSpace }), px = new Uint8Array(W * H * 4);
  g.position.set(0, 0, 0); g.quaternion.identity(); s.add(g, new T.HemisphereLight('#eef5fa', '#a89a78', 2)); const l = new T.DirectionalLight('#fff0d2', 2.6); l.position.set(6, 9, -5); s.add(l); s.background = new T.Color('#cfdde2'); const f = new T.Mesh(new T.CircleGeometry(30, 32), new T.MeshLambertMaterial({ color: '#b9ad97' })); f.rotation.x = -Math.PI / 2; s.add(f); c.position.set(10.5, 3.6, -11.5); c.lookAt(0, 1.15, 0);
  renderer.setRenderTarget(rt); renderer.render(s, c); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(null); rt.dispose(); if (b) b.dispose(); else { home.add(g); g.position.copy(q[0]); g.quaternion.copy(q[1]); }
  const k = document.createElement('canvas'); k.width = W; k.height = H; const x = k.getContext('2d'), d = x.createImageData(W, H); for (let y = 0; y < H; y++) d.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); x.putImageData(d, 0, 0); return shots[car.id] = k.toDataURL('image/jpeg', .9);
}

// ---------- trips ----------
function getLine(def, back) { const k = def.id + (back ? 'b' : ''); return lines[k] || (lines[k] = buildLine(def, back)); }
function start(def, back = false) {
  delete lines[def.id + (back ? 'b' : '')]; const line = getLine(def, back); if (!line) return hud.say('Bu hat geliştiriliyor');
  const s = line.stops[0], p = pointAt(line, Math.max(1, s.s - 24)), o = Math.max(0, (groundAt(p.x, p.z, 1).road?.w || 5) / 2 - 1.5); v.reset(p.x - p.dz * o, p.z + p.dx * o, Math.atan2(-p.dx, -p.dz));
  trip = new Trip(line, event, v.spec, bus.k.seats); trip.soft = eco.softness; trip.s = Math.max(0, s.s - 24); stops.show(line); stops.target(s); bus.board(title = def.name.split(' – ').at(back ? 0 : -1).toLocaleUpperCase('tr')); snap(); play(); hud.say(`${s.name} durağına yanaş, dur ve kapıyı aç`, 6);
}
function free(x = 190, z = 240) { trip = null; stops.show(null); bus.board(title = 'SERBEST'); putOnRoad(x, z); play(); }
function event(k, a) {
  if (k === 'on') { if (trip.line.def.kind !== 'servis') sound.cash(); }
  else if (k === 'crash') { eco.crash(a); sound.crash(a); navigator.vibrate?.(Math.min(90, 20 + a * 10)); hud.say('Dikkat, çarptın!'); }
  else if (k === 'honk') sound.honk(a);
  else if (k === 'scare') { hud.say('Yayaya dikkat!'); trip?.scare(); }
  else if (k === 'red') { hud.say('Kırmızı ışıkta geçtin!'); trip?.scare(); }
  else if (k === 'missed') hud.say(`${a.name} durağını kaçırdın`);
  else if (k === 'next') { stops.target(a); hud.say(`Sıradaki durak: ${a.name}`); }
  else if (k === 'done') { a.prize = eco.trip(a); store(); stops.target(null); setTimeout(() => result(a), 900); }
}
function result(t) {
  $('#rTitle').textContent = t.line.def.name; $('#rStars').textContent = '★'.repeat(t.stars) + '☆'.repeat(5 - t.stars);
  $('#rRows').replaceChildren(...[['Taşınan yolcu', t.carried], ['Kaçan yolcu', t.missed], ['Konfor', `%${Math.round(t.comfort)}`], ['Süre', `${Math.floor(t.t / 60)} dk ${Math.floor(t.t % 60)} sn`], ['Kazanç', `${t.cash} TL`], ['Konfor primi', `${t.bonus} TL`], ...(t.prize ? [['Günün görevi tamam', `${t.prize} TL`]] : []), ['Toplam para', `${save.total} TL`]].flatMap(([a, b]) => { const d = document.createElement('dt'), e = document.createElement('dd'); d.textContent = a; e.textContent = b; return [d, e]; }));
  const back = $('#rBack'), serv = t.line.def.kind === 'servis'; back.textContent = serv ? 'Tekrar sür' : 'Dönüş seferine çık'; back.onclick = () => start(t.line.def, serv ? false : !t.line.back); sheet('result');
}

// ---------- screens ----------
function sheet(id) { for (const s of document.querySelectorAll('.sheet')) s.hidden = s.id !== id; running = !id; document.body.classList.toggle('playing', running); if (!running) v.horn = false; }
function play() { sheet(null); sound.start(); last = performance.now(); pace.rest(); }
function menu() {
  $('#resume').hidden = $('#rescueMenu').hidden = !bus.used; $('#money').textContent = `Toplam para ${save.total} TL, ${save.trips} sefer`;
  $('#lines').replaceChildren(...LINES.slice().sort((a, b) => !getLine(a) - !getLine(b)).map(d => { const l = getLine(d), b = document.createElement('button'), n = document.createElement('strong'), s = document.createElement('span'); n.textContent = d.name; s.textContent = l ? `${km(l.length)}, ${l.stops.length} durak${d.time ? `, ${Math.round(d.time / 60)} dk süre` : ''}` : 'Geliştiriliyor'; b.append(n, s); b.disabled = !l; b.onclick = () => { bus.used = true; start(d); }; return b; }));
  const t = eco.today(); $('#task').textContent = `Günün görevi: ${t.text}. ${t.paid ? 'Tamamlandı' : `${t.done} / ${t.goal}, ödül ${t.prize} TL`}`; store(); sheet('menu');
}
function garage() {
  const f = eco.fuelOffer(), r = eco.repairOffer(), row = (name, text, price, ok, act) => { const b = document.createElement('button'), n = document.createElement('strong'), i = document.createElement('small'), s = document.createElement('span'); n.textContent = name; i.textContent = text; n.append(i); s.textContent = price; b.append(n, s); b.disabled = !ok; b.onclick = () => { act(); store(); if (trip) trip.soft = eco.softness; garage(); }; return b; };
  $('#gMoney').textContent = `Toplam para ${save.total} TL`; $('#gList').replaceChildren(
    row('Yakıt al', `Depoda ${Math.round(save.fuel)} / ${eco.tank} litre, litresi ${PRICE.litre} TL`, f.need < .5 ? 'Depo dolu' : f.cost ? `${f.cost} TL` : 'Para yetmiyor', f.need >= .5 && f.cost > 0, () => eco.refuel()),
    row('Tamir et', `Araç durumu %${Math.floor(save.health)}`, r.need < 1 ? 'Bakımlı' : r.cost ? `${r.cost} TL` : 'Para yetmiyor', r.need >= 1 && r.cost > 0, () => eco.repair()),
    ...UPGRADES.map(u => { const c = eco.upgradeCost(u); return row(`${u.name} ${save.up[u.id]} / 3`, u.text, c === null ? 'En üst seviye' : `${c} TL`, c !== null && c <= save.total, () => eco.upgrade(u)); }));
  $('#gCars').replaceChildren(...FLEET.map(c => { const b = document.createElement('button'), i = document.createElement('img'), n = document.createElement('strong'), t = document.createElement('small'), on = c === v.spec; i.src = picture(c); i.alt = ''; n.textContent = c.name; t.textContent = on ? 'Seçili araç' : c.text; b.append(i, n, t); b.setAttribute('aria-pressed', on); b.onclick = () => { $('#gNote').textContent = choose(c.id) ? '' : 'Araçta yolcu var. Önce seferi bitir.'; garage(); }; return b; }));
  sheet('garage');
}
const press = k => {
  if (k === 'menu') return running ? menu() : bus.used && play(); if (k === 'map') return running ? (sheet('map'), map.open(v, trip?.line)) : !$('#map').hidden && play(); if (!running) return;
  if (k === 'door') { if (!v.doorOpen && v.kmh > 4) return hud.say('Kapı hareket halindeyken açılmaz'); if (v.doorOpen && trip?.flow.doorway) return hud.say('Kapıda yolcu var, biraz bekle'); v.doorOpen = !v.doorOpen; sound.door(v.doorOpen); }
  else if (k === 'hand') { v.hand = !v.hand; sound.hand(); } else if (k === 'lights') v.lights = !v.lights; else if (k === 'wipers') v.wipers = !v.wipers; else if (k === 'hazard') v.hazard = !v.hazard;
  else if (k === 'left') v.signal = v.signal < 0 ? 0 : -1; else if (k === 'right') v.signal = v.signal > 0 ? 0 : 1; else if (k === 'camera') { mode = mode === 'chase' ? 'cabin' : 'chase'; ctl.look.x = ctl.look.y = 0; eye = null; document.body.classList.toggle('cabin', mode === 'cabin'); hud.refit(); } else if (k === 'rescue') rescue(); else if (k === 'up') shift(1); else if (k === 'down') shift(-1);
};
function shift(d) { if (v.auto) { gear(d < 0 ? 'R' : 1); } else v.shift(d); }
function gear(g) { if (!running) return; if (v.auto) g = g === 'R' ? 'R' : g === 0 ? 0 : v.gear === 'R' || v.gear === 0 ? 1 : v.gear; const r = v.setGear(g); if (r === false) hud.say(g === 'R' ? 'Geri vites için önce dur' : 'İleri vites için önce dur'); }

// ---------- camera ----------
const CHASE = [4.5, 130, 620, 1], CABIN = [.25, 110, 560, 1];   // depth of field: sharp from, blur starts, full blur (metres)
let nightWas = false, eye = null; const tgt = new T.Vector3(), want = new T.Vector3();
function camera(dt) {
  const L = ctl.look; if (mode === 'chase' && L.t > 2.5 && v.kmh > 4) { L.x *= Math.exp(-dt * 2); L.y *= Math.exp(-dt * 2); }
  if (mode === 'cabin') {
    bus.body.updateWorldMatrix(true, false); cam.position.set(...bus.k.eye).applyMatrix4(bus.body.matrixWorld); L.x = Math.max(-2.6, Math.min(2.6, L.x)); cam.rotation.set(0, 0, 0);
    cam.quaternion.setFromRotationMatrix(bus.body.matrixWorld).multiply(new T.Quaternion().setFromEuler(new T.Euler((cam.aspect > 1 ? -.315 : -.2) - L.y * .8, -L.x - v.steer * .16, 0, 'YXZ'))); cam.near = .12; cam.fov = cam.aspect > 1 ? 66 : 82;
  } else {
    const a = v.yaw - L.x + (v.gear === 'R' ? 0 : 0), h = 4 + L.y * 7 + 0, p = cam.aspect > 1 ? 11.5 : 14; tgt.set(v.x + v.fx * 2.5, v.y + (cam.aspect > 1 ? .7 : 1.2), v.z + v.fz * 2.5); let d = p;
    for (let k = 3.5; k <= p; k += .8) { const b = buildingAt(v.x + Math.sin(a) * k, v.z + Math.cos(a) * k); if (b && b.h + hillAt(b.x, b.z) > v.y + 1.5 + h * k / p) { d = Math.max(4, k - 1.2); break; } }
    want.set(v.x + Math.sin(a) * d, v.y + Math.max(1, h * (d / p) ** .5), v.z + Math.cos(a) * d); want.y = Math.max(want.y, hillAt(want.x, want.z) + 1); if (!eye) eye = want.clone(); else eye.lerp(want, 1 - Math.exp(-dt * (d < p ? 14 : 7))); cam.position.copy(eye); cam.lookAt(tgt); cam.near = .6; cam.fov = cam.aspect > 1 ? 56 : 70;
  }
  // a blow shakes the picture for a moment
  if (v.shock > .02) { const k = v.shock * v.shock * (mode === 'cabin' ? .05 : .22), t = clock * 61; cam.position.x += Math.sin(t) * k; cam.position.y += Math.sin(t * 1.37 + 2) * k * .8; cam.rotateZ(Math.sin(t * .83 + 1) * k * .12); }
  cam.updateProjectionMatrix(); look.follow(v.x, v.y, v.z, v.fx, v.fz); const n = U.uNight.value, L2 = v.spec.length / 2; U.uHeadP.value.set(v.x + v.fx * L2, v.y + .9, v.z + v.fz * L2); U.uHeadD.value.set(v.fx, -.07, v.fz).normalize(); U.uHeadI.value = v.lights ? .12 + n * 1.5 : 0; if (n > .5 && !nightWas) v.lights = true; nightWas = n > .5;
}

// ---------- rain ----------
let told = false;
function rainy(dt) {
  weather.update(dt, v, cam, bus, running); v.slick = weather.wet; if (bus.screenRain.update(dt, v.wipers, Math.max(weather.rain, weather.wet * .6), mode === 'cabin') && running) sound.wipe(); sound.rain(running ? weather.rain : 0, mode === 'cabin');
  if (weather.rain > .2 && !told && running) { told = true; if (!v.wipers) hud.say('Yağmur başladı. Silecekleri aç, yol kaygan', 5); } else if (weather.rain < .02) told = false;
}

// ---------- loop ----------
function step(dt) {
  ctl.update(dt, v); const inp = { steer: ctl.steer, gas: ctl.gas, brake: ctl.brake };
  if (v.auto && !touch) { // keyboard: brake again at standstill to reverse, gas to go forward
    const b = ctl.down('KeyS', 'ArrowDown'); if (!b) revArm = v.kmh < 1; if (b && revArm && v.kmh < 1 && v.gear !== 'R') gear('R'); else if (v.gear === 'R' && ctl.down('KeyW', 'ArrowUp') && v.v > -1) gear(1);
    if (v.gear === 'R') { inp.gas = ctl.kb; inp.brake = ctl.kg; if (ctl.down('Space')) { inp.brake = 1; inp.gas = 0; } }
  }
  const o = v.signal, was = v.turned || 0; v.turned = Math.abs(v.steer) > .25 ? Math.sign(v.steer) : v.turned || 0; if (o && v.turned === o && Math.abs(v.steer) < .06) { v.signal = 0; v.turned = 0; } else if (!o) v.turned = 0;
  if (v.hand && inp.gas > .5 && v.gear && !v.warned) { hud.say('El freni çekili'); v.warned = true; } if (!v.hand) v.warned = false;
  if (v.doorOpen && inp.gas > .5 && !v.dw) { hud.say('Önce kapıyı kapat'); v.dw = true; } if (!v.doorOpen) v.dw = false;
  eco.step(dt, v, inp.gas); if (v.limp && !v.lw) hud.say('Yakıt bitti, yavaş gidebilirsin. Menüden garaja gir', 6); v.lw = v.limp;
  v.step(dt, inp); if (trip) trip.step(dt, v); else if (v.hit) { eco.crash(v.hit); sound.crash(v.hit); v.hit = 0; } traffic.flow = trip?.flow; if (trip) trip.flow.passers = traffic.walkers; traffic.step(dt, v);
  wetT = v.wet ? wetT + dt : 0; if (wetT > .8) { wetT = 0; rescue(); } if (v.edge && !v.ew) hud.say('Bu bölge geliştiriliyor'); v.ew = v.edge; return inp;
}
let jamT = 0, blinkWas = false, inp = { gas: 0, brake: 0 };
export function frame(now) {
  if (gone) return; if (asked) size();
  const real = (now - last) / 1000 || 0, dt = Math.min(.1, real); last = now; clock += dt;
  if (running) { const n = Math.max(1, Math.ceil(dt * 60 - .1)); if (dt > .0005) for (let i = 0; i < n; i++) inp = step(dt / n); }
  const blink = clock % .8 < .4, sig = v.signal || v.hazard; if (running && sig && blink !== blinkWas) sound.tick(blink); blinkWas = blink;
  v.load = trip ? trip.aboard.length : 0; bus.update(v, blink, inp.brake > .05, mode === 'cabin', dt); stops.update(trip, bus, v, cam.position, mode === 'cabin'); cars.crowd.eye = cam.position; cars.update(traffic, blink); city.details.update(traffic.clock); camera(dt); rainy(dt); city.update(cam.position.x, cam.position.z); city.look(cam, look.sun.target.position.x, look.sun.target.position.z); sound.engine(v.rpm, running ? inp.gas : 0, v.horn, running, v.v);
  if (running) { if (v.gear !== gearWas) sound.gear(); const sp = Math.abs(v.v); if (sp < 2.2 && spWas >= 2.2 && inp.brake > .25) sound.brake(Math.min(1, .4 + inp.brake * .6)); spWas = sp; } gearWas = v.gear;
  if (running) hud.update(dt, v, trip, blink, `Toplam ${save.total} TL`, `Yakıt %${Math.ceil(save.fuel / eco.tank * 100)}${save.health < 40 ? `, araç %${Math.ceil(save.health)}` : ''}`); if (running) { const low = save.fuel < eco.tank * .15 || save.health < 30; if (low !== frame.low) $('#fuel').classList.toggle('low', frame.low = low); } MIRROR.render(look, bus, v, mode === 'cabin', pace.level ? 6 : 3, weather.list); look.render(cam, dt, mode === 'cabin' ? CABIN : CHASE);
  if (running) { const jam = inp.gas > .4 && v.kmh < 1 && v.gear && !v.hand && !v.doorOpen && !v.limp; jamT = jam ? jamT + dt : v.off ? Math.min(4, jamT + dt * .6) : Math.max(0, jamT - dt * 2); const r = $('#rescueBtn'), show = jamT > 2.5; if (r.hidden === show) r.hidden = !show; }
  if (running && gfx.res === 'oto') pace.tick(real); if (gfx.show) count(real);
}

// Called on every refresh of the screen. Behind a menu 30 frames are enough and keep the phone cool; the map covers everything.
function tick(now) { if (!$('#map').hidden && !running) { last = now; return; } if (pace.due(now, running ? gfx.fps : 30)) frame(now); }
let cn = 0, ct = 0, cw = 0; function count(dt) { cn++; ct += dt; cw = Math.max(cw, dt); if (ct < .5) return; $('#fps').textContent = `${Math.round(cn / ct)} kare/sn, en uzun ${Math.round(cw * 1000)} ms, ${look.w}×${look.h}`; cn = ct = cw = 0; }

async function boot() {
  const bar = $('#bar'); await document.fonts?.load?.('700 20px "Barlow Semi Condensed"').catch(() => 0); await load(p => bar.style.width = p * 80 + '%'); $('#loadText').textContent = 'Ceyhan kuruluyor'; await new Promise(r => setTimeout(r, 30));
  city = new City(scene, { ...values(gfx), order: W.meta.areas }); bar.style.width = '92%'; await new Promise(r => setTimeout(r, 10));
  prepareTraffic(LINES.flatMap(d => [getLine(d), getLine(d, true)]).flatMap(l => l ? l.stops : [])); city.parked(W.parked); MIRROR.copies = [city.trees, city.cars]; city.details.zebras(); traffic = new Traffic(event, touch); traffic.level = save.traffic in LEVELS ? save.traffic : 'normal'; cars = new TrafficView(scene); bus = new Bus(v.spec); scene.add(bus.g); stops = new StopView(scene); map = new CityMap($('#map'), { go: p => { bus.used = true; free(p.x, p.z); } });
  ctl = new Controls({ press, gear, horn: on => v.horn = on && running, touch: () => sound.start() }); pace.reset(gfx.rung); graphics(); putOnRoad(190, 240); camera(.016); $('#loadText').textContent = 'Işıklar hazırlanıyor'; bar.style.width = '96%'; await look.warm(cam);
  for (const b of document.querySelectorAll('[data-k]')) b.onclick = () => { press(b.dataset.k); b.blur(); };
  const h = $('#bHorn'); h.onpointerdown = e => { h.setPointerCapture(e.pointerId); sound.start(); v.horn = running; h.classList.add('on'); }; h.onpointerup = h.onpointercancel = () => { v.horn = false; h.classList.remove('on'); };
  $('#resume').onclick = play; $('#freeBtn').onclick = () => { bus.used = true; free(); }; $('#rMenu').onclick = menu; $('#garOpen').onclick = () => { $('#gNote').textContent = ''; garage(); }; $('#gBack').onclick = menu; $('#mapx').onclick = () => bus.used ? play() : menu(); $('#mapOpen').onclick = () => { sheet('map'); map.open(v, null); };
  const A = $('#sGear'), S = $('#sSound'); A.value = save.auto ? 'oto' : 'duz'; S.value = save.sound ? 'acik' : 'kapali'; const F = $('#sTraf'); F.value = traffic.level; F.onchange = () => { save.traffic = traffic.level = F.value; traffic.fill(v); store(); };
  const gate = () => document.body.classList.toggle('auto', v.auto); gate(); A.onchange = () => { v.auto = save.auto = A.value === 'oto'; gate(); store(); }; for (const b of document.querySelectorAll('#auto button')) b.onpointerdown = e => { e.preventDefault(); gear(b.dataset.g === 'R' ? 'R' : +b.dataset.g); }; S.onchange = () => { save.sound = S.value === 'acik'; sound.mute(save.sound); store(); };
  const H = $('#sTime'); H.value = save.time; look.set(save.time); H.onchange = () => { save.time = H.value; look.set(H.value); store(); };
  const Y = $('#sSky'); Y.value = save.sky; weather.set(save.sky, true); Y.onchange = () => { save.sky = Y.value; weather.set(Y.value, true); store(); };
  driveSettings(save, store); bind(gfx, { change: () => { graphics(true); gfx.rung = 0; store(); }, back: () => menu() }); $('#setOpen').onclick = () => sheet('settings'); const speed = bindSpeed({ look, cam, city, scene, renderer, sheet, menu, focus: CHASE, version: NEWS[0].name, stop: () => renderer.setAnimationLoop(null), go: () => { last = performance.now(); renderer.setAnimationLoop(tick); }, logic: () => { const r = look.render; look.render = () => 0; running = true; const t = trip; frame(last + 16.7); running = false; look.render = r; } });
  const fs = $('#full'); if (!document.fullscreenEnabled) fs.hidden = true; fs.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { fs.hidden = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && running) menu(); });
  $('#rescueMenu').onclick = () => { rescue(); play(); }; $('#newsOpen').onclick = () => news(() => menu(), sheet); $('#ver').textContent = NEWS[0].name; $('#load').remove(); if (save.seen !== NEWS[0].name && known) news(() => menu(), sheet); else menu(); save.seen = NEWS[0].name; store(); window.game = { v, eco, sound, choose, get bus() { return bus; }, save, garage, menu, traffic, W, scene, renderer, cam, city, look, ctl, start, free, LINES, getLine, get trip() { return trip; }, set mode(m) { if (m !== mode) press('camera'); }, step, frame, pace, gfx, weather, speed }; renderer.setAnimationLoop(tick);
}
boot().catch(e => { console.error(e); const t = $('#loadText'); if (t) t.textContent = 'Harita yüklenemedi. Sayfayı yenileyip tekrar dene.'; });
