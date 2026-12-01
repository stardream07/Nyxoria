import { useEffect, useRef } from 'react';
import type { AmbienceKey } from './design';

/**
 * Procedural ambience with the Web Audio API: no audio files to download or store.
 * Sound only starts after the reader turns it on (browsers require a user gesture).
 */
type Voice = { out: GainNode; stop: () => void };

let ctx: AudioContext | null = null;
function audio(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  return ctx;
}

function noiseBuffer(c: AudioContext, kind: 'white' | 'brown'): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  return buf;
}

function loopNoise(c: AudioContext, kind: 'white' | 'brown') {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, kind);
  src.loop = true;
  return src;
}

function build(sound: Exclude<AmbienceKey, 'none'>): Voice {
  const c = audio();
  const out = c.createGain();
  out.gain.value = 0;
  out.connect(c.destination);
  const stops: (() => void)[] = [];
  const timers: number[] = [];

  if (sound === 'rain' || sound === 'wind' || sound === 'fire') {
    const src = loopNoise(c, sound === 'rain' ? 'white' : 'brown');
    const f = c.createBiquadFilter();
    f.type = sound === 'rain' ? 'bandpass' : 'lowpass';
    f.frequency.value = sound === 'rain' ? 1800 : sound === 'wind' ? 500 : 300;
    f.Q.value = sound === 'rain' ? 0.6 : 0.8;
    const g = c.createGain();
    g.gain.value = sound === 'rain' ? 0.5 : 0.9;
    src.connect(f).connect(g).connect(out);
    if (sound === 'wind') {
      const lfo = c.createOscillator();
      const depth = c.createGain();
      lfo.frequency.value = 0.08;
      depth.gain.value = 320;
      lfo.connect(depth).connect(f.frequency);
      lfo.start();
      stops.push(() => lfo.stop());
    }
    src.start();
    stops.push(() => src.stop());
    if (sound === 'fire') {
      const crackle = () => {
        const b = c.createBufferSource();
        b.buffer = noiseBuffer(c, 'white');
        const hp = c.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2500;
        const e = c.createGain();
        const t = c.currentTime;
        e.gain.setValueAtTime(0.25 * Math.random(), t);
        e.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        b.connect(hp).connect(e).connect(out);
        b.start(t);
        b.stop(t + 0.06);
        timers.push(window.setTimeout(crackle, 80 + Math.random() * 500));
      };
      crackle();
    }
  } else if (sound === 'drone') {
    [55, 82.4, 110.3].forEach((hz, i) => {
      const o = c.createOscillator();
      o.type = i === 1 ? 'triangle' : 'sine';
      o.frequency.value = hz;
      o.detune.value = i * 4;
      const g = c.createGain();
      g.gain.value = 0.18 / (i + 1);
      o.connect(g).connect(out);
      o.start();
      stops.push(() => o.stop());
    });
  } else if (sound === 'chimes') {
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const ring = () => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = notes[Math.floor(Math.random() * notes.length)];
      const e = c.createGain();
      const t = c.currentTime;
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      e.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
      o.connect(e).connect(out);
      o.start(t);
      o.stop(t + 3.6);
      timers.push(window.setTimeout(ring, 1400 + Math.random() * 3200));
    };
    ring();
  } else if (sound === 'heartbeat') {
    const beat = () => {
      const t = c.currentTime;
      [0, 0.28].forEach((off, i) => {
        const o = c.createOscillator();
        o.frequency.value = 48;
        const e = c.createGain();
        e.gain.setValueAtTime(0.0001, t + off);
        e.gain.exponentialRampToValueAtTime(i ? 0.5 : 0.8, t + off + 0.02);
        e.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.25);
        o.connect(e).connect(out);
        o.start(t + off);
        o.stop(t + off + 0.3);
      });
      timers.push(window.setTimeout(beat, 1050));
    };
    beat();
  }
  return {
    out,
    stop: () => {
      timers.forEach((t) => window.clearTimeout(t));
      stops.forEach((s) => {
        try {
          s();
        } catch {
          /* already stopped */
        }
      });
      out.disconnect();
    },
  };
}

/** Plays one ambience at a time and crossfades when the sound changes. */
export function useAmbience(enabled: boolean, sound: AmbienceKey, volume: number) {
  const voice = useRef<{ key: AmbienceKey; v: Voice } | null>(null);

  useEffect(() => {
    const fadeOut = (v: Voice) => {
      const c = audio();
      v.out.gain.cancelScheduledValues(c.currentTime);
      v.out.gain.setTargetAtTime(0, c.currentTime, 0.6);
      window.setTimeout(() => v.stop(), 2500);
    };
    if (!enabled || sound === 'none') {
      if (voice.current) fadeOut(voice.current.v);
      voice.current = null;
      return;
    }
    const c = audio();
    void c.resume();
    if (voice.current?.key === sound) {
      voice.current.v.out.gain.setTargetAtTime(volume, c.currentTime, 0.4);
      return;
    }
    if (voice.current) fadeOut(voice.current.v);
    const v = build(sound);
    v.out.gain.setTargetAtTime(volume, c.currentTime, 0.8);
    voice.current = { key: sound, v };
  }, [enabled, sound, volume]);

  useEffect(
    () => () => {
      if (voice.current) voice.current.v.stop();
      voice.current = null;
    },
    [],
  );
}
