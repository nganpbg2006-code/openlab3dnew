import * as THREE from 'three';
import {
  CabbageBeakerId,
  CabbageExperimentState,
} from '../du-lieu/khoa-hoc-ph';
import {
  createBeakerScaleTexture,
  createBenchTexture,
  createContactShadowTexture,
  createRedCabbageCrossTexture,
  createRedCabbageLeafTexture,
  LabPlaqueCanvas,
} from './van';

export interface CabbageSceneCallbacks {
  onStateChange: (state: CabbageExperimentState) => void;
}

export interface CabbageSceneHandle {
  group: THREE.Group;
  clickables: THREE.Object3D[];
  startExtraction: () => void;
  testBeaker: (id: CabbageBeakerId) => void;
  testAllBeakers: () => void;
  resetExperiment: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _clearWaterColor = new THREE.Color('#dbeafe');
const _extractPurpleColor = new THREE.Color('#6d28d9');
const _acidRedColor = new THREE.Color('#f43f5e');
const _neutralPurpleColor = new THREE.Color('#7c3aed');
const _baseTealGreenColor = new THREE.Color('#0d9488');
const _tmpColor = new THREE.Color();

interface SampleBeakerObj {
  id: CabbageBeakerId;
  x: number;
  z: number;
  group: THREE.Group;
  liquidMat: THREE.MeshPhysicalMaterial;
  meniscusMat: THREE.MeshPhysicalMaterial;
  plumeMesh: THREE.Mesh;
  plumeMat: THREE.MeshBasicMaterial;
  rippleMesh: THREE.Mesh;
  rippleMat: THREE.MeshBasicMaterial;
  hoverRingMat: THREE.MeshBasicMaterial;
  plaque: LabPlaqueCanvas;
  liquidTopY: number;
  targetColor: THREE.Color;
  reactionProgress: number; // 0 = clear water, 1 = full indicator color
  reactionTarget: number;
  rippleProgress: number;
  plumeProgress: number;
}

interface CabbageShred {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  delay: number;
  duration: number;
  rotSpeed: THREE.Vector3;
  baseRot: THREE.Euler;
  scale: number;
}

interface SteamPuff {
  phase: number;
  xOff: number;
  zOff: number;
  speed: number;
  scale: number;
}

interface FallingDrop {
  mesh: THREE.Mesh;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vy: number;
  targetBeaker: SampleBeakerObj | null;
}

type PipettePhase =
  | 'idle'
  | 'move_to_extract'
  | 'dip_draw'
  | 'move_to_target'
  | 'drip'
  | 'return_home';

export function createCabbageScene(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  callbacks: CabbageSceneCallbacks
): CabbageSceneHandle {
  const group = new THREE.Group();
  const clickables: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- High-Res Procedural Textures ---
  const benchTex = track(createBenchTexture('#141b26', '#2c3a4f', maxAnisotropy));
  const shadowTex = track(createContactShadowTexture());
  const scaleTex = track(createBeakerScaleTexture(maxAnisotropy));
  const cabbageLeafTex = track(createRedCabbageLeafTexture(maxAnisotropy));
  const cabbageCrossTex = track(createRedCabbageCrossTexture(maxAnisotropy));

  // --- Dark Laboratory Basalt Benchtop (y = 0) ---
  const benchGeo = track(new THREE.BoxGeometry(11.6, 0.3, 5.6));
  const benchMat = track(
    new THREE.MeshStandardMaterial({
      map: benchTex,
      roughness: 0.34,
      metalness: 0.16,
    })
  );
  const benchMesh = new THREE.Mesh(benchGeo, benchMat);
  benchMesh.position.set(0, -0.15, 0);
  benchMesh.receiveShadow = true;
  group.add(benchMesh);

  // Dark anodized aluminum front lab edge trim
  const railGeo = track(new THREE.BoxGeometry(11.62, 0.06, 0.08));
  const railMat = track(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.25, metalness: 0.85 })
  );
  const railMesh = new THREE.Mesh(railGeo, railMat);
  railMesh.position.set(0, -0.02, 2.8);
  group.add(railMesh);

  // Subtle recessed stainless divider strip separating Step 1 (Extraction) & Step 2 (3 Test Beakers)
  const dividerGeo = track(new THREE.BoxGeometry(0.03, 0.008, 3.6));
  const dividerMat = track(
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.75 })
  );
  const dividerMesh = new THREE.Mesh(dividerGeo, dividerMat);
  dividerMesh.position.set(-0.88, 0.004, 0.35);
  group.add(dividerMesh);

  const addShadow = (x: number, z: number, r: number, opacity = 0.45) => {
    const g = track(new THREE.PlaneGeometry(r * 2, r * 2));
    const m = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity,
      })
    );
    const mesh = new THREE.Mesh(g, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.005, z);
    group.add(mesh);
  };

  // Shared single-pass transparent borosilicate glass material
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#f8fafc',
      roughness: 0.06,
      metalness: 0.1,
      transmission: 0,
      envMapIntensity: 0.8,
      transparent: true,
      opacity: 0.28,
      clearcoat: 0.85,
      clearcoatRoughness: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const scaleMat = track(
    new THREE.MeshBasicMaterial({
      map: scaleTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    })
  );

  const plaqueFrameMat = track(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.35 })
  );

  // Helper to build a sleek angled high-DPI front plaque
  const createPlaqueMesh = (
    parent: THREE.Object3D,
    plaque: LabPlaqueCanvas,
    width: number,
    height: number,
    zOffset: number
  ) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(0, height * 0.52, zOffset);
    pGroup.rotation.x = -0.44;
    parent.add(pGroup);

    const baseGeo = track(new THREE.BoxGeometry(width + 0.05, height + 0.05, 0.045));
    const baseMesh = new THREE.Mesh(baseGeo, plaqueFrameMat);
    baseMesh.castShadow = true;
    pGroup.add(baseMesh);

    const faceGeo = track(new THREE.PlaneGeometry(width, height));
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        map: plaque.texture,
        roughness: 0.42,
        metalness: 0.05,
      })
    );
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.z = 0.025;
    pGroup.add(faceMesh);
  };

  // =========================================================================
  // 1. LEFT ZONE (BƯỚC 1): 3D RED CABBAGE + WARM WATER EXTRACTION BEAKER
  // =========================================================================
  const cabbageX = -3.35;
  const cabbageZ = 0.24;
  const cabbageGroup = new THREE.Group();
  cabbageGroup.position.set(cabbageX, 0, cabbageZ);
  group.add(cabbageGroup);
  addShadow(cabbageX, cabbageZ, 1.05, 0.48);

  // Polished dark walnut botanical cutting board
  const boardGeo = track(new THREE.CylinderGeometry(0.92, 0.96, 0.09, 44));
  const boardMat = track(
    new THREE.MeshStandardMaterial({ color: '#6b4932', roughness: 0.62, metalness: 0.04 })
  );
  const boardMesh = new THREE.Mesh(boardGeo, boardMat);
  boardMesh.position.y = 0.045;
  boardMesh.castShadow = true;
  boardMesh.receiveShadow = true;
  cabbageGroup.add(boardMesh);

  // Whole sculpted 3D Red Cabbage head (16 overlapping veined cupped leaves)
  const cabbageHead = new THREE.Group();
  cabbageHead.position.set(-0.22, 0.58, -0.14);
  cabbageGroup.add(cabbageHead);

  const cabbageLeafMat = track(
    new THREE.MeshStandardMaterial({
      map: cabbageLeafTex,
      roughness: 0.48,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const coreGeo = track(new THREE.SphereGeometry(0.43, 28, 24));
  const coreMesh = new THREE.Mesh(coreGeo, cabbageLeafMat);
  coreMesh.scale.set(1.06, 0.94, 1.06);
  coreMesh.castShadow = true;
  cabbageHead.add(coreMesh);

  const outerLeafGeo = track(
    new THREE.SphereGeometry(0.48, 18, 16, 0, Math.PI * 0.78, Math.PI * 0.14, Math.PI * 0.68)
  );
  for (let i = 0; i < 16; i++) {
    const ring = i < 8 ? 0 : 1;
    const angle = (i / 8) * Math.PI * 2 + ring * 0.39;
    const leaf = new THREE.Mesh(outerLeafGeo, cabbageLeafMat);
    const sc = ring === 0 ? 0.99 + (i % 3) * 0.035 : 1.09 + (i % 3) * 0.035;
    leaf.scale.set(sc, sc * 0.95, sc);
    leaf.rotation.set(ring === 0 ? -0.18 : -0.34, angle, (i % 2 === 0 ? 1 : -1) * 0.11);
    leaf.castShadow = true;
    cabbageHead.add(leaf);
  }

  // Sliced half red cabbage showcasing vibrant purple/white concentric folds
  const sliceGroup = new THREE.Group();
  sliceGroup.position.set(0.38, 0.36, 0.32);
  sliceGroup.rotation.set(-0.3, 0.52, 0.22);
  cabbageGroup.add(sliceGroup);

  const halfDomeGeo = track(
    new THREE.SphereGeometry(0.35, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2)
  );
  const halfDome = new THREE.Mesh(halfDomeGeo, cabbageLeafMat);
  halfDome.rotation.x = -Math.PI / 2;
  halfDome.castShadow = true;
  sliceGroup.add(halfDome);

  const cutFaceGeo = track(new THREE.CircleGeometry(0.35, 28));
  const cutFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: cabbageCrossTex,
      roughness: 0.42,
      metalness: 0.02,
    })
  );
  const cutFace = new THREE.Mesh(cutFaceGeo, cutFaceMat);
  cutFace.position.z = 0.005;
  sliceGroup.add(cutFace);

  // Clickable hitbox on cabbage board -> triggers Step 1 Extraction!
  const cabbageHitGeo = track(new THREE.CylinderGeometry(0.95, 0.95, 1.1, 12));
  const invisibleHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const cabbageHit = new THREE.Mesh(cabbageHitGeo, invisibleHitMat);
  cabbageHit.position.y = 0.55;
  cabbageHit.userData.action = 'extract';
  cabbageHit.userData.hoverTarget = cabbageGroup;
  cabbageGroup.add(cabbageHit);
  clickables.push(cabbageHit);

  // --- Step 1 Extraction Beaker (Warm Water -> Deep Purple Anthocyanin) ---
  const extractX = -1.75;
  const extractZ = 0.16;
  const extractGroup = new THREE.Group();
  extractGroup.position.set(extractX, 0, extractZ);
  group.add(extractGroup);
  addShadow(extractX, extractZ, 0.85, 0.44);

  const buildBeakerWallGeo = (r: number, h: number) => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(r * 0.94, 0.0),
      new THREE.Vector2(r, 0.06),
      new THREE.Vector2(r, h * 0.94),
      new THREE.Vector2(r * 1.075, h),
      new THREE.Vector2(r * 0.975, h),
      new THREE.Vector2(r * 0.935, h * 0.94),
      new THREE.Vector2(r * 0.935, 0.07),
      new THREE.Vector2(0.0, 0.07),
    ];
    return track(new THREE.LatheGeometry(pts, 48));
  };

  const extR = 0.58;
  const extH = 1.54;
  const extLiqH = extH * 0.65;
  const extLiqTopY = 0.075 + extLiqH;

  const extWallMesh = new THREE.Mesh(buildBeakerWallGeo(extR, extH), glassMat);
  extWallMesh.renderOrder = 10;
  extWallMesh.castShadow = false;
  extractGroup.add(extWallMesh);

  const extMarkGeo = track(
    new THREE.CylinderGeometry(extR * 1.007, extR * 1.007, extH * 0.72, 36, 1, true, -Math.PI * 0.45, Math.PI * 0.9)
  );
  const extMarkMesh = new THREE.Mesh(extMarkGeo, scaleMat);
  extMarkMesh.position.y = extH * 0.48;
  extMarkMesh.renderOrder = 12;
  extractGroup.add(extMarkMesh);

  // Warm water inside extraction beaker (starts clear -> becomes deep vibrant purple)
  const extractLiquidMat = track(
    new THREE.MeshPhysicalMaterial({
      color: _clearWaterColor.clone(),
      roughness: 0.08,
      metalness: 0.05,
      transmission: 0,
      envMapIntensity: 0.8,
      transparent: true,
      opacity: 0.28,
      clearcoat: 0.8,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    })
  );
  const extLiqGeo = track(new THREE.CylinderGeometry(extR * 0.9, extR * 0.9, extLiqH, 40));
  const extLiqMesh = new THREE.Mesh(extLiqGeo, extractLiquidMat);
  extLiqMesh.position.y = 0.075 + extLiqH / 2;
  extLiqMesh.renderOrder = 4;
  extractGroup.add(extLiqMesh);

  const extMeniscusGeo = track(new THREE.TorusGeometry(extR * 0.88, 0.016, 12, 40));
  const extMeniscusMesh = new THREE.Mesh(extMeniscusGeo, extractLiquidMat);
  extMeniscusMesh.rotation.x = Math.PI / 2;
  extMeniscusMesh.position.y = extLiqTopY;
  extMeniscusMesh.renderOrder = 5;
  extractGroup.add(extMeniscusMesh);

  // Dynamic plaque for Step 1 extraction beaker
  const extractPlaque = track(new LabPlaqueCanvas(maxAnisotropy));
  const drawExtractPlaque = (extracted: boolean) => {
    if (extracted) {
      extractPlaque.draw(
        'BƯỚC 1 · ĐÃ CHIẾT XONG',
        'Dung dịch Anthocyanin',
        'Tím đậm · Chỉ thị pH',
        '#a855f7',
        true
      );
    } else {
      extractPlaque.draw(
        'BƯỚC 1 · CHIẾT CHỈ THỊ',
        'Nước bắp cải tím',
        'Nước ấm (Bấm để chiết)',
        '#94a3b8',
        false
      );
    }
  };
  drawExtractPlaque(false);
  createPlaqueMesh(extractGroup, extractPlaque, 1.24, 0.46, extR + 0.44);

  // Clickable hitbox for extraction beaker -> triggers Step 1 Extraction!
  const extHitGeo = track(new THREE.CylinderGeometry(extR + 0.08, extR + 0.08, extH + 0.1, 14));
  const extHit = new THREE.Mesh(extHitGeo, invisibleHitMat);
  extHit.position.y = extH / 2;
  extHit.userData.action = 'extract';
  extHit.userData.hoverTarget = extractGroup;
  extractGroup.add(extHit);
  clickables.push(extHit);

  // --- Subtle Rising Warm Steam Wisps Above Extraction Beaker ---
  const STEAM_COUNT = 14;
  const steamGeo = track(new THREE.SphereGeometry(0.075, 10, 10));
  const steamMat = track(
    new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    })
  );
  const steamInstanced = new THREE.InstancedMesh(steamGeo, steamMat, STEAM_COUNT);
  steamInstanced.frustumCulled = false;
  steamInstanced.renderOrder = 14;
  group.add(steamInstanced);

  const steamPuffs: SteamPuff[] = Array.from({ length: STEAM_COUNT }, (_, i) => ({
    phase: i / STEAM_COUNT,
    xOff: Math.sin(i * 2.4) * 0.22,
    zOff: Math.cos(i * 3.1) * 0.22,
    speed: 0.26 + (i % 4) * 0.05,
    scale: 0.7 + (i % 5) * 0.18,
  }));

  // --- Chopped Red Cabbage Shreds (Falling into Warm Water during Step 1) ---
  const SHRED_COUNT = 32;
  const shredGeo = track(new THREE.BoxGeometry(0.11, 0.016, 0.075));
  const shredMat = track(
    new THREE.MeshStandardMaterial({
      color: '#7e22ce',
      roughness: 0.5,
      metalness: 0.05,
    })
  );
  const shredInstanced = new THREE.InstancedMesh(shredGeo, shredMat, SHRED_COUNT);
  shredInstanced.frustumCulled = false;
  shredInstanced.renderOrder = 3;
  group.add(shredInstanced);

  const shredColor = new THREE.Color();
  const shreds: CabbageShred[] = [];
  for (let i = 0; i < SHRED_COUNT; i++) {
    const angle = (i / SHRED_COUNT) * Math.PI * 2;
    const startR = 0.08 + ((i * 23) % 30) / 100;
    const endR = 0.06 + ((i * 31) % 34) / 100;

    shreds.push({
      startPos: new THREE.Vector3(
        cabbageX + 0.45 + Math.cos(angle) * startR,
        0.13 + (i % 4) * 0.025,
        cabbageZ + 0.15 + Math.sin(angle) * startR
      ),
      endPos: new THREE.Vector3(
        extractX + Math.cos(angle * 1.7) * endR,
        0.16 + ((i * 19) % 45) / 100,
        extractZ + Math.sin(angle * 1.7) * endR
      ),
      delay: (i / SHRED_COUNT) * 0.52,
      duration: 0.65 + (i % 5) * 0.07,
      rotSpeed: new THREE.Vector3(2 + (i % 3), 3 + (i % 4), 1.5 + (i % 2)),
      baseRot: new THREE.Euler(i * 0.5, i * 1.2, i * 0.8),
      scale: 0.8 + ((i * 17) % 45) / 100,
    });

    shredColor.setHSL(0.79 + ((i % 5) - 2) * 0.015, 0.66, 0.36 + (i % 4) * 0.06);
    shredInstanced.setColorAt(i, shredColor);
  }
  if (shredInstanced.instanceColor) shredInstanced.instanceColor.needsUpdate = true;

  const placeShredsAtRest = () => {
    for (let i = 0; i < SHRED_COUNT; i++) {
      const sh = shreds[i];
      _dummy.position.copy(sh.startPos);
      _dummy.rotation.copy(sh.baseRot);
      _dummy.scale.setScalar(sh.scale);
      _dummy.updateMatrix();
      shredInstanced.setMatrixAt(i, _dummy.matrix);
    }
    shredInstanced.instanceMatrix.needsUpdate = true;
  };
  placeShredsAtRest();

  // =========================================================================
  // 2. CENTER & RIGHT ZONE (BƯỚC 2): 3 CLEAR TRANSPARENT SAMPLE BEAKERS
  // =========================================================================
  const beakerConfigs: Array<{
    id: CabbageBeakerId;
    x: number;
    targetColor: THREE.Color;
    idleTop: string;
    idleTitle: string;
    idleSub: string;
    doneTop: string;
    doneTitle: string;
    doneSub: string;
    accentHex: string;
  }> = [
    {
      id: 'acid',
      x: 0.08,
      targetColor: _acidRedColor,
      idleTop: 'CỐC 1 · DUNG DỊCH TRONG SUỐT',
      idleTitle: 'Giấm ăn / HCl (Acid)',
      idleSub: 'Chưa nhỏ bắp cải tím',
      doneTop: 'CỐC 1 · GIẤM ĂN / HCl',
      doneTitle: 'pH ≈ 2.5 → Đổi màu ĐỎ',
      doneSub: 'Môi trường Acid',
      accentHex: '#f43f5e',
    },
    {
      id: 'neutral',
      x: 1.66,
      targetColor: _neutralPurpleColor,
      idleTop: 'CỐC 2 · DUNG DỊCH TRONG SUỐT',
      idleTitle: 'Nước cất (Trung tính)',
      idleSub: 'Chưa nhỏ bắp cải tím',
      doneTop: 'CỐC 2 · NƯỚC CẤT',
      doneTitle: 'pH = 7.0 → Giữ màu TÍM',
      doneSub: 'Môi trường Trung tính',
      accentHex: '#a855f7',
    },
    {
      id: 'base',
      x: 3.24,
      targetColor: _baseTealGreenColor,
      idleTop: 'CỐC 3 · DUNG DỊCH TRONG SUỐT',
      idleTitle: 'Nước xà phòng / NaOH',
      idleSub: 'Base · Chưa nhỏ chỉ thị',
      doneTop: 'CỐC 3 · XÀ PHÒNG / NaOH',
      doneTitle: 'pH ≈ 11 → Đổi màu XANH',
      doneSub: 'Môi trường Base (Kiềm)',
      accentHex: '#10b981',
    },
  ];

  const sampleBeakers: Record<CabbageBeakerId, SampleBeakerObj> = {} as Record<
    CabbageBeakerId,
    SampleBeakerObj
  >;

  const sampleR = 0.54;
  const sampleH = 1.44;
  const sampleLiqH = sampleH * 0.65;
  const sampleLiqTopY = 0.075 + sampleLiqH;
  const sharedSampleWallGeo = buildBeakerWallGeo(sampleR, sampleH);
  const sharedSampleMarkGeo = track(
    new THREE.CylinderGeometry(
      sampleR * 1.007,
      sampleR * 1.007,
      sampleH * 0.72,
      36,
      1,
      true,
      -Math.PI * 0.45,
      Math.PI * 0.9
    )
  );
  const sharedSampleLiqGeo = track(
    new THREE.CylinderGeometry(sampleR * 0.9, sampleR * 0.9, sampleLiqH, 40)
  );
  const sharedMeniscusGeo = track(new THREE.TorusGeometry(sampleR * 0.88, 0.015, 12, 40));
  const sharedPlumeGeo = track(new THREE.SphereGeometry(sampleR * 0.42, 18, 16));
  const sharedRippleGeo = track(new THREE.RingGeometry(0.04, 0.085, 36));
  const sharedHoverRingGeo = track(new THREE.RingGeometry(sampleR * 1.06, sampleR * 1.18, 40));
  const sharedHitGeo = track(
    new THREE.CylinderGeometry(sampleR + 0.1, sampleR + 0.1, sampleH + 0.15, 14)
  );

  beakerConfigs.forEach((cfg) => {
    const z = 0.16;
    const bGroup = new THREE.Group();
    bGroup.position.set(cfg.x, 0, z);
    group.add(bGroup);
    addShadow(cfg.x, z, 0.8, 0.42);

    const wallMesh = new THREE.Mesh(sharedSampleWallGeo, glassMat);
    wallMesh.renderOrder = 10;
    wallMesh.castShadow = false;
    bGroup.add(wallMesh);

    const markMesh = new THREE.Mesh(sharedSampleMarkGeo, scaleMat);
    markMesh.position.y = sampleH * 0.48;
    markMesh.renderOrder = 12;
    bGroup.add(markMesh);

    // Initially CRYSTAL CLEAR colorless water!
    const liqMat = track(
      new THREE.MeshPhysicalMaterial({
        color: _clearWaterColor.clone(),
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0,
        envMapIntensity: 0.8,
        transparent: true,
        opacity: 0.26,
        clearcoat: 0.8,
        clearcoatRoughness: 0.06,
        depthWrite: false,
      })
    );
    const liqMesh = new THREE.Mesh(sharedSampleLiqGeo, liqMat);
    liqMesh.position.y = 0.075 + sampleLiqH / 2;
    liqMesh.renderOrder = 4;
    bGroup.add(liqMesh);

    const meniscusMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#f1f5f9',
        roughness: 0.05,
        transparent: true,
        opacity: 0.48,
        clearcoat: 1.0,
      })
    );
    const meniscusMesh = new THREE.Mesh(sharedMeniscusGeo, meniscusMat);
    meniscusMesh.rotation.x = Math.PI / 2;
    meniscusMesh.position.y = sampleLiqTopY;
    meniscusMesh.renderOrder = 5;
    bGroup.add(meniscusMesh);

    // Swirling diffusion plume inside the liquid when drops land
    const plumeMat = track(
      new THREE.MeshBasicMaterial({
        color: cfg.targetColor.clone(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const plumeMesh = new THREE.Mesh(sharedPlumeGeo, plumeMat);
    plumeMesh.position.y = sampleLiqTopY - 0.14;
    plumeMesh.renderOrder = 5;
    bGroup.add(plumeMesh);

    // Concentric surface ripple ring
    const rippleMat = track(
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const rippleMesh = new THREE.Mesh(sharedRippleGeo, rippleMat);
    rippleMesh.rotation.x = -Math.PI / 2;
    rippleMesh.position.y = sampleLiqTopY + 0.008;
    rippleMesh.renderOrder = 6;
    bGroup.add(rippleMesh);

    // Subtle bench base ring indicating clickable beaker / result state
    const hoverRingMat = track(
      new THREE.MeshBasicMaterial({
        color: '#64748b',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const hoverRing = new THREE.Mesh(sharedHoverRingGeo, hoverRingMat);
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.position.y = 0.01;
    bGroup.add(hoverRing);

    // Crisp High-DPI Front Plaque
    const plaque = track(new LabPlaqueCanvas(maxAnisotropy));
    plaque.draw(cfg.idleTop, cfg.idleTitle, cfg.idleSub, '#64748b', false);
    createPlaqueMesh(bGroup, plaque, 1.24, 0.46, sampleR + 0.44);

    // Clickable hitbox for direct 3D beaker testing
    const hitMesh = new THREE.Mesh(sharedHitGeo, invisibleHitMat);
    hitMesh.position.y = sampleH / 2;
    hitMesh.userData.action = cfg.id;
    hitMesh.userData.hoverTarget = bGroup;
    bGroup.add(hitMesh);
    clickables.push(hitMesh);

    sampleBeakers[cfg.id] = {
      id: cfg.id,
      x: cfg.x,
      z,
      group: bGroup,
      liquidMat: liqMat,
      meniscusMat,
      plumeMesh,
      plumeMat,
      rippleMesh,
      rippleMat,
      hoverRingMat,
      plaque,
      liquidTopY: sampleLiqTopY,
      targetColor: cfg.targetColor.clone(),
      reactionProgress: 0,
      reactionTarget: 0,
      rippleProgress: 1,
      plumeProgress: 1,
    };
  });

  // =========================================================================
  // 3. SINGLE SCULPTED BOROSILICATE PIPETTE (Draws Purple Extract -> Drips)
  // =========================================================================
  const pipetteHome = new THREE.Vector3(extractX, 2.28, extractZ);
  const pipetteGroup = new THREE.Group();
  pipetteGroup.position.copy(pipetteHome);
  group.add(pipetteGroup);

  const pipPts = [
    new THREE.Vector2(0.014, 0.0),
    new THREE.Vector2(0.025, 0.19),
    new THREE.Vector2(0.056, 0.36),
    new THREE.Vector2(0.056, 0.96),
    new THREE.Vector2(0.074, 0.98),
  ];
  const pipTubeGeo = track(new THREE.LatheGeometry(pipPts, 24));
  const pipTubeMesh = new THREE.Mesh(pipTubeGeo, glassMat);
  pipTubeMesh.renderOrder = 11;
  pipetteGroup.add(pipTubeMesh);

  // Internal purple Anthocyanin liquid column inside pipette (scales Y from 0 to 1 as drawn)
  const pipFluidGeo = track(new THREE.CylinderGeometry(0.042, 0.018, 0.56, 18));
  pipFluidGeo.translate(0, 0.28, 0);
  const pipFluidMat = track(
    new THREE.MeshStandardMaterial({
      color: '#8b5cf6',
      emissive: '#4c1d95',
      emissiveIntensity: 0.25,
      roughness: 0.15,
      transparent: true,
      opacity: 0.92,
    })
  );
  const pipFluidMesh = new THREE.Mesh(pipFluidGeo, pipFluidMat);
  pipFluidMesh.position.y = 0.05;
  pipFluidMesh.scale.y = 0.001;
  pipFluidMesh.visible = false;
  pipetteGroup.add(pipFluidMesh);

  // Rubber squeeze bulb at top
  const pipBulbGeo = track(new THREE.CapsuleGeometry(0.098, 0.19, 12, 18));
  const pipBulbMat = track(
    new THREE.MeshStandardMaterial({ color: '#4c1d95', roughness: 0.62, metalness: 0.05 })
  );
  const pipBulbMesh = new THREE.Mesh(pipBulbGeo, pipBulbMat);
  pipBulbMesh.position.y = 1.12;
  pipBulbMesh.castShadow = true;
  pipetteGroup.add(pipBulbMesh);

  // 3 Purple Anthocyanin droplets
  const dropGeo = track(new THREE.SphereGeometry(0.038, 14, 14));
  const dropMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#8b5cf6',
      emissive: '#5b21b6',
      emissiveIntensity: 0.35,
      roughness: 0.08,
      clearcoat: 1.0,
    })
  );
  const drops: FallingDrop[] = Array.from({ length: 3 }, () => {
    const mesh = new THREE.Mesh(dropGeo, dropMat);
    mesh.visible = false;
    mesh.scale.set(0.84, 1.42, 0.84);
    group.add(mesh);
    return { mesh, active: false, x: 0, y: 2, z: 0, vy: 0, targetBeaker: null };
  });

  // =========================================================================
  // 4. TWO-STEP STATE MACHINE & ANIMATION CHOREOGRAPHY
  // =========================================================================
  let extracted = false;
  let extracting = false;
  let extractTimer = 0;
  let extractProgress = 0; // 0 = clear warm water, 1 = deep purple Anthocyanin

  const testedState = { acid: false, neutral: false, base: false };
  const pendingQueue: CabbageBeakerId[] = [];
  let activeBeakerId: CabbageBeakerId | null = null;
  let pipettePhase: PipettePhase = 'idle';
  let phaseTimer = 0;
  let dropsSpawnedForBeaker = 0;
  let pipFillLevel = 0;

  const emitState = () => {
    callbacks.onStateChange({
      extracted,
      extracting,
      activeBeaker: activeBeakerId,
      tested: { ...testedState },
    });
  };

  const markBeakerTestedVisual = (id: CabbageBeakerId) => {
    const cfg = beakerConfigs.find((c) => c.id === id)!;
    const b = sampleBeakers[id];
    b.reactionTarget = 1;
    b.plumeProgress = 0;
    b.plaque.draw(cfg.doneTop, cfg.doneTitle, cfg.doneSub, cfg.accentHex, true);
    b.hoverRingMat.color.set(cfg.accentHex);
    b.hoverRingMat.opacity = 0.65;

    if (!testedState[id]) {
      testedState[id] = true;
      emitState();
    }
  };

  const beginNextQueuedBeaker = () => {
    if (pendingQueue.length === 0) {
      activeBeakerId = null;
      pipettePhase = 'return_home';
      phaseTimer = 0;
      emitState();
      return;
    }
    activeBeakerId = pendingQueue.shift()!;
    pipettePhase = 'move_to_extract';
    phaseTimer = 0;
    dropsSpawnedForBeaker = 0;
    emitState();
  };

  const startExtraction = () => {
    if (extracted || extracting) return;
    extracting = true;
    extractTimer = 0;
    emitState();
  };

  const enqueueBeaker = (id: CabbageBeakerId) => {
    if (activeBeakerId === id || pendingQueue.includes(id)) return;
    pendingQueue.push(id);
    if (!extracted && !extracting) {
      startExtraction();
    } else if (extracted && (pipettePhase === 'idle' || pipettePhase === 'return_home')) {
      beginNextQueuedBeaker();
    }
  };

  const testBeaker = (id: CabbageBeakerId) => {
    enqueueBeaker(id);
  };

  const testAllBeakers = () => {
    const order: CabbageBeakerId[] = ['acid', 'neutral', 'base'];
    for (const id of order) {
      if (activeBeakerId !== id && !pendingQueue.includes(id)) {
        pendingQueue.push(id);
      }
    }
    if (!extracted && !extracting) {
      startExtraction();
    } else if (extracted && (pipettePhase === 'idle' || pipettePhase === 'return_home')) {
      beginNextQueuedBeaker();
    }
  };

  const resetExperiment = () => {
    extracted = false;
    extracting = false;
    extractTimer = 0;
    extractProgress = 0;
    pendingQueue.length = 0;
    activeBeakerId = null;
    pipettePhase = 'idle';
    phaseTimer = 0;
    pipFillLevel = 0;
    pipFluidMesh.visible = false;
    pipFluidMesh.scale.y = 0.001;
    pipetteGroup.position.copy(pipetteHome);
    pipBulbMesh.scale.set(1, 1, 1);

    testedState.acid = false;
    testedState.neutral = false;
    testedState.base = false;

    // Reset extraction beaker back to clear warm water
    extractLiquidMat.color.copy(_clearWaterColor);
    extractLiquidMat.opacity = 0.28;
    drawExtractPlaque(false);
    placeShredsAtRest();

    // Reset all 3 sample beakers back to crystal-clear colorless water
    beakerConfigs.forEach((cfg) => {
      const b = sampleBeakers[cfg.id];
      b.reactionProgress = 0;
      b.reactionTarget = 0;
      b.rippleProgress = 1;
      b.plumeProgress = 1;
      b.liquidMat.color.copy(_clearWaterColor);
      b.liquidMat.opacity = 0.24;
      b.meniscusMat.color.set('#f1f5f9');
      b.meniscusMat.opacity = 0.48;
      b.rippleMat.opacity = 0;
      b.plumeMat.opacity = 0;
      b.hoverRingMat.color.set('#64748b');
      b.hoverRingMat.opacity = 0.22;
      b.plaque.draw(cfg.idleTop, cfg.idleTitle, cfg.idleSub, '#64748b', false);
    });

    for (const d of drops) {
      d.active = false;
      d.mesh.visible = false;
    }

    emitState();
  };

  // --- Frame Update Loop (Zero GC) ---
  const update = (dt: number, elapsed: number) => {
    const safeDt = Math.min(dt, 0.05);

    // 1. Subtle warm steam wisps rising from Step 1 extraction beaker
    for (let i = 0; i < STEAM_COUNT; i++) {
      const p = steamPuffs[i];
      const t = (elapsed * p.speed + p.phase) % 1;
      const y = extLiqTopY + 0.08 + t * 0.92;
      const drift = Math.sin(elapsed * 1.4 + i * 1.3) * 0.07 * t;
      _dummy.position.set(extractX + p.xOff + drift, y, extractZ + p.zOff);
      const env = Math.sin(t * Math.PI);
      _dummy.scale.setScalar(p.scale * (0.4 + env * 0.9));
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      steamInstanced.setMatrixAt(i, _dummy.matrix);
    }
    steamInstanced.instanceMatrix.needsUpdate = true;

    // 2. Step 1 Extraction Animation (Cabbage shreds fall into warm water -> water turns deep purple)
    if (extracting) {
      extractTimer += safeDt;
      let allLanded = true;
      for (let i = 0; i < SHRED_COUNT; i++) {
        const sh = shreds[i];
        const localT = THREE.MathUtils.clamp((extractTimer - sh.delay) / sh.duration, 0, 1);
        if (localT < 1) allLanded = false;

        // Parabolic arc over the beaker rim into the warm water
        const ease = localT * localT * (3 - 2 * localT);
        const arcY = Math.sin(localT * Math.PI) * 1.65;
        _dummy.position.set(
          THREE.MathUtils.lerp(sh.startPos.x, sh.endPos.x, ease),
          THREE.MathUtils.lerp(sh.startPos.y, sh.endPos.y, ease) + arcY,
          THREE.MathUtils.lerp(sh.startPos.z, sh.endPos.z, ease)
        );
        _dummy.rotation.set(
          sh.baseRot.x + localT * sh.rotSpeed.x,
          sh.baseRot.y + localT * sh.rotSpeed.y,
          sh.baseRot.z + localT * sh.rotSpeed.z
        );
        _dummy.scale.setScalar(sh.scale);
        _dummy.updateMatrix();
        shredInstanced.setMatrixAt(i, _dummy.matrix);
      }
      shredInstanced.instanceMatrix.needsUpdate = true;

      // Liquid blooms smoothly to deep purple as shreds soak
      const soakFactor = THREE.MathUtils.clamp((extractTimer - 0.35) / 1.15, 0, 1);
      extractProgress = THREE.MathUtils.damp(extractProgress, soakFactor, 5.0, safeDt);

      if (allLanded && extractTimer >= 1.5) {
        extracting = false;
        extracted = true;
        extractProgress = 1;
        drawExtractPlaque(true);
        emitState();
        if (pendingQueue.length > 0 && pipettePhase === 'idle') {
          beginNextQueuedBeaker();
        }
      }
    } else if (extracted) {
      // Gentle swirling float of steeped cabbage shreds inside the purple extract
      for (let i = 0; i < SHRED_COUNT; i++) {
        const sh = shreds[i];
        _dummy.position.set(
          sh.endPos.x + Math.sin(elapsed * 0.9 + i) * 0.025,
          sh.endPos.y + Math.cos(elapsed * 1.1 + i * 0.7) * 0.02,
          sh.endPos.z + Math.cos(elapsed * 0.8 + i) * 0.025
        );
        _dummy.rotation.set(
          sh.baseRot.x + Math.sin(elapsed * 0.7 + i) * 0.25,
          sh.baseRot.y + elapsed * 0.15,
          sh.baseRot.z
        );
        _dummy.scale.setScalar(sh.scale);
        _dummy.updateMatrix();
        shredInstanced.setMatrixAt(i, _dummy.matrix);
      }
      shredInstanced.instanceMatrix.needsUpdate = true;
    }

    // Update extraction beaker visual color & opacity
    extractLiquidMat.color.copy(_clearWaterColor).lerp(_extractPurpleColor, extractProgress);
    extractLiquidMat.opacity = THREE.MathUtils.lerp(0.28, 0.92, extractProgress);

    // 3. Step 2 Pipette Choreography (Draw Purple Extract -> Move -> Drip 3 Purple Drops)
    if (pipettePhase !== 'idle') {
      phaseTimer += safeDt;
      const targetBeaker = activeBeakerId ? sampleBeakers[activeBeakerId] : null;

      if (pipettePhase === 'move_to_extract') {
        pipetteGroup.position.x = THREE.MathUtils.damp(pipetteGroup.position.x, extractX, 9, safeDt);
        pipetteGroup.position.y = THREE.MathUtils.damp(pipetteGroup.position.y, 2.05, 9, safeDt);
        pipetteGroup.position.z = THREE.MathUtils.damp(pipetteGroup.position.z, extractZ, 9, safeDt);

        if (
          Math.abs(pipetteGroup.position.x - extractX) < 0.05 &&
          Math.abs(pipetteGroup.position.y - 2.05) < 0.08
        ) {
          pipettePhase = 'dip_draw';
          phaseTimer = 0;
        }
      } else if (pipettePhase === 'dip_draw') {
        // Dip nozzle into purple extract and draw up liquid column
        const dipY = phaseTimer < 0.32 ? 1.02 : 2.15;
        pipetteGroup.position.y = THREE.MathUtils.damp(pipetteGroup.position.y, dipY, 10, safeDt);

        const squeeze = phaseTimer < 0.18 ? Math.sin((phaseTimer / 0.18) * Math.PI) * 0.24 : 0;
        pipBulbMesh.scale.set(1 - squeeze, 1 + squeeze * 0.35, 1 - squeeze);

        if (phaseTimer > 0.16) {
          pipFillLevel = THREE.MathUtils.damp(pipFillLevel, 1.0, 9, safeDt);
        }
        if (phaseTimer >= 0.56) {
          pipettePhase = 'move_to_target';
          phaseTimer = 0;
          pipBulbMesh.scale.set(1, 1, 1);
        }
      } else if (pipettePhase === 'move_to_target' && targetBeaker) {
        pipetteGroup.position.x = THREE.MathUtils.damp(
          pipetteGroup.position.x,
          targetBeaker.x,
          8.5,
          safeDt
        );
        pipetteGroup.position.y = THREE.MathUtils.damp(pipetteGroup.position.y, 1.92, 8.5, safeDt);
        pipetteGroup.position.z = THREE.MathUtils.damp(
          pipetteGroup.position.z,
          targetBeaker.z,
          8.5,
          safeDt
        );

        if (
          Math.abs(pipetteGroup.position.x - targetBeaker.x) < 0.04 &&
          Math.abs(pipetteGroup.position.y - 1.92) < 0.06
        ) {
          pipettePhase = 'drip';
          phaseTimer = 0;
          dropsSpawnedForBeaker = 0;
        }
      } else if (pipettePhase === 'drip' && targetBeaker) {
        // Squeeze bulb 3 times & drip 3 vibrant purple drops into the clear beaker
        const cycle = (phaseTimer % 0.28) / 0.28;
        const squeeze = phaseTimer < 0.85 ? Math.sin(cycle * Math.PI) * 0.22 : 0;
        pipBulbMesh.scale.set(1 - squeeze, 1 + squeeze * 0.35, 1 - squeeze);

        if (dropsSpawnedForBeaker < 3 && phaseTimer >= 0.08 + dropsSpawnedForBeaker * 0.28) {
          const d = drops[dropsSpawnedForBeaker];
          d.active = true;
          d.x = targetBeaker.x;
          d.y = pipetteGroup.position.y - 0.02;
          d.z = targetBeaker.z;
          d.vy = -0.5;
          d.targetBeaker = targetBeaker;
          d.mesh.position.set(d.x, d.y, d.z);
          d.mesh.visible = true;
          dropsSpawnedForBeaker++;
        }

        const targetFill = Math.max(0.05, 1 - dropsSpawnedForBeaker * 0.3);
        pipFillLevel = THREE.MathUtils.damp(pipFillLevel, targetFill, 10, safeDt);

        if (phaseTimer >= 1.05) {
          pipBulbMesh.scale.set(1, 1, 1);
          beginNextQueuedBeaker();
        }
      } else if (pipettePhase === 'return_home') {
        pipFillLevel = THREE.MathUtils.damp(pipFillLevel, 0, 8, safeDt);
        pipetteGroup.position.x = THREE.MathUtils.damp(pipetteGroup.position.x, pipetteHome.x, 6, safeDt);
        pipetteGroup.position.y = THREE.MathUtils.damp(pipetteGroup.position.y, pipetteHome.y, 6, safeDt);
        pipetteGroup.position.z = THREE.MathUtils.damp(pipetteGroup.position.z, pipetteHome.z, 6, safeDt);

        if (pipetteGroup.position.distanceToSquared(pipetteHome) < 0.002) {
          pipettePhase = 'idle';
          phaseTimer = 0;
        }
      }
    } else {
      // Gentle idle hover poised above the extraction beaker
      pipetteGroup.position.y = THREE.MathUtils.damp(
        pipetteGroup.position.y,
        pipetteHome.y + Math.sin(elapsed * 1.8) * 0.035,
        5,
        safeDt
      );
    }

    // Update pipette internal fluid column height
    pipFluidMesh.visible = pipFillLevel > 0.02;
    if (pipFluidMesh.visible) {
      pipFluidMesh.scale.y = Math.max(0.01, pipFillLevel);
    }

    // 4. Update Falling Purple Drops -> Trigger Splash Ripple + Color Transformation
    for (const d of drops) {
      if (!d.active) continue;
      d.vy -= 9.5 * safeDt;
      d.y += d.vy * safeDt;
      d.mesh.position.set(d.x, d.y, d.z);

      if (d.targetBeaker && d.y <= d.targetBeaker.liquidTopY) {
        d.active = false;
        d.mesh.visible = false;
        d.targetBeaker.rippleProgress = 0;
        markBeakerTestedVisual(d.targetBeaker.id);
      }
    }

    // 5. Animate Each Sample Beaker's Clear->Vivid Color Bloom, Plume & Surface Ripples
    (['acid', 'neutral', 'base'] as CabbageBeakerId[]).forEach((id) => {
      const b = sampleBeakers[id];
      if (Math.abs(b.reactionProgress - b.reactionTarget) > 0.001) {
        b.reactionProgress = THREE.MathUtils.damp(
          b.reactionProgress,
          b.reactionTarget,
          3.4,
          safeDt
        );
        _tmpColor.copy(_clearWaterColor).lerp(b.targetColor, b.reactionProgress);
        b.liquidMat.color.copy(_tmpColor);
        b.liquidMat.opacity = THREE.MathUtils.lerp(0.24, 0.9, b.reactionProgress);

        b.meniscusMat.color.set('#f1f5f9').lerp(b.targetColor, b.reactionProgress * 0.85);
        b.meniscusMat.opacity = THREE.MathUtils.lerp(0.48, 0.92, b.reactionProgress);
      }

      // Expanding top-to-bottom diffusion plume when drops splash
      if (b.plumeProgress < 1) {
        b.plumeProgress = Math.min(1, b.plumeProgress + safeDt * 1.15);
        const s = 0.45 + b.plumeProgress * 1.55;
        b.plumeMesh.scale.set(s, s * 1.35, s);
        b.plumeMesh.position.y = b.liquidTopY - 0.1 - b.plumeProgress * 0.42;
        b.plumeMat.opacity = Math.sin(b.plumeProgress * Math.PI) * 0.55;
      } else {
        b.plumeMat.opacity = 0;
      }

      // Concentric water surface ripple
      if (b.rippleProgress < 1) {
        b.rippleProgress = Math.min(1, b.rippleProgress + safeDt * 2.1);
        const rs = 0.75 + b.rippleProgress * 5.6;
        b.rippleMesh.scale.set(rs, rs, 1);
        b.rippleMat.opacity = (1 - b.rippleProgress) * 0.78;
      } else {
        b.rippleMat.opacity = 0;
      }
    });
  };

  return {
    group,
    clickables,
    startExtraction,
    testBeaker,
    testAllBeakers,
    resetExperiment,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
