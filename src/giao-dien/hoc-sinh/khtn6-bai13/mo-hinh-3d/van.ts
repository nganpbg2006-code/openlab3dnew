import * as THREE from 'three';

export interface ProceduralTexturePack {
  concreteFloor: THREE.CanvasTexture;
  steelShell: THREE.CanvasTexture;
  rotaryShell: THREE.CanvasTexture;
  thermalGradient: THREE.CanvasTexture;
  firebrick: THREE.CanvasTexture;
  conveyorBelt: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  smokeSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTexturePack(renderer: THREE.WebGLRenderer): ProceduralTexturePack {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  // 1. Dark architectural workshop floor texture
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fctx = floorCanvas.getContext('2d')!;
  fctx.fillStyle = '#1B2434';
  fctx.fillRect(0, 0, 512, 512);
  // Subtle dark matte speckle
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 24 + Math.floor(Math.random() * 18);
    fctx.fillStyle = `rgb(${v},${v + 8},${v + 20})`;
    fctx.fillRect(x, y, 2, 2);
  }
  // Subtle studio floor grid joints
  fctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  fctx.lineWidth = 2;
  fctx.strokeRect(1, 1, 510, 510);
  fctx.beginPath();
  fctx.moveTo(256, 0);
  fctx.lineTo(256, 512);
  fctx.moveTo(0, 256);
  fctx.lineTo(512, 256);
  fctx.stroke();
  const concreteFloor = configureTexture(floorCanvas, maxAniso, 14, 14, true);

  // 2. Industrial riveted steel shell (for vertical lime kiln & hoppers)
  const steelCanvas = document.createElement('canvas');
  steelCanvas.width = 512;
  steelCanvas.height = 512;
  const sctx = steelCanvas.getContext('2d')!;
  sctx.fillStyle = '#6B7785';
  sctx.fillRect(0, 0, 512, 512);
  // Subtle brushed metal horizontal streaks
  for (let y = 0; y < 512; y += 2) {
    const shade = 98 + Math.floor(Math.sin(y * 0.14) * 6 + Math.random() * 8);
    sctx.fillStyle = `rgb(${shade},${shade + 8},${shade + 18})`;
    sctx.fillRect(0, y, 512, 2);
  }
  // Horizontal & vertical welded panel seams
  sctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
  sctx.lineWidth = 3;
  for (let y = 0; y < 512; y += 128) {
    sctx.beginPath();
    sctx.moveTo(0, y);
    sctx.lineTo(512, y);
    sctx.stroke();
    // Rivet dots
    sctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    for (let x = 16; x < 512; x += 32) {
      sctx.beginPath();
      sctx.arc(x, y + 10, 2.5, 0, Math.PI * 2);
      sctx.fill();
    }
  }
  for (let x = 0; x < 512; x += 256) {
    sctx.beginPath();
    sctx.moveTo(x, 0);
    sctx.lineTo(x, 512);
    sctx.stroke();
  }
  const steelShell = configureTexture(steelCanvas, maxAniso, 2, 2, true);

  // 3. Realistic industrial rotary kiln steel shell (weathered steel-grey plates, circumferential welds, subtle heat patina at burner end)
  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = 512;
  rotCanvas.height = 512;
  const rctx = rotCanvas.getContext('2d')!;
  // Base steel-grey metal with subtle longitudinal heat weathering toward top (v=1 = hot burner end)
  const steelGrad = rctx.createLinearGradient(0, 0, 0, 512);
  steelGrad.addColorStop(0, '#4E545C'); // Heat-tarnished dark steel near firing end
  steelGrad.addColorStop(0.28, '#5D6670');
  steelGrad.addColorStop(0.65, '#6B7682');
  steelGrad.addColorStop(1, '#75808C'); // Cooler feed end
  rctx.fillStyle = steelGrad;
  rctx.fillRect(0, 0, 512, 512);

  // Brushed circumferential steel wear streaks & subtle plate panel variation
  for (let row = 0; row < 8; row++) {
    const ry = row * 64;
    rctx.fillStyle = row % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.06)';
    rctx.fillRect(0, ry, 512, 64);
    // Circumferential welded seam line
    rctx.fillStyle = 'rgba(24, 32, 44, 0.55)';
    rctx.fillRect(0, ry, 512, 3);
    rctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
    rctx.fillRect(0, ry + 3, 512, 2);
  }

  // Longitudinal rolled plate seams & rivets (makes rotation clearly visible while staying authentic industrial steel)
  for (let col = 0; col < 8; col++) {
    const cx = col * 64;
    rctx.fillStyle = 'rgba(30, 38, 48, 0.52)';
    rctx.fillRect(cx, 0, 4, 512);
    rctx.fillStyle = 'rgba(190, 202, 214, 0.32)';
    rctx.fillRect(cx + 4, 0, 2, 512);
    // Staggered industrial steel weld rivets along seams
    for (let y = 12; y < 512; y += 24) {
      rctx.fillStyle = 'rgba(203, 213, 225, 0.42)';
      rctx.beginPath();
      rctx.arc(cx + 10, y, 2.2, 0, Math.PI * 2);
      rctx.fill();
    }
  }
  // Fine brushed noise grain for realistic industrial metal
  for (let i = 0; i < 2400; i++) {
    const nx = Math.random() * 512;
    const ny = Math.random() * 512;
    rctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    rctx.fillRect(nx, ny, 6, 1.5);
  }
  const rotaryShell = configureTexture(rotCanvas, maxAniso, 1, 1, true);

  // 3b. Longitudinal 4-Zone Thermal Gradient Emissive Map for Rotary Kiln Refractory Lining
  // Note: y=512 (v=0) maps to feed end (-X), y=0 (v=1) maps to hot burner/sintering end (+X)
  const thermCanvas = document.createElement('canvas');
  thermCanvas.width = 64;
  thermCanvas.height = 512;
  const tctx = thermCanvas.getContext('2d')!;
  const tgrad = tctx.createLinearGradient(0, 512, 0, 0);
  tgrad.addColorStop(0.0, '#3D2F0D'); // Zone 1: Drying & Preheat (pale warm yellow-amber)
  tgrad.addColorStop(0.24, '#704910'); // Zone 1 -> Zone 2 transition
  tgrad.addColorStop(0.48, '#B85310'); // Zone 2: Carbonate Calcination (orange)
  tgrad.addColorStop(0.72, '#E84A0C'); // Zone 3: Clinker Mineral Reaction (intense orange-red)
  tgrad.addColorStop(0.88, '#FF5E14'); // Zone 4: Sintering Zone (bright glowing red-orange)
  tgrad.addColorStop(1.0, '#FF9E3D'); // Burner throat core glow
  tctx.fillStyle = tgrad;
  tctx.fillRect(0, 0, 64, 512);
  const thermalGradient = configureTexture(thermCanvas, 1, 1, 1, true);
  thermalGradient.wrapS = THREE.ClampToEdgeWrapping;
  thermalGradient.wrapT = THREE.ClampToEdgeWrapping;

  // 4. Refractory firebrick inner lining texture
  const brickCanvas = document.createElement('canvas');
  brickCanvas.width = 512;
  brickCanvas.height = 512;
  const bctx = brickCanvas.getContext('2d')!;
  bctx.fillStyle = '#52342A';
  bctx.fillRect(0, 0, 512, 512);
  const rows = 16;
  const cols = 8;
  const bw = 512 / cols;
  const bh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw / 2);
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const tone = 115 + Math.floor(Math.random() * 34);
      bctx.fillStyle = `rgb(${tone + 26}, ${Math.floor(tone * 0.65)}, ${Math.floor(tone * 0.48)})`;
      bctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
    }
  }
  const firebrick = configureTexture(brickCanvas, maxAniso, 3, 4, true);

  // 5. Ribbed industrial rubber conveyor belt texture (V scrolls cleanly along length)
  const beltCanvas = document.createElement('canvas');
  beltCanvas.width = 256;
  beltCanvas.height = 256;
  const cctx = beltCanvas.getContext('2d')!;
  cctx.fillStyle = '#262C36';
  cctx.fillRect(0, 0, 256, 256);
  // Side yellow safety edges
  cctx.fillStyle = '#D97706';
  cctx.fillRect(0, 0, 14, 256);
  cctx.fillRect(242, 0, 14, 256);
  // Repeating chevron cleats for clear motion feedback
  cctx.strokeStyle = '#475569';
  cctx.lineWidth = 10;
  for (let y = 16; y < 256; y += 42) {
    cctx.beginPath();
    cctx.moveTo(22, y + 12);
    cctx.lineTo(128, y - 4);
    cctx.lineTo(234, y + 12);
    cctx.stroke();
  }
  const conveyorBelt = configureTexture(beltCanvas, maxAniso, 1, 5, true);

  // 6. Soft glowing flame / ember sprite
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d')!;
  const grad = gctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 250, 210, 1)');
  grad.addColorStop(0.28, 'rgba(255, 165, 40, 0.92)');
  grad.addColorStop(0.6, 'rgba(234, 68, 12, 0.45)');
  grad.addColorStop(1, 'rgba(234, 68, 12, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
  const glowSprite = configureTexture(glowCanvas, 1, 1, 1, true);
  glowSprite.wrapS = THREE.ClampToEdgeWrapping;
  glowSprite.wrapT = THREE.ClampToEdgeWrapping;

  // 7. Soft smoke / CO2 puff sprite
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 128;
  smokeCanvas.height = 128;
  const smctx = smokeCanvas.getContext('2d')!;
  const sgrad = smctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  sgrad.addColorStop(0, 'rgba(241, 245, 249, 0.85)');
  sgrad.addColorStop(0.45, 'rgba(203, 213, 225, 0.5)');
  sgrad.addColorStop(1, 'rgba(203, 213, 225, 0)');
  smctx.fillStyle = sgrad;
  smctx.fillRect(0, 0, 128, 128);
  const smokeSprite = configureTexture(smokeCanvas, 1, 1, 1, true);
  smokeSprite.wrapS = THREE.ClampToEdgeWrapping;
  smokeSprite.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Soft contact shadow gradient under heavy industrial foundations
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const shctx = shadowCanvas.getContext('2d')!;
  const shgrad = shctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  shgrad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  shgrad.addColorStop(0.55, 'rgba(15, 23, 42, 0.18)');
  shgrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  shctx.fillStyle = shgrad;
  shctx.fillRect(0, 0, 256, 256);
  const contactShadow = configureTexture(shadowCanvas, 1, 1, 1, true);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  return {
    concreteFloor,
    steelShell,
    rotaryShell,
    thermalGradient,
    firebrick,
    conveyorBelt,
    glowSprite,
    smokeSprite,
    contactShadow,
    dispose: () => {
      concreteFloor.dispose();
      steelShell.dispose();
      rotaryShell.dispose();
      thermalGradient.dispose();
      firebrick.dispose();
      conveyorBelt.dispose();
      glowSprite.dispose();
      smokeSprite.dispose();
      contactShadow.dispose();
    },
  };
}

/**
 * Creates a crisp 3D signage plaque texture (e.g. "VÔI SỐNG (CaO)", "CLINKER", "ĐẤT SÉT").
 */
export function createSignTexture(
  title: string,
  subtitle: string | undefined,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Dark industrial plate background
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 512, 160);

  // Top color accent strip
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 14);

  // Subtle frame border
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 154);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, 256, subtitle ? 68 : 88);

  if (subtitle) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle, 256, 120);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}
