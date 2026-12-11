import * as THREE from 'three';

export interface SceneMaterials {
  brushedSteel: THREE.MeshPhysicalMaterial;
  exhaustPipeSteel: THREE.MeshStandardMaterial;
  heatShieldMetal: THREE.MeshStandardMaterial;
  cutawayRimMetal: THREE.MeshStandardMaterial;
  flangeMetal: THREE.MeshStandardMaterial;
  chromeTip: THREE.MeshPhysicalMaterial;
  ceramicHoneycomb: THREE.MeshStandardMaterial;
  thermalMat: THREE.MeshStandardMaterial;
  // Rosso Corsa Ferrari LaFerrari Hypercar materials
  carPearlWhite: THREE.MeshPhysicalMaterial; // Main glossy Rosso Corsa red metallic clearcoat paint
  carRoofBlack: THREE.MeshPhysicalMaterial; // Deep gloss-black teardrop cockpit canopy & roof
  carGlass: THREE.MeshPhysicalMaterial; // Sleek smoked fighter-jet canopy glass
  carTrimGlossBlack: THREE.MeshPhysicalMaterial; // Woven gloss carbon-fiber aero trim & splitter
  carStripeSilver: THREE.MeshPhysicalMaterial; // Fine satin-titanium trim & grille accent
  carSideDecalMat: THREE.MeshPhysicalMaterial; // Scuderia Ferrari yellow shield emblem material
  frontPlateMat: THREE.MeshStandardMaterial; // Front/rear dark honeycomb radiator mesh grille
  rearPlateMat: THREE.MeshStandardMaterial; // Rear LaFerrari badge plate
  carInteriorDark: THREE.MeshStandardMaterial;
  headlightGlass: THREE.MeshPhysicalMaterial;
  headlightDrl: THREE.MeshStandardMaterial;
  tailLightRed: THREE.MeshPhysicalMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  alloyRim: THREE.MeshPhysicalMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
  brakeCaliper: THREE.MeshStandardMaterial;
  converterHighlight: THREE.MeshBasicMaterial;
  floorMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1800; i++) {
    const y = Math.random() * 512;
    const len = 40 + Math.random() * 260;
    const x = Math.random() * 512;
    const shade = Math.floor(105 + Math.random() * 48);
    ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.32)`;
    ctx.lineWidth = 0.6 + Math.random() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCeramicTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ddd3c0';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = Math.floor(198 + Math.random() * 40);
    ctx.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 20})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Woven 2x2 diagonal twill carbon-fiber texture for LaFerrari splitter, skirts, side ducts & diffuser.
 */
function createCarbonFiberTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#12151c';
  ctx.fillRect(0, 0, 128, 128);

  const cell = 8;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 128; x += cell) {
      const diag = ((x / cell) + (y / cell)) % 4;
      if (diag < 2) {
        const g = ctx.createLinearGradient(x, y, x + cell, y);
        g.addColorStop(0, '#181d26');
        g.addColorStop(0.5, '#2d3542');
        g.addColorStop(1, '#141820');
        ctx.fillStyle = g;
      } else {
        const g = ctx.createLinearGradient(x, y, x, y + cell);
        g.addColorStop(0, '#0f1218');
        g.addColorStop(0.5, '#202631');
        g.addColorStop(1, '#0e1117');
        ctx.fillStyle = g;
      }
      ctx.fillRect(x, y, cell - 0.5, cell - 0.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Fine metallic honeycomb diamond mesh texture for the LaFerrari front radiator intakes & rear grille.
 */
function createHoneycombGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#333b48';
  ctx.lineWidth = 2.0;

  const stepX = 12;
  const stepY = 10;
  for (let row = -1; row < 16; row++) {
    const offset = row % 2 === 0 ? 0 : stepX * 0.5;
    for (let col = -1; col < 24; col++) {
      const cx = col * stepX + offset;
      const cy = row * stepY;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4.2);
      ctx.lineTo(cx + 5.2, cy);
      ctx.lineTo(cx, cy + 4.2);
      ctx.lineTo(cx - 5.2, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 1.5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Iconic Scuderia Ferrari Yellow Shield emblem (nose crest, front fenders & wheel center caps).
 */
function createFerrariShieldTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Shield silhouette path
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(46, 24);
  ctx.lineTo(210, 24);
  ctx.lineTo(210, 128);
  ctx.quadraticCurveTo(208, 198, 128, 238);
  ctx.quadraticCurveTo(48, 198, 46, 128);
  ctx.closePath();

  // Vibrant Modena yellow background
  const yellowGrad = ctx.createLinearGradient(0, 24, 0, 238);
  yellowGrad.addColorStop(0, '#fde047');
  yellowGrad.addColorStop(0.55, '#facc15');
  yellowGrad.addColorStop(1, '#eab308');
  ctx.fillStyle = yellowGrad;
  ctx.fill();

  ctx.clip();

  // Italian tricolore stripe across top of shield
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(44, 24, 168, 10);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(44, 34, 168, 9);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(44, 43, 168, 10);

  // Stylized rearing black stallion silhouette in center
  ctx.fillStyle = '#090b10';
  ctx.beginPath();
  // Head & neck
  ctx.moveTo(116, 72);
  ctx.quadraticCurveTo(132, 64, 144, 74);
  ctx.lineTo(136, 86);
  ctx.quadraticCurveTo(148, 98, 144, 122);
  // Chest & front rearing legs
  ctx.lineTo(166, 106);
  ctx.lineTo(172, 114);
  ctx.lineTo(148, 134);
  ctx.lineTo(162, 148);
  ctx.lineTo(154, 155);
  ctx.lineTo(136, 142);
  // Torso & hind legs
  ctx.quadraticCurveTo(126, 166, 134, 196);
  ctx.lineTo(124, 198);
  ctx.lineTo(114, 168);
  ctx.lineTo(100, 196);
  ctx.lineTo(90, 193);
  ctx.lineTo(104, 154);
  // Sweeping tail
  ctx.quadraticCurveTo(84, 148, 78, 122);
  ctx.quadraticCurveTo(92, 134, 104, 134);
  ctx.quadraticCurveTo(108, 102, 116, 72);
  ctx.closePath();
  ctx.fill();

  // Crisp S F lettering at bottom
  ctx.font = '800 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('S', 94, 214);
  ctx.fillText('F', 162, 214);
  ctx.restore();

  // Metallic dark border outline
  ctx.beginPath();
  ctx.moveTo(46, 24);
  ctx.lineTo(210, 24);
  ctx.lineTo(210, 128);
  ctx.quadraticCurveTo(208, 198, 128, 238);
  ctx.quadraticCurveTo(48, 198, 46, 128);
  ctx.closePath();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#181c24';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Radial tire tread & sidewall markings texture so in-place wheel rotation is visibly crisp.
 */
function createTireTreadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#171b21';
  ctx.fillRect(0, 0, 512, 128);

  // Repeating angled Pirelli P-Zero Corsa sport tread blocks
  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = '#242a34';
    ctx.fillRect(x, 12, 8, 104);
    ctx.fillStyle = '#0f1217';
    ctx.fillRect(x + 8, 0, 4, 128);
  }

  // Longitudinal rain channels
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 36, 512, 8);
  ctx.fillRect(0, 84, 512, 8);

  // Subtle sidewall sheen notches so spinning speed is crystal clear
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = '#363e4c';
    ctx.fillRect(x + 6, 4, 20, 6);
    ctx.fillRect(x + 6, 118, 20, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Radial cross-drilled carbon-ceramic Ferrari brake rotor texture (visibly spins behind the 5-spoke wheels!).
 */
function createBrakeDiscTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7c8594';
  ctx.fillRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;

  for (let r = 38; r < 122; r += 4) {
    ctx.strokeStyle = r % 8 === 0 ? 'rgba(226, 232, 240, 0.42)' : 'rgba(51, 65, 85, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#202632';
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();

  for (let a = 0; a < 12; a++) {
    const baseAngle = (a * Math.PI * 2) / 12;
    for (let k = 0; k < 4; k++) {
      const dist = 58 + k * 15;
      const ang = baseAngle + k * 0.09;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (a % 3 === 0) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(baseAngle) * 52, cy + Math.sin(baseAngle) * 52);
      ctx.lineTo(cx + Math.cos(baseAngle + 0.14) * 116, cy + Math.sin(baseAngle + 0.14) * 116);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createRearHorseEmblemTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Gleaming chrome-silver Cavallino Rampante silhouette for the vertical central rear red spine (Photo 1 & 2)
  const chromeGrad = ctx.createLinearGradient(70, 35, 190, 225);
  chromeGrad.addColorStop(0, '#ffffff');
  chromeGrad.addColorStop(0.45, '#e2e8f0');
  chromeGrad.addColorStop(0.75, '#94a3b8');
  chromeGrad.addColorStop(1, '#f8fafc');
  ctx.fillStyle = chromeGrad;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(116, 44);
  ctx.quadraticCurveTo(136, 34, 150, 48);
  ctx.lineTo(140, 64);
  ctx.quadraticCurveTo(156, 80, 150, 112);
  ctx.lineTo(178, 92);
  ctx.lineTo(186, 102);
  ctx.lineTo(156, 128);
  ctx.lineTo(174, 148);
  ctx.lineTo(164, 158);
  ctx.lineTo(142, 138);
  ctx.quadraticCurveTo(130, 170, 140, 212);
  ctx.lineTo(126, 214);
  ctx.lineTo(114, 174);
  ctx.lineTo(96, 212);
  ctx.lineTo(84, 208);
  ctx.lineTo(102, 156);
  ctx.quadraticCurveTo(76, 148, 68, 114);
  ctx.quadraticCurveTo(86, 130, 102, 130);
  ctx.quadraticCurveTo(106, 86, 116, 44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createStudioFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#222d3f';
  ctx.fillRect(0, 0, 1024, 1024);

  const grad = ctx.createRadialGradient(512, 512, 24, 512, 512, 512);
  grad.addColorStop(0, 'rgba(130, 152, 184, 0.48)');
  grad.addColorStop(0.45, 'rgba(62, 78, 104, 0.28)');
  grad.addColorStop(1, 'rgba(26, 35, 50, 0.98)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.045)';
  ctx.lineWidth = 1;
  for (let r = 140; r <= 480; r += 110) {
    ctx.beginPath();
    ctx.arc(512, 512, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 512, 512);
  const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 246);
  grad.addColorStop(0, 'rgba(2, 6, 14, 0.9)');
  grad.addColorStop(0.55, 'rgba(2, 6, 14, 0.5)');
  grad.addColorStop(1, 'rgba(2, 6, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSceneMaterials(renderer: THREE.WebGLRenderer): SceneMaterials {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const brushedTex = createBrushedMetalTexture(maxAniso);
  const ceramicTex = createCeramicTexture(maxAniso);
  const carbonTex = createCarbonFiberTexture(maxAniso);
  const grilleTex = createHoneycombGrilleTexture(maxAniso);
  const shieldTex = createFerrariShieldTexture(maxAniso);
  const tireTex = createTireTreadTexture(maxAniso);
  const brakeDiscTex = createBrakeDiscTexture(maxAniso);
  const rearPlateTex = createRearHorseEmblemTexture(maxAniso);
  const floorTex = createStudioFloorTexture(maxAniso);
  const contactShadowTex = createContactShadowTexture();

  const brushedSteel = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    metalness: 0.9,
    roughness: 0.24,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.004,
    anisotropy: 0.5,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });

  const exhaustPipeSteel = new THREE.MeshStandardMaterial({
    color: 0xc0c8d4,
    metalness: 0.88,
    roughness: 0.28,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.003,
  });

  const heatShieldMetal = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    metalness: 0.82,
    roughness: 0.38,
    roughnessMap: brushedTex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });

  const cutawayRimMetal = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.55,
    roughness: 0.32,
    emissive: 0x451a03,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 1,
  });

  const flangeMetal = new THREE.MeshStandardMaterial({
    color: 0x7c8696,
    metalness: 0.82,
    roughness: 0.42,
  });

  const chromeTip = new THREE.MeshPhysicalMaterial({
    color: 0xdbe4ef,
    metalness: 0.95,
    roughness: 0.12,
    clearcoat: 0.6,
  });

  const ceramicHoneycomb = new THREE.MeshStandardMaterial({
    color: 0xe6dcc8,
    map: ceramicTex,
    metalness: 0.06,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  const thermalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.08,
    roughness: 0.92,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });

  // Iconic Rosso Corsa Ferrari LaFerrari Clearcoat Red (vibrant showroom scarlet matching all 4 photos!)
  const carPearlWhite = new THREE.MeshPhysicalMaterial({
    color: 0xe30c14,
    metalness: 0.18,
    roughness: 0.13,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.15,
    transparent: false,
    opacity: 1.0,
    side: THREE.DoubleSide,
  });

  // Deep Mirror Gloss-Black LaFerrari Teardrop Cockpit Canopy & Roof
  const carRoofBlack = new THREE.MeshPhysicalMaterial({
    color: 0x0a0d13,
    metalness: 0.34,
    roughness: 0.11,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    envMapIntensity: 2.4,
    transparent: false,
    opacity: 1.0,
    side: THREE.DoubleSide,
  });

  // Smoked Fighter-Jet Automotive Canopy Glass (sleek glossy reflection in Solid mode, crystal-clear in X-ray!)
  const carGlass = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    metalness: 0.14,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    envMapIntensity: 2.65,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Woven Gloss Carbon-Fiber Aero Trim (Front Splitter, Intake Walls, Side Skirts, Side Ducts, Rear Diffuser)
  const carTrimGlossBlack = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carbonTex,
    bumpMap: carbonTex,
    bumpScale: 0.004,
    metalness: 0.38,
    roughness: 0.26,
    clearcoat: 0.88,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.75,
    transparent: false,
    opacity: 1.0,
    side: THREE.DoubleSide,
  });

  // Bright Chrome/Satin-Silver Trim (Headlight Reflectors, Tail Lamp Inner Cores, Rear Louver Highlights)
  const carStripeSilver = new THREE.MeshPhysicalMaterial({
    color: 0xe5ecf4,
    metalness: 0.88,
    roughness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.85,
    transparent: false,
    opacity: 1.0,
    side: THREE.DoubleSide,
  });

  // Scuderia Ferrari Yellow Shield Emblem (nose crest & front fenders)
  const carSideDecalMat = new THREE.MeshPhysicalMaterial({
    map: shieldTex,
    metalness: 0.22,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    alphaTest: 0.15,
    opacity: 1.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
  });

  // Honeycomb Metallic Mesh Grille (Twin Front Radiator Intakes & Full-Width Rear Grille)
  const frontPlateMat = new THREE.MeshStandardMaterial({
    map: grilleTex,
    bumpMap: grilleTex,
    bumpScale: 0.006,
    roughness: 0.44,
    metalness: 0.58,
    transparent: false,
    opacity: 1.0,
    side: THREE.DoubleSide,
  });

  // Chrome Silver Cavallino Rampante Rear Spine Badge (Photos 1 & 2!)
  const rearPlateMat = new THREE.MeshStandardMaterial({
    map: rearPlateTex,
    roughness: 0.18,
    metalness: 0.85,
    transparent: true,
    alphaTest: 0.2,
    opacity: 1.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
  });

  const carInteriorDark = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    metalness: 0.1,
    roughness: 0.82,
    transparent: false,
    opacity: 1.0,
  });

  const headlightGlass = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    metalness: 0.16,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.35,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const headlightDrl = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf8fafc,
    emissiveIntensity: 2.55,
    roughness: 0.08,
    transparent: false,
    opacity: 1.0,
  });

  // Iconic Circular Ferrari Ruby-Red LED Taillights & Slim Rear Reflectors
  const tailLightRed = new THREE.MeshPhysicalMaterial({
    color: 0xf41630,
    emissive: 0xdc1020,
    emissiveIntensity: 2.2,
    metalness: 0.12,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: false,
    opacity: 1.0,
  });

  // Textured Pirelli P-Zero Corsa Tire Rubber
  const tireRubber = new THREE.MeshStandardMaterial({
    color: 0x222730,
    map: tireTex,
    bumpMap: tireTex,
    bumpScale: 0.015,
    metalness: 0.06,
    roughness: 0.8,
    transparent: false,
    opacity: 1.0,
  });

  // Forged Satin-Titanium Gunmetal LaFerrari 5-Spoke Star Alloy Wheels (matches Photo 3!)
  const alloyRim = new THREE.MeshPhysicalMaterial({
    color: 0x4b5563,
    metalness: 0.9,
    roughness: 0.18,
    clearcoat: 0.78,
    clearcoatRoughness: 0.1,
    envMapIntensity: 2.15,
    transparent: false,
    opacity: 1.0,
  });

  // Cross-Drilled Carbon-Ceramic Brake Rotors
  const brakeDisc = new THREE.MeshStandardMaterial({
    color: 0xc4cddb,
    map: brakeDiscTex,
    metalness: 0.84,
    roughness: 0.32,
    transparent: false,
    opacity: 1.0,
  });

  // Iconic Modena Yellow Ferrari Brembo Brake Calipers (matching Photo 3!)
  const brakeCaliper = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xa16207,
    emissiveIntensity: 0.28,
    metalness: 0.28,
    roughness: 0.22,
    transparent: false,
    opacity: 1.0,
  });

  const converterHighlight = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.56,
    metalness: 0.26,
  });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  const allMaterials = [
    brushedSteel,
    exhaustPipeSteel,
    heatShieldMetal,
    cutawayRimMetal,
    flangeMetal,
    chromeTip,
    ceramicHoneycomb,
    thermalMat,
    carPearlWhite,
    carRoofBlack,
    carGlass,
    carTrimGlossBlack,
    carStripeSilver,
    carSideDecalMat,
    frontPlateMat,
    rearPlateMat,
    carInteriorDark,
    headlightGlass,
    headlightDrl,
    tailLightRed,
    tireRubber,
    alloyRim,
    brakeDisc,
    brakeCaliper,
    converterHighlight,
    floorMat,
    contactShadowMat,
  ];

  const allTextures = [
    brushedTex,
    ceramicTex,
    carbonTex,
    grilleTex,
    shieldTex,
    tireTex,
    brakeDiscTex,
    rearPlateTex,
    floorTex,
    contactShadowTex,
  ];

  return {
    brushedSteel,
    exhaustPipeSteel,
    heatShieldMetal,
    cutawayRimMetal,
    flangeMetal,
    chromeTip,
    ceramicHoneycomb,
    thermalMat,
    carPearlWhite,
    carRoofBlack,
    carGlass,
    carTrimGlossBlack,
    carStripeSilver,
    carSideDecalMat,
    frontPlateMat,
    rearPlateMat,
    carInteriorDark,
    headlightGlass,
    headlightDrl,
    tailLightRed,
    tireRubber,
    alloyRim,
    brakeDisc,
    brakeCaliper,
    converterHighlight,
    floorMat,
    contactShadowMat,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}
