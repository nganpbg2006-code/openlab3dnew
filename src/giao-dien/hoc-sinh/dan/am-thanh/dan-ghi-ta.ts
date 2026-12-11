import { getStringById } from '../du-lieu/dan-ghi-ta';

/**
 * Acoustic Guitar Sound Synthesizer using Web Audio API & Karplus-Strong physical modeling.
 * Produces rich, realistic plucked acoustic guitar tones tuned accurately to:
 * 6: 82 Hz (E2), 5: 110 Hz (A2), 4: 147 Hz (D3), 3: 196 Hz (G3), 2: 247 Hz (B3), 1: 330 Hz (E4).
 */
class GuitarAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private bodyFilterLow: BiquadFilterNode | null = null;
  private bodyFilterMid: BiquadFilterNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);

      // Warm wooden spruce/mahogany dreadnought soundbox resonance
      const bodyLow = ctx.createBiquadFilter();
      bodyLow.type = 'peaking';
      bodyLow.frequency.setValueAtTime(115, ctx.currentTime);
      bodyLow.Q.setValueAtTime(1.6, ctx.currentTime);
      bodyLow.gain.setValueAtTime(3.2, ctx.currentTime);

      const bodyMid = ctx.createBiquadFilter();
      bodyMid.type = 'peaking';
      bodyMid.frequency.setValueAtTime(420, ctx.currentTime);
      bodyMid.Q.setValueAtTime(1.2, ctx.currentTime);
      bodyMid.gain.setValueAtTime(2.0, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.85, ctx.currentTime);

      bodyLow.connect(bodyMid);
      bodyMid.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.bodyFilterLow = bodyLow;
      this.bodyFilterMid = bodyMid;
      this.compressor = compressor;
      this.masterGain = masterGain;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Generates a physically modeled Karplus-Strong plucked acoustic string buffer.
   * Pluck force dynamically controls both output loudness and string brightness (harmonics).
   */
  public pluck(stringId: number, force: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.bodyFilterLow) return;

    const spec = getStringById(stringId);
    const clampedForce = Math.max(0.15, Math.min(1, force));
    const sampleRate = ctx.sampleRate;
    const durationSec = spec.id >= 5 ? 3.1 : spec.id >= 3 ? 2.6 : 2.2;
    const totalSamples = Math.floor(sampleRate * durationSec);

    const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
    const output = buffer.getChannelData(0);

    // Exact fractional delay period for accurate pitch (82, 110, 147, 196, 247, 330 Hz)
    const exactPeriod = sampleRate / spec.frequency;
    const N = Math.max(2, Math.floor(exactPeriod));
    const frac = exactPeriod - N;
    const ring = new Float32Array(N + 2);

    // Shape initial pluck excitation: harder pluck = brighter spectrum; gentle pluck = warmer, smoother
    const brightness = 0.25 + clampedForce * 0.65;
    let prevNoise = 0;
    let dcSum = 0;
    for (let i = 0; i < N; i++) {
      // Plucked string triangular displacement + subtle pick transient noise
      const white = Math.random() * 2 - 1;
      const filtered = prevNoise * (1 - brightness) + white * brightness;
      prevNoise = filtered;
      // Add fundamental contour so low bass notes (82 Hz) have full body weight
      const phase = (i / N) * Math.PI * 2;
      const sample = filtered * 0.72 + Math.sin(phase) * 0.28;
      ring[i] = sample;
      dcSum += sample;
    }
    // Remove DC offset
    const dcMean = dcSum / N;
    for (let i = 0; i < N; i++) {
      ring[i] -= dcMean;
    }

    // Damping factor tuned by string gauge & pitch
    const baseDamping = spec.id >= 5 ? 0.9968 : spec.id >= 3 ? 0.9958 : 0.9942;
    // Slight low-pass blend (higher for nylon/gentle pluck, sharper for bright steel hard pluck)
    const lpBlend = spec.isWound ? 0.46 : 0.36;

    let writeIdx = 0;
    let prevOut = 0;
    for (let i = 0; i < totalSamples; i++) {
      const readIdx = writeIdx;
      const nextIdx = (writeIdx + 1) % N;
      const nextNextIdx = (writeIdx + 2) % N;

      // Linear fractional delay interpolation for exact tuning
      const delayed = ring[readIdx] * (1 - frac) + ring[nextIdx] * frac;
      const delayedNext = ring[nextIdx] * (1 - frac) + ring[nextNextIdx] * frac;

      // Two-point averaging filter (string stiffness & air absorption)
      const averaged = (delayed * (1 - lpBlend) + delayedNext * lpBlend) * baseDamping;
      // Gentle smoothing on the very first 1.5ms to avoid digital clicks
      const attackEnv = i < 72 ? i / 72 : 1;
      const releaseStart = totalSamples - Math.floor(sampleRate * 0.15);
      const releaseEnv = i > releaseStart ? (totalSamples - i) / (totalSamples - releaseStart) : 1;

      const sampleVal = (averaged * 0.92 + prevOut * 0.08) * attackEnv * releaseEnv;
      prevOut = sampleVal;

      output[i] = sampleVal;
      ring[writeIdx] = averaged;
      writeIdx = nextIdx;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    // Velocity-sensitive tone filter: soft pluck = mellower, strong pluck = crisp & resonant
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    const cutoff = 950 + clampedForce * 3800 + (spec.isWound ? 0 : 1200);
    toneFilter.frequency.setValueAtTime(cutoff, ctx.currentTime);

    // Perceptual loudness curve: clearly distinguishable quiet vs loud
    const noteGain = ctx.createGain();
    const gainLevel = 0.09 + Math.pow(clampedForce, 1.45) * 0.85;
    noteGain.gain.setValueAtTime(gainLevel, ctx.currentTime);

    source.connect(toneFilter);
    toneFilter.connect(noteGain);
    noteGain.connect(this.bodyFilterLow);

    source.start();

    // Subtle wooden pick/finger transient thump for tactile realism
    this.triggerPluckTransient(ctx, spec.frequency, clampedForce);
  }

  private triggerPluckTransient(ctx: AudioContext, freq: number, force: number): void {
    if (!this.bodyFilterLow) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(Math.min(freq * 2.5, 650), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freq * 0.8, 70), now + 0.032);

    const peak = 0.03 + force * 0.08;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    osc.connect(gain);
    gain.connect(this.bodyFilterLow);
    osc.start(now);
    osc.stop(now + 0.042);
  }
}

export const guitarAudio = new GuitarAudioEngine();
