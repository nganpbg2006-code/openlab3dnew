import * as THREE from 'three';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface ProceduralTextureBundle {
  soilColorWet: THREE.CanvasTexture;
  soilColorDry: THREE.CanvasTexture;
  soilBump: THREE.CanvasTexture;
  grassColor: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  leafColor: THREE.CanvasTexture;
  leafBump: THREE.CanvasTexture;
  heroLeafColor: THREE.CanvasTexture;
  foliageSprigColor: THREE.CanvasTexture;
  foliageSprigAltColor: THREE.CanvasTexture;
  foliageSprigBump: THREE.CanvasTexture;
  sunGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function drawSoilCanvas(dry: boolean): HTMLCanvasElement {
  // Crisp high-resolution 1536x768 geological cross-section canvas
  const w = 1536;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(dry ? 9021 : 4207);

  // Three crisp brown strata matching SGK KHTN 8 (light loam -> rich sienna -> deep dark umber)
  const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.34);
  if (dry) {
    topGrad.addColorStop(0, '#cfb58e');
    topGrad.addColorStop(1, '#bfa177');
  } else {
    topGrad.addColorStop(0, '#ad7e50');
    topGrad.addColorStop(1, '#986a3e');
  }

  const midGrad = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.68);
  if (dry) {
    midGrad.addColorStop(0, '#ab8c6b');
    midGrad.addColorStop(1, '#967657');
  } else {
    midGrad.addColorStop(0, '#815532');
    midGrad.addColorStop(1, '#6c4424');
  }

  const botGrad = ctx.createLinearGradient(0, h * 0.64, 0, h);
  if (dry) {
    botGrad.addColorStop(0, '#785e46');
    botGrad.addColorStop(1, '#594330');
  } else {
    botGrad.addColorStop(0, '#50321c');
    botGrad.addColorStop(1, '#392212');
  }

  // Deep stratum
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, 0, w, h);

  // Middle stratum with organic wavy lower horizon
  const midBoundaryY = h * 0.65;
  ctx.fillStyle = midGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, midBoundaryY);
  for (let x = w; x >= 0; x -= 16) {
    const wave =
      Math.sin((x / w) * Math.PI * 4) * 14 +
      Math.cos((x / w) * Math.PI * 10 + 0.7) * 6;
    ctx.lineTo(x, midBoundaryY + wave);
  }
  ctx.closePath();
  ctx.fill();

  // Top stratum (lightest warm brown)
  const topBoundaryY = h * 0.30;
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, topBoundaryY);
  for (let x = w; x >= 0; x -= 16) {
    const wave =
      Math.sin((x / w) * Math.PI * 5 + 1.2) * 11 +
      Math.sin((x / w) * Math.PI * 12) * 5;
    ctx.lineTo(x, topBoundaryY + wave);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle horizontal sedimentary micro-striations for sharp geological clarity
  for (let i = 0; i < 42; i++) {
    const y = rand() * h;
    ctx.strokeStyle =
      rand() > 0.5 ? 'rgba(255, 232, 200, 0.055)' : 'rgba(24, 12, 5, 0.08)';
    ctx.lineWidth = 1.5 + rand() * 3.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 64) {
      ctx.lineTo(x, y + Math.sin((x / w) * Math.PI * 6 + i) * 5);
    }
    ctx.stroke();
  }

  // Soft depth shadows along the 2 stratum boundaries
  const b1 = ctx.createLinearGradient(0, topBoundaryY - 22, 0, topBoundaryY + 22);
  b1.addColorStop(0, 'rgba(0,0,0,0)');
  b1.addColorStop(0.5, 'rgba(32,16,6,0.20)');
  b1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = b1;
  ctx.fillRect(0, topBoundaryY - 22, w, 44);

  const b2 = ctx.createLinearGradient(0, midBoundaryY - 26, 0, midBoundaryY + 26);
  b2.addColorStop(0, 'rgba(0,0,0,0)');
  b2.addColorStop(0.5, 'rgba(20,10,4,0.26)');
  b2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = b2;
  ctx.fillRect(0, midBoundaryY - 26, w, 52);

  // Subtle ambient occlusion right under grass overhang
  const topShadow = ctx.createLinearGradient(0, 0, 0, 56);
  topShadow.addColorStop(0, dry ? 'rgba(90,68,42,0.40)' : 'rgba(42,24,10,0.48)');
  topShadow.addColorStop(1, 'rgba(42,24,10,0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, w, 56);

  // Crisp soil grains & mineral flecks
  for (let i = 0; i < 6800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1 + rand() * 3.2;
    const isLight = rand() > 0.48;
    const alpha = 0.09 + rand() * 0.19;
    ctx.fillStyle = isLight
      ? `rgba(242, 214, 178, ${alpha})`
      : `rgba(28, 14, 6, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp shaded pebbles embedded in middle and deep layers
  for (let i = 0; i < 125; i++) {
    const x = rand() * w;
    const y = h * (0.28 + rand() * 0.69);
    const rx = 5 + rand() * 12;
    const ry = 3.5 + rand() * 7.5;
    const angle = rand() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const shade = Math.floor(86 + rand() * 74);
    const pGrad = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 1, 0, 0, rx);
    if (dry) {
      pGrad.addColorStop(0, `rgb(${shade + 42}, ${shade + 32}, ${shade + 18})`);
      pGrad.addColorStop(1, `rgb(${shade + 12}, ${shade + 4}, ${shade - 8})`);
    } else {
      pGrad.addColorStop(0, `rgb(${shade + 18}, ${shade + 8}, ${shade - 2})`);
      pGrad.addColorStop(1, `rgb(${shade - 18}, ${shade - 24}, ${shade - 32})`);
    }
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(18, 9, 4, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // Sharp drought fissures when dry === true
  if (dry) {
    ctx.strokeStyle = 'rgba(54, 34, 18, 0.56)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 36; i++) {
      let cx = rand() * w;
      let cy = 14 + rand() * (h * 0.58);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const segs = 3 + Math.floor(rand() * 5);
      for (let s = 0; s < segs; s++) {
        cx += (rand() - 0.5) * 58;
        cy += 14 + rand() * 32;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }

  return canvas;
}

function drawSoilBumpCanvas(): HTMLCanvasElement {
  const w = 768;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(5513);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 5200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1 + rand() * 3.4;
    const v = Math.floor(55 + rand() * 145);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function drawGrassCanvas(): HTMLCanvasElement {
  const s = 768;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(8123);

  ctx.fillStyle = '#4c9834';
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 4200; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const len = 7 + rand() * 16;
    const ang = -Math.PI * 0.5 + (rand() - 0.5) * 0.95;
    const g = Math.floor(124 + rand() * 82);
    const r = Math.floor(56 + rand() * 54);
    const b = Math.floor(28 + rand() * 36);
    ctx.strokeStyle = `rgba(${r},${g},${b},0.72)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  return canvas;
}

function drawBarkCanvas(isBump: boolean): HTMLCanvasElement {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(3197);

  ctx.fillStyle = isBump ? '#6c6c6c' : '#5c422c';
  ctx.fillRect(0, 0, w, h);

  // Broad warm-umber fibrous bark plates & deep vertical fissures matching reference shade tree
  for (let i = 0; i < 620; i++) {
    const x = rand() * w;
    const width = 2.5 + rand() * 14;
    const isFissure = rand() > 0.48;
    const isHighlight = !isFissure && rand() > 0.55;
    if (isBump) {
      const v = isFissure
        ? 18 + Math.floor(rand() * 34)
        : isHighlight
          ? 185 + Math.floor(rand() * 65)
          : 120 + Math.floor(rand() * 55);
      ctx.fillStyle = `rgba(${v},${v},${v},0.62)`;
    } else {
      ctx.fillStyle = isFissure
        ? `rgba(34, 21, 12, ${0.42 + rand() * 0.42})`
        : isHighlight
          ? `rgba(148, 114, 82, ${0.26 + rand() * 0.34})`
          : `rgba(112, 82, 54, ${0.28 + rand() * 0.3})`;
    }
    ctx.beginPath();
    ctx.moveTo(x, 0);
    const waveFreq = 0.012 + rand() * 0.014;
    const waveAmp = 4 + rand() * 7;
    for (let y = 0; y <= h; y += 32) {
      ctx.lineTo(x + Math.sin(y * waveFreq + i) * waveAmp, y);
    }
    ctx.lineTo(x + width, h);
    for (let y = h; y >= 0; y -= 32) {
      ctx.lineTo(x + width + Math.sin(y * waveFreq + i) * waveAmp, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Fine horizontal bark lenticels & woody micro-cracks for razor-sharp close-up texture
  for (let i = 0; i < 1800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 6 + rand() * 20;
    if (isBump) {
      const v = rand() > 0.5 ? 45 : 195;
      ctx.strokeStyle = `rgba(${v},${v},${v},0.22)`;
    } else {
      ctx.strokeStyle =
        rand() > 0.45 ? 'rgba(28, 16, 8, 0.28)' : 'rgba(176, 146, 114, 0.18)';
    }
    ctx.lineWidth = 1 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 6, y + len);
    ctx.stroke();
  }

  return canvas;
}

/**
 * Draws a crisp, serrated botanical leaflet at local origin (petiole base at 0,0 pointing along -Y).
 */
function drawDetailedLeaflet(
  ctx: CanvasRenderingContext2D,
  len: number,
  wid: number,
  isBump: boolean,
  toneShift: number,
  depthShade: number,
) {
  ctx.save();

  // Soft cast shadow beneath overlapping upper leaflets (baked micro-AO)
  if (!isBump && depthShade > 0.35) {
    ctx.save();
    ctx.translate(2.5, 4.5);
    ctx.fillStyle = 'rgba(16, 36, 10, 0.26)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-wid * 0.55, -len * 0.25, -wid * 0.48, -len * 0.72, 0, -len);
    ctx.bezierCurveTo(wid * 0.48, -len * 0.72, wid * 0.55, -len * 0.25, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Serrated botanical leaf blade outline (natural toothed shade-tree leaf margin)
  ctx.beginPath();
  ctx.moveTo(0, 0);
  const teeth = 7;
  // Left margin upward to tip
  for (let t = 1; t <= teeth; t++) {
    const f0 = (t - 0.5) / teeth;
    const f1 = t / teeth;
    const env0 = Math.sin(Math.pow(f0, 0.72) * Math.PI);
    const env1 = Math.sin(Math.pow(f1, 0.72) * Math.PI);
    const notchX = -wid * 0.52 * env0 * 0.9;
    const toothX = -wid * 0.56 * env1;
    ctx.lineTo(notchX, -len * f0);
    ctx.lineTo(toothX, -len * (f1 - 0.03));
  }
  ctx.lineTo(0, -len);
  // Right margin downward to base
  for (let t = teeth; t >= 1; t--) {
    const f1 = t / teeth;
    const f0 = (t - 0.5) / teeth;
    const env1 = Math.sin(Math.pow(f1, 0.72) * Math.PI);
    const env0 = Math.sin(Math.pow(f0, 0.72) * Math.PI);
    const toothX = wid * 0.56 * env1;
    const notchX = wid * 0.52 * env0 * 0.9;
    ctx.lineTo(toothX, -len * (f1 - 0.03));
    ctx.lineTo(notchX, -len * f0);
  }
  ctx.closePath();

  if (isBump) {
    const bGrad = ctx.createLinearGradient(0, 0, 0, -len);
    bGrad.addColorStop(0, '#9a9a9a');
    bGrad.addColorStop(0.5, '#d6d6d6');
    bGrad.addColorStop(1, '#b0b0b0');
    ctx.fillStyle = bGrad;
    ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, -len);
    const lBase = Math.round(22 + depthShade * 12 + toneShift * 5);
    const lMid = Math.round(32 + depthShade * 16 + toneShift * 7);
    const lTip = Math.round(42 + depthShade * 18 + toneShift * 8);
    const hue = Math.round(96 + toneShift * 14);
    grad.addColorStop(0, `hsl(${hue + 6}, 54%, ${lBase}%)`);
    grad.addColorStop(0.55, `hsl(${hue}, 58%, ${lMid}%)`);
    grad.addColorStop(1, `hsl(${hue - 8}, 64%, ${lTip}%)`);
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle crisp edge definition
    ctx.strokeStyle = `hsla(${hue + 10}, 52%, ${Math.max(12, lBase - 8)}%, 0.6)`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Crisp midrib vein
  ctx.strokeStyle = isBump
    ? 'rgba(248, 248, 248, 0.95)'
    : `hsla(${86 + toneShift * 10}, 70%, ${56 + depthShade * 16}%, 0.78)`;
  ctx.lineWidth = Math.max(1.4, wid * 0.042);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(0, -len * 0.92);
  ctx.stroke();

  // Delicate pinnate lateral veins
  ctx.lineWidth = Math.max(0.9, wid * 0.022);
  ctx.strokeStyle = isBump
    ? 'rgba(225, 225, 225, 0.75)'
    : `hsla(${84 + toneShift * 10}, 65%, ${52 + depthShade * 14}%, 0.48)`;
  for (let v = 1; v <= 5; v++) {
    const fy = v / 6.2;
    const vy = -len * fy;
    const env = Math.sin(Math.pow(fy, 0.72) * Math.PI);
    const vx = wid * 0.42 * env;
    ctx.beginPath();
    ctx.moveTo(0, vy);
    ctx.quadraticCurveTo(-vx * 0.5, vy - len * 0.04, -vx, vy - len * 0.1);
    ctx.moveTo(0, vy);
    ctx.quadraticCurveTo(vx * 0.5, vy - len * 0.04, vx, vy - len * 0.1);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Generates a photorealistic 1024x1024 RGBA compound leafy twig sprig (30+ serrated veined leaflets)
 * with green RGB bleed on transparent pixels to keep mipmapped alphaTest foliage razor-sharp.
 */
function drawFoliageSprigCanvas(seed: number, isBump: boolean): HTMLCanvasElement {
  const s = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRandom(seed);

  if (isBump) {
    ctx.fillStyle = '#707070';
    ctx.fillRect(0, 0, s, s);
  } else {
    ctx.clearRect(0, 0, s, s);
  }

  // Draw fine dark woody central twig and 4 lateral sub-twigs
  const subBranches = [
    { startX: s * 0.5, startY: s * 0.92, endX: s * 0.5 + (rand() - 0.5) * 40, endY: s * 0.14, width: 9 },
    { startX: s * 0.5, startY: s * 0.74, endX: s * 0.17, endY: s * 0.44, width: 6 },
    { startX: s * 0.5, startY: s * 0.7, endX: s * 0.83, endY: s * 0.42, width: 6 },
    { startX: s * 0.5, startY: s * 0.48, endX: s * 0.22, endY: s * 0.22, width: 5 },
    { startX: s * 0.5, startY: s * 0.45, endX: s * 0.79, endY: s * 0.21, width: 5 },
  ];

  ctx.lineCap = 'round';
  for (const br of subBranches) {
    ctx.strokeStyle = isBump ? '#b8b8b8' : '#4a3520';
    ctx.lineWidth = br.width;
    ctx.beginPath();
    ctx.moveTo(br.startX, br.startY);
    const midX = (br.startX + br.endX) * 0.5 + (rand() - 0.5) * 24;
    const midY = (br.startY + br.endY) * 0.5;
    ctx.quadraticCurveTo(midX, midY, br.endX, br.endY);
    ctx.stroke();
  }

  // Collect leaflet placements in 2 depth passes (shadowed back layer -> sunlit foreground layer)
  interface LeafletSpec {
    x: number;
    y: number;
    angle: number;
    len: number;
    wid: number;
    tone: number;
    depth: number;
  }
  const leaflets: LeafletSpec[] = [];

  for (let bIdx = 0; bIdx < subBranches.length; bIdx++) {
    const br = subBranches[bIdx];
    const dirX = br.endX - br.startX;
    const dirY = br.endY - br.startY;
    const baseAngle = Math.atan2(dirX, -dirY);
    const pairs = bIdx === 0 ? 5 : 4;

    for (let k = 1; k <= pairs; k++) {
      const t = 0.2 + (k / (pairs + 0.35)) * 0.76;
      const px = br.startX + dirX * t;
      const py = br.startY + dirY * t;
      const sizeScale = 1.08 - t * 0.26;

      for (const side of [-1, 1]) {
        const spread = (0.58 + rand() * 0.42) * side;
        const len = (118 + rand() * 44) * sizeScale;
        const wid = len * (0.44 + rand() * 0.1);
        leaflets.push({
          x: px + (rand() - 0.5) * 14,
          y: py + (rand() - 0.5) * 14,
          angle: baseAngle + spread,
          len,
          wid,
          tone: (rand() - 0.45) * 1.4,
          depth: t * 0.5 + rand() * 0.5,
        });
      }
    }

    // Terminal apex leaflet on each sub-twig
    leaflets.push({
      x: br.endX,
      y: br.endY,
      angle: baseAngle + (rand() - 0.5) * 0.24,
      len: 122 + rand() * 34,
      wid: 56 + rand() * 14,
      tone: 0.25 + rand() * 0.7,
      depth: 0.85 + rand() * 0.15,
    });
  }

  // Sort back-to-front so lighter sunlit leaflets cleanly overlap darker inner leaflets
  leaflets.sort((a, b) => a.depth - b.depth);

  for (const lf of leaflets) {
    ctx.save();
    ctx.translate(lf.x, lf.y);
    ctx.rotate(lf.angle);
    drawDetailedLeaflet(ctx, lf.len, lf.wid, isBump, lf.tone, lf.depth);
    ctx.restore();
  }

  // AAA mipmap edge-bleed: paint leaf-green RGB into fully transparent pixels (alpha === 0)
  // so LinearMipmapLinearFilter never bleeds black halos along crisp serrated leaf edges!
  if (!isBump) {
    const img = ctx.getImageData(0, 0, s, s);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) {
        data[i] = 52;
        data[i + 1] = 104;
        data[i + 2] = 30;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  return canvas;
}

function drawLeafCanvas(isBump: boolean, withCellularWindow: boolean): HTMLCanvasElement {
  // Sharp 1024x1024 botanical leaf texture for crisp veins even up close
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (isBump) {
    ctx.fillStyle = '#707070';
    ctx.fillRect(0, 0, w, h);
  } else {
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, '#246e2b');
    grad.addColorStop(0.38, '#36963a');
    grad.addColorStop(0.78, '#53ba44');
    grad.addColorStop(1, '#79d450');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle longitudinal chlorophyll sheen & rich micro-texture
    const rand = seededRandom(7731);
    for (let i = 0; i < 650; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 6 + rand() * 24;
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(170, 240, 110, 0.075)' : 'rgba(18, 74, 28, 0.085)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Primary midrib vein (Gân chính sắc nét)
  const midGrad = ctx.createLinearGradient(0, h, 0, 0);
  if (isBump) {
    midGrad.addColorStop(0, '#f8f8f8');
    midGrad.addColorStop(1, '#b8b8b8');
  } else {
    midGrad.addColorStop(0, '#d9f99d');
    midGrad.addColorStop(0.55, '#bef264');
    midGrad.addColorStop(1, '#86efac');
  }

  ctx.strokeStyle = midGrad;
  ctx.lineCap = 'round';
  for (let y = h; y > 28; y -= 12) {
    const t = y / h;
    ctx.lineWidth = 3.5 + t * 15;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, y);
    ctx.lineTo(w * 0.5, y - 14);
    ctx.stroke();
  }

  // Lateral secondary veins (Gân phụ sắc nét + gân mạng tinh tế)
  const pairs = 10;
  for (let i = 1; i <= pairs; i++) {
    const startY = h - (i / (pairs + 1.05)) * (h - 90) - 42;
    const progress = 1 - startY / h;
    const veinLen = (0.38 - Math.abs(progress - 0.44) * 0.34) * w;

    for (const side of [-1, 1]) {
      const endX = w * 0.5 + side * veinLen;
      const endY = startY - veinLen * 0.64;
      const ctrlX = w * 0.5 + side * veinLen * 0.54;
      const ctrlY = startY - veinLen * 0.14;

      // Subtle shadow beside vein for raised 3D crispness
      if (!isBump) {
        ctx.strokeStyle = 'rgba(16, 66, 26, 0.24)';
        ctx.lineWidth = Math.max(3, 8.5 - i * 0.5);
        ctx.beginPath();
        ctx.moveTo(w * 0.5, startY + 2);
        ctx.quadraticCurveTo(ctrlX, ctrlY + 2, endX, endY + 2);
        ctx.stroke();
      }

      ctx.strokeStyle = isBump ? 'rgba(236,236,236,0.9)' : 'rgba(202, 246, 138, 0.9)';
      ctx.lineWidth = Math.max(2.2, 6.8 - i * 0.44);
      ctx.beginPath();
      ctx.moveTo(w * 0.5, startY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      ctx.stroke();

      // Fine tertiary reticulate veins
      ctx.strokeStyle = isBump ? 'rgba(195,195,195,0.55)' : 'rgba(174, 234, 114, 0.48)';
      ctx.lineWidth = 1.6;
      for (let sub = 0.28; sub <= 0.82; sub += 0.18) {
        const sx =
          (1 - sub) * (1 - sub) * (w * 0.5) +
          2 * (1 - sub) * sub * ctrlX +
          sub * sub * endX;
        const sy =
          (1 - sub) * (1 - sub) * startY +
          2 * (1 - sub) * sub * ctrlY +
          sub * sub * endY;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + side * 46, sy - 42);
        ctx.stroke();
      }
    }
  }

  // High-clarity hexagonal palisade mesophyll grid on Hero Leaf
  if (withCellularWindow && !isBump) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, w * 0.34, h * 0.28, 0, 0, Math.PI * 2);
    ctx.clip();

    const cellBg = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      30,
      w * 0.5,
      h * 0.5,
      w * 0.36,
    );
    cellBg.addColorStop(0, 'rgba(6, 78, 59, 0.46)');
    cellBg.addColorStop(1, 'rgba(20, 83, 45, 0.28)');
    ctx.fillStyle = cellBg;
    ctx.fillRect(0, 0, w, h);

    const hexR = 44;
    const dx = hexR * 1.5;
    const dy = hexR * Math.sqrt(3);
    ctx.strokeStyle = 'rgba(209, 250, 229, 0.65)';
    ctx.lineWidth = 3.2;

    for (let row = -1; row < h / dy + 2; row++) {
      for (let col = -1; col < w / dx + 2; col++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k;
          const px = cx + hexR * Math.cos(ang);
          const py = cy + hexR * Math.sin(ang);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    // Clean microscope rim border around cellular window
    ctx.strokeStyle = 'rgba(209, 250, 229, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, w * 0.34, h * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  return canvas;
}

function drawSunGlowCanvas(): HTMLCanvasElement {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const half = s / 2;

  // Silky multi-stop atmospheric solar corona (no harsh edges!)
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 254, 240, 1.0)');
  grad.addColorStop(0.14, 'rgba(255, 242, 178, 0.94)');
  grad.addColorStop(0.32, 'rgba(255, 206, 86, 0.54)');
  grad.addColorStop(0.58, 'rgba(251, 158, 52, 0.16)');
  grad.addColorStop(0.82, 'rgba(251, 146, 60, 0.04)');
  grad.addColorStop(1.0, 'rgba(251, 146, 60, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  return canvas;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureBundle {
  const soilColorWet = configureColorTexture(drawSoilCanvas(false), maxAnisotropy, 1, 1);
  const soilColorDry = configureColorTexture(drawSoilCanvas(true), maxAnisotropy, 1, 1);
  const soilBump = configureDataTexture(drawSoilBumpCanvas(), maxAnisotropy, 2, 1);
  const grassColor = configureColorTexture(drawGrassCanvas(), maxAnisotropy, 3, 2);
  const barkColor = configureColorTexture(drawBarkCanvas(false), maxAnisotropy, 2, 3);
  const barkBump = configureDataTexture(drawBarkCanvas(true), maxAnisotropy, 2, 3);
  const leafColor = configureColorTexture(drawLeafCanvas(false, false), maxAnisotropy, 1, 1);
  const leafBump = configureDataTexture(drawLeafCanvas(true, false), maxAnisotropy, 1, 1);
  const heroLeafColor = configureColorTexture(drawLeafCanvas(false, true), maxAnisotropy, 1, 1);

  const foliageSprigColor = configureColorTexture(
    drawFoliageSprigCanvas(4409, false),
    maxAnisotropy,
    1,
    1,
  );
  foliageSprigColor.wrapS = THREE.ClampToEdgeWrapping;
  foliageSprigColor.wrapT = THREE.ClampToEdgeWrapping;

  const foliageSprigAltColor = configureColorTexture(
    drawFoliageSprigCanvas(9137, false),
    maxAnisotropy,
    1,
    1,
  );
  foliageSprigAltColor.wrapS = THREE.ClampToEdgeWrapping;
  foliageSprigAltColor.wrapT = THREE.ClampToEdgeWrapping;

  const foliageSprigBump = configureDataTexture(
    drawFoliageSprigCanvas(4409, true),
    maxAnisotropy,
    1,
    1,
  );
  foliageSprigBump.wrapS = THREE.ClampToEdgeWrapping;
  foliageSprigBump.wrapT = THREE.ClampToEdgeWrapping;

  const sunGlow = configureColorTexture(drawSunGlowCanvas(), maxAnisotropy, 1, 1);
  sunGlow.wrapS = THREE.ClampToEdgeWrapping;
  sunGlow.wrapT = THREE.ClampToEdgeWrapping;

  return {
    soilColorWet,
    soilColorDry,
    soilBump,
    grassColor,
    barkColor,
    barkBump,
    leafColor,
    leafBump,
    heroLeafColor,
    foliageSprigColor,
    foliageSprigAltColor,
    foliageSprigBump,
    sunGlow,
    dispose() {
      soilColorWet.dispose();
      soilColorDry.dispose();
      soilBump.dispose();
      grassColor.dispose();
      barkColor.dispose();
      barkBump.dispose();
      leafColor.dispose();
      leafBump.dispose();
      heroLeafColor.dispose();
      foliageSprigColor.dispose();
      foliageSprigAltColor.dispose();
      foliageSprigBump.dispose();
      sunGlow.dispose();
    },
  };
}
