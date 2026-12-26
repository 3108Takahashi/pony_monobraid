// Synthesized Dark Gothic Web Audio API: SFX + Procedural Cathedral Organ BGM & Boss Theme
class DarkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmMode = 'none'; // 'none' | 'title' | 'explore' | 'boss'
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bossTracks = {};
    this.bossTheme = 'cathedral';
    this.titleTrack = null;
    this.endingTrack = null;
  }

  ensureEndingTrack() {
    if (!this.endingTrack) {
      this.endingTrack = new Audio('assets/ending_bgm.mp3');
      this.endingTrack.loop = true;
      this.endingTrack.volume = 0.55;
      this.endingTrack.preload = 'auto';
    }
    return this.endingTrack;
  }

  ensureTitleTrack() {
    if (!this.titleTrack) {
      this.titleTrack = new Audio('assets/title_bgm.mp3');
      this.titleTrack.loop = true;
      this.titleTrack.volume = 0.55;
      this.titleTrack.preload = 'auto';
    }
    return this.titleTrack;
  }

  ensureBossTrack(theme = 'cathedral') {
    const key = ({ cathedral: 'cathedral', water: 'water', desert: 'desert', snow: 'snow' })[theme] || 'cathedral';
    if (!this.bossTracks[key]) {
      const src = {
        cathedral: 'assets/boss_bgm.mp3',
        water: 'assets/boss_bgm2.mp3',
        desert: 'assets/boss_bgm3.mp3',
        snow: 'assets/boss_bgm4.mp3'
      }[key];
      const tr = new Audio(src);
      tr.loop = true;
      tr.volume = 0.55;
      tr.preload = 'auto';
      this.bossTracks[key] = tr;
    }
    return this.bossTracks[key];
  }

  stopAllBossTracks() {
    for (const k of Object.keys(this.bossTracks)) {
      this.bossTracks[k].pause();
      this.bossTracks[k].currentTime = 0;
    }
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureBossTrack();
  }

  setMuted(m) {
    this.muted = m;
    if (m) {
      this.stopBgmTimer();
      for (const k of Object.keys(this.bossTracks)) this.bossTracks[k].pause();
      if (this.titleTrack) this.titleTrack.pause();
      if (this.endingTrack) this.endingTrack.pause();
    } else if (this.bgmMode === 'boss') {
      this.ensureBossTrack(this.bossTheme).play().catch(() => {});
    } else if (this.bgmMode === 'title') {
      this.ensureTitleTrack().play().catch(() => {});
    } else if (this.bgmMode === 'ending') {
      this.ensureEndingTrack().play().catch(() => {});
    } else if (this.bgmMode !== 'none') {
      this.startBgmLoop();
    }
  }

  setBgm(mode, theme = 'cathedral') {
    if (this.bgmMode === mode && (mode !== 'boss' || this.bossTheme === theme)) {
      // Retry play if browser autoplay previously blocked title/ending/boss track
      if (mode === 'title' && !this.muted && this.titleTrack && this.titleTrack.paused) {
        this.titleTrack.play().catch(() => {});
      } else if (mode === 'ending' && !this.muted && this.endingTrack && this.endingTrack.paused) {
        this.endingTrack.play().catch(() => {});
      } else if (mode === 'boss' && !this.muted) {
        const bt = this.ensureBossTrack(this.bossTheme);
        if (bt.paused) bt.play().catch(() => {});
      }
      return;
    }
    this.bgmMode = mode;
    this.bgmStep = 0;
    this.stopBgmTimer();
    if (mode === 'title') {
      this.stopAllBossTracks();
      if (this.endingTrack) { this.endingTrack.pause(); this.endingTrack.currentTime = 0; }
      const track = this.ensureTitleTrack();
      track.currentTime = 0;
      if (!this.muted) track.play().catch(() => {});
    } else if (mode === 'boss') {
      if (this.titleTrack) { this.titleTrack.pause(); this.titleTrack.currentTime = 0; }
      if (this.endingTrack) { this.endingTrack.pause(); this.endingTrack.currentTime = 0; }
      this.stopAllBossTracks();
      this.bossTheme = theme || 'cathedral';
      const track = this.ensureBossTrack(this.bossTheme);
      track.currentTime = 0;
      if (!this.muted) track.play().catch(() => {});
    } else if (mode === 'ending') {
      if (this.titleTrack) { this.titleTrack.pause(); this.titleTrack.currentTime = 0; }
      this.stopAllBossTracks();
      const track = this.ensureEndingTrack();
      track.currentTime = 0;
      if (!this.muted) track.play().catch(() => {});
    } else {
      if (this.titleTrack) { this.titleTrack.pause(); this.titleTrack.currentTime = 0; }
      this.stopAllBossTracks();
      if (this.endingTrack) { this.endingTrack.pause(); this.endingTrack.currentTime = 0; }
      if (mode !== 'none' && !this.muted) {
        this.startBgmLoop();
      }
    }
  }

  stopBgmTimer() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  startBgmLoop() {
    this.stopBgmTimer();
    const intervalMs = this.bgmMode === 'boss' ? 420 : 1850;
    const tick = () => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      if (this.bgmMode === 'explore') {
        // Slow melancholic gothic cathedral organ progression (D minor / Phrygian)
        const chords = [
          [73.42, 110.0, 146.83, 174.61], // Dm
          [69.30, 110.0, 138.59, 164.81], // A/C# eerie
          [65.41, 98.00, 130.81, 155.56], // Cm/G
          [73.42, 103.83, 146.83, 164.81] // Dm(b5)
        ];
        const ch = chords[this.bgmStep % chords.length];
        for (let i = 0; i < ch.length; i++) {
          this.playPad(ch[i], 2.1, i === 0 ? 'triangle' : 'sine', i === 0 ? 0.042 : 0.022);
        }
        // Occasional distant cathedral bell overtone
        if (this.bgmStep % 4 === 0) {
          this.playTone(293.66, 292.0, 1.8, 'sine', 0.018);
        }
      } else if (this.bgmMode === 'boss') {
        // Urgent Dark Souls low-organ + bell ostinato
        const bassSeq = [73.42, 73.42, 87.31, 77.78, 73.42, 65.41, 69.30, 73.42];
        const f = bassSeq[this.bgmStep % bassSeq.length];
        this.playTone(f, f * 0.98, 0.36, 'sawtooth', 0.036);
        this.playTone(f * 2, f * 1.98, 0.32, 'triangle', 0.024);
        if (this.bgmStep % 2 === 0) {
          this.playNoise(0.08, 180, 0.05); // solemn war drum pulse
        }
        if (this.bgmStep % 8 === 0) {
          this.playTone(220.0, 218.0, 0.9, 'sine', 0.035);
          this.playTone(311.13, 309.0, 0.8, 'triangle', 0.022);
        }
      }
      this.bgmStep++;
    };
    tick();
    this.bgmTimer = setInterval(tick, intervalMs);
  }

  playPad(freq, duration, type = 'sine', volume = 0.03) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(volume, now + duration * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  playTone(freq, endFreq, duration, type = 'sine', volume = 0.15) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise(duration, filterFreq = 800, volume = 0.18) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.4));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  bowSlam() {
    this.playNoise(0.16, 520, 0.22);
    this.playTone(180, 65, 0.14, 'triangle', 0.18);
  }

  spinAttack() {
    this.playNoise(0.32, 1100, 0.2);
    this.playTone(320, 140, 0.28, 'sawtooth', 0.1);
    this.playTone(480, 220, 0.25, 'sine', 0.08);
  }

  chargeTick(progress) {
    this.playTone(160 + progress * 240, 180 + progress * 260, 0.06, 'sine', 0.05);
  }

  hit() {
    this.playNoise(0.11, 320, 0.28);
    this.playTone(120, 42, 0.12, 'square', 0.14);
  }

  playerHurt() {
    this.playNoise(0.22, 220, 0.3);
    this.playTone(140, 50, 0.25, 'sawtooth', 0.16);
  }

  dodge() {
    this.playNoise(0.12, 1400, 0.12);
  }

  footstep(stepIdx = 0) {
    const jitter = 0.95 + Math.random() * 0.1;
    const pitch = (stepIdx % 2 === 0 ? 1.0 : 0.91) * jitter;
    this.playNoise(0.045, 720 * pitch, 0.055);
    this.playTone(95 * pitch, 48 * pitch, 0.04, 'triangle', 0.035);
  }

  shardPickup() {
    this.playTone(620, 880, 0.12, 'sine', 0.09);
  }

  shrineChime() {
    this.playTone(220, 220, 0.6, 'sine', 0.12);
    setTimeout(() => this.playTone(330, 330, 0.6, 'sine', 0.1), 90);
    setTimeout(() => this.playTone(440, 440, 0.8, 'triangle', 0.09), 180);
  }

  bellToll() {
    this.playTone(146.83, 145.5, 1.5, 'sine', 0.16);
    this.playTone(220.0, 218.5, 1.2, 'triangle', 0.09);
    this.playTone(440.0, 435.0, 0.8, 'sine', 0.04);
  }

  severTail() {
    this.playNoise(0.35, 1600, 0.3);
    this.playTone(520, 90, 0.4, 'sawtooth', 0.16);
    setTimeout(() => this.playTone(110, 55, 0.7, 'triangle', 0.18), 150);
  }

  // Massive multi-layered cathedral thunderclap + sky-splitting crack + rolling sub-bass rumble
  thunderStrike(intensity = 1.0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sr = this.ctx.sampleRate;

    // 1. Blinding sharp electric crack (high-frequency snap)
    const crackLen = Math.floor(sr * 0.14);
    const crackBuf = this.ctx.createBuffer(1, crackLen, sr);
    const cd = crackBuf.getChannelData(0);
    for (let i = 0; i < crackLen; i++) {
      cd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / crackLen, 2.2);
    }
    const crackSrc = this.ctx.createBufferSource();
    crackSrc.buffer = crackBuf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1900, now);
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.45 * intensity, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    crackSrc.connect(hp); hp.connect(crackGain); crackGain.connect(this.ctx.destination);
    crackSrc.start(now);

    // 2. Sky-tearing mid-range roar (sweeping lowpass + rolling thunder modulation)
    const roarDur = 1.75 * intensity;
    const roarLen = Math.floor(sr * roarDur);
    const roarBuf = this.ctx.createBuffer(1, roarLen, sr);
    const rd = roarBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < roarLen; i++) {
      const t = i / sr;
      // Brown-ish heavy noise with rolling echo swells
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.08 * white) / 1.08;
      const env = Math.exp(-t * 1.55) * (0.72 + 0.28 * Math.sin(t * 19) * Math.cos(t * 7));
      rd[i] = Math.max(-1, Math.min(1, (white * 0.35 + lastOut * 2.8) * env));
    }
    const roarSrc = this.ctx.createBufferSource();
    roarSrc.buffer = roarBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + roarDur * 0.85);
    const roarGain = this.ctx.createGain();
    roarGain.gain.setValueAtTime(0.68 * intensity, now);
    roarGain.gain.exponentialRampToValueAtTime(0.002, now + roarDur);
    roarSrc.connect(lp); lp.connect(roarGain); roarGain.connect(this.ctx.destination);
    roarSrc.start(now + 0.015);

    // 3. Chest-rattling sub-bass impact shockwave (68Hz -> 24Hz)
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(72, now);
    subOsc.frequency.exponentialRampToValueAtTime(24, now + 1.15);
    subGain.gain.setValueAtTime(0.46 * intensity, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    subOsc.connect(subGain); subGain.connect(this.ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 1.3);
  }

  death() {
    this.playTone(110, 45, 0.9, 'sawtooth', 0.15);
    this.playTone(82, 36, 1.1, 'triangle', 0.18);
  }
}

window.DarkAudio = DarkAudio;
