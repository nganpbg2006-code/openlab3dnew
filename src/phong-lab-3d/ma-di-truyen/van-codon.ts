import * as THREE from 'three';
import {
  CODON_KEY_COLORS,
  CodonEntry,
  Nucleotide,
  NUCLEOTIDE_COLORS,
} from './du-lieu-codon';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function createKeycapFaceTexture(
  entry: CodonEntry,
  worldW: number,
  worldH: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 1024;
  const height = Math.max(96, Math.round(width * (worldH / worldW)));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = entry.keyColor;
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(0.16, 'rgba(255, 255, 255, 0.02)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.06)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, 11, 11, width - 22, height - 22, 26);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(42, 15);
  ctx.lineTo(width - 42, 15);
  ctx.stroke();

  if (entry.role === 'start') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(44, height / 2 - 28);
    ctx.lineTo(44, height / 2 + 28);
    ctx.lineTo(88, height / 2);
    ctx.closePath();
    ctx.fill();
  } else if (entry.role === 'stop') {
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 42, height / 2 - 24, 44, 44, 7);
    ctx.fill();
  }

  const dividerX = entry.role === 'coding' ? 560 : 588;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(dividerX, 36);
  ctx.lineTo(dividerX, height - 36);
  ctx.stroke();

  ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `700 ${Math.round(height * 0.64)}px "JetBrains Mono", monospace`;
  const tripletX = entry.role === 'coding' ? 74 : 118;
  ctx.fillText(entry.codon, tripletX, height / 2 + 4);

  ctx.textAlign = 'center';
  const aaCenterX = dividerX + (width - 22 - dividerX) / 2;
  if (entry.role === 'stop') {
    ctx.font = `700 ${Math.round(height * 0.52)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Stop', aaCenterX, height / 2 + 3);
  } else if (entry.role === 'start') {
    ctx.font = `700 ${Math.round(height * 0.46)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Met', aaCenterX, height / 2 - 20);
    ctx.font = `700 ${Math.round(height * 0.22)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#F3E8FF';
    ctx.fillText('START', aaCenterX, height / 2 + 44);
  } else {
    ctx.font = `700 ${Math.round(height * 0.54)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(entry.aminoAcidCode3, aaCenterX, height / 2 + 3);
  }

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createNucleotideBlockTexture(
  base: Nucleotide,
  variant: 'large' | 'compact',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = variant === 'large' ? 512 : 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const palette = NUCLEOTIDE_COLORS[base];

  ctx.fillStyle = palette.hex;
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = variant === 'large' ? 10 : 8;
  drawRoundedRect(ctx, 18, 18, size - 36, size - 36, 36);
  ctx.stroke();

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 5;

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font =
    variant === 'large'
      ? '800 300px "JetBrains Mono", monospace'
      : '800 236px "JetBrains Mono", monospace';
  ctx.fillText(base, size / 2, size / 2 + 10);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createHeaderPlaqueTexture(
  worldW: number,
  worldH: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 2048;
  const height = Math.max(96, Math.round(width * (worldH / worldW)));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0B1220');
  bg.addColorStop(0.5, '#131D2E');
  bg.addColorStop(1, '#0A101B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(226, 232, 240, 0.34)';
  ctx.fillRect(40, 10, width - 80, 3);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.2)';
  ctx.fillRect(40, height - 13, width - 80, 3);

  ctx.fillStyle = '#0D9488';
  ctx.fillRect(40, height / 2 - 22, 10, 44);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(width - 50, height / 2 - 22, 10, 44);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(height * 0.56)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText('BẢNG MÃ DI TRUYỀN (64 CODON mARN)', width / 2, height / 2 + 3);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createFooterLegendTexture(
  worldW: number,
  worldH: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 2048;
  const height = Math.max(80, Math.round(width * (worldH / worldW)));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, width, 0);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(0.5, '#172236');
  bg.addColorStop(1, '#0F172A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.2)';
  ctx.fillRect(40, 8, width - 80, 2);

  const fontSize = Math.round(height * 0.46);
  const swatchSize = Math.round(height * 0.46);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;

  const text1 = 'Mở đầu (Initiation) — AUG';
  const sep = '   •   ';
  const text2 = 'Kết thúc (Termination) — UAA, UAG, UGA';

  const w1 = swatchSize + 18 + ctx.measureText(text1).width;
  const wSep = ctx.measureText(sep).width;
  const w2 = swatchSize + 18 + ctx.measureText(text2).width;
  const totalW = w1 + wSep + w2;
  const startX = (width - totalW) / 2;
  const centerY = height / 2 + 2;

  ctx.fillStyle = CODON_KEY_COLORS.start;
  drawRoundedRect(ctx, startX, centerY - swatchSize / 2, swatchSize, swatchSize, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text1, startX + swatchSize + 18, centerY);

  ctx.fillStyle = '#94A3B8';
  ctx.fillText(sep, startX + w1, centerY);

  const x2 = startX + w1 + wSep;
  ctx.fillStyle = CODON_KEY_COLORS.stop;
  drawRoundedRect(ctx, x2, centerY - swatchSize / 2, swatchSize, swatchSize, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text2, x2 + swatchSize + 18, centerY);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createAxisLabelTexture(
  label: string,
  orientation: 'horizontal' | 'vertical-left' | 'vertical-right',
  worldW: number,
  worldH: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const pxPerUnit = 200;
  const width = Math.min(2048, Math.max(128, Math.round(worldW * pxPerUnit)));
  const height = Math.min(2048, Math.max(128, Math.round(worldH * pxPerUnit)));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, 6, 6, width - 12, height - 12, 16);
  ctx.stroke();

  ctx.save();
  ctx.translate(width / 2, height / 2);
  if (orientation === 'vertical-left') {
    ctx.rotate(-Math.PI / 2);
  } else if (orientation === 'vertical-right') {
    ctx.rotate(Math.PI / 2);
  }

  const thickness = orientation === 'horizontal' ? height : width;
  const fontSize = Math.round(thickness * 0.6);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(label, 0, 2);
  ctx.restore();

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createBrushedMetalTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141B26';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const alpha = 0.025 + ((y * 73) % 17) * 0.004;
    ctx.fillStyle = y % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = configureColorTexture(canvas, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

export function createWallDropShadowTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  const layers = [
    { blur: 48, offsetY: 18, padX: 46, padY: 44, alpha: 0.24 },
    { blur: 24, offsetY: 11, padX: 54, padY: 50, alpha: 0.26 },
    { blur: 10, offsetY: 5, padX: 60, padY: 56, alpha: 0.28 },
  ];

  for (const layer of layers) {
    ctx.save();
    ctx.filter = `blur(${layer.blur}px)`;
    ctx.fillStyle = `rgba(15, 23, 42, ${layer.alpha})`;
    drawRoundedRect(
      ctx,
      layer.padX,
      layer.padY + layer.offsetY,
      width - layer.padX * 2,
      height - layer.padY * 2,
      26,
    );
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
