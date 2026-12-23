// Every sound is made here on the spot, so there is nothing to download. Off until somebody asks for it.
// Quiet on purpose: a room with a tank in it, not a game.
import { store } from './api.js';

const KEY = 'reef.sound';
export function createSound() {
  let on = store.get(KEY) === '1', ctx = null, out = null, bed = null, mood = { night: false, storm: 0, giant: false }, timer = 0, lastNoise = 0;

  function start() {
    if (!on || document.hidden) return;
    if (!ctx) {
      const Audio = window.AudioContext ?? window.webkitAudioContext; if (!Audio) return;
      ctx = new Audio(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
      const n = ctx.sampleRate * 6, buffer = ctx.createBuffer(1, n, ctx.sampleRate), d = buffer.getChannelData(0); let v = 0;
      for (let i = 0; i < n; i++) { v = (v + (Math.random() * 2 - 1) * 0.03) / 1.003; d[i] = v * 2.4; }
      for (let i = 0; i < 4000; i++) d[n - 4000 + i] = d[n - 4000 + i] * (1 - i / 4000) + d[i] * (i / 4000); // no seam where it loops
      const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), level = ctx.createGain(); src.buffer = buffer; src.loop = true; src.loopStart = 4000 / ctx.sampleRate; low.type = 'lowpass'; low.frequency.value = 320; level.gain.value = 0.08;
      const swell = ctx.createOscillator(), depth = ctx.createGain(); swell.frequency.value = 0.08; depth.gain.value = 0.024; swell.connect(depth).connect(level.gain);
      src.connect(low).connect(level).connect(out); src.start(); swell.start(); bed = { low, level };
    }
    ctx.resume?.().catch(() => {}); out.gain.setTargetAtTime(0.55, ctx.currentTime, 0.8); weather(); clearTimeout(timer); idle();
  }
  function stop() { clearTimeout(timer); if (!ctx) return; out.gain.setTargetAtTime(0, ctx.currentTime, 0.08); const c = ctx; setTimeout(() => { if (!on || document.hidden) c.suspend?.().catch(() => {}); }, 400); }
  function weather() { if (!bed) return; const t = ctx.currentTime; bed.low.frequency.setTargetAtTime(320 + mood.storm * 700, t, 2); bed.level.gain.setTargetAtTime(0.08 + mood.storm * 0.16, t, 2); }

  /** One note sliding from f0 to f1 over `secs`. */
  function note(f0, f1, secs, vol, { type = 'sine', delay = 0, attack = 0.008 } = {}) {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + secs);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + secs); o.connect(g).connect(out); o.start(t); o.stop(t + secs + 0.02);
  }
  function hiss(secs, vol, freq, { delay = 0, q = 1 } = {}) {
    const t = ctx.currentTime + delay, n = Math.ceil(ctx.sampleRate * secs), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(t);
  }
  const blip = (vol = 0.05, delay = 0) => { const f = 300 + Math.random() * 500; note(f, f * 2.1, 0.09 + Math.random() * 0.06, vol, { delay }); };

  const NOISES = {
    tap: () => { note(520, 190, 0.16, 0.1); blip(0.04, 0.07); },
    pet: (c) => { const big = ['manatee', 'goliath', 'alligator'].includes(c?.genes.species), high = c?.genes.species === 'dolphin'; if (high) for (let i = 0; i < 3; i++) note(1500 + i * 260, 2300 + i * 200, 0.07, 0.03, { delay: i * 0.08 }); else if (big) note(150, 96, 0.4, 0.16, { attack: 0.05 }); else { note(420, 640, 0.12, 0.07); note(560, 840, 0.14, 0.06, { delay: 0.1 }); } },
    eat: () => note(260 + Math.random() * 120, 120, 0.07, 0.09, { type: 'triangle' }),
    splash: () => { hiss(0.5, 0.5, 900, { q: 0.6 }); for (let i = 0; i < 8; i++) blip(0.05, 0.12 + i * 0.07); },
    dig: () => { hiss(0.22, 0.35, 1800); hiss(0.2, 0.3, 1500, { delay: 0.14 }); [660, 880, 1320].forEach((f, i) => note(f, f, 0.5, 0.05, { delay: 0.34 + i * 0.08 })); },
    cork: () => { note(300, 900, 0.06, 0.16); hiss(0.4, 0.06, 2600, { delay: 0.12 }); },
    plop: () => { note(420, 110, 0.2, 0.16); blip(0.05, 0.16); blip(0.04, 0.26); },
    whale: () => { note(92, 178, 1.7, 0.15, { attack: 0.4 }); note(184, 350, 1.7, 0.03, { attack: 0.5 }); }, // a right whale really does whoop upward like this
  };
  /** What a tank does when nobody touches it. */
  function idle() {
    timer = setTimeout(() => {
      if (!on || document.hidden || !ctx) return;
      const r = Math.random();
      if (mood.storm > 0.5 && r < 0.12) { hiss(2.4, 0.9, 90, { q: 0.4 }); } else if (mood.giant && r < 0.1) NOISES.whale();
      else if (mood.night && r < 0.6) for (let i = 0; i < 3 + Math.random() * 6; i++) hiss(0.012, 0.16, 3200 + Math.random() * 2400, { delay: Math.random() * 0.9, q: 2 }); // snapping shrimp, the actual sound of a Florida night underwater
      else for (let i = 0; i < 1 + Math.random() * 4; i++) blip(0.018 + Math.random() * 0.02, i * (0.06 + Math.random() * 0.1));
      idle();
    }, 1600 + Math.random() * 4200);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  addEventListener('pointerdown', () => { if (on && (!ctx || ctx.state !== 'running')) start(); }, { passive: true }); // browsers want a touch first

  return {
    get on() { return on; },
    set(v) { on = v; store.set(KEY, v ? '1' : null); if (v) { start(); this.play('plop'); } else stop(); },
    mood(next) { mood = next; if (ctx && on) weather(); },
    play(name, what) { if (!on || !ctx || ctx.state === 'closed') return; const t = performance.now(); if (name === 'eat' && t - lastNoise < 60) return; lastNoise = t; try { NOISES[name]?.(what); } catch { /* a sound is never worth breaking anything over */ } },
  };
}
