// Sound, synthesized live with WebAudio: no audio files, no network.
// Every sound is a few oscillators and filtered noise, built on first use.
export function makeAudio() {
  return { ctx: null, muted: false, master: null };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.ctx.destination);
    return audio.ctx;
  } catch {
    return null;
  }
}

function noiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function burst(audio, { freq = 800, dur = 0.2, type = 'sine', vol = 0.5, slideTo = null, noise = false }) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const t = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  gain.connect(audio.master);
  if (noise) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    src.connect(filter);
    filter.connect(gain);
    src.start(t);
    src.stop(t + dur);
  } else {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + dur);
  }
}

export function playCannon(audio) {
  burst(audio, { freq: 320, dur: 0.5, noise: true, vol: 0.9 });
  burst(audio, { freq: 90, dur: 0.45, type: 'sine', vol: 0.8, slideTo: 38 });
}

export function playSplash(audio) {
  burst(audio, { freq: 900, dur: 0.25, noise: true, vol: 0.25 });
}

export function playHit(audio) {
  burst(audio, { freq: 180, dur: 0.3, type: 'square', vol: 0.4, slideTo: 60 });
}

export function playCoin(audio) {
  burst(audio, { freq: 1320, dur: 0.12, type: 'triangle', vol: 0.35 });
  setTimeout(() => burst(audio, { freq: 1760, dur: 0.18, type: 'triangle', vol: 0.3 }), 70);
}

export function playExplosion(audio) {
  burst(audio, { freq: 220, dur: 0.9, noise: true, vol: 1 });
  burst(audio, { freq: 70, dur: 0.8, type: 'sine', vol: 0.9, slideTo: 30 });
}

export function playDock(audio) {
  burst(audio, { freq: 520, dur: 0.15, type: 'triangle', vol: 0.3 });
  setTimeout(() => burst(audio, { freq: 660, dur: 0.2, type: 'triangle', vol: 0.3 }), 110);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
