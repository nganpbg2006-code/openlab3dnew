import * as THREE from 'three';

/**
 * Generates a razor-sharp 1 cm × 1 cm laboratory bench grid texture.
 */
export function createLabGridTexture(
  benchWidthCm: number,
  benchDepthCm: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const pxPerCm = 36;
  const width = benchWidthCm * pxPerCm;
  const height = benchDepthCm * pxPerCm;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Clean neutral studio lab mat
  ctx.fillStyle = '#f4f6f9';
  ctx.fillRect(0, 0, width, height);

  const originXCm = 40;
  const originZCm = benchDepthCm / 2;

  // 1 cm minor grid lines
  ctx.strokeStyle = '#dde3ec';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let xCm = 0; xCm <= benchWidthCm; xCm++) {
    const x = xCm * pxPerCm + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let zCm = 0; zCm <= benchDepthCm; zCm++) {
    const y = zCm * pxPerCm + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // 5 cm medium grid lines
  ctx.strokeStyle = '#c4cedb';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let xWorld = -35; xWorld <= 85; xWorld += 5) {
    const x = (xWorld + originXCm) * pxPerCm + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let zWorld = -25; zWorld <= 25; zWorld += 5) {
    const y = (zWorld + originZCm) * pxPerCm + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // 10 cm major grid lines
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let xWorld = -30; xWorld <= 80; xWorld += 10) {
    const x = (xWorld + originXCm) * pxPerCm + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let zWorld = -20; zWorld <= 20; zWorld += 10) {
    const y = (zWorld + originZCm) * pxPerCm + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Starting reference line at X = +6 cm (front alignment line)
  const startLineX = (6 + originXCm) * pxPerCm;
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.48)';
  ctx.lineWidth = 2.8;
  ctx.setLineDash([12, 7]);
  ctx.beginPath();
  ctx.moveTo(startLineX, pxPerCm * 2);
  ctx.lineTo(startLineX, height - pxPerCm * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Ruler scale markings along top and bottom margins
  ctx.fillStyle = '#475569';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let xWorld = -34; xWorld <= 86; xWorld += 10) {
    const x = (xWorld + originXCm) * pxPerCm;
    const label = `${xWorld - 6} cm`;
    ctx.fillText(label, x, height - pxPerCm * 1.15);
    ctx.fillText(label, x, pxPerCm * 1.15);
  }

  ctx.save();
  ctx.fillStyle = 'rgba(185, 28, 28, 0.82)';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VẠCH XUẤT PHÁT (0 cm)', startLineX + 12, pxPerCm * 2.7);
  ctx.restore();

  ctx.fillStyle = 'rgba(71, 85, 105, 0.58)';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LÀN 1 · KHỐI GỖ 12×6×3 cm (TRƯỢT)', (originXCm - 38) * pxPerCm, (originZCm - 7.5) * pxPerCm);
  ctx.fillText('LÀN 2 · ROLLS-ROYCE PHANTOM 1:20 · 27×10×8 cm (LĂN)', (originXCm - 38) * pxPerCm, (originZCm + 7.5) * pxPerCm);

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates crisp WEITUO license plate texture matching the 1:20 die-cast photo.
 */
export function createLicensePlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f1116';
  ctx.fillRect(0, 0, 256, 64);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 58);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WEITUO', 128, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates ultra-sharp 2048×1024 natural beech/oak wood albedo, roughness, and normal textures.
 */
export function createWoodTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const w = 2048;
  const h = 1024;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  // Deterministic pseudo-random helper for crisp repeatable grain
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Base warm natural beech/maple tone
  cCtx.fillStyle = '#dab382';
  cCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#929292';
  rCtx.fillRect(0, 0, w, h);

  // Height buffer for crisp normal map generation
  const heightBuf = new Float32Array(w * h);

  // Fine longitudinal grain rows
  for (let y = 0; y < h; y++) {
    const ny = y / h;
    const band =
      Math.sin(ny * 42.0) * 0.45 +
      Math.sin(ny * 128.0 + 1.1) * 0.3 +
      Math.cos(ny * 310.0) * 0.25;
    const tone = Math.round(band * 15);
    const r = Math.min(255, Math.max(0, 220 + tone));
    const g = Math.min(255, Math.max(0, 179 + Math.round(tone * 0.85)));
    const b = Math.min(255, Math.max(0, 126 + Math.round(tone * 0.65)));
    cCtx.fillStyle = `rgb(${r},${g},${b})`;
    cCtx.fillRect(0, y, w, 1);

    const roughVal = Math.min(220, Math.max(115, 158 - tone * 2));
    rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    rCtx.fillRect(0, y, w, 1);
  }

  // Crisp cathedral growth rings
  for (let ring = 0; ring < 26; ring++) {
    const baseY = (ring / 26) * h;
    cCtx.strokeStyle = ring % 2 === 0 ? 'rgba(138, 86, 40, 0.16)' : 'rgba(156, 102, 52, 0.11)';
    cCtx.lineWidth = 1.6 + (ring % 3) * 0.5;
    cCtx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const yOff =
        Math.sin((x / w) * Math.PI * 2 + ring * 0.65) * 22 +
        Math.sin(x * 0.014 + ring) * 9;
      if (x === 0) cCtx.moveTo(x, baseY + yOff);
      else cCtx.lineTo(x, baseY + yOff);
    }
    cCtx.stroke();
  }

  // Sharp fine wood pores & medullary ray flecks
  for (let i = 0; i < 9500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 18 + rand() * 110;
    const thickness = 0.8 + rand() * 1.1;
    const dark = rand() > 0.35;
    const alpha = 0.06 + rand() * 0.14;
    cCtx.fillStyle = dark
      ? `rgba(110, 66, 28, ${alpha})`
      : `rgba(248, 222, 184, ${alpha * 0.7})`;
    cCtx.fillRect(x, y, len, thickness);

    rCtx.fillStyle = dark
      ? `rgba(215, 215, 215, ${alpha})`
      : `rgba(130, 130, 130, ${alpha})`;
    rCtx.fillRect(x, y, len, thickness);
  }

  // Build crisp tangent-space normal map from grayscale luminance of colorCanvas
  const imgData = cCtx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    heightBuf[i] = (imgData[idx] * 0.3 + imgData[idx + 1] * 0.59 + imgData[idx + 2] * 0.11) / 255;
  }

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(w, h);
  const nData = nImg.data;
  const strength = 2.6;

  for (let y = 0; y < h; y++) {
    const yPrev = y === 0 ? h - 1 : y - 1;
    const yNext = y === h - 1 ? 0 : y + 1;
    for (let x = 0; x < w; x++) {
      const xPrev = x === 0 ? w - 1 : x - 1;
      const xNext = x === w - 1 ? 0 : x + 1;

      const dX = (heightBuf[y * w + xNext] - heightBuf[y * w + xPrev]) * strength;
      const dY = (heightBuf[yNext * w + x] - heightBuf[yPrev * w + x]) * strength;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const p = (y * w + x) * 4;
      nData[p] = Math.round((nx * 0.5 + 0.5) * 255);
      nData[p + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nData[p + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nData[p + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap, normalMap };
}

/**
 * Generates crisp honeycomb grille mesh texture for Bugatti front & rear intakes.
 */
export function createHoneycombTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090b0e';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#2a303b';
  ctx.lineWidth = 2.2;
  const r = 10;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);

  for (let row = -1; row < size / dy + 2; row++) {
    for (let col = -1; col < size / dx + 2; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = cx + r * 0.9 * Math.cos(a);
        const py = cy + r * 0.9 * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates subtle carbon fiber twill texture for Bugatti underbody trim.
 */
export function createCarbonTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const shift = (x / cell + y / cell) % 2 === 0;
      ctx.fillStyle = shift ? '#242830' : '#14161a';
      ctx.fillRect(x, y, cell, cell);
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(x, y, cell / 2, cell / 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a soft elliptical contact shadow texture.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
