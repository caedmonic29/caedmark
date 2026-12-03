export interface PlazaAudioEngine {
  setEnabled: (enabled: boolean) => void;
  update: (
    dt: number,
    horizontalSpeed: number,
    isGrounded: boolean,
    distToFountain: number,
  ) => void;
  playJump: () => void;
  playLand: () => void;
  dispose: () => void;
}

export function createPlazaAudio(): PlazaAudioEngine {
  let ctx: AudioContext | null = null;
  let enabled = false;
  let fountainGain: GainNode | null = null;
  let stepAccumulator = 0;

  const ensureContext = () => {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();

    // Gentle filtered noise for central fountain water shimmer
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = output[i];
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 920;
    filter.Q.value = 0.7;

    fountainGain = ctx.createGain();
    fountainGain.gain.value = 0;

    noiseSource.connect(filter);
    filter.connect(fountainGain);
    fountainGain.connect(ctx.destination);
    noiseSource.start();
    return true;
  };

  const triggerStep = (sprint: boolean) => {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = sprint ? 145 : 120;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 22, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.065);

    gain.gain.setValueAtTime(sprint ? 0.06 : 0.038, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  };

  const setEnabled = (next: boolean) => {
    enabled = next;
    if (next && ensureContext() && ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (!next && fountainGain && ctx) {
      fountainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    }
  };

  const update = (
    dt: number,
    horizontalSpeed: number,
    isGrounded: boolean,
    distToFountain: number,
  ) => {
    if (!enabled || !ctx || !fountainGain) return;

    // Spatial fountain ambience attenuation
    const proximity = Math.max(0, 1 - distToFountain / 28);
    const targetFountainVol = proximity * proximity * 0.14;
    fountainGain.gain.setTargetAtTime(targetFountainVol, ctx.currentTime, 0.12);

    // Sync subtle footsteps to ground speed
    if (isGrounded && horizontalSpeed > 0.6) {
      stepAccumulator += horizontalSpeed * dt;
      const stepLength = horizontalSpeed > 6.5 ? 2.1 : 1.75;
      if (stepAccumulator >= stepLength) {
        stepAccumulator = 0;
        triggerStep(horizontalSpeed > 6.5);
      }
    } else {
      stepAccumulator = 0.9;
    }
  };

  const playJump = () => {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.12);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  };

  const playLand = () => {
    if (!enabled || !ctx) return;
    triggerStep(true);
  };

  const dispose = () => {
    if (ctx) {
      void ctx.close();
      ctx = null;
    }
  };

  return {
    setEnabled,
    update,
    playJump,
    playLand,
    dispose,
  };
}
