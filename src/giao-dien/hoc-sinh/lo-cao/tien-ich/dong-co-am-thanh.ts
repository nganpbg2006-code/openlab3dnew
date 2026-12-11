// Procedural Web Audio synthesizer for Blast Furnace simulation (Zero external files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private blastGain: GainNode | null = null;
  private pourGain: GainNode | null = null;
  private isInitialized = false;

  private initContext() {
    if (this.isInitialized && this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Create filtered white/pink noise for hot air blast and molten pouring
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }

    // Hot blast roar channel
    const blastSource = this.ctx.createBufferSource();
    blastSource.buffer = noiseBuffer;
    blastSource.loop = true;

    const blastFilter = this.ctx.createBiquadFilter();
    blastFilter.type = 'lowpass';
    blastFilter.frequency.value = 240;

    this.blastGain = this.ctx.createGain();
    this.blastGain.gain.value = 0;

    blastSource.connect(blastFilter);
    blastFilter.connect(this.blastGain);
    this.blastGain.connect(this.ctx.destination);
    blastSource.start(0);

    // Molten pouring channel
    const pourSource = this.ctx.createBufferSource();
    pourSource.buffer = noiseBuffer;
    pourSource.loop = true;

    const pourFilter = this.ctx.createBiquadFilter();
    pourFilter.type = 'bandpass';
    pourFilter.frequency.value = 620;
    pourFilter.Q.value = 1.4;

    this.pourGain = this.ctx.createGain();
    this.pourGain.gain.value = 0;

    pourSource.connect(pourFilter);
    pourFilter.connect(this.pourGain);
    this.pourGain.connect(this.ctx.destination);
    pourSource.start(0);

    this.isInitialized = true;
  }

  public updateContinuousSounds(
    enabled: boolean,
    hotBlastActive: boolean,
    isPouring: boolean
  ) {
    if (!enabled) {
      if (this.blastGain && this.ctx) {
        this.blastGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      }
      if (this.pourGain && this.ctx) {
        this.pourGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      }
      return;
    }

    this.initContext();
    if (!this.ctx || !this.blastGain || !this.pourGain) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime;
    this.blastGain.gain.setTargetAtTime(hotBlastActive ? 0.25 : 0, now, 0.15);
    this.pourGain.gain.setTargetAtTime(isPouring ? 0.22 : 0, now, 0.12);
  }

  public playClickTone(enabled: boolean, freq = 420) {
    if (!enabled) return;
    this.initContext();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.08);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}

export const soundEngine = new SoundEngine();
