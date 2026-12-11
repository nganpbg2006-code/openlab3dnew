import * as THREE from 'three';

/**
 * Generates a fine circumferential brushed-metal bump/roughness map for the anodized blue lamp barrel.
 */
export function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, width, height);

  for (let y = 0; y < height; y++) {
    const shade = 112 + Math.floor((Math.sin(y * 0.7) * 0.5 + Math.random()) * 28);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, width, 1);
  }
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const len = 30 + Math.random() * 140;
    const alpha = 0.04 + Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(x, y, len, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 3);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a crisp straight-rib knurling bump texture for the red thumb knob and black stand locking collar.
 */
export function createKnurlingTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 512;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const ridges = 64;
  const ridgeWidth = width / ridges;
  for (let i = 0; i < ridges; i++) {
    const x = i * ridgeWidth;
    const grad = ctx.createLinearGradient(x, 0, x + ridgeWidth, 0);
    grad.addColorStop(0.0, '#1e1e1e');
    grad.addColorStop(0.35, '#e8e8e8');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.65, '#e8e8e8');
    grad.addColorStop(1.0, '#1e1e1e');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ridgeWidth + 0.5, height);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates vernier angular graduation markings for the anodized black lab stand collar.
 */
export function createStandVernierTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const band = ctx.createLinearGradient(0, 0, 0, height);
  band.addColorStop(0, '#222730');
  band.addColorStop(0.5, '#171b21');
  band.addColorStop(1, '#101318');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
  const totalTicks = 72;
  for (let i = 0; i < totalTicks; i++) {
    const x = (i / totalTicks) * width;
    const isMajor = i % 6 === 0;
    const tickH = isMajor ? 56 : 32;
    ctx.lineWidth = isMajor ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 38);
    ctx.lineTo(x, 38 + tickH);
    ctx.stroke();

    if (i % 18 === 0) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String((i * 5) % 360), x, 130);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates the high-DPI dark optical bench top texture with exact 1 cm / 5 cm measurement grid.
 * Local mapping: X in [-24, +32] (56 cm wide), Z in [-13, +13] (26 cm deep).
 */
export function createOpticalBenchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const xMin = -24;
  const xMax = 32;
  const xSpan = xMax - xMin;
  const zMin = -13;
  const zMax = 13;
  const zSpan = zMax - zMin;

  const toPxX = (cmX: number) => ((cmX - xMin) / xSpan) * width;
  const toPxY = (cmZ: number) => ((cmZ - zMin) / zSpan) * height;

  const bg = ctx.createRadialGradient(
    toPxX(6),
    toPxY(0),
    80,
    toPxX(4),
    toPxY(0),
    width * 0.65,
  );
  bg.addColorStop(0, '#18202c');
  bg.addColorStop(0.6, '#121822');
  bg.addColorStop(1, '#0d121a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 4500; i++) {
    const gx = Math.random() * width;
    const gy = Math.random() * height;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  // 1 cm minor grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.085)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let cmX = Math.ceil(xMin); cmX <= Math.floor(xMax); cmX += 1) {
    if (cmX % 5 === 0) continue;
    const px = toPxX(cmX);
    ctx.moveTo(px, 24);
    ctx.lineTo(px, height - 24);
  }
  for (let cmZ = Math.ceil(zMin); cmZ <= Math.floor(zMax); cmZ += 1) {
    if (cmZ % 5 === 0) continue;
    const py = toPxY(cmZ);
    ctx.moveTo(24, py);
    ctx.lineTo(width - 24, py);
  }
  ctx.stroke();

  // 5 cm major grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let cmX = -20; cmX <= 30; cmX += 5) {
    const px = toPxX(cmX);
    ctx.moveTo(px, 24);
    ctx.lineTo(px, height - 24);
  }
  for (let cmZ = -10; cmZ <= 10; cmZ += 5) {
    const py = toPxY(cmZ);
    ctx.moveTo(24, py);
    ctx.lineTo(width - 24, py);
  }
  ctx.stroke();

  // Outer perimeter hairline border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Optical axis centerline (Z = 0)
  const axisY = toPxY(0);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(toPxX(-16), axisY);
  ctx.lineTo(toPxX(30), axisY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Lens plane reference line (X = 0)
  const lensX = toPxX(0);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(lensX, toPxY(-11.5));
  ctx.lineTo(lensX, toPxY(11.5));
  ctx.stroke();

  // Focal point reference ticks at X = -4 cm (F) and X = +4 cm (F')
  const drawFocalMark = (cmX: number, label: string) => {
    const px = toPxX(cmX);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, axisY - 22);
    ctx.lineTo(px, axisY + 22);
    ctx.stroke();

    ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, px, axisY - 32);
  };
  drawFocalMark(-4, 'F');
  drawFocalMark(4, "F'");

  // Ruler scale along front margin
  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (let cmX = 0; cmX <= 30; cmX += 5) {
    const px = toPxX(cmX);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, toPxY(8.2));
    ctx.lineTo(px, toPxY(9.0));
    ctx.stroke();

    const label = cmX === 0 ? '0 cm' : `${cmX}`;
    ctx.fillStyle = cmX === 0 ? 'rgba(125, 211, 252, 0.92)' : 'rgba(203, 213, 225, 0.72)';
    ctx.fillText(label, px, toPxY(10.0));
  }

  ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Lưới đo quang học · 1 ô = 1 cm', toPxX(30.8), toPxY(11.6));

  ctx.fillStyle = 'rgba(125, 211, 252, 0.78)';
  ctx.textAlign = 'center';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Thấu kính (f = 4 cm)', lensX, toPxY(11.6));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates the top barrel engraved scale strip alongside the slider slot (Hội tụ | F | Phân kì).
 */
export function createSlotScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  const toU = (xCm: number) => ((xCm - -8.0) / 6.4) * width;

  for (let d = 2.0; d <= 7.5; d += 0.5) {
    const xCm = -d;
    const px = toU(xCm);
    const isF = Math.abs(d - 4.0) < 0.01;
    const isMajor = Math.abs(d - Math.round(d)) < 0.01;

    ctx.strokeStyle = isF ? '#fbbf24' : 'rgba(241, 245, 249, 0.72)';
    ctx.lineWidth = isF ? 6 : isMajor ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(px, 24);
    ctx.lineTo(px, isF ? 102 : isMajor ? 74 : 52);
    ctx.stroke();
  }

  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('F', toU(-4.0), 165);

  ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.fillText('Hội tụ', toU(-6.3), 162);
  ctx.fillText('Phân kì', toU(-2.55), 162);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates the laboratory 6V/12V power supply front faceplate texture in crisp Vietnamese.
 */
export function createPowerSupplyFaceplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#273140');
  grad.addColorStop(1, '#1a222d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.fillStyle = '#131922';
  ctx.fillRect(28, 28, width - 56, 108);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NGUỒN THÍ NGHIỆM', 58, 96);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('6V / 12V DC', width - 58, 96);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CÔNG TẮC NGUỒN', 250, 210);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText('BẬT (I)', 250, 260);
  ctx.fillText('TẮT (O)', 250, 495);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NGÕ RA AN TOÀN 12V', 710, 210);

  ctx.fillStyle = '#f87171';
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.fillText('+', 605, 498);
  ctx.fillStyle = '#4ade80';
  ctx.fillText('−', 815, 498);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VÀO: 220V AC ~ 50Hz   ·   RA: 12V DC (2A)', width / 2, 582);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a smooth radial glow sprite texture for the LED filament and focal convergence hotspot.
 */
export function createRadialGlowTexture(
  innerHex: string,
  midHex: string,
  outerHex: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, innerHex);
  grad.addColorStop(0.22, midHex);
  grad.addColorStop(0.55, outerHex);
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft dark elliptical contact shadow texture for grounding lab equipment on the optical bench.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, size * 0.08, c, c, c);
  grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a crisp floating 3D sprite label (e.g., "Tiêu điểm F (f = 4 cm)" or "Điểm hội tụ").
 */
export function createLabelSpriteTexture(
  text: string,
  accentColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const padX = 28;
  const padY = 24;
  const w = canvas.width - padX * 2;
  const h = canvas.height - padY * 2;
  const r = 18;

  ctx.beginPath();
  ctx.moveTo(padX + r, padY);
  ctx.lineTo(padX + w - r, padY);
  ctx.quadraticCurveTo(padX + w, padY, padX + w, padY + r);
  ctx.lineTo(padX + w, padY + h - r);
  ctx.quadraticCurveTo(padX + w, padY + h, padX + w - r, padY + h);
  ctx.lineTo(padX + r, padY + h);
  ctx.quadraticCurveTo(padX, padY + h, padX, padY + h - r);
  ctx.lineTo(padX, padY + r);
  ctx.quadraticCurveTo(padX, padY, padX + r, padY);
  ctx.closePath();

  ctx.fillStyle = 'rgba(11, 17, 27, 0.88)';
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
