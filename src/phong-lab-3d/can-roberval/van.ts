import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createNameplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Matte black anodized plate
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1e2229');
  grad.addColorStop(0.5, '#111418');
  grad.addColorStop(1, '#1a1d24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle brushed metal streaks
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < 256; y += 3) {
    ctx.fillRect(0, y, 1024, 1);
  }

  // Crisp silver hairline border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 988, 220);

  // Corner rivet highlights
  const rivets = [
    [42, 42],
    [982, 42],
    [42, 214],
    [982, 214],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
  }

  // Crisp white specification text
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 72px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Max = 200g    d = 0.2g', 512, 132);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Fan-shaped graduated dial texture mapped in UV space over a radial fan mesh:
 * Center of rotation is at (u=0.5, v = -R_in / (R_out - R_in)) in world-aligned UV.
 * Specifically we pass exact fan geometry bounds so ticks align mathematically with needle angles.
 */
export function createFanDialTexture(
  maxAnisotropy: number,
  rIn: number,
  rOut: number,
  halfArcRad: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // High-contrast crisp ivory-white enamel dial background
  const bg = ctx.createLinearGradient(0, 0, 0, 1024);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(1, '#e8eef5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 2048, 1024);

  const halfW = rOut * Math.sin(halfArcRad);
  const yMin = rIn * Math.cos(halfArcRad);
  const yMax = rOut;

  const toCanvas = (wx: number, wy: number): [number, number] => {
    const u = (wx + halfW) / (2 * halfW);
    const v = (wy - yMin) / (yMax - yMin);
    return [u * 2048, (1 - v) * 1024];
  };

  // Subtle dark-navy outer & inner framing arcs
  const rMid = rIn + (rOut - rIn) * 0.28;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 8;
  ctx.beginPath();
  const arcSteps = 64;
  for (let i = 0; i <= arcSteps; i++) {
    const a = -halfArcRad * 0.94 + (i / arcSteps) * (halfArcRad * 1.88);
    const [cx, cy] = toCanvas(rMid * Math.sin(a), rMid * Math.cos(a));
    if (i === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  }
  ctx.stroke();

  // Subtle emerald center equilibrium band around 0
  const bandHalf = 0.014;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.24)';
  ctx.lineWidth = 34;
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = -bandHalf + (i / 16) * (bandHalf * 2);
    const rBand = rMid + (rOut - rIn) * 0.22;
    const [cx, cy] = toCanvas(rBand * Math.sin(a), rBand * Math.cos(a));
    if (i === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  }
  ctx.stroke();

  // Tick marks synchronized to sensitivity curve: 1 tick = 0.0157 rad
  const tickStepRad = 0.0157;
  const maxTicks = 14; // ±14 * 0.0157 = ±0.2198 rad (matches mechanical stop 0.22 rad)

  for (let i = -maxTicks; i <= maxTicks; i++) {
    const angle = i * tickStepRad;
    const isZero = i === 0;
    const isMajor = i % 5 === 0;

    const rStart = rMid;
    const rEnd = isZero
      ? rMid + (rOut - rIn) * 0.46
      : isMajor
      ? rMid + (rOut - rIn) * 0.36
      : rMid + (rOut - rIn) * 0.22;

    const [x1, y1] = toCanvas(rStart * Math.sin(angle), rStart * Math.cos(angle));
    const [x2, y2] = toCanvas(rEnd * Math.sin(angle), rEnd * Math.cos(angle));

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = isZero ? '#dc2626' : '#020617';
    ctx.lineWidth = isZero ? 16 : isMajor ? 11 : 6.5;
    ctx.lineCap = 'butt';
    ctx.stroke();

    if (isZero) {
      const [tx, ty] = toCanvas(0, rEnd + (rOut - rIn) * 0.125);
      ctx.fillStyle = '#dc2626';
      ctx.font = '800 108px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('0', tx, ty);
    } else if (Math.abs(i) === 5 || Math.abs(i) === 10) {
      const rLabel = rEnd + (rOut - rIn) * 0.12;
      const [tx, ty] = toCanvas(rLabel * Math.sin(angle), rLabel * Math.cos(angle));
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 68px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.abs(i)), tx, ty);
    }
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Rider beam texture: 0 to 5g in 0.2g subdivisions.
 * Scale occupies u in [RIDER_U_START, RIDER_U_END] so the 3D rider x-position aligns 1:1.
 */
export const RIDER_U_START = 0.06;
export const RIDER_U_END = 0.94;

export function createRiderBeamTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Deep matte black anodized ruler beam for maximum tick contrast
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#0c1118');
  bg.addColorStop(0.5, '#070a10');
  bg.addColorStop(1, '#0c1118');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 2048, 256);

  // Subtle top bevel highlight
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, 0, 2048, 5);

  const x0 = RIDER_U_START * 2048;
  const x1 = RIDER_U_END * 2048;
  const span = x1 - x0;

  // Baseline
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, 20);
  ctx.lineTo(x1, 20);
  ctx.stroke();

  // 25 subdivisions (0.0 to 5.0 by 0.2g)
  for (let step = 0; step <= 25; step++) {
    const t = step / 25;
    const x = x0 + t * span;
    const isMajor = step % 5 === 0; // 0, 1, 2, 3, 4, 5

    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, isMajor ? 114 : 74);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = isMajor ? 10 : 5;
    ctx.stroke();

    if (isMajor) {
      const val = step / 5;
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 104px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(String(val), x, 122);
    }
  }

  // Unit "g" on far right
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 72px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('g', x1 + 26, 132);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createWeightCapTexture(
  label: string,
  maxAnisotropy: number,
  isMystery = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (isMystery) {
    const rad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
    rad.addColorStop(0, '#5a4326');
    rad.addColorStop(1, '#312312');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 256, 215, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = '700 180px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 256, 266);
  } else {
    // Brushed darker stainless steel radial texture for sharper engraving contrast
    const rad = ctx.createRadialGradient(256, 256, 15, 256, 256, 256);
    rad.addColorStop(0, '#cbd5e1');
    rad.addColorStop(0.65, '#94a3b8');
    rad.addColorStop(1, '#64748b');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 512, 512);

    // Concentric lathe grooves
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = 2.5;
    for (let r = 60; r <= 240; r += 16) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Stamped dark engraving placed cleanly off-center below knob
    ctx.fillStyle = '#020617';
    ctx.font = '800 94px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 376);
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createEraserSleeveTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#14389c';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#e8eef5';
  ctx.fillRect(0, 175, 512, 162);

  ctx.fillStyle = '#020617';
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TẨY BÚT CHÌ', 256, 238);

  ctx.fillStyle = '#334155';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText('MỀM · SẠCH', 256, 290);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createChalkBoxTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 820;
  const ctx = canvas.getContext('2d')!;

  // Deeper silver-foil cardboard background so colors pop cleanly
  const bg = ctx.createLinearGradient(0, 0, 512, 0);
  bg.addColorStop(0, '#94a3b8');
  bg.addColorStop(0.5, '#cbd5e1');
  bg.addColorStop(1, '#94a3b8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 820);

  // Subtle vertical embossed chalk-ribbed lines
  for (let x = 24; x < 512; x += 48) {
    ctx.fillStyle = 'rgba(51, 65, 85, 0.16)';
    ctx.fillRect(x, 0, 6, 820);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(x + 6, 0, 3, 820);
  }

  // Deep golden-yellow side border stripes & top semicircular thumb notch
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 14, 820);
  ctx.fillRect(498, 0, 14, 820);

  ctx.beginPath();
  ctx.arc(256, 0, 44, 0, Math.PI);
  ctx.fillStyle = '#ca8a04';
  ctx.fill();

  // Top-left red hexagonal flower emblem
  ctx.save();
  ctx.translate(102, 108);
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const px = Math.cos(a) * 44;
    const py = Math.sin(a) * 44;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 28, Math.sin(a) * 28, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#b91c1c';
    ctx.fill();
  }
  ctx.restore();

  // Top-right circular quality seal
  ctx.save();
  ctx.translate(396, 108);
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#eab308';
  ctx.fill();
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14, 2);
  ctx.lineTo(-2, 16);
  ctx.lineTo(18, -14);
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Central rectangular double-lined frame
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.fillRect(36, 198, 440, 338);
  ctx.strokeStyle = '#172554';
  ctx.lineWidth = 4.5;
  ctx.strokeRect(36, 198, 440, 338);
  ctx.lineWidth = 2;
  ctx.strokeRect(43, 205, 426, 324);

  // "PHẤN KHÔNG BỤI"
  ctx.fillStyle = '#064e3b';
  ctx.font = '800 28px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PHẤN KHÔNG BỤI', 256, 240);

  // "HADA" stylized deep blue letters with rich yellow border
  ctx.save();
  ctx.translate(256, 340);
  ctx.rotate(-0.07);
  ctx.font = '900 104px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#eab308';
  ctx.strokeText('HADA', 0, 0);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#020617';
  ctx.strokeText('HADA', 0, 0);
  ctx.fillStyle = '#0369a1';
  ctx.fillText('HADA', 0, 0);
  ctx.restore();

  // "TRẮNG" in bold deep crimson red
  ctx.fillStyle = '#b91c1c';
  ctx.font = '900 64px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRẮNG', 256, 464);

  // Bottom diagonal golden-yellow wedge
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(130, 595);
  ctx.lineTo(512, 760);
  ctx.lineTo(512, 820);
  ctx.lineTo(0, 820);
  ctx.closePath();
  ctx.fillStyle = '#eab308';
  ctx.fill();

  // Bottom-left "10" with blue->yellow->red gradient & red outline
  ctx.save();
  const numGrad = ctx.createLinearGradient(0, 610, 0, 785);
  numGrad.addColorStop(0, '#0369a1');
  numGrad.addColorStop(0.45, '#eab308');
  numGrad.addColorStop(1, '#b91c1c');
  ctx.font = '900 170px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#7f1d1d';
  ctx.strokeText('10', 22, 782);
  ctx.fillStyle = numGrad;
  ctx.fillText('10', 22, 782);
  ctx.restore();

  // "Viên" in crisp deep blue
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 66px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Viên', 238, 780);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createWoodGrainTexture(
  maxAnisotropy: number,
  baseHex = '#b88856',
  grainHex = '#8f6033'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = grainHex;
  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * 512;
    ctx.globalAlpha = 0.08 + (i % 5) * 0.03;
    ctx.lineWidth = 1.5 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      const wave = Math.sin(x * 0.02 + i * 0.6) * 4;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createLabBenchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Dark slate phenolic laboratory benchtop
  ctx.fillStyle = '#151c28';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle architectural tile seams & micro-grain
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  for (let y = 0; y < 1024; y += 256) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }
  for (let x = 0; x < 1024; x += 256) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1024);
    ctx.stroke();
  }

  for (let i = 0; i < 200; i++) {
    const y = (i / 200) * 1024;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.018)';
    ctx.lineWidth = 1 + (i % 2);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 64) {
      ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 2.5);
    }
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, maxAnisotropy, 3, 3);
}

export function createPowderCoatBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 115 + Math.floor(Math.random() * 35);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}
