import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/** Procedural ocean surface tangent-space normal map for crisp sunlit wave facets */
export function createWaterNormalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  const heightAt = (u: number, v: number) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    const w1 = Math.sin(a * 3 + b * 2) - 0.25 * Math.cos(2 * (a * 3 + b * 2));
    const w2 = Math.cos(a * 5 - b * 4) - 0.2 * Math.sin(2 * (a * 5 - b * 4));
    const w3 = Math.sin(a * 9 + b * 6);
    const w4 = Math.cos(a * 14 - b * 11);
    const w5 = Math.sin(a * 21 + b * 15);
    return w1 * 0.36 + w2 * 0.25 + w3 * 0.16 + w4 * 0.1 + w5 * 0.055;
  };

  const eps = 1 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const hL = heightAt(u - eps, v);
      const hR = heightAt(u + eps, v);
      const hD = heightAt(u, v - eps);
      const hU = heightAt(u, v + eps);

      const dx = (hL - hR) * 3.1;
      const dy = (hD - hU) * 3.1;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4.5, 2.2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Smooth sunlit sky-to-horizon panoramic texture with rich azure contrast */
export function createSkyDomeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#124e9c');
  grad.addColorStop(0.28, '#2b82d4');
  grad.addColorStop(0.5, '#7cc4f5');
  grad.addColorStop(0.56, '#bfe3fc');
  grad.addColorStop(0.65, '#4da3e0');
  grad.addColorStop(1.0, '#04224a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp sunlit clouds in upper sky
  for (let i = 0; i < 20; i++) {
    const cx = Math.random() * 512;
    const cy = 40 + Math.random() * 195;
    const rw = 48 + Math.random() * 98;
    const rh = 10 + Math.random() * 20;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rw);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / rw);
    ctx.beginPath();
    ctx.arc(0, 0, rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** High-DPI Seabed sand + pebble + crisp caustic light web texture (deep rich ochre-gold) */
export function createSeabedSandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 1024);

  const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
  grad.addColorStop(0, '#c2934e');
  grad.addColorStop(0.45, '#a47738');
  grad.addColorStop(1, '#7d5624');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // High-contrast sculpted sand dune ripples
  for (let y = 0; y < 1024; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.022 + y * 0.03) * 6.5);
    }
    ctx.strokeStyle = 'rgba(255, 232, 185, 0.34)';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, y + 6);
    for (let x = 0; x <= 1024; x += 32) {
      ctx.lineTo(x, y + 6 + Math.sin(x * 0.022 + y * 0.03) * 6.5);
    }
    ctx.strokeStyle = 'rgba(46, 30, 10, 0.34)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  // Crisp pebbles & shells
  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const r = Math.random() * 2.8 + 0.7;
    ctx.fillStyle =
      Math.random() > 0.45 ? 'rgba(255, 244, 214, 0.34)' : 'rgba(42, 28, 12, 0.4)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sharp underwater caustic web highlights
  ctx.strokeStyle = 'rgba(125, 224, 255, 0.28)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 38; i++) {
    const cx = Math.random() * 1024;
    const cy = Math.random() * 1024;
    const rad = 40 + Math.random() * 72;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad, rad * 0.62, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Matching high-contrast bump map for seabed ripples & rocky micro-relief */
export function createSeabedBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 10) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * 0.044 + y * 0.06) * 3.5);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const c = Math.random() > 0.5 ? 235 : 28;
    ctx.fillStyle = `rgb(${c},${c},${c})`;
    ctx.fillRect(x, y, 2.2, 2.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createStrataCrossSectionTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 512);

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#966c35');
  grad.addColorStop(0.16, '#6e4d26');
  grad.addColorStop(0.38, '#4a3524');
  grad.addColorStop(0.68, '#2d2624');
  grad.addColorStop(1.0, '#161417');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  const layers = [58, 128, 215, 315, 412];
  layers.forEach((ly, idx) => {
    ctx.beginPath();
    ctx.moveTo(0, ly);
    for (let x = 0; x <= 1024; x += 28) {
      ctx.lineTo(x, ly + Math.sin(x * 0.015 + idx * 1.4) * 9);
    }
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(235, 198, 138, 0.28)' : 'rgba(8, 6, 6, 0.52)';
    ctx.lineWidth = 8;
    ctx.stroke();
  });

  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 512;
    const sz = Math.random() * 3 + 1;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.24)';
    ctx.fillRect(x, y, sz, sz);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWaterVolumeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, 'rgba(0, 180, 240, 0.52)');
  grad.addColorStop(0.24, 'rgba(0, 118, 198, 0.48)');
  grad.addColorStop(0.62, 'rgba(3, 62, 138, 0.62)');
  grad.addColorStop(1.0, 'rgba(2, 24, 68, 0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunbeamTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(204, 246, 255, 0.52)');
  grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.22)');
  grad.addColorStop(1.0, 'rgba(14, 165, 233, 0.0)');

  const hMask = ctx.createRadialGradient(64, 128, 6, 64, 128, 64);
  hMask.addColorStop(0, 'rgba(255,255,255,1)');
  hMask.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = hMask;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp high-contrast painted hull nameplate & porthole decal for the survey vessel */
export function createShipSideDecalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);
  ctx.clearRect(0, 0, 1024, 256);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 2.5;
  for (let x = 128; x < 1024; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Crisp dark portholes with glossy reflections & steel bezels
  const portholeXs = [210, 315, 420, 525, 630];
  portholeXs.forEach((px) => {
    ctx.fillStyle = '#041224';
    ctx.beginPath();
    ctx.arc(px, 108, 23, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(125, 211, 252, 0.72)';
    ctx.beginPath();
    ctx.arc(px - 7, 100, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(px, 108, 24, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Bold high-contrast vessel name
  ctx.fillStyle = '#081529';
  ctx.font = '800 54px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SONAR 14.2', 705, 120);

  // Vivid maritime safety-orange hull stripe
  ctx.fillStyle = '#e64900';
  ctx.fillRect(36, 174, 932, 20);

  ctx.fillStyle = '#1e293b';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText('KHTN-7 · HẢI DƯƠNG', 706, 158);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** High-DPI vivid tropical fish skin textures with sharp black-outlined patterns */
export type FishSpecies = 'clownfish' | 'bluetang' | 'butterfly';

export function createFishSkinTexture(
  species: FishSpecies,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  if (species === 'clownfish') {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#d93800');
    g.addColorStop(0.45, '#ff5500');
    g.addColorStop(0.85, '#ff7315');
    g.addColorStop(1.0, '#ffae66');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    const drawBand = (cx: number, w: number) => {
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.ellipse(cx, 128, w + 14, 150, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, 128, w, 142, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBand(115, 22);
    drawBand(268, 28);
    drawBand(412, 16);
  } else if (species === 'bluetang') {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#002db3');
    g.addColorStop(0.5, '#0055ff');
    g.addColorStop(0.88, '#1d7bff');
    g.addColorStop(1.0, '#60a5fa');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.moveTo(92, 50);
    ctx.quadraticCurveTo(260, 8, 438, 92);
    ctx.quadraticCurveTo(295, 168, 138, 122);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0055ff';
    ctx.beginPath();
    ctx.ellipse(270, 96, 56, 26, 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd000';
    ctx.beginPath();
    ctx.moveTo(406, 128);
    ctx.lineTo(512, 54);
    ctx.lineTo(512, 202);
    ctx.closePath();
    ctx.fill();
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#d97706');
    g.addColorStop(0.45, '#ffc400');
    g.addColorStop(0.85, '#ffe14d');
    g.addColorStop(1.0, '#fff7cc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = 'rgba(146, 54, 0, 0.6)';
    ctx.lineWidth = 8;
    for (let x = 148; x < 430; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x + 36, 128);
      ctx.lineTo(x, 240);
      ctx.stroke();
    }

    ctx.fillStyle = '#020617';
    ctx.fillRect(70, 0, 38, 256);
    ctx.fillStyle = '#ea4c00';
    ctx.fillRect(422, 0, 90, 256);
  }

  // Crisp iridescent scale lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.8;
  for (let row = 0; row < 12; row++) {
    const off = (row % 2) * 14;
    for (let col = 0; col < 20; col++) {
      ctx.beginPath();
      ctx.arc(col * 28 + off, row * 22 + 12, 11, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Procedural lacey gorgonian sea fan texture with crisp alpha cutouts */
export function createSeaFanTexture(colorHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = colorHex;
  ctx.lineCap = 'round';

  const drawBranch = (x: number, y: number, len: number, angle: number, depth: number) => {
    if (depth === 0 || len < 6) return;
    const x2 = x + Math.sin(angle) * len;
    const y2 = y - Math.cos(angle) * len;
    ctx.lineWidth = depth * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    drawBranch(x2, y2, len * 0.74, angle - 0.36, depth - 1);
    drawBranch(x2, y2, len * 0.74, angle + 0.36, depth - 1);
    if (depth >= 3) {
      drawBranch(x2, y2, len * 0.68, angle + (Math.random() - 0.5) * 0.25, depth - 1);
    }
  };
  drawBranch(128, 250, 58, 0, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft frothy foam wake texture floating around ship hull */
export function createWakeFoamTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);

  // V-shaped frothy white wake & bow spray
  const grad = ctx.createRadialGradient(340, 128, 12, 260, 128, 220);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.45, 'rgba(224, 247, 255, 0.45)');
  grad.addColorStop(1.0, 'rgba(224, 247, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(275, 128, 210, 68, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp foam streaks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(455, 128);
  ctx.quadraticCurveTo(260, 62, 42, 34);
  ctx.moveTo(455, 128);
  ctx.quadraticCurveTo(260, 194, 42, 222);
  ctx.stroke();

  for (let i = 0; i < 160; i++) {
    const x = 40 + Math.random() * 430;
    const spread = 16 + ((470 - x) / 430) * 78;
    const y = 128 + (Math.random() * 2 - 1) * spread;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.25 + Math.random() * 0.55})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + Math.random() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mask out the interior of the ship hull so wake foam only hugs the outer waterline & stern
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const hullCut = ctx.createRadialGradient(285, 128, 14, 285, 128, 155);
  hullCut.addColorStop(0.0, 'rgba(0, 0, 0, 1.0)');
  hullCut.addColorStop(0.72, 'rgba(0, 0, 0, 0.98)');
  hullCut.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = hullCut;
  ctx.beginPath();
  ctx.ellipse(285, 128, 152, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Volumetric sonar scan cone soft beam texture */
export function createSonarConeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(186, 230, 253, 0.55)');
  grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.24)');
  grad.addColorStop(0.88, 'rgba(56, 189, 248, 0.14)');
  grad.addColorStop(1.0, 'rgba(251, 191, 36, 0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle multibeam acoustic scan lines (like reference images 1 & 3!)
  ctx.strokeStyle = 'rgba(224, 247, 255, 0.28)';
  ctx.lineWidth = 2;
  for (let x = 8; x < 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodParquetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 1024);
  ctx.fillStyle = '#a87846';
  ctx.fillRect(0, 0, 1024, 1024);

  const plankH = 128;
  const plankW = 512;
  const tones = ['#b5814b', '#9e6c3a', '#c28d54', '#946233', '#ad7842'];

  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * (plankW / 2);
    for (let col = -1; col < 3; col++) {
      const x = col * plankW + offset;
      const y = row * plankH;
      const tone = tones[(row * 3 + col + 5) % tones.length];
      ctx.fillStyle = tone;
      ctx.fillRect(x, y, plankW, plankH);

      ctx.strokeStyle = 'rgba(66, 38, 14, 0.24)';
      ctx.lineWidth = 2.2;
      for (let g = 10; g < plankH; g += 14) {
        ctx.beginPath();
        ctx.moveTo(x, y + g);
        ctx.bezierCurveTo(
          x + plankW * 0.33,
          y + g + Math.sin(row + g) * 4,
          x + plankW * 0.66,
          y + g - Math.cos(col + g) * 4,
          x + plankW,
          y + g,
        );
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(42, 24, 10, 0.52)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, y + 1, plankW - 2, plankH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createConcreteWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 1024);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 1024, 1024);

  for (let y = 0; y < 1024; y += 256) {
    for (let x = 0; x < 1024; x += 512) {
      const shade = 152 + Math.floor(Math.random() * 14);
      ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 18})`;
      ctx.fillRect(x + 5, y + 5, 502, 246);

      ctx.fillStyle = 'rgba(30, 41, 59, 0.42)';
      ctx.beginPath();
      ctx.arc(x + 48, y + 48, 8, 0, Math.PI * 2);
      ctx.arc(x + 464, y + 48, 8, 0, Math.PI * 2);
      ctx.arc(x + 48, y + 208, 8, 0, Math.PI * 2);
      ctx.arc(x + 464, y + 208, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.16)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoomDiagramTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 640);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 1024, 640);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 116);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ĐIỀU KIỆN NGHE THẤY TIẾNG VANG', 56, 74);

  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(56, 164, 912, 172);
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 164, 912, 172);

  ctx.fillStyle = '#0369a1';
  ctx.font = '700 52px "JetBrains Mono", monospace';
  ctx.fillText('t ≥ 1/15 s  ≈ 0,067 s', 180, 240);
  ctx.fillStyle = '#0f172a';
  ctx.font = '600 36px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Khoảng cách tối thiểu trong không khí: d ≥ 11,35 m', 84, 304);

  ctx.fillStyle = '#334155';
  ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('• Phòng nhỏ (d < 11,35 m): Không có tiếng vang', 56, 424);
  ctx.fillStyle = '#c2410c';
  ctx.fillText('• Phòng lớn (d ≥ 11,35 m): Nghe rõ tiếng vang', 56, 500);

  ctx.fillStyle = '#64748b';
  ctx.font = '500 30px "JetBrains Mono", monospace';
  ctx.fillText('v (không khí) = 340 m/s   |   s = 2d = v × t', 56, 588);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}
