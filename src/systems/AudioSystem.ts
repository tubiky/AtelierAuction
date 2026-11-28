/** Web Audio로 만든 효과음 (외부 파일 없음) */
export class AudioSystem {
  private context: AudioContext | null = null;
  muted = false;

  constructor() {
    const unlock = () => {
      if (this.context) return;
      const Ctor = window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.context = new Ctor();
      void this.context.resume().catch(() => undefined);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.context || this.context.state !== 'running') return null;
    return this.context;
  }

  private tone(freq: number, start: number, duration: number, type: OscillatorType, volume: number, endFreq?: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  private noise(start: number, duration: number, volume: number, freq: number, q = 1): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + start;
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * duration)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  click(): void {
    this.tone(900, 0, 0.04, 'triangle', 0.04);
  }

  brush(): void {
    this.noise(0, 0.08, 0.15, 3000, 0.7);
  }

  buy(): void {
    this.tone(880, 0, 0.08, 'square', 0.03);
    this.tone(1320, 0.07, 0.14, 'square', 0.03);
  }

  bid(): void {
    this.noise(0, 0.05, 0.5, 700, 2);
    this.tone(520, 0, 0.09, 'triangle', 0.05);
  }

  gavel(): void {
    for (const t of [0, 0.32]) {
      this.noise(t, 0.09, 1.2, 380, 3);
      this.tone(150, t, 0.12, 'sine', 0.12, 90);
    }
  }

  cheer(): void {
    this.noise(0.35, 1.4, 0.35, 1400, 0.4);
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.4 + i * 0.09, 0.4, 'triangle', 0.06));
    for (let i = 0; i < 8; i += 1) this.tone(1800 + i * 120, 0.9 + i * 0.05, 0.08, 'square', 0.02);
  }

  sad(): void {
    this.tone(392, 0, 0.3, 'triangle', 0.06, 370);
    this.tone(330, 0.3, 0.5, 'triangle', 0.06, 290);
  }

  coin(): void {
    this.tone(1200, 0, 0.06, 'square', 0.03);
    this.tone(1800, 0.06, 0.18, 'square', 0.03);
  }

  dispose(): void {
    void this.context?.close();
    this.context = null;
  }
}
