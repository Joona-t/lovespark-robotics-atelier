import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AtelierRadio,
  formatRuntime,
  formatTime,
  resolveRadioAssetUrl,
} from '../src/audio/atelierRadio.js';
import { AtelierAudio } from '../src/audio/atelierAudio.js';

const CATALOG = JSON.parse(
  readFileSync(new URL('../public/assets/radio_catalog.json', import.meta.url), 'utf8'),
);

class FakeAudioElement {
  constructor() {
    this.src = '';
    this.volume = 1;
    this.currentTime = 0;
    this.duration = 180;
    this.paused = true;
    this.listeners = new Map();
    this.loadCount = 0;
    this.playCount = 0;
    this.pauseCount = 0;
  }

  addEventListener(name, fn) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(fn);
  }

  emit(name) {
    for (const fn of this.listeners.get(name) || []) fn();
  }

  load() {
    this.loadCount += 1;
  }

  play() {
    this.playCount += 1;
    this.paused = false;
    this.emit('playing');
    return Promise.resolve();
  }

  pause() {
    this.pauseCount += 1;
    this.paused = true;
    this.emit('pause');
  }
}

test('radio_catalog.json: 6 Bvby Ash genre stations, 101 tracks, zero AI/tool copy', () => {
  assert.equal(CATALOG.artist, 'Bvby Ash');
  assert.equal(CATALOG.stations.length, 6);
  const total = CATALOG.stations.reduce((acc, s) => acc + s.tracks.length, 0);
  assert.equal(total, 101);
  assert.equal(CATALOG.totalTracks, 101);

  const ids = new Set();
  for (const st of CATALOG.stations) {
    assert.ok(st.id && !ids.has(st.id), `duplicate station id ${st.id}`);
    ids.add(st.id);
    assert.ok(st.genre && st.album, `missing genre/album on ${st.id}`);
    assert.ok(st.tracks.length >= 6, `station ${st.id} too small`);
    for (const tr of st.tracks) {
      assert.match(tr.src, /^audio\/[a-z0-9-]+\/\d{2}-[a-z0-9-]+\.m4a$/);
      assert.ok(tr.durationSec > 30, `track ${tr.title} duration invalid`);
    }
  }
  const raw = JSON.stringify(CATALOG);
  assert.equal(/\b(gemini|suno|udio|ai-generated|artificial intelligence)\b/i.test(raw), false);
});

test('AtelierAudio: old procedural music box removed (SFX-only)', () => {
  const sfx = new AtelierAudio();
  assert.equal(typeof sfx.toggleMusic, 'undefined');
  assert.equal(typeof sfx.playClick, 'function');
  assert.equal(typeof sfx.playSuccess, 'function');
  assert.equal(typeof sfx.playFault, 'function');
});

test('AtelierRadio: genre switching, track selection, wrapping, shuffle, volume, mute, and auto-advance', async () => {
  const fake = new FakeAudioElement();
  let lastSaved = null;
  const radio = new AtelierRadio(CATALOG, {
    audioElement: fake,
    allowFallback: false,
    onSave: (p) => { lastSaved = p; },
    randomFn: () => 0.42,
  });

  // Initial state: first station (Jazz House / Low Light Transit), paused, nothing loaded yet
  assert.equal(radio.currentStation.id, 'jazz-house');
  assert.equal(radio.currentTrack.title, 'Late Shift Geometry');
  assert.equal(radio.playing, false);
  assert.equal(fake.loadCount, 0);

  // Play starts audio from same-origin /lovespark-radio/
  await radio.play();
  assert.equal(radio.playing, true);
  assert.equal(fake.src, '/lovespark-radio/audio/jazz-house/01-late-shift-geometry.m4a');

  // Switch genre to Bossa Nova (Horas de Brisa)
  assert.equal(radio.selectStation('bossa-nova', true), true);
  assert.equal(radio.currentStation.album, 'Horas de Brisa');
  assert.equal(radio.currentTrack.title, 'Brisa no Cais');
  assert.equal(fake.src, '/lovespark-radio/audio/bossa-nova/01-brisa-no-cais.m4a');
  assert.equal(lastSaved.radioStationId, 'bossa-nova');

  // Select a specific track
  radio.selectTrack(3, true);
  assert.equal(radio.trackIndex, 3);
  assert.equal(radio.currentTrack.title, 'Pé no Asfalto');

  // Next track & wrap around from end of station
  radio.selectTrack(radio.currentStation.tracks.length - 1, true);
  radio.next(true);
  assert.equal(radio.trackIndex, 0);

  // Ended event auto-advances to track 1
  fake.emit('ended');
  assert.equal(radio.trackIndex, 1);

  // Prev when > 3.5s restarts current track; when <= 3.5s goes back
  radio.currentTime = 12;
  radio.prev(true);
  assert.equal(radio.trackIndex, 1);
  assert.equal(fake.currentTime, 0);
  radio.currentTime = 1;
  radio.prev(true);
  assert.equal(radio.trackIndex, 0);

  // Shuffle picks a different track (never immediate repeat)
  radio.toggleShuffle();
  assert.equal(radio.shuffle, true);
  const beforeShuffle = radio.trackIndex;
  radio.next(true);
  assert.notEqual(radio.trackIndex, beforeShuffle);

  // Volume and mute clamping
  radio.setVolume(0.35);
  assert.equal(fake.volume, 0.35);
  radio.toggleMute();
  assert.equal(radio.muted, true);
  assert.equal(fake.volume, 0);
  radio.setVolume(0.8);
  assert.equal(radio.muted, false);
  assert.equal(fake.volume, 0.8);
});

test('AtelierRadio helpers: formatTime, formatRuntime, resolveRadioAssetUrl', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(239.2), '3:59');
  assert.equal(formatRuntime(6464), '1h 48m');
  assert.equal(formatRuntime(1643), '27m');
  assert.equal(
    resolveRadioAssetUrl('audio/bossa-nova/01-brisa-no-cais.m4a'),
    '/lovespark-radio/audio/bossa-nova/01-brisa-no-cais.m4a',
  );
});
