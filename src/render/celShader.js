/**
 * Bandai Namco x Studio Ghibli Cel-Shading & Welded-Normal Ink Outline Engine.
 *
 * Key craft details (no shortcuts):
 * 1. Stepped 3-band toon shading with COLORED SHADOWS (warm plum/terracotta in Daylight,
 *    sakura-rose in Bubblegum, indigo-violet in Aizome Night — never flat grey!).
 * 2. Warm anime Fresnel rim lighting along back edges.
 * 3. Shared inverted-hull warm sumi-ink (#241a21) outline shader using welded smooth
 *    vertex normals (`aSmoothNormal`) so sharp CAD STL corners NEVER split!
 * 4. Distance-clamped outline width so close-up pins stay crisp and hero silhouettes stay bold.
 */
import * as THREE from '../../public/vendor/three.bundle.js';

export const THEME_PALETTES = {
  atelier: {
    bg: 0xdfe9f5,
    fog: 0xeadec8,
    sunColor: 0xfff3dc,
    sunIntensity: 1.55,
    hemiSky: 0x99ccff,
    hemiGround: 0xd19c7c,
    hemiIntensity: 0.72,
    lampIntensity: 0.15,
    lampColor: 0xffc66e,
    inkColor: new THREE.Color('#241a21'),
    shadowTint: new THREE.Color('#5a3d4f'), // warm plum-terracotta shadow!
    rimColor: new THREE.Color('#fff5d6'),
  },
  bubblegum: {
    bg: 0xfdebf3,
    fog: 0xfad7e8,
    sunColor: 0xfff5fa,
    sunIntensity: 1.5,
    hemiSky: 0xffd0e6,
    hemiGround: 0xb99fd4,
    hemiIntensity: 0.78,
    lampIntensity: 0.2,
    lampColor: 0xff8ec4,
    inkColor: new THREE.Color('#2a1824'),
    shadowTint: new THREE.Color('#703b5e'), // sakura shadow!
    rimColor: new THREE.Color('#ffe5f2'),
  },
  aizome: {
    bg: 0x10172b,
    fog: 0x141d36,
    sunColor: 0x7aa4e8,
    sunIntensity: 0.42,
    hemiSky: 0x2c3e73,
    hemiGround: 0x1a152b,
    hemiIntensity: 0.55,
    lampIntensity: 3.1,
    lampColor: 0xffb858,
    inkColor: new THREE.Color('#130d19'),
    shadowTint: new THREE.Color('#201d42'), // deep indigo shadow!
    rimColor: new THREE.Color('#ffd384'),
  },
};

// Shared 3-band crisp cel ramp texture
function buildToonRamp() {
  const data = new Uint8Array([
    72, 72, 72, 255,
    178, 178, 178, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const TOON_RAMP = buildToonRamp();

// Shared dynamic theme uniforms updated cleanly whenever Joona switches theme
export const SHARED_CEL_UNIFORMS = {
  uInkColor: { value: THEME_PALETTES.atelier.inkColor.clone() },
  uShadowTint: { value: THEME_PALETTES.atelier.shadowTint.clone() },
  uRimColor: { value: THEME_PALETTES.atelier.rimColor.clone() },
};

export function setCelTheme(themeKey) {
  const pal = THEME_PALETTES[themeKey] || THEME_PALETTES.atelier;
  SHARED_CEL_UNIFORMS.uInkColor.value.copy(pal.inkColor);
  SHARED_CEL_UNIFORMS.uShadowTint.value.copy(pal.shadowTint);
  SHARED_CEL_UNIFORMS.uRimColor.value.copy(pal.rimColor);
  return pal;
}

/**
 * Create a Bandai Namco x Ghibli stepped cel material with warm colored shadow bounce
 * and subtle back-edge Fresnel rim highlight.
 */
export function createCelMaterial({
  color = 0xf5ebe0,
  map = null,
  emissive = 0x000000,
  emissiveIntensity = 0,
  transparent = false,
  opacity = 1,
  rimStrength = 0.24,
  side = THREE.FrontSide,
} = {}) {
  const mat = new THREE.MeshToonMaterial({
    color,
    map,
    gradientMap: TOON_RAMP,
    emissive,
    emissiveIntensity,
    transparent,
    opacity,
    side,
  });

  // Inject anime colored-shadow lift & Fresnel rim light safely via onBeforeCompile
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uShadowTint = SHARED_CEL_UNIFORMS.uShadowTint;
    shader.uniforms.uRimColor = SHARED_CEL_UNIFORMS.uRimColor;
    shader.uniforms.uRimStrength = { value: rimStrength };

    shader.fragmentShader =
      `uniform vec3 uShadowTint;\nuniform vec3 uRimColor;\nuniform float uRimStrength;\n` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      // Colored-shadow anime tint (keeps dark faces warm/lush instead of grey mud)
      float luma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
      float shadowMask = smoothstep(0.45, 0.08, luma);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.65 + uShadowTint * 0.24, shadowMask * 0.48);

      // Subtle Bandai Namco cel Fresnel rim light
      vec3 viewDirN = normalize(vViewPosition);
      float ndotv = clamp(dot(normalize(normal), viewDirN), 0.0, 1.0);
      float rim = smoothstep(0.62, 0.90, 1.0 - ndotv) * uRimStrength;
      gl_FragColor.rgb += uRimColor * rim * 0.42;

      #include <dithering_fragment>
      `
    );
  };
  mat.customProgramCacheKey = () => `atelier-cel-${rimStrength.toFixed(2)}`;
  return mat;
}

/**
 * Compute welded smooth vertex normals for any procedural Three.js BufferGeometry
 * (boxes, cylinders, spheres, tubes) so inverted-hull ink outlines never split at edges!
 */
export function attachSmoothNormals(geometry) {
  if (geometry.getAttribute('aSmoothNormal')) return geometry;
  const pos = geometry.getAttribute('position');
  if (!pos) return geometry;
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
  const norm = geometry.getAttribute('normal');

  const accum = new Map();
  const keyOf = (i) =>
    `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`;

  for (let i = 0; i < pos.count; i++) {
    const k = keyOf(i);
    let a = accum.get(k);
    if (!a) {
      a = [0, 0, 0];
      accum.set(k, a);
    }
    a[0] += norm.getX(i);
    a[1] += norm.getY(i);
    a[2] += norm.getZ(i);
  }

  const smooth = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const a = accum.get(keyOf(i));
    const len = Math.hypot(a[0], a[1], a[2]) || 1;
    smooth[i * 3] = a[0] / len;
    smooth[i * 3 + 1] = a[1] / len;
    smooth[i * 3 + 2] = a[2] / len;
  }
  geometry.setAttribute('aSmoothNormal', new THREE.BufferAttribute(smooth, 3));
  return geometry;
}

/**
 * Single shared-shader inverted-hull outline material with distance-clamped screen thickness.
 */
export function createOutlineMaterial(thicknessMm = 0.7) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uInkColor: SHARED_CEL_UNIFORMS.uInkColor,
      uThickness: { value: thicknessMm },
    },
    vertexShader: `
      attribute vec3 aSmoothNormal;
      uniform float uThickness;
      void main() {
        vec4 mvCenter = modelViewMatrix * vec4(position, 1.0);
        float dist = max(60.0, -mvCenter.z);
        // Scale subtly with camera distance and clamp so close-ups stay razor clean
        float width = uThickness * clamp(dist / 360.0, 0.55, 1.55);
        vec3 n = length(aSmoothNormal) > 0.1 ? normalize(aSmoothNormal) : normalize(normal);
        vec3 displaced = position + n * width;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uInkColor;
      void main() {
        gl_FragColor = vec4(uInkColor, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: true,
  });
}

/**
 * Helper: wrap a BufferGeometry into a crisp cel-shaded Mesh with welded ink outline!
 */
export function makeCelMesh(geometry, materialOptions = {}, outlineThickness = 0.65) {
  attachSmoothNormals(geometry);
  const mat =
    Array.isArray(materialOptions) || materialOptions instanceof THREE.Material
      ? materialOptions
      : createCelMaterial(materialOptions);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  if (outlineThickness > 0) {
    const outline = new THREE.Mesh(geometry, createOutlineMaterial(outlineThickness));
    outline.userData.isOutline = true;
    mesh.add(outline);
  }
  return mesh;
}

/**
 * Decode a packed mesh exported by tools/import_robot_lab.py (v, sn, f base64)
 * into a BufferGeometry with precomputed welded smooth normals ready for cel outlines!
 */
export function decodePackedGeometry(packed) {
  const b64ToBuf = (s) => {
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  };
  const verts = new Float32Array(b64ToBuf(packed.v));
  const smooth = new Float32Array(b64ToBuf(packed.sn));
  const indices = new Uint32Array(b64ToBuf(packed.f));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('aSmoothNormal', new THREE.BufferAttribute(smooth, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}
