import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich, natural bookmatched Sitka spruce acoustic soundboard wood grain.
 * Deep vintage honey-gold tone with crisp straight grain lines, subtle left/right bookmatch tint,
 * and fine cross-grain silking—no blown-out glare.
 */
export function createSpruceTopTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 1024;
  const [canvas, ctx] = createCanvas(w, h);
  const [bumpCanvas, bCtx] = createCanvas(w, h);

  // Richer, deeper honey-spruce base with slight natural bookmatch asymmetry
  const leftGrad = ctx.createLinearGradient(0, 0, w / 2, h);
  leftGrad.addColorStop(0, '#cfa870');
  leftGrad.addColorStop(0.55, '#c4985e');
  leftGrad.addColorStop(1, '#b6864b');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, w / 2, h);

  const rightGrad = ctx.createLinearGradient(w / 2, 0, w, h);
  rightGrad.addColorStop(0, '#d5af78');
  rightGrad.addColorStop(0.55, '#caa066');
  rightGrad.addColorStop(1, '#bc8d52');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(w / 2, 0, w / 2, h);

  // Soft warm edge vignette (deepens contour toward the black binding)
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.22, w * 0.5, h * 0.5, w * 0.65);
  vignette.addColorStop(0, 'rgba(255, 240, 210, 0.04)');
  vignette.addColorStop(0.75, 'rgba(90, 52, 20, 0.06)');
  vignette.addColorStop(1, 'rgba(72, 38, 12, 0.16)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Crisp straight vertical Sitka spruce grain lines (tight near center, slightly wider outward)
  for (let x = 0; x < w; x += 2) {
    const mirrorX = Math.abs(x - w / 2);
    const fine = Math.sin(mirrorX * 0.42) * 0.55 + Math.sin(mirrorX * 0.17) * 0.45;
    const band = Math.sin(mirrorX * 0.055 + 0.6);

    if (fine > 0.12) {
      const alpha = 0.08 + fine * 0.12 + Math.max(0, band) * 0.05;
      ctx.fillStyle = `rgba(98, 56, 20, ${alpha.toFixed(3)})`;
      ctx.fillRect(x, 0, 1.35, h);
    } else if (fine < -0.35) {
      ctx.fillStyle = `rgba(246, 224, 184, ${((-fine - 0.35) * 0.12).toFixed(3)})`;
      ctx.fillRect(x, 0, 1.1, h);
    }

    const bVal = Math.round(128 + fine * 34);
    bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
    bCtx.fillRect(x, 0, 2, h);
  }

  // Subtle cross-grain medullary silking
  for (let y = 0; y < h; y += 5) {
    const silk = Math.sin(y * 0.19) * Math.cos(y * 0.07);
    if (silk > 0.25) {
      ctx.fillStyle = `rgba(255, 244, 218, ${((silk - 0.25) * 0.075).toFixed(3)})`;
      ctx.fillRect(0, y, w, 1.6);
    }
  }

  // Crisp subtle bookmatched center seam
  ctx.fillStyle = 'rgba(84, 48, 18, 0.28)';
  ctx.fillRect(w / 2 - 0.75, 0, 1.5, h);

  return {
    map: finalizeColorTexture(canvas, maxAnisotropy),
    bumpMap: finalizeDataTexture(bumpCanvas, maxAnisotropy),
  };
}

/** Deep ebony-rosewood & roasted mahogany textures for sides, back, neck, fretboard, and bridge */
export function createRosewoodTexture(
  maxAnisotropy: number,
  variant: 'mahogany' | 'rosewood' = 'rosewood',
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const [canvas, ctx] = createCanvas(w, h);
  const [bumpCanvas, bCtx] = createCanvas(w, h);

  ctx.fillStyle = variant === 'rosewood' ? '#1c1411' : '#532512';
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 2) {
    const n1 = Math.sin(x * 0.09) * Math.cos(x * 0.029);
    const n2 = Math.sin(x * 0.34 + n1 * 2.8);
    const dark = n2 > 0;
    if (variant === 'rosewood') {
      ctx.fillStyle = dark
        ? `rgba(8, 5, 4, ${(0.22 + Math.abs(n2) * 0.28).toFixed(3)})`
        : `rgba(62, 38, 28, ${(0.08 + Math.abs(n1) * 0.14).toFixed(3)})`;
    } else {
      ctx.fillStyle = dark
        ? `rgba(34, 12, 5, ${(0.16 + Math.abs(n2) * 0.24).toFixed(3)})`
        : `rgba(134, 66, 30, ${(0.12 + Math.abs(n1) * 0.18).toFixed(3)})`;
    }
    ctx.fillRect(x, 0, 2, h);

    const bVal = Math.round(128 + n2 * 26);
    bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
    bCtx.fillRect(x, 0, 2, h);
  }

  // Fine dark open wood pores
  for (let i = 0; i < 760; i++) {
    const px = (i * 173) % w;
    const py = (i * 317) % h;
    const len = 10 + (i % 20);
    ctx.fillStyle = 'rgba(6, 3, 2, 0.32)';
    ctx.fillRect(px, py, 1.2, len);
  }

  return {
    map: finalizeColorTexture(canvas, maxAnisotropy),
    bumpMap: finalizeDataTexture(bumpCanvas, maxAnisotropy),
  };
}

/** Razor-sharp classic black-and-ivory concentric soundhole rosette (matches reference dreadnought) */
export function createRosetteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const [canvas, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Precise classic concentric purfling rings (outer → inner)
  const rings: Array<{ r: number; width: number; color: string }> = [
    { r: 472, width: 7, color: '#141210' },
    { r: 462, width: 5, color: '#f3ead8' },
    { r: 454, width: 5, color: '#141210' },
    // Wide center dark band flanked by ivory
    { r: 434, width: 7, color: '#141210' },
    { r: 424, width: 6, color: '#f3ead8' },
    { r: 412, width: 12, color: '#141210' },
    { r: 400, width: 6, color: '#f3ead8' },
    { r: 390, width: 7, color: '#141210' },
    // Inner crisp edge ring right beside soundhole bevel
    { r: 374, width: 5, color: '#141210' },
    { r: 366, width: 5, color: '#f3ead8' },
    { r: 357, width: 8, color: '#141210' },
  ];

  for (const ring of rings) {
    ctx.beginPath();
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.width;
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Clean deep ebony headstock veneer with crisp vintage pearl script crest (matches reference photo) */
export function createHeadstockFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 768;
  const [canvas, ctx] = createCanvas(w, h);

  // Deep satin ebony face so the fanned strings & metal tuning posts pop clearly
  ctx.fillStyle = '#140f0d';
  ctx.fillRect(0, 0, w, h);

  for (let x = 0; x < w; x += 2) {
    const g = Math.sin(x * 0.14) * Math.cos(x * 0.045);
    ctx.fillStyle = g > 0 ? 'rgba(6, 3, 2, 0.25)' : 'rgba(56, 34, 24, 0.12)';
    ctx.fillRect(x, 0, 2, h);
  }

  // Subtle vintage pearl crest logo near crown
  ctx.save();
  ctx.translate(w / 2, h * 0.15);
  ctx.font = 'italic 700 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eee3cb';
  ctx.fillText('Acoustic', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Helical wound phosphor-bronze coil albedo, bump & roughness textures for bass strings (6, 5, 4, 3) */
export function createWoundStringTextures(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  coilTintMap: THREE.CanvasTexture;
} {
  const w = 64;
  const h = 512;
  const [bumpCanvas, bCtx] = createCanvas(w, h);
  const [roughCanvas, rCtx] = createCanvas(w, h);
  const [tintCanvas, tCtx] = createCanvas(w, h);

  for (let y = 0; y < h; y++) {
    const coil = Math.sin((y / 4.5) * Math.PI * 2);
    const bVal = Math.round(128 + coil * 114);
    bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
    bCtx.fillRect(0, y, w, 1);

    const rVal = Math.round(92 - coil * 38);
    rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
    rCtx.fillRect(0, y, w, 1);

    const lum = Math.round(220 + coil * 32);
    tCtx.fillStyle = `rgb(${lum}, ${lum}, ${lum})`;
    tCtx.fillRect(0, y, w, 1);
  }

  return {
    bumpMap: finalizeDataTexture(bumpCanvas, maxAnisotropy, 1, 56),
    roughnessMap: finalizeDataTexture(roughCanvas, maxAnisotropy, 1, 56),
    coilTintMap: finalizeColorTexture(tintCanvas, maxAnisotropy, 1, 56),
  };
}

/** Vintage cream paper luthier label visible inside the dark soundhole cavity */
export function createSoundholeLabelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const [canvas, ctx] = createCanvas(w, h);

  ctx.fillStyle = '#ddd0b2';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#5e3d21';
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  ctx.strokeStyle = '#8c643c';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  ctx.fillStyle = '#361f10';
  ctx.textAlign = 'center';
  ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('KHTN 7 · BÀI 13', w / 2, 118);

  ctx.fillStyle = '#5e3d21';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ĐỘ TO & ĐỘ CAO CỦA ÂM', w / 2, 168);

  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('E2 · A2 · D3 · G3 · B3 · E4', w / 2, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Warm medium-dark natural oak studio floor planks texture (non-glare contrast under the guitar) */
export function createOakFloorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 1024;
  const [canvas, ctx] = createCanvas(w, h);
  const [bumpCanvas, bCtx] = createCanvas(w, h);

  ctx.fillStyle = '#a98f72';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, w, h);

  const plankCount = 8;
  const plankH = h / plankCount;
  const tones = ['#ac9376', '#a28769', '#b29a7e', '#9c8062', '#a88e71', '#a48a6d', '#ae967a', '#9e8366'];

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    ctx.fillStyle = tones[p % tones.length];
    ctx.fillRect(0, y0, w, plankH);

    for (let y = 0; y < plankH; y += 3) {
      const wave = Math.sin((y + p * 17) * 0.25);
      ctx.fillStyle = wave > 0 ? 'rgba(68, 46, 26, 0.08)' : 'rgba(235, 220, 198, 0.05)';
      ctx.fillRect(0, y0 + y, w, 2);
    }

    ctx.fillStyle = 'rgba(56, 38, 22, 0.34)';
    ctx.fillRect(0, y0, w, 2.5);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, y0, w, 3);

    const jointX = ((p * 331 + 140) % (w - 120)) + 60;
    ctx.fillRect(jointX, y0, 2.5, plankH);
    bCtx.fillRect(jointX, y0, 3, plankH);
  }

  return {
    map: finalizeColorTexture(canvas, maxAnisotropy, 3, 3),
    bumpMap: finalizeDataTexture(bumpCanvas, maxAnisotropy, 3, 3),
  };
}

/** Crisp high-contrast numbered 3D badge for each string (6, 5, 4, 3, 2, 1) */
export function createStringBadgeTexture(
  num: number,
  active: boolean,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Dark charcoal idle disc with crisp white numeral for zero glare & razor sharpness
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fillStyle = active ? accentHex : 'rgba(24, 24, 27, 0.90)';
  ctx.fill();

  ctx.lineWidth = active ? 6 : 4;
  ctx.strokeStyle = active ? '#ffffff' : 'rgba(248, 244, 236, 0.85)';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 62px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(String(num), cx, cy + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial contact shadow texture for grounding the guitar stand */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 20, 26, 0.52)');
  grad.addColorStop(0.52, 'rgba(18, 20, 26, 0.22)');
  grad.addColorStop(1, 'rgba(18, 20, 26, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
