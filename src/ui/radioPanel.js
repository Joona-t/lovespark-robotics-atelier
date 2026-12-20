/**
 * Tactile Studio Ghibli x Bandai Namco Radio Tuner Drawer for LoveSpark Robotics Atelier.
 * Lets listeners switch genres (albums), browse/pick any track, shuffle, scrub, and adjust volume
 * while keeping the 3D workbench interactive.
 */
import { formatRuntime, formatTime } from '../audio/atelierRadio.js';

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sleeveInitials(album) {
  const words = String(album || 'BA')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return String(album || 'BA').slice(0, 2).toUpperCase();
}

export function mountRadioPanel({ radio, audio, panelEl, toggleBtn }) {
  if (!radio || !panelEl) return null;

  let isOpen = false;
  let hasOpened = false;
  let lastStationId = null;
  let lastTrackId = null;
  let isScrubbing = false;

  const toggleLabel = toggleBtn?.querySelector('#radio-toggle-label');

  panelEl.innerHTML = `
    <div class="radio-head">
      <div class="radio-head-left">
        <span class="radio-led" id="radio-panel-led" aria-hidden="true"></span>
        <strong class="radio-brand">LoveSpark Radio</strong>
        <span class="badge">Bvby Ash</span>
      </div>
      <button id="radio-close-btn" class="ctrl-btn radio-close-btn" type="button" aria-label="Close radio tuner">Hide</button>
    </div>

    <div class="radio-body">
      <div class="section-box radio-now-box">
        <div class="radio-now">
          <div id="radio-cover-wrap" class="radio-cover-wrap" aria-hidden="true"></div>
          <div class="radio-now-meta">
            <div id="radio-now-eyebrow" class="radio-eyebrow"></div>
            <div id="radio-now-title" class="radio-track-title"></div>
            <div class="radio-now-sub">
              <span id="radio-now-pos"></span>
              <span id="radio-status-badge" class="badge">Ready</span>
            </div>
          </div>
        </div>
        <div id="radio-error" class="radio-error-banner" role="alert" hidden></div>

        <div class="radio-progress">
          <span id="radio-elapsed" class="radio-time">0:00</span>
          <input id="radio-seek" class="radio-seek" type="range" min="0" max="100" step="1" value="0" aria-label="Track position" />
          <span id="radio-duration" class="radio-time radio-time-end">0:00</span>
        </div>

        <div class="radio-transport">
          <button id="radio-shuffle" class="radio-icon-btn" type="button" aria-pressed="false" title="Toggle shuffle">Shuf</button>
          <button id="radio-prev" class="radio-icon-btn" type="button" aria-label="Previous track" title="Previous track">&#9198;</button>
          <button id="radio-play" class="btn primary radio-play-btn" type="button">Play</button>
          <button id="radio-next" class="radio-icon-btn" type="button" aria-label="Next track" title="Next track">&#9197;</button>
        </div>

        <div class="radio-volume-row">
          <button id="radio-mute" class="radio-vol-btn" type="button" aria-pressed="false" title="Mute or unmute">Vol</button>
          <input id="radio-vol" class="radio-vol-slider" type="range" min="0" max="100" step="1" value="70" aria-label="Radio volume" />
          <span id="radio-vol-pct" class="radio-time radio-time-end">70%</span>
        </div>
      </div>

      <div class="section-box radio-stations-box">
        <div class="radio-section-head">
          <span class="section-label">Genre Stations (${radio.stations.length} Albums)</span>
          <span class="radio-count-note">${radio.catalog.totalTracks} tracks</span>
        </div>
        <div id="radio-stations" class="radio-stations" role="tablist" aria-label="Radio genre stations"></div>
      </div>

      <div class="section-box radio-tracks-box">
        <div class="radio-section-head">
          <span id="radio-tracks-heading" class="section-label">Tracks</span>
          <span id="radio-tracks-runtime" class="radio-count-note"></span>
        </div>
        <div id="radio-tracklist" class="radio-tracklist" role="listbox" aria-label="Tracks in selected genre"></div>
      </div>
    </div>
  `;

  const elLed = panelEl.querySelector('#radio-panel-led');
  const elCoverWrap = panelEl.querySelector('#radio-cover-wrap');
  const elEyebrow = panelEl.querySelector('#radio-now-eyebrow');
  const elTitle = panelEl.querySelector('#radio-now-title');
  const elPos = panelEl.querySelector('#radio-now-pos');
  const elStatus = panelEl.querySelector('#radio-status-badge');
  const elError = panelEl.querySelector('#radio-error');
  const elElapsed = panelEl.querySelector('#radio-elapsed');
  const elSeek = panelEl.querySelector('#radio-seek');
  const elDuration = panelEl.querySelector('#radio-duration');
  const elShuffle = panelEl.querySelector('#radio-shuffle');
  const elPrev = panelEl.querySelector('#radio-prev');
  const elPlay = panelEl.querySelector('#radio-play');
  const elNext = panelEl.querySelector('#radio-next');
  const elMute = panelEl.querySelector('#radio-mute');
  const elVol = panelEl.querySelector('#radio-vol');
  const elVolPct = panelEl.querySelector('#radio-vol-pct');
  const elStations = panelEl.querySelector('#radio-stations');
  const elTracksHeading = panelEl.querySelector('#radio-tracks-heading');
  const elTracksRuntime = panelEl.querySelector('#radio-tracks-runtime');
  const elTracklist = panelEl.querySelector('#radio-tracklist');

  function renderStations(activeId) {
    elStations.innerHTML = radio.stations
      .map((st) => {
        const active = st.id === activeId;
        return `
          <button
            class="radio-station-btn ${active ? 'active' : ''}"
            type="button"
            role="tab"
            aria-selected="${active}"
            data-station-id="${escapeHtml(st.id)}"
          >
            <span class="radio-station-top">
              <span class="radio-station-dot" style="background:${escapeHtml(st.accent || '#2c7a62')}"></span>
              <span class="radio-station-genre">${escapeHtml(st.genre)}</span>
            </span>
            <span class="radio-station-sub">${escapeHtml(st.album)} · ${st.tracks.length}</span>
          </button>
        `;
      })
      .join('');
  }

  function renderCover(snap) {
    const st = snap.station;
    if (snap.coverUrl && hasOpened) {
      elCoverWrap.innerHTML = `<img class="radio-cover-img" src="${escapeHtml(snap.coverUrl)}" width="68" height="68" alt="${escapeHtml(st.album)} album cover" decoding="async" />`;
    } else {
      elCoverWrap.innerHTML = `
        <div class="radio-cover-sleeve" style="--sleeve-accent:${escapeHtml(st.accent || '#2c7a62')}">
          <span class="radio-sleeve-mono">${escapeHtml(sleeveInitials(st.album))}</span>
          <span class="radio-sleeve-tag">${escapeHtml(st.genre.split(' ')[0])}</span>
        </div>
      `;
    }
  }

  function renderTracklist(snap) {
    const st = snap.station;
    elTracksHeading.textContent = st.album;
    elTracksRuntime.textContent = `${st.tracks.length} tracks · ${formatRuntime(st.totalDurationSec)}`;
    elTracklist.innerHTML = st.tracks
      .map((tr, idx) => {
        const active = idx === snap.trackIndex;
        return `
          <button
            class="radio-track-btn ${active ? 'active' : ''}"
            type="button"
            role="option"
            aria-selected="${active}"
            data-track-index="${idx}"
          >
            <span class="radio-track-num">${active && snap.playing ? '&#9834;' : String(tr.n).padStart(2, '0')}</span>
            <span class="radio-track-name">${escapeHtml(tr.title)}</span>
            <span class="radio-track-dur">${formatTime(tr.durationSec)}</span>
          </button>
        `;
      })
      .join('');
  }

  function updateTrackHighlight(snap) {
    const buttons = elTracklist.querySelectorAll('.radio-track-btn');
    buttons.forEach((btn) => {
      const idx = Number(btn.dataset.trackIndex);
      const active = idx === snap.trackIndex;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      const numEl = btn.querySelector('.radio-track-num');
      if (numEl) {
        const n = snap.station.tracks[idx]?.n ?? idx + 1;
        numEl.innerHTML = active && snap.playing ? '&#9834;' : String(n).padStart(2, '0');
      }
      if (active && isOpen) {
        btn.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function updateTimeOnly(snap) {
    const dur = Math.max(1, Math.round(snap.duration || 0));
    const cur = Math.min(dur, Math.round(snap.currentTime || 0));
    elElapsed.textContent = formatTime(snap.currentTime);
    elDuration.textContent = formatTime(snap.duration);
    if (!isScrubbing) {
      elSeek.max = String(dur);
      elSeek.value = String(cur);
    }
  }

  function syncUi(snap, kind = 'state') {
    if (kind === 'time') {
      updateTimeOnly(snap);
      return;
    }

    const stationChanged = snap.station.id !== lastStationId;
    const trackChanged = snap.track.id !== lastTrackId;

    if (stationChanged) {
      lastStationId = snap.station.id;
      renderStations(snap.station.id);
      renderCover(snap);
      renderTracklist(snap);
    } else if (trackChanged) {
      updateTrackHighlight(snap);
    } else {
      updateTrackHighlight(snap);
    }
    lastTrackId = snap.track.id;

    elEyebrow.textContent = `${snap.station.genre} · ${snap.station.album}`;
    elTitle.textContent = snap.track.title;
    elPos.textContent = `Track ${snap.trackIndex + 1} of ${snap.station.tracks.length}`;

    if (snap.loading) {
      elStatus.textContent = 'Tuning…';
      elStatus.className = 'badge wip';
    } else if (snap.playing) {
      elStatus.textContent = 'On Air';
      elStatus.className = 'badge ok';
    } else {
      elStatus.textContent = 'Ready';
      elStatus.className = 'badge';
    }

    elLed.classList.toggle('live', snap.playing);
    elCoverWrap.classList.toggle('playing', snap.playing);
    elPlay.textContent = snap.playing ? 'Pause' : 'Play';
    elPlay.setAttribute('aria-pressed', String(snap.playing));

    elShuffle.classList.toggle('active', snap.shuffle);
    elShuffle.setAttribute('aria-pressed', String(snap.shuffle));

    const volPct = Math.round((snap.muted ? 0 : snap.volume) * 100);
    elVol.value = String(Math.round(snap.volume * 100));
    elVolPct.textContent = snap.muted ? 'Mute' : `${volPct}%`;
    elMute.classList.toggle('active', snap.muted);
    elMute.setAttribute('aria-pressed', String(snap.muted));

    if (snap.error) {
      elError.textContent = snap.error;
      elError.hidden = false;
    } else {
      elError.hidden = true;
    }

    updateTimeOnly(snap);

    if (toggleBtn) {
      toggleBtn.classList.toggle('active', snap.playing || isOpen);
      toggleBtn.classList.toggle('is-playing', snap.playing);
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
      if (toggleLabel) {
        toggleLabel.textContent = snap.playing ? 'Radio: On' : 'Radio';
      }
    }
  }

  function setOpen(nextOpen) {
    const firstOpen = Boolean(nextOpen) && !hasOpened;
    isOpen = Boolean(nextOpen);
    if (isOpen) hasOpened = true;
    panelEl.hidden = !isOpen;
    panelEl.classList.toggle('open', isOpen);
    const snap = radio.getSnapshot();
    if (firstOpen) renderCover(snap);
    syncUi(snap, 'state');
  }

  toggleBtn?.addEventListener('click', () => {
    audio?.playClick(700);
    setOpen(!isOpen);
  });

  panelEl.querySelector('#radio-close-btn')?.addEventListener('click', () => {
    audio?.playClick(640);
    setOpen(false);
  });

  elPlay.addEventListener('click', () => {
    audio?.playClick(740);
    radio.togglePlay();
  });
  elPrev.addEventListener('click', () => {
    audio?.playClick(660);
    radio.prev(true);
  });
  elNext.addEventListener('click', () => {
    audio?.playClick(720);
    radio.next(true);
  });
  elShuffle.addEventListener('click', () => {
    audio?.playClick(680);
    radio.toggleShuffle();
  });
  elMute.addEventListener('click', () => {
    audio?.playClick(620);
    radio.toggleMute();
  });
  elVol.addEventListener('input', (e) => {
    radio.setVolume(Number(e.target.value) / 100);
  });

  elSeek.addEventListener('pointerdown', () => { isScrubbing = true; });
  elSeek.addEventListener('pointerup', () => { isScrubbing = false; });
  elSeek.addEventListener('input', (e) => {
    elElapsed.textContent = formatTime(Number(e.target.value));
  });
  elSeek.addEventListener('change', (e) => {
    isScrubbing = false;
    radio.seek(Number(e.target.value));
  });

  elStations.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-station-id]');
    if (!btn) return;
    audio?.playClick(760);
    radio.selectStation(btn.dataset.stationId, true);
  });

  elTracklist.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-track-index]');
    if (!btn) return;
    audio?.playClick(740);
    radio.selectTrack(Number(btn.dataset.trackIndex), true);
  });

  radio.onChange = (snap, kind) => syncUi(snap, kind);
  syncUi(radio.getSnapshot(), 'state');

  return {
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => setOpen(!isOpen),
    isOpen: () => isOpen,
  };
}
