/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

// Deterministic pseudo-random helper for consistent procedural planet surfaces
function hash2D(x: number, y: number, seed = 42): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, seed = 42): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm(x: number, y: number, octaves = 4, seed = 42): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * smoothNoise(x * frequency, y * frequency, seed + i * 17);
    frequency *= 2.02;
    amplitude *= 0.5;
  }
  return value;
}

// Seamless spherical noise sampling using equirectangular u,v -> 3D unit sphere
function sphericalFbm(u: number, v: number, scale: number, octaves: number, seed: number): number {
  const lon = u * Math.PI * 2;
  const lat = (v - 0.5) * Math.PI;
  const sx = Math.cos(lat) * Math.cos(lon);
  const sy = Math.sin(lat);
  const sz = Math.cos(lat) * Math.sin(lon);
  // Fold 3D coordinates into two deterministic 2D fbm projections for seamless wrapping
  const n1 = fbm(sx * scale + 10.3, sy * scale + sz * scale * 0.7 + 5.1, octaves, seed);
  const n2 = fbm(sz * scale - 4.7, sy * scale - sx * scale * 0.6 + 8.9, octaves, seed + 101);
  return (n1 + n2) * 0.5;
}

export interface ProceduralTextureBundle {
  sunColor: THREE.CanvasTexture;
  earthColor: THREE.CanvasTexture;
  earthBump: THREE.CanvasTexture;
  earthRoughness: THREE.CanvasTexture;
  earthClouds: THREE.CanvasTexture;
  moonColor: THREE.CanvasTexture;
  moonBump: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  starSprite: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureBundle {
  const anisotropy = Math.min(maxAnisotropy || 4, 8);

  // 1. SUN PHOTOSPHERE TEXTURE (Turbulent plasma granulation + sunspots)
  const sunCanvas = document.createElement('canvas');
  sunCanvas.width = 512;
  sunCanvas.height = 256;
  const sunCtx = sunCanvas.getContext('2d')!;
  const sunImg = sunCtx.createImageData(sunCanvas.width, sunCanvas.height);

  for (let y = 0; y < sunCanvas.height; y++) {
    const v = y / sunCanvas.height;
    for (let x = 0; x < sunCanvas.width; x++) {
      const u = x / sunCanvas.width;
      const n = sphericalFbm(u, v, 5.5, 4, 11);
      const fine = sphericalFbm(u, v, 14.0, 3, 29);
      const cell = n * 0.65 + fine * 0.35;

      // Occasional darker sunspots near solar mid-latitudes
      const latBand = Math.exp(-Math.pow((v - 0.5) * 4.5, 2));
      const spotNoise = sphericalFbm(u, v, 3.8, 3, 73);
      const isSpot = latBand > 0.45 && spotNoise < 0.25 ? (0.25 - spotNoise) * 3.5 : 0;

      const heat = Math.max(0, Math.min(1, cell * 1.15 - isSpot * 0.7));
      const r = Math.round(215 + heat * 40);
      const g = Math.round(70 + Math.pow(heat, 1.1) * 175);
      const b = Math.round(10 + Math.pow(heat, 2.4) * 145);

      const idx = (y * sunCanvas.width + x) * 4;
      sunImg.data[idx] = Math.min(255, r);
      sunImg.data[idx + 1] = Math.min(255, g);
      sunImg.data[idx + 2] = Math.min(255, b);
      sunImg.data[idx + 3] = 255;
    }
  }
  sunCtx.putImageData(sunImg, 0, 0);
  const sunColor = new THREE.CanvasTexture(sunCanvas);
  sunColor.colorSpace = THREE.SRGBColorSpace;
  sunColor.wrapS = THREE.RepeatWrapping;
  sunColor.wrapT = THREE.ClampToEdgeWrapping;
  sunColor.anisotropy = anisotropy;

  // 2. EARTH DAY ALBEDO, BUMP & ROUGHNESS MAPS
  const eW = 1024;
  const eH = 512;
  const earthCanvas = document.createElement('canvas');
  earthCanvas.width = eW;
  earthCanvas.height = eH;
  const earthCtx = earthCanvas.getContext('2d')!;
  const earthImg = earthCtx.createImageData(eW, eH);

  const earthBumpCanvas = document.createElement('canvas');
  earthBumpCanvas.width = eW;
  earthBumpCanvas.height = eH;
  const earthBumpCtx = earthBumpCanvas.getContext('2d')!;
  const earthBumpImg = earthBumpCtx.createImageData(eW, eH);

  const earthRoughCanvas = document.createElement('canvas');
  earthRoughCanvas.width = eW;
  earthRoughCanvas.height = eH;
  const earthRoughCtx = earthRoughCanvas.getContext('2d')!;
  const earthRoughImg = earthRoughCtx.createImageData(eW, eH);

  for (let y = 0; y < eH; y++) {
    const v = y / eH;
    const latAbs = Math.abs(v - 0.5) * 2; // 0 at equator, 1 at poles
    for (let x = 0; x < eW; x++) {
      const u = x / eW;
      const continent = sphericalFbm(u, v, 2.3, 5, 5);
      const detail = sphericalFbm(u, v, 8.5, 3, 19);
      const elevation = continent * 0.8 + detail * 0.2;

      const idx = (y * eW + x) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let bump = 80;
      let rough = 180;

      // Polar ice caps
      const iceThreshold = 0.86 - detail * 0.08;
      if (latAbs > iceThreshold) {
        r = 232;
        g = 240;
        b = 248;
        bump = 140;
        rough = 175;
      } else if (elevation > 0.52) {
        // Landmass
        const landHeight = (elevation - 0.52) / 0.48;
        const moisture = sphericalFbm(u + 0.3, v, 3.2, 3, 91);

        if (landHeight > 0.55) {
          // High mountains & snow peaks
          const peak = Math.min(1, (landHeight - 0.55) * 2.5);
          r = Math.round(135 + peak * 95);
          g = Math.round(122 + peak * 105);
          b = Math.round(108 + peak * 120);
        } else if (moisture < 0.43 && latAbs < 0.55) {
          // Arid / Desert belts
          r = Math.round(192 + landHeight * 25);
          g = Math.round(162 + landHeight * 20);
          b = Math.round(112 + landHeight * 15);
        } else {
          // Lush temperate & tropical forests
          r = Math.round(34 + landHeight * 62);
          g = Math.round(108 + landHeight * 42 + moisture * 22);
          b = Math.round(46 + landHeight * 24);
        }
        bump = Math.min(255, Math.round(135 + landHeight * 120));
        rough = 225; // Matte land
      } else {
        // Oceans with coastal turquoise shelves
        const depth = Math.max(0, Math.min(1, (0.52 - elevation) / 0.35));
        r = Math.round(8 + (1 - depth) * 24);
        g = Math.round(48 + (1 - depth) * 86);
        b = Math.round(112 + (1 - depth) * 85);
        bump = 95;
        rough = 72; // Glossy ocean specular reflection
      }

      earthImg.data[idx] = r;
      earthImg.data[idx + 1] = g;
      earthImg.data[idx + 2] = b;
      earthImg.data[idx + 3] = 255;

      earthBumpImg.data[idx] = bump;
      earthBumpImg.data[idx + 1] = bump;
      earthBumpImg.data[idx + 2] = bump;
      earthBumpImg.data[idx + 3] = 255;

      earthRoughImg.data[idx] = rough;
      earthRoughImg.data[idx + 1] = rough;
      earthRoughImg.data[idx + 2] = rough;
      earthRoughImg.data[idx + 3] = 255;
    }
  }
  earthCtx.putImageData(earthImg, 0, 0);
  earthBumpCtx.putImageData(earthBumpImg, 0, 0);
  earthRoughCtx.putImageData(earthRoughImg, 0, 0);

  const earthColor = new THREE.CanvasTexture(earthCanvas);
  earthColor.colorSpace = THREE.SRGBColorSpace;
  earthColor.anisotropy = anisotropy;

  const earthBump = new THREE.CanvasTexture(earthBumpCanvas);
  earthBump.anisotropy = anisotropy;

  const earthRoughness = new THREE.CanvasTexture(earthRoughCanvas);
  earthRoughness.anisotropy = anisotropy;

  // 3. EARTH CLOUD LAYER TEXTURE
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 512;
  cloudCanvas.height = 256;
  const cloudCtx = cloudCanvas.getContext('2d')!;
  const cloudImg = cloudCtx.createImageData(512, 256);

  for (let y = 0; y < 256; y++) {
    const v = y / 256;
    for (let x = 0; x < 512; x++) {
      const u = x / 512;
      const swirl = sphericalFbm(u + Math.sin(v * Math.PI * 3) * 0.04, v, 3.8, 4, 137);
      const alpha = Math.max(0, Math.min(1, (swirl - 0.51) * 3.1));
      const idx = (y * 512 + x) * 4;
      cloudImg.data[idx] = 248;
      cloudImg.data[idx + 1] = 252;
      cloudImg.data[idx + 2] = 255;
      cloudImg.data[idx + 3] = Math.round(alpha * 225);
    }
  }
  cloudCtx.putImageData(cloudImg, 0, 0);
  const earthClouds = new THREE.CanvasTexture(cloudCanvas);
  earthClouds.colorSpace = THREE.SRGBColorSpace;
  earthClouds.anisotropy = anisotropy;

  // 4. MOON ALBEDO & CRATER BUMP MAP
  const mW = 512;
  const mH = 256;
  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = mW;
  moonCanvas.height = mH;
  const moonCtx = moonCanvas.getContext('2d')!;
  const moonImg = moonCtx.createImageData(mW, mH);

  const moonBumpCanvas = document.createElement('canvas');
  moonBumpCanvas.width = mW;
  moonBumpCanvas.height = mH;
  const moonBumpCtx = moonBumpCanvas.getContext('2d')!;
  const moonBumpImg = moonBumpCtx.createImageData(mW, mH);

  // Pre-generate deterministic impact craters
  const craters: Array<{ u: number; v: number; r: number; depth: number }> = [];
  for (let i = 0; i < 65; i++) {
    craters.push({
      u: hash2D(i, 1, 303),
      v: 0.12 + hash2D(i, 2, 303) * 0.76,
      r: 0.012 + Math.pow(hash2D(i, 3, 303), 2.3) * 0.055,
      depth: 0.4 + hash2D(i, 4, 303) * 0.6,
    });
  }

  for (let y = 0; y < mH; y++) {
    const v = y / mH;
    for (let x = 0; x < mW; x++) {
      const u = x / mW;
      const maria = sphericalFbm(u, v, 2.2, 4, 61);
      const regolith = sphericalFbm(u, v, 9.5, 3, 83);

      // Base highlands vs dark basalt maria
      let lum = maria < 0.47 ? 102 + maria * 100 : 148 + (maria - 0.47) * 145;
      lum += (regolith - 0.5) * 34;
      let bump = 128 + (regolith - 0.5) * 70;

      // Apply impact crater bowl + raised rim
      for (let c = 0; c < craters.length; c++) {
        const cr = craters[c];
        let du = Math.abs(u - cr.u);
        if (du > 0.5) du = 1 - du;
        const dv = (v - cr.v) * 0.55;
        const dist = Math.hypot(du, dv);
        if (dist < cr.r * 1.25) {
          const norm = dist / cr.r;
          if (norm < 0.82) {
            // Crater floor depression
            const bowl = Math.cos((norm / 0.82) * Math.PI * 0.5);
            lum -= bowl * 28 * cr.depth;
            bump -= bowl * 65 * cr.depth;
          } else {
            // Raised ejecta rim
            const rim = Math.sin(((norm - 0.82) / 0.43) * Math.PI);
            lum += rim * 24 * cr.depth;
            bump += rim * 45 * cr.depth;
          }
        }
      }

      const clampedLum = Math.max(52, Math.min(235, Math.round(lum)));
      const clampedBump = Math.max(0, Math.min(255, Math.round(bump)));
      const idx = (y * mW + x) * 4;

      // Slightly cool dusty grey lunar tint
      moonImg.data[idx] = clampedLum;
      moonImg.data[idx + 1] = Math.max(0, clampedLum - 2);
      moonImg.data[idx + 2] = Math.min(255, clampedLum + 4);
      moonImg.data[idx + 3] = 255;

      moonBumpImg.data[idx] = clampedBump;
      moonBumpImg.data[idx + 1] = clampedBump;
      moonBumpImg.data[idx + 2] = clampedBump;
      moonBumpImg.data[idx + 3] = 255;
    }
  }
  moonCtx.putImageData(moonImg, 0, 0);
  moonBumpCtx.putImageData(moonBumpImg, 0, 0);

  const moonColor = new THREE.CanvasTexture(moonCanvas);
  moonColor.colorSpace = THREE.SRGBColorSpace;
  moonColor.anisotropy = anisotropy;

  const moonBump = new THREE.CanvasTexture(moonBumpCanvas);
  moonBump.anisotropy = anisotropy;

  // 5. CORONA & VOLUMETRIC GLOW SPRITE
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const glowCtx = glowCanvas.getContext('2d')!;
  const glowGrad = glowCtx.createRadialGradient(128, 128, 6, 128, 128, 128);
  glowGrad.addColorStop(0, 'rgba(255, 250, 220, 1)');
  glowGrad.addColorStop(0.22, 'rgba(253, 224, 71, 0.82)');
  glowGrad.addColorStop(0.48, 'rgba(245, 158, 11, 0.32)');
  glowGrad.addColorStop(0.75, 'rgba(234, 88, 12, 0.08)');
  glowGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
  glowCtx.fillStyle = glowGrad;
  glowCtx.fillRect(0, 0, 256, 256);

  const glowSprite = new THREE.CanvasTexture(glowCanvas);
  glowSprite.colorSpace = THREE.SRGBColorSpace;

  // 6. SOFT STAR SPRITE
  const starCanvas = document.createElement('canvas');
  starCanvas.width = 64;
  starCanvas.height = 64;
  const starCtx = starCanvas.getContext('2d')!;
  const starGrad = starCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  starGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  starGrad.addColorStop(0.35, 'rgba(226, 232, 240, 0.7)');
  starGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  starCtx.fillStyle = starGrad;
  starCtx.fillRect(0, 0, 64, 64);

  const starSprite = new THREE.CanvasTexture(starCanvas);
  starSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    sunColor,
    earthColor,
    earthBump,
    earthRoughness,
    earthClouds,
    moonColor,
    moonBump,
    glowSprite,
    starSprite,
    dispose: () => {
      sunColor.dispose();
      earthColor.dispose();
      earthBump.dispose();
      earthRoughness.dispose();
      earthClouds.dispose();
      moonColor.dispose();
      moonBump.dispose();
      glowSprite.dispose();
      starSprite.dispose();
    },
  };
}
