/**
 * Every texture in the app is generated from arithmetic at startup.
 *
 * React Native has no canvas, so the usual "draw it into a 2D context" trick is
 * unavailable — but it is also unnecessary. Writing pixels straight into a typed
 * array costs under a millisecond, ships zero bytes in the APK, and scales to
 * any accent colour a new object cares to define.
 */

import * as THREE from 'three';

const DOT_SIZE = 128;
const SHADOW_SIZE = 128;

function texture(data: Uint8Array, width: number, height: number, srgb = true) {
  const result = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  if (srgb) result.colorSpace = THREE.SRGBColorSpace;
  result.magFilter = THREE.LinearFilter;
  result.minFilter = THREE.LinearFilter;
  result.needsUpdate = true;
  return result;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * A hotspot dot: accent halo, white collar, accent core. The collar is what
 * keeps it legible against both a pale nacelle and a black display.
 */
export function dotTexture(hex: string) {
  const size = DOT_SIZE;
  const data = new Uint8Array(size * size * 4);
  const color = new THREE.Color(hex);
  const cr = Math.round(color.r * 255);
  const cg = Math.round(color.g * 255);
  const cb = Math.round(color.b * 255);
  const centre = (size - 1) / 2;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const d = Math.hypot(x - centre, y - centre) / centre; // 0 at centre, 1 at edge
      const i = (y * size + x) * 4;

      const halo = (1 - smoothstep(0.42, 1.0, d)) * 0.34;
      const collar = 1 - smoothstep(0.32, 0.38, d);
      const core = 1 - smoothstep(0.16, 0.22, d);

      // Composite core over collar over halo, straight alpha.
      const collarOnly = Math.max(0, collar - core);
      const alpha = Math.min(1, core + collarOnly + halo * (1 - collar));
      if (alpha <= 0.002) continue;

      const r = (core * cr + collarOnly * 255 + halo * (1 - collar) * cr) / alpha;
      const g = (core * cg + collarOnly * 253 + halo * (1 - collar) * cg) / alpha;
      const b = (core * cb + collarOnly * 249 + halo * (1 - collar) * cb) / alpha;

      data[i] = Math.min(255, r);
      data[i + 1] = Math.min(255, g);
      data[i + 2] = Math.min(255, b);
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  return texture(data, size, size);
}

/** The selection / quiz-feedback ring. Tinted per use via material.color. */
export function ringTexture() {
  const size = DOT_SIZE;
  const data = new Uint8Array(size * size * 4);
  const centre = (size - 1) / 2;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const d = Math.hypot(x - centre, y - centre) / centre;
      const band = smoothstep(0.72, 0.78, d) * (1 - smoothstep(0.86, 0.92, d));
      if (band <= 0.002) continue;
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(band * 255);
    }
  }
  return texture(data, size, size);
}

/**
 * A soft blob under the object. A real shadow map would mean drawing every part
 * a second time each frame; this reads the same and costs one quad.
 */
export function contactShadowTexture() {
  const size = SHADOW_SIZE;
  const data = new Uint8Array(size * size * 4);
  const centre = (size - 1) / 2;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const d = Math.hypot(x - centre, y - centre) / centre;
      const alpha = Math.pow(1 - Math.min(1, d), 2.6);
      const i = (y * size + x) * 4;
      data[i] = 2;
      data[i + 1] = 4;
      data[i + 2] = 8;
      data[i + 3] = Math.round(alpha * 235);
    }
  }
  return texture(data, size, size, false);
}

/**
 * Subtle studio turntable calibration ring under the contact shadow.
 * Adds crisp depth and grounding without heavy geometry or external assets.
 */
export function turntableRingTexture(mode: 'dark' | 'light' = 'light') {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const centre = (size - 1) / 2;
  const base = mode === 'dark' ? [210, 224, 245] : [30, 42, 58];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x - centre) / centre;
      const dy = (y - centre) / centre;
      const d = Math.hypot(dx, dy);
      if (d > 1) continue;

      const outerRing = smoothstep(0.91, 0.925, d) * (1 - smoothstep(0.935, 0.95, d)) * 0.55;
      const innerRing = smoothstep(0.62, 0.632, d) * (1 - smoothstep(0.642, 0.654, d)) * 0.25;
      const angle = Math.atan2(dy, dx);
      const tickWave = Math.abs(Math.sin(angle * 18));
      const tickBand = smoothstep(0.84, 0.855, d) * (1 - smoothstep(0.90, 0.912, d));
      const tick = tickBand * smoothstep(0.92, 0.985, tickWave) * 0.45;
      const crossBand = smoothstep(0.95, 0.995, Math.max(Math.abs(Math.cos(angle * 2)), 0)) *
        smoothstep(0.65, 0.68, d) * (1 - smoothstep(0.82, 0.85, d)) * 0.16;

      const alpha = Math.min(1, outerRing + innerRing + tick + crossBand);
      if (alpha <= 0.002) continue;
      const i = (y * size + x) * 4;
      data[i] = base[0];
      data[i + 1] = base[1];
      data[i + 2] = base[2];
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  return texture(data, size, size, false);
}

/**
 * CPU-baked CubeUV studio environment (336×64 RGBA8 DataTexture).
 *
 * Replaces Three.js PMREMGenerator, which allocates HalfFloatType (RGBA16F)
 * offscreen render targets that silently produce uninitialized/corrupted VRAM
 * reflections (pure white/black/magenta streaks) on MediaTek Mali-G52 GPUs
 * under expo-gl. Writing exact CubeUV tiles directly on CPU takes ~1ms, uses
 * zero FBOs or HalfFloat extensions, and renders identically on every GPU.
 */
export function studioEnvironment(_renderer: THREE.WebGLRenderer, mode: 'dark' | 'light' = 'dark') {
  const cubeSize = 16; // maxMip = 4
  const width = 3 * Math.max(cubeSize, 7 * 16); // 336
  const height = 4 * cubeSize; // 64
  const data = new Uint8Array(width * height * 4);

  // Linear-space studio colors (since the CubeUV texture is LinearSRGBColorSpace)
  const sky = new THREE.Color(mode === 'dark' ? '#d8e4f5' : '#f6f8fc').convertSRGBToLinear();
  const horizon = new THREE.Color(mode === 'dark' ? '#3a4659' : '#d2dae6').convertSRGBToLinear();
  const floor = new THREE.Color(mode === 'dark' ? '#0e131b' : '#aeb8c6').convertSRGBToLinear();
  const keyPanel = new THREE.Color(mode === 'dark' ? '#fff7eb' : '#ffffff').convertSRGBToLinear();
  const fillPanel = new THREE.Color(mode === 'dark' ? '#b8d4ff' : '#e4efff').convertSRGBToLinear();
  const keyDir = new THREE.Vector3(0.52, 0.72, 0.46).normalize();
  const fillDir = new THREE.Vector3(-0.70, 0.30, 0.65).normalize();
  const dir = new THREE.Vector3();
  const color = new THREE.Color();

  // Fill entire buffer with safe neutral studio bounce so border taps never read 0.
  const avg = floor.clone().lerp(sky, 0.55);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = Math.round(THREE.MathUtils.clamp(avg.r, 0, 1) * 255);
    data[i * 4 + 1] = Math.round(THREE.MathUtils.clamp(avg.g, 0, 1) * 255);
    data[i * 4 + 2] = Math.round(THREE.MathUtils.clamp(avg.b, 0, 1) * 255);
    data[i * 4 + 3] = 255;
  }

  for (let filterInt = 0; filterInt < 7; filterInt += 1) {
    const blur = filterInt / 6; // 0 = glossy mirror, 1 = diffuse roughness
    const specExp = 18 * Math.pow(1 - blur * 0.85, 2) + 1.2;
    const panelStrength = (1 - blur * 0.65) * (mode === 'dark' ? 0.55 : 0.38);

    for (let face = 0; face < 6; face += 1) {
      const tileCol = face % 3;
      const tileRow = face > 2 ? 1 : 0;
      const originX = filterInt * 48 + tileCol * cubeSize;
      const originY = tileRow * cubeSize;

      for (let py = 0; py < cubeSize; py += 1) {
        const v = THREE.MathUtils.clamp(((py + 0.5 - 1) / (cubeSize - 2)) * 2 - 1, -1, 1);
        for (let px = 0; px < cubeSize; px += 1) {
          const u = THREE.MathUtils.clamp(((px + 0.5 - 1) / (cubeSize - 2)) * 2 - 1, -1, 1);
          if (face === 0) dir.set(1, v, u);
          else if (face === 1) dir.set(-u, 1, -v);
          else if (face === 2) dir.set(-u, v, 1);
          else if (face === 3) dir.set(-1, v, -u);
          else if (face === 4) dir.set(-u, -1, v);
          else dir.set(u, v, -1);
          dir.normalize();

          // Soft vertical studio gradient: floor -> horizon -> overhead softbox
          const up = dir.y * (1 - blur * 0.35);
          if (up >= 0) {
            color.copy(horizon).lerp(sky, Math.pow(up, 0.65));
          } else {
            color.copy(horizon).lerp(floor, Math.pow(-up, 0.7));
          }

          // Broad overhead studio softbox + cool fill panel highlights
          const keyDot = Math.max(0, dir.dot(keyDir));
          const fillDot = Math.max(0, dir.dot(fillDir));
          color.lerp(keyPanel, Math.pow(keyDot, specExp) * panelStrength);
          color.lerp(fillPanel, Math.pow(fillDot, specExp * 0.6) * panelStrength * 0.45);

          const x = originX + px;
          const y = originY + py;
          const idx = (y * width + x) * 4;
          data[idx] = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
          data[idx + 1] = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
          data[idx + 2] = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);
          data[idx + 3] = 255;
        }
      }
    }
  }

  const env = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  env.mapping = THREE.CubeUVReflectionMapping;
  env.colorSpace = THREE.LinearSRGBColorSpace;
  env.magFilter = THREE.LinearFilter;
  env.minFilter = THREE.LinearFilter;
  env.generateMipmaps = false;
  env.needsUpdate = true;
  return env;
}
