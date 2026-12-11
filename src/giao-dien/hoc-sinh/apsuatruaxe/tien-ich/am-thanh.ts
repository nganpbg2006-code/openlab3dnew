/**
 * Procedural Web Audio synthesizer for subtle hydraulic fluid/piston motion feedback.
 * Zero external audio file dependencies.
 */
class HydraulicAudioEngine {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private oscNode: OscillatorNode | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;
  private isInitialized = false;
  private enabled = false;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
    if (enabled && !this.isInitialized) {
      this.init();
    }
    if (enabled && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private init(): void {
    if (this.isInitialized || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      filter.Q.value = 1.4;

      // Subtle low hydraulic hum
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 68;

      // Filtered white noise for fluid flow hiss
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const nGain = ctx.createGain();
      nGain.gain.value = 0.25;

      osc.connect(filter);
      noise.connect(nGain);
      nGain.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      osc.start();
      noise.start();

      this.ctx = ctx;
      this.gainNode = masterGain;
      this.filterNode = filter;
      this.oscNode = osc;
      this.noiseNode = noise;
      this.noiseGain = nGain;
      this.isInitialized = true;
    } catch {
      // Ignore audio errors on restricted environments
    }
  }

  public update(velocityAbs: number, pressureKpa: number): void {
    if (!this.isInitialized || !this.ctx || !this.gainNode || !this.filterNode || !this.oscNode) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!this.enabled || velocityAbs < 0.002) {
      this.gainNode.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    if (this.ctx.state === 'suspended') return;

    const speedFactor = Math.min(1, velocityAbs / 0.25);
    const targetGain = 0.045 * speedFactor;
    const targetFreq = 180 + pressureKpa * 0.65 + speedFactor * 160;
    const oscFreq = 58 + speedFactor * 26;

    this.gainNode.gain.setTargetAtTime(targetGain, now, 0.05);
    this.filterNode.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.oscNode.frequency.setTargetAtTime(oscFreq, now, 0.06);
  }

  public dispose(): void {
    try {
      this.oscNode?.stop();
      this.noiseNode?.stop();
      this.noiseGain?.disconnect();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.isInitialized = false;
  }
}

export const hydraulicAudio = new HydraulicAudioEngine();
