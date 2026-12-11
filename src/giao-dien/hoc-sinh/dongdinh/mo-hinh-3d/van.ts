import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Vivid construction-site daylight sky gradient dome texture.
 */
export function createSkyDomeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1e5bb8');
  grad.addColorStop(0.28, '#3b82d6');
  grad.addColorStop(0.47, '#8cc5f2');
  grad.addColorStop(0.54, '#cfe6f7');
  grad.addColorStop(0.62, '#e2d2bc');
  grad.addColorStop(1.0, '#b89b78');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft crisp sunlit cumulus wisps near horizon
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  for (let i = 0; i < 16; i++) {
    const cx = (i * 43 + 25) % 512;
    const cy = 165 + ((i * 29) % 68);
    const rw = 44 + (i % 4) * 18;
    const rh = 8 + (i % 3) * 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Rich compacted construction site gravel / warm ochre earth surface.
 */
export function createGroundSurfaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ba9a6f';
  ctx.fillRect(0, 0, 512, 512);

  // Warm organic earth variations
  for (let i = 0; i < 130; i++) {
    const x = (Math.sin(i * 19.3) * 0.5 + 0.5) * 512;
    const y = (Math.cos(i * 31.7) * 0.5 + 0.5) * 512;
    const r = 14 + (i % 26);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 102, 62, 0.28)' : 'rgba(216, 188, 148, 0.24)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp gravel pebbles & soil grain
  for (let i = 0; i < 3200; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    const size = 1.5 + (i % 3);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(84, 62, 40, 0.42)'
        : i % 3 === 1
          ? 'rgba(236, 218, 188, 0.38)'
          : 'rgba(124, 92, 58, 0.34)';
    ctx.fillRect(px, py, size, size);
  }

  return finalizeColorTexture(canvas, maxAnisotropy, 18, 18);
}

/**
 * High-contrast stratified geological cross-section texture for the Z = 0 front cut face.
 * Maps Y from 0m (top) down to -4.6m (bottom).
 */
export function createGeologicalCrossSectionTexture(
  maxAnisotropy: number,
  showStrataText = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const layers = [
    { start: 0.0, end: 0.08, c1: '#6e4e32', c2: '#573c24', label: 'Lớp đất mặt & cát san lấp' },
    { start: 0.08, end: 0.36, c1: '#d9963f', c2: '#bf7c28', label: 'Tầng cát pha' },
    { start: 0.36, end: 0.72, c1: '#a64321', c2: '#822e13', label: 'Tầng đất sét nén' },
    { start: 0.72, end: 1.0, c1: '#3f4752', c2: '#2a3038', label: 'Tầng đá sỏi nền' },
  ];

  // Draw wavy natural stratum bands
  layers.forEach((layer, idx) => {
    const yTop = layer.start * 512;
    const yBot = layer.end * 512;
    const grad = ctx.createLinearGradient(0, yTop, 0, yBot);
    grad.addColorStop(0, layer.c1);
    grad.addColorStop(1, layer.c2);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, yTop);
    for (let x = 0; x <= 1024; x += 32) {
      const wave = idx === 0 ? 0 : Math.sin(x * 0.014 + idx * 1.9) * 6;
      ctx.lineTo(x, yTop + wave);
    }
    ctx.lineTo(1024, yBot + 8);
    ctx.lineTo(0, yBot + 8);
    ctx.closePath();
    ctx.fill();

    // Distinct dark geological seam between strata
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(26, 16, 10, 0.48)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= 1024; x += 32) {
        const wave = Math.sin(x * 0.014 + idx * 1.9) * 6;
        if (x === 0) ctx.moveTo(x, yTop + wave);
        else ctx.lineTo(x, yTop + wave);
      }
      ctx.stroke();
    }
  });

  // Add rich soil grains, clay striations, and mineral cobbles
  for (let i = 0; i < 4500; i++) {
    const rx = Math.abs((Math.sin(i * 17.13) * 43758.5453) % 1);
    const ry = Math.abs((Math.sin(i * 63.71) * 43758.5453) % 1);
    const x = rx * 1024;
    const y = ry * 512;

    if (ry < 0.36) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 234, 190, 0.36)' : 'rgba(116, 68, 22, 0.34)';
      ctx.fillRect(x, y, 2.5, 2.5);
    } else if (ry < 0.72) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(64, 22, 10, 0.28)' : 'rgba(218, 124, 72, 0.26)';
      ctx.fillRect(x, y, 12 + (i % 14), 2.5);
    } else {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.36)' : 'rgba(18, 22, 28, 0.45)';
      ctx.beginPath();
      ctx.ellipse(x, y, 4.5 + (i % 5), 2.8 + (i % 3), (i % 6) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (showStrataText) {
    ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 4;
    ctx.textAlign = 'right';
    ctx.fillText('Tầng cát pha', 990, 118);
    ctx.fillText('Tầng đất sét nén', 990, 285);
    ctx.fillText('Tầng đá sỏi nền', 990, 445);
    ctx.shadowBlur = 0;
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Precast concrete pile texture with formwork finish and 50cm calibration bands.
 */
export function createConcretePileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d3d7dc';
  ctx.fillRect(0, 0, 256, 1024);

  // Subtle concrete mottling
  for (let i = 0; i < 1600; i++) {
    const rx = Math.abs((Math.sin(i * 11.7) * 43758.5453) % 1);
    const ry = Math.abs((Math.sin(i * 41.3) * 43758.5453) % 1);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(145, 152, 160, 0.22)' : 'rgba(245, 247, 250, 0.24)';
    ctx.fillRect(rx * 256, ry * 1024, 3 + (i % 5), 3 + (i % 4));
  }

  // Horizontal 50cm meter-marker rings along the 5.0m pile (10 segments)
  for (let seg = 1; seg < 10; seg++) {
    const y = (seg / 10) * 1024;
    ctx.fillStyle = seg % 2 === 0 ? 'rgba(51, 65, 85, 0.55)' : 'rgba(100, 116, 139, 0.3)';
    ctx.fillRect(0, y - 2, 256, seg % 2 === 0 ? 5 : 3);
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Dark forged steel / brushed cast-iron texture for the hammer ram.
 */
export function createHammerSteelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d333b';
  ctx.fillRect(0, 0, 512, 512);

  // Vertical machined / forged metal grain
  for (let i = 0; i < 650; i++) {
    const rx = Math.abs((Math.sin(i * 23.1) * 43758.5453) % 1);
    const ry = Math.abs((Math.sin(i * 89.7) * 43758.5453) % 1);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(rx * 512, ry * 512, 2, 28 + (i % 40));
  }

  // Subtle industrial caution stripe near bottom anvil edge
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 444, 512, 26);
  ctx.fillStyle = '#1e242b';
  for (let x = -60; x < 580; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 444);
    ctx.lineTo(x + 24, 444);
    ctx.lineTo(x + 6, 470);
    ctx.lineTo(x - 18, 470);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Classic yellow/black hazard chevron stripe texture for construction rig base.
 */
export function createHazardStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#18181b';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x - 10, 64);
    ctx.lineTo(x - 34, 64);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeColorTexture(canvas, maxAnisotropy, 3, 1);
}

/**
 * Vertical height measurement ruler (0 m at bottom to 10 m at top).
 * Spans 10.6 m visually (padding 0.3m at top and bottom so 0m and 10m labels never clip).
 */
export function createHeightRulerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;

  // White anodized survey rod background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 2048);

  // Yellow side border strip
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(232, 0, 24, 2048);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 8, 2048);

  // Map 0m..10m cleanly within [bottomPad, topPad] matching 10.6m mesh height
  const totalMeters = 10.6;
  const padMeters = 0.3;
  const yForMeter = (m: number) => {
    const fracFromBottom = (m + padMeters) / totalMeters;
    return 2048 * (1 - fracFromBottom);
  };

  ctx.textBaseline = 'middle';

  // Fine ticks every 0.2m
  for (let step = 0; step <= 50; step++) {
    const m = step * 0.2;
    const y = yForMeter(m);
    const isMajor = step % 5 === 0;
    const isHalf = step % 5 !== 0 && step % 5 === 2.5; // handled below

    if (isMajor) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(8, y - 4, 84, 8);

      ctx.font = '700 46px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      ctx.fillText(`${Math.round(m)}m`, 104, y + 2);
    } else if (Math.abs((m * 2) % 1) < 0.01) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(8, y - 3, 56, 6);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(8, y - 1.5, 34, 3);
    }
    void isHalf;
  }

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Underground depth measurement ruler (0 cm at top to 260 cm at bottom).
 * Spans 2.8m visually (0.1m top and bottom padding so 0 and 260 labels sit cleanly).
 */
export function createDepthRulerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fefce8';
  ctx.fillRect(0, 0, 256, 1024);

  // Left accent border
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 16, 1024);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(246, 0, 10, 1024);

  const totalCm = 280; // -10 cm to +270 cm
  const padTopCm = 10;
  const yForCm = (cm: number) => ((cm + padTopCm) / totalCm) * 1024;

  ctx.textBaseline = 'middle';
  for (let cm = 0; cm <= 260; cm += 10) {
    const y = yForCm(cm);
    const isMajor = cm % 50 === 0;
    const isMid = cm % 20 === 0;

    if (isMajor) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(166, y - 3.5, 80, 7);
      ctx.font = '700 34px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = cm === 0 ? '#dc2626' : '#0f172a';
      ctx.fillText(`${cm}`, 152, y + 1);
    } else if (isMid) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(194, y - 2, 52, 4);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(212, y - 1.5, 34, 3);
    }
  }

  // Unit badge at top-left
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#dc2626';
  ctx.textAlign = 'left';
  ctx.fillText('cm', 24, 30);

  return finalizeColorTexture(canvas, maxAnisotropy);
}

/**
 * Soft radial puff texture for ground impact dust clouds.
 */
export function createDustTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(214, 190, 156, 0.88)');
  grad.addColorStop(0.45, 'rgba(196, 170, 134, 0.55)');
  grad.addColorStop(1.0, 'rgba(196, 170, 134, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
