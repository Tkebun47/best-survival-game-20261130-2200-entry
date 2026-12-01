// Pulau Senja — every sound is synthesized with WebAudio: no audio files,
// no network, just oscillators and filtered noise. The context is created
// lazily on the first user gesture so browsers allow it.
export function createSoundBank() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  function noiseBurst(duration, volume, lowpass) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    chop() {
      noiseBurst(0.09, 0.35, 900);
      tone(180, 0.08, 'triangle', 0.2, 90);
    },
    mine() {
      tone(320, 0.07, 'square', 0.12, 140);
      noiseBurst(0.06, 0.25, 2400);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.22, 990);
    },
    hit() {
      noiseBurst(0.1, 0.3, 1400);
      tone(220, 0.1, 'sawtooth', 0.14, 110);
    },
    hurt() {
      tone(140, 0.22, 'sawtooth', 0.2, 70);
    },
    growl() {
      tone(65, 0.5, 'sawtooth', 0.05, 48);
    },
    build() {
      tone(392, 0.1, 'triangle', 0.2);
      setTimeout(() => tone(523, 0.12, 'triangle', 0.2), 90);
      setTimeout(() => tone(659, 0.16, 'triangle', 0.2), 180);
    },
    eat() {
      tone(300, 0.07, 'sine', 0.2, 420);
      setTimeout(() => tone(360, 0.07, 'sine', 0.18, 480), 90);
    },
    cook() {
      noiseBurst(0.35, 0.22, 1200);
      tone(240, 0.3, 'triangle', 0.14, 520);
      setTimeout(() => tone(330, 0.2, 'triangle', 0.12, 440), 180);
    },
    denied() {
      tone(160, 0.12, 'square', 0.1, 120);
    },
    nightfall() {
      tone(98, 0.6, 'sine', 0.16, 65);
      setTimeout(() => tone(147, 0.6, 'sine', 0.12, 98), 250);
    },
    thunder() {
      noiseBurst(0.7, 0.4, 320);
      tone(55, 0.8, 'sine', 0.25, 38);
      setTimeout(() => noiseBurst(0.5, 0.25, 200), 150);
    },
    trap() {
      noiseBurst(0.08, 0.4, 3000);
      tone(190, 0.12, 'square', 0.16, 90);
    },
    torch() {
      noiseBurst(0.25, 0.2, 1800);
      tone(520, 0.15, 'triangle', 0.14, 780);
    },
    sleep() {
      tone(523, 0.25, 'sine', 0.14, 392);
      setTimeout(() => tone(392, 0.3, 'sine', 0.14, 330), 220);
    },
    wolfDown() {
      tone(440, 0.12, 'triangle', 0.18, 660);
      setTimeout(() => tone(660, 0.18, 'triangle', 0.18, 880), 100);
    },
    win() {
      [523, 659, 784, 1047].forEach((frequency, i) => {
        setTimeout(() => tone(frequency, 0.3, 'triangle', 0.2), i * 140);
      });
    },
    lose() {
      [392, 330, 262, 196].forEach((frequency, i) => {
        setTimeout(() => tone(frequency, 0.35, 'sine', 0.16), i * 170);
      });
    },
  };
}
