import * as THREE from 'three';

/**
 * Generates a dark architectural laboratory workbench surface texture
 * with crisp precision grid markings.
 */
export function createLabBenchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep obsidian slate lab mat base
  ctx.fillStyle = '#121826';
  ctx.fillRect(0, 0, size, size);

  // Subtle surface grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 22 + Math.floor(Math.random() * 14);
    ctx.fillStyle = `rgba(${v},${v + 6},${v + 18},0.28)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Minor grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let p = 0; p <= size; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major grid every 256px
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.5;
  for (let p = 0; p <= size; p += 256) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Soft radial contact shadow decal to ground assemblies cleanly on the dark workbench.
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
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.78)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.36)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * High-DPI dark-instrument analog pressure gauge dial texture (0 to 5 atm)
 * with semantic safe, optimal, and overpressure arcs.
 */
export function createPressureDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.46;

  // Dark instrument dial background
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Inner subtle ring
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 8, 0, Math.PI * 2);
  ctx.stroke();

  // Angle mapping: 0 atm at 135 deg (3*PI/4), 5 atm at 405 deg (9*PI/4) -> 270 deg sweep
  const startAngle = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const atmToAngle = (atm: number) => startAngle + (atm / 5) * sweep;

  // Colored zone arcs
  const drawArc = (fromAtm: number, toAtm: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 28, atmToAngle(fromAtm), atmToAngle(toAtm));
    ctx.stroke();
  };

  drawArc(0, 3.2, '#10b981'); // Normal green
  drawArc(3.2, 4.0, '#f59e0b'); // High / optimal amber
  drawArc(4.0, 5.0, '#ef4444'); // Overpressure red

  // Tick marks
  for (let i = 0; i <= 50; i++) {
    const atm = i * 0.1;
    const angle = atmToAngle(atm);
    const isMajor = i % 10 === 0;
    const isMid = i % 5 === 0;
    const inner = r - (isMajor ? 56 : isMid ? 48 : 42);
    const outer = r - 20;

    ctx.strokeStyle = atm >= 4.0 ? '#f87171' : '#e2e8f0';
    ctx.lineWidth = isMajor ? 4 : isMid ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.stroke();

    if (isMajor) {
      const labelR = r - 82;
      ctx.fillStyle = atm >= 4.0 ? '#fca5a5' : '#f8fafc';
      ctx.font = '700 32px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        String(Math.round(atm)),
        cx + Math.cos(angle) * labelR,
        cy + Math.sin(angle) * labelR
      );
    }
  }

  // Labels
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ÁP KẾ LỐP', cx, cy - 42);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText('atm', cx, cy + 72);

  ctx.fillStyle = '#f87171';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('MAX 4.0', cx, cy + 104);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * High-contrast graduated volume ruler etched inside the back wall of the pump cylinder.
 */
export function createCylinderScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 256;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(42, 40);
  ctx.lineTo(42, height - 40);
  ctx.stroke();

  const topY = 48;
  const botY = height - 48;
  const span = botY - topY;

  for (let i = 0; i <= 20; i++) {
    const frac = i / 20;
    const y = botY - frac * span;
    const isMajor = i % 4 === 0;
    const tickLen = isMajor ? 46 : 22;

    ctx.strokeStyle = isMajor
      ? 'rgba(248, 250, 252, 0.92)'
      : 'rgba(203, 213, 225, 0.55)';
    ctx.lineWidth = isMajor ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(42, y);
    ctx.lineTo(42 + tickLen, y);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${frac.toFixed(1)} V₀`, 98, y);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Procedural subtle brushed metal roughness map (linear color space).
 */
export function createBrushedMetalRoughnessMap(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = 65 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 4);
  return texture;
}
