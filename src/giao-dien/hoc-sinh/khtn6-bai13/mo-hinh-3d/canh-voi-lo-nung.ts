import * as THREE from 'three';
import type { CameraPreset } from '../du-lieu/noi-dung-hoa-hoc';
import { createSignTexture, type ProceduralTexturePack } from './van';

export interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

export interface IndustrialSceneController {
  root: THREE.Group;
  overviewCamera: CameraPose;
  interiorCamera: CameraPose;
  cameraPresets?: Partial<Record<CameraPreset, CameraPose>>;
  update: (
    dt: number,
    isRunning: boolean,
    speed: number,
    interiorView: boolean
  ) => { stageIndex: number; cycleCompleted: boolean };
  reset: () => void;
  dispose: () => void;
}

interface RockParticle {
  t: number;
  radialAngle: number;
  radialDist: number;
  rotSpeedX: number;
  rotSpeedY: number;
  baseScale: number;
  phaseOffset: number;
}

interface CoalParticle {
  t: number;
  radialAngle: number;
  radialDist: number;
  baseScale: number;
  rotSpeed: number;
}

interface AirParticle {
  t: number;
  side: -1 | 1;
  offsetZ: number;
  speedMul: number;
}

interface Co2Particle {
  t: number;
  offsetX: number;
  offsetZ: number;
  wobblePhase: number;
  scale: number;
}

// Reusable scratch objects (zero per-frame GC allocations)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _cLimestone = new THREE.Color('#B8B5AD');
const _cWarmStone = new THREE.Color('#E08A44');
const _cHotGlow = new THREE.Color('#FF5E14');
const _cCoolingLime = new THREE.Color('#F3C9A2');
const _cQuicklime = new THREE.Color('#F7F5EE');
const _cCoalDark = new THREE.Color('#1F242B');
const _cCoalEmber = new THREE.Color('#FF4500');
const _vec = new THREE.Vector3();

export function createLimeKilnScene(
  renderer: THREE.WebGLRenderer,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean
): IndustrialSceneController {
  const root = new THREE.Group();
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const castShadow = !isSoftwareGl;

  // Materials
  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#9BA6B2',
    roughness: 0.88,
    metalness: 0.05,
  });
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: '#737F8C',
    roughness: 0.9,
    metalness: 0.05,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    map: textures.steelShell,
    color: '#CBD5E1',
    roughness: 0.48,
    metalness: 0.62,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.42,
    metalness: 0.72,
  });
  const pipeMat = new THREE.MeshStandardMaterial({
    color: '#526071',
    roughness: 0.36,
    metalness: 0.78,
  });
  const safetyYellowMat = new THREE.MeshStandardMaterial({
    color: '#D97706',
    roughness: 0.45,
    metalness: 0.25,
  });
  const firebrickMat = new THREE.MeshStandardMaterial({
    map: textures.firebrick,
    roughness: 0.86,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const firebrickGlowMat = new THREE.MeshStandardMaterial({
    map: textures.firebrick,
    color: '#FF9A52',
    emissive: new THREE.Color('#EA4A0A'),
    emissiveIntensity: 0.15,
    roughness: 0.8,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const cutawayGlassMat = new THREE.MeshStandardMaterial({
    color: '#B8D4EA',
    roughness: 0.18,
    metalness: 0.15,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const feedBeltTex = textures.conveyorBelt.clone();
  feedBeltTex.needsUpdate = true;
  feedBeltTex.repeat.set(1, 6);
  const feedBeltMat = new THREE.MeshStandardMaterial({
    map: feedBeltTex,
    roughness: 0.82,
    metalness: 0.08,
  });

  // =========================================================================
  // 1. CONTACT SHADOW & BỆ ĐỠ LÒ (FOUNDATION BASE)
  // =========================================================================
  const contactShadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 14),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  contactShadowMesh.rotation.x = -Math.PI / 2;
  contactShadowMesh.position.set(0, 0.02, 0);
  root.add(contactShadowMesh);

  const baseGroup = new THREE.Group();
  // Main lower concrete plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 6.4), darkConcreteMat);
  plinth.position.set(0, 0.275, 0);
  plinth.castShadow = castShadow;
  plinth.receiveShadow = castShadow;
  baseGroup.add(plinth);

  // Four robust concrete support piers leaving an arched central discharge bay
  const pierOffsets: Array<[number, number]> = [
    [-2.15, -2.0],
    [2.15, -2.0],
    [-2.15, 2.0],
    [2.15, 2.0],
  ];
  pierOffsets.forEach(([px, pz]) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.25, 1.3), concreteMat);
    pier.position.set(px, 1.65, pz);
    pier.castShadow = castShadow;
    pier.receiveShadow = castShadow;
    baseGroup.add(pier);
  });

  // Upper concrete ring slab supporting the kiln tower
  const upperSlab = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.55, 0.65, 32), concreteMat);
  upperSlab.position.set(0, 2.95, 0);
  upperSlab.castShadow = castShadow;
  upperSlab.receiveShadow = castShadow;
  baseGroup.add(upperSlab);

  // Back support wall of discharge bay
  const backBayWall = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 0.45), darkConcreteMat);
  backBayWall.position.set(0, 1.65, -2.2);
  backBayWall.receiveShadow = castShadow;
  baseGroup.add(backBayWall);
  root.add(baseGroup);

  // =========================================================================
  // 2. THÂN LÒ NUNG VÔI DẠNG THÁP ĐỨNG (HÌNH 13.3)
  // =========================================================================
  const kilnGroup = new THREE.Group();
  const shaftBottomY = 3.25;
  const shaftHeight = 9.0;
  const shaftMidY = shaftBottomY + shaftHeight / 2;

  // Solid back 250° outer steel shell (gap facing front +Z for cutaway visibility)
  // In Three.js CylinderGeometry, theta=0 is +Z. To leave [-55°, +55°] open at +Z,
  // start at thetaStart = 0.96 rad (~55°) and span thetaLength = 2*PI - 1.92 rad (~250°).
  const cutawayHalfAngle = 0.96;
  const solidStart = cutawayHalfAngle;
  const solidLength = Math.PI * 2 - cutawayHalfAngle * 2;

  const outerShellGeo = new THREE.CylinderGeometry(2.15, 2.48, shaftHeight, 40, 1, true, solidStart, solidLength);
  const outerShell = new THREE.Mesh(outerShellGeo, steelMat);
  outerShell.position.y = shaftMidY;
  outerShell.castShadow = castShadow;
  outerShell.receiveShadow = castShadow;
  kilnGroup.add(outerShell);

  // Inner refractory brick lining (back 250° arc, slightly smaller radius so cross-section wall is visible)
  const upperBrickGeo = new THREE.CylinderGeometry(1.88, 2.02, 4.6, 36, 1, true, solidStart, solidLength);
  const upperBrick = new THREE.Mesh(upperBrickGeo, firebrickMat);
  upperBrick.position.y = 9.9;
  kilnGroup.add(upperBrick);

  // Glowing calcination zone refractory lining (middle-lower)
  const burnBrickGeo = new THREE.CylinderGeometry(2.02, 2.18, 4.4, 36, 1, true, solidStart, solidLength);
  const burnBrick = new THREE.Mesh(burnBrickGeo, firebrickGlowMat);
  burnBrick.position.y = 5.45;
  kilnGroup.add(burnBrick);

  // Cutaway wall thickness trim strips along left and right edges of the cutaway opening
  [-1, 1].forEach((side) => {
    const angle = side * cutawayHalfAngle;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.32, shaftHeight, 0.14), darkSteelMat);
    const avgR = 2.15;
    strip.position.set(Math.sin(angle) * avgR, shaftMidY, Math.cos(angle) * avgR);
    strip.rotation.y = angle + Math.PI / 2;
    strip.rotation.z = side * 0.036;
    kilnGroup.add(strip);
  });

  // Translucent front inspection glass arc (fades smoothly in interior view)
  const cutawayGlassGeo = new THREE.CylinderGeometry(
    2.17,
    2.5,
    shaftHeight - 0.1,
    24,
    1,
    true,
    -cutawayHalfAngle,
    cutawayHalfAngle * 2
  );
  const cutawayGlass = new THREE.Mesh(cutawayGlassGeo, cutawayGlassMat);
  cutawayGlass.position.y = shaftMidY;
  cutawayGlass.renderOrder = 4;
  kilnGroup.add(cutawayGlass);

  // Structural horizontal steel reinforcing rings wrapping around the solid back shell
  const ringYs = [3.6, 5.5, 7.6, 9.7, 11.8];
  ringYs.forEach((ry) => {
    const t = (ry - shaftBottomY) / shaftHeight;
    const rad = THREE.MathUtils.lerp(2.5, 2.18, t);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(rad, 0.075, 10, 40, solidLength),
      darkSteelMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = -solidStart + Math.PI / 2;
    ring.position.y = ry;
    kilnGroup.add(ring);
  });

  // Top cylindrical crown & conical charging neck
  const topCrown = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.18, 0.9, 32), steelMat);
  topCrown.position.y = 12.65;
  topCrown.castShadow = castShadow;
  kilnGroup.add(topCrown);

  // Charging hopper funnel on top (Cửa nạp đá vôi và chất đốt)
  const topHopper = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.35, 1.35, 28, 1, true), darkSteelMat);
  topHopper.position.y = 13.7;
  topHopper.castShadow = castShadow;
  kilnGroup.add(topHopper);

  // Distribution bell cone inside the top hopper (classic shaft kiln seal cone)
  const bellCone = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.72, 24), steelMat);
  bellCone.position.y = 13.2;
  kilnGroup.add(bellCone);

  // Service platform deck & safety railing near top
  const topDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 0.16, 28), darkSteelMat);
  topDeck.position.y = 12.2;
  kilnGroup.add(topDeck);

  // Railing posts around top deck
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8), safetyYellowMat);
    post.position.set(Math.sin(a) * 2.85, 12.68, Math.cos(a) * 2.85);
    kilnGroup.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.04, 8, 36), safetyYellowMat);
  topRail.rotation.x = Math.PI / 2;
  topRail.position.y = 13.1;
  kilnGroup.add(topRail);

  // Internal grate & conical discharge funnel inside base of shaft
  const dischargeCone = new THREE.Mesh(
    new THREE.CylinderGeometry(2.05, 0.95, 1.45, 28, 1, true, solidStart, solidLength),
    darkSteelMat
  );
  dischargeCone.position.y = 2.65;
  kilnGroup.add(dischargeCone);

  root.add(kilnGroup);

  // =========================================================================
  // 3. HỆ THỐNG NẠP NGUYÊN LIỆU (ĐÁ VÔI & THAN ĐÁ) + BĂNG TẢI NGHIÊNG
  // =========================================================================
  const feedGroup = new THREE.Group();
  // Ground-level raw material bins on the far left
  const limestoneBin = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.8, 2.2), concreteMat);
  limestoneBin.position.set(-10.4, 0.9, -1.2);
  limestoneBin.castShadow = castShadow;
  limestoneBin.receiveShadow = castShadow;
  feedGroup.add(limestoneBin);

  const limestoneHeap = new THREE.Mesh(
    new THREE.ConeGeometry(1.05, 0.95, 14),
    new THREE.MeshStandardMaterial({ color: '#B8B5AD', roughness: 0.92, metalness: 0.02 })
  );
  limestoneHeap.position.set(-10.4, 2.15, -1.2);
  feedGroup.add(limestoneHeap);

  const coalBin = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.8, 2.2), darkConcreteMat);
  coalBin.position.set(-10.4, 0.9, 1.35);
  coalBin.castShadow = castShadow;
  coalBin.receiveShadow = castShadow;
  feedGroup.add(coalBin);

  const coalHeap = new THREE.Mesh(
    new THREE.ConeGeometry(1.0, 0.88, 14),
    new THREE.MeshStandardMaterial({ color: '#1F242B', roughness: 0.85, metalness: 0.08 })
  );
  coalHeap.position.set(-10.4, 2.1, 1.35);
  feedGroup.add(coalHeap);

  // Signs for raw material bins
  const signLimestoneTex = createSignTexture('ĐÁ VÔI', 'CaCO₃', '#94A3B8', maxAniso);
  const signLimestone = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.66),
    new THREE.MeshStandardMaterial({ map: signLimestoneTex, roughness: 0.5 })
  );
  signLimestone.position.set(-10.4, 1.15, -0.08);
  feedGroup.add(signLimestone);

  const signCoalTex = createSignTexture('THAN ĐÁ', 'Chất đốt', '#EA580C', maxAniso);
  const signCoal = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.66),
    new THREE.MeshStandardMaterial({ map: signCoalTex, roughness: 0.5 })
  );
  signCoal.position.set(-10.4, 1.15, 2.47);
  feedGroup.add(signCoal);

  // Inclined skip/belt conveyor carrying limestone & coal from bins to top charging hopper
  const beltStart = new THREE.Vector3(-9.0, 2.2, 0.0);
  const beltEnd = new THREE.Vector3(-1.45, 14.3, 0.0);
  const beltDir = new THREE.Vector3().subVectors(beltEnd, beltStart);
  const beltLen = beltDir.length();
  const beltAngle = Math.atan2(beltDir.y, beltDir.x);

  const conveyorGroup = new THREE.Group();
  conveyorGroup.position.copy(beltStart).addScaledVector(beltDir, 0.5);
  conveyorGroup.rotation.z = beltAngle;

  const trussFrame = new THREE.Mesh(new THREE.BoxGeometry(beltLen, 0.34, 1.38), darkSteelMat);
  trussFrame.position.y = -0.18;
  trussFrame.castShadow = castShadow;
  conveyorGroup.add(trussFrame);

  // Side rails
  [-0.66, 0.66].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(beltLen, 0.24, 0.07), safetyYellowMat);
    rail.position.set(0, 0.1, rz);
    conveyorGroup.add(rail);
  });

  // Moving ribbed belt surface
  const beltSurface = new THREE.Mesh(new THREE.PlaneGeometry(1.16, beltLen), feedBeltMat);
  beltSurface.rotation.x = -Math.PI / 2;
  beltSurface.rotation.z = Math.PI / 2;
  beltSurface.position.y = 0.01;
  conveyorGroup.add(beltSurface);

  // End rollers
  const feedRollers: THREE.Mesh[] = [];
  [-beltLen / 2 + 0.15, beltLen / 2 - 0.15].forEach((rx) => {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.32, 16), steelMat);
    roller.rotation.x = Math.PI / 2;
    roller.position.set(rx, -0.05, 0);
    conveyorGroup.add(roller);
    feedRollers.push(roller);
  });
  feedGroup.add(conveyorGroup);

  // Steel support trestle legs under inclined conveyor
  [-7.2, -4.4].forEach((lx) => {
    const ratio = (lx - beltStart.x) / (beltEnd.x - beltStart.x);
    const ly = THREE.MathUtils.lerp(beltStart.y, beltEnd.y, ratio) - 0.3;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, ly, 10), darkSteelMat);
    legL.position.set(lx, ly / 2, -0.58);
    legL.castShadow = castShadow;
    feedGroup.add(legL);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, ly, 10), darkSteelMat);
    legR.position.set(lx, ly / 2, 0.58);
    legR.castShadow = castShadow;
    feedGroup.add(legR);
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.25), darkSteelMat);
    crossBar.position.set(lx, ly * 0.55, 0);
    feedGroup.add(crossBar);
  });

  // Top chute funneling conveyor output into kiln center
  const topChute = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 1.1), darkSteelMat);
  topChute.position.set(-1.1, 14.1, 0);
  topChute.rotation.z = -0.35;
  feedGroup.add(topChute);

  root.add(feedGroup);

  // =========================================================================
  // 4. CỬA CẤP KHÔNG KHÍ & QUẠT THỔI KHÍ (AIR INTAKE BLOWER & TUYERES)
  // =========================================================================
  const airGroup = new THREE.Group();
  // Blower housing on lower left
  const blowerBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.4), concreteMat);
  blowerBase.position.set(-5.3, 0.7, 0);
  blowerBase.castShadow = castShadow;
  airGroup.add(blowerBase);

  const blowerDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.85, 24), pipeMat);
  blowerDrum.rotation.x = Math.PI / 2;
  blowerDrum.position.set(-5.3, 2.25, 0);
  blowerDrum.castShadow = castShadow;
  airGroup.add(blowerDrum);

  // Spinning blower fan rotor facing front +Z
  const blowerFanGroup = new THREE.Group();
  blowerFanGroup.position.set(-5.3, 2.25, 0.46);
  const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16), darkSteelMat);
  fanHub.rotation.x = Math.PI / 2;
  blowerFanGroup.add(fanHub);
  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.05), safetyYellowMat);
    const a = (i / 6) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0);
    blade.rotation.z = a;
    blowerFanGroup.add(blade);
  }
  airGroup.add(blowerFanGroup);

  // Left air supply pipe entering lower kiln shaft
  const leftAirCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.8, 2.6, 0),
    new THREE.Vector3(-3.8, 3.6, 0),
    new THREE.Vector3(-2.1, 3.7, 0),
  ]);
  const leftAirPipe = new THREE.Mesh(new THREE.TubeGeometry(leftAirCurve, 20, 0.3, 14, false), pipeMat);
  leftAirPipe.castShadow = castShadow;
  airGroup.add(leftAirPipe);

  // Right balancing air intake pipe
  const rightAirCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.3, 2.7, 0),
    new THREE.Vector3(3.4, 3.65, 0),
    new THREE.Vector3(2.1, 3.7, 0),
  ]);
  const rightAirPipe = new THREE.Mesh(new THREE.TubeGeometry(rightAirCurve, 18, 0.28, 14, false), pipeMat);
  rightAirPipe.castShadow = castShadow;
  airGroup.add(rightAirPipe);

  const rightAirIntake = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.6, 16), darkSteelMat);
  rightAirIntake.position.set(4.45, 2.45, 0);
  rightAirIntake.rotation.z = 0.45;
  airGroup.add(rightAirIntake);

  root.add(airGroup);

  // =========================================================================
  // 5. ĐƯỜNG DẪN KHÍ & HỆ THỐNG THU KHÍ CO₂ (UPPER GAS DUCT & COLLECTOR)
  // =========================================================================
  const gasGroup = new THREE.Group();
  const gasDuctCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.85, 11.4, 0),
    new THREE.Vector3(3.6, 11.8, 0),
    new THREE.Vector3(5.3, 11.2, 0),
    new THREE.Vector3(5.8, 9.6, 0),
  ]);
  const gasDuct = new THREE.Mesh(new THREE.TubeGeometry(gasDuctCurve, 28, 0.42, 16, false), pipeMat);
  gasDuct.castShadow = castShadow;
  gasGroup.add(gasDuct);

  // Cylindrical gas collector / cyclone tank on right side
  const collectorLegs = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 2.6, 16), darkSteelMat);
  collectorLegs.position.set(5.8, 1.3, 0);
  collectorLegs.castShadow = castShadow;
  gasGroup.add(collectorLegs);

  const collectorCone = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.2, 24), steelMat);
  collectorCone.rotation.x = Math.PI;
  collectorCone.position.set(5.8, 3.6, 0);
  collectorCone.castShadow = castShadow;
  gasGroup.add(collectorCone);

  const collectorBody = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 4.9, 28), steelMat);
  collectorBody.position.set(5.8, 7.15, 0);
  collectorBody.castShadow = castShadow;
  gasGroup.add(collectorBody);

  // Exhaust chimney rising from collector tank
  const exhaustStack = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 4.4, 20), darkSteelMat);
  exhaustStack.position.set(5.8, 11.6, 0);
  exhaustStack.castShadow = castShadow;
  gasGroup.add(exhaustStack);

  const signCo2Tex = createSignTexture('HỆ THỐNG THU KHÍ', 'Khí CO₂ thoát ra', '#0284C7', maxAniso);
  const signCo2 = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 0.72),
    new THREE.MeshStandardMaterial({ map: signCo2Tex, roughness: 0.5 })
  );
  signCo2.position.set(5.8, 6.9, 1.38);
  gasGroup.add(signCo2);

  root.add(gasGroup);

  // =========================================================================
  // 6. CỬA THÁO VÔI SỐNG PHÍA DƯỚI & BÃI CHỨA SẢN PHẨM (CaO)
  // =========================================================================
  const dischargeGroup = new THREE.Group();
  // Angled steel discharge chute exiting forward-right from base of kiln
  const chutePlate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 3.2), darkSteelMat);
  chutePlate.position.set(0.7, 1.85, 1.65);
  chutePlate.rotation.x = 0.42;
  chutePlate.rotation.y = 0.38;
  chutePlate.castShadow = castShadow;
  dischargeGroup.add(chutePlate);

  // Concrete product bay floor apron
  const limeBayWallBack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.25), concreteMat);
  limeBayWallBack.position.set(2.4, 0.45, 2.25);
  dischargeGroup.add(limeBayWallBack);

  // Growing quicklime mound (Vôi sống CaO — bright chalky white)
  const quicklimePileMat = new THREE.MeshStandardMaterial({
    color: '#F6F4EC',
    roughness: 0.95,
    metalness: 0.0,
  });
  const quicklimePile = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.35, 20), quicklimePileMat);
  quicklimePile.position.set(2.1, 0.2, 3.6);
  quicklimePile.scale.set(1.0, 0.32, 1.0);
  quicklimePile.castShadow = castShadow;
  quicklimePile.receiveShadow = castShadow;
  dischargeGroup.add(quicklimePile);

  // Prominent 3D signage plaque for Quicklime product
  const signLimeTex = createSignTexture('VÔI SỐNG (CaO)', 'Sản phẩm sau nung', '#059669', maxAniso);
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8), darkSteelMat);
  signPost.position.set(4.15, 0.75, 3.9);
  dischargeGroup.add(signPost);

  const signLimeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 0.78),
    new THREE.MeshStandardMaterial({ map: signLimeTex, roughness: 0.45 })
  );
  signLimeMesh.position.set(4.15, 1.6, 3.9);
  signLimeMesh.rotation.y = -0.35;
  dischargeGroup.add(signLimeMesh);

  root.add(dischargeGroup);

  // =========================================================================
  // 7. VÙNG NUNG PHÁT SÁNG ĐỎ CAM (THERMAL LIGHTS + FLAME SPRITES)
  // =========================================================================
  const kilnFireLight = new THREE.PointLight('#FF6A1A', 0, 14, 1.6);
  kilnFireLight.position.set(0, 5.7, 0.6);
  root.add(kilnFireLight);

  const flameSprites: THREE.Sprite[] = [];
  const flameBasePositions: Array<[number, number, number, number]> = [
    [0, 5.3, 0.1, 3.3],
    [-0.75, 5.8, 0.3, 2.6],
    [0.72, 5.9, 0.2, 2.5],
    [0.15, 6.4, -0.25, 2.8],
    [-0.35, 4.9, 0.45, 2.3],
    [0.45, 5.0, 0.4, 2.2],
  ];
  flameBasePositions.forEach(([fx, fy, fz, fscale]) => {
    const smat = new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: '#FF8A2B',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(smat);
    sp.position.set(fx, fy, fz);
    sp.scale.set(fscale, fscale * 1.15, 1);
    root.add(sp);
    flameSprites.push(sp);
  });

  // =========================================================================
  // 8. INSTANCED MATERIAL PARTICLES (ĐÁ VÔI -> VÔI SỐNG, THAN ĐÁ, KHÔNG KHÍ, CO₂)
  // =========================================================================
  // 8a. Limestone -> Quicklime rock lumps (150 instances)
  const ROCK_COUNT = 150;
  const rockGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.88,
    metalness: 0.04,
  });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  rockMesh.frustumCulled = false;
  rockMesh.castShadow = castShadow;
  root.add(rockMesh);

  const rocks: RockParticle[] = [];
  for (let i = 0; i < ROCK_COUNT; i++) {
    rocks.push({
      t: i / ROCK_COUNT,
      radialAngle: Math.random() * Math.PI * 2,
      radialDist: 0.2 + Math.sqrt(Math.random()) * 1.35,
      rotSpeedX: (Math.random() - 0.5) * 1.4,
      rotSpeedY: (Math.random() - 0.5) * 1.4,
      baseScale: 0.72 + Math.random() * 0.55,
      phaseOffset: Math.random() * Math.PI * 2,
    });
  }

  // 8b. Coal chunks (70 instances)
  const COAL_COUNT = 70;
  const coalGeo = new THREE.OctahedronGeometry(0.21, 0);
  const coalMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.78,
    metalness: 0.12,
  });
  const coalMesh = new THREE.InstancedMesh(coalGeo, coalMat, COAL_COUNT);
  coalMesh.frustumCulled = false;
  root.add(coalMesh);

  const coals: CoalParticle[] = [];
  for (let i = 0; i < COAL_COUNT; i++) {
    coals.push({
      t: i / COAL_COUNT,
      radialAngle: Math.random() * Math.PI * 2,
      radialDist: 0.25 + Math.sqrt(Math.random()) * 1.25,
      baseScale: 0.68 + Math.random() * 0.45,
      rotSpeed: (Math.random() - 0.5) * 1.8,
    });
  }

  // 8c. Airflow particles entering lower air intakes & rising upward (54 instances)
  const AIR_COUNT = 54;
  const airGeo = new THREE.ConeGeometry(0.11, 0.34, 8);
  const airMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: new THREE.Color('#0284C7'),
    emissiveIntensity: 0.55,
    roughness: 0.25,
    transparent: true,
    opacity: 0.82,
  });
  const airMesh = new THREE.InstancedMesh(airGeo, airMat, AIR_COUNT);
  airMesh.frustumCulled = false;
  root.add(airMesh);

  const airParticles: AirParticle[] = [];
  for (let i = 0; i < AIR_COUNT; i++) {
    airParticles.push({
      t: i / AIR_COUNT,
      side: i % 2 === 0 ? -1 : 1,
      offsetZ: (Math.random() - 0.5) * 0.7,
      speedMul: 0.85 + Math.random() * 0.3,
    });
  }

  // 8d. CO2 gas bubbles rising from burning zone through gas duct & chimney (96 instances)
  const CO2_COUNT = 96;
  const co2Geo = new THREE.SphereGeometry(0.18, 10, 8);
  const co2Mat = new THREE.MeshStandardMaterial({
    color: '#E2E8F0',
    emissive: new THREE.Color('#94A3B8'),
    emissiveIntensity: 0.25,
    roughness: 0.65,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  });
  const co2Mesh = new THREE.InstancedMesh(co2Geo, co2Mat, CO2_COUNT);
  co2Mesh.frustumCulled = false;
  root.add(co2Mesh);

  const co2Particles: Co2Particle[] = [];
  for (let i = 0; i < CO2_COUNT; i++) {
    co2Particles.push({
      t: i / CO2_COUNT,
      offsetX: (Math.random() - 0.5) * 1.5,
      offsetZ: (Math.random() - 0.5) * 1.4,
      wobblePhase: Math.random() * Math.PI * 2,
      scale: 0.65 + Math.random() * 0.75,
    });
  }

  // =========================================================================
  // SIMULATION STATE & UPDATE LOOP
  // =========================================================================
  let simTime = 0;
  let heatLevel = 0;
  let pileGrowth = 0.25;
  let cycleCompleted = false;

  const updateParticleVisuals = (elapsed: number, heat: number, activeProgress: number) => {
    // 1. Update Limestone -> Quicklime rocks
    for (let i = 0; i < ROCK_COUNT; i++) {
      const r = rocks[i];
      // Stagger visibility smoothly on startup so students see material progress top -> bottom
      if (r.t > activeProgress) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        rockMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = r.t;
      let scale = r.baseScale;

      if (t < 0.24) {
        // Riding up inclined charging belt from raw limestone bin to top hopper
        const u = t / 0.24;
        _dummy.position.lerpVectors(beltStart, beltEnd, u);
        _dummy.position.y += 0.22;
        _dummy.position.z += Math.sin(r.phaseOffset) * 0.34;
        _color.copy(_cLimestone);
      } else if (t < 0.30) {
        // Dropping into top hopper and cascading inside upper shaft
        const u = (t - 0.24) / 0.06;
        const targetX = Math.cos(r.radialAngle) * r.radialDist * 0.85;
        const targetZ = Math.sin(r.radialAngle) * r.radialDist * 0.85;
        _dummy.position.set(
          THREE.MathUtils.lerp(beltEnd.x, targetX, u),
          THREE.MathUtils.lerp(14.1, 12.1, u * u),
          THREE.MathUtils.lerp(0, targetZ, u)
        );
        _color.copy(_cLimestone);
      } else if (t < 0.84) {
        // Descending vertically through the lime kiln shaft (preheat -> calcination -> cooling)
        const u = (t - 0.30) / 0.54;
        const y = THREE.MathUtils.lerp(12.1, 2.75, u);
        const radScale = THREE.MathUtils.lerp(0.82, 1.0, Math.sin(u * Math.PI));
        const px = Math.cos(r.radialAngle + u * 0.4) * r.radialDist * radScale;
        const pz = Math.sin(r.radialAngle + u * 0.4) * r.radialDist * radScale;
        _dummy.position.set(px, y, pz);

        // Color & physical transformation through zones
        if (u < 0.32) {
          // Preheating limestone
          _color.copy(_cLimestone).lerp(_cWarmStone, (u / 0.32) * 0.45 * heat);
        } else if (u < 0.66) {
          // Calcination zone: glowing incandescent red-orange (CaCO3 -> CaO + CO2)
          const zoneU = (u - 0.32) / 0.34;
          const glowPeak = Math.sin(zoneU * Math.PI);
          _color.copy(_cWarmStone).lerp(_cHotGlow, glowPeak * heat);
          scale *= 1.0 + glowPeak * 0.14 * heat;
        } else {
          // Cooling zone: transforms into bright chalky white quicklime (CaO)
          const coolU = (u - 0.66) / 0.34;
          _color.copy(_cCoolingLime).lerp(_cQuicklime, coolU);
          scale *= 1.06; // Slightly porous expanded quicklime lumps
        }
      } else {
        // Sliding out bottom discharge chute onto Quicklime (CaO) product mound
        const u = (t - 0.84) / 0.16;
        const cx = THREE.MathUtils.lerp(0.25, 2.05 + Math.cos(r.radialAngle) * 0.85, u);
        const cy = THREE.MathUtils.lerp(2.6, 0.55 + (1 - u) * 0.25, u);
        const cz = THREE.MathUtils.lerp(0.45, 3.55 + Math.sin(r.radialAngle) * 0.75, u);
        _dummy.position.set(cx, cy, cz);
        _color.copy(_cQuicklime);
        scale *= 1.08;
      }

      _dummy.rotation.set(elapsed * r.rotSpeedX + r.phaseOffset, elapsed * r.rotSpeedY, r.phaseOffset);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      rockMesh.setMatrixAt(i, _dummy.matrix);
      rockMesh.setColorAt(i, _color);
    }
    rockMesh.instanceMatrix.needsUpdate = true;
    if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;

    // 2. Update Coal chunks (fed at top, ignite and burn up inside firing zone)
    for (let i = 0; i < COAL_COUNT; i++) {
      const c = coals[i];
      if (c.t > activeProgress) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        coalMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = c.t;
      let scale = c.baseScale;
      if (t < 0.28) {
        // Moving up feed belt alongside limestone
        const u = t / 0.28;
        _dummy.position.lerpVectors(beltStart, beltEnd, u);
        _dummy.position.y += 0.22;
        _dummy.position.z += 0.24 * Math.cos(c.radialAngle);
        _color.copy(_cCoalDark);
      } else if (t < 0.35) {
        const u = (t - 0.28) / 0.07;
        const tx = Math.cos(c.radialAngle) * c.radialDist * 0.78;
        const tz = Math.sin(c.radialAngle) * c.radialDist * 0.78;
        _dummy.position.set(
          THREE.MathUtils.lerp(beltEnd.x, tx, u),
          THREE.MathUtils.lerp(14.1, 12.0, u * u),
          THREE.MathUtils.lerp(0, tz, u)
        );
        _color.copy(_cCoalDark);
      } else {
        // Descending and combusting inside firing zone
        const u = (t - 0.35) / 0.65;
        const y = THREE.MathUtils.lerp(12.0, 4.4, u);
        const px = Math.cos(c.radialAngle) * c.radialDist;
        const pz = Math.sin(c.radialAngle) * c.radialDist;
        _dummy.position.set(px, y, pz);
        if (u > 0.45) {
          const burnU = (u - 0.45) / 0.55;
          _color.copy(_cCoalDark).lerp(_cCoalEmber, Math.min(1, burnU * 1.6) * heat);
          scale *= Math.max(0.05, 1.0 - burnU * 0.92);
        } else {
          _color.copy(_cCoalDark);
        }
      }

      _dummy.rotation.set(elapsed * c.rotSpeed, c.radialAngle, elapsed * 0.5);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      coalMesh.setMatrixAt(i, _dummy.matrix);
      coalMesh.setColorAt(i, _color);
    }
    coalMesh.instanceMatrix.needsUpdate = true;
    if (coalMesh.instanceColor) coalMesh.instanceColor.needsUpdate = true;

    // 3. Update Airflow particles (entering from side lower intakes and rising upward inside shaft)
    for (let i = 0; i < AIR_COUNT; i++) {
      const a = airParticles[i];
      if (heat < 0.04) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        airMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = a.t;
      if (t < 0.38) {
        // Flowing inward through left/right air intake pipes
        const u = t / 0.38;
        const startX = a.side * 4.55;
        const endX = a.side * 1.75;
        const x = THREE.MathUtils.lerp(startX, endX, u);
        const y = THREE.MathUtils.lerp(2.75, 3.7, u);
        _dummy.position.set(x, y, a.offsetZ * 0.35);
        _dummy.rotation.set(0, 0, a.side === -1 ? -Math.PI / 2.6 : Math.PI / 2.6);
      } else {
        // Rising upward through the kiln firing zone
        const u = (t - 0.38) / 0.62;
        const x = THREE.MathUtils.lerp(a.side * 1.65, a.side * 0.45, u) + Math.sin(elapsed * 4 + i) * 0.16;
        const y = THREE.MathUtils.lerp(3.75, 8.6, u);
        _dummy.position.set(x, y, a.offsetZ);
        _dummy.rotation.set(0, 0, 0);
      }

      const fade = Math.sin(t * Math.PI);
      _dummy.scale.setScalar(0.75 * fade * heat);
      _dummy.updateMatrix();
      airMesh.setMatrixAt(i, _dummy.matrix);
    }
    airMesh.instanceMatrix.needsUpdate = true;

    // 4. Update CO2 gas particles (spawn in glowing calcination zone -> rise -> exit gas duct -> vent stack)
    for (let i = 0; i < CO2_COUNT; i++) {
      const g = co2Particles[i];
      if (heat < 0.12 || activeProgress < 0.48) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        co2Mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = g.t;
      let s = g.scale;
      if (t < 0.42) {
        // Rising inside kiln from calcination zone toward upper gas outlet
        const u = t / 0.42;
        const x = THREE.MathUtils.lerp(g.offsetX, 1.55, u * u) + Math.sin(elapsed * 2.4 + g.wobblePhase) * 0.18;
        const y = THREE.MathUtils.lerp(5.8, 11.4, u);
        const z = g.offsetZ * (1 - u * 0.7);
        _dummy.position.set(x, y, z);
        s *= THREE.MathUtils.lerp(0.65, 1.05, u);
      } else if (t < 0.68) {
        // Traveling along curved gas duct into gas collector
        const u = (t - 0.42) / 0.26;
        gasDuctCurve.getPoint(u, _vec);
        _dummy.position.copy(_vec);
        _dummy.position.z += Math.sin(elapsed * 3 + g.wobblePhase) * 0.12;
        s *= 0.9;
      } else {
        // Venting & rising smoothly out of the top of the exhaust chimney
        const u = (t - 0.68) / 0.32;
        const x = 5.8 + Math.sin(elapsed * 1.6 + g.wobblePhase) * (0.25 + u * 1.1) + u * 0.7;
        const y = THREE.MathUtils.lerp(13.6, 18.2, u);
        const z = Math.cos(elapsed * 1.4 + g.wobblePhase) * (0.2 + u * 0.85);
        _dummy.position.set(x, y, z);
        s *= THREE.MathUtils.lerp(1.1, 2.7, u) * (1 - u * 0.45);
      }

      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(Math.max(0.01, s * heat));
      _dummy.updateMatrix();
      co2Mesh.setMatrixAt(i, _dummy.matrix);
    }
    co2Mesh.instanceMatrix.needsUpdate = true;
  };

  // Initialize particles cleanly in resting state
  updateParticleVisuals(0, 0.1, 0.2);

  return {
    root,
    overviewCamera: {
      position: new THREE.Vector3(2.2, 11.2, 23.5),
      target: new THREE.Vector3(-0.6, 6.8, 0),
    },
    interiorCamera: {
      position: new THREE.Vector3(0.4, 7.1, 10.6),
      target: new THREE.Vector3(0.1, 6.2, 0),
    },
    update(dt, isRunning, speed, interiorView) {
      // Smoothly open/dim cutaway glass when inspecting interior
      const targetGlassOpacity = interiorView ? 0.05 : 0.24;
      cutawayGlassMat.opacity = THREE.MathUtils.damp(cutawayGlassMat.opacity, targetGlassOpacity, 6, dt);

      if (isRunning) {
        const effDt = dt * speed;
        simTime += effDt;

        // Ramp heat & combustion intensity smoothly
        heatLevel = THREE.MathUtils.damp(heatLevel, 1.0, 1.8, effDt);

        // Rotate blower fan & scroll feed conveyor belt synchronized with limestone lumps
        blowerFanGroup.rotation.z -= effDt * 8.5;
        feedBeltTex.offset.y -= effDt * 0.92;
        feedRollers.forEach((r) => {
          r.rotation.y -= effDt * 3.8;
        });

        // Advance rock particles continuously
        const rockRate = 0.088 * effDt;
        for (let i = 0; i < ROCK_COUNT; i++) {
          rocks[i].t = (rocks[i].t + rockRate) % 1.0;
        }

        // Advance coal particles continuously
        const coalRate = 0.092 * effDt;
        for (let i = 0; i < COAL_COUNT; i++) {
          coals[i].t = (coals[i].t + coalRate) % 1.0;
        }

        // Advance airflow particles continuously
        for (let i = 0; i < AIR_COUNT; i++) {
          airParticles[i].t = (airParticles[i].t + effDt * 0.48 * airParticles[i].speedMul) % 1.0;
        }

        // Advance CO2 gas particles continuously
        for (let i = 0; i < CO2_COUNT; i++) {
          co2Particles[i].t = (co2Particles[i].t + effDt * 0.26) % 1.0;
        }

        // Grow quicklime mound once calcined quicklime starts discharging
        if (simTime > 7.0) {
          pileGrowth = Math.min(1.0, pileGrowth + effDt * 0.055);
          if (simTime > 12.0) {
            cycleCompleted = true;
          }
        }
      }

      // Progressive wave reveal over first 10 seconds of simulation so student sees full flow
      const activeProgress = isRunning || simTime > 0 ? Math.min(1.0, 0.22 + simTime * 0.095) : 0.2;

      // Update thermal fire glow & flame flicker
      const flicker = 0.88 + Math.sin(simTime * 11.5) * 0.08 + Math.cos(simTime * 17.3) * 0.04;
      kilnFireLight.intensity = heatLevel * 12.5 * flicker;
      firebrickGlowMat.emissiveIntensity = 0.12 + heatLevel * 1.15 * flicker;

      for (let i = 0; i < flameSprites.length; i++) {
        const sp = flameSprites[i];
        const mat = sp.material as THREE.SpriteMaterial;
        const [bx, by, bz, bs] = flameBasePositions[i];
        mat.opacity = heatLevel * (0.45 + 0.25 * Math.sin(simTime * 8.0 + i * 1.7));
        sp.position.set(
          bx + Math.sin(simTime * 5.2 + i) * 0.14,
          by + Math.sin(simTime * 6.5 + i * 2.1) * 0.18,
          bz
        );
        const pulse = 0.9 + 0.16 * Math.sin(simTime * 9.0 + i);
        sp.scale.set(bs * pulse, bs * 1.18 * pulse, 1);
      }

      // Quicklime mound height
      quicklimePile.scale.set(
        THREE.MathUtils.lerp(0.65, 1.08, pileGrowth),
        THREE.MathUtils.lerp(0.24, 1.05, pileGrowth),
        THREE.MathUtils.lerp(0.65, 1.08, pileGrowth)
      );
      quicklimePile.position.y = quicklimePile.scale.y * 0.65;

      updateParticleVisuals(simTime, heatLevel, activeProgress);

      // Compute current process stage index (0..3)
      let stageIndex = 0;
      if (simTime === 0) {
        stageIndex = 0;
      } else if (simTime < 3.0) {
        stageIndex = 0;
      } else if (simTime < 5.5) {
        stageIndex = 1;
      } else if (simTime < 8.5) {
        stageIndex = 2;
      } else {
        stageIndex = 3;
      }

      return { stageIndex, cycleCompleted };
    },
    reset() {
      simTime = 0;
      heatLevel = 0;
      pileGrowth = 0.25;
      cycleCompleted = false;
      for (let i = 0; i < ROCK_COUNT; i++) {
        rocks[i].t = i / ROCK_COUNT;
      }
      for (let i = 0; i < COAL_COUNT; i++) {
        coals[i].t = i / COAL_COUNT;
      }
      for (let i = 0; i < AIR_COUNT; i++) {
        airParticles[i].t = i / AIR_COUNT;
      }
      for (let i = 0; i < CO2_COUNT; i++) {
        co2Particles[i].t = i / CO2_COUNT;
      }
      kilnFireLight.intensity = 0;
      firebrickGlowMat.emissiveIntensity = 0.12;
      flameSprites.forEach((sp) => {
        (sp.material as THREE.SpriteMaterial).opacity = 0;
      });
      quicklimePile.scale.set(0.65, 0.24, 0.65);
      quicklimePile.position.y = 0.16;
      updateParticleVisuals(0, 0.08, 0.2);
    },
    dispose() {
      feedBeltTex.dispose();
      signLimestoneTex.dispose();
      signCoalTex.dispose();
      signCo2Tex.dispose();
      signLimeTex.dispose();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        } else if ((obj as THREE.Sprite).isSprite) {
          (obj as THREE.Sprite).material.dispose();
        }
      });
    },
  };
}
