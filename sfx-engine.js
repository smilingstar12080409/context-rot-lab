/**
 * VisualEngine Lab — Episode A7 Procedural WebAudio Micro-SFX Engine
 * Zero external files, zero copyright risk, muteable.
 */
(() => {
  'use strict';

  class SfxEngine {
    constructor() {
      this.enabled = true;
      this.ctx = null;
      this.lastTick = 0;
    }

    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playTick(pitchBoost = 0) {
      const now = performance.now();
      if (now - this.lastTick < 48) return;
      this.lastTick = now;
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480 + pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.032);
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.038);
    }

    playRecover() {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      [659.25, 987.77].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + i * 0.065);
        gain.gain.setValueAtTime(0.001, t + i * 0.065);
        gain.gain.linearRampToValueAtTime(0.085, t + i * 0.065 + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t + i * 0.065);
        osc.stop(t + i * 0.065 + 0.21);
      });
    }

    playRotDrop() {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(168, t);
      osc.frequency.exponentialRampToValueAtTime(54, t + 0.32);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(390, t);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    }
  }

  window.ContextLabSfx = new SfxEngine();
})();
