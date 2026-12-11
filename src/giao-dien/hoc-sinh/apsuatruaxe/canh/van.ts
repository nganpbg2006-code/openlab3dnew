import * as THREE from 'three';

function applySharpness(
  texture: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createGarageFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Sleek dark graphite-slate architectural showroom floor tiles
  ctx.fillStyle = '#1f2733';
  ctx.fillRect(0, 0, size, size);

  // Subtle tile-to-tile tonal variation (large-format showroom porcelain tiles)
  const step = 256;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const shade =
        (row + col) % 2 === 0
          ? 'rgba(255, 255, 255, 0.035)'
          : 'rgba(15, 23, 42, 0.16)';
      ctx.fillStyle = shade;
      ctx.fillRect(col * step, row * step, step, step);
    }
  }

  // Crisp subtle orthogonal grout joints
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Fine stone grain
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const alpha = Math.random() * 0.03;
    ctx.fillStyle =
      i % 2 === 0 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // ShapeGeometry/ExtrudeGeometry uses world-unit UVs; 0.16 gives ~1.56-unit showroom tiles with zero moiré
  tex.repeat.set(0.16, 0.16);
  return applySharpness(tex, maxAnisotropy, true);
}

export function createCutawayConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep obsidian-charcoal architectural concrete cross-section
  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal geological/concrete strata lines
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 32; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Concrete aggregate flecks
  for (let i = 0; i < 1500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.8 + Math.random() * 1.8;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(2, 6, 23, 0.45)' : 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.22, 0.22);
  return applySharpness(tex, maxAnisotropy, true);
}

export function createGaugeDialTexture(
  label: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.46;

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  const startAngle = (135 * Math.PI) / 180;
  const endAngle = (405 * Math.PI) / 180;
  const totalSweep = endAngle - startAngle;
  const maxKpa = 600;

  const warnStart = startAngle + (500 / maxKpa) * totalSweep;
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.82, warnStart, endAngle);
  ctx.stroke();

  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.82, startAngle, warnStart);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let val = 0; val <= maxKpa; val += 25) {
    const t = val / maxKpa;
    const angle = startAngle + t * totalSweep;
    const isMajor = val % 100 === 0;
    const innerR = isMajor ? r * 0.68 : r * 0.75;
    const outerR = r * 0.82;

    ctx.strokeStyle = val >= 500 ? '#dc2626' : '#1e293b';
    ctx.lineWidth = isMajor ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
    ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
    ctx.stroke();

    if (isMajor) {
      const textR = r * 0.53;
      ctx.fillStyle = val >= 500 ? '#dc2626' : '#0f172a';
      ctx.font = '600 28px "IBM Plex Mono", monospace';
      ctx.fillText(
        String(val),
        cx + Math.cos(angle) * textR,
        cy + Math.sin(angle) * textR,
      );
    }
  }

  ctx.fillStyle = '#0284c7';
  ctx.font = '700 36px "Outfit", sans-serif';
  ctx.fillText(label, cx, cy - r * 0.22);

  ctx.fillStyle = '#475569';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('kPa', cx, cy + r * 0.42);

  ctx.fillStyle = '#64748b';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ÁP SUẤT', cx, cy + r * 0.58);

  const tex = new THREE.CanvasTexture(canvas);
  return applySharpness(tex, maxAnisotropy, true);
}

export function createRulerTexture(
  maxCm: number,
  stepCm: number,
  title: string,
  accentColor: string,
  maxAnisotropy: number,
  upward = false,
): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  ctx.fillStyle = accentColor;
  ctx.fillRect(2, 2, w - 4, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, 24);

  const topPad = 56;
  const bottomPad = 24;
  const usableH = h - topPad - bottomPad;

  const numSteps = Math.round(maxCm / stepCm);
  for (let i = 0; i <= numSteps; i++) {
    const val = i * stepCm;
    const t = i / numSteps;
    const y = upward ? h - bottomPad - t * usableH : topPad + t * usableH;
    const isMajor = i % 2 === 0;

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(isMajor ? 46 : 30, y);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${val}`, 54, y + 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  return applySharpness(tex, maxAnisotropy, true);
}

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
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
