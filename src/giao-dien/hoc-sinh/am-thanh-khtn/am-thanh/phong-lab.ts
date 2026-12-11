/**
 * Procedural Web Audio synthesizer for the Physics Vacuum Bell Jar Lab.
 * Generates:
 * 1. Metallic twin-bell mechanical alarm clock strikes attenuated dynamically by air density.
 * 2. Rotary-vane laboratory vacuum pump motor hum + suction airflow.
 * 3. Air intake valve rush hiss when restoring atmospheric air.
 */
export class LabAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bellBusGain: GainNode | null = null;
  private bellFilter: BiquadFilterNode | null = null;

  private pumpOsc1: OscillatorNode | null = null;
  private pumpOsc2: OscillatorNode | null = null;
  private pumpNoise: AudioBufferSourceNode | null = null;
  private pumpGain: GainNode | null = null;
  private pumpNoiseFilter: BiquadFilterNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private initialized = false;
  private enabled = true;
  private lastBellSide = 0;

  public unlock(): void {
    if (!this.initialized) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.65 : 0;
      this.masterGain.connect(this.ctx.destination);

      // Alarm bell chain (attenuated by air density + muffled slightly through bell jar)
      this.bellFilter = this.ctx.createBiquadFilter();
      this.bellFilter.type = 'lowpass';
      this.bellFilter.frequency.value = 6500;
      this.bellFilter.Q.value = 0.7;

      this.bellBusGain = this.ctx.createGain();
      this.bellBusGain.gain.value = 0;

      this.bellFilter.connect(this.bellBusGain);
      this.bellBusGain.connect(this.masterGain);

      // White noise buffer for pump hiss & intake valve
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Vacuum pump continuous engine nodes (muted until pump is active)
      this.pumpGain = this.ctx.createGain();
      this.pumpGain.gain.value = 0;
      this.pumpGain.connect(this.masterGain);

      const pumpLowpass = this.ctx.createBiquadFilter();
      pumpLowpass.type = 'lowpass';
      pumpLowpass.frequency.value = 340;
      pumpLowpass.connect(this.pumpGain);

      this.pumpOsc1 = this.ctx.createOscillator();
      this.pumpOsc1.type = 'sawtooth';
      this.pumpOsc1.frequency.value = 54;
      const osc1Gain = this.ctx.createGain();
      osc1Gain.gain.value = 0.24;
      this.pumpOsc1.connect(osc1Gain);
      osc1Gain.connect(pumpLowpass);
      this.pumpOsc1.start();

      this.pumpOsc2 = this.ctx.createOscillator();
      this.pumpOsc2.type = 'triangle';
      this.pumpOsc2.frequency.value = 108.5;
      const osc2Gain = this.ctx.createGain();
      osc2Gain.gain.value = 0.16;
      this.pumpOsc2.connect(osc2Gain);
      osc2Gain.connect(pumpLowpass);
      this.pumpOsc2.start();

      this.pumpNoiseFilter = this.ctx.createBiquadFilter();
      this.pumpNoiseFilter.type = 'bandpass';
      this.pumpNoiseFilter.frequency.value = 950;
      this.pumpNoiseFilter.Q.value = 1.4;
      const hissGain = this.ctx.createGain();
      hissGain.gain.value = 0.12;
      this.pumpNoiseFilter.connect(hissGain);
      hissGain.connect(this.pumpGain);

      this.pumpNoise = this.ctx.createBufferSource();
      this.pumpNoise.buffer = this.noiseBuffer;
      this.pumpNoise.loop = true;
      this.pumpNoise.connect(this.pumpNoiseFilter);
      this.pumpNoise.start();

      this.initialized = true;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(enabled ? 0.65 : 0, now, 0.04);
  }

  /**
   * Update continuous acoustic state based on current air density and pump motor status.
   */
  public updateContinuous(
    audibleLevel: number,
    pumpRunning: boolean,
    airDensity: number,
  ): void {
    if (!this.ctx || !this.bellBusGain || !this.bellFilter || !this.pumpGain) {
      return;
    }
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    // Strictly zero volume in ideal vacuum
    const targetBellGain = audibleLevel <= 0.001 ? 0 : audibleLevel * 0.42;
    this.bellBusGain.gain.setTargetAtTime(targetBellGain, now, 0.05);

    // Lower air density attenuates crisp high frequencies first
    const targetCutoff = 900 + Math.pow(airDensity, 0.6) * 6200;
    this.bellFilter.frequency.setTargetAtTime(targetCutoff, now, 0.06);

    // Rotary vacuum pump sound (motor always hums when running; suction hiss fades at high vacuum)
    const targetPumpGain = pumpRunning ? 0.22 : 0;
    this.pumpGain.gain.setTargetAtTime(targetPumpGain, now, 0.08);
    if (this.pumpNoiseFilter) {
      this.pumpNoiseFilter.frequency.setTargetAtTime(
        600 + airDensity * 900,
        now,
        0.1,
      );
    }
  }

  /**
   * Trigger a single metallic twin-bell hammer strike synchronized with the 3D hammer motion.
   */
  public triggerBellStrike(audibleLevel: number): void {
    if (
      !this.enabled ||
      !this.ctx ||
      !this.bellFilter ||
      this.ctx.state !== 'running'
    ) {
      return;
    }
    if (audibleLevel <= 0.002) return;

    const now = this.ctx.currentTime;
    // Alternate slightly in pitch between left & right brass/chrome bells
    this.lastBellSide = 1 - this.lastBellSide;
    const baseFreq = this.lastBellSide === 0 ? 1960 : 2045;
    const partials = [
      { ratio: 1.0, amp: 0.42, decay: 0.11 },
      { ratio: 1.72, amp: 0.28, decay: 0.085 },
      { ratio: 2.68, amp: 0.18, decay: 0.065 },
      { ratio: 3.85, amp: 0.1, decay: 0.045 },
    ];

    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.ratio, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(p.amp, now + 0.0025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(env);
      env.connect(this.bellFilter);
      osc.start(now);
      osc.stop(now + p.decay + 0.01);
    }
  }

  /**
   * Brief realistic air-rush sound when opening the air release valve.
   */
  public triggerAirIntakeHiss(): void {
    if (
      !this.enabled ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(750, now + 1.1);
    filter.Q.value = 1.2;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.18, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.2);
  }

  public dispose(): void {
    try {
      this.pumpOsc1?.stop();
      this.pumpOsc2?.stop();
      this.pumpNoise?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
