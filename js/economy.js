// Money side of the game: fuel, wear, repairs, upgrades and the task of the day. Pure rules, no drawing.
export const PRICE = { litre: 45, repair: 15 };
export const UPGRADES = [
  { id: 'motor', name: 'Motor', text: 'Daha güçlü kalkış', cost: [600, 1200, 2200] },
  { id: 'susp', name: 'Süspansiyon', text: 'Yolcu daha az sarsılır', cost: [500, 1000, 1800] },
  { id: 'depo', name: 'Büyük depo', text: 'Her seviye 10 litre ekler', cost: [300, 600, 1000] },
];
export const TASKS = [
  { id: 'yolcu', text: 'Bugün 25 yolcu taşı', goal: 25, prize: 250, add: t => t.carried },
  { id: 'sefer', text: 'Bugün 3 sefer tamamla', goal: 3, prize: 250, add: () => 1 },
  { id: 'konfor', text: 'Bir seferi en az %85 konforla bitir', goal: 1, prize: 200, add: t => t.comfort >= 85 && t.carried ? 1 : 0 },
  { id: 'ciro', text: 'Bugün 600 TL hasılat yap', goal: 600, prize: 250, add: t => t.cash },
  { id: 'temiz', text: 'Bir seferi hiç çarpmadan bitir', goal: 1, prize: 200, add: t => t.crashes || !t.carried ? 0 : 1 },
];
const num = (x, d) => Number.isFinite(x) ? x : d, dayOf = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export class Economy {
  constructor(save, now = () => new Date()) {
    this.s = save; this.now = now; save.up = { motor: 0, susp: 0, depo: 0, ...save.up }; save.total = Math.max(0, num(save.total, 0));
    save.fuel = Math.max(0, Math.min(this.tank, num(save.fuel, this.tank))); save.health = Math.max(0, Math.min(100, num(save.health, 100))); this.today();
  }
  get tank() { return 40 + this.s.up.depo * 10; }
  // a new day brings a new task
  today() {
    const d = this.now(), day = dayOf(d), t = this.s.task;
    if (t?.day !== day || !TASKS[t.n]) this.s.task = { day, n: Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % TASKS.length, done: 0, paid: false };
    return { ...TASKS[this.s.task.n], done: this.s.task.done, paid: this.s.task.paid };
  }
  // sets what the vehicle can do right now; call before every vehicle step
  step(dt, v, gas) {
    const s = this.s, km = Math.abs(v.v) * dt / 1000; s.fuel = Math.max(0, s.fuel - km * (.75 + .5 * gas) - dt * .0006); s.health = Math.max(0, s.health - km * .5);
    v.pull = (1 + s.up.motor * .09) * (s.health < 30 ? .6 + s.health / 75 : 1); v.limp = s.fuel <= 0;       // out of fuel: crawl, never stranded
  }
  crash(hit) { this.s.health = Math.max(0, this.s.health - Math.min(12, hit * 1.1)); }
  get softness() { return 1 - this.s.up.susp * .15; }
  fuelOffer() { const s = this.s, need = this.tank - s.fuel, l = Math.min(need, s.total / PRICE.litre); return { need, litres: l, cost: Math.min(s.total, Math.ceil(l * PRICE.litre)) }; }
  repairOffer() { const s = this.s, need = 100 - s.health, p = Math.min(need, s.total / PRICE.repair); return { need, percent: p, cost: Math.min(s.total, Math.ceil(p * PRICE.repair)) }; }
  refuel() { const o = this.fuelOffer(); this.s.total -= o.cost; this.s.fuel = Math.min(this.tank, this.s.fuel + o.litres); }
  repair() { const o = this.repairOffer(); this.s.total -= o.cost; this.s.health = Math.min(100, this.s.health + o.percent); }
  upgradeCost(u) { return u.cost[this.s.up[u.id]] ?? null; }
  upgrade(u) { const c = this.upgradeCost(u); if (c === null || c > this.s.total) return false; this.s.total -= c; this.s.up[u.id]++; return true; }
  // called once at the end of a trip; returns the prize of the day if it was just won
  trip(t) { const s = this.s; s.total += t.cash + t.bonus + (t.tips || 0); s.trips++; const k = this.today(); if (k.paid) return 0; s.task.done = Math.min(k.goal, s.task.done + k.add(t)); if (s.task.done < k.goal) return 0; s.task.paid = true; s.total += k.prize; return k.prize; }
}
