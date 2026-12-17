/**
 * THE BOUNDARY TREE — Procedural Web Audio Engine
 * Zero external MP3s: generates ambient suspense drone, heartbeat pulse,
 * crisp UI clicks, static glitch transient, and phone vibration cues.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.droneGain = null;
      this.droneFilter = null;
      this.oscA = null;
      this.oscB = null;
      this.oscSub = null;
      this.lfo = null;

      this.enabled = false;
      this.currentScene = 0;
      this.heartbeatTimer = null;
      this.noiseBuffer = null;
    }

    initContext() {
      if (this.ctx) return;

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.buildNoiseBuffer();
      this.startAmbientDrone();
    }

    buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.5;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    startAmbientDrone() {
      const t = this.ctx.currentTime;

      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.setValueAtTime(160, t);
      this.droneFilter.Q.setValueAtTime(1.8, t);

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.setValueAtTime(0.16, t);

      // Slow detuned dark oscillators (A1 ~ 55Hz)
      this.oscA = this.ctx.createOscillator();
      this.oscA.type = 'sine';
      this.oscA.frequency.setValueAtTime(55, t);

      this.oscB = this.ctx.createOscillator();
      this.oscB.type = 'triangle';
      this.oscB.frequency.setValueAtTime(55.45, t);

      this.oscSub = this.ctx.createOscillator();
      this.oscSub.type = 'sine';
      this.oscSub.frequency.setValueAtTime(82.4, t); // E2 haunting fifth

      const subGain = this.ctx.createGain();
      subGain.gain.setValueAtTime(0.28, t);

      // Slow filter breathing LFO
      this.lfo = this.ctx.createOscillator();
      this.lfo.type = 'sine';
      this.lfo.frequency.setValueAtTime(0.08, t);

      const lfoGain = this.ctx.createGain();
      lfoGain.gain.setValueAtTime(55, t);

      this.lfo.connect(lfoGain);
      lfoGain.connect(this.droneFilter.frequency);

      this.oscA.connect(this.droneFilter);
      this.oscB.connect(this.droneFilter);
      this.oscSub.connect(subGain);
      subGain.connect(this.droneFilter);

      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);

      this.oscA.start(t);
      this.oscB.start(t);
      this.oscSub.start(t);
      this.lfo.start(t);
    }

    toggle() {
      this.initContext();
      this.enabled = !this.enabled;

      if (!this.ctx) return this.enabled;

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const t = this.ctx.currentTime;

      if (this.enabled) {
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), t);
        this.masterGain.gain.linearRampToValueAtTime(0.45, t + 0.65);
        this.startHeartbeatLoop();
        this.playClick(920);
      } else {
        this.playClick(540);
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, t);
        this.masterGain.gain.linearRampToValueAtTime(0.0001, t + 0.35);
        this.stopHeartbeatLoop();
      }

      return this.enabled;
    }

    setScene(sceneIndex) {
      this.currentScene = sceneIndex;
      if (!this.ctx || !this.enabled) return;

      const t = this.ctx.currentTime;
      // Gently tune drone filter & root harmonic tension per scene
      const sceneProfiles = {
        0: { filter: 150, subFreq: 82.4, droneVol: 0.16 },
        1: { filter: 180, subFreq: 82.4, droneVol: 0.17 },
        2: { filter: 220, subFreq: 77.8, droneVol: 0.2 },
        3: { filter: 290, subFreq: 73.4, droneVol: 0.22 },
        4: { filter: 320, subFreq: 69.3, droneVol: 0.24 },
        5: { filter: 240, subFreq: 82.4, droneVol: 0.15 },
        6: { filter: 195, subFreq: 73.4, droneVol: 0.21 }
      };

      const profile = sceneProfiles[sceneIndex] || sceneProfiles[0];
      this.droneFilter.frequency.setTargetAtTime(profile.filter, t, 0.9);
      this.oscSub.frequency.setTargetAtTime(profile.subFreq, t, 1.1);
      this.droneGain.gain.setTargetAtTime(profile.droneVol, t, 0.8);
    }

    startHeartbeatLoop() {
      this.stopHeartbeatLoop();
      const tick = () => {
        if (!this.enabled || !this.ctx) return;
        // Subtle heartbeat presence from Scene 1 onward (faster in Scene 4)
        if (this.currentScene >= 1 && this.currentScene <= 5) {
          this.triggerHeartbeatPulse(this.currentScene === 4 ? 0.22 : 0.14);
        }
        const interval = this.currentScene === 4 ? 760 : this.currentScene === 3 ? 840 : 1120;
        this.heartbeatTimer = global.setTimeout(tick, interval);
      };
      this.heartbeatTimer = global.setTimeout(tick, 450);
    }

    stopHeartbeatLoop() {
      if (this.heartbeatTimer) {
        global.clearTimeout(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
    }

    triggerHeartbeatPulse(peakGain = 0.15) {
      if (!this.ctx || !this.enabled) return;
      const t = this.ctx.currentTime;

      const beat = (offset, startFreq, endFreq, vol) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startFreq, t + offset);
        osc.frequency.exponentialRampToValueAtTime(endFreq, t + offset + 0.14);

        gain.gain.setValueAtTime(0.0001, t + offset);
        gain.gain.linearRampToValueAtTime(vol, t + offset + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.18);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t + offset);
        osc.stop(t + offset + 0.2);
      };

      // Lub-dub
      beat(0, 76, 34, peakGain);
      beat(0.19, 64, 30, peakGain * 0.72);
    }

    playClick(freq = 860) {
      if (!this.ctx || (!this.enabled && freq !== 540)) return;
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.48, t + 0.045);

      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.055);
    }

    playChatTick(isIncoming = false) {
      if (!this.ctx || !this.enabled) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isIncoming ? 620 : 780, t);
      osc.frequency.exponentialRampToValueAtTime(isIncoming ? 480 : 600, t + 0.05);

      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.06);
    }

    playPhoneBuzz() {
      if (!this.ctx || !this.enabled) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.03);
      gain.gain.setValueAtTime(0.06, t + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    }

    playClueReveal() {
      if (!this.ctx || !this.enabled) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(528, t);
      osc.frequency.exponentialRampToValueAtTime(792, t + 0.28);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.48);
    }

    playGlitchBurst() {
      if (!this.ctx || !this.enabled || !this.noiseBuffer) return;
      const t = this.ctx.currentTime;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(1400, t);
      bandpass.Q.setValueAtTime(1.2, t);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, t);
      noiseGain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);

      src.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.28);

      // Sub drop
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(115, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.42);
      subGain.gain.setValueAtTime(0.24, t);
      subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      sub.connect(subGain);
      subGain.connect(this.masterGain);
      sub.start(t);
      sub.stop(t + 0.46);
    }

    playChoiceReaction(choice) {
      if (!this.ctx || !this.enabled) return;
      if (choice === 'lock') {
        this.playClick(340);
        global.setTimeout(() => this.playClick(260), 110);
      } else {
        this.playGlitchBurst();
      }
    }
  }

  global.BoundaryAudio = new SoundEngine();
})(window);
