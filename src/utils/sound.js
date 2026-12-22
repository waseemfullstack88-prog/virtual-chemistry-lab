let sharedContext = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedContext) sharedContext = new Ctx();
  if (sharedContext.state === 'suspended') sharedContext.resume();
  return sharedContext;
}

function makeNoiseBuffer(ctx, duration) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/**
 * Synthesized big bomb blast — bright detonation crack, a long rolling
 * lowpassed rumble tail, and layered sub-bass thumps for weight. No audio
 * file needed; built entirely from Web Audio oscillators/noise so it works
 * offline in the PWA.
 */
export function playExplosionSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const master = ctx.createGain();
  master.gain.value = 1;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-12, now);
  compressor.knee.setValueAtTime(20, now);
  compressor.ratio.setValueAtTime(8, now);
  compressor.attack.setValueAtTime(0.002, now);
  compressor.release.setValueAtTime(0.3, now);
  master.connect(compressor);
  compressor.connect(ctx.destination);

  // Layer 1: sharp detonation crack — very short, bright initial snap
  const crackDuration = 0.12;
  const crack = ctx.createBufferSource();
  crack.buffer = makeNoiseBuffer(ctx, crackDuration);
  const crackFilter = ctx.createBiquadFilter();
  crackFilter.type = 'lowpass';
  crackFilter.frequency.setValueAtTime(6000, now);
  crackFilter.frequency.exponentialRampToValueAtTime(800, now + crackDuration);
  const crackGain = ctx.createGain();
  crackGain.gain.setValueAtTime(1, now);
  crackGain.gain.exponentialRampToValueAtTime(0.001, now + crackDuration);
  crack.connect(crackFilter);
  crackFilter.connect(crackGain);
  crackGain.connect(master);
  crack.start(now);
  crack.stop(now + crackDuration);

  // Layer 2: rolling rumble tail — the "big" part of a big blast
  const rumbleDuration = 2.4;
  const rumble = ctx.createBufferSource();
  rumble.buffer = makeNoiseBuffer(ctx, rumbleDuration);
  const rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = 'lowpass';
  rumbleFilter.frequency.setValueAtTime(1200, now);
  rumbleFilter.frequency.exponentialRampToValueAtTime(80, now + rumbleDuration);
  const rumbleGain = ctx.createGain();
  rumbleGain.gain.setValueAtTime(0.001, now);
  rumbleGain.gain.exponentialRampToValueAtTime(1, now + 0.05);
  rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + rumbleDuration);
  rumble.connect(rumbleFilter);
  rumbleFilter.connect(rumbleGain);
  rumbleGain.connect(master);
  rumble.start(now);
  rumble.stop(now + rumbleDuration);

  // Layer 3: punchy sub thump — the initial gut-punch
  const punchDuration = 0.4;
  const punch = ctx.createOscillator();
  punch.type = 'sine';
  punch.frequency.setValueAtTime(120, now);
  punch.frequency.exponentialRampToValueAtTime(40, now + 0.3);
  const punchGain = ctx.createGain();
  punchGain.gain.setValueAtTime(1, now);
  punchGain.gain.exponentialRampToValueAtTime(0.001, now + punchDuration);
  punch.connect(punchGain);
  punchGain.connect(master);
  punch.start(now);
  punch.stop(now + punchDuration);

  // Layer 4: deep sustained sub rumble — adds weight/"bigness"
  const subDuration = 2.0;
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(55, now);
  sub.frequency.exponentialRampToValueAtTime(24, now + 1.8);
  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.001, now);
  subGain.gain.exponentialRampToValueAtTime(0.9, now + 0.08);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + subDuration);
  sub.connect(subGain);
  subGain.connect(master);
  sub.start(now);
  sub.stop(now + subDuration);
}

/**
 * Continuous, live-parameterized Bunsen burner flame sound — a looping
 * turbulent-noise source split into two layers:
 *  - "roar": warm low-mid body, driven by gas flow (bigger flame = louder,
 *    deeper roar)
 *  - "hiss": bright turbulent edge, driven by air flow (more air = sharper,
 *    louder hiss, like a real burner's blue roaring flame vs. a soft yellow
 *    one)
 * Built entirely from Web Audio noise + filters — no audio file needed.
 * Call start()/update()/stop() from the component that owns the flame state.
 */
export class BurnerLoopSound {
  constructor() {
    this.ctx = null;
    this.nodes = null;
    this.playing = false;
  }

  start(gasFlow = 50, airFlow = 50) {
    const ctx = getAudioContext();
    if (!ctx || this.playing) return;
    this.ctx = ctx;
    this.playing = true;

    const now = ctx.currentTime;

    // Long loop so the (inaudible, noise-based) loop seam is rare
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = makeNoiseBuffer(ctx, 4);
    noiseSource.loop = true;

    // Roar layer — warm body, tied to gas flow
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.value = 220;
    roarFilter.Q.value = 0.7;
    const roarGain = ctx.createGain();
    roarGain.gain.value = 0;

    // Hiss layer — bright turbulent edge, tied to air flow
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'highpass';
    hissFilter.frequency.value = 1800;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0;

    const master = ctx.createGain();
    master.gain.value = 0;

    noiseSource.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(master);

    noiseSource.connect(hissFilter);
    hissFilter.connect(hissGain);
    hissGain.connect(master);

    master.connect(ctx.destination);
    noiseSource.start(now);

    this.nodes = { noiseSource, roarFilter, roarGain, hissFilter, hissGain, master };
    this.update(gasFlow, airFlow);
  }

  update(gasFlow = 50, airFlow = 50) {
    if (!this.nodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const g = Math.max(0, Math.min(100, gasFlow)) / 100;
    const a = Math.max(0, Math.min(100, airFlow)) / 100;
    const { roarFilter, roarGain, hissFilter, hissGain, master } = this.nodes;
    const smooth = 0.15;

    // Gas flow: roar body frequency/resonance/loudness — bigger flame = deeper, louder roar
    roarFilter.frequency.setTargetAtTime(140 + g * 260, now, smooth);
    roarFilter.Q.setTargetAtTime(0.6 + g * 0.8, now, smooth);
    roarGain.gain.setTargetAtTime(0.05 + g * 0.55, now, smooth);

    // Air flow: hiss brightness/loudness — more air = sharper, louder hiss (needs gas to have anything to hiss with)
    hissFilter.frequency.setTargetAtTime(2200 - a * 900, now, smooth);
    hissGain.gain.setTargetAtTime((0.02 + a * 0.5) * (0.3 + g * 0.7), now, smooth);

    // Overall loudness rises gently with gas flow — a bigger flame is a louder flame
    master.gain.setTargetAtTime(0.5 + g * 0.5, now, smooth);
  }

  stop() {
    if (!this.nodes || !this.ctx || !this.playing) return;
    const { noiseSource, roarFilter, roarGain, hissFilter, hissGain, master } = this.nodes;
    const now = this.ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0, now, 0.12);

    this.playing = false;
    this.nodes = null;

    setTimeout(() => {
      try {
        noiseSource.stop();
      } catch {
        // already stopped
      }
      noiseSource.disconnect();
      roarFilter.disconnect();
      roarGain.disconnect();
      hissFilter.disconnect();
      hissGain.disconnect();
      master.disconnect();
    }, 450);
  }
}
