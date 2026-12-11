// Procedural 4-Cylinder Automotive Engine Audio Synthesizer (100% Web Audio API, zero external MP3s)
// Synthesizes:
// 1) Realistic 1.2s starter motor crank + ignition rev flare when starting simulation
// 2) Continuous warm 4-cylinder exhaust rumble & firing cadence synced smoothly to engine RPM
// 3) Smooth click-free fade-out on pause or mute

class EngineAudioSynthesizer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;

  // Continuous engine voice nodes
  private oscFundamental: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private lfoPulse: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private isRunning = false;
  private isMuted = false;
  private currentRpm = 1600;
  private hasStartedOnce = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Warm brown/pink-tinted exhaust texture noise
      lastOut = (lastOut + 0.06 * white) / 1.06;
      data[i] = lastOut * 2.6;
    }
    return buffer;
  }

  private setupContinuousNodes(ctx: AudioContext): void {
    if (this.masterGain) return;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(ctx.destination);

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 210;
    this.engineFilter.Q.value = 2.4;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;

    // 4-cylinder firing cadence amplitude modulation (LFO)
    this.lfoPulse = ctx.createOscillator();
    this.lfoPulse.type = 'sine';
    this.lfoPulse.frequency.value = 28;
    this.lfoGain = ctx.createGain();
    this.lfoGain.gain.value = 0.14;
    this.lfoPulse.connect(this.lfoGain);
    this.lfoGain.connect(this.engineGain.gain);
    this.lfoPulse.start();

    // Layer 1: Warm fundamental firing sawtooth
    this.oscFundamental = ctx.createOscillator();
    this.oscFundamental.type = 'sawtooth';
    this.oscFundamental.frequency.value = 54;
    const fundGain = ctx.createGain();
    fundGain.gain.value = 0.34;
    this.oscFundamental.connect(fundGain);
    fundGain.connect(this.engineFilter);
    this.oscFundamental.start();

    // Layer 2: Deep sub-octave cylinder thump
    this.oscSub = ctx.createOscillator();
    this.oscSub.type = 'triangle';
    this.oscSub.frequency.value = 27;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.42;
    this.oscSub.connect(subGain);
    subGain.connect(this.engineFilter);
    this.oscSub.start();

    // Layer 3: Upper mechanical harmonic
    this.oscHarmonic = ctx.createOscillator();
    this.oscHarmonic.type = 'sawtooth';
    this.oscHarmonic.frequency.value = 108;
    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.12;
    this.oscHarmonic.connect(harmGain);
    harmGain.connect(this.engineFilter);
    this.oscHarmonic.start();

    // Layer 4: Filtered exhaust burble noise
    this.noiseSource = ctx.createBufferSource();
    this.noiseSource.buffer = this.buildNoiseBuffer(ctx);
    this.noiseSource.loop = true;
    const noiseBand = ctx.createBiquadFilter();
    noiseBand.type = 'bandpass';
    noiseBand.frequency.value = 160;
    noiseBand.Q.value = 1.2;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.25;
    this.noiseSource.connect(noiseBand);
    noiseBand.connect(noiseGain);
    noiseGain.connect(this.engineFilter);
    this.noiseSource.start();

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
  }

  /**
   * Plays a realistic ~1.2 second automotive starter crank + ignition rev flare,
   * seamlessly handing off into the continuous RPM-synced engine rumble.
   */
  private triggerStarterSequence(ctx: AudioContext): void {
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    // 1. Rhythmic electric starter motor cranking (0.0s -> 0.72s)
    const starterOsc = ctx.createOscillator();
    const starterGain = ctx.createGain();
    const starterFilter = ctx.createBiquadFilter();
    starterOsc.type = 'sawtooth';
    starterFilter.type = 'bandpass';
    starterFilter.frequency.value = 340;
    starterFilter.Q.value = 2.0;

    // 4 rhythmic compression-stroke crank pulses
    const pulses = [0.02, 0.19, 0.36, 0.53];
    starterGain.gain.setValueAtTime(0.001, now);
    pulses.forEach((t) => {
      starterOsc.frequency.setValueAtTime(118, now + t);
      starterOsc.frequency.linearRampToValueAtTime(148, now + t + 0.08);
      starterOsc.frequency.linearRampToValueAtTime(106, now + t + 0.15);

      starterGain.gain.linearRampToValueAtTime(0.11, now + t + 0.04);
      starterGain.gain.linearRampToValueAtTime(0.035, now + t + 0.15);
    });
    starterGain.gain.linearRampToValueAtTime(0.0001, now + 0.76);

    starterOsc.connect(starterFilter);
    starterFilter.connect(starterGain);
    starterGain.connect(this.masterGain);
    starterOsc.start(now);
    starterOsc.stop(now + 0.8);

    // 2. Ignition catch & rev flare (0.65s -> 1.25s)
    const revOsc = ctx.createOscillator();
    const revSub = ctx.createOscillator();
    const revFilter = ctx.createBiquadFilter();
    const revGain = ctx.createGain();

    revOsc.type = 'sawtooth';
    revSub.type = 'triangle';
    revFilter.type = 'lowpass';
    revFilter.frequency.setValueAtTime(180, now + 0.65);
    revFilter.frequency.exponentialRampToValueAtTime(520, now + 0.92);
    revFilter.frequency.exponentialRampToValueAtTime(240, now + 1.28);

    revOsc.frequency.setValueAtTime(58, now + 0.65);
    revOsc.frequency.exponentialRampToValueAtTime(126, now + 0.92);
    revOsc.frequency.exponentialRampToValueAtTime(this.rpmToFundamental(this.currentRpm), now + 1.28);

    revSub.frequency.setValueAtTime(29, now + 0.65);
    revSub.frequency.exponentialRampToValueAtTime(63, now + 0.92);
    revSub.frequency.exponentialRampToValueAtTime(this.rpmToFundamental(this.currentRpm) * 0.5, now + 1.28);

    revGain.gain.setValueAtTime(0.001, now + 0.65);
    revGain.gain.linearRampToValueAtTime(0.2, now + 0.85);
    revGain.gain.exponentialRampToValueAtTime(0.001, now + 1.3);

    revOsc.connect(revFilter);
    revSub.connect(revFilter);
    revFilter.connect(revGain);
    revGain.connect(this.masterGain);

    revOsc.start(now + 0.65);
    revSub.start(now + 0.65);
    revOsc.stop(now + 1.32);
    revSub.stop(now + 1.32);
  }

  private rpmToFundamental(rpm: number): number {
    // 4-cylinder 4-stroke engine fires 2 times per revolution -> firing freq = (RPM / 60) * 2
    const clamped = Math.max(800, Math.min(5000, rpm));
    return (clamped / 60) * 2;
  }

  public start(rpm: number, playStarter = true): void {
    this.currentRpm = rpm;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.setupContinuousNodes(ctx);
    if (!this.masterGain || !this.engineGain) return;

    const now = ctx.currentTime;
    this.isRunning = true;

    const targetMaster = this.isMuted ? 0.0 : 0.42;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.04);

    if (playStarter && !this.isMuted) {
      this.hasStartedOnce = true;
      this.triggerStarterSequence(ctx);
      // Bring steady idle/RPM rumble smoothly right as starter catches at ~0.78s
      this.engineGain.gain.cancelScheduledValues(now);
      this.engineGain.gain.setValueAtTime(0.02, now);
      this.engineGain.gain.setTargetAtTime(0.24, now + 0.78, 0.16);
    } else {
      this.engineGain.gain.cancelScheduledValues(now);
      this.engineGain.gain.setTargetAtTime(0.24, now, 0.12);
    }

    this.updateRpm(rpm);
  }

  public updateRpm(rpm: number): void {
    this.currentRpm = rpm;
    if (!this.ctx || !this.oscFundamental || !this.oscSub || !this.oscHarmonic || !this.lfoPulse || !this.engineFilter) {
      return;
    }

    const now = this.ctx.currentTime;
    const f0 = this.rpmToFundamental(rpm);
    const norm = (rpm - 1000) / 3500; // 0..1

    this.oscFundamental.frequency.setTargetAtTime(f0, now, 0.08);
    this.oscSub.frequency.setTargetAtTime(f0 * 0.5, now, 0.08);
    this.oscHarmonic.frequency.setTargetAtTime(f0 * 2.0, now, 0.08);
    this.lfoPulse.frequency.setTargetAtTime(Math.max(12, f0 * 0.5), now, 0.08);

    // Filter opens up warmly as engine revs higher
    const cutoff = 165 + norm * 360;
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
  }

  public setMuted(muted: boolean, isSimPlaying: boolean): void {
    this.isMuted = muted;
    if (!muted && isSimPlaying) {
      // If unmuting while simulation is running, start with starter sequence on first activation!
      this.start(this.currentRpm, !this.hasStartedOnce);
      return;
    }

    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0.0 : isSimPlaying ? 0.42 : 0.0, now, 0.08);
  }

  public stop(): void {
    this.isRunning = false;
    if (!this.ctx || !this.engineGain || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.cancelScheduledValues(now);
    this.engineGain.gain.setTargetAtTime(0.0, now, 0.09);
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.0, now, 0.1);
  }

  public getIsRunning(): boolean {
    return this.isRunning;
  }

  public dispose(): void {
    this.stop();
    try {
      this.oscFundamental?.stop();
      this.oscHarmonic?.stop();
      this.oscSub?.stop();
      this.lfoPulse?.stop();
      this.noiseSource?.stop();
      this.ctx?.close();
    } catch {
      // Ignore already-stopped audio nodes
    }
    this.ctx = null;
    this.masterGain = null;
    this.engineGain = null;
  }
}

export const engineAudio = new EngineAudioSynthesizer();
