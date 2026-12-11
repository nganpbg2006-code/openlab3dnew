import * as THREE from 'three';
import { INITIAL_PILE_TOP_Y, PHYSICS } from '../vat-ly/kieu-du-lieu';
import {
  createConcretePileTexture,
  createDepthRulerTexture,
  createDustTexture,
  createGeologicalCrossSectionTexture,
  createGroundSurfaceTexture,
  createHammerSteelTexture,
  createHazardStripeTexture,
  createHeightRulerTexture,
  createSkyDomeTexture,
} from './van';

export interface DustParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  life: number;
  baseScale: number;
  active: boolean;
}

export interface BuiltSceneHandles {
  pileGroup: THREE.Group;
  hammerGroup: THREE.Group;
  ballastPlates: THREE.Mesh[];
  verticalCable: THREE.Mesh;
  winchDrum: THREE.Mesh;
  frontPulley: THREE.Mesh;
  rearPulley: THREE.Mesh;
  heightRulerGroup: THREE.Group;
  heightMeasureBar: THREE.Mesh;
  heightTopTick: THREE.Mesh;
  heightPointer: THREE.Mesh;
  depthPointerGroup: THREE.Group;
  depthRulerGroup: THREE.Group;
  crossSectionVisuals: THREE.Group;
  solidFrontGround: THREE.Group;
  impactFlashRing: THREE.Mesh;
  dustParticles: DustParticle[];
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

export function buildPileDriverScene(
  scene: THREE.Scene,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): BuiltSceneHandles {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // --- 1. Atmosphere, Sky Dome & Horizon Fog ---
  const fogColor = new THREE.Color('#c8dff2');
  scene.background = fogColor;
  scene.fog = new THREE.Fog(fogColor, 42, 125);

  const skyTex = trackTex(createSkyDomeTexture(maxAnisotropy));
  const skyDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(95, 32, 20)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      }),
    ),
  );
  scene.add(skyDome);

  // --- 2. Three-Point Outdoor Construction Daylight Rig ---
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x7c5333, 0.92);
  hemiLight.position.set(0, 40, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d4, 2.45);
  sunLight.position.set(14, 24, 15);
  sunLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    sunLight.shadow.camera.left = -14;
    sunLight.shadow.camera.right = 14;
    sunLight.shadow.camera.top = 20;
    sunLight.shadow.camera.bottom = -8;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
  }
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.85);
  rimLight.position.set(-12, 12, -14);
  scene.add(rimLight);

  // --- 3. Shared Procedural Textures & PBR Materials ---
  const groundTex = trackTex(createGroundSurfaceTexture(maxAnisotropy));
  const geoPlainTex = trackTex(createGeologicalCrossSectionTexture(maxAnisotropy, false));
  const geoLabeledTex = trackTex(createGeologicalCrossSectionTexture(maxAnisotropy, true));
  const concreteTex = trackTex(createConcretePileTexture(maxAnisotropy));
  const hammerSteelTex = trackTex(createHammerSteelTexture(maxAnisotropy));
  const hazardTex = trackTex(createHazardStripeTexture(maxAnisotropy));
  const heightRulerTex = trackTex(createHeightRulerTexture(maxAnisotropy));
  const depthRulerTex = trackTex(createDepthRulerTexture(maxAnisotropy));
  const dustTex = trackTex(createDustTexture());

  const groundSurfaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );

  const soilCutPlainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: geoPlainTex,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const soilCutLabeledMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: geoLabeledTex,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const soilDarkInnerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4a3324,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );

  const yellowSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.34,
      metalness: 0.38,
    }),
  );

  const darkYellowSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.4,
      metalness: 0.42,
    }),
  );

  const chromeRailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.94,
    }),
  );

  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      roughness: 0.38,
      metalness: 0.78,
    }),
  );

  const rubberTrackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      roughness: 0.85,
      metalness: 0.14,
    }),
  );

  const cableSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.8,
      metalness: 0.05,
    }),
  );

  const hammerBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hammerSteelTex,
      roughness: 0.3,
      metalness: 0.84,
    }),
  );

  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.46,
      metalness: 0.18,
    }),
  );

  const cabinGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f2d52,
      roughness: 0.08,
      metalness: 0.92,
    }),
  );

  // --- 4. Terrain & Geological Cross-Section (Z = 0) ---
  const cutawayDepth = 4.6;
  const socketHalf = PHYSICS.PILE_RADIUS + 0.03; // 0.28 m -> clean 3cm bore clearance around pile

  // Main rear & outer ground extending cleanly to horizon
  const rearFarGround = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(170, 80)),
    groundSurfaceMat,
  );
  rearFarGround.rotation.x = -Math.PI / 2;
  rearFarGround.position.set(0, 0, -50);
  rearFarGround.receiveShadow = true;
  scene.add(rearFarGround);

  const leftFarGround = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(75, 10)),
    groundSurfaceMat,
  );
  leftFarGround.rotation.x = -Math.PI / 2;
  leftFarGround.position.set(-47.5, 0, -5);
  leftFarGround.receiveShadow = true;
  scene.add(leftFarGround);

  const rightFarGround = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(75, 10)),
    groundSurfaceMat,
  );
  rightFarGround.rotation.x = -Math.PI / 2;
  rightFarGround.position.set(47.5, 0, -5);
  rightFarGround.receiveShadow = true;
  scene.add(rightFarGround);

  // Geological Cross-Section Cutaway Blocks (Left, Right, and Back Bore Socket)
  const blockW = 10.0 - socketHalf;
  const blockD = 10.0;

  const leftBlockMats = [
    soilDarkInnerMat, // +X (bore socket inner wall)
    soilDarkInnerMat, // -X
    groundSurfaceMat, // +Y (surface)
    soilDarkInnerMat, // -Y
    soilCutPlainMat, // +Z (front cutaway face at Z = 0)
    soilDarkInnerMat, // -Z
  ];
  const leftSoilBlock = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(blockW, cutawayDepth, blockD)),
    leftBlockMats,
  );
  leftSoilBlock.position.set(-(socketHalf + blockW / 2), -cutawayDepth / 2, -blockD / 2);
  leftSoilBlock.receiveShadow = true;
  scene.add(leftSoilBlock);

  const rightBlockMats = [
    soilDarkInnerMat, // +X
    soilDarkInnerMat, // -X (bore socket inner wall)
    groundSurfaceMat, // +Y
    soilDarkInnerMat, // -Y
    soilCutLabeledMat, // +Z (front cutaway face with stratum labels)
    soilDarkInnerMat, // -Z
  ];
  const rightSoilBlock = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(blockW, cutawayDepth, blockD)),
    rightBlockMats,
  );
  rightSoilBlock.position.set(socketHalf + blockW / 2, -cutawayDepth / 2, -blockD / 2);
  rightSoilBlock.receiveShadow = true;
  scene.add(rightSoilBlock);

  // Back wall directly behind the concrete pile inside the bore socket
  const backSocketD = blockD - socketHalf;
  const backSocketMats = [
    soilDarkInnerMat,
    soilDarkInnerMat,
    groundSurfaceMat,
    soilDarkInnerMat,
    soilCutPlainMat,
    soilDarkInnerMat,
  ];
  const backSocketBlock = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(socketHalf * 2, cutawayDepth, backSocketD)),
    backSocketMats,
  );
  backSocketBlock.position.set(0, -cutawayDepth / 2, -(socketHalf + backSocketD / 2));
  backSocketBlock.receiveShadow = true;
  scene.add(backSocketBlock);

  // Group for cutaway-only visual elements (excavation viewing floor & clean retaining frame)
  const crossSectionVisuals = new THREE.Group();
  scene.add(crossSectionVisuals);

  // Subtle dark slate viewing trench floor beneath the cutaway
  const trenchFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b3531,
      roughness: 0.95,
      metalness: 0.05,
    }),
  );
  const trenchFloor = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(170, 85)),
    trenchFloorMat,
  );
  trenchFloor.rotation.x = -Math.PI / 2;
  trenchFloor.position.set(0, -cutawayDepth - 0.02, 42.5);
  trenchFloor.receiveShadow = true;
  crossSectionVisuals.add(trenchFloor);

  // Subtle horizontal ground-level datum strip along Z = 0.02 so "Mặt đất (Y = 0)" reads crisply
  const groundLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b5842,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const leftLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(blockW, 0.06, 0.06)), groundLineMat);
  leftLip.position.set(-(socketHalf + blockW / 2), -0.02, 0.01);
  crossSectionVisuals.add(leftLip);

  const rightLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(blockW, 0.06, 0.06)), groundLineMat);
  rightLip.position.set(socketHalf + blockW / 2, -0.02, 0.01);
  crossSectionVisuals.add(rightLip);

  // Solid front terrain (shown when user turns OFF "Mặt cắt lòng đất")
  const solidFrontGround = new THREE.Group();
  solidFrontGround.visible = false;
  scene.add(solidFrontGround);

  const frontTerrainPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(170, 80)),
    groundSurfaceMat,
  );
  frontTerrainPlane.rotation.x = -Math.PI / 2;
  frontTerrainPlane.position.set(0, 0.004, 40);
  frontTerrainPlane.receiveShadow = true;
  solidFrontGround.add(frontTerrainPlane);

  // Small earthen mound ring around the pile base when solid ground is active
  const collarMound = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.45, 0.72, 0.12, 20)),
    soilDarkInnerMat,
  );
  collarMound.position.set(0, 0.05, 0);
  collarMound.receiveShadow = true;
  solidFrontGround.add(collarMound);

  // --- 5. Underground Penetration Depth Ruler (0 cm -> 260 cm) ---
  const depthRulerGroup = new THREE.Group();
  crossSectionVisuals.add(depthRulerGroup);

  // 0 cm aligns to initial pile tip Y = INITIAL_PILE_TOP_Y - PILE_TOTAL_LENGTH = -1.50 m
  const initialTipY = INITIAL_PILE_TOP_Y - PHYSICS.PILE_TOTAL_LENGTH; // -1.5 m
  // Texture covers -10 cm to +270 cm (2.80 m tall), center is at 130 cm below initialTipY = -2.80 m
  const depthBoardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: depthRulerTex,
      roughness: 0.45,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const depthRulerBoard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 2.8, 0.03)),
    depthBoardMat,
  );
  depthRulerBoard.position.set(-0.76, initialTipY - 1.3, 0.035);
  depthRulerGroup.add(depthRulerBoard);

  // Sliding red depth indicator pointer attached to current pile tip level
  const depthPointerGroup = new THREE.Group();
  depthPointerGroup.position.set(0, initialTipY, 0.07);
  depthRulerGroup.add(depthPointerGroup);

  const depthMarkerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.35,
      metalness: 0.2,
    }),
  );
  const depthGuideBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.48, 0.032, 0.025)),
    depthMarkerMat,
  );
  depthGuideBar.position.set(-0.28, 0, 0);
  depthPointerGroup.add(depthGuideBar);

  const depthArrowCone = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.065, 0.14, 4)),
    depthMarkerMat,
  );
  depthArrowCone.rotation.z = Math.PI / 2;
  depthArrowCone.position.set(-0.52, 0, 0);
  depthPointerGroup.add(depthArrowCone);

  // --- 6. Concrete Pile (Cọc bê tông) — Origin at Pile Top (Y_local = 0) ---
  const pileGroup = new THREE.Group();
  pileGroup.position.set(0, INITIAL_PILE_TOP_Y, 0);
  scene.add(pileGroup);

  const shaftLength = PHYSICS.PILE_TOTAL_LENGTH - 0.68; // 4.32 m concrete shaft
  const pileShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(PHYSICS.PILE_RADIUS, PHYSICS.PILE_RADIUS, shaftLength, 8)),
    concreteMat,
  );
  pileShaft.position.y = -0.14 - shaftLength / 2;
  pileShaft.castShadow = true;
  pileShaft.receiveShadow = true;
  pileGroup.add(pileShaft);

  // Reinforced steel pointed concrete tip shoe (bottom 0.54 m)
  const pileTip = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(PHYSICS.PILE_RADIUS, 0.035, 0.54, 8)),
    darkMetalMat,
  );
  pileTip.position.y = -PHYSICS.PILE_TOTAL_LENGTH + 0.27;
  pileTip.castShadow = true;
  pileGroup.add(pileTip);

  // Top steel driving helmet / shock cushion cap
  const cushionRing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(PHYSICS.PILE_RADIUS + 0.035, PHYSICS.PILE_RADIUS + 0.035, 0.07, 16)),
    rubberTrackMat,
  );
  cushionRing.position.y = -0.105;
  pileGroup.add(cushionRing);

  const steelCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(PHYSICS.PILE_RADIUS + 0.05, PHYSICS.PILE_RADIUS + 0.04, 0.07, 16)),
    darkMetalMat,
  );
  steelCap.position.y = -0.035;
  steelCap.castShadow = true;
  steelCap.receiveShadow = true;
  pileGroup.add(steelCap);

  // Bright machined top strike face so contact zone shines clearly on zoom
  const anvilTopDisc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(PHYSICS.PILE_RADIUS + 0.02, PHYSICS.PILE_RADIUS + 0.02, 0.012, 16)),
    chromeRailMat,
  );
  anvilTopDisc.position.y = -0.002;
  pileGroup.add(anvilTopDisc);

  // --- 7. Industrial Yellow Steel Pile Driver Rig ---
  const rigGroup = new THREE.Group();
  scene.add(rigGroup);

  const towerHeight = 16.2;
  const towerZFront = -0.44;
  const towerZBack = -1.44;
  const towerHalfX = 0.62;

  // Heavy steel base plate under the tower sitting flush on Y = 0
  const towerFootPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.75, 0.14, 1.55)),
    darkMetalMat,
  );
  towerFootPlate.position.set(0, 0.07, -0.94);
  towerFootPlate.castShadow = true;
  towerFootPlate.receiveShadow = true;
  rigGroup.add(towerFootPlate);

  // 4 Vertical Yellow Main Chords
  const chordGeo = trackGeo(new THREE.BoxGeometry(0.11, towerHeight, 0.11));
  const chordPositions: [number, number][] = [
    [-towerHalfX, towerZFront],
    [towerHalfX, towerZFront],
    [-towerHalfX, towerZBack],
    [towerHalfX, towerZBack],
  ];
  chordPositions.forEach(([cx, cz]) => {
    const chord = new THREE.Mesh(chordGeo, yellowSteelMat);
    chord.position.set(cx, towerHeight / 2 + 0.1, cz);
    chord.castShadow = true;
    chord.receiveShadow = true;
    rigGroup.add(chord);
  });

  // Truss Horizontal & Diagonal Bracing (InstancedMesh for crisp low draw-call performance)
  const bayCount = 11;
  const bayHeight = (towerHeight - 0.4) / bayCount;
  const braceGeo = trackGeo(new THREE.BoxGeometry(1, 0.055, 0.055));
  const totalBraces = bayCount * 8 + (bayCount + 1) * 4;
  const braceInstanced = new THREE.InstancedMesh(braceGeo, darkYellowSteelMat, totalBraces);
  braceInstanced.castShadow = true;
  braceInstanced.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const quat = new THREE.Quaternion();
  let braceIdx = 0;

  const addBraceSegment = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
    if (braceIdx >= totalBraces) return;
    pA.set(ax, ay, az);
    pB.set(bx, by, bz);
    mid.addVectors(pA, pB).multiplyScalar(0.5);
    dir.subVectors(pB, pA);
    const len = dir.length();
    dir.normalize();
    quat.setFromUnitVectors(xAxis, dir);
    dummy.position.copy(mid);
    dummy.quaternion.copy(quat);
    dummy.scale.set(len, 1, 1);
    dummy.updateMatrix();
    braceInstanced.setMatrixAt(braceIdx++, dummy.matrix);
  };

  for (let i = 0; i <= bayCount; i++) {
    const y = 0.25 + i * bayHeight;
    // Horizontal ring on all 4 faces
    addBraceSegment(-towerHalfX, y, towerZFront, towerHalfX, y, towerZFront);
    addBraceSegment(-towerHalfX, y, towerZBack, towerHalfX, y, towerZBack);
    addBraceSegment(-towerHalfX, y, towerZFront, -towerHalfX, y, towerZBack);
    addBraceSegment(towerHalfX, y, towerZFront, towerHalfX, y, towerZBack);

    if (i < bayCount) {
      const yNext = 0.25 + (i + 1) * bayHeight;
      const flip = i % 2 === 0;
      // Left & Right side diagonals
      addBraceSegment(
        -towerHalfX,
        flip ? y : yNext,
        towerZFront,
        -towerHalfX,
        flip ? yNext : y,
        towerZBack,
      );
      addBraceSegment(
        towerHalfX,
        flip ? y : yNext,
        towerZFront,
        towerHalfX,
        flip ? yNext : y,
        towerZBack,
      );
      // Back & Front diagonals
      addBraceSegment(
        -towerHalfX,
        flip ? y : yNext,
        towerZBack,
        towerHalfX,
        flip ? yNext : y,
        towerZBack,
      );
      addBraceSegment(
        -towerHalfX,
        flip ? yNext : y,
        towerZFront,
        towerHalfX,
        flip ? y : yNext,
        towerZFront,
      );
    }
  }
  braceInstanced.count = braceIdx;
  braceInstanced.instanceMatrix.needsUpdate = true;
  braceInstanced.computeBoundingSphere();
  rigGroup.add(braceInstanced);

  // Twin Precision Chrome Guide Rails (X = ±0.48, Z = -0.02)
  const railHeight = 15.6;
  const railGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, railHeight, 14));
  [-0.48, 0.48].forEach((rx) => {
    const rail = new THREE.Mesh(railGeo, chromeRailMat);
    rail.position.set(rx, railHeight / 2 + 0.35, -0.02);
    rail.castShadow = true;
    rigGroup.add(rail);

    // Rail stand-off brackets connecting rails back to the yellow tower
    for (let by = 0.6; by <= 15.4; by += 2.1) {
      const bracket = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.09, 0.09, 0.44)),
        darkMetalMat,
      );
      bracket.position.set(rx, by, -0.24);
      rigGroup.add(bracket);
    }
  });

  // Top Crown Headframe & Dual Grooved Pulleys
  const crownBeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.48, 0.36, 1.92)),
    yellowSteelMat,
  );
  crownBeam.position.set(0, towerHeight + 0.25, -0.68);
  crownBeam.castShadow = true;
  rigGroup.add(crownBeam);

  // Side pulley cheek plates
  [-0.14, 0.14].forEach((px) => {
    const cheek = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.62, 1.88)),
      darkMetalMat,
    );
    cheek.position.set(px, towerHeight + 0.56, -0.62);
    rigGroup.add(cheek);
  });

  const pulleyGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 20));
  const frontPulley = new THREE.Mesh(pulleyGeo, darkMetalMat);
  frontPulley.rotation.z = Math.PI / 2;
  frontPulley.position.set(0, towerHeight + 0.58, 0.0);
  rigGroup.add(frontPulley);

  const rearPulley = new THREE.Mesh(pulleyGeo, darkMetalMat);
  rearPulley.rotation.z = Math.PI / 2;
  rearPulley.position.set(0, towerHeight + 0.58, -1.32);
  rigGroup.add(rearPulley);

  // --- 8. Crawler Base, Winch House, Cabin & Hydraulic Struts ---
  const crawlerGroup = new THREE.Group();
  crawlerGroup.position.set(0, 0, -3.25);
  rigGroup.add(crawlerGroup);

  // Twin heavy crawler tracks
  [-1.35, 1.35].forEach((tx) => {
    const trackGroup = new THREE.Group();
    trackGroup.position.set(tx, 0.36, 0);
    crawlerGroup.add(trackGroup);

    const trackBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.62, 0.64, 3.35)),
      rubberTrackMat,
    );
    trackBody.castShadow = true;
    trackBody.receiveShadow = true;
    trackGroup.add(trackBody);

    // Front & rear sprockets
    [-1.65, 1.65].forEach((tz) => {
      const wheel = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.35, 0.35, 0.65, 16)),
        rubberTrackMat,
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.z = tz;
      wheel.castShadow = true;
      trackGroup.add(wheel);

      const hub = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.69, 12)),
        yellowSteelMat,
      );
      hub.rotation.z = Math.PI / 2;
      hub.position.z = tz;
      trackGroup.add(hub);
    });
  });

  // Lower chassis beam & connecting frame to tower foot
  const chassisDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.55, 0.34, 3.6)),
    darkMetalMat,
  );
  chassisDeck.position.set(0, 0.72, 0);
  chassisDeck.castShadow = true;
  chassisDeck.receiveShadow = true;
  crawlerGroup.add(chassisDeck);

  // Steel tie-beams connecting crawler chassis forward to tower base
  [-0.62, 0.62].forEach((bx) => {
    const tieBeam = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 0.22, 1.5)),
      darkMetalMat,
    );
    tieBeam.position.set(bx, 0.22, 1.75);
    tieBeam.castShadow = true;
    crawlerGroup.add(tieBeam);
  });

  // Main Yellow Machinery Housing
  const engineHouse = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.35, 1.38, 2.55)),
    yellowSteelMat,
  );
  engineHouse.position.set(-0.08, 1.58, -0.35);
  engineHouse.castShadow = true;
  engineHouse.receiveShadow = true;
  crawlerGroup.add(engineHouse);

  // Rear counterweight with hazard stripes
  const counterweight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.42, 0.85, 0.68)),
    darkMetalMat,
  );
  counterweight.position.set(0, 1.38, -1.78);
  counterweight.castShadow = true;
  crawlerGroup.add(counterweight);

  const hazardBumper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.45, 0.28, 0.08)),
    hazardMat,
  );
  hazardBumper.position.set(0, 1.08, -2.13);
  crawlerGroup.add(hazardBumper);

  // Operator Cabin on front-right of deck
  const cabinBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.95, 1.55, 1.38)),
    darkMetalMat,
  );
  cabinBody.position.set(0.84, 1.66, 0.62);
  cabinBody.castShadow = true;
  crawlerGroup.add(cabinBody);

  const cabinWindowFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.82, 0.88, 0.05)),
    cabinGlassMat,
  );
  cabinWindowFront.position.set(0.84, 1.82, 1.3);
  crawlerGroup.add(cabinWindowFront);

  const cabinWindowSide = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.88, 1.05)),
    cabinGlassMat,
  );
  cabinWindowSide.position.set(1.31, 1.82, 0.64);
  crawlerGroup.add(cabinWindowSide);

  // Exhaust Stack
  const exhaustPipe = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 1.15, 12)),
    darkMetalMat,
  );
  exhaustPipe.position.set(-0.85, 2.75, -0.85);
  crawlerGroup.add(exhaustPipe);

  // Rotating Steel Winch Drum mounted at front of machinery deck
  const winchDrum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.96, 18)),
    cableSteelMat,
  );
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.set(-0.22, 1.35, 1.12);
  winchDrum.castShadow = true;
  crawlerGroup.add(winchDrum);

  // Winch end flanges
  [-0.5, 0.5].forEach((fx) => {
    const flange = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 18)),
      yellowSteelMat,
    );
    flange.rotation.z = Math.PI / 2;
    flange.position.set(-0.22 + fx, 1.35, 1.12);
    crawlerGroup.add(flange);
  });

  // Twin Diagonal Hydraulic Support Struts (crawler -> mid tower)
  [-0.64, 0.64].forEach((sx) => {
    const start = new THREE.Vector3(sx, 1.45, -2.55);
    const end = new THREE.Vector3(sx, 7.6, -1.44);
    const strutVec = new THREE.Vector3().subVectors(end, start);
    const strutLen = strutVec.length();

    const outerCylinder = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.08, strutLen * 0.56, 12)),
      yellowSteelMat,
    );
    outerCylinder.position.copy(start).addScaledVector(strutVec, 0.28);
    outerCylinder.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      strutVec.clone().normalize(),
    );
    outerCylinder.castShadow = true;
    rigGroup.add(outerCylinder);

    const innerPiston = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.052, 0.052, strutLen * 0.52, 12)),
      chromeRailMat,
    );
    innerPiston.position.copy(start).addScaledVector(strutVec, 0.74);
    innerPiston.quaternion.copy(outerCylinder.quaternion);
    rigGroup.add(innerPiston);
  });

  // --- 9. Steel Winch Cables (Diagonal, Top Horizontal, Dynamic Vertical) ---
  const winchWorldPos = new THREE.Vector3(0, 1.55, -2.12);
  const rearPulleyTop = new THREE.Vector3(0, towerHeight + 0.84, -1.32);
  const frontPulleyTop = new THREE.Vector3(0, towerHeight + 0.84, 0.0);

  const diagVec = new THREE.Vector3().subVectors(rearPulleyTop, winchWorldPos);
  const diagCable = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.018, 0.018, diagVec.length(), 8)),
    cableSteelMat,
  );
  diagCable.position.copy(winchWorldPos).addScaledVector(diagVec, 0.5);
  diagCable.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    diagVec.clone().normalize(),
  );
  rigGroup.add(diagCable);

  const crownCable = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.32, 8)),
    cableSteelMat,
  );
  crownCable.rotation.x = Math.PI / 2;
  crownCable.position.set(0, towerHeight + 0.84, -0.66);
  rigGroup.add(crownCable);

  // Unit-height cylinder scaled dynamically each frame from frontPulley down to hammer hook
  const verticalCable = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 8)),
    cableSteelMat,
  );
  verticalCable.castShadow = true;
  rigGroup.add(verticalCable);

  // --- 10. Hammer Head (Đầu búa máy) — Origin at bottom impact face (Y_local = 0) ---
  const hammerGroup = new THREE.Group();
  scene.add(hammerGroup);

  // Hardened steel bottom anvil block
  const hammerAnvil = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.76, 0.16, 0.66)),
    darkMetalMat,
  );
  hammerAnvil.position.y = 0.08;
  hammerAnvil.castShadow = true;
  hammerAnvil.receiveShadow = true;
  hammerGroup.add(hammerAnvil);

  // Main forged heavy steel ram block
  const hammerBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.84, 1.02, 0.68)),
    hammerBodyMat,
  );
  hammerBody.position.y = 0.16 + 0.51;
  hammerBody.castShadow = true;
  hammerBody.receiveShadow = true;
  hammerGroup.add(hammerBody);

  // Top reinforcement cap & lifting shackle eye
  const hammerTopCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.74, 0.14, 0.58)),
    darkMetalMat,
  );
  hammerTopCap.position.y = 1.25;
  hammerTopCap.castShadow = true;
  hammerGroup.add(hammerTopCap);

  const liftingRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.11, 0.032, 10, 18)),
    yellowSteelMat,
  );
  liftingRing.position.y = 1.4;
  hammerGroup.add(liftingRing);

  // Twin side guide shoes wrapping around the chrome guide rails (X = ±0.48)
  [-0.48, 0.48].forEach((gx) => {
    const shoeTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.17, 0.22, 0.22)),
      yellowSteelMat,
    );
    shoeTop.position.set(gx, 1.04, -0.02);
    shoeTop.castShadow = true;
    hammerGroup.add(shoeTop);

    const shoeBot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.17, 0.22, 0.22)),
      yellowSteelMat,
    );
    shoeBot.position.set(gx, 0.34, -0.02);
    shoeBot.castShadow = true;
    hammerGroup.add(shoeBot);
  });

  // 5 Modular cast-iron ballast plates (visually reflect selected mass m: 500–3000 kg)
  const ballastPlates: THREE.Mesh[] = [];
  const ballastMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      roughness: 0.38,
      metalness: 0.78,
    }),
  );
  for (let i = 0; i < 5; i++) {
    const plate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.92, 0.11, 0.76)),
      ballastMat,
    );
    plate.position.set(0, 0.32 + i * 0.18, 0);
    plate.castShadow = true;
    plate.receiveShadow = true;
    hammerGroup.add(plate);
    ballastPlates.push(plate);
  }

  // --- 11. Height Measurement Ruler (Thước đo độ cao h: 0m -> 10m) ---
  // Tracks pileTopY dynamically so 0m is always flush with the top of the concrete pile.
  const heightRulerGroup = new THREE.Group();
  heightRulerGroup.position.set(0, INITIAL_PILE_TOP_Y, 0);
  scene.add(heightRulerGroup);

  const heightBoardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: heightRulerTex,
      roughness: 0.4,
      metalness: 0.08,
    }),
  );
  // 10.6 m tall mesh (0.3m bottom pad + 10m scale + 0.3m top pad), so y=0m sits at Y_local=0!
  const heightRulerBoard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 10.6, 0.045)),
    heightBoardMat,
  );
  heightRulerBoard.position.set(1.24, 5.0, 0.02);
  heightRulerGroup.add(heightRulerBoard);

  // Dynamic cobalt-blue height caliper bracket spanning [0, currentHeight]
  const measureBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.3,
      metalness: 0.25,
    }),
  );

  // Bottom datum tick at pile top (Y_local = 0)
  const heightBotTick = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.55, 0.036, 0.036)),
    measureBlueMat,
  );
  heightBotTick.position.set(0.72, 0, 0.04);
  heightRulerGroup.add(heightBotTick);

  // Vertical caliper shaft (scaled in Y to match currentHeight)
  const heightMeasureBar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 8)),
    measureBlueMat,
  );
  heightMeasureBar.position.set(0.84, 0.5, 0.04);
  heightRulerGroup.add(heightMeasureBar);

  // Top datum tick at hammer bottom (Y_local = currentHeight)
  const heightTopTick = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.55, 0.036, 0.036)),
    measureBlueMat,
  );
  heightTopTick.position.set(0.72, 1.0, 0.04);
  heightRulerGroup.add(heightTopTick);

  // Triangle pointer pointing right onto the meter ruler scale
  const heightPointer = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.08, 0.16, 4)),
    measureBlueMat,
  );
  heightPointer.rotation.z = -Math.PI / 2;
  heightPointer.position.set(0.95, 1.0, 0.05);
  heightRulerGroup.add(heightPointer);

  // --- 12. Impact Visual Effects (Anvil Flash Ring & Ground Dust Particle Pool) ---
  const impactFlashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const impactFlashRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.24, 0.65, 24)),
    impactFlashMat,
  );
  impactFlashRing.rotation.x = -Math.PI / 2;
  impactFlashRing.position.set(0, INITIAL_PILE_TOP_Y + 0.02, 0);
  scene.add(impactFlashRing);

  const dustParticles: DustParticle[] = [];
  for (let i = 0; i < 36; i++) {
    const mat = trackMat(
      new THREE.SpriteMaterial({
        map: dustTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    scene.add(sprite);
    dustParticles.push({
      sprite,
      vel: new THREE.Vector3(),
      age: 0,
      life: 1,
      baseScale: 0.4,
      active: false,
    });
  }

  // --- 13. Construction Site Context Props (Grounded at Y = 0) ---
  const propsGroup = new THREE.Group();
  scene.add(propsGroup);

  // Spare stacked concrete piles on wooden sleepers (left midground)
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c5836, roughness: 0.9, metalness: 0.0 }),
  );
  const spareGroup = new THREE.Group();
  spareGroup.position.set(-5.6, 0, -4.4);
  spareGroup.rotation.y = 0.22;
  propsGroup.add(spareGroup);

  [-1.5, 1.5].forEach((sz) => {
    const sleeper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.14, 0.18)), woodMat);
    sleeper.position.set(0, 0.07, sz);
    sleeper.castShadow = true;
    sleeper.receiveShadow = true;
    spareGroup.add(sleeper);
  });

  const sparePileGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 4.6, 8));
  [
    [-0.5, 0.36],
    [0.0, 0.36],
    [0.5, 0.36],
    [-0.25, 0.74],
    [0.25, 0.74],
  ].forEach(([px, py]) => {
    const p = new THREE.Mesh(sparePileGeo, concreteMat);
    p.rotation.x = Math.PI / 2;
    p.position.set(px, py, 0);
    p.castShadow = true;
    p.receiveShadow = true;
    spareGroup.add(p);
  });

  // Safety traffic cones framing the work zone (grounded on Y = 0, behind Z = -0.8)
  const coneOrangeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.48, metalness: 0.05 }),
  );
  const coneWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 }),
  );
  const coneCoords: [number, number][] = [
    [-3.8, -1.1],
    [-2.4, -1.1],
    [2.6, -1.1],
    [4.0, -1.1],
    [4.6, -4.2],
  ];
  const coneBaseGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.05, 0.36));
  const coneBodyGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.62, 12));
  const coneBandGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.1, 0.12, 12));

  coneCoords.forEach(([cx, cz]) => {
    const cone = new THREE.Group();
    cone.position.set(cx, 0, cz);

    const base = new THREE.Mesh(coneBaseGeo, darkMetalMat);
    base.position.y = 0.025;
    cone.add(base);

    const body = new THREE.Mesh(coneBodyGeo, coneOrangeMat);
    body.position.y = 0.34;
    body.castShadow = true;
    cone.add(body);

    const band = new THREE.Mesh(coneBandGeo, coneWhiteMat);
    band.position.y = 0.38;
    cone.add(band);

    propsGroup.add(cone);
  });

  // Distant site office container (far back right, grounded on Y = 0)
  const containerBlueMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.52, metalness: 0.3 }),
  );
  const siteOffice = new THREE.Group();
  siteOffice.position.set(11.5, 0, -14.5);
  siteOffice.rotation.y = -0.35;
  propsGroup.add(siteOffice);

  const officeBox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.2, 2.75, 2.6)),
    containerBlueMat,
  );
  officeBox.position.y = 1.38;
  officeBox.castShadow = true;
  officeBox.receiveShadow = true;
  siteOffice.add(officeBox);

  const officeRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.36, 0.14, 2.76)),
    darkMetalMat,
  );
  officeRoof.position.y = 2.82;
  siteOffice.add(officeRoof);

  [-1.6, 1.4].forEach((wx) => {
    const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.9, 0.06)), cabinGlassMat);
    win.position.set(wx, 1.55, 1.31);
    siteOffice.add(win);
  });

  // Distant stylized tree grove framing the construction site horizon
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.92, metalness: 0.0 }),
  );
  const foliageMat1 = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2e6b34, roughness: 0.82, metalness: 0.0 }),
  );
  const foliageMat2 = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3f823f, roughness: 0.82, metalness: 0.0 }),
  );
  const treePositions: [number, number, number][] = [
    [-19, -22, 1.15],
    [-14, -27, 0.95],
    [-8, -29, 1.25],
    [17, -23, 1.1],
    [22, -19, 0.9],
    [-23, -15, 1.0],
  ];
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 2.8, 8));
  const crownGeo1 = trackGeo(new THREE.DodecahedronGeometry(1.7, 1));
  const crownGeo2 = trackGeo(new THREE.DodecahedronGeometry(1.25, 1));

  treePositions.forEach(([tx, tz, sc], idx) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(sc);

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.4;
    tree.add(trunk);

    const c1 = new THREE.Mesh(crownGeo1, idx % 2 === 0 ? foliageMat1 : foliageMat2);
    c1.position.set(0, 3.6, 0);
    tree.add(c1);

    const c2 = new THREE.Mesh(crownGeo2, idx % 2 === 0 ? foliageMat2 : foliageMat1);
    c2.position.set(0.75, 4.45, 0.3);
    tree.add(c2);

    propsGroup.add(tree);
  });

  // --- 14. Construction Perimeter Safety Fence (rear boundary) ---
  const fencePostGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8));
  const fenceRailGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.09, 0.04));
  for (let fx = -14; fx <= 14; fx += 3.2) {
    const post = new THREE.Mesh(fencePostGeo, darkMetalMat);
    post.position.set(fx, 0.6, -9.6);
    propsGroup.add(post);

    if (fx < 14) {
      const railTop = new THREE.Mesh(fenceRailGeo, yellowSteelMat);
      railTop.position.set(fx + 1.6, 1.05, -9.6);
      propsGroup.add(railTop);

      const railBot = new THREE.Mesh(fenceRailGeo, coneWhiteMat);
      railBot.position.set(fx + 1.6, 0.62, -9.6);
      propsGroup.add(railBot);
    }
  }

  return {
    pileGroup,
    hammerGroup,
    ballastPlates,
    verticalCable,
    winchDrum,
    frontPulley,
    rearPulley,
    heightRulerGroup,
    heightMeasureBar,
    heightTopTick,
    heightPointer,
    depthPointerGroup,
    depthRulerGroup,
    crossSectionVisuals,
    solidFrontGround,
    impactFlashRing,
    dustParticles,
    disposables: {
      geometries,
      materials,
      textures,
    },
  };
}
