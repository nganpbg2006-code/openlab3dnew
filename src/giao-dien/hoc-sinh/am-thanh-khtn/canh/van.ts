import * as THREE from 'three';

/**
 * High-resolution procedural canvas textures for all lab instruments & surfaces.
 * Zero external image/404 dependencies; all albedo textures set SRGBColorSpace + max anisotropy.
 */

export function createClockDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Warm ivory enamel dial background with subtle radial vignette
  const bg = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.5);
  bg.addColorStop(0, '#FCFBF7');
  bg.addColorStop(0.78, '#F4EFE4');
  bg.addColorStop(1, '#E2DAC9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Outer brass chapter ring line
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.455, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.435, 0, Math.PI * 2);
  ctx.stroke();

  // 60 minute ticks
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const rOuter = size * 0.435;
    const rInner = isHour ? size * 0.388 : size * 0.412;

    ctx.strokeStyle = isHour ? '#0F172A' : '#475569';
    ctx.lineWidth = isHour ? 8 : 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * rInner, cy + Math.sin(angle) * rInner);
    ctx.lineTo(cx + Math.cos(angle) * rOuter, cy + Math.sin(angle) * rOuter);
    ctx.stroke();
  }

  // Bold classic clock numerals 1..12
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 84px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) {
    const angle = (h / 12) * Math.PI * 2 - Math.PI / 2;
    const r = size * 0.315;
    ctx.fillText(String(h), cx + Math.cos(angle) * r, cy + Math.sin(angle) * r + 3);
  }

  // Upper dial typography
  ctx.fillStyle = '#334155';
  ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('VẬT LÍ THCS', cx, cy - size * 0.145);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText('CHRONO-LAB 12.8', cx, cy - size * 0.102);

  // Subtle alarm sub-dial at bottom
  const subY = cy + size * 0.155;
  const subR = size * 0.088;
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, subY, subR, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (subR - 10), subY + Math.sin(a) * (subR - 10));
    ctx.lineTo(cx + Math.cos(a) * subR, subY + Math.sin(a) * subR);
    ctx.stroke();
  }

  ctx.fillStyle = '#B91C1C';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('BÁO THỨC', cx, subY + subR + 28);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Calibrated Bourdon vacuum gauge dial (0 to 110 kPa).
 * Needle angle mapping:
 * 0 kPa   -> startAngle = 135 deg (bottom-left)
 * 110 kPa -> endAngle   = 405 deg (bottom-right, sweep = 270 deg clockwise)
 */
export function createPressureGaugeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // High-contrast crisp bright enamel dial background
  const bg = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.5);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.86, '#F8FAFC');
  bg.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const startDeg = 135;
  const sweepDeg = 270;
  const maxKpa = 110;
  const degToRad = (d: number) => (d * Math.PI) / 180;
  const kpaToRad = (kpa: number) => degToRad(startDeg + (kpa / maxKpa) * sweepDeg);

  // Clean outer colored zone bands (pushed near outer rim so numerals have pure white backing)
  ctx.lineWidth = 42;
  // Vacuum zone: 0 - 15 kPa
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.28)';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.422, kpaToRad(0), kpaToRad(15));
  ctx.stroke();

  // Reduced air pressure zone: 15 - 75 kPa
  ctx.strokeStyle = 'rgba(2, 132, 199, 0.16)';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.422, kpaToRad(15), kpaToRad(75));
  ctx.stroke();

  // Atmospheric zone: 75 - 110 kPa
  ctx.strokeStyle = 'rgba(5, 150, 105, 0.24)';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.422, kpaToRad(75), kpaToRad(110));
  ctx.stroke();

  // Crisp outer scale arc rail
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.445, kpaToRad(0), kpaToRad(110));
  ctx.stroke();

  // High-contrast tick marks every 2 kPa (bold major every 10 kPa, medium every 5 kPa)
  for (let kpa = 0; kpa <= maxKpa; kpa += 2) {
    const a = kpaToRad(kpa);
    const isMajor = kpa % 10 === 0;
    const isMid = kpa % 5 === 0 && !isMajor;
    const rOuter = size * 0.445;
    const rInner = isMajor ? size * 0.372 : isMid ? size * 0.398 : size * 0.418;

    ctx.strokeStyle = kpa <= 10 ? '#B91C1C' : '#020617';
    ctx.lineWidth = isMajor ? 16 : isMid ? 9 : 5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
    ctx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
    ctx.stroke();

    if (isMajor) {
      const rLabel = size * 0.288;
      ctx.fillStyle = kpa === 0 ? '#B91C1C' : '#020617';
      ctx.font = '800 104px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        String(kpa),
        cx + Math.cos(a) * rLabel,
        cy + Math.sin(a) * rLabel + 4,
      );
    }
  }

  // Highlight standard atmospheric mark (101.3 kPa)
  const atmAngle = kpaToRad(101.3);
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(atmAngle) * size * 0.362, cy + Math.sin(atmAngle) * size * 0.362);
  ctx.lineTo(cx + Math.cos(atmAngle) * size * 0.462, cy + Math.sin(atmAngle) * size * 0.462);
  ctx.stroke();

  // Large, crisp center unit & instrument labels
  ctx.fillStyle = '#020617';
  ctx.font = '800 132px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('kPa', cx, cy - size * 0.095);

  ctx.fillStyle = '#334155';
  ctx.font = '800 58px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('ÁP SUẤT', cx, cy + size * 0.21);

  ctx.fillStyle = '#B91C1C';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('CHÂN KHÔNG', cx, cy + size * 0.315);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createLabBenchTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Sleek dark epoxy-phenolic laboratory bench surface
  ctx.fillStyle = '#181C24';
  ctx.fillRect(0, 0, size, size);

  // Subtle mineral speckles
  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.6 + Math.random() * 1.3;
    const shade =
      Math.random() > 0.5
        ? 'rgba(255,255,255,0.045)'
        : 'rgba(0,0,0,0.22)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, r, r);
  }

  // Subtle calibration grid etched into dark workbench
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let x = 0; x <= size; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let y = 0; y <= size; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 2.5);
  map.anisotropy = maxAnisotropy;

  // Subtle roughness map (linear space)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#B8B8B8';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const v = 160 + Math.floor(Math.random() * 45);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 2.5);

  return { map, roughnessMap };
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
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function createPumpNameplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MÁY HÚT CHÂN KHÔNG', 34, 68);

  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('VP-250 LAB SERIES', 34, 114);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillText('220V ~ 50Hz   |   P_min: 0.0 kPa', 34, 166);
  ctx.fillText('LƯU LƯỢNG: 60 L/PHÚT', 34, 206);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
