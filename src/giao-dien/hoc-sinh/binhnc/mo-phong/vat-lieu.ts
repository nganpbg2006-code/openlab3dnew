import * as THREE from 'three';

export interface MaterialBundle {
  labTableMat: THREE.MeshStandardMaterial;
  standBaseMat: THREE.MeshStandardMaterial;
  standPadMat: THREE.MeshStandardMaterial;
  jugPlasticMat: THREE.MeshPhysicalMaterial;
  jugLabelMat: THREE.MeshStandardMaterial;
  waterBodyMat: THREE.MeshPhysicalMaterial;
  waterTopMat: THREE.MeshPhysicalMaterial;
  cupGlassMat: THREE.MeshPhysicalMaterial;
  cupWaterMat: THREE.MeshPhysicalMaterial;
  capPlasticMat: THREE.MeshStandardMaterial;
  capHoleRimMat: THREE.MeshStandardMaterial;
  capHoleBoreMat: THREE.MeshBasicMaterial;
  plugMat: THREE.MeshStandardMaterial;
  spigotBodyMat: THREE.MeshStandardMaterial;
  spigotGasketMat: THREE.MeshStandardMaterial;
  spigotLeverMat: THREE.MeshStandardMaterial;
  streamMat: THREE.MeshPhysicalMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function createLabBenchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark slate epoxy laboratory tabletop
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);

  // Fine micro-grain texture
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const alpha = 0.025 + Math.random() * 0.035;
    ctx.fillStyle = `rgba(148, 163, 184, ${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp sub-grid lines
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
  ctx.lineWidth = 1;
  const subStep = 64;
  for (let p = 0; p <= size; p += subStep) {
    ctx.beginPath();
    ctx.moveTo(p + 0.5, 0);
    ctx.lineTo(p + 0.5, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p + 0.5);
    ctx.lineTo(size, p + 0.5);
    ctx.stroke();
  }

  // Major crisp lab bench grid lines
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
  ctx.lineWidth = 2;
  const step = 256;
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createJugScaleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Crisp vertical volume markings on the front-right side of the bottle
  const xStart = 640;
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.fillStyle = 'rgba(240, 249, 255, 0.95)';
  ctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const marks = [
    { frac: 0.85, label: '20L' },
    { frac: 0.68, label: '16L' },
    { frac: 0.51, label: '12L' },
    { frac: 0.34, label: '8L' },
    { frac: 0.17, label: '4L' },
  ];

  marks.forEach((m) => {
    const y = h * (1 - m.frac);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(xStart, y);
    ctx.lineTo(xStart + 44, y);
    ctx.stroke();
    ctx.fillText(m.label, xStart + 58, y);
  });

  // Minor ticks
  ctx.lineWidth = 3;
  for (let i = 1; i <= 16; i++) {
    const frac = 0.1 + i * 0.048;
    const y = h * (1 - frac);
    ctx.beginPath();
    ctx.moveTo(xStart, y);
    ctx.lineTo(xStart + 22, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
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
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterials(maxAnisotropy: number): MaterialBundle {
  const disposables: Array<{ dispose: () => void }> = [];

  const benchTex = createLabBenchTexture(maxAnisotropy);
  const jugScaleTex = createJugScaleTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  disposables.push(benchTex, jugScaleTex, shadowTex);

  const labTableMat = new THREE.MeshStandardMaterial({
    map: benchTex,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.08,
  });

  const standBaseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.35,
  });

  const standPadMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.82,
    metalness: 0.08,
  });

  // 20L transparent blue PET plastic bottle (crisp Fresnel & clearcoat rim)
  const jugPlasticMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.27,
    roughness: 0.04,
    metalness: 0.05,
    ior: 1.52,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const jugLabelMat = new THREE.MeshStandardMaterial({
    map: jugScaleTex,
    transparent: true,
    opacity: 0.92,
    roughness: 0.35,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Pale cyan-blue water inside the jug
  const waterBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.52,
    roughness: 0.05,
    metalness: 0.0,
    ior: 1.333,
    clearcoat: 0.75,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.25,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const waterTopMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.76,
    roughness: 0.03,
    metalness: 0.06,
    ior: 1.333,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6,
    side: THREE.DoubleSide,
  });

  // Clear glass cup
  const cupGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.28,
    roughness: 0.03,
    metalness: 0.04,
    ior: 1.54,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const cupWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x56bdfc,
    transparent: true,
    opacity: 0.68,
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 0.8,
    envMapIntensity: 1.2,
    side: THREE.DoubleSide,
  });

  // Dark blue plastic cap
  const capPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.42,
    metalness: 0.05,
  });

  const capHoleRimMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.35,
    metalness: 0.1,
  });

  const capHoleBoreMat = new THREE.MeshBasicMaterial({
    color: 0x091124,
  });

  // Red-orange interactive rubber plug
  const plugMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.52,
    metalness: 0.04,
    emissive: 0x000000,
  });

  // Spigot components (white/slate/blue contrast)
  const spigotBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.32,
    metalness: 0.08,
  });

  const spigotGasketMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.78,
    metalness: 0.05,
  });

  const spigotLeverMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.3,
    metalness: 0.12,
    emissive: 0x000000,
  });

  const streamMat = new THREE.MeshPhysicalMaterial({
    color: 0x67c7ff,
    transparent: true,
    opacity: 0.82,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    envMapIntensity: 1.4,
  });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });

  disposables.push(
    labTableMat,
    standBaseMat,
    standPadMat,
    jugPlasticMat,
    jugLabelMat,
    waterBodyMat,
    waterTopMat,
    cupGlassMat,
    cupWaterMat,
    capPlasticMat,
    capHoleRimMat,
    capHoleBoreMat,
    plugMat,
    spigotBodyMat,
    spigotGasketMat,
    spigotLeverMat,
    streamMat,
    contactShadowMat
  );

  return {
    labTableMat,
    standBaseMat,
    standPadMat,
    jugPlasticMat,
    jugLabelMat,
    waterBodyMat,
    waterTopMat,
    cupGlassMat,
    cupWaterMat,
    capPlasticMat,
    capHoleRimMat,
    capHoleBoreMat,
    plugMat,
    spigotBodyMat,
    spigotGasketMat,
    spigotLeverMat,
    streamMat,
    contactShadowMat,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function createLabelSprite(
  text: string,
  subtext: string | null,
  bgColor: string,
  borderColor: string,
  textColor: string,
  maxAnisotropy: number
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = subtext ? 204 : 140;
  const ctx = canvas.getContext('2d')!;

  const r = 28;
  const pad = 10;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // High-DPI rounded technical tag card
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, r);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (subtext) {
    ctx.font = '700 50px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(text, canvas.width / 2, canvas.height * 0.36);
    ctx.font = '600 38px "JetBrains Mono", monospace';
    ctx.fillText(subtext, canvas.width / 2, canvas.height * 0.72);
  } else {
    ctx.font = '700 50px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 20;
  const aspect = canvas.width / canvas.height;
  const scaleH = subtext ? 0.42 : 0.3;
  sprite.scale.set(scaleH * aspect, scaleH, 1);
  return sprite;
}
