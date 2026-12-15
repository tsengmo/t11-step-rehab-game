/* ============ Sound: synthesized sound effects and background music ============
 * Everything is generated with the Web Audio API, so there are no audio files to
 * download or license. Browsers (especially iPad Safari) only allow audio after a
 * touch/click, so Sound.unlock() is called from the first user gesture.
 *
 *   Sound.unlock()                 start the audio engine + music (call from a gesture)
 *   Sound.sfx.move / confirm / start / slide / jump / wrong / weak / ping(level)
 *                 / win / timeUp / levelUp
 *   Sound.setMood('menu'|'play')   music intensity
 *   Sound.setMusic(on) / setSfx(on) / setMusicVol(v) / setSfxVol(v)
 */
const Sound = (function () {
  const KEY = 'limbFitAudio_v1';
  let ctx = null, master, comp, musicGain, sfxGain, delay, delayGain, noiseBuf;
  let timer = null, step = 0, nextTime = 0, mood = 'menu', started = false;
  const S = { music: true, sfx: true, musicVol: 0.55, sfxVol: 0.85 };

  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* ignore */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
      master = ctx.createGain(); master.gain.value = 0.9;
      musicGain = ctx.createGain(); sfxGain = ctx.createGain();
      // soft echo shared by the music (gives the space a "moonlit" feel)
      delay = ctx.createDelay(1.0); delay.delayTime.value = 0.34;
      const fb = ctx.createGain(); fb.gain.value = 0.32;
      delayGain = ctx.createGain(); delayGain.gain.value = 0.35;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
      delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(delayGain); delayGain.connect(musicGain);
      musicGain.connect(comp); sfxGain.connect(comp); comp.connect(master); master.connect(ctx.destination);
      // white noise buffer for whooshes and hats
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      applyVolumes(true);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function applyVolumes(instant) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const mv = S.music ? S.musicVol * 0.85 : 0;
    const sv = S.sfx ? S.sfxVol : 0;
    if (instant) { musicGain.gain.value = mv; sfxGain.gain.value = sv; }
    else {
      musicGain.gain.setTargetAtTime(mv, t, 0.08);
      sfxGain.gain.setTargetAtTime(sv, t, 0.05);
    }
  }

  /* One enveloped oscillator note. */
  function tone(freq, t, dur, o) {
    o = o || {};
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t + dur * (o.slideTime || 1));
    if (o.detune) osc.detune.value = o.detune;
    const vol = o.vol == null ? 0.2 : o.vol;
    const a = o.attack == null ? 0.005 : o.attack;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + 0.02));
    let node = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp;
      osc.connect(f); node = f;
    }
    node.connect(g);
    g.connect(o.dest || sfxGain);
    if (o.send) { const s = ctx.createGain(); s.gain.value = o.send; g.connect(s); s.connect(delay); }
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  /* Filtered noise burst (whoosh / hat). */
  function noise(t, dur, o) {
    o = o || {};
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f0 || 1000, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.vol || 0.15, t + (o.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(o.dest || sfxGain);
    src.start(t); src.stop(t + dur + 0.05);
  }

  /* ---------- Sound effects ---------- */
  function run(fn) { if (!S.sfx || !ensure()) return; fn(ctx.currentTime + 0.005); }
  const sfx = {
    move()    { run(t => { tone(660, t, 0.07, { type: 'triangle', vol: 0.22 }); tone(990, t + 0.045, 0.07, { type: 'sine', vol: 0.12 }); }); },
    confirm() { run(t => { tone(523, t, 0.12, { type: 'triangle', vol: 0.25 }); tone(784, t + 0.08, 0.2, { type: 'triangle', vol: 0.25 }); tone(1568, t + 0.08, 0.2, { type: 'sine', vol: 0.07 }); }); },
    start()   { run(t => { [392, 494, 587, 784].forEach((f, i) => tone(f, t + i * 0.075, 0.2, { type: 'triangle', vol: 0.24 })); tone(1175, t + 0.3, 0.35, { type: 'sine', vol: 0.12 }); }); },
    slide()   { run(t => { noise(t, 0.24, { f0: 500, f1: 2400, q: 0.9, vol: 0.14, attack: 0.04 }); tone(110, t, 0.12, { type: 'sine', vol: 0.18, slideTo: 70 }); }); },
    jump()    { run(t => { tone(280, t, 0.2, { type: 'sine', vol: 0.3, slideTo: 760, slideTime: 0.8 }); tone(1200, t + 0.15, 0.18, { type: 'sine', vol: 0.1 }); }); },
    wrong()   { run(t => { tone(170, t, 0.28, { type: 'sawtooth', vol: 0.16, slideTo: 105, lp: 700 }); tone(160, t + 0.14, 0.2, { type: 'sawtooth', vol: 0.1, lp: 600 }); }); },
    weak()    { run(t => { tone(247, t, 0.1, { type: 'triangle', vol: 0.16 }); tone(220, t + 0.1, 0.14, { type: 'triangle', vol: 0.14 }); }); },
    ping(level) {
      run(t => { const f = [660, 880, 1175][Math.max(0, Math.min(2, (level || 1) - 1))]; tone(f, t, 0.1, { type: 'sine', vol: 0.12 }); });
    },
    levelUp() { run(t => { [523, 659, 880].forEach((f, i) => tone(f, t + i * 0.07, 0.18, { type: 'triangle', vol: 0.2 })); }); },
    win() {
      run(t => {
        const n = [523.25, 659.25, 783.99, 1046.5];
        n.forEach((f, i) => { tone(f, t + i * 0.12, 0.3, { type: 'triangle', vol: 0.26 }); tone(f * 2, t + i * 0.12, 0.2, { type: 'sine', vol: 0.06 }); });
        const t2 = t + 0.55;
        [523.25, 659.25, 783.99, 1046.5].forEach(f => tone(f, t2, 1.1, { type: 'triangle', vol: 0.15, attack: 0.02 }));
        [1318.5, 1568, 2093].forEach((f, i) => tone(f, t2 + 0.1 + i * 0.09, 0.4, { type: 'sine', vol: 0.07 }));
      });
    },
    timeUp() { run(t => { [659, 523, 392, 262].forEach((f, i) => tone(f, t + i * 0.13, 0.28, { type: 'triangle', vol: 0.24 })); }); }
  };

  /* ---------- Background music ----------
   * Four-bar loop C - Am - F - G. Calm pad + soft arpeggio + sparse bell melody in
   * "menu" mood; the "play" mood adds bass, a light kick and hats and speeds up.
   */
  const CHORDS = [
    { root: 48, tones: [0, 4, 7] },    // C
    { root: 45, tones: [0, 3, 7] },    // Am
    { root: 41, tones: [0, 4, 7] },    // F
    { root: 43, tones: [0, 4, 7] }     // G
  ];
  const PENTA = [60, 62, 64, 67, 69, 72, 74, 76];
  const ARP = [0, 1, 2, 3, 2, 1, 2, 1];
  let melIdx = 3;

  function bpm() { return mood === 'play' ? 108 : 82; }

  function scheduleStep(i, t) {
    const bar = Math.floor(i / 16) % 4;
    const pos = i % 16;
    const ch = CHORDS[bar];
    const play = mood === 'play';
    const spb = 60 / bpm();

    if (pos === 0) {                                  // pad chord for the whole bar
      ch.tones.forEach((iv, k) => {
        tone(mtof(ch.root + 12 + iv), t, spb * 4.2, { type: 'triangle', vol: play ? 0.05 : 0.07, attack: 0.5, dest: musicGain, lp: 1400, detune: k * 4 - 4 });
      });
    }
    if (pos % 2 === 0) {                              // arpeggio on 8th notes
      const a = ARP[(pos / 2) % ARP.length];
      const midi = a === 3 ? ch.root + 36 : ch.root + 24 + ch.tones[a % 3];
      tone(mtof(midi), t, spb * 0.9, { type: 'triangle', vol: play ? 0.075 : 0.06, dest: musicGain, send: 0.4, lp: 3000 });
    }
    if (pos % 4 === 0 && Math.random() < (play ? 0.55 : 0.4)) {   // sparse melody (random walk on pentatonic)
      melIdx = Math.max(0, Math.min(PENTA.length - 1, melIdx + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      tone(mtof(PENTA[melIdx]), t, spb * 1.6, { type: 'sine', vol: 0.09, dest: musicGain, send: 0.7, attack: 0.01 });
      tone(mtof(PENTA[melIdx] + 12), t, spb * 0.8, { type: 'sine', vol: 0.025, dest: musicGain, send: 0.7 });
    }
    if (play) {
      if (pos === 0 || pos === 8 || pos === 14) {     // bass
        tone(mtof(ch.root - 12), t, spb * (pos === 14 ? 0.5 : 1.6), { type: 'triangle', vol: 0.2, dest: musicGain, lp: 500 });
      }
      if (pos === 0 || pos === 8) {                   // soft kick
        tone(130, t, 0.14, { type: 'sine', vol: 0.3, slideTo: 42, dest: musicGain });
      }
      if (pos % 2 === 1) {                            // hat
        noise(t, 0.04, { type: 'highpass', f0: 7000, vol: 0.035, attack: 0.002, dest: musicGain });
      }
      if (pos === 4 || pos === 12) {                  // soft clap
        noise(t, 0.09, { type: 'bandpass', f0: 1800, q: 0.8, vol: 0.05, attack: 0.003, dest: musicGain });
      }
    }
  }

  function pump() {
    if (!ctx) return;
    const ahead = ctx.currentTime + 0.18;
    if (nextTime < ctx.currentTime - 0.5) nextTime = ctx.currentTime + 0.05;   // resumed after a pause
    while (nextTime < ahead) {
      if (S.music) scheduleStep(step, nextTime);
      nextTime += 60 / bpm() / 4;
      step++;
    }
  }

  function startMusic() {
    if (!ensure() || started) return;
    started = true;
    nextTime = ctx.currentTime + 0.1;
    step = 0;
    timer = setInterval(pump, 40);
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  return {
    sfx,
    unlock() { if (ensure()) startMusic(); },
    setMood(m) { mood = m; },
    get state() { return S; },
    setMusic(on) { S.music = !!on; save(); applyVolumes(); if (on) this.unlock(); },
    setSfx(on)   { S.sfx = !!on; save(); applyVolumes(); },
    setMusicVol(v) { S.musicVol = Math.max(0, Math.min(1, v)); save(); applyVolumes(); },
    setSfxVol(v)   { S.sfxVol = Math.max(0, Math.min(1, v)); save(); applyVolumes(); },
    /* Master mute used by the speaker button in the top bar. */
    setMuted(m) { S.music = !m; S.sfx = !m; save(); applyVolumes(); if (!m) this.unlock(); },
    get muted() { return !S.music && !S.sfx; },
    get analyser() {
      if (!ctx) return null;
      if (!this._an) { this._an = ctx.createAnalyser(); this._an.fftSize = 2048; master.connect(this._an); }
      return this._an;
    }
  };
})();
