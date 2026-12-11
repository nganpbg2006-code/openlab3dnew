import * as THREE from 'three';

export function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep rich meadow green
  ctx.fillStyle = '#2d6b2f';
  ctx.fillRect(0, 0, size, size);

  // Subtle mowed lane stripes
  ctx.fillStyle = 'rgba(20, 48, 22, 0.14)';
  ctx.fillRect(0, 0, size, size / 2);

  // Organic blade speckling
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = Math.random();
    if (shade > 0.62) {
      ctx.fillStyle = 'rgba(74, 152, 68, 0.34)';
    } else if (shade > 0.3) {
      ctx.fillStyle = 'rgba(24, 62, 24, 0.32)';
    } else {
      ctx.fillStyle = 'rgba(42, 102, 44, 0.28)';
    }
    ctx.fillRect(x, y, 2, 4 + Math.random() * 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTargetFaceTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.48;

  // Deep straw backing rim
  ctx.fillStyle = '#b89252';
  ctx.fillRect(0, 0, size, size);

  // Crisp, high-contrast FITA 10-ring colors from outside (1) to inside (10)
  const rings: Array<{ r: number; fill: string; stroke: string }> = [
    { r: 1.0, fill: '#f8fafc', stroke: '#64748b' }, // 1
    { r: 0.9, fill: '#f1f5f9', stroke: '#475569' }, // 2
    { r: 0.8, fill: '#09090b', stroke: '#27272a' }, // 3
    { r: 0.7, fill: '#09090b', stroke: '#3f3f46' }, // 4
    { r: 0.6, fill: '#0369a1', stroke: '#075985' }, // 5
    { r: 0.5, fill: '#0284c7', stroke: '#0369a1' }, // 6
    { r: 0.4, fill: '#b91c1c', stroke: '#7f1d1d' }, // 7
    { r: 0.3, fill: '#dc2626', stroke: '#991b1b' }, // 8
    { r: 0.2, fill: '#eab308', stroke: '#a16207' }, // 9
    { r: 0.1, fill: '#facc15', stroke: '#854d0e' }, // 10
  ];

  rings.forEach((ring) => {
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ring.stroke;
    ctx.stroke();
  });

  // Inner X crosshair
  ctx.strokeStyle = '#713f12';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy);
  ctx.lineTo(cx + 14, cy);
  ctx.moveTo(cx, cy - 14);
  ctx.lineTo(cx, cy + 14);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDistancePlaqueTexture(
  meters: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = meters === 18 ? '#7f1d1d' : '#0f172a';
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 112, 16);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = meters === 18 ? '#f87171' : '#38bdf8';
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 56px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${meters} m`, 128, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRulerScaleTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const width = 1024;
  const height = 192;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Dark anodized aluminum measurement bar for crisp readability
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  // 0 cm is on the RIGHT (brace position), 60 cm is on the LEFT (pulled back)
  const padX = 48;
  const usableW = width - padX * 2;
  for (let cm = 0; cm <= 60; cm += 2) {
    const t = cm / 60;
    const px = width - padX - t * usableW;
    const isMajor = cm % 10 === 0;
    const isMid = cm % 5 === 0;
    const tickH = isMajor ? 58 : isMid ? 38 : 22;

    ctx.strokeStyle = isMajor ? '#f8fafc' : '#94a3b8';
    ctx.lineWidth = isMajor ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(px, 6);
    ctx.lineTo(px, 6 + tickH);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 32px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${cm}`, px, 108);
    }
  }

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 26px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Độ kéo căng x (cm)', width / 2, 160);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWoodGrainTexture(
  maxAnisotropy: number,
  baseHex = '#7c4a2d'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const alpha = 0.05 + Math.random() * 0.08;
    ctx.fillStyle = y % 6 === 0 ? `rgba(30, 14, 5, ${alpha})` : `rgba(210, 155, 105, ${alpha * 0.7})`;
    ctx.fillRect(0, y, size, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    8,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.18)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
