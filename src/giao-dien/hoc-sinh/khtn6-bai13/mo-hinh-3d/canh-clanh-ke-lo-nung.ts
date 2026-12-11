import * as THREE from 'three';
import type { CameraPreset } from '../du-lieu/noi-dung-hoa-hoc';
import { createSignTexture, type ProceduralTexturePack } from './van';
import type { CameraPose, IndustrialSceneController } from './canh-voi-lo-nung';

type RawKind = 'clay' | 'limestone' | 'sand';

interface ClinkerGrain {
  t: number; // Continuous 0..1 progress across the full production line
  kind: RawKind;
  laneOffset: number;
  radialAngle: number;
  tumblePhase: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  depthSlot: number;
}

interface ExhaustSmoke {
  t: number;
  driftX: number;
  driftZ: number;
  baseScale: number;
}

interface HotGasStreak {
  t: number;
  offsetY: number;
  offsetZ: number;
  phase: number;
  speedMul: number;
}

interface DustSpeck {
  t: number;
  originX: number;
  originY: number;
  originZ: number;
  driftX: number;
  driftY: number;
  phase: number;
}

// Reusable scratch math objects (zero per-frame GC allocations)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _cClay = new THREE.Color('#A86542');
const _cLimestone = new THREE.Color('#BEC2C8');
const _cSand = new THREE.Color('#CFAF6A');
const _cRawBlend = new THREE.Color('#9C9588'); // Grey-earth blended raw meal
const _cZone1Dry = new THREE.Color('#B59E72'); // Pale warm drying tint
const _cZone2Calcine = new THREE.Color('#CE7A3A'); // Warm orange carbonate calcination
const _cZone3React = new THREE.Color('#E8561A'); // Fiery orange-red mineral reaction
const _cZone4Sinter = new THREE.Color('#FF5914'); // Bright incandescent orange-red sintering
const _cHotClinker = new THREE.Color('#9E3114'); // Hot dark clinker with red-orange glow
const _cClinkerFinal = new THREE.Color('#393D44'); // Rough charcoal-grey-black cooled clinker

/**
 * Generates an irregular, rugged, non-spherical rock/clinker BufferGeometry
 * so clinker nodules look authentically rough and lumpy rather than smooth spheres.
 */
function createIrregularClinkerGeometry(radius: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // Deterministic multi-frequency surface lumpiness
    const bump =
      1.0 +
      0.22 * Math.sin(vx * 16.5 + vy * 11.2) +
      0.16 * Math.cos(vy * 19.0 - vz * 13.7) +
      0.12 * Math.sin(vz * 21.4 + vx * 9.3);
    pos.setXYZ(i, vx * bump * 1.08, vy * bump * 0.88, vz * bump * 1.02);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function createClinkerKilnScene(
  renderer: THREE.WebGLRenderer,
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean
): IndustrialSceneController {
  const root = new THREE.Group();
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const castShadow = !isSoftwareGl;

  // Local clipping plane used ONLY for Cutaway Mode B (sliced open) vs Exterior Mode A (closed solid cylinder)
  renderer.localClippingEnabled = true;
  const kilnClipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 3.4);

  // =========================================================================
  // REALISTIC INDUSTRIAL PBR MATERIALS (ZERO UNEXPLAINED BLUE BLOCKS!)
  // =========================================================================
  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#7E8894',
    roughness: 0.9,
    metalness: 0.04,
  });
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: '#5B6470',
    roughness: 0.92,
    metalness: 0.05,
  });
  const structuralSteelMat = new THREE.MeshStandardMaterial({
    map: textures.steelShell,
    color: '#9AA5B2',
    roughness: 0.44,
    metalness: 0.68,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: '#343D48',
    roughness: 0.48,
    metalness: 0.72,
  });
  const castIronMat = new THREE.MeshStandardMaterial({
    color: '#2A313B',
    roughness: 0.56,
    metalness: 0.65,
  });
  const galvanizedSteelMat = new THREE.MeshStandardMaterial({
    color: '#8894A1',
    roughness: 0.34,
    metalness: 0.82,
  });
  const forgedSteelMat = new THREE.MeshStandardMaterial({
    color: '#AAB5C2',
    roughness: 0.24,
    metalness: 0.9,
  });
  const industrialAmberMat = new THREE.MeshStandardMaterial({
    color: '#C26A18',
    roughness: 0.46,
    metalness: 0.3,
  });

  // Outer rotary kiln steel drum (weathered industrial steel-grey with slight metallic reflection)
  const rotaryOuterMat = new THREE.MeshStandardMaterial({
    map: textures.rotaryShell,
    color: '#A9B4C0',
    roughness: 0.38,
    metalness: 0.72,
    clippingPlanes: [kilnClipPlane],
    clipShadows: true,
    side: THREE.DoubleSide,
  });

  // Inner reddish-brown refractory firebrick lining with 4-zone longitudinal thermal emissive map!
  const rotaryBrickMat = new THREE.MeshStandardMaterial({
    map: textures.firebrick,
    color: '#B57256',
    emissive: new THREE.Color('#FFFFFF'),
    emissiveMap: textures.thermalGradient,
    emissiveIntensity: 0.06,
    roughness: 0.86,
    metalness: 0.04,
    clippingPlanes: [kilnClipPlane],
    side: THREE.BackSide,
  });

  // Inner brick wall edge thickness cap material (visible when cutaway slices open the drum wall)
  const brickWallMat = new THREE.MeshStandardMaterial({
    color: '#7A4330',
    roughness: 0.88,
    metalness: 0.05,
    clippingPlanes: [kilnClipPlane],
  });

  // Scrolling ribbed conveyor belt materials
  const beltInTex = textures.conveyorBelt.clone();
  beltInTex.needsUpdate = true;
  beltInTex.repeat.set(1, 5.5);
  const beltInMat = new THREE.MeshStandardMaterial({
    map: beltInTex,
    roughness: 0.84,
    metalness: 0.06,
  });

  const beltOutTex = textures.conveyorBelt.clone();
  beltOutTex.needsUpdate = true;
  beltOutTex.repeat.set(1, 4.5);
  const beltOutMat = new THREE.MeshStandardMaterial({
    map: beltOutTex,
    roughness: 0.84,
    metalness: 0.06,
  });

  const signTextures: THREE.CanvasTexture[] = [];

  // Subtle floor grounding contact shadow beneath the entire plant
  const lineShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 14),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  lineShadow.rotation.x = -Math.PI / 2;
  lineShadow.position.set(0, 0.02, 0);
  root.add(lineShadow);

  // =========================================================================
  // 1. HỆ THỐNG CẤP LIỆU ĐẦU CAO BÊN TRÁI (NGUYÊN LIỆU -> BĂNG TẢI -> PHỄU -> ỐNG DẪN -> MÁNG CẤP LIỆU)
  // =========================================================================
  const feedSystemGroup = new THREE.Group();

  // 1a. Three raw material storage hoppers (Đá vôi, Đất sét, Cát) feeding a proportioning mixer
  const rawBins: Array<{ name: string; color: string; z: number; accent: string }> = [
    { name: 'ĐẤT SÉT', color: '#A86542', z: -2.2, accent: '#B45309' },
    { name: 'ĐÁ VÔI', color: '#BEC2C8', z: 0.0, accent: '#64748B' },
    { name: 'CÁT', color: '#CFAF6A', z: 2.2, accent: '#CA8A04' },
  ];

  const binDeck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, 7.2), darkIronMat);
  binDeck.position.set(-19.0, 2.2, 0);
  binDeck.castShadow = castShadow;
  feedSystemGroup.add(binDeck);

  [-3.3, -1.1, 1.1, 3.3].forEach((lz) => {
    [-20.0, -18.0].forEach((lx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), darkIronMat);
      col.position.set(lx, 1.1, lz);
      col.castShadow = castShadow;
      feedSystemGroup.add(col);
    });
  });

  rawBins.forEach((bin) => {
    const hopperBody = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.7, 1.85), structuralSteelMat);
    hopperBody.position.set(-19.0, 3.15, bin.z);
    hopperBody.castShadow = castShadow;
    hopperBody.receiveShadow = castShadow;
    feedSystemGroup.add(hopperBody);

    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.28, 0.95, 4), darkIronMat);
    funnel.rotation.y = Math.PI / 4;
    funnel.position.set(-19.0, 1.72, bin.z);
    feedSystemGroup.add(funnel);

    // Distinct raw material mound on top of each hopper
    const rawMound = new THREE.Mesh(
      new THREE.ConeGeometry(0.84, 0.62, 12),
      new THREE.MeshStandardMaterial({ color: bin.color, roughness: 0.94, metalness: 0.02 })
    );
    rawMound.position.set(-19.0, 4.28, bin.z);
    feedSystemGroup.add(rawMound);

    // Feeder chute converging into the raw-meal proportioning mixer
    const chuteCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-19.0, 1.25, bin.z),
      new THREE.Vector3(-18.1, 1.45, bin.z * 0.42),
      new THREE.Vector3(-17.2, 1.68, bin.z * 0.08),
    ]);
    const chutePipe = new THREE.Mesh(new THREE.TubeGeometry(chuteCurve, 12, 0.18, 8, false), darkIronMat);
    feedSystemGroup.add(chutePipe);

    const tex = createSignTexture(bin.name, undefined, bin.accent, maxAniso);
    signTextures.push(tex);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.62, 0.5),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })
    );
    plaque.position.set(-19.0, 3.15, bin.z + 0.95);
    feedSystemGroup.add(plaque);
  });

  // Crusher / Proportioning Blender box at conveyor tail (Phối trộn nguyên liệu)
  const blenderHousing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.65, 1.8), castIronMat);
  blenderHousing.position.set(-17.15, 0.85, 0);
  blenderHousing.castShadow = castShadow;
  feedSystemGroup.add(blenderHousing);

  // 1b. Inclined Industrial Belt Conveyor carrying blended raw meal up to the Feed Hopper
  const beltInStart = new THREE.Vector3(-16.6, 1.75, 0);
  const beltInEnd = new THREE.Vector3(-12.2, 8.95, 0);
  const beltInVec = new THREE.Vector3().subVectors(beltInEnd, beltInStart);
  const beltInLen = beltInVec.length();
  const beltInAngle = Math.atan2(beltInVec.y, beltInVec.x);

  const convInGroup = new THREE.Group();
  convInGroup.position.copy(beltInStart).addScaledVector(beltInVec, 0.5);
  convInGroup.rotation.z = beltInAngle;

  // Steel truss side girders
  const convInBase = new THREE.Mesh(new THREE.BoxGeometry(beltInLen, 0.28, 1.38), darkIronMat);
  convInBase.position.y = -0.16;
  convInBase.castShadow = castShadow;
  convInGroup.add(convInBase);

  [-0.66, 0.66].forEach((rz) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(beltInLen, 0.24, 0.08), structuralSteelMat);
    skirt.position.set(0, 0.09, rz);
    convInGroup.add(skirt);
  });

  const convInBelt = new THREE.Mesh(new THREE.PlaneGeometry(1.16, beltInLen), beltInMat);
  convInBelt.rotation.x = -Math.PI / 2;
  convInBelt.rotation.z = Math.PI / 2;
  convInBelt.position.y = 0.01;
  convInGroup.add(convInBelt);

  const beltInRollers: THREE.Mesh[] = [];
  // Drive, tail, and intermediate idler rollers
  for (let r = 0; r < 6; r++) {
    const rx = THREE.MathUtils.lerp(-beltInLen / 2 + 0.16, beltInLen / 2 - 0.16, r / 5);
    const isEnd = r === 0 || r === 5;
    const roller = new THREE.Mesh(
      new THREE.CylinderGeometry(isEnd ? 0.21 : 0.11, isEnd ? 0.21 : 0.11, 1.32, 16),
      forgedSteelMat
    );
    roller.rotation.x = Math.PI / 2;
    roller.position.set(rx, isEnd ? -0.05 : -0.18, 0);
    convInGroup.add(roller);
    beltInRollers.push(roller);
  }
  feedSystemGroup.add(convInGroup);

  // Structural steel trestle legs under belt conveyor
  [-15.0, -13.4].forEach((lx) => {
    const u = (lx - beltInStart.x) / (beltInEnd.x - beltInStart.x);
    const lh = THREE.MathUtils.lerp(beltInStart.y, beltInEnd.y, u) - 0.28;
    [-0.56, 0.56].forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, lh, 0.16), darkIronMat);
      leg.position.set(lx, lh / 2, lz);
      leg.castShadow = castShadow;
      feedSystemGroup.add(leg);
    });
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.2), darkIronMat);
    brace.position.set(lx, lh * 0.52, 0);
    feedSystemGroup.add(brace);
  });

  // 1c. Upper Industrial Feed Hopper (Phễu chứa nguyên liệu), Feed Pipe (Ống dẫn liệu) & Feed Chute (Máng cấp liệu)
  // Steel tower frame supporting the feed hopper & kiln inlet hood
  const hopperTowerX = -11.9;
  [-0.95, 0.95].forEach((lz) => {
    [-0.85, 0.85].forEach((dx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.2, 8.2, 0.2), darkIronMat);
      col.position.set(hopperTowerX + dx, 4.1, lz);
      col.castShadow = castShadow;
      feedSystemGroup.add(col);
    });
  });
  // Horizontal tower platforms
  [3.6, 6.8].forEach((py) => {
    const plat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 2.2), castIronMat);
    plat.position.set(hopperTowerX, py, 0);
    feedSystemGroup.add(plat);
  });

  // Conical Steel Feed Hopper (Phễu chứa nguyên liệu)
  const feedHopperTop = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.9, 24), structuralSteelMat);
  feedHopperTop.position.set(hopperTowerX, 8.4, 0);
  feedHopperTop.castShadow = castShadow;
  feedSystemGroup.add(feedHopperTop);

  const feedHopperCone = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.34, 1.3, 24), darkIronMat);
  feedHopperCone.position.set(hopperTowerX, 7.3, 0);
  feedHopperCone.castShadow = castShadow;
  feedSystemGroup.add(feedHopperCone);

  // Feed Pipe (Ống dẫn liệu) + Inclined Feed Chute (Máng cấp liệu) entering high left kiln inlet
  const feedPipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(hopperTowerX, 6.65, 0),
    new THREE.Vector3(-11.2, 6.3, 0),
    new THREE.Vector3(-9.7, 6.08, 0),
  ]);
  const feedPipeMesh = new THREE.Mesh(new THREE.TubeGeometry(feedPipeCurve, 18, 0.3, 14, false), galvanizedSteelMat);
  feedPipeMesh.castShadow = castShadow;
  feedSystemGroup.add(feedPipeMesh);

  // Enclosed Kiln Inlet Smoke Chamber / Feed Hood (Cửa vào đầu cao của lò)
  const inletConcretePier = new THREE.Mesh(new THREE.BoxGeometry(2.3, 4.3, 3.0), concreteMat);
  inletConcretePier.position.set(-10.1, 2.15, 0);
  inletConcretePier.castShadow = castShadow;
  inletConcretePier.receiveShadow = castShadow;
  feedSystemGroup.add(inletConcretePier);

  const inletHood = new THREE.Mesh(new THREE.BoxGeometry(2.1, 4.6, 3.1), structuralSteelMat);
  inletHood.position.set(-10.1, 6.5, 0);
  inletHood.castShadow = castShadow;
  feedSystemGroup.add(inletHood);

  // Flanged inlet seal collar connecting Feed Hood cleanly to the high left mouth of the rotary kiln
  const inletCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, 0.45, 32), castIronMat);
  inletCollar.rotation.z = Math.PI / 2 - 0.075;
  inletCollar.position.set(-9.15, 6.22, 0);
  feedSystemGroup.add(inletCollar);

  // Counter-current Exhaust Flue Duct & Stack rising cleanly above the Feed Hood
  const flueTransition = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.05, 1.2, 20), darkIronMat);
  flueTransition.position.set(-10.1, 9.35, 0);
  feedSystemGroup.add(flueTransition);

  const flueStack = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 4.2, 24), darkIronMat);
  flueStack.position.set(-10.1, 12.0, 0);
  flueStack.castShadow = castShadow;
  feedSystemGroup.add(flueStack);

  const flueRim = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 24), industrialAmberMat);
  flueRim.rotation.x = Math.PI / 2;
  flueRim.position.set(-10.1, 14.08, 0);
  feedSystemGroup.add(flueRim);

  root.add(feedSystemGroup);

  // =========================================================================
  // 2. THÂN LÒ QUAY SẢN XUẤT CLINKER (LONG INCLINED STEEL ROTARY KILN)
  // =========================================================================
  const KILN_LEN = 18.4;
  const KILN_RADIUS = 1.62;
  const KILN_TILT = -0.076; // Gentle downward slope from high left feed end (-X) to hot right burner end (+X)
  const KILN_CENTER_Y = 5.52;

  const kilnAxisGroup = new THREE.Group();
  kilnAxisGroup.position.set(0, KILN_CENTER_Y, 0);
  kilnAxisGroup.rotation.z = KILN_TILT;
  root.add(kilnAxisGroup);

  // Rotating drum assembly spinning continuously around its tilted longitudinal X axis
  const kilnSpinnerGroup = new THREE.Group();
  kilnAxisGroup.add(kilnSpinnerGroup);

  // 2a. Outer industrial steel cylinder shell
  const outerDrumGeo = new THREE.CylinderGeometry(KILN_RADIUS, KILN_RADIUS, KILN_LEN, 44, 1, true);
  outerDrumGeo.rotateZ(-Math.PI / 2);
  const outerDrum = new THREE.Mesh(outerDrumGeo, rotaryOuterMat);
  outerDrum.castShadow = castShadow;
  outerDrum.receiveShadow = castShadow;
  kilnSpinnerGroup.add(outerDrum);

  // 2b. Inner reddish-brown refractory firebrick lining with 4-zone thermal emissive gradient
  const INNER_BRICK_R = KILN_RADIUS - 0.19;
  const innerBrickGeo = new THREE.CylinderGeometry(INNER_BRICK_R, INNER_BRICK_R, KILN_LEN - 0.08, 40, 1, true);
  innerBrickGeo.rotateZ(-Math.PI / 2);
  const innerBrick = new THREE.Mesh(innerBrickGeo, rotaryBrickMat);
  kilnSpinnerGroup.add(innerBrick);

  // Visible wall-thickness end rings & cutaway cross-section collars at both kiln mouths
  [-KILN_LEN / 2 + 0.06, KILN_LEN / 2 - 0.06].forEach((endX) => {
    const endCap = new THREE.Mesh(new THREE.RingGeometry(INNER_BRICK_R, KILN_RADIUS, 40), brickWallMat);
    endCap.rotation.y = endX < 0 ? -Math.PI / 2 : Math.PI / 2;
    endCap.position.x = endX;
    kilnSpinnerGroup.add(endCap);
  });

  // Circumferential stiffener weld rings along outer steel shell (clipped with shell when cutaway is active)
  [-7.8, -3.9, 3.0, 7.8].forEach((rx) => {
    const stiffener = new THREE.Mesh(new THREE.TorusGeometry(KILN_RADIUS + 0.03, 0.045, 10, 44), rotaryOuterMat);
    stiffener.rotation.y = Math.PI / 2;
    stiffener.position.x = rx;
    kilnSpinnerGroup.add(stiffener);
  });

  // Internal refractory tumbling lifters / ribs (helps visually convey mixing & rotation inside cutaway!)
  const lifterMat = new THREE.MeshStandardMaterial({
    color: '#733F2D',
    roughness: 0.88,
    metalness: 0.05,
    clippingPlanes: [kilnClipPlane],
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lifter = new THREE.Mesh(new THREE.BoxGeometry(KILN_LEN - 1.2, 0.11, 0.13), lifterMat);
    const r = INNER_BRICK_R - 0.05;
    lifter.position.set(0, Math.sin(a) * r, Math.cos(a) * r);
    lifter.rotation.x = -a;
    kilnSpinnerGroup.add(lifter);
  }

  // 2c. Three Heavy Forged Steel Riding Rings (Vòng đỡ bằng thép bao quanh thân lò)
  const tirePositionsX = [-6.2, 0.2, 6.2];
  tirePositionsX.forEach((tx) => {
    // Wide machined riding tire band (kept unclipped so structural rings clearly support the kiln)
    const tireGeo = new THREE.CylinderGeometry(KILN_RADIUS + 0.24, KILN_RADIUS + 0.24, 0.72, 44, 1, true);
    tireGeo.rotateZ(-Math.PI / 2);
    const tireOuter = new THREE.Mesh(tireGeo, forgedSteelMat);
    tireOuter.position.x = tx;
    tireOuter.castShadow = castShadow;
    kilnSpinnerGroup.add(tireOuter);

    // Side beveled cheek rings on riding tire
    [-0.36, 0.36].forEach((dx) => {
      const cheek = new THREE.Mesh(new THREE.RingGeometry(KILN_RADIUS, KILN_RADIUS + 0.24, 44), forgedSteelMat);
      cheek.rotation.y = dx < 0 ? -Math.PI / 2 : Math.PI / 2;
      cheek.position.x = tx + dx;
      kilnSpinnerGroup.add(cheek);
    });

    // Welded steel chair pads & retainer blocks spacing the riding ring off the steel shell (rotate clearly!)
    for (let p = 0; p < 10; p++) {
      const pa = (p / 10) * Math.PI * 2;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.22), darkIronMat);
      const pr = KILN_RADIUS + 0.06;
      pad.position.set(tx, Math.sin(pa) * pr, Math.cos(pa) * pr);
      pad.rotation.x = -pa;
      kilnSpinnerGroup.add(pad);
    }
  });

  // 2d. Precision Toothed Girth Gear (Bánh răng vòng lớn trên thân lò)
  const girthGearX = -2.4;
  const girthFlange = new THREE.Mesh(new THREE.CylinderGeometry(KILN_RADIUS + 0.36, KILN_RADIUS + 0.36, 0.42, 44), darkIronMat);
  girthFlange.rotation.z = -Math.PI / 2;
  girthFlange.position.x = girthGearX;
  kilnSpinnerGroup.add(girthFlange);

  const TOOTH_COUNT = 36;
  for (let t = 0; t < TOOTH_COUNT; t++) {
    const ta = (t / TOOTH_COUNT) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.16), forgedSteelMat);
    const tr = KILN_RADIUS + 0.43;
    tooth.position.set(girthGearX, Math.sin(ta) * tr, Math.cos(ta) * tr);
    tooth.rotation.x = -ta;
    kilnSpinnerGroup.add(tooth);
  }

  // 2e. Reinforced Concrete Piers & Twin Forged Steel Support Rollers (Trụ đỡ & Con lăn đỡ bên dưới)
  const trunnionRollers: THREE.Mesh[] = [];
  tirePositionsX.forEach((tx) => {
    const worldY = KILN_CENTER_Y + Math.sin(KILN_TILT) * tx;
    const pierTopY = worldY - (KILN_RADIUS + 0.86);

    // Tapered reinforced concrete pier footing & column
    const footing = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.45, 4.7), darkConcreteMat);
    footing.position.set(tx, 0.225, 0);
    footing.receiveShadow = castShadow;
    root.add(footing);

    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.9, Math.max(0.8, pierTopY - 0.45), 4.2), concreteMat);
    pier.position.set(tx, 0.45 + Math.max(0.8, pierTopY - 0.45) / 2, 0);
    pier.castShadow = castShadow;
    pier.receiveShadow = castShadow;
    root.add(pier);

    // Welded steel bedframe plate atop pier
    const bedPlate = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.22, 4.0), castIronMat);
    bedPlate.position.set(tx, pierTopY + 0.11, 0);
    root.add(bedPlate);

    // Twin forged steel support rollers with pillow-block bearing housings cradling the riding ring
    [-1.26, 1.26].forEach((rz) => {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.72, 24), forgedSteelMat);
      roller.rotation.z = Math.PI / 2 + KILN_TILT;
      roller.position.set(tx, pierTopY + 0.66, rz);
      roller.castShadow = castShadow;
      root.add(roller);
      trunnionRollers.push(roller);

      // Axle shaft & twin cast-iron pillow-block bearings on left & right of each roller
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.32, 12), darkIronMat);
      axle.rotation.z = Math.PI / 2 + KILN_TILT;
      axle.position.set(tx, pierTopY + 0.66, rz);
      root.add(axle);

      [-0.56, 0.56].forEach((bx) => {
        const bearing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.56), castIronMat);
        bearing.position.set(tx + bx, pierTopY + 0.52, rz);
        root.add(bearing);
      });
    });
  });

  // 2f. Realistic Industrial Drive Train (Động cơ + Hộp giảm tốc + Bánh răng chủ động — ZERO BLUE!)
  const driveBaseY = KILN_CENTER_Y + Math.sin(KILN_TILT) * girthGearX - 2.3;
  const drivePier = new THREE.Mesh(new THREE.BoxGeometry(3.2, driveBaseY, 2.2), darkConcreteMat);
  drivePier.position.set(girthGearX + 0.5, driveBaseY / 2, 2.75);
  drivePier.castShadow = castShadow;
  root.add(drivePier);

  // Heavy cast-iron Gearbox reducer
  const gearbox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 1.15), castIronMat);
  gearbox.position.set(girthGearX + 0.1, driveBaseY + 0.52, 2.55);
  gearbox.castShadow = castShadow;
  root.add(gearbox);

  // Pinion drive shaft & meshed Pinion Gear
  const pinionShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.0, 12), forgedSteelMat);
  pinionShaft.rotation.x = Math.PI / 2;
  pinionShaft.position.set(girthGearX, driveBaseY + 0.78, 2.05);
  root.add(pinionShaft);

  const pinionGear = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.46, 20), industrialAmberMat);
  pinionGear.rotation.z = Math.PI / 2 + KILN_TILT;
  pinionGear.position.set(girthGearX, driveBaseY + 0.85, 1.92);
  root.add(pinionGear);

  // Industrial Ribbed Electric Drive Motor (dark charcoal metallic — NOT blue!)
  const motorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.45, 20), darkIronMat);
  motorBody.rotation.z = Math.PI / 2;
  motorBody.position.set(girthGearX + 1.55, driveBaseY + 0.58, 2.65);
  motorBody.castShadow = castShadow;
  root.add(motorBody);

  // Cooling fins around motor housing
  for (let f = 0; f < 6; f++) {
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 20), galvanizedSteelMat);
    fin.rotation.z = Math.PI / 2;
    fin.position.set(girthGearX + 1.05 + f * 0.2, driveBaseY + 0.58, 2.65);
    root.add(fin);
  }
  const motorCoupling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 14), forgedSteelMat);
  motorCoupling.rotation.z = Math.PI / 2;
  motorCoupling.position.set(girthGearX + 0.72, driveBaseY + 0.58, 2.6);
  root.add(motorCoupling);

  // =========================================================================
  // 3. ĐẦU ĐỐT CÔNG NGHIỆP & BUỒNG ĐỐT PHÍA BÊN PHẢI (NHIÊN LIỆU THAN ĐÁ + KHÔNG KHÍ)
  // =========================================================================
  const burnerGroup = new THREE.Group();

  // Heavy Firing Hood / Combustion Chamber (Buồng đốt ở đầu nóng của lò)
  const hoodCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, 0.45, 32), castIronMat);
  hoodCollar.rotation.z = Math.PI / 2 + KILN_TILT;
  hoodCollar.position.set(9.18, 4.82, 0);
  burnerGroup.add(hoodCollar);

  const firingHood = new THREE.Mesh(new THREE.BoxGeometry(2.3, 4.1, 3.4), structuralSteelMat);
  firingHood.position.set(10.35, 4.7, 0);
  firingHood.castShadow = castShadow;
  burnerGroup.add(firingHood);

  // Refractory-framed inspection viewport on front of firing hood (shows orange combustion glow!)
  const hoodPortFrame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.16), castIronMat);
  hoodPortFrame.position.set(10.2, 4.85, 1.72);
  burnerGroup.add(hoodPortFrame);

  const hoodPortGlowMat = new THREE.MeshStandardMaterial({
    color: '#FF8C3B',
    emissive: new THREE.Color('#FF5A14'),
    emissiveIntensity: 0.2,
    roughness: 0.3,
  });
  const hoodPortGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.46), hoodPortGlowMat);
  hoodPortGlass.position.set(10.2, 4.85, 1.81);
  burnerGroup.add(hoodPortGlass);

  // Coal Fuel Bunker (Kho chứa than đá cấp cho đầu đốt theo SGK)
  const coalBunkerLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.3, 10), darkIronMat);
  coalBunkerLegs.position.set(14.2, 1.65, -1.65);
  burnerGroup.add(coalBunkerLegs);

  const coalBunkerBody = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 0.92, 2.4, 24), darkIronMat);
  coalBunkerBody.position.set(14.2, 4.65, -1.65);
  coalBunkerBody.castShadow = castShadow;
  burnerGroup.add(coalBunkerBody);

  // Visible black coal chunks heaped inside top of fuel bunker
  const coalMound = new THREE.Mesh(
    new THREE.ConeGeometry(0.92, 0.58, 12),
    new THREE.MeshStandardMaterial({ color: '#1A1E24', roughness: 0.85, metalness: 0.12 })
  );
  coalMound.position.set(14.2, 6.1, -1.65);
  burnerGroup.add(coalMound);

  const signCoalFuelTex = createSignTexture('NHIÊN LIỆU THAN ĐÁ', 'Cấp vào đầu đốt', '#EA580C', maxAniso);
  signTextures.push(signCoalFuelTex);
  const signCoalFuel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 0.72),
    new THREE.MeshStandardMaterial({ map: signCoalFuelTex, roughness: 0.45 })
  );
  signCoalFuel.position.set(14.2, 4.8, -0.62);
  burnerGroup.add(signCoalFuel);

  // Fuel Supply Pipe (Đường cấp nhiên liệu than đá vào đầu đốt)
  const fuelPipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(14.2, 3.6, -1.65),
    new THREE.Vector3(13.4, 4.55, -0.6),
    new THREE.Vector3(12.3, 4.72, 0),
    new THREE.Vector3(11.3, 4.75, 0),
  ]);
  const fuelPipe = new THREE.Mesh(new THREE.TubeGeometry(fuelPipeCurve, 22, 0.21, 12, false), industrialAmberMat);
  fuelPipe.castShadow = castShadow;
  burnerGroup.add(fuelPipe);

  // Combustion Air Blower & Duct (Đường cấp không khí cho đầu đốt — metallic galvanized steel, NO blue!)
  const airBlowerBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 1.1), darkConcreteMat);
  airBlowerBase.position.set(13.8, 0.7, 1.55);
  burnerGroup.add(airBlowerBase);

  const airBlowerCasing = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.55, 22), galvanizedSteelMat);
  airBlowerCasing.rotation.x = Math.PI / 2;
  airBlowerCasing.position.set(13.8, 1.95, 1.55);
  airBlowerCasing.castShadow = castShadow;
  burnerGroup.add(airBlowerCasing);

  const burnerAirFan = new THREE.Group();
  burnerAirFan.position.set(13.8, 1.95, 1.85);
  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.04), darkIronMat);
    blade.rotation.z = (b / 6) * Math.PI * 2;
    burnerAirFan.add(blade);
  }
  burnerGroup.add(burnerAirFan);

  const airDuctCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(13.8, 2.5, 1.55),
    new THREE.Vector3(13.3, 4.35, 1.1),
    new THREE.Vector3(12.4, 4.72, 0.28),
    new THREE.Vector3(11.3, 4.75, 0.12),
  ]);
  const airDuctMesh = new THREE.Mesh(new THREE.TubeGeometry(airDuctCurve, 22, 0.22, 12, false), galvanizedSteelMat);
  airDuctMesh.castShadow = castShadow;
  burnerGroup.add(airDuctMesh);

  // Coaxial Steel Burner Lance (Đầu đốt công nghiệp hướng đúng dọc trục vào vùng nung)
  const burnerAssembly = new THREE.Group();
  burnerAssembly.position.set(10.6, 4.76, 0);
  burnerAssembly.rotation.z = KILN_TILT;

  const burnerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 2.2, 20), castIronMat);
  burnerBody.rotation.z = Math.PI / 2;
  burnerBody.position.x = 0.8;
  burnerAssembly.add(burnerBody);

  // Burner nozzle projecting right into the hot kiln mouth (x_world ≈ 8.95)
  const burnerNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 2.8, 20), forgedSteelMat);
  burnerNozzle.rotation.z = Math.PI / 2;
  burnerNozzle.position.x = -0.85;
  burnerAssembly.add(burnerNozzle);

  // Burner trolley stand behind firing hood
  const burnerStand = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.5, 0.9), darkIronMat);
  burnerStand.position.set(12.25, 2.25, 0);
  burnerGroup.add(burnerStand);

  burnerGroup.add(burnerAssembly);
  root.add(burnerGroup);

  // =========================================================================
  // 4. NGỌN LỬA ĐẦU ĐỐT MÀU VÀNG CAM & ÁNH SÁNG NHIỆT VÙNG NUNG (STRICTLY AT BURNER MOUTH)
  // =========================================================================
  const flameGroup = new THREE.Group();
  // Anchored strictly at the mouth of the coaxial burner nozzle inside the hot right end of the kiln
  flameGroup.position.set(8.65, 4.86, 0);
  flameGroup.rotation.z = KILN_TILT;

  // Outer orange flame envelope
  const outerFlameGeo = new THREE.ConeGeometry(0.88, 6.2, 20, 1, true);
  outerFlameGeo.rotateZ(Math.PI / 2);
  outerFlameGeo.translate(-3.1, 0, 0);
  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: '#FF6A16',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerFlame = new THREE.Mesh(outerFlameGeo, outerFlameMat);
  flameGroup.add(outerFlame);

  // Bright yellow-amber mid flame
  const midFlameGeo = new THREE.ConeGeometry(0.56, 4.5, 16, 1, true);
  midFlameGeo.rotateZ(Math.PI / 2);
  midFlameGeo.translate(-2.25, 0, 0);
  const midFlameMat = new THREE.MeshBasicMaterial({
    color: '#FFB82E',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const midFlame = new THREE.Mesh(midFlameGeo, midFlameMat);
  flameGroup.add(midFlame);

  // White-yellow hot core right at nozzle tip
  const coreFlameGeo = new THREE.ConeGeometry(0.28, 2.4, 14, 1, true);
  coreFlameGeo.rotateZ(Math.PI / 2);
  coreFlameGeo.translate(-1.2, 0, 0);
  const coreFlameMat = new THREE.MeshBasicMaterial({
    color: '#FFF9C4',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coreFlame = new THREE.Mesh(coreFlameGeo, coreFlameMat);
  flameGroup.add(coreFlame);

  // Volumetric glow sprites inside the sintering zone (never protruding outside kiln!)
  const flameSprites: THREE.Sprite[] = [];
  [-0.9, -2.1, -3.5, -4.9].forEach((sx, idx) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: idx < 2 ? '#FFD05B' : '#FF6B1A',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.position.set(sx, 0, 0);
    sp.scale.set(2.1, 1.85, 1);
    flameGroup.add(sp);
    flameSprites.push(sp);
  });
  root.add(flameGroup);

  // Dedicated thermal PointLights illuminating the sintering & calcination zones inside the kiln
  const sinteringLight = new THREE.PointLight('#FF7722', 0, 16, 1.5);
  sinteringLight.position.set(5.4, 5.1, 0.5);
  root.add(sinteringLight);

  const calcineLight = new THREE.PointLight('#F59E0B', 0, 14, 1.6);
  calcineLight.position.set(-1.5, 5.5, 0.5);
  root.add(calcineLight);

  // =========================================================================
  // 5. THIẾT BỊ LÀM NGUỘI CLINKER KHÁI QUÁT (ZERO BLUE BOXES — INDUSTRIAL STEEL CHAMBER)
  // =========================================================================
  const coolerGroup = new THREE.Group();

  // Refractory-lined hot clinker receiving throat beneath the firing hood (Cửa tiếp nhận clinker nóng)
  const coolerThroat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.35, 2.05), castIronMat);
  coolerThroat.position.set(10.0, 2.55, 0);
  coolerThroat.castShadow = castShadow;
  coolerGroup.add(coolerThroat);

  // Main Generalized Clinker Cooler Chamber (heavy riveted industrial steel housing, slightly inclined)
  const coolerFrameGroup = new THREE.Group();
  coolerFrameGroup.position.set(11.15, 1.35, 0);

  // Steel top roof, rear casing, end bulkheads & heavy base bed
  const coolerRoof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.24, 2.35), structuralSteelMat);
  coolerRoof.position.set(0, 0.85, 0);
  coolerRoof.castShadow = castShadow;
  coolerFrameGroup.add(coolerRoof);

  const coolerBackWall = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.6, 0.22), structuralSteelMat);
  coolerBackWall.position.set(0, 0.05, -1.08);
  coolerFrameGroup.add(coolerBackWall);

  const coolerLeftEnd = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.6, 2.35), darkIronMat);
  coolerLeftEnd.position.set(-1.98, 0.05, 0);
  coolerFrameGroup.add(coolerLeftEnd);

  const coolerBasePlenum = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.62, 2.4), darkConcreteMat);
  coolerBasePlenum.position.set(0, -1.04, 0);
  coolerBasePlenum.receiveShadow = castShadow;
  coolerFrameGroup.add(coolerBasePlenum);

  // Internal stepped steel cooling grates (oscillate slightly to convey hot clinker while cooling)
  const coolerGrateGroup = new THREE.Group();
  for (let g = 0; g < 6; g++) {
    const gratePlate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 1.82), castIronMat);
    gratePlate.position.set(-1.55 + g * 0.62, -0.35 - g * 0.04, 0);
    coolerGrateGroup.add(gratePlate);
  }
  coolerFrameGroup.add(coolerGrateGroup);

  // Structural corner framing posts + neutral clear heat-resistant glass front inspection window (NOT blue!)
  [-1.95, 0, 1.95].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 0.16), darkIronMat);
    post.position.set(px, 0.05, 1.1);
    coolerFrameGroup.add(post);
  });

  const coolerGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(3.85, 1.48),
    new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  coolerGlass.position.set(0, 0.05, 1.12);
  coolerGlass.renderOrder = 5;
  coolerFrameGroup.add(coolerGlass);

  // Three neutral galvanized-steel cooling air blower units underneath the grates (NO blue!)
  const coolerFans: THREE.Group[] = [];
  [-1.2, 0.0, 1.2].forEach((fx) => {
    const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.42, 16), galvanizedSteelMat);
    duct.rotation.x = Math.PI / 2;
    duct.position.set(fx, -0.78, 1.26);
    coolerFrameGroup.add(duct);

    const impeller = new THREE.Group();
    impeller.position.set(fx, -0.78, 1.49);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.03), darkIronMat);
      blade.rotation.z = (b / 4) * Math.PI * 2;
      impeller.add(blade);
    }
    coolerFrameGroup.add(impeller);
    coolerFans.push(impeller);
  });

  coolerGroup.add(coolerFrameGroup);

  // Industrial functional plaque on cooler
  const signCoolerTex = createSignTexture('LÀM NGUỘI CLINKER', 'Giảm nhiệt clinker nóng', '#64748B', maxAniso);
  signTextures.push(signCoolerTex);
  const signCooler = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 0.72),
    new THREE.MeshStandardMaterial({ map: signCoolerTex, roughness: 0.48 })
  );
  signCooler.position.set(11.15, 2.7, 1.22);
  coolerGroup.add(signCooler);

  root.add(coolerGroup);

  // =========================================================================
  // 6. BĂNG TẢI VẬN CHUYỂN CLINKER & KHU VỰC TẬP KẾT SẢN PHẨM CLINKER
  // =========================================================================
  const beltOutStart = new THREE.Vector3(13.15, 1.02, 0);
  const beltOutEnd = new THREE.Vector3(17.45, 3.35, 0);
  const beltOutVec = new THREE.Vector3().subVectors(beltOutEnd, beltOutStart);
  const beltOutLen = beltOutVec.length();
  const beltOutAngle = Math.atan2(beltOutVec.y, beltOutVec.x);

  const convOutGroup = new THREE.Group();
  convOutGroup.position.copy(beltOutStart).addScaledVector(beltOutVec, 0.5);
  convOutGroup.rotation.z = beltOutAngle;

  const convOutFrame = new THREE.Mesh(new THREE.BoxGeometry(beltOutLen, 0.26, 1.32), darkIronMat);
  convOutFrame.position.y = -0.14;
  convOutFrame.castShadow = castShadow;
  convOutGroup.add(convOutFrame);

  [-0.62, 0.62].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(beltOutLen, 0.2, 0.07), structuralSteelMat);
    rail.position.set(0, 0.08, rz);
    convOutGroup.add(rail);
  });

  const convOutBelt = new THREE.Mesh(new THREE.PlaneGeometry(1.12, beltOutLen), beltOutMat);
  convOutBelt.rotation.x = -Math.PI / 2;
  convOutBelt.rotation.z = Math.PI / 2;
  convOutBelt.position.y = 0.01;
  convOutGroup.add(convOutBelt);

  const beltOutRollers: THREE.Mesh[] = [];
  for (let r = 0; r < 5; r++) {
    const rx = THREE.MathUtils.lerp(-beltOutLen / 2 + 0.14, beltOutLen / 2 - 0.14, r / 4);
    const isEnd = r === 0 || r === 4;
    const roller = new THREE.Mesh(
      new THREE.CylinderGeometry(isEnd ? 0.18 : 0.1, isEnd ? 0.18 : 0.1, 1.26, 16),
      forgedSteelMat
    );
    roller.rotation.x = Math.PI / 2;
    roller.position.set(rx, isEnd ? -0.05 : -0.16, 0);
    convOutGroup.add(roller);
    beltOutRollers.push(roller);
  }
  root.add(convOutGroup);

  // Steel support legs for output clinker conveyor
  [-0.48, 0.48].forEach((lz) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), darkIronMat);
    leg.position.set(15.6, 1.1, lz);
    leg.castShadow = castShadow;
    root.add(leg);
  });

  // Product Storage Area & Rugged Dark-Grey Clinker Mound (Khu vực tập kết CLINKER)
  const productGroup = new THREE.Group();
  const bayBackWall = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.45, 0.26), concreteMat);
  bayBackWall.position.set(18.5, 0.72, -2.1);
  bayBackWall.castShadow = castShadow;
  productGroup.add(bayBackWall);

  const bayRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.45, 4.4), concreteMat);
  bayRightWall.position.set(20.4, 0.72, 0);
  bayRightWall.castShadow = castShadow;
  productGroup.add(bayRightWall);

  // Rugged irregular dark-grey Clinker Pile (built from perturbed cone + scattered resting nodules)
  const pileGeo = new THREE.ConeGeometry(2.05, 1.9, 24, 4);
  const pPos = pileGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const px = pPos.getX(i);
    const py = pPos.getY(i);
    const pz = pPos.getZ(i);
    if (py > -0.9) {
      const n = 1 + 0.08 * Math.sin(px * 6 + pz * 5) + 0.05 * Math.cos(py * 8 - px * 4);
      pPos.setXYZ(i, px * n, py, pz * n);
    }
  }
  pileGeo.computeVertexNormals();
  const clinkerPile = new THREE.Mesh(
    pileGeo,
    new THREE.MeshStandardMaterial({
      color: '#3B4048',
      roughness: 0.95,
      metalness: 0.12,
    })
  );
  clinkerPile.position.set(18.4, 0.25, 0);
  clinkerPile.scale.set(0.65, 0.22, 0.65);
  clinkerPile.castShadow = castShadow;
  clinkerPile.receiveShadow = castShadow;
  productGroup.add(clinkerPile);

  // Prominent CLINKER signage plaque at product discharge
  const signClinkerTex = createSignTexture('CLINKER', 'Nguyên liệu sản xuất xi măng', '#059669', maxAniso);
  signTextures.push(signClinkerTex);
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.2, 10), darkIronMat);
  signPost.position.set(18.4, 1.1, 2.45);
  productGroup.add(signPost);

  const signClinker = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.92),
    new THREE.MeshStandardMaterial({ map: signClinkerTex, roughness: 0.42 })
  );
  signClinker.position.set(18.4, 2.38, 2.45);
  productGroup.add(signClinker);

  root.add(productGroup);

  // =========================================================================
  // 7. INSTANCED IRREGULAR MATERIAL BED (RAW MIX -> TUMBLING -> 4 THERMAL ZONES -> CLINKER)
  // =========================================================================
  const GRAIN_COUNT = 340;
  const grainGeo = createIrregularClinkerGeometry(0.19);
  const grainMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.92,
    metalness: 0.08,
  });
  const grainMesh = new THREE.InstancedMesh(grainGeo, grainMat, GRAIN_COUNT);
  grainMesh.frustumCulled = false;
  grainMesh.castShadow = castShadow;
  root.add(grainMesh);

  const kinds: RawKind[] = ['clay', 'limestone', 'sand'];
  const grains: ClinkerGrain[] = [];
  for (let i = 0; i < GRAIN_COUNT; i++) {
    const kind = kinds[i % 3];
    const sizeBase = kind === 'sand' ? 0.55 + Math.random() * 0.28 : 0.72 + Math.random() * 0.58;
    grains.push({
      t: i / GRAIN_COUNT,
      kind,
      laneOffset: kind === 'clay' ? -0.34 : kind === 'limestone' ? 0.0 : 0.34,
      radialAngle: Math.random() * Math.PI * 2,
      tumblePhase: Math.random() * Math.PI * 2,
      scaleX: sizeBase * (0.85 + Math.random() * 0.38),
      scaleY: sizeBase * (0.75 + Math.random() * 0.35),
      scaleZ: sizeBase * (0.85 + Math.random() * 0.38),
      depthSlot: Math.random(),
    });
  }

  // Hot counter-current gas streaks & calcination CO2 bubbles moving right -> left inside kiln
  const GAS_COUNT = 54;
  const gasGeo = new THREE.SphereGeometry(0.12, 8, 6);
  const gasMat = new THREE.MeshBasicMaterial({
    color: '#FFAA44',
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const gasMesh = new THREE.InstancedMesh(gasGeo, gasMat, GAS_COUNT);
  gasMesh.frustumCulled = false;
  root.add(gasMesh);

  const gasStreaks: HotGasStreak[] = [];
  for (let i = 0; i < GAS_COUNT; i++) {
    gasStreaks.push({
      t: i / GAS_COUNT,
      offsetY: (Math.random() - 0.3) * 0.9,
      offsetZ: (Math.random() - 0.5) * 1.0,
      phase: Math.random() * Math.PI * 2,
      speedMul: 0.8 + Math.random() * 0.45,
    });
  }

  // Exhaust flue smoke puffs rising from the left feed-hood chimney
  const SMOKE_COUNT = 46;
  const smokeGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: '#CBD5E1',
    roughness: 0.92,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_COUNT);
  smokeMesh.frustumCulled = false;
  root.add(smokeMesh);

  const smokes: ExhaustSmoke[] = [];
  for (let i = 0; i < SMOKE_COUNT; i++) {
    smokes.push({
      t: i / SMOKE_COUNT,
      driftX: (Math.random() - 0.5) * 0.9,
      driftZ: (Math.random() - 0.5) * 0.9,
      baseScale: 0.72 + Math.random() * 0.75,
    });
  }

  // Subtle moderate industrial raw-material dust & warm cooler heat-dissipation specks (neutral, NOT blue!)
  const DUST_COUNT = 36;
  const dustGeo = new THREE.SphereGeometry(0.08, 6, 6);
  const dustMat = new THREE.MeshStandardMaterial({
    color: '#B8B0A2',
    roughness: 0.95,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, DUST_COUNT);
  dustMesh.frustumCulled = false;
  root.add(dustMesh);

  const dusts: DustSpeck[] = [];
  for (let i = 0; i < DUST_COUNT; i++) {
    const inCooler = i >= 18;
    dusts.push({
      t: (i % 18) / 18,
      originX: inCooler ? 11.1 + (Math.random() - 0.5) * 3.0 : -11.9 + (Math.random() - 0.5) * 1.4,
      originY: inCooler ? 1.05 : 8.55,
      originZ: (Math.random() - 0.5) * 1.2,
      driftX: (Math.random() - 0.5) * 0.45,
      driftY: inCooler ? 1.15 : 0.95,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // =========================================================================
  // SIMULATION STATE & CONTINUOUS KINEMATICS UPDATE
  // =========================================================================
  let simTime = 0;
  let heatLevel = 0;
  let pileGrowth = 0.24;
  let cycleCompleted = false;

  const getRawColor = (kind: RawKind, out: THREE.Color) => {
    if (kind === 'clay') out.copy(_cClay);
    else if (kind === 'limestone') out.copy(_cLimestone);
    else out.copy(_cSand);
  };

  const updateParticles = (elapsed: number, heat: number, activeProgress: number) => {
    const cosT = Math.cos(KILN_TILT);
    const sinT = Math.sin(KILN_TILT);

    for (let i = 0; i < GRAIN_COUNT; i++) {
      const g = grains[i];
      if (g.t > activeProgress) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        grainMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = g.t;
      let sMul = 1.0;

      if (t < 0.05) {
        // Dropping from 3 raw material storage bins into blender
        const u = t / 0.05;
        const binZ = g.kind === 'clay' ? -2.2 : g.kind === 'limestone' ? 0.0 : 2.2;
        _dummy.position.set(
          THREE.MathUtils.lerp(-19.0, beltInStart.x, u),
          THREE.MathUtils.lerp(1.5, beltInStart.y + 0.15, u),
          THREE.MathUtils.lerp(binZ, g.laneOffset, u)
        );
        getRawColor(g.kind, _color);
      } else if (t < 0.17) {
        // Moving up inclined belt conveyor as crushed raw mix
        const u = (t - 0.05) / 0.12;
        _dummy.position.lerpVectors(beltInStart, beltInEnd, u);
        _dummy.position.y += 0.16;
        _dummy.position.z += g.laneOffset * (1 - u * 0.4) + Math.sin(g.tumblePhase) * 0.14;
        getRawColor(g.kind, _color);
        _color.lerp(_cRawBlend, 0.35 + u * 0.25);
      } else if (t < 0.23) {
        // Falling into Feed Hopper -> Feed Pipe -> Feed Chute into high left mouth of Rotary Kiln
        const u = (t - 0.17) / 0.06;
        if (u < 0.45) {
          const hu = u / 0.45;
          _dummy.position.set(
            THREE.MathUtils.lerp(beltInEnd.x, hopperTowerX, hu),
            THREE.MathUtils.lerp(beltInEnd.y, 6.75, hu * hu),
            Math.sin(g.tumblePhase) * 0.28 * (1 - hu)
          );
        } else {
          const cu = (u - 0.45) / 0.55;
          feedPipeCurve.getPoint(cu, _dummy.position);
          _dummy.position.z += Math.sin(g.tumblePhase) * 0.14;
        }
        _color.copy(_cRawBlend);
      } else if (t < 0.68) {
        // INSIDE THE ROTATING KILN: Real rolling & cascading mixing bed across 4 gradual thermal zones!
        const u = (t - 0.23) / 0.45;
        const localX = THREE.MathUtils.lerp(-KILN_LEN / 2 + 0.35, KILN_LEN / 2 - 0.2, u);

        // Realistic rotary drum tumbling kinematics:
        // Materials lift up the ascending back wall as the drum spins, then roll/cascade down the sloped bed face!
        const cycle = (elapsed * 1.9 + g.tumblePhase) % (Math.PI * 2);
        const isAscending = cycle < Math.PI;
        let bedAngle: number;
        let bedRadius: number;
        if (isAscending) {
          // Carried upward against the rotating refractory wall
          const liftU = cycle / Math.PI;
          bedAngle = THREE.MathUtils.lerp(-Math.PI * 0.62, -Math.PI * 0.24, liftU);
          bedRadius = INNER_BRICK_R - 0.16 - g.depthSlot * 0.26;
        } else {
          // Cascading/rolling down the free inclined surface of the material bed
          const rollU = (cycle - Math.PI) / Math.PI;
          bedAngle = THREE.MathUtils.lerp(-Math.PI * 0.24, -Math.PI * 0.62, rollU);
          bedRadius = INNER_BRICK_R - 0.38 - Math.sin(rollU * Math.PI) * 0.18;
        }

        const localY = Math.sin(bedAngle) * bedRadius;
        const localZ = Math.cos(bedAngle) * bedRadius * 0.85;

        // Transform local kiln coordinates into world coordinates
        const wx = localX * cosT - localY * sinT;
        const wy = KILN_CENTER_Y + localX * sinT + localY * cosT;
        _dummy.position.set(wx, wy, localZ);

        // Gradual 4-Zone Thermal & Physical Transformation (NEVER an instant flip!)
        if (u < 0.25) {
          // Zone 1: Sấy và gia nhiệt (pale warm yellow tint, drying moisture)
          const z1 = u / 0.25;
          _color.copy(_cRawBlend).lerp(_cZone1Dry, z1 * (0.25 + 0.75 * heat));
          sMul = 0.82;
        } else if (u < 0.52) {
          // Zone 2: Phân hủy carbonate (CaCO3 -> CaO + CO2, warms to orange)
          const z2 = (u - 0.25) / 0.27;
          _color.copy(_cZone1Dry).lerp(_cZone2Calcine, z2 * heat);
          sMul = THREE.MathUtils.lerp(0.82, 0.92, z2);
        } else if (u < 0.78) {
          // Zone 3: Phản ứng tạo khoáng clinker (oxides react, softens & begins coalescing)
          const z3 = (u - 0.52) / 0.26;
          _color.copy(_cZone2Calcine).lerp(_cZone3React, z3 * heat);
          sMul = THREE.MathUtils.lerp(0.92, 1.12, z3);
        } else {
          // Zone 4: Nung kết (bright glowing orange-red -> agglomerated uneven hot clinker nodules!)
          const z4 = (u - 0.78) / 0.22;
          _color.copy(_cZone3React).lerp(_cZone4Sinter, Math.sin(z4 * Math.PI * 0.65) * heat);
          if (z4 > 0.6) {
            _color.lerp(_cHotClinker, (z4 - 0.6) / 0.4);
          }
          sMul = THREE.MathUtils.lerp(1.12, 1.26, z4);
        }
      } else if (t < 0.82) {
        // STEP 4: Dropping from hot kiln discharge nose into Clinker Cooler & gradually cooling down
        const u = (t - 0.68) / 0.14;
        if (u < 0.22) {
          const du = u / 0.22;
          _dummy.position.set(
            THREE.MathUtils.lerp(9.2, 9.75, du),
            THREE.MathUtils.lerp(4.45, 1.18, du * du),
            Math.sin(g.tumblePhase) * 0.42
          );
          _color.copy(_cHotClinker);
        } else {
          const cu = (u - 0.22) / 0.78;
          _dummy.position.set(
            THREE.MathUtils.lerp(9.65, 13.15, cu),
            1.14 - cu * 0.16 + Math.abs(Math.sin(elapsed * 7 + g.tumblePhase)) * 0.05,
            Math.sin(g.tumblePhase) * 0.62
          );
          // Smoothly cools from red-hot glowing clinker to matte rough dark-grey/black CLINKER!
          _color.copy(_cHotClinker).lerp(_cClinkerFinal, Math.min(1, cu * 1.15));
        }
        sMul = 1.24;
      } else if (t < 0.94) {
        // Transporting cooled irregular dark-grey CLINKER nodules on output conveyor
        const u = (t - 0.82) / 0.12;
        _dummy.position.lerpVectors(beltOutStart, beltOutEnd, u);
        _dummy.position.y += 0.17;
        _dummy.position.z += Math.sin(g.tumblePhase) * 0.36;
        _color.copy(_cClinkerFinal);
        sMul = 1.24;
      } else {
        // Cascading off conveyor nose onto the CLINKER product pile
        const u = (t - 0.94) / 0.06;
        _dummy.position.set(
          THREE.MathUtils.lerp(beltOutEnd.x, 18.4 + Math.cos(g.radialAngle) * 1.0, u),
          THREE.MathUtils.lerp(beltOutEnd.y, 0.7 + (1 - u) * 0.75, u * u),
          Math.sin(g.radialAngle) * 0.95 * u
        );
        _color.copy(_cClinkerFinal);
        sMul = 1.26;
      }

      _dummy.rotation.set(elapsed * 1.6 + g.tumblePhase, elapsed * 1.2 + g.radialAngle, g.tumblePhase);
      _dummy.scale.set(g.scaleX * sMul, g.scaleY * sMul, g.scaleZ * sMul);
      _dummy.updateMatrix();
      grainMesh.setMatrixAt(i, _dummy.matrix);
      grainMesh.setColorAt(i, _color);
    }
    grainMesh.instanceMatrix.needsUpdate = true;
    if (grainMesh.instanceColor) grainMesh.instanceColor.needsUpdate = true;

    // Hot counter-current gas streaks flowing from burner (+X) toward left feed end (-X) inside kiln
    for (let i = 0; i < GAS_COUNT; i++) {
      const gs = gasStreaks[i];
      if (heat < 0.12) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        gasMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const u = gs.t;
      const localX = THREE.MathUtils.lerp(KILN_LEN / 2 - 0.8, -KILN_LEN / 2 + 0.6, u);
      const localY = 0.25 + gs.offsetY * 0.5 + Math.sin(elapsed * 4.5 + gs.phase) * 0.14;
      const localZ = gs.offsetZ * 0.65;
      const wx = localX * cosT - localY * sinT;
      const wy = KILN_CENTER_Y + localX * sinT + localY * cosT;
      _dummy.position.set(wx, wy, localZ);
      _dummy.rotation.set(0, 0, KILN_TILT);
      const fade = Math.sin(u * Math.PI) * heat;
      _dummy.scale.set(2.4 * fade, 0.45 * fade, 0.45 * fade);
      _dummy.updateMatrix();
      gasMesh.setMatrixAt(i, _dummy.matrix);
    }
    gasMesh.instanceMatrix.needsUpdate = true;

    // Exhaust flue gas plumes rising from feed hood chimney
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const s = smokes[i];
      if (heat < 0.08) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        smokeMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const u = s.t;
      _dummy.position.set(
        -10.1 + s.driftX * (0.2 + u * 2.2) - u * 0.75,
        THREE.MathUtils.lerp(14.1, 19.2, u),
        s.driftZ * (0.2 + u * 1.9)
      );
      const sc = s.baseScale * THREE.MathUtils.lerp(0.85, 2.7, u) * (1 - u * 0.55) * heat;
      _dummy.scale.setScalar(Math.max(0.01, sc));
      _dummy.updateMatrix();
      smokeMesh.setMatrixAt(i, _dummy.matrix);
    }
    smokeMesh.instanceMatrix.needsUpdate = true;

    // Subtle moderate raw-material dust (at feed hopper) & neutral heat haze (in cooler)
    for (let i = 0; i < DUST_COUNT; i++) {
      const d = dusts[i];
      if (heat < 0.06) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        dustMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const u = d.t;
      _dummy.position.set(
        d.originX + d.driftX * u + Math.sin(elapsed * 2.4 + d.phase) * 0.08,
        d.originY + d.driftY * u,
        d.originZ + Math.cos(elapsed * 2.0 + d.phase) * 0.08
      );
      const fade = Math.sin(u * Math.PI) * heat;
      _dummy.scale.setScalar(Math.max(0.01, 1.15 * fade));
      _dummy.updateMatrix();
      dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    dustMesh.instanceMatrix.needsUpdate = true;
  };

  // Resting initial state
  updateParticles(0, 0.06, 0.16);

  // All 7 dedicated Camera Presets matching Section 9
  const cameraPresets: Record<CameraPreset, CameraPose> = {
    overview: {
      position: new THREE.Vector3(1.5, 13.4, 34.8),
      target: new THREE.Vector3(0.4, 5.0, 0),
    },
    side_sgk: {
      position: new THREE.Vector3(0.0, 6.2, 36.2),
      target: new THREE.Vector3(0.0, 5.4, 0),
    },
    top: {
      position: new THREE.Vector3(0.0, 36.5, 4.8),
      target: new THREE.Vector3(0.0, 4.5, 0),
    },
    kiln_close: {
      position: new THREE.Vector3(-2.6, 6.9, 13.0),
      target: new THREE.Vector3(-1.8, 5.3, 0),
    },
    burner: {
      position: new THREE.Vector3(13.6, 6.4, 11.8),
      target: new THREE.Vector3(9.4, 4.8, 0),
    },
    interior: {
      position: new THREE.Vector3(1.8, 6.1, 10.6),
      target: new THREE.Vector3(1.6, 5.2, 0),
    },
    cooler: {
      position: new THREE.Vector3(13.5, 4.8, 12.6),
      target: new THREE.Vector3(13.2, 2.0, 0),
    },
  };

  return {
    root,
    overviewCamera: cameraPresets.overview,
    interiorCamera: cameraPresets.interior,
    cameraPresets,
    update(dt, isRunning, speed, cutawayMode) {
      // Smoothly transition between Mode A (Exterior: full 360° solid steel cylinder, plane = 3.4)
      // and Mode B (Cutaway: front half sliced open, plane = 0.04)
      const targetClip = cutawayMode ? 0.04 : 3.4;
      kilnClipPlane.constant = THREE.MathUtils.damp(kilnClipPlane.constant, targetClip, 6.5, dt);

      if (isRunning) {
        const effDt = dt * speed;
        simTime += effDt;
        heatLevel = THREE.MathUtils.damp(heatLevel, 1.0, 1.7, effDt);

        // REAL CONTINUOUS ROTARY KILN ROTATION AROUND ITS TILTED AXIS
        const kilnAngVel = 0.85;
        kilnSpinnerGroup.rotation.x += effDt * kilnAngVel;

        // Support trunnion rollers & pinion gear spin in true counter-rotation ratio
        trunnionRollers.forEach((roller) => {
          roller.rotation.y -= effDt * kilnAngVel * 3.15;
        });
        pinionGear.rotation.y -= effDt * kilnAngVel * 3.2;

        // Burner combustion air fan & cooler fans spin smoothly
        burnerAirFan.rotation.z -= effDt * 10.5;
        coolerFans.forEach((fan) => {
          fan.rotation.z -= effDt * 10.0;
        });

        // Subtle reciprocating oscillation on clinker cooler grates
        coolerGrateGroup.position.x = Math.sin(simTime * 5.2) * 0.09;

        // Synchronized conveyor belts & rollers
        beltInTex.offset.y -= effDt * 0.86;
        beltInRollers.forEach((r) => {
          r.rotation.y -= effDt * 3.5;
        });
        beltOutTex.offset.y -= effDt * 0.78;
        beltOutRollers.forEach((r) => {
          r.rotation.y -= effDt * 3.2;
        });

        // Advance material grains continuously across all 5 stages
        const grainRate = 0.062 * effDt;
        for (let i = 0; i < GRAIN_COUNT; i++) {
          grains[i].t = (grains[i].t + grainRate) % 1.0;
        }
        // Advance hot counter-current gas streaks
        for (let i = 0; i < GAS_COUNT; i++) {
          gasStreaks[i].t = (gasStreaks[i].t + effDt * 0.36 * gasStreaks[i].speedMul) % 1.0;
        }
        // Advance exhaust smoke & subtle dust
        for (let i = 0; i < SMOKE_COUNT; i++) {
          smokes[i].t = (smokes[i].t + effDt * 0.24) % 1.0;
        }
        for (let i = 0; i < DUST_COUNT; i++) {
          dusts[i].t = (dusts[i].t + effDt * 0.46) % 1.0;
        }

        // Grow final CLINKER mound once cooled nodules reach the storage bay
        if (simTime > 11.0) {
          pileGrowth = Math.min(1.0, pileGrowth + effDt * 0.05);
          if (simTime > 15.5) {
            cycleCompleted = true;
          }
        }
      }

      const activeProgress = isRunning || simTime > 0 ? Math.min(1.0, 0.16 + simTime * 0.072) : 0.16;

      // Animate burner yellow-orange flame & 4-zone refractory thermal glow
      const flicker = 0.9 + Math.sin(simTime * 13.5) * 0.06 + Math.cos(simTime * 19.2) * 0.04;
      sinteringLight.intensity = heatLevel * 14.5 * flicker;
      calcineLight.intensity = heatLevel * 6.5 * flicker;
      rotaryBrickMat.emissiveIntensity = 0.06 + heatLevel * 1.15 * flicker;
      hoodPortGlowMat.emissiveIntensity = 0.15 + heatLevel * 1.45 * flicker;

      outerFlameMat.opacity = heatLevel * 0.62 * flicker;
      midFlameMat.opacity = heatLevel * 0.78 * flicker;
      coreFlameMat.opacity = heatLevel * 0.92 * flicker;

      outerFlame.scale.set(
        1 + Math.sin(simTime * 14) * 0.05,
        0.95 + Math.cos(simTime * 11) * 0.07,
        0.95 + Math.sin(simTime * 10) * 0.07
      );
      midFlame.scale.set(
        1 + Math.cos(simTime * 16) * 0.06,
        0.94 + Math.sin(simTime * 12) * 0.07,
        0.94
      );
      coreFlame.scale.set(1 + Math.sin(simTime * 18) * 0.07, 1, 1);

      flameSprites.forEach((sp, idx) => {
        const mat = sp.material as THREE.SpriteMaterial;
        mat.opacity = heatLevel * (0.44 + 0.2 * Math.sin(simTime * 9.5 + idx * 1.3));
        const sc = 1.9 + 0.3 * Math.sin(simTime * 10 + idx);
        sp.scale.set(sc * 1.2, sc * 0.92, 1);
      });

      // Update growing CLINKER product pile
      clinkerPile.scale.set(
        THREE.MathUtils.lerp(0.66, 1.14, pileGrowth),
        THREE.MathUtils.lerp(0.24, 1.1, pileGrowth),
        THREE.MathUtils.lerp(0.66, 1.14, pileGrowth)
      );
      clinkerPile.position.y = clinkerPile.scale.y * 0.9;

      updateParticles(simTime, heatLevel, activeProgress);

      // Compute current process stage index (0..4)
      let stageIndex = 0;
      if (simTime < 2.8) stageIndex = 0;
      else if (simTime < 6.2) stageIndex = 1;
      else if (simTime < 9.5) stageIndex = 2;
      else if (simTime < 12.6) stageIndex = 3;
      else stageIndex = 4;

      return { stageIndex, cycleCompleted };
    },
    reset() {
      simTime = 0;
      heatLevel = 0;
      pileGrowth = 0.24;
      cycleCompleted = false;
      for (let i = 0; i < GRAIN_COUNT; i++) grains[i].t = i / GRAIN_COUNT;
      for (let i = 0; i < GAS_COUNT; i++) gasStreaks[i].t = i / GAS_COUNT;
      for (let i = 0; i < SMOKE_COUNT; i++) smokes[i].t = i / SMOKE_COUNT;
      for (let i = 0; i < DUST_COUNT; i++) dusts[i].t = (i % 18) / 18;
      sinteringLight.intensity = 0;
      calcineLight.intensity = 0;
      rotaryBrickMat.emissiveIntensity = 0.06;
      hoodPortGlowMat.emissiveIntensity = 0.15;
      outerFlameMat.opacity = 0;
      midFlameMat.opacity = 0;
      coreFlameMat.opacity = 0;
      flameSprites.forEach((sp) => {
        (sp.material as THREE.SpriteMaterial).opacity = 0;
      });
      coolerGrateGroup.position.x = 0;
      clinkerPile.scale.set(0.66, 0.24, 0.66);
      clinkerPile.position.y = 0.22;
      updateParticles(0, 0.06, 0.16);
    },
    dispose() {
      renderer.localClippingEnabled = false;
      beltInTex.dispose();
      beltOutTex.dispose();
      signTextures.forEach((t) => t.dispose());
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
