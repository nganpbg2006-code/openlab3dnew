import * as THREE from 'three';

/**
 * Generates a bright, clean laboratory tabletop texture (pale laminated grid bench).
 */
export function createLabBenchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark slate laboratory bench base
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, size, size);

  // Subtle surface micro-speckle for tactile realism
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const alpha = Math.random() * 0.04;
    ctx.fillStyle = i % 2 === 0 ? `rgba(148, 163, 184, ${alpha})` : `rgba(15, 23, 42, ${alpha * 1.5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle precision lab bench grid lines
  const step = size / 8;
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
  ctx.lineWidth = 1.5;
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

  // Sub-grid
  const subStep = step / 4;
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.65)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += subStep) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates crisp volume graduation markings (200 mL - 800 mL) for the transparent bottle.
 */
export function createBottleScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  const centerX = width * 0.5;
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.86)';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
  ctx.font = '600 44px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';

  // Vertical spine line
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(centerX - 84, height * 0.12);
  ctx.lineTo(centerX - 84, height * 0.88);
  ctx.stroke();

  const marks = [
    { label: '1000 mL', ratio: 0.96 },
    { label: '800', ratio: 0.79 },
    { label: '600', ratio: 0.62 },
    { label: '400', ratio: 0.45 },
    { label: '200', ratio: 0.28 },
  ];

  for (const m of marks) {
    const y = height * (1 - m.ratio);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(centerX - 84, y);
    ctx.lineTo(centerX - 20, y);
    ctx.stroke();

    ctx.fillText(m.label, centerX - 4, y);
  }

  // Minor ticks
  ctx.lineWidth = 3;
  for (let r = 0.20; r <= 0.95; r += 0.0425) {
    const y = height * (1 - r);
    ctx.beginPath();
    ctx.moveTo(centerX - 84, y);
    ctx.lineTo(centerX - 50, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft radial contact shadow texture for grounding the bottle on the bench.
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
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.32)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
