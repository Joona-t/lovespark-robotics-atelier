/**
 * Universal 3D Part Hover Inspector & Luminous Rim Highlight System.
 *
 * Every mechanical and electronic component in LoveSpark Robotics Atelier
 * registers engineering metadata via `tagInspectable(obj, meta)` so mousing
 * over ANY part in ANY mode immediately identifies it with real specs and
 * live physics / electrical telemetry.
 */
import * as THREE from '../../public/vendor/three.bundle.js';

const CATEGORY_COLORS = {
  MCU: '#2c7a62',
  ACTUATOR: '#c4316b',
  SENSOR: '#1f6496',
  PASSIVE: '#8c5612',
  POWER: '#b92828',
  MECHANICAL: '#5a4a42',
  'BUS NODE': '#256b8a',
  CONNECTOR: '#4c566a',
};

/**
 * Stamp inspectable engineering metadata onto a 3D group or mesh and all of its
 * non-outline descendants (preserving more specific child tags if already set).
 */
export function tagInspectable(rootObj, meta) {
  if (!rootObj || !meta) return rootObj;
  rootObj.userData = { ...(rootObj.userData || {}), inspect: meta, inspectRoot: rootObj };
  rootObj.traverse((child) => {
    if (child === rootObj) return;
    if (child.userData?.isOutline) return;
    if (!child.userData?.inspect) {
      child.userData = { ...(child.userData || {}), inspect: meta, inspectRoot: rootObj };
    }
  });
  return rootObj;
}

/**
 * Walk upward from a raycast hit object to resolve the nearest inspectable record.
 */
export function findInspectable(obj) {
  let cur = obj;
  while (cur) {
    if (cur.userData?.inspect) {
      return { meta: cur.userData.inspect, root: cur.userData.inspectRoot || cur };
    }
    cur = cur.parent;
  }
  return null;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Render the rich MIT/Stanford engineering hover card HTML inside `#hover-tooltip`.
 */
export function formatInspectCardHtml(meta, liveLine = '') {
  const cat = meta.category || 'PART';
  const catBg = CATEGORY_COLORS[cat] || '#2c7a62';
  const liveText = liveLine || (typeof meta.liveFn === 'function' ? meta.liveFn() : '');
  return `
    <div class="tip-head">
      <span class="tip-name">${escapeHtml(meta.name)}</span>
      <span class="tip-cat" style="background:${catBg};">${escapeHtml(cat)}</span>
    </div>
    ${liveText ? `<div class="tip-live">${escapeHtml(liveText)}</div>` : ''}
    ${meta.spec ? `<div class="tip-spec">${escapeHtml(meta.spec)}</div>` : ''}
    ${meta.role ? `<div class="tip-role">${escapeHtml(meta.role)}</div>` : ''}
  `;
}

/**
 * Stateful emissive hover-highlight tracker that gently illuminates the hovered
 * part without mutating shared base materials permanently.
 */
export function createHoverHighlighter() {
  let activeRoot = null;
  const saved = [];
  const boostColor = new THREE.Color(0xfff1c4);

  function clear() {
    for (const item of saved) {
      if (item.mat?.emissive) {
        item.mat.emissive.copy(item.emissive);
        item.mat.emissiveIntensity = item.intensity;
      }
    }
    saved.length = 0;
    activeRoot = null;
  }

  function highlight(rootObj) {
    if (rootObj === activeRoot) return;
    clear();
    if (!rootObj) return;
    activeRoot = rootObj;
    const seen = new Set();
    rootObj.traverse((child) => {
      if (!child.isMesh || child.userData?.isOutline) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m || !m.emissive || seen.has(m)) continue;
        seen.add(m);
        saved.push({ mat: m, emissive: m.emissive.clone(), intensity: m.emissiveIntensity ?? 0 });
        m.emissive.lerp(boostColor, 0.35);
        m.emissiveIntensity = Math.max(m.emissiveIntensity ?? 0, 0.28);
      }
    });
  }

  return { highlight, clear, get activeRoot() { return activeRoot; } };
}
