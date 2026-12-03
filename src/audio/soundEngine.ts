class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastHarvestSoundAt = 0;
  private harvestNoiseBuffer: AudioBuffer | null = null;

  private getOrCreateContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      } catch {
        this.ctx = null;
      }
    }
    return this.ctx;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    const ctx = this.getOrCreateContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
      // Do not schedule nodes while suspended; otherwise queued sounds blast all at once upon unlock.
      return null;
    }
    return ctx;
  }

  public unlock() {
    if (this.muted) return;
    const ctx = this.getOrCreateContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (!this.ctx) return;
    if (muted && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!muted && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getHarvestNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.harvestNoiseBuffer && this.harvestNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.harvestNoiseBuffer;
    }
    const duration = 0.1;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    this.harvestNoiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number | null,
    startTime: number,
    duration: number,
    peakGain: number,
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration * 0.85);
    }
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  public playHarvestTick(isMotorized: boolean) {
    const nowMs = performance.now();
    const minInterval = isMotorized ? 90 : 210;
    if (nowMs - this.lastHarvestSoundAt < minInterval) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    this.lastHarvestSoundAt = nowMs;

    const now = ctx.currentTime;
    const duration = isMotorized ? 0.075 : 0.095;

    const source = ctx.createBufferSource();
    source.buffer = this.getHarvestNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    // Crisp dry-stalk rustle & chop
    filter.frequency.value = isMotorized ? 1150 + Math.random() * 350 : 1400 + Math.random() * 400;
    filter.Q.value = isMotorized ? 2.0 : 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isMotorized ? 0.05 : 0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start(now, 0, duration);
  }

  public playSell() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      this.playTone(ctx, 'triangle', freq, null, now + idx * 0.045, 0.16, 0.09);
    });
  }

  public playUpgrade() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'sine', 440, 740, now, 0.13, 0.08);
  }

  public playRelic() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((freq, i) => {
      this.playTone(ctx, 'sine', freq, null, now + i * 0.06, 0.35, 0.11);
    });
  }

  public playFrenzy() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 'sawtooth', 180, 560, now, 0.45, 0.08);
  }

  public dispose() {
    this.harvestNoiseBuffer = null;
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}

export const soundEngine = new SoundEngine();
