/**
 * Procedural Web Audio API synthesizer for pile driver impact, clutch release, and winch lift.
 * Zero external audio assets required.
 */
export class PileDriverAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private winchOsc: OscillatorNode | null = null;
  private winchGain: GainNode | null = null;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopWinch();
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore autoplay rejection until next user gesture
      });
    }
    return this.ctx;
  }

  public playReleaseClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.055);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public startWinch(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.winchOsc) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(14, now);
    lfoGain.gain.setValueAtTime(8, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.12);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    lfo.start(now);

    this.winchOsc = osc;
    this.winchGain = gain;

    osc.onended = () => {
      try {
        lfo.stop();
        lfo.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Already cleaned up
      }
    };
  }

  public stopWinch(): void {
    if (!this.winchOsc || !this.winchGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      this.winchGain.gain.cancelScheduledValues(now);
      this.winchGain.gain.setValueAtTime(this.winchGain.gain.value, now);
      this.winchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      this.winchOsc.stop(now + 0.09);
    } catch {
      // Ignore if already stopped
    }
    this.winchOsc = null;
    this.winchGain = null;
  }

  /**
   * Heavy steel-on-concrete pile strike scaled by kinetic energy (5 kJ - 300 kJ).
   */
  public playImpact(energyJoules: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopWinch();
    const now = ctx.currentTime;

    // Normalize intensity from 0.35 (light drop) to 1.0 (300 kJ heavy drop)
    const intensity = Math.min(1, Math.max(0.35, Math.sqrt(energyJoules / 180_000)));

    // 1. Deep earthen sub-bass thump
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(115 + intensity * 25, now);
    subOsc.frequency.exponentialRampToValueAtTime(26, now + 0.42);

    subGain.gain.setValueAtTime(0.55 * intensity, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.5);

    // 2. Metallic steel anvil clang (inharmonic partials)
    const clangFreqs = [218, 392, 685];
    clangFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.25);

      const amp = (0.22 / (idx + 1)) * intensity;
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22 + idx * 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    });

    // 3. Bandpassed noise burst (concrete impact + dust scatter)
    const bufferSize = Math.floor(ctx.sampleRate * 0.28);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.065));
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.Q.setValueAtTime(0.9, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.32 * intensity, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    noiseSrc.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noiseSrc.start(now);
  }

  public dispose(): void {
    this.stopWinch();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
