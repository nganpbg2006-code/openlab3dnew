import * as THREE from 'three';
import type { ProceduralTextureBundle } from './van-thu-tuc';

const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _dummy = new THREE.Object3D();

export interface EnvironmentRig {
  group: THREE.Group;
  sunWorldPosition: THREE.Vector3;
  update: (
    elapsed: number,
    delta: number,
    lightNorm: number,
    moistureNorm: number,
    waterlogFactor: number,
    isPlaying: boolean,
  ) => {
    skyHorizonColor: THREE.Color;
    sunPos: THREE.Vector3;
  };
  dispose: () => void;
}

interface CloudCluster {
  group: THREE.Group;
  speed: number;
  baseY: number;
  phase: number;
  limitX: number;
}

export function buildEnvironment(textures: ProceduralTextureBundle): EnvironmentRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Procedural Sky Dome with smooth zenith-to-horizon vertical gradient
  const skyGeo = new THREE.SphereGeometry(58, 32, 20);
  const skyUniforms = {
    uTopColor: { value: new THREE.Color('#2d8cf0') },
    uMidColor: { value: new THREE.Color('#84ccf9') },
    uHorizonColor: { value: new THREE.Color('#dff3ff') },
    uGroundColor: { value: new THREE.Color('#b8dcbe') },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col;
        if (h >= 0.0) {
          float t1 = smoothstep(0.0, 0.28, h);
          float t2 = smoothstep(0.22, 0.85, h);
          col = mix(uHorizonColor, uMidColor, t1);
          col = mix(col, uTopColor, t2);
        } else {
          col = mix(uHorizonColor, uGroundColor, smoothstep(0.0, -0.35, h));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -10;
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // 2. Night Stars (smoothly visible as light drops toward night)
  const starCount = 260;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 46 + Math.random() * 6;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi) + 2;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xeef6ff,
    size: 0.34,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);
  disposables.push(starGeo, starMat);

  // 3. Soft Moon disc (appears gracefully opposite/high at night)
  const moonGeo = new THREE.SphereGeometry(0.62, 24, 24);
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(7.2, 7.6, -9.5);
  group.add(moonMesh);
  disposables.push(moonGeo, moonMat);

  // 4. Drifting Fluffy 3D Clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
  });
  disposables.push(cloudMat);
  const puffGeo = new THREE.SphereGeometry(1, 14, 12);
  disposables.push(puffGeo);

  const cloudConfigs = [
    { x: -11, y: 8.6, z: -12, s: 1.15, speed: 0.28 },
    { x: -2.2, y: 9.8, z: -15, s: 1.35, speed: 0.21 },
    { x: 6.5, y: 8.2, z: -11, s: 1.05, speed: 0.33 },
    { x: 14.0, y: 9.4, z: -16, s: 1.25, speed: 0.19 },
    { x: -16.0, y: 7.4, z: -14, s: 0.95, speed: 0.26 },
  ];

  const clouds: CloudCluster[] = cloudConfigs.map((cfg, idx) => {
    const cg = new THREE.Group();
    const puffs = [
      { x: 0, y: 0.12, z: 0, rx: 1.35, ry: 0.78, rz: 0.85 },
      { x: -1.05, y: -0.05, z: 0.1, rx: 0.95, ry: 0.62, rz: 0.75 },
      { x: 1.1, y: -0.08, z: -0.05, rx: 1.02, ry: 0.64, rz: 0.72 },
      { x: -0.45, y: 0.42, z: -0.1, rx: 0.86, ry: 0.68, rz: 0.72 },
      { x: 0.45, y: 0.34, z: 0.12, rx: 0.78, ry: 0.58, rz: 0.68 },
    ];
    for (const p of puffs) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.position.set(p.x, p.y, p.z);
      m.scale.set(p.rx, p.ry, p.rz);
      cg.add(m);
    }
    cg.position.set(cfg.x, cfg.y, cfg.z);
    cg.scale.setScalar(cfg.s);
    group.add(cg);
    return {
      group: cg,
      speed: cfg.speed,
      baseY: cfg.y,
      phase: idx * 1.4,
      limitX: 22,
    };
  });

  // 5. Sun Assembly (Top-Left, luminous atmospheric photosphere + feathered radial sunburst shader)
  const sunGroup = new THREE.Group();
  const sunWorldPosition = new THREE.Vector3(-4.35, 6.45, -2.0);
  sunGroup.position.copy(sunWorldPosition);

  const sunCoreGeo = new THREE.SphereGeometry(0.76, 32, 32);
  const sunCoreMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const sunCore = new THREE.Mesh(sunCoreGeo, sunCoreMat);
  sunGroup.add(sunCore);

  // Soft wide atmospheric corona sprite
  const sunCoronaMat = new THREE.SpriteMaterial({
    map: textures.sunGlow,
    color: 0xffc84a,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunCorona = new THREE.Sprite(sunCoronaMat);
  sunCorona.scale.set(5.6, 5.6, 1);
  sunGroup.add(sunCorona);

  // Feathered radial atmospheric sunburst halo (smooth GLSL light-sheen, zero hard geometry spikes!)
  const haloUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.72 },
    uColorInner: { value: new THREE.Color('#fff7cc') },
    uColorOuter: { value: new THREE.Color('#f59e0b') },
  };
  const haloGeo = new THREE.PlaneGeometry(6.8, 6.8);
  const haloMat = new THREE.ShaderMaterial({
    uniforms: haloUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        // Billboard cleanly toward camera so halo always looks soft and radial
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mvCenter.xy += position.xy;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorInner;
      uniform vec3 uColorOuter;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        // Subtle organic multi-frequency radial sheen (no cartoonish spikes)
        float rays1 = 0.5 + 0.5 * sin(angle * 8.0 + uTime * 0.35);
        float rays2 = 0.5 + 0.5 * sin(angle * 14.0 - uTime * 0.22);
        float rayFactor = mix(0.68, 1.0, pow(rays1 * 0.6 + rays2 * 0.4, 1.8));

        float radialFalloff = pow(1.0 - smoothstep(0.10, 1.0, r), 2.5);
        float coreGlow = exp(-r * 4.2) * 0.65;
        float alpha = clamp((radialFalloff * rayFactor * 0.52 + coreGlow) * uOpacity, 0.0, 1.0);
        vec3 col = mix(uColorOuter, uColorInner, exp(-r * 2.4));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const sunHaloMesh = new THREE.Mesh(haloGeo, haloMat);
  sunGroup.add(sunHaloMesh);
  group.add(sunGroup);
  disposables.push(sunCoreGeo, sunCoreMat, sunCoronaMat, haloGeo, haloMat);

  // 6. Three-Layer Geological Soil Cross-Section Block (Flat Front Face at Z = 0)
  // Block dimensions: Width X = 10.6 (-5.3 to +5.3), Height Y = 3.85 (0 down to -3.85), Depth Z = 5.4 (0 back to -5.4)
  const blockW = 10.6;
  const blockH = 3.85;
  const blockD = 5.4;

  const soilGeo = new THREE.BoxGeometry(blockW, blockH, blockD, 1, 1, 1);
  // Position box so top sits cleanly at Y = 0 and front cutaway face sits precisely at Z = 0!
  soilGeo.translate(0, -blockH / 2, -blockD / 2);

  const soilCutMat = new THREE.MeshStandardMaterial({
    map: textures.soilColorWet,
    bumpMap: textures.soilBump,
    bumpScale: 0.045,
    roughness: 0.94,
    metalness: 0.0,
    color: new THREE.Color('#ffffff'),
  });

  const soilTopMat = new THREE.MeshStandardMaterial({
    map: textures.grassColor,
    roughness: 0.88,
    metalness: 0.0,
    color: new THREE.Color('#ffffff'),
  });

  const soilBottomMat = new THREE.MeshStandardMaterial({
    color: 0x3b2415,
    roughness: 0.98,
    metalness: 0.0,
  });

  // BoxGeometry material order: [+x, -x, +y (top), -y (bottom), +z (front cross-section), -z (back)]
  const soilBlock = new THREE.Mesh(soilGeo, [
    soilCutMat,
    soilCutMat,
    soilTopMat,
    soilBottomMat,
    soilCutMat,
    soilCutMat,
  ]);
  soilBlock.receiveShadow = true;
  soilBlock.castShadow = true;
  group.add(soilBlock);
  disposables.push(soilGeo, soilCutMat, soilTopMat, soilBottomMat);

  // Sculpted grass turf lip along the top rim so the soil-grass transition looks natural & lush
  const turfGeo = new THREE.BoxGeometry(blockW + 0.06, 0.16, blockD + 0.04, 24, 1, 12);
  const turfPos = turfGeo.attributes.position;
  for (let i = 0; i < turfPos.count; i++) {
    const x = turfPos.getX(i);
    const y = turfPos.getY(i);
    const z = turfPos.getZ(i);
    if (y > 0) {
      // Gentle natural mounding, rising softly near trunk base (0, 0, -0.35)
      const dist = Math.hypot(x, z + blockD * 0.42);
      const mound = Math.exp(-dist * 0.35) * 0.12;
      const ripple = Math.sin(x * 1.1) * Math.cos(z * 1.1) * 0.03;
      turfPos.setY(i, y + mound + ripple);
    }
  }
  turfGeo.computeVertexNormals();
  turfGeo.translate(0, 0.08, -blockD / 2);

  const turfMat = new THREE.MeshStandardMaterial({
    map: textures.grassColor,
    roughness: 0.84,
    metalness: 0.0,
    color: new THREE.Color('#ffffff'),
  });
  const turfMesh = new THREE.Mesh(turfGeo, turfMat);
  turfMesh.receiveShadow = true;
  group.add(turfMesh);
  disposables.push(turfGeo, turfMat);

  // Translucent floodwater sheet & saturated front seepage veil for waterlogging (Ngập úng / Kị khí)
  const floodTopGeo = new THREE.PlaneGeometry(blockW + 0.02, blockD + 0.02, 20, 12);
  const floodTopMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.12,
    roughness: 0.1,
    metalness: 0.08,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const floodTopMesh = new THREE.Mesh(floodTopGeo, floodTopMat);
  floodTopMesh.rotation.x = -Math.PI / 2;
  floodTopMesh.position.set(0, 0.22, -blockD / 2);
  floodTopMesh.visible = false;
  floodTopMesh.renderOrder = 2;
  group.add(floodTopMesh);

  const floodFaceGeo = new THREE.PlaneGeometry(blockW, blockH * 0.62);
  const floodFaceMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.18,
    metalness: 0.06,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const floodFaceMesh = new THREE.Mesh(floodFaceGeo, floodFaceMat);
  floodFaceMesh.position.set(0, -blockH * 0.31, 0.022);
  floodFaceMesh.visible = false;
  floodFaceMesh.renderOrder = 1;
  group.add(floodFaceMesh);
  disposables.push(floodTopGeo, floodTopMat, floodFaceGeo, floodFaceMat);

  // Subtle decorative 3D soil pebbles embedded right near the Z = 0 front face
  const pebbleGeo = new THREE.DodecahedronGeometry(0.11, 1);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0x85786c,
    roughness: 0.88,
    metalness: 0.05,
  });
  const pebbleCount = 26;
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbles.castShadow = false;
  pebbles.receiveShadow = true;
  for (let i = 0; i < pebbleCount; i++) {
    const px = (Math.sin(i * 19.7) * 0.5) * (blockW - 0.8);
    const py = -1.15 - ((i * 0.6180339) % 1) * 2.45;
    const pz = 0.015;
    _dummy.position.set(px, py, pz);
    _dummy.rotation.set(i * 0.7, i * 1.3, i * 0.5);
    _dummy.scale.set(0.8 + (i % 4) * 0.3, 0.55 + (i % 3) * 0.2, 0.45);
    _dummy.updateMatrix();
    pebbles.setMatrixAt(i, _dummy.matrix);
    const shade = 0.75 + (i % 5) * 0.08;
    _colorA.setRGB(0.55 * shade, 0.48 * shade, 0.41 * shade);
    pebbles.setColorAt(i, _colorA);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
  pebbles.computeBoundingSphere();
  group.add(pebbles);
  disposables.push(pebbleGeo, pebbleMat);

  // Instanced Grass Blades across the lush meadow top surface
  const bladeGeo = new THREE.ConeGeometry(0.036, 0.34, 4);
  bladeGeo.translate(0, 0.17, 0);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.75,
    metalness: 0.0,
  });
  const bladeCount = 320;
  const grassBlades = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
  grassBlades.receiveShadow = true;
  const bladeBaseColors: THREE.Color[] = [];
  for (let i = 0; i < bladeCount; i++) {
    // Deterministic well-distributed scatter over top face avoiding exact trunk core
    const u = ((i * 0.754877666) % 1) - 0.5;
    const v = ((i * 0.56984029) % 1);
    let bx = u * (blockW - 0.4);
    let bz = -0.14 - v * (blockD - 0.35);
    if (Math.hypot(bx, bz + 0.38) < 0.48) {
      bx += bx >= 0 ? 0.55 : -0.55;
    }
    _dummy.position.set(bx, 0.14, bz);
    _dummy.rotation.set((v - 0.5) * 0.25, i * 1.7, (u) * 0.28);
    const s = 0.65 + (i % 7) * 0.11;
    _dummy.scale.set(s, s * (0.85 + (i % 5) * 0.1), s);
    _dummy.updateMatrix();
    grassBlades.setMatrixAt(i, _dummy.matrix);

    const col = new THREE.Color().setHSL(
      0.27 + ((i % 9) - 4) * 0.008,
      0.58 + (i % 4) * 0.05,
      0.34 + (i % 5) * 0.04,
    );
    bladeBaseColors.push(col);
    grassBlades.setColorAt(i, col);
  }
  grassBlades.instanceMatrix.needsUpdate = true;
  if (grassBlades.instanceColor) grassBlades.instanceColor.needsUpdate = true;
  grassBlades.computeBoundingSphere();
  group.add(grassBlades);
  disposables.push(bladeGeo, bladeMat);

  // Subtle ambient contact shadow grounding beneath the geological block
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(128, 128, 20, 128, 128, 124);
  sGrad.addColorStop(0, 'rgba(15, 23, 42, 0.26)');
  sGrad.addColorStop(0.6, 'rgba(15, 23, 42, 0.09)');
  sGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadowPlaneGeo = new THREE.PlaneGeometry(15.5, 9.5);
  const shadowPlaneMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -blockH - 0.04, -blockD / 2);
  group.add(shadowPlane);
  disposables.push(shadowTex, shadowPlaneGeo, shadowPlaneMat);

  // Palette colors for smooth Day -> Sunset -> Night interpolation
  const dayTop = new THREE.Color('#2484e8');
  const dayMid = new THREE.Color('#7cc8f8');
  const dayHorizon = new THREE.Color('#def3ff');
  const dayGround = new THREE.Color('#b6dec2');

  const duskTop = new THREE.Color('#273b6e');
  const duskMid = new THREE.Color('#d97b59');
  const duskHorizon = new THREE.Color('#fbd196');
  const duskGround = new THREE.Color('#745c52');

  const nightTop = new THREE.Color('#060d1f');
  const nightMid = new THREE.Color('#0f1f40');
  const nightHorizon = new THREE.Color('#1c3059');
  const nightGround = new THREE.Color('#0c1528');

  const dayCloud = new THREE.Color('#ffffff');
  const duskCloud = new THREE.Color('#ffd4b0');
  const nightCloud = new THREE.Color('#2c3e66');

  const wetTint = new THREE.Color('#ffffff');
  const floodedSoilTint = new THREE.Color('#8f9eb0');
  const dryTint = new THREE.Color('#e8d2b0');
  const grassLush = new THREE.Color('#ffffff');
  const grassDry = new THREE.Color('#c8b76a');

  let cloudTime = 0;
  let lastDryState = false;
  const currentHorizon = new THREE.Color().copy(dayHorizon);

  return {
    group,
    sunWorldPosition,
    update(elapsed, delta, lightNorm, moistureNorm, waterlogFactor, isPlaying) {
      if (isPlaying) {
        cloudTime += delta;
      }

      // 1. Sky colors based on lightNorm (0 = Night, 0.3 = Dusk/Dawn, 1 = Bright Day)
      if (lightNorm >= 0.32) {
        const t = (lightNorm - 0.32) / 0.68;
        skyUniforms.uTopColor.value.copy(duskTop).lerp(dayTop, t);
        skyUniforms.uMidColor.value.copy(duskMid).lerp(dayMid, t);
        skyUniforms.uHorizonColor.value.copy(duskHorizon).lerp(dayHorizon, t);
        skyUniforms.uGroundColor.value.copy(duskGround).lerp(dayGround, t);
        cloudMat.color.copy(duskCloud).lerp(dayCloud, t);
      } else {
        const t = lightNorm / 0.32;
        skyUniforms.uTopColor.value.copy(nightTop).lerp(duskTop, t);
        skyUniforms.uMidColor.value.copy(nightMid).lerp(duskMid, t);
        skyUniforms.uHorizonColor.value.copy(nightHorizon).lerp(duskHorizon, t);
        skyUniforms.uGroundColor.value.copy(nightGround).lerp(duskGround, t);
        cloudMat.color.copy(nightCloud).lerp(duskCloud, t);
      }
      currentHorizon.copy(skyUniforms.uHorizonColor.value);

      // Stars & Moon fade in smoothly below 35% light
      const nightVisibility = THREE.MathUtils.clamp((0.35 - lightNorm) / 0.32, 0, 1);
      starMat.opacity = nightVisibility * (0.78 + Math.sin(elapsed * 1.8) * 0.12);
      moonMat.opacity = nightVisibility * 0.92;
      moonMesh.visible = nightVisibility > 0.02;

      // 2. Sun arc & intensity (descends toward horizon as lightNorm -> 0)
      const sunY = THREE.MathUtils.lerp(-0.4, 6.45, Math.pow(lightNorm, 0.72));
      const sunX = THREE.MathUtils.lerp(-8.2, -4.35, lightNorm);
      sunWorldPosition.set(sunX, sunY, -2.0);
      sunGroup.position.copy(sunWorldPosition);

      const sunVis = THREE.MathUtils.smoothstep(lightNorm, 0.01, 0.18);
      sunGroup.visible = sunVis > 0.01;
      sunCore.scale.setScalar(0.76 + lightNorm * 0.28);
      const coronaSize = 3.8 + lightNorm * 2.6 + Math.sin(elapsed * 1.5) * 0.12;
      sunCorona.scale.set(coronaSize, coronaSize, 1);
      sunCoronaMat.opacity = sunVis * (0.42 + lightNorm * 0.54);

      haloUniforms.uTime.value = elapsed;
      haloUniforms.uOpacity.value = sunVis * (0.28 + lightNorm * 0.56);

      // Shift sun color warm orange when low, crisp golden white when high
      _colorA.set('#ff9944');
      _colorB.set('#fffbe0');
      sunCoreMat.color.copy(_colorA).lerp(_colorB, lightNorm);
      haloUniforms.uColorInner.value.copy(_colorA).lerp(_colorB, lightNorm * 0.85);
      _colorA.set('#ea580c');
      _colorB.set('#f59e0b');
      haloUniforms.uColorOuter.value.copy(_colorA).lerp(_colorB, lightNorm);

      // 3. Drifting Clouds
      for (const c of clouds) {
        if (isPlaying) {
          c.group.position.x += c.speed * delta;
          if (c.group.position.x > c.limitX) {
            c.group.position.x = -c.limitX;
          }
        }
        c.group.position.y = c.baseY + Math.sin(cloudTime * 0.45 + c.phase) * 0.18;
      }

      // 4. Soil & Grass moisture visual response (dry cracks + parched color below 32%)
      const isDryTexture = moistureNorm < 0.3;
      if (isDryTexture !== lastDryState) {
        soilCutMat.map = isDryTexture ? textures.soilColorDry : textures.soilColorWet;
        soilCutMat.needsUpdate = true;
        lastDryState = isDryTexture;
      }
      const dryFactor = THREE.MathUtils.clamp((0.45 - moistureNorm) / 0.45, 0, 1);
      soilCutMat.color.copy(wetTint).lerp(dryTint, dryFactor * 0.7);
      if (waterlogFactor > 0.01) {
        soilCutMat.color.lerp(floodedSoilTint, waterlogFactor * 0.42);
      }
      turfMat.color.copy(grassLush).lerp(grassDry, dryFactor * 0.85);
      soilTopMat.color.copy(grassLush).lerp(grassDry, dryFactor * 0.85);
      bladeMat.color.copy(grassLush).lerp(grassDry, dryFactor * 0.82);

      // 5. Floodwater surface & soil saturation sheen when waterlogged (Ngập úng)
      const flooded = waterlogFactor > 0.02;
      floodTopMesh.visible = flooded;
      floodFaceMesh.visible = flooded;
      if (flooded) {
        floodTopMesh.position.y = 0.17 + waterlogFactor * 0.14 + Math.sin(elapsed * 2.2) * 0.008;
        floodTopMat.opacity = waterlogFactor * 0.52;
        floodFaceMat.opacity = waterlogFactor * 0.24;
      }

      return {
        skyHorizonColor: currentHorizon,
        sunPos: sunWorldPosition,
      };
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
