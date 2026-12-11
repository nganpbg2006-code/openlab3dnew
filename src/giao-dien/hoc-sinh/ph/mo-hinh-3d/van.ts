import * as THREE from 'three';

function finalizeAlbedoTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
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
 * Procedural terracotta clay texture with subtle wheel-thrown grooves & speckles
 */
export function createTerracottaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#c86c48');
  grad.addColorStop(0.45, '#bc5d3b');
  grad.addColorStop(0.85, '#a44d2f');
  grad.addColorStop(1, '#8c3f26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Wheel-thrown subtle horizontal bands
  for (let y = 0; y < 512; y += 3) {
    const alpha = 0.03 + Math.sin(y * 0.25) * 0.025;
    ctx.fillStyle = y % 6 === 0 ? `rgba(255,220,195,${alpha})` : `rgba(60,20,10,${alpha})`;
    ctx.fillRect(0, y, 512, 2);
  }

  // Natural clay mineral grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 0.6 + rand() * 1.8;
    ctx.fillStyle =
      rand() > 0.5
        ? `rgba(245, 200, 175, ${0.06 + rand() * 0.1})`
        : `rgba(72, 28, 16, ${0.08 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeAlbedoTexture(canvas, maxAnisotropy);
}

/**
 * Procedural cross-section soil texture showing rich humus topsoil, clay loam, and gravel drainage bed
 */
export function createSoilCrossSectionTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#3a2518'); // Rich dark organic topsoil
  grad.addColorStop(0.35, '#4c3221');
  grad.addColorStop(0.7, '#5c3f2b'); // Loamy subsoil
  grad.addColorStop(0.84, '#6b5342');
  grad.addColorStop(1.0, '#786c63'); // Gravel drainage base
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Organic soil crumbs and speckles
  for (let i = 0; i < 5500; i++) {
    const x = rand() * 512;
    const y = rand() * 435;
    const r = 0.8 + rand() * 2.6;
    const tone = rand();
    if (tone < 0.4) {
      ctx.fillStyle = `rgba(28, 16, 10, ${0.18 + rand() * 0.28})`;
    } else if (tone < 0.8) {
      ctx.fillStyle = `rgba(110, 78, 52, ${0.16 + rand() * 0.22})`;
    } else {
      // Perlite / mineral specks
      ctx.fillStyle = `rgba(218, 206, 188, ${0.18 + rand() * 0.25})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drainage pebbles at bottom layer
  for (let i = 0; i < 160; i++) {
    const x = rand() * 512;
    const y = 425 + rand() * 82;
    const rx = 5 + rand() * 11;
    const ry = 3.5 + rand() * 6.5;
    const shade = Math.floor(110 + rand() * 75);
    ctx.fillStyle = `rgb(${shade}, ${shade - 5}, ${shade - 10})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(35, 25, 18, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  return finalizeAlbedoTexture(canvas, maxAnisotropy);
}

/**
 * Botanical dark-green hydrangea leaf texture with crisp venation
 */
export function createLeafTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 512);
  grad.addColorStop(0, '#2d6a34');
  grad.addColorStop(0.5, '#1f5327');
  grad.addColorStop(1, '#18421f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Central midrib
  ctx.strokeStyle = 'rgba(134, 197, 114, 0.72)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 12);
  ctx.lineTo(128, 495);
  ctx.stroke();

  // Lateral veins
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(122, 186, 102, 0.45)';
  for (let i = 0; i < 9; i++) {
    const y = 55 + i * 46;
    const spread = 105 - Math.abs(i - 4) * 14;
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(128 - spread * 0.55, y - 10, 128 - spread, y - 34);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(128 + spread * 0.55, y - 10, 128 + spread, y - 34);
    ctx.stroke();
  }

  return finalizeAlbedoTexture(canvas, maxAnisotropy);
}

/**
 * Delicate veined petal texture (near-white so vertex/instance color tints it cleanly)
 */
export function createPetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const rad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  rad.addColorStop(0, '#ffffff');
  rad.addColorStop(0.45, '#f6f8ff');
  rad.addColorStop(1, '#dce3f5');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  for (let a = 0; a < 16; a++) {
    const angle = (a / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(angle) * 120, 128 + Math.sin(angle) * 120);
    ctx.stroke();
  }

  return finalizeAlbedoTexture(canvas, maxAnisotropy);
}

/**
 * Deep purple red-cabbage outer leaf texture with white-lavender branching veins
 */
export function createRedCabbageLeafTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#4c1659');
  grad.addColorStop(0.65, '#5e1c6b');
  grad.addColorStop(1, '#7c2b7e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Pale thick central rib
  ctx.strokeStyle = 'rgba(235, 214, 245, 0.78)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 256);
  ctx.lineTo(128, 28);
  ctx.stroke();

  // Branching veins
  ctx.strokeStyle = 'rgba(225, 198, 242, 0.42)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 8; i++) {
    const y = 230 - i * 26;
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(85, y - 16, 25 + i * 5, y - 42);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(171, y - 16, 231 - i * 5, y - 42);
    ctx.stroke();
  }

  return finalizeAlbedoTexture(canvas, maxAnisotropy);
}

/**
 * Sliced red cabbage cross-section texture (iconic concentric purple & white swirls)
 */
export function createRedCabbageCrossTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#50185f';
  ctx.fillRect(0, 0, 256, 256);

  // Concentric wavy folds
  for (let r = 118; r > 12; r -= 7) {
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2; a += 0.12) {
      const wobble = Math.sin(a * 5 + r * 0.25) * 4.5 + Math.cos(a * 3 - r * 0.1) * 3;
      const x = 128 + Math.cos(a) * (r + wobble);
      const y = 128 + Math.sin(a) * (r + wobble);
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = r % 14 === 0 ? 'rgba(246, 234, 252, 0.88)' : 'rgba(138, 52, 152, 0.82)';
    ctx.lineWidth = r % 14 === 0 ? 3.2 : 4.2;
    ctx.stroke();
  }

  // Pale core stem
  const core = ctx.createRadialGradient(128, 175, 4, 128, 165, 34);
  core.addColorStop(0, '#f8effc');
  core.addColorStop(1, 'rgba(245, 226, 252, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(90, 130, 76, 80);

  return finalizeAlbedoTexture(canvas, maxAnisotropy);
}

/**
 * Subtle warm stone / laboratory bench surface texture
 */
export function createBenchTexture(
  baseHex: string,
  grainHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 3800; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 0.6 + rand() * 2.2;
    ctx.fillStyle = grainHex;
    ctx.globalAlpha = 0.04 + rand() * 0.08;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  return finalizeAlbedoTexture(canvas, maxAnisotropy, 3, 3);
}

/**
 * Soft radial contact shadow decal texture for grounded 3D silhouettes
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.44)');
  grad.addColorStop(0.5, 'rgba(15, 23, 42, 0.2)');
  grad.addColorStop(0.85, 'rgba(15, 23, 42, 0.04)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-resolution procedural laboratory beaker graduation tick marks (transparent background)
 */
export function createBeakerScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 512);

  // Place markings centered around u = 0.5 (front face)
  const cx = 512;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const marks = [
    { y: 410, label: '50' },
    { y: 310, label: '100' },
    { y: 210, label: '150' },
    { y: 110, label: '200 mL' },
  ];

  marks.forEach((m) => {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 52, m.y);
    ctx.lineTo(cx + 22, m.y);
    ctx.stroke();
    ctx.fillText(m.label, cx + 34, m.y);

    // Sub-tick
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 32, m.y + 50);
    ctx.lineTo(cx + 8, m.y + 50);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Wrap-around crisp label for reagent bottles / jars
 */
export function createBottleLabelTexture(
  title: string,
  subtitle: string,
  accentColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#faf8f5';
  ctx.fillRect(0, 0, 1024, 512);

  // Top & bottom color bands
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 1024, 68);
  ctx.fillRect(0, 448, 1024, 64);

  // Subtle frame line
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 96, 952, 324);

  // Vietnamese text centered on front face (u=0.5 -> x=512)
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 76px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 216);

  ctx.fillStyle = accentColor;
  ctx.font = '700 54px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 512, 332);

  return finalizeAlbedoTexture(canvas, maxAnisotropy);
}

/**
 * Dynamic High-DPI Lab Plaque Texture (640x240) for crisp Vietnamese beaker labels
 * that update live before/after Step 1 extraction and Step 2 indicator testing.
 */
export class LabPlaqueCanvas {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 640;
    this.canvas.height = 240;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
  }

  public draw(
    topTag: string,
    title: string,
    resultLine: string,
    accentHex: string,
    highlighted = false
  ): void {
    const ctx = this.ctx;
    ctx.fillStyle = highlighted ? '#0d1526' : '#0b111d';
    ctx.fillRect(0, 0, 640, 240);

    // Top luminous accent bar
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 640, 18);

    // Subtle crisp inner frame
    ctx.strokeStyle = highlighted ? accentHex : 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = highlighted ? 5 : 3;
    ctx.strokeRect(8, 22, 624, 210);

    // Top step / tag line
    ctx.fillStyle = highlighted ? accentHex : '#94a3b8';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(topTag, 320, 64);

    // Main title
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(title, 320, 124);

    // Bottom status / pH result line
    ctx.fillStyle = highlighted ? '#ffffff' : '#cbd5e1';
    ctx.font = highlighted
      ? '700 34px "JetBrains Mono", monospace'
      : '600 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(resultLine, 320, 184);

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}

/**
 * Live Digital Soil pH Meter OLED/LED Screen CanvasTexture
 */
export class DigitalPhScreen {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private lastRenderedPh = -999;

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 160;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
    this.update(5.2);
  }

  public update(ph: number): void {
    const rounded = Math.round(ph * 10) / 10;
    if (Math.abs(rounded - this.lastRenderedPh) < 0.01) return;
    this.lastRenderedPh = rounded;

    const ctx = this.ctx;
    ctx.fillStyle = '#09111a';
    ctx.fillRect(0, 0, 256, 160);

    // Subtle recessed LCD grid border
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 152);

    const isAcid = rounded < 5.7;
    const isNeutral = rounded >= 5.7 && rounded < 6.9;
    const accent = isAcid ? '#38bdf8' : isNeutral ? '#c084fc' : '#f472b6';
    const label = isAcid ? 'ACID' : isNeutral ? 'TRUNG TÍNH' : 'BASE (KIỀM)';

    // Header label
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SOIL pH METER', 16, 14);

    // Status text right-aligned
    ctx.fillStyle = accent;
    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(label, 240, 15);

    // Large glowing LED pH value
    ctx.fillStyle = accent;
    ctx.font = '700 66px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rounded.toFixed(1), 128, 86);

    // Bottom pH scale bar indicator
    const barX = 18;
    const barY = 132;
    const barW = 220;
    const barH = 12;
    const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    barGrad.addColorStop(0, '#2563eb');
    barGrad.addColorStop(0.5, '#9333ea');
    barGrad.addColorStop(1, '#f43f8e');
    ctx.fillStyle = barGrad;
    ctx.fillRect(barX, barY, barW, barH);

    // Marker needle on bar (4.0 .. 8.5)
    const ratio = THREE.MathUtils.clamp((rounded - 4.0) / 4.5, 0, 1);
    const markerX = barX + ratio * barW;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(markerX - 3, barY - 3, 6, barH + 6);

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
