// Long work at the start is cut into slices, so that the bar moves and the phone does not think the page hangs.
// await breathe() gives the page a turn if the last one is more than 24 ms ago. Messages, not timers: a page in the background is not slowed down.
let mark = 0; const ch = new MessageChannel(), wait = []; ch.port1.onmessage = () => wait.shift()();
export const breathe = (force = false) => force || performance.now() - mark > 24 ? new Promise(r => { wait.push(() => { mark = performance.now(); r(); }); ch.port2.postMessage(0); }) : null;
export const through = async job => { for (let q; !(q = job.next()).done;) { const w = breathe(); if (w) await w; } };
