/**
 * LoveSpark Radio — Album & Genre Station Player for Robotics Atelier.
 * Streams Bvby Ash albums from same-origin /lovespark-radio/ with zero initial
 * audio downloads, full genre/track switching, shuffle, scrubbing, Media Session
 * controls, and local-only preference persistence.
 */

const FALLBACK_RADIO_ORIGIN = 'https://lovespark.love/lovespark-radio/';

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatRuntime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0m';
  const totalMins = Math.round(seconds / 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function resolveRadioAssetUrl(relPath, baseUrl = '/lovespark-radio/') {
  if (!relPath) return '';
  if (/^https?:\/\//i.test(relPath)) return relPath;
  const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const cleanRel = relPath.replace(/^\/+/, '');
  return `${cleanBase}${cleanRel}`;
}

export class AtelierRadio {
  constructor(catalog, options = {}) {
    const stations = Array.isArray(catalog?.stations) ? catalog.stations : [];
    if (stations.length === 0) {
      throw new Error('AtelierRadio requires a catalog with at least one station');
    }
    this.catalog = catalog;
    this.stations = stations;
    this.baseUrl = options.baseUrl || '/lovespark-radio/';
    this.fallbackBaseUrl = options.fallbackBaseUrl ?? FALLBACK_RADIO_ORIGIN;
    this.allowFallback = options.allowFallback ?? this._canUseFallback();
    this.onChange = typeof options.onChange === 'function' ? options.onChange : () => {};
    this.onSave = typeof options.onSave === 'function' ? options.onSave : () => {};
    this.randomFn = typeof options.randomFn === 'function' ? options.randomFn : Math.random;

    const saved = options.savedPrefs || {};
    const initialStationIdx = Math.max(
      0,
      this.stations.findIndex((s) => s.id === saved.radioStationId),
    );
    this.stationIndex = initialStationIdx;
    const savedTrack = Number.isInteger(saved.radioTrackIndex) ? saved.radioTrackIndex : 0;
    this.trackIndex = this._clampTrackIndex(this.stationIndex, savedTrack);
    this.shuffle = Boolean(saved.radioShuffle);
    this.volume = this._clampVolume(typeof saved.radioVolume === 'number' ? saved.radioVolume : 0.7);
    this.muted = Boolean(saved.radioMuted);

    this.playing = false;
    this.loading = false;
    this.error = null;
    this.currentTime = 0;
    this.duration = this.currentTrack.durationSec || 0;
    this._loadedTrackKey = null;
    this._usedFallbackForTrack = false;
    this._history = [];

    this.audio = options.audioElement || this._createAudioElement();
    if (this.audio) {
      this.audio.volume = this.muted ? 0 : this.volume;
      this._bindAudioEvents();
    }
    this._setupMediaSession();
  }

  _canUseFallback() {
    if (typeof window === 'undefined' || !window.location) return false;
    const host = window.location.hostname;
    return host !== '127.0.0.1' && host !== 'localhost' && host !== 'lovespark.love';
  }

  _createAudioElement() {
    if (typeof Audio === 'undefined') return null;
    const el = new Audio();
    el.preload = 'none';
    return el;
  }

  _clampTrackIndex(stationIdx, idx) {
    const len = this.stations[stationIdx]?.tracks?.length || 1;
    if (!Number.isInteger(idx)) return 0;
    return ((idx % len) + len) % len;
  }

  _clampVolume(v) {
    if (!Number.isFinite(v)) return 0.7;
    return Math.max(0, Math.min(1, v));
  }

  get currentStation() {
    return this.stations[this.stationIndex];
  }

  get currentTrack() {
    return this.currentStation.tracks[this.trackIndex];
  }

  get currentTrackUrl() {
    const base = this._usedFallbackForTrack ? this.fallbackBaseUrl : this.baseUrl;
    return resolveRadioAssetUrl(this.currentTrack.src, base);
  }

  getCoverUrl(station = this.currentStation) {
    if (!station?.cover) return null;
    return resolveRadioAssetUrl(station.cover, this.baseUrl);
  }

  getSnapshot() {
    const st = this.currentStation;
    const tr = this.currentTrack;
    return {
      stationIndex: this.stationIndex,
      trackIndex: this.trackIndex,
      station: st,
      track: tr,
      playing: this.playing,
      loading: this.loading,
      error: this.error,
      shuffle: this.shuffle,
      volume: this.volume,
      muted: this.muted,
      currentTime: this.currentTime,
      duration: this.duration || tr.durationSec || 0,
      coverUrl: this.getCoverUrl(st),
    };
  }

  _persist() {
    this.onSave({
      radioStationId: this.currentStation.id,
      radioTrackIndex: this.trackIndex,
      radioShuffle: this.shuffle,
      radioVolume: Number(this.volume.toFixed(2)),
      radioMuted: this.muted,
    });
  }

  _emit(kind = 'state') {
    this._updateMediaSessionMetadata();
    this.onChange(this.getSnapshot(), kind);
  }

  _bindAudioEvents() {
    const a = this.audio;
    a.addEventListener('waiting', () => {
      this.loading = true;
      this._emit('state');
    });
    a.addEventListener('playing', () => {
      this.loading = false;
      this.playing = true;
      this.error = null;
      this._emit('state');
    });
    a.addEventListener('pause', () => {
      this.loading = false;
      this.playing = false;
      this._emit('state');
    });
    a.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(a.duration) && a.duration > 0) {
        this.duration = a.duration;
      }
      this._emit('time');
    });
    a.addEventListener('timeupdate', () => {
      this.currentTime = Number.isFinite(a.currentTime) ? a.currentTime : 0;
      if (Number.isFinite(a.duration) && a.duration > 0) {
        this.duration = a.duration;
      }
      this._emit('time');
    });
    a.addEventListener('ended', () => {
      this.next(true);
    });
    a.addEventListener('error', () => {
      if (this.allowFallback && !this._usedFallbackForTrack && this.fallbackBaseUrl) {
        this._usedFallbackForTrack = true;
        a.src = this.currentTrackUrl;
        a.load();
        if (this.playing || this.loading) {
          this._startPlayback();
        }
        return;
      }
      this.loading = false;
      this.playing = false;
      this.error = 'Track unavailable — try another track or station.';
      this._emit('state');
    });
  }

  _setupMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => this.play());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => this.prev());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
    } catch {
      /* ignore unsupported media session handlers */
    }
  }

  _updateMediaSessionMetadata() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = this.playing ? 'playing' : 'paused';
      if (typeof MediaMetadata !== 'undefined') {
        const st = this.currentStation;
        const tr = this.currentTrack;
        const cover = this.getCoverUrl(st);
        navigator.mediaSession.metadata = new MediaMetadata({
          title: tr.title,
          artist: st.artist || 'Bvby Ash',
          album: `${st.album} · ${st.genre}`,
          artwork: cover ? [{ src: cover, sizes: '320x320', type: 'image/webp' }] : [],
        });
      }
    } catch {
      /* ignore media metadata errors */
    }
  }

  _loadCurrentTrack(resetTime = true) {
    const key = `${this.currentStation.id}:${this.trackIndex}`;
    this._usedFallbackForTrack = false;
    this.error = null;
    if (resetTime) {
      this.currentTime = 0;
      this.duration = this.currentTrack.durationSec || 0;
    }
    if (!this.audio) {
      this._loadedTrackKey = key;
      return;
    }
    if (this._loadedTrackKey !== key || !this.audio.src) {
      this._loadedTrackKey = key;
      this.audio.src = this.currentTrackUrl;
      this.audio.load();
    }
  }

  _startPlayback() {
    if (!this.audio) {
      this.playing = true;
      this.loading = false;
      this._emit('state');
      return Promise.resolve(true);
    }
    this.loading = true;
    this.error = null;
    this._emit('state');
    try {
      const p = this.audio.play();
      if (p && typeof p.then === 'function') {
        return p
          .then(() => {
            this.playing = true;
            this.loading = false;
            this._emit('state');
            return true;
          })
          .catch((err) => {
            this.playing = false;
            this.loading = false;
            if (err && err.name !== 'AbortError') {
              this.error = 'Press Play again to start audio.';
            }
            this._emit('state');
            return false;
          });
      }
      this.playing = true;
      this.loading = false;
      this._emit('state');
      return Promise.resolve(true);
    } catch {
      this.playing = false;
      this.loading = false;
      this.error = 'Press Play again to start audio.';
      this._emit('state');
      return Promise.resolve(false);
    }
  }

  play() {
    this._loadCurrentTrack(false);
    return this._startPlayback();
  }

  pause() {
    if (this.audio) this.audio.pause();
    this.playing = false;
    this.loading = false;
    this._emit('state');
  }

  togglePlay() {
    if (this.playing || this.loading) {
      this.pause();
      return false;
    }
    this.play();
    return true;
  }

  selectStation(stationId, autoplay = true) {
    const idx = this.stations.findIndex((s) => s.id === stationId);
    if (idx === -1) return false;
    if (idx === this.stationIndex && !autoplay) return true;
    this.stationIndex = idx;
    this._history = [];
    this.trackIndex = this.shuffle ? this._pickRandomTrackIndex(-1) : 0;
    this._persist();
    this._loadCurrentTrack(true);
    if (autoplay) {
      this._startPlayback();
    } else {
      this._emit('station');
    }
    return true;
  }

  selectTrack(index, autoplay = true) {
    const nextIdx = this._clampTrackIndex(this.stationIndex, index);
    if (nextIdx !== this.trackIndex) {
      this._history.push(this.trackIndex);
      if (this._history.length > 40) this._history.shift();
    }
    this.trackIndex = nextIdx;
    this._persist();
    this._loadCurrentTrack(true);
    if (autoplay) {
      this._startPlayback();
    } else {
      this._emit('track');
    }
    return this.currentTrack;
  }

  _pickRandomTrackIndex(excludeIdx) {
    const len = this.currentStation.tracks.length;
    if (len <= 1) return 0;
    let pick = Math.floor(this.randomFn() * len);
    if (pick === excludeIdx) {
      pick = (pick + 1) % len;
    }
    return pick;
  }

  next(autoplay = this.playing) {
    const len = this.currentStation.tracks.length;
    const nextIdx = this.shuffle
      ? this._pickRandomTrackIndex(this.trackIndex)
      : (this.trackIndex + 1) % len;
    return this.selectTrack(nextIdx, autoplay);
  }

  prev(autoplay = this.playing) {
    if (this.currentTime > 3.5 && this.audio) {
      this.seek(0);
      return this.currentTrack;
    }
    const len = this.currentStation.tracks.length;
    let prevIdx;
    if (this.shuffle && this._history.length > 0) {
      prevIdx = this._history.pop();
    } else {
      prevIdx = (this.trackIndex - 1 + len) % len;
    }
    this.trackIndex = this._clampTrackIndex(this.stationIndex, prevIdx);
    this._persist();
    this._loadCurrentTrack(true);
    if (autoplay) {
      this._startPlayback();
    } else {
      this._emit('track');
    }
    return this.currentTrack;
  }

  toggleShuffle() {
    this.shuffle = !this.shuffle;
    this._persist();
    this._emit('state');
    return this.shuffle;
  }

  setVolume(val) {
    this.volume = this._clampVolume(val);
    if (this.volume > 0 && this.muted) {
      this.muted = false;
    }
    if (this.audio) {
      this.audio.volume = this.muted ? 0 : this.volume;
    }
    this._persist();
    this._emit('state');
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.audio) {
      this.audio.volume = this.muted ? 0 : this.volume;
    }
    this._persist();
    this._emit('state');
    return this.muted;
  }

  seek(seconds) {
    const dur = this.duration || this.currentTrack.durationSec || 0;
    const clamped = Math.max(0, Math.min(dur, Number(seconds) || 0));
    this.currentTime = clamped;
    if (this.audio) {
      if (!this._loadedTrackKey) this._loadCurrentTrack(false);
      try {
        this.audio.currentTime = clamped;
      } catch {
        /* ignore seek before metadata */
      }
    }
    this._emit('time');
  }
}
