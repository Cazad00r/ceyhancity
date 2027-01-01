// The vehicles the player can choose. Numbers only: size, handling, seats. Shapes are in busbody.js.
// soon: shown locked in the garage with a picture (icons/id.webp); no model, sound or rule of it is used. Delete the word to open the vehicle.
// z runs backwards from the middle of the vehicle (front is negative), in meters.
export const FLEET = [
  { id: 'dolmus', name: 'Klasik dolmuş', text: 'Turkuaz ve beyaz, 14 yolcu, dengeli', length: 6.6, base: 4, axle: -.32, lock: .62, pull: 1, grip: 5.2, soft: 1.12, doorV: 1.55, door: [-.02, 1.2], seats: 14 },
  { id: 'midibus', soon: true, name: 'Şehir midibüsü', text: 'Açık mavi, 12 yolcu, kısa ve çevik', length: 5.9, base: 3.7, axle: -.05, lock: .68, pull: 1.06, grip: 5.2, doorV: 1.25, door: [-1.3, .1], seats: 12 },
  { id: 'servis', soon: true, name: 'Servis minibüsü', text: 'Beyaz, 14 yolcu, uzun ve güçlü', length: 6.95, base: 4.3, axle: -.3, lock: .62, pull: 1.14, grip: 5.6, soft: .92, doorV: 1.05, door: [-1, .2], seats: 14 },
];
export const carOf = id => FLEET.find(f => f.id === id && !f.soon) || FLEET[0];
