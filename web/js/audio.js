// ============================================================================
// ViperPad 4.37 — Web Audio API Tactile Mechanical Switch Synthesizer
// ============================================================================

class TactileAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  setEnabled(flag) {
    this.enabled = !!flag;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  play(kind = 'key') {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'guard') {
      // Metallic spring-loaded guard snap
      this._burst(ctx, now, 1150, 320, 0.045, 0.14, 'triangle');
      this._burst(ctx, now + 0.025, 2200, 900, 0.03, 0.09, 'square');
      return;
    }

    if (kind === 'rotary') {
      // Heavy mechanical detent clunk
      this._burst(ctx, now, 520, 140, 0.035, 0.16, 'triangle');
      this._burst(ctx, now + 0.008, 1600, 800, 0.015, 0.07, 'sine');
      return;
    }

    if (kind === 'toggle') {
      // Crisp MIL-SPEC toggle snap
      this._burst(ctx, now, 950, 260, 0.032, 0.14, 'triangle');
      this._burst(ctx, now + 0.01, 2600, 1200, 0.014, 0.07, 'square');
      return;
    }

    if (kind === 'warn') {
      // Brief avionics chime
      this._burst(ctx, now, 880, 880, 0.07, 0.08, 'sine');
      return;
    }

    // Standard ICP / OSB tactile microswitch click
    this._burst(ctx, now, 1750, 520, 0.022, 0.11, 'triangle');
  }

  _burst(ctx, startTime, freqStart, freqEnd, duration, gainPeak, type) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}

export const tactileAudio = new TactileAudio();
