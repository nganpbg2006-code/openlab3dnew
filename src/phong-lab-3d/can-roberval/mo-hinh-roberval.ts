import * as THREE from 'three';
import {
  createFanDialTexture,
  createPowderCoatBumpTexture,
  createRiderBeamTexture,
  RIDER_U_END,
  RIDER_U_START,
} from './van';

export const SCALE_CONSTANTS = {
  PIVOT_Y: 0.88,
  LINK_DROP: 0.28,
  ARM_HALF_LEN: 0.96,
  PAN_RADIUS: 0.425, // 8.5 cm diameter at 1 unit = 10 cm
  PAN_FLOOR_OFFSET_Y: 0.215, // pan surface height above upper beam pin
  MAX_TILT_RAD: 0.22,
  RIDER_BEAM_LEN: 1.44,
  RIDER_BEAM_Z: 0.14,
  RIDER_BEAM_Y: 0.025,
};

export interface RobervalModelHandles {
  root: THREE.Group;
  beamGroup: THREE.Group;
  lowerLinkGroup: THREE.Group;
  leftPanGroup: THREE.Group;
  rightPanGroup: THREE.Group;
  leftPanSurfaceAnchor: THREE.Group;
  rightPanSurfaceAnchor: THREE.Group;
  leftDropRing: THREE.Mesh;
  rightDropRing: THREE.Mesh;
  riderGroup: THREE.Group;
  riderBeamMesh: THREE.Mesh;
  riderHitMesh: THREE.Mesh;
  riderMaterial: THREE.MeshStandardMaterial;
  riderXStart: number;
  riderXEnd: number;
  updateKinematics: (angleRad: number, riderGrams: number) => void;
  dispose: () => void;
}

export function createRobervalBalance(maxAnisotropy: number): RobervalModelHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  root.name = 'RobervalBalanceRoot';

  // --- Shared PBR Materials ---
  const powderBump = track(createPowderCoatBumpTexture());
  const castFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c7691, // Deeper powder-coated blue-gray cast metal
      roughness: 0.44,
      metalness: 0.32,
      bumpMap: powderBump,
      bumpScale: 0.003,
    })
  );

  const castFrameDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3d546d,
      roughness: 0.48,
      metalness: 0.34,
      bumpMap: powderBump,
      bumpScale: 0.003,
    })
  );

  const brushedSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2ccd8,
      roughness: 0.22,
      metalness: 0.9,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.95,
    })
  );

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc49132,
      roughness: 0.24,
      metalness: 0.88,
    })
  );

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x141922,
      roughness: 0.35,
      metalness: 0.72,
    })
  );

  const rubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x11151c,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const glossyPanMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0a0e16,
      roughness: 0.12,
      metalness: 0.18,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    })
  );

  // --- 1. Sculpted Cast Base (Đế cân uốn lượn) ---
  const baseGroup = new THREE.Group();
  root.add(baseGroup);

  // Rubber feet at 4 corners (flush at y=0)
  const footGeo = track(new THREE.CylinderGeometry(0.065, 0.075, 0.03, 20));
  const footPositions: [number, number][] = [
    [-0.95, -0.32],
    [0.95, -0.32],
    [-0.95, 0.32],
    [0.95, 0.32],
  ];
  for (const [fx, fz] of footPositions) {
    const foot = new THREE.Mesh(footGeo, rubberMat);
    foot.position.set(fx, 0.015, fz);
    foot.castShadow = true;
    foot.receiveShadow = true;
    baseGroup.add(foot);
  }

  // Sculpted footprint base extruded vertically then rotated or extruded front-profile
  // Build sculpted front profile with curved shoulders & central arch
  const baseShape = new THREE.Shape();
  baseShape.moveTo(-1.14, 0.03);
  baseShape.lineTo(1.14, 0.03);
  baseShape.quadraticCurveTo(1.17, 0.12, 1.06, 0.18);
  baseShape.bezierCurveTo(0.82, 0.24, 0.56, 0.22, 0.34, 0.29);
  baseShape.quadraticCurveTo(0.18, 0.35, 0.0, 0.35);
  baseShape.quadraticCurveTo(-0.18, 0.35, -0.34, 0.29);
  baseShape.bezierCurveTo(-0.56, 0.22, -0.82, 0.24, -1.06, 0.18);
  baseShape.quadraticCurveTo(-1.17, 0.12, -1.14, 0.03);

  const baseDepth = 0.78;
  const baseExtrude = track(
    new THREE.ExtrudeGeometry(baseShape, {
      depth: baseDepth,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 24,
    })
  );
  baseExtrude.translate(0, 0, -baseDepth / 2);
  const baseMesh = new THREE.Mesh(baseExtrude, castFrameMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseGroup.add(baseMesh);

  // Subtle decorative base trim / step plinth
  const plinthGeo = track(new THREE.BoxGeometry(2.34, 0.035, 0.88));
  const plinthMesh = new THREE.Mesh(plinthGeo, castFrameDarkMat);
  plinthMesh.position.set(0, 0.045, 0);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  baseGroup.add(plinthMesh);

  // Rubber stop bumpers under pan stems
  const bumperGeo = track(new THREE.CylinderGeometry(0.055, 0.065, 0.035, 18));
  for (const sx of [-SCALE_CONSTANTS.ARM_HALF_LEN, SCALE_CONSTANTS.ARM_HALF_LEN]) {
    const bumper = new THREE.Mesh(bumperGeo, rubberMat);
    bumper.position.set(sx, 0.225, 0);
    baseGroup.add(bumper);
  }

  // --- 2. Central Pillar & Top Fan-Shaped Graduated Dial ---
  const pillarGroup = new THREE.Group();
  root.add(pillarGroup);

  // Tapered central cast pillar
  const pillarShape = new THREE.Shape();
  pillarShape.moveTo(-0.14, 0.32);
  pillarShape.lineTo(0.14, 0.32);
  pillarShape.lineTo(0.085, SCALE_CONSTANTS.PIVOT_Y + 0.04);
  pillarShape.lineTo(-0.085, SCALE_CONSTANTS.PIVOT_Y + 0.04);
  pillarShape.closePath();

  const pillarGeo = track(
    new THREE.ExtrudeGeometry(pillarShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 3,
    })
  );
  pillarGeo.translate(0, 0, -0.07);
  const pillarMesh = new THREE.Mesh(pillarGeo, castFrameMat);
  pillarMesh.castShadow = true;
  pillarMesh.receiveShadow = true;
  pillarGroup.add(pillarMesh);

  // Fulcrum bearing saddle cap
  const saddleGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 24));
  saddleGeo.rotateX(Math.PI / 2);
  const saddleMesh = new THREE.Mesh(saddleGeo, brushedSteelMat);
  saddleMesh.position.set(0, SCALE_CONSTANTS.PIVOT_Y, 0);
  saddleMesh.castShadow = true;
  pillarGroup.add(saddleMesh);

  // Lower link central bearing boss
  const lowerBossGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 20));
  lowerBossGeo.rotateX(Math.PI / 2);
  const lowerBossMesh = new THREE.Mesh(lowerBossGeo, brushedSteelMat);
  lowerBossMesh.position.set(0, SCALE_CONSTANTS.PIVOT_Y - SCALE_CONSTANTS.LINK_DROP, 0);
  pillarGroup.add(lowerBossMesh);

  // Rear vertical spine rising behind fulcrum to hold top fan dial
  const spineGeo = track(new THREE.BoxGeometry(0.08, 0.68, 0.036));
  const spineMesh = new THREE.Mesh(spineGeo, castFrameDarkMat);
  spineMesh.position.set(0, SCALE_CONSTANTS.PIVOT_Y + 0.32, -0.068);
  spineMesh.castShadow = true;
  pillarGroup.add(spineMesh);

  // Top Fan-Shaped Graduated Scale (bảng chia vạch trắng hình quạt ở đỉnh trên cùng)
  const fanRIn = 0.36;
  const fanROut = 0.83;
  const fanHalfArc = 0.315; // ~18 deg each side

  // Metal fan housing backing (deep blue-gray rim)
  const fanBackShape = new THREE.Shape();
  const rBackIn = fanRIn - 0.028;
  const rBackOut = fanROut + 0.028;
  const arcBack = fanHalfArc + 0.032;
  fanBackShape.absarc(0, 0, rBackOut, Math.PI / 2 - arcBack, Math.PI / 2 + arcBack, false);
  fanBackShape.absarc(0, 0, rBackIn, Math.PI / 2 + arcBack, Math.PI / 2 - arcBack, true);
  fanBackShape.closePath();

  const fanBackGeo = track(
    new THREE.ExtrudeGeometry(fanBackShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
      curveSegments: 36,
    })
  );
  const fanBackMesh = new THREE.Mesh(fanBackGeo, castFrameDarkMat);
  fanBackMesh.position.set(0, SCALE_CONSTANTS.PIVOT_Y, -0.052);
  fanBackMesh.castShadow = true;
  pillarGroup.add(fanBackMesh);

  // White enamel graduated face with exact UV mapping matching createFanDialTexture
  const fanFaceShape = new THREE.Shape();
  fanFaceShape.absarc(0, 0, fanROut, Math.PI / 2 - fanHalfArc, Math.PI / 2 + fanHalfArc, false);
  fanFaceShape.absarc(0, 0, fanRIn, Math.PI / 2 + fanHalfArc, Math.PI / 2 - fanHalfArc, true);
  fanFaceShape.closePath();

  const fanFaceGeo = track(new THREE.ShapeGeometry(fanFaceShape, 44));
  const posAttr = fanFaceGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  const halfW = fanROut * Math.sin(fanHalfArc);
  const yMin = fanRIn * Math.cos(fanHalfArc);
  const yMax = fanROut;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    uvArr[i * 2] = (vx + halfW) / (2 * halfW);
    uvArr[i * 2 + 1] = (vy - yMin) / (yMax - yMin);
  }
  fanFaceGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

  const fanDialTex = track(createFanDialTexture(maxAnisotropy, fanRIn, fanROut, fanHalfArc));
  const fanFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: fanDialTex,
      emissive: 0xffffff,
      emissiveMap: fanDialTex,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const fanFaceMesh = new THREE.Mesh(fanFaceGeo, fanFaceMat);
  fanFaceMesh.position.set(0, SCALE_CONSTANTS.PIVOT_Y, -0.020);
  fanFaceMesh.receiveShadow = true;
  pillarGroup.add(fanFaceMesh);

  // --- 3. Upper Balance Beam (Đòn cân chính) + Pointer + Rider Beam ---
  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, SCALE_CONSTANTS.PIVOT_Y, 0);
  root.add(beamGroup);

  const L = SCALE_CONSTANTS.ARM_HALF_LEN;
  // Tapered cast balance beam profile
  const beamShape = new THREE.Shape();
  beamShape.moveTo(-L - 0.04, -0.032);
  beamShape.lineTo(-0.22, -0.052);
  beamShape.lineTo(0.0, -0.064);
  beamShape.lineTo(0.22, -0.052);
  beamShape.lineTo(L + 0.04, -0.032);
  beamShape.lineTo(L + 0.04, 0.032);
  beamShape.lineTo(0.22, 0.054);
  beamShape.lineTo(0.0, 0.068);
  beamShape.lineTo(-0.22, 0.054);
  beamShape.lineTo(-L - 0.04, 0.032);
  beamShape.closePath();

  const beamGeo = track(
    new THREE.ExtrudeGeometry(beamShape, {
      depth: 0.046,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    })
  );
  beamGeo.translate(0, 0, -0.023);
  const beamMesh = new THREE.Mesh(beamGeo, castFrameMat);
  beamMesh.castShadow = true;
  beamMesh.receiveShadow = true;
  beamGroup.add(beamMesh);

  // Center knife-edge pivot hub & nut
  const hubGeo = track(new THREE.CylinderGeometry(0.046, 0.046, 0.082, 24));
  hubGeo.rotateX(Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, brushedSteelMat);
  beamGroup.add(hubMesh);

  // End pivot pins on beam
  const endPinGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.085, 16));
  endPinGeo.rotateX(Math.PI / 2);
  for (const sx of [-L, L]) {
    const pin = new THREE.Mesh(endPinGeo, brushedSteelMat);
    pin.position.set(sx, 0, 0);
    beamGroup.add(pin);
  }

  // 2 Zero-adjusting screws + knurled nuts at outer left & right ends
  const screwRodGeo = track(new THREE.CylinderGeometry(0.013, 0.013, 0.19, 14));
  screwRodGeo.rotateZ(Math.PI / 2);
  const knurledNutGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 0.038, 16));
  knurledNutGeo.rotateZ(Math.PI / 2);
  const lockNutGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.018, 6));
  lockNutGeo.rotateZ(Math.PI / 2);

  for (const dir of [-1, 1]) {
    const rod = new THREE.Mesh(screwRodGeo, brushedSteelMat);
    rod.position.set(dir * (L + 0.125), 0, 0);
    rod.castShadow = true;
    beamGroup.add(rod);

    const nut = new THREE.Mesh(knurledNutGeo, brassMat);
    nut.position.set(dir * (L + 0.155), 0, 0);
    nut.castShadow = true;
    beamGroup.add(nut);

    const lockNut = new THREE.Mesh(lockNutGeo, brushedSteelMat);
    lockNut.position.set(dir * (L + 0.115), 0, 0);
    beamGroup.add(lockNut);
  }

  // Slender high-contrast pointer needle rising into the top fan dial
  const needleLen = fanRIn + (fanROut - fanRIn) * 0.56; // ends right inside the tick band
  const needleShape = new THREE.Shape();
  needleShape.moveTo(-0.02, 0.03);
  needleShape.lineTo(0.02, 0.03);
  needleShape.lineTo(0.005, needleLen);
  needleShape.lineTo(0, needleLen + 0.048);
  needleShape.lineTo(-0.005, needleLen);
  needleShape.closePath();

  const needleGeo = track(
    new THREE.ExtrudeGeometry(needleShape, {
      depth: 0.011,
      bevelEnabled: false,
    })
  );
  const needleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x020617,
      roughness: 0.25,
      metalness: 0.65,
    })
  );
  const needleMesh = new THREE.Mesh(needleGeo, needleMat);
  needleMesh.position.set(0, 0, -0.004);
  needleMesh.castShadow = true;
  beamGroup.add(needleMesh);

  // Crisp crimson needle tip accent for instant readability against white fan scale
  const tipGeo = track(new THREE.ConeGeometry(0.011, 0.072, 12));
  const tipMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.15,
    })
  );
  const tipMesh = new THREE.Mesh(tipGeo, tipMat);
  tipMesh.position.set(0, needleLen + 0.014, 0.002);
  beamGroup.add(tipMesh);

  // --- Front Rider Beam (Thanh chia vạch con mã 0-5g, d = 0.2g) ---
  const riderBeamLen = SCALE_CONSTANTS.RIDER_BEAM_LEN;
  const riderBeamH = 0.112;
  const riderBeamD = 0.030;
  const riderTex = track(createRiderBeamTexture(maxAnisotropy));
  const riderScaleFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: riderTex,
      emissive: 0xffffff,
      emissiveMap: riderTex,
      emissiveIntensity: 0.26,
      roughness: 0.32,
      metalness: 0.12,
    })
  );
  const riderBeamGeo = track(new THREE.BoxGeometry(riderBeamLen, riderBeamH, riderBeamD));
  const riderBeamMaterials = [
    darkSteelMat,
    darkSteelMat,
    darkSteelMat,
    darkSteelMat,
    riderScaleFaceMat, // +Z front
    darkSteelMat,
  ];
  const riderBeamMesh = new THREE.Mesh(riderBeamGeo, riderBeamMaterials);
  riderBeamMesh.position.set(0, SCALE_CONSTANTS.RIDER_BEAM_Y, SCALE_CONSTANTS.RIDER_BEAM_Z);
  riderBeamMesh.castShadow = true;
  riderBeamMesh.receiveShadow = true;
  beamGroup.add(riderBeamMesh);

  // Two horizontal mounting standoffs connecting rider beam to main beam
  const standoffGeo = track(new THREE.CylinderGeometry(0.014, 0.014, SCALE_CONSTANTS.RIDER_BEAM_Z - 0.02, 12));
  standoffGeo.rotateX(Math.PI / 2);
  for (const sx of [-riderBeamLen * 0.46, riderBeamLen * 0.46]) {
    const standoff = new THREE.Mesh(standoffGeo, brushedSteelMat);
    standoff.position.set(sx, SCALE_CONSTANTS.RIDER_BEAM_Y, SCALE_CONSTANTS.RIDER_BEAM_Z * 0.5);
    beamGroup.add(standoff);
  }

  // Sliding Chrome Rider (Con mã kim loại sáng bóng)
  const riderXStart = (RIDER_U_START - 0.5) * riderBeamLen;
  const riderXEnd = (RIDER_U_END - 0.5) * riderBeamLen;

  const riderGroup = new THREE.Group();
  riderGroup.position.set(riderXStart, SCALE_CONSTANTS.RIDER_BEAM_Y, SCALE_CONSTANTS.RIDER_BEAM_Z);
  beamGroup.add(riderGroup);

  const riderMaterial = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.14,
      metalness: 0.94,
    })
  );

  // Saddle sleeve wrapping top & sides of rider bar
  const riderTopGeo = track(new THREE.BoxGeometry(0.056, 0.026, riderBeamD + 0.024));
  const riderTop = new THREE.Mesh(riderTopGeo, riderMaterial);
  riderTop.position.set(0, riderBeamH / 2 + 0.01, 0);
  riderTop.castShadow = true;
  riderGroup.add(riderTop);

  // Back gripping cheek
  const riderBackGeo = track(new THREE.BoxGeometry(0.056, 0.082, 0.012));
  const riderBack = new THREE.Mesh(riderBackGeo, riderMaterial);
  riderBack.position.set(0, 0.01, -(riderBeamD / 2 + 0.006));
  riderGroup.add(riderBack);

  // Front thin V-notch pointer finger (doesn't cover the white numbers below)
  const riderPointerShape = new THREE.Shape();
  riderPointerShape.moveTo(-0.024, 0.056);
  riderPointerShape.lineTo(0.024, 0.056);
  riderPointerShape.lineTo(0.024, 0.036);
  riderPointerShape.lineTo(0.005, 0.018);
  riderPointerShape.lineTo(0, 0.006);
  riderPointerShape.lineTo(-0.005, 0.018);
  riderPointerShape.lineTo(-0.024, 0.036);
  riderPointerShape.closePath();

  const riderPointerGeo = track(
    new THREE.ExtrudeGeometry(riderPointerShape, { depth: 0.012, bevelEnabled: false })
  );
  const riderPointer = new THREE.Mesh(riderPointerGeo, riderMaterial);
  riderPointer.position.set(0, 0.010, riderBeamD / 2 + 0.001);
  riderPointer.castShadow = true;
  riderGroup.add(riderPointer);

  // Tiny crimson index tip on rider V-notch so reading 0.2g ticks is effortless
  const riderIndexDot = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.006, 0.018, 0.006)),
    tipMat
  );
  riderIndexDot.position.set(0, 0.022, riderBeamD / 2 + 0.014);
  riderGroup.add(riderIndexDot);

  // Top knurled finger tab on rider
  const riderKnobGeo = track(new THREE.CylinderGeometry(0.016, 0.02, 0.042, 16));
  const riderKnob = new THREE.Mesh(riderKnobGeo, brassMat);
  riderKnob.position.set(0, riderBeamH / 2 + 0.042, 0);
  riderKnob.castShadow = true;
  riderGroup.add(riderKnob);

  // Invisible generous hit box for easy mouse/touch dragging of the rider
  const riderHitGeo = track(new THREE.BoxGeometry(0.14, 0.18, 0.14));
  const riderHitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const riderHitMesh = new THREE.Mesh(riderHitGeo, riderHitMat);
  riderHitMesh.position.set(0, 0.03, 0.01);
  riderHitMesh.userData = { interactType: 'rider' };
  riderGroup.add(riderHitMesh);

  // --- 4. Lower Parallelogram Link Bar (Thanh liên kết song song phía dưới) ---
  const lowerLinkGroup = new THREE.Group();
  lowerLinkGroup.position.set(0, SCALE_CONSTANTS.PIVOT_Y - SCALE_CONSTANTS.LINK_DROP, 0);
  root.add(lowerLinkGroup);

  const lowerBarGeo = track(new THREE.BoxGeometry(L * 2 + 0.04, 0.026, 0.026));
  const lowerBarMesh = new THREE.Mesh(lowerBarGeo, darkSteelMat);
  lowerBarMesh.castShadow = true;
  lowerLinkGroup.add(lowerBarMesh);

  // --- 5. Left & Right Parallelogram Pan Assemblies (Always Horizontal!) ---
  const buildPanAssembly = (
    side: 'left' | 'right'
  ): { group: THREE.Group; anchor: THREE.Group; dropRing: THREE.Mesh } => {
    const panGroup = new THREE.Group();
    panGroup.name = side === 'left' ? 'LeftPanGroup' : 'RightPanGroup';
    root.add(panGroup);

    // Vertical parallelogram stem connecting lower link pin (-LINK_DROP) to upper pin (0) and cradle (+0.11)
    const stemLen = SCALE_CONSTANTS.LINK_DROP + 0.11;
    const stemGeo = track(new THREE.CylinderGeometry(0.02, 0.02, stemLen, 16));
    const stemMesh = new THREE.Mesh(stemGeo, brushedSteelMat);
    stemMesh.position.set(0, -SCALE_CONSTANTS.LINK_DROP + stemLen / 2, 0);
    stemMesh.castShadow = true;
    panGroup.add(stemMesh);

    // Lower bumper collar
    const collarGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 0.04, 16));
    const collarMesh = new THREE.Mesh(collarGeo, darkSteelMat);
    collarMesh.position.set(0, -SCALE_CONSTANTS.LINK_DROP, 0);
    panGroup.add(collarMesh);

    // U-shaped metal pan cradle (ngàm đỡ kim loại chữ U)
    const uCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.21, 0),
      new THREE.Vector3(-0.28, 0.135, 0),
      new THREE.Vector3(0, 0.11, 0),
      new THREE.Vector3(0.28, 0.135, 0),
      new THREE.Vector3(0.34, 0.21, 0),
    ]);
    const uTubeGeo = track(new THREE.TubeGeometry(uCurve, 28, 0.017, 12, false));
    const uMeshX = new THREE.Mesh(uTubeGeo, brushedSteelMat);
    uMeshX.castShadow = true;
    panGroup.add(uMeshX);

    // Cross support arm perpendicular to U-cradle for 4-point pan stability
    const uMeshZ = new THREE.Mesh(uTubeGeo, brushedSteelMat);
    uMeshZ.rotation.y = Math.PI / 2;
    uMeshZ.castShadow = true;
    panGroup.add(uMeshZ);

    // Glossy Black Shallow Dish Pan (Đĩa cân hình lòng chảo màu đen bóng, đường kính 8.5 cm = 0.85 units)
    const rPan = SCALE_CONSTANTS.PAN_RADIUS; // 0.425
    const panFloorY = SCALE_CONSTANTS.PAN_FLOOR_OFFSET_Y; // 0.215
    const lathePts: THREE.Vector2[] = [
      new THREE.Vector2(0.0001, panFloorY - 0.026), // bottom center
      new THREE.Vector2(0.25, panFloorY - 0.024),
      new THREE.Vector2(0.36, panFloorY - 0.002),
      new THREE.Vector2(rPan + 0.006, panFloorY + 0.034),
      new THREE.Vector2(rPan + 0.006, panFloorY + 0.046), // rim outer top
      new THREE.Vector2(rPan - 0.004, panFloorY + 0.046), // rim inner top
      new THREE.Vector2(0.355, panFloorY + 0.008),
      new THREE.Vector2(0.25, panFloorY - 0.012),
      new THREE.Vector2(0.0001, panFloorY - 0.014), // top inner center
    ];
    const panGeo = track(new THREE.LatheGeometry(lathePts, 48));
    panGeo.computeVertexNormals();
    const panMesh = new THREE.Mesh(panGeo, glossyPanMat);
    panMesh.castShadow = true;
    panMesh.receiveShadow = true;
    panGroup.add(panMesh);

    // Subtle drop target highlight ring visible during drag-and-drop
    const dropRingGeo = track(new THREE.RingGeometry(rPan * 0.72, rPan * 0.82, 48));
    dropRingGeo.rotateX(-Math.PI / 2);
    const dropRingMat = track(
      new THREE.MeshBasicMaterial({
        color: side === 'left' ? 0xf59e0b : 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const dropRing = new THREE.Mesh(dropRingGeo, dropRingMat);
    dropRing.position.set(0, panFloorY + 0.022, 0);
    dropRing.visible = false;
    panGroup.add(dropRing);

    // Anchor group right at the inner resting surface of the pan
    const anchor = new THREE.Group();
    anchor.position.set(0, panFloorY - 0.013, 0);
    panGroup.add(anchor);

    return { group: panGroup, anchor, dropRing };
  };

  const leftPan = buildPanAssembly('left');
  const rightPan = buildPanAssembly('right');

  // --- Kinematic Update (Exact Roberval Parallelogram) ---
  const updateKinematics = (angleRad: number, riderGrams: number) => {
    beamGroup.rotation.z = angleRad;
    lowerLinkGroup.rotation.z = angleRad;

    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);

    // Left pin world offset from fulcrum
    leftPan.group.position.set(
      -L * cosA,
      SCALE_CONSTANTS.PIVOT_Y - L * sinA,
      0
    );
    // Right pin world offset from fulcrum
    rightPan.group.position.set(
      L * cosA,
      SCALE_CONSTANTS.PIVOT_Y + L * sinA,
      0
    );

    // Both pans remain strictly horizontal (rotation.z = 0)
    const t = THREE.MathUtils.clamp(riderGrams / 5.0, 0, 1);
    riderGroup.position.x = riderXStart + t * (riderXEnd - riderXStart);
  };

  // Initialize at neutral zero
  updateKinematics(0, 0);

  return {
    root,
    beamGroup,
    lowerLinkGroup,
    leftPanGroup: leftPan.group,
    rightPanGroup: rightPan.group,
    leftPanSurfaceAnchor: leftPan.anchor,
    rightPanSurfaceAnchor: rightPan.anchor,
    leftDropRing: leftPan.dropRing,
    rightDropRing: rightPan.dropRing,
    riderGroup,
    riderBeamMesh,
    riderHitMesh,
    riderMaterial,
    riderXStart,
    riderXEnd,
    updateKinematics,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
