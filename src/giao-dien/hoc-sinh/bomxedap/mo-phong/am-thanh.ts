/**
 * Procedural Web Audio synthesizer for bicycle pump airflow hiss,
 * mechanical flap-valve clicks, and overpressure alert tone.
 * Zero external audio file dependencies.
 */
export class PumpAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private inletFilter: BiquadFilterNode | null = null;
  private inletGain: GainNode | null = null;
  private outletFilter: BiquadFilterNode | null = null;
  private outletGain: GainNode | null = null;
  private enabled = false;
  private initialized = false;
  private prevInletOpen = false;
  private prevOutletOpen = false;
  private prevOverpressure = false;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.ensureInitialized();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } else if (this.ctx && this.inletGain && this.outletGain) {
      const now = this.ctx.currentTime;
      this.inletGain.gain.setTargetAtTime(0, now, 0.03);
      this.outletGain.gain.setTargetAtTime(0, now, 0.03);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureInitialized(): void {
    if (this.initialized) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Generate 2 seconds of looping white/pink-tinted noise buffer
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    // Intake air channel (soft low-mid whoosh)
    const inletFilter = ctx.createBiquadFilter();
    inletFilter.type = 'bandpass';
    inletFilter.frequency.value = 680;
    inletFilter.Q.value = 1.6;

    const inletGain = ctx.createGain();
    inletGain.gain.value = 0;

    // Exhaust pressurized hiss channel (brighter high-frequency hiss)
    const outletFilter = ctx.createBiquadFilter();
    outletFilter.type = 'bandpass';
    outletFilter.frequency.value = 1850;
    outletFilter.Q.value = 2.4;

    const outletGain = ctx.createGain();
    outletGain.gain.value = 0;

    noise.connect(inletFilter);
    inletFilter.connect(inletGain);
    inletGain.connect(ctx.destination);

    noise.connect(outletFilter);
    outletFilter.connect(outletGain);
    outletGain.connect(ctx.destination);

    noise.start();

    this.noiseSource = noise;
    this.inletFilter = inletFilter;
    this.inletGain = inletGain;
    this.outletFilter = outletFilter;
    this.outletGain = outletGain;
    this.initialized = true;
  }

  private playValveClick(pitchHz: number): void {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchHz, now);
    osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.45, now + 0.032);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  private playOverpressureChime(): void {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const freqs = [587.33, 440];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.14;
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.07, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.14);
    });
  }

  public update(params: {
    inletValveOpen: boolean;
    outletValveOpen: boolean;
    inletFlow: number;
    outletFlow: number;
    pPump: number;
    overpressured: boolean;
  }): void {
    if (!this.enabled || !this.ctx || !this.inletGain || !this.outletGain) {
      this.prevInletOpen = params.inletValveOpen;
      this.prevOutletOpen = params.outletValveOpen;
      this.prevOverpressure = params.overpressured;
      return;
    }

    if (this.ctx.state === 'suspended') {
      return;
    }

    const now = this.ctx.currentTime;

    if (params.inletValveOpen !== this.prevInletOpen) {
      this.playValveClick(params.inletValveOpen ? 360 : 280);
      this.prevInletOpen = params.inletValveOpen;
    }
    if (params.outletValveOpen !== this.prevOutletOpen) {
      this.playValveClick(params.outletValveOpen ? 520 : 410);
      this.prevOutletOpen = params.outletValveOpen;
    }
    if (params.overpressured && !this.prevOverpressure) {
      this.playOverpressureChime();
    }
    this.prevOverpressure = params.overpressured;

    const targetInletGain = params.inletValveOpen
      ? Math.min(0.12, params.inletFlow * 0.085)
      : 0;
    const targetOutletGain = params.outletValveOpen
      ? Math.min(0.16, params.outletFlow * 0.11)
      : 0;

    if (this.inletFilter) {
      this.inletFilter.frequency.setTargetAtTime(
        600 + Math.min(450, params.inletFlow * 260),
        now,
        0.04
      );
    }
    if (this.outletFilter) {
      this.outletFilter.frequency.setTargetAtTime(
        1350 + params.pPump * 320,
        now,
        0.04
      );
    }

    this.inletGain.gain.setTargetAtTime(targetInletGain, now, 0.035);
    this.outletGain.gain.setTargetAtTime(targetOutletGain, now, 0.035);
  }

  public dispose(): void {
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
      } catch {
        // ignore if already stopped
      }
      this.noiseSource.disconnect();
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
