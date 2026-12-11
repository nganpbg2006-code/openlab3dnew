import { ECHO_DISTANCE_THRESHOLD, SOUND_SPEED_AIR } from '../kieu-du-lieu/mo-phong';

/**
 * 100% procedural Web Audio API sound engine for:
 * 1. Sonar ultrasonic ping & reflected echo return blip (Scene 1)
 * 2. Room voice/acoustic pulse + physically-timed echo reflection (Scene 2)
 */
class AcousticSoundEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Crisp underwater hydrographic sonar transmit ping */
  public playSonarPing(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Primary resonant sonar carrier
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1920, now);
    osc.frequency.exponentialRampToValueAtTime(1780, now + 0.24);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(3840, now);
    osc2.frequency.exponentialRampToValueAtTime(3560, now + 0.16);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950, now);
    filter.Q.setValueAtTime(4.5, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.06, now);

    osc.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.36);
    osc2.stop(now + 0.36);
  }

  /** Soft seabed reflection return blip when wave reaches hull receiver */
  public playSonarReturn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.18);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * Synthesizes a crisp "shout / clap" acoustic burst (direct sound) and its
   * physically timed wall reflection:
   * - Small room (d < 11.35 m): delay < 66.7 ms -> merges with direct sound (no separate echo).
   * - Large room (d >= 11.35 m): delay >= 66.7 ms -> clearly distinct echo repeat!
   */
  public playRoomSoundAndEcho(distanceMeters: number, playbackSpeed: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const realDelaySec = (2 * distanceMeters) / SOUND_SPEED_AIR;
    const hasEcho = distanceMeters >= ECHO_DISTANCE_THRESHOLD;

    // Play direct sound immediately
    this.triggerAcousticVoiceBurst(ctx, now, 1.0, false);

    // At 1x speed, play true physical acoustic delay so ear genuinely perceives echo vs blend;
    // when slowed below 0.75x, gently stretch delay so students hear the separation clearly.
    const audioDelay =
      playbackSpeed < 0.75
        ? Math.min(realDelaySec / Math.max(playbackSpeed, 0.35), 0.55)
        : realDelaySec;

    // Reflected wall sound
    const reflectionGain = hasEcho ? 0.52 : 0.44;
    this.triggerAcousticVoiceBurst(ctx, now + audioDelay, reflectionGain, true);

    // In a large room, add a faint second bounce for authentic hall feel
    if (hasEcho) {
      this.triggerAcousticVoiceBurst(ctx, now + audioDelay * 2, 0.18, true);
    }
  }

  private triggerAcousticVoiceBurst(
    ctx: AudioContext,
    startTime: number,
    volume: number,
    isReflection: boolean,
  ): void {
    // Two-formant crisp "Hê!" / acoustic tone burst (~55ms duration so delays >= 67ms clearly separate!)
    const duration = 0.055;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, startTime);
    masterGain.gain.linearRampToValueAtTime(0.26 * volume, startTime + 0.007);
    masterGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'bandpass';
    toneFilter.frequency.setValueAtTime(isReflection ? 820 : 1050, startTime);
    toneFilter.Q.setValueAtTime(1.8, startTime);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(420, startTime);
    osc1.frequency.exponentialRampToValueAtTime(360, startTime + duration);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(840, startTime);
    osc2.frequency.exponentialRampToValueAtTime(720, startTime + duration);

    // Subtle crisp attack click (handclap transient)
    const bufferSize = Math.floor(ctx.sampleRate * 0.025);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.22 * volume, startTime);

    osc1.connect(toneFilter);
    osc2.connect(toneFilter);
    noiseSrc.connect(noiseGain);
    noiseGain.connect(toneFilter);

    toneFilter.connect(masterGain);
    masterGain.connect(ctx.destination);

    osc1.start(startTime);
    osc2.start(startTime);
    noiseSrc.start(startTime);
    osc1.stop(startTime + duration + 0.01);
    osc2.stop(startTime + duration + 0.01);
    noiseSrc.stop(startTime + 0.03);
  }
}

export const soundEngine = new AcousticSoundEngine();
