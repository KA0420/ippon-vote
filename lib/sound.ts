class SoundEffects {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  }

  playStepTick(level: number) {
    const c = this.getContext();
    if (!c) return;

    const t = c.currentTime;
    const clamped = Math.max(1, Math.min(10, level));
    // 1〜9段階で半音11個分（+2音ぶん高く）駆け上がり、10段階目のIPPON（C）へ綺麗に着地させる
    const semitoneOffset = ((clamped - 1) / 8) * 11;
    const isReach = clamped >= 8; // あと2音（レベル8・9）は少し響きを強調

    const baseFreqs = [98.0, 196.0, 392.0]; // G2(ベース) + G3 + G4
    const harmonics = [1, 2, 3];
    const vols = [0.32, 0.14, 0.07];

    baseFreqs.forEach((base, layerIdx) => {
      const freq = base * Math.pow(2, semitoneOffset / 12);

      harmonics.forEach((harmonic, idx) => {
        const o = c.createOscillator();
        const f = c.createBiquadFilter();
        const g = c.createGain();

        o.type =
          layerIdx === 0 && idx === 0
            ? "sine"
            : idx === 0
            ? "triangle"
            : "sawtooth";
        o.frequency.setValueAtTime(freq * harmonic, t);

        f.type = "lowpass";
        const filterMult = layerIdx === 0 ? 5.0 : isReach ? 11.0 : 9.5;
        f.frequency.setValueAtTime(freq * filterMult, t);
        f.frequency.exponentialRampToValueAtTime(freq * 1.8, t + 0.28);

        const layerBoost = (layerIdx === 0 ? 1.3 : 0.9) * (isReach ? 1.12 : 1.0);
        const vol = vols[idx] * layerBoost;
        const dur = clamped === 10 ? 0.65 : clamped >= 8 ? 0.45 : 0.35;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        o.connect(f);
        f.connect(g);
        g.connect(c.destination);

        o.start(t);
        o.stop(t + dur);
      });
    });
  }

  playIppon() {
    const c = this.getContext();
    if (!c) return;

    const n = c.currentTime;
    const chords = [
      { t: 0.0, dur: 0.15, freqs: [73.42, 146.83, 220.0, 293.66] },
      {
        t: 0.16,
        dur: 1.8,
        freqs: [65.41, 130.81, 196.0, 261.63, 329.63, 392.0, 523.25],
      },
    ];
    const harmonics = [1, 2, 3];
    const vols = [0.28, 0.12, 0.05];

    chords.forEach((h) => {
      h.freqs.forEach((f) => {
        harmonics.forEach((harm, idx) => {
          const o = c.createOscillator();
          const fl = c.createBiquadFilter();
          const g = c.createGain();

          o.type = idx === 0 ? "triangle" : "sawtooth";
          o.frequency.setValueAtTime(f * harm, n + h.t);

          fl.type = "lowpass";
          fl.frequency.setValueAtTime(f * 10, n + h.t);
          fl.frequency.exponentialRampToValueAtTime(f * 1.5, n + h.t + h.dur);

          const v = vols[idx];
          g.gain.setValueAtTime(0.001, n + h.t);
          g.gain.linearRampToValueAtTime(v, n + h.t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, n + h.t + h.dur);

          o.connect(fl);
          fl.connect(g);
          g.connect(c.destination);

          o.start(n + h.t);
          o.stop(n + h.t + h.dur);
        });
      });
    });
  }

  playFailed() {
    const c = this.getContext();
    if (!c) return;

    const n = c.currentTime;
    const play = (t: number, dur: number, f: number, drop = 0) => {
      const o = c.createOscillator();
      const fl = c.createBiquadFilter();
      const g = c.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f, n + t);
      if (drop) {
        o.frequency.exponentialRampToValueAtTime(f * 0.78, n + t + dur);
      }
      fl.type = "lowpass";
      fl.frequency.setValueAtTime(f * 4, n + t);
      g.gain.setValueAtTime(0.22, n + t);
      g.gain.exponentialRampToValueAtTime(0.001, n + t + dur);
      o.connect(fl);
      fl.connect(g);
      g.connect(c.destination);
      o.start(n + t);
      o.stop(n + t + dur);
    };

    play(0.0, 0.22, 174.61);
    play(0.24, 0.22, 164.81);
    play(0.48, 0.22, 155.56);
    play(0.72, 1.1, 146.83, 1);
  }

  playWinnerFanfare() {
    const c = this.getContext();
    if (!c) return;

    const n = c.currentTime;
    const play = (t: number, dur: number, freqs: number[]) =>
      freqs.forEach((f) => {
        const o = c.createOscillator();
        const fl = c.createBiquadFilter();
        const g = c.createGain();
        o.type = "sawtooth";
        o.frequency.value = f;
        fl.type = "lowpass";
        fl.frequency.setValueAtTime(f * 6, n + t);
        g.gain.setValueAtTime(0.25 / freqs.length, n + t);
        g.gain.exponentialRampToValueAtTime(0.001, n + t + dur);
        o.connect(fl);
        fl.connect(g);
        g.connect(c.destination);
        o.start(n + t);
        o.stop(n + t + dur);
      });

    play(0.0, 0.12, [196.0]);
    play(0.12, 0.12, [261.63]);
    play(0.24, 0.12, [329.63]);
    play(0.36, 0.22, [392.0]);
    play(0.62, 0.16, [329.63]);
    play(0.8, 1.4, [130.81, 261.63, 329.63, 392.0]);
  }
}

export const soundFX = new SoundEffects();