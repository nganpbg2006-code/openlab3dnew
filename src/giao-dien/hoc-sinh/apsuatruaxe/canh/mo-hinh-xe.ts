import * as THREE from 'three';

/**
 * Generates a crisp procedural showroom license plate texture ("Mercedes-Maybach S 450").
 */
function createMaybachPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = '#0f172a';
  ctx.font = '600 40px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Mercedes-Maybach S 450', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a luxury obsidian-black executive sedan inspired by the Mercedes-Maybach S 450 (W223/Z223).
 * Features:
 * - Sculpted curved lower body with genuine beveled wheel-arch cutouts & plan-view nose/tail taper
 * - Realistic translucent reflective front windshield & side windows revealing a full cream/ivory Maybach interior
 *   (plush seats & headrests, cream interior A-pillar lining, dashboard, cream steering wheel, rearview mirror)
 * - Polished chrome arched window surround (DLO), wide chrome B-pillar & lower side sill trim
 * - Signature Maybach vertical-slat chrome grille, stand-up 3-pointed star hood ornament, hood center chrome rib,
 *   front "Mercedes-Maybach S 450" plate & chrome lower bumper intakes
 * - Sculpted multi-beam LED headlights with bright white DRL eyebrows & windshield wipers
 * - Triangular wrap-around ruby-red LED taillights linked by a chrome trunk garnish bar & dual chrome exhaust tips
 * - Four multi-spoke diamond-cut alloy wheels with rounded LatheGeometry tires, ventilated brake rotors & calipers
 *
 * Bottom-center pivot sits strictly at y = 0 so tires rest flush on the lift rails.
 */
export function createSportSedanModel(): THREE.Group {
  const carGroup = new THREE.Group();
  carGroup.name = 'LuxuryBlackSedanModel';

  // --- Shared Luxury PBR Materials ---
  const obsidianPaint = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c1018'),
    metalness: 0.48,
    roughness: 0.11,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    reflectivity: 1.0,
    envMapIntensity: 1.75,
  });

  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f8fafc'),
    metalness: 0.98,
    roughness: 0.05,
    clearcoat: 0.65,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.65,
  });

  // Clear lightly-tinted reflective automotive windshield & cabin glass (reveals cream interior clearly)
  const windshieldGlassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#cfe4f7'),
    metalness: 0.14,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    reflectivity: 1.0,
    envMapIntensity: 2.1,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });

  // Cream/ivory Maybach luxury Nappa leather interior materials (clearly visible through front windshield)
  const creamLeatherMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dfd7c5'),
    metalness: 0.04,
    roughness: 0.72,
  });

  const creamTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ece5d5'),
    metalness: 0.05,
    roughness: 0.62,
  });

  const dashboardMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1a1f28'),
    metalness: 0.15,
    roughness: 0.68,
  });

  const screenMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0f172a'),
    emissive: new THREE.Color('#1e3a5f'),
    emissiveIntensity: 0.5,
    roughness: 0.12,
    metalness: 0.2,
  });

  const darkMeshMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#12161f'),
    metalness: 0.22,
    roughness: 0.78,
  });

  const underbodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0d1016'),
    metalness: 0.18,
    roughness: 0.85,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#14171c'),
    metalness: 0.04,
    roughness: 0.88,
  });

  const wheelBarrelMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c1017'),
    metalness: 0.52,
    roughness: 0.22,
    clearcoat: 0.75,
  });

  const alloyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef2f6'),
    metalness: 0.96,
    roughness: 0.1,
    clearcoat: 0.45,
    envMapIntensity: 1.5,
  });

  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#94a3b8'),
    metalness: 0.88,
    roughness: 0.28,
  });

  const brakeCaliperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#475569'),
    metalness: 0.7,
    roughness: 0.28,
  });

  const headlightHousingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#111827'),
    metalness: 0.75,
    roughness: 0.16,
  });

  const ledWhiteMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#e0f2fe'),
    emissiveIntensity: 1.5,
    roughness: 0.05,
    metalness: 0.1,
  });

  const taillightRedMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#991b1b'),
    emissive: new THREE.Color('#ef4444'),
    emissiveIntensity: 0.95,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const taillightGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fecaca'),
    emissive: new THREE.Color('#ff2d2d'),
    emissiveIntensity: 1.55,
    roughness: 0.06,
  });

  const plateTex = createMaybachPlateTexture();
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.3,
    metalness: 0.05,
  });

  // --- Key Executive Sedan Proportions ---
  const wheelR = 0.35;
  const wheelW = 0.25;
  const wheelAxleX = 1.42;
  const wheelTrackZ = 0.84;
  const chassisClearance = 0.21;
  const lowerBevelSize = 0.075;

  // Compute wheel-arch cutout geometry in raw 2D lowerShape (compensating for bevelSize expansion)
  const archCutR = wheelR + 0.055 + lowerBevelSize;
  const archDy = chassisClearance - wheelR;
  const archDx = Math.sqrt(archCutR * archCutR - archDy * archDy);
  const archStartAngle = Math.atan2(archDy, -archDx);
  const archEndAngle = Math.atan2(archDy, archDx);

  // 1. Sculpted Obsidian-Black Lower Body Shell with Genuine Wheel-Arch Cutouts
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(-2.08, chassisClearance);
  lowerShape.lineTo(-wheelAxleX - archDx, chassisClearance);
  lowerShape.absarc(
    -wheelAxleX,
    wheelR,
    archCutR,
    archStartAngle,
    archEndAngle,
    true,
  );
  lowerShape.lineTo(wheelAxleX - archDx, chassisClearance);
  lowerShape.absarc(
    wheelAxleX,
    wheelR,
    archCutR,
    archStartAngle,
    archEndAngle,
    true,
  );
  lowerShape.lineTo(2.12, chassisClearance);
  // Upright luxury Maybach front prow & bumper curve
  lowerShape.bezierCurveTo(2.26, 0.24, 2.3, 0.44, 2.26, 0.66);
  lowerShape.bezierCurveTo(2.22, 0.77, 2.08, 0.82, 1.88, 0.85);
  // Long, stately gently rising executive hood
  lowerShape.bezierCurveTo(1.56, 0.89, 1.24, 0.91, 0.92, 0.93);
  // Smooth S-Class beltline shoulder
  lowerShape.lineTo(-1.62, 0.96);
  // Graceful rear decklid & sculpted fastback trunk lip
  lowerShape.bezierCurveTo(-1.98, 0.94, -2.2, 0.86, -2.24, 0.66);
  lowerShape.bezierCurveTo(-2.27, 0.44, -2.22, 0.26, -2.08, chassisClearance);
  lowerShape.closePath();

  const lowerDepth = 1.56;
  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: lowerDepth,
    bevelEnabled: true,
    bevelThickness: 0.155,
    bevelSize: lowerBevelSize,
    bevelSegments: 8,
    curveSegments: 32,
  });
  lowerGeo.translate(0, 0, -lowerDepth / 2);

  // Sculpt vertices for realistic automotive plan-view nose/tail taper, hood crown & door contour
  const lPos = lowerGeo.attributes.position;
  const maxHalfZ = lowerDepth / 2 + 0.155;
  for (let i = 0; i < lPos.count; i++) {
    const x = lPos.getX(i);
    let y = lPos.getY(i);
    let z = lPos.getZ(i);

    if (x > 1.4) {
      const t = THREE.MathUtils.clamp((x - 1.4) / 1.0, 0, 1);
      z *= 1 - 0.15 * t * t;
    }
    if (x < -1.44) {
      const t = THREE.MathUtils.clamp((-1.44 - x) / 0.92, 0, 1);
      z *= 1 - 0.135 * t * t;
    }
    const hNorm = THREE.MathUtils.clamp((y - chassisClearance) / 0.78, 0, 1);
    z *= 1 + 0.032 * Math.sin(hNorm * Math.PI) - 0.035 * Math.pow(hNorm, 3);

    if (y > 0.72) {
      const zFrac = Math.min(1, Math.abs(z) / maxHalfZ);
      const topBlend = THREE.MathUtils.clamp((y - 0.72) / 0.25, 0, 1);
      y += 0.034 * Math.cos(zFrac * (Math.PI / 2)) * topBlend;
    }

    lPos.setXYZ(i, x, y, z);
  }
  lPos.needsUpdate = true;
  lowerGeo.computeVertexNormals();

  const lowerBody = new THREE.Mesh(lowerGeo, obsidianPaint);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  carGroup.add(lowerBody);

  // Dark inner chassis core & recessed wheel-well drums
  const innerCore = new THREE.Mesh(
    new THREE.BoxGeometry(3.86, 0.56, 1.24),
    underbodyMat,
  );
  innerCore.position.set(0.02, 0.5, 0);
  carGroup.add(innerCore);

  const underTray = new THREE.Mesh(
    new THREE.BoxGeometry(4.18, 0.06, 1.58),
    underbodyMat,
  );
  underTray.position.set(0.02, 0.205, 0);
  carGroup.add(underTray);

  const wheelWellGeo = new THREE.CylinderGeometry(
    wheelR + 0.065,
    wheelR + 0.065,
    0.32,
    24,
    1,
    false,
    0,
    Math.PI,
  );
  wheelWellGeo.rotateX(Math.PI / 2);
  wheelWellGeo.rotateZ(Math.PI / 2); // Arch strictly UPWARD (+Y) around Z wheel axle
  [
    [wheelAxleX, 0.76],
    [wheelAxleX, -0.76],
    [-wheelAxleX, 0.76],
    [-wheelAxleX, -0.76],
  ].forEach(([wx, wz]) => {
    const well = new THREE.Mesh(wheelWellGeo, underbodyMat);
    well.position.set(wx, wheelR, wz);
    carGroup.add(well);
  });

  // Measure exact sculpted lower-body bounds & hood centerline heights for flush fascia/ornament placement
  lowerGeo.computeBoundingBox();
  const bodyMaxX = lowerGeo.boundingBox!.max.x;
  const bodyMinX = lowerGeo.boundingBox!.min.x;
  const sampleHoodY = (targetX: number, fallback: number): number => {
    let maxY = fallback;
    for (let i = 0; i < lPos.count; i++) {
      const vx = lPos.getX(i);
      const vy = lPos.getY(i);
      const vz = lPos.getZ(i);
      if (Math.abs(vx - targetX) < 0.1 && Math.abs(vz) < 0.12 && vy > maxY) {
        maxY = vy;
      }
    }
    return maxY;
  };
  const hoodCrestY = sampleHoodY(2.08, 0.89);
  const hoodMidY = sampleHoodY(1.65, 0.94);
  const hoodBackY = sampleHoodY(1.22, 0.98);

  // Helper matching exact cabin greenhouse tumblehome width
  const cabinDepth = 1.28;
  const cabinBevelThick = 0.12;
  const cabinHalfZAt = (x: number, y: number): number => {
    const baseHalf = cabinDepth / 2 + cabinBevelThick; // 0.76
    const tY = THREE.MathUtils.clamp((y - 0.89) / 0.56, 0, 1);
    let scaleZ = 1 - 0.21 * Math.pow(tY, 1.12);
    if (x > 0.2) {
      const tx = THREE.MathUtils.clamp((x - 0.2) / 0.8, 0, 1);
      scaleZ *= 1 - 0.075 * tx * tx;
    } else if (x < -0.95) {
      const tx = THREE.MathUtils.clamp((-0.95 - x) / 0.82, 0, 1);
      scaleZ *= 1 - 0.085 * tx * tx;
    }
    return baseHalf * scaleZ;
  };

  // 2. Luxury Cream/Ivory Maybach Cabin Interior (Clearly Visible Through the Front Windshield!)
  const interiorGroup = new THREE.Group();
  carGroup.add(interiorGroup);

  // Dark cabin floor deck & rear parcel shelf behind back seats
  const cabinDeck = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.06, 1.18),
    dashboardMat,
  );
  cabinDeck.position.set(-0.34, 0.91, 0);
  interiorGroup.add(cabinDeck);

  // Sculpted Dashboard, Center Console & Central MBUX Display
  const dashUpper = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.1, 1.12),
    dashboardMat,
  );
  dashUpper.position.set(0.49, 0.99, 0);
  interiorGroup.add(dashUpper);

  const dashTrimStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.022, 1.08),
    chromeMat,
  );
  dashTrimStrip.position.set(0.31, 1.01, 0);
  interiorGroup.add(dashTrimStrip);

  const mbuxScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.13, 0.24),
    screenMat,
  );
  mbuxScreen.position.set(0.32, 1.0, 0);
  mbuxScreen.rotation.z = -0.35;
  interiorGroup.add(mbuxScreen);

  // Luxury Cream/Ivory Steering Wheel (driver side z = -0.29, clearly visible through front windshield)
  const steeringGroup = new THREE.Group();
  steeringGroup.position.set(0.3, 1.09, -0.29);
  steeringGroup.rotation.z = -0.32;

  const steeringRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.018, 10, 28),
    creamTrimMat,
  );
  steeringRim.rotation.y = Math.PI / 2;
  steeringGroup.add(steeringRim);

  const steeringHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.042, 0.03, 16),
    dashboardMat,
  );
  steeringHub.rotation.z = Math.PI / 2;
  steeringGroup.add(steeringHub);

  const steeringColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.028, 0.18, 12),
    dashboardMat,
  );
  steeringColumn.rotation.z = Math.PI / 2;
  steeringColumn.position.x = 0.09;
  steeringGroup.add(steeringColumn);
  interiorGroup.add(steeringGroup);

  // Plush Cream/Ivory Maybach Front & Rear Seats with Sculpted Headrests (Matches Photo!)
  const backrestGeo = new THREE.BoxGeometry(0.13, 0.34, 0.34);
  const headrestGeo = new THREE.BoxGeometry(0.095, 0.13, 0.2);
  const pillowGeo = new THREE.BoxGeometry(0.045, 0.09, 0.18);

  [
    [-0.14, 1.07, -0.29],
    [-0.14, 1.07, 0.29],
    [-0.82, 1.02, -0.29],
    [-0.82, 1.02, 0.29],
  ].forEach(([sx, sy, sz]) => {
    const seatGroup = new THREE.Group();
    seatGroup.position.set(sx, sy, sz);

    const backrest = new THREE.Mesh(backrestGeo, creamLeatherMat);
    backrest.rotation.z = 0.18;
    seatGroup.add(backrest);

    const headrest = new THREE.Mesh(headrestGeo, creamTrimMat);
    headrest.position.set(-0.045, 0.225, 0);
    headrest.rotation.z = 0.1;
    seatGroup.add(headrest);

    // Signature Maybach plush headrest pillow cushion
    const pillow = new THREE.Mesh(pillowGeo, creamTrimMat);
    pillow.position.set(0.015, 0.22, 0);
    seatGroup.add(pillow);

    interiorGroup.add(seatGroup);
  });

  // Interior Cream A-Pillar Linings & Front Headliner Header (frames the inside of the windshield like the photo)
  [-1, 1].forEach((side) => {
    const innerAPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.8, 0.96, side * (cabinHalfZAt(0.8, 0.96) - 0.075)),
      new THREE.Vector3(0.5, 1.18, side * (cabinHalfZAt(0.5, 1.18) - 0.075)),
      new THREE.Vector3(0.16, 1.36, side * (cabinHalfZAt(0.16, 1.36) - 0.075)),
    ]);
    const innerAPillar = new THREE.Mesh(
      new THREE.TubeGeometry(innerAPillarCurve, 12, 0.026, 8, false),
      creamTrimMat,
    );
    interiorGroup.add(innerAPillar);
  });

  // Top-Center Rearview Mirror & Windshield Camera Housing
  const mirrorMount = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.065, 0.14),
    dashboardMat,
  );
  mirrorMount.position.set(0.24, 1.355, 0);
  interiorGroup.add(mirrorMount);

  const rearViewMirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.045, 0.18),
    dashboardMat,
  );
  rearViewMirror.position.set(0.26, 1.305, 0);
  interiorGroup.add(rearViewMirror);

  // 3. Sculpted Translucent Reflective Glass Greenhouse (Clear Front Windshield + Side & Rear Glass)
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.7, 0.9);
  cabinShape.lineTo(0.95, 0.89);
  cabinShape.bezierCurveTo(0.66, 1.18, 0.36, 1.38, 0.04, 1.425);
  cabinShape.bezierCurveTo(-0.38, 1.465, -0.84, 1.43, -1.2, 1.27);
  cabinShape.bezierCurveTo(-1.46, 1.13, -1.62, 1.0, -1.7, 0.9);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: cabinDepth,
    bevelEnabled: true,
    bevelThickness: cabinBevelThick,
    bevelSize: 0.055,
    bevelSegments: 6,
    curveSegments: 28,
  });
  cabinGeo.translate(0, 0, -cabinDepth / 2);

  const cPos = cabinGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    let y = cPos.getY(i);
    let z = cPos.getZ(i);

    const tY = THREE.MathUtils.clamp((y - 0.89) / 0.56, 0, 1);
    let scaleZ = 1 - 0.21 * Math.pow(tY, 1.12);
    if (x > 0.2) {
      const tx = THREE.MathUtils.clamp((x - 0.2) / 0.8, 0, 1);
      scaleZ *= 1 - 0.075 * tx * tx;
    } else if (x < -0.95) {
      const tx = THREE.MathUtils.clamp((-0.95 - x) / 0.82, 0, 1);
      scaleZ *= 1 - 0.085 * tx * tx;
    }
    z *= scaleZ;

    const zNorm = Math.min(1, Math.abs(z) / 0.65);
    y += 0.025 * (1 - zNorm * zNorm) * tY;

    cPos.setXYZ(i, x, y, z);
  }
  cPos.needsUpdate = true;
  cabinGeo.computeVertexNormals();

  const cabinMesh = new THREE.Mesh(cabinGeo, windshieldGlassMat);
  cabinMesh.renderOrder = 2;
  carGroup.add(cabinMesh);

  // Subtle dark windshield cowl base & dual wiper blades at bottom of front windshield
  const cowlTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.032, 1.24),
    darkMeshMat,
  );
  cowlTrim.position.set(0.92, 0.96, 0);
  carGroup.add(cowlTrim);

  [-0.26, 0.26].forEach((wz) => {
    const wiper = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.015, 0.44),
      rubberMat,
    );
    wiper.position.set(0.89, 0.985, wz);
    wiper.rotation.y = 0.06;
    carGroup.add(wiper);
  });

  // 4. Glossy Obsidian Roof Arch Cap, Crisp Front Windshield Header & Sculpted Pillars
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.14, 1.29);
  roofShape.bezierCurveTo(-0.76, 1.445, -0.26, 1.478, 0.2, 1.405);
  roofShape.lineTo(0.14, 1.355);
  roofShape.bezierCurveTo(-0.28, 1.418, -0.74, 1.39, -1.08, 1.245);
  roofShape.closePath();

  const roofW = 1.06;
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: roofW,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.025,
    bevelSegments: 4,
    curveSegments: 22,
  });
  roofGeo.translate(0, 0, -roofW / 2);
  roofGeo.computeVertexNormals();
  const roofMesh = new THREE.Mesh(roofGeo, obsidianPaint);
  roofMesh.castShadow = true;
  carGroup.add(roofMesh);

  // Crisp Gloss-Black Upper Windshield Framing Header Bar (frames top edge of front glass)
  const windshieldTopBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.035, 1.12),
    obsidianPaint,
  );
  windshieldTopBar.position.set(0.18, 1.405, 0);
  windshieldTopBar.rotation.z = -0.35;
  carGroup.add(windshieldTopBar);

  // Glossy black outer A-pillar & substantial S-Class C-pillar shoulders + Chrome DLO Trim (both sides)
  [-1, 1].forEach((side) => {
    const aPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.87, 0.94, side * (cabinHalfZAt(0.87, 0.94) - 0.01)),
      new THREE.Vector3(0.56, 1.19, side * (cabinHalfZAt(0.56, 1.19) - 0.01)),
      new THREE.Vector3(0.16, 1.4, side * (cabinHalfZAt(0.16, 1.4) - 0.01)),
    ]);
    const aPillar = new THREE.Mesh(
      new THREE.TubeGeometry(aPillarCurve, 14, 0.036, 8, false),
      obsidianPaint,
    );
    carGroup.add(aPillar);

    const cPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.98, 1.34, side * (cabinHalfZAt(-0.98, 1.34) - 0.015)),
      new THREE.Vector3(-1.32, 1.16, side * (cabinHalfZAt(-1.32, 1.16) - 0.015)),
      new THREE.Vector3(-1.62, 0.96, side * (cabinHalfZAt(-1.62, 0.96) - 0.015)),
    ]);
    const cPillar = new THREE.Mesh(
      new THREE.TubeGeometry(cPillarCurve, 14, 0.058, 8, false),
      obsidianPaint,
    );
    carGroup.add(cPillar);

    // Iconic Arched Polished Chrome Side Window Surround (DLO Trim)
    const dloPoints = [
      [0.72, 0.955],
      [0.44, 1.19],
      [0.14, 1.365],
      [-0.22, 1.405],
      [-0.64, 1.385],
      [-0.98, 1.295],
      [-1.18, 1.14],
      [-1.29, 0.965],
    ].map(([px, py]) => {
      const pz = side * (cabinHalfZAt(px, py) + 0.012);
      return new THREE.Vector3(px, py, pz);
    });
    const dloUpperCurve = new THREE.CatmullRomCurve3(dloPoints);
    const dloUpperTrim = new THREE.Mesh(
      new THREE.TubeGeometry(dloUpperCurve, 36, 0.017, 8, false),
      chromeMat,
    );
    carGroup.add(dloUpperTrim);

    // Lower chrome window beltline strip
    const dloLowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.74, 0.955, side * (cabinHalfZAt(0.74, 0.955) + 0.016)),
      new THREE.Vector3(0.05, 0.96, side * (cabinHalfZAt(0.05, 0.96) + 0.018)),
      new THREE.Vector3(-0.65, 0.968, side * (cabinHalfZAt(-0.65, 0.968) + 0.018)),
      new THREE.Vector3(-1.29, 0.972, side * (cabinHalfZAt(-1.29, 0.972) + 0.016)),
    ]);
    const dloLowerTrim = new THREE.Mesh(
      new THREE.TubeGeometry(dloLowerCurve, 20, 0.015, 8, false),
      chromeMat,
    );
    carGroup.add(dloLowerTrim);

    // Signature Maybach Wide Polished Chrome B-Pillar Trim
    const bBotZ = cabinHalfZAt(-0.14, 0.96) + 0.014;
    const bTopZ = cabinHalfZAt(-0.14, 1.39) + 0.01;
    const bHeight = Math.hypot(1.39 - 0.96, bBotZ - bTopZ);
    const bTilt = Math.atan2(bBotZ - bTopZ, 1.39 - 0.96);
    const bPillarChrome = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, bHeight, 0.016),
      chromeMat,
    );
    bPillarChrome.position.set(
      -0.14,
      (0.96 + 1.39) / 2,
      side * ((bBotZ + bTopZ) / 2),
    );
    bPillarChrome.rotation.x = side * bTilt;
    carGroup.add(bPillarChrome);

    // Fine Rear Quarter-Glass Chrome Divider
    const qBotZ = cabinHalfZAt(-0.96, 0.97) + 0.012;
    const qTopZ = cabinHalfZAt(-0.96, 1.29) + 0.01;
    const qHeight = Math.hypot(1.29 - 0.97, qBotZ - qTopZ);
    const qTilt = Math.atan2(qBotZ - qTopZ, 1.29 - 0.97);
    const qDivider = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, qHeight, 0.014),
      chromeMat,
    );
    qDivider.position.set(
      -0.96,
      (0.97 + 1.29) / 2,
      side * ((qBotZ + qTopZ) / 2),
    );
    qDivider.rotation.x = side * qTilt;
    carGroup.add(qDivider);

    // Lower Side Rocker Chrome Molding Strip
    const rockerChrome = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.028, 0.024),
      chromeMat,
    );
    rockerChrome.position.set(0, 0.255, side * 0.938);
    carGroup.add(rockerChrome);

    // Sleek Flush Door Handles with Subtle Chrome Accent Bar
    [0.24, -0.58].forEach((hx) => {
      const handleBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.034, 0.024),
        obsidianPaint,
      );
      handleBase.position.set(hx, 0.805, side * 0.935);
      carGroup.add(handleBase);

      const handleChrome = new THREE.Mesh(
        new THREE.BoxGeometry(0.145, 0.01, 0.028),
        chromeMat,
      );
      handleChrome.position.set(hx, 0.816, side * 0.938);
      carGroup.add(handleChrome);
    });

    // Aerodynamic Gloss-Black Wing Side Mirrors with LED Turn-Signal Stripe
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(0.62, 0.96, side * 0.88);

    const mirrorStalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.032, 0.09),
      obsidianPaint,
    );
    mirrorStalk.position.set(0.01, -0.015, side * 0.04);
    mirrorGroup.add(mirrorStalk);

    const mirrorCap = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.11, 6, 12),
      obsidianPaint,
    );
    mirrorCap.rotation.x = Math.PI / 2;
    mirrorCap.scale.set(1.15, 1.0, 0.82);
    mirrorCap.position.set(-0.02, 0.015, side * 0.11);
    mirrorCap.castShadow = true;
    mirrorGroup.add(mirrorCap);

    const mirrorTurnLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.011, 0.12),
      ledWhiteMat,
    );
    mirrorTurnLed.position.set(0.032, 0.014, side * 0.115);
    mirrorGroup.add(mirrorTurnLed);

    carGroup.add(mirrorGroup);
  });

  // 5. Iconic Maybach Front Fascia (Vertical-Slat Grille, Hood Star & Chrome Rib, S 450 Plate, Intakes & LEDs)
  const frontFascia = new THREE.Group();
  carGroup.add(frontFascia);

  // Rounded-trapezoidal Maybach grille frame (facing +X)
  const grilleOuter = new THREE.Shape();
  grilleOuter.moveTo(-0.35, -0.155);
  grilleOuter.lineTo(0.35, -0.155);
  grilleOuter.quadraticCurveTo(0.43, -0.145, 0.44, 0.02);
  grilleOuter.quadraticCurveTo(0.44, 0.16, 0.32, 0.17);
  grilleOuter.quadraticCurveTo(0.0, 0.19, -0.32, 0.17);
  grilleOuter.quadraticCurveTo(-0.44, 0.16, -0.44, 0.02);
  grilleOuter.quadraticCurveTo(-0.43, -0.145, -0.35, -0.155);

  const grilleHole = new THREE.Path();
  grilleHole.moveTo(-0.312, -0.122);
  grilleHole.lineTo(0.312, -0.122);
  grilleHole.quadraticCurveTo(0.382, -0.112, 0.39, 0.015);
  grilleHole.quadraticCurveTo(0.39, 0.122, 0.29, 0.13);
  grilleHole.quadraticCurveTo(0.0, 0.145, -0.29, 0.13);
  grilleHole.quadraticCurveTo(-0.39, 0.122, -0.39, 0.015);
  grilleHole.quadraticCurveTo(-0.382, -0.112, -0.312, -0.122);
  grilleOuter.holes.push(grilleHole);

  const grilleFrameGeo = new THREE.ExtrudeGeometry(grilleOuter, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 20,
  });
  grilleFrameGeo.rotateY(Math.PI / 2);
  const grilleFrame = new THREE.Mesh(grilleFrameGeo, chromeMat);
  grilleFrame.position.set(bodyMaxX - 0.018, 0.56, 0);
  grilleFrame.rotation.z = 0.06;
  frontFascia.add(grilleFrame);

  const grilleBackGeo = new THREE.ShapeGeometry(
    new THREE.Shape(grilleHole.getPoints(20)),
  );
  grilleBackGeo.rotateY(Math.PI / 2);
  const grilleBack = new THREE.Mesh(grilleBackGeo, darkMeshMat);
  grilleBack.position.set(bodyMaxX + 0.012, 0.56, 0);
  grilleBack.rotation.z = 0.06;
  frontFascia.add(grilleBack);

  // 19 Fine Vertical Chrome Pinstripe Slats (Signature Maybach Grille)
  const slatCount = 19;
  for (let i = 0; i < slatCount; i++) {
    const t = i / (slatCount - 1) - 0.5;
    const zOff = t * 0.74;
    const isCenter = i === Math.floor(slatCount / 2);
    const archCurve = Math.cos(t * Math.PI);
    const slatH = 0.25 + 0.02 * archCurve;
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, slatH, isCenter ? 0.018 : 0.01),
      chromeMat,
    );
    slat.position.set(bodyMaxX + 0.026 + 0.02 * archCurve, 0.561, zOff);
    slat.rotation.z = 0.06;
    frontFascia.add(slat);
  }

  // Signature Maybach Chrome Center Hood Fin running flush from hood ornament back toward cowl
  const hoodFinCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.04, hoodCrestY + 0.004, 0),
    new THREE.Vector3(1.65, hoodMidY + 0.005, 0),
    new THREE.Vector3(1.22, hoodBackY + 0.005, 0),
  ]);
  const hoodCenterFin = new THREE.Mesh(
    new THREE.TubeGeometry(hoodFinCurve, 14, 0.008, 6, false),
    chromeMat,
  );
  frontFascia.add(hoodCenterFin);

  // Stand-Up 3-Pointed Mercedes Star Hood Ornament
  const ornamentGroup = new THREE.Group();
  ornamentGroup.position.set(2.08, hoodCrestY - 0.004, 0);

  const ornamentBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.032, 0.024, 16),
    chromeMat,
  );
  ornamentBase.position.y = 0.012;
  ornamentGroup.add(ornamentBase);

  const starRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.006, 8, 24),
    chromeMat,
  );
  starRing.rotation.y = Math.PI / 2;
  starRing.position.y = 0.076;
  ornamentGroup.add(starRing);

  for (let s = 0; s < 3; s++) {
    const angle = Math.PI / 2 + (s * 2 * Math.PI) / 3;
    const spoke = new THREE.Mesh(
      new THREE.ConeGeometry(0.0065, 0.048, 6),
      chromeMat,
    );
    spoke.position.set(
      0,
      0.076 + Math.sin(angle) * 0.022,
      Math.cos(angle) * 0.022,
    );
    spoke.rotation.x = Math.PI / 2 - angle;
    ornamentGroup.add(spoke);
  }
  frontFascia.add(ornamentGroup);

  // Lower Front Bumper Continuous Chrome Trim, Center Showroom Plate ("Mercedes-Maybach S 450") & Corner Intakes
  const lowerCenterMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.11, 0.82),
    darkMeshMat,
  );
  lowerCenterMesh.position.set(bodyMaxX - 0.005, 0.305, 0);
  frontFascia.add(lowerCenterMesh);

  // Front Showroom Plate centered beneath the Maybach grille
  const plateBacking = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.115, 0.48),
    darkMeshMat,
  );
  plateBacking.position.set(bodyMaxX + 0.02, 0.32, 0);
  frontFascia.add(plateBacking);

  const plateFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.105),
    plateMat,
  );
  plateFace.rotation.y = Math.PI / 2;
  plateFace.position.set(bodyMaxX + 0.031, 0.32, 0);
  frontFascia.add(plateFace);

  const lowerChromeLip = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.024, 1.38),
    chromeMat,
  );
  lowerChromeLip.position.set(bodyMaxX + 0.004, 0.245, 0);
  frontFascia.add(lowerChromeLip);

  const intakeOuter = new THREE.Shape();
  intakeOuter.moveTo(-0.14, -0.065);
  intakeOuter.lineTo(0.14, -0.065);
  intakeOuter.quadraticCurveTo(0.19, -0.055, 0.18, 0.02);
  intakeOuter.quadraticCurveTo(0.16, 0.075, 0.08, 0.078);
  intakeOuter.lineTo(-0.11, 0.068);
  intakeOuter.quadraticCurveTo(-0.19, 0.055, -0.18, -0.02);
  intakeOuter.quadraticCurveTo(-0.18, -0.062, -0.14, -0.065);

  const intakeHole = new THREE.Path();
  intakeHole.moveTo(-0.115, -0.042);
  intakeHole.lineTo(0.115, -0.042);
  intakeHole.quadraticCurveTo(0.15, -0.032, 0.142, 0.014);
  intakeHole.quadraticCurveTo(0.125, 0.05, 0.068, 0.052);
  intakeHole.lineTo(-0.095, 0.045);
  intakeHole.quadraticCurveTo(-0.15, 0.035, -0.145, -0.014);
  intakeHole.quadraticCurveTo(-0.145, -0.04, -0.115, -0.042);
  intakeOuter.holes.push(intakeHole);

  const intakeBezelGeo = new THREE.ExtrudeGeometry(intakeOuter, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 14,
  });
  intakeBezelGeo.rotateY(Math.PI / 2);

  const intakeBackGeo = new THREE.ShapeGeometry(
    new THREE.Shape(intakeHole.getPoints(14)),
  );
  intakeBackGeo.rotateY(Math.PI / 2);

  [-1, 1].forEach((side) => {
    const intakeGroup = new THREE.Group();
    intakeGroup.position.set(bodyMaxX - 0.065, 0.325, side * 0.56);
    intakeGroup.rotation.y = side * -0.32;

    const bezel = new THREE.Mesh(intakeBezelGeo, chromeMat);
    intakeGroup.add(bezel);

    const backing = new THREE.Mesh(intakeBackGeo, darkMeshMat);
    backing.position.x = 0.012;
    intakeGroup.add(backing);

    frontFascia.add(intakeGroup);
  });

  // Sculpted Multi-Beam LED Headlights with Crisp White DRL Eyebrows
  [-1, 1].forEach((side) => {
    const hlGroup = new THREE.Group();
    hlGroup.position.set(bodyMaxX - 0.12, 0.685, side * 0.61);
    hlGroup.rotation.y = side * -0.36;
    hlGroup.rotation.z = 0.06;

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.115, 0.39),
      headlightHousingMat,
    );
    hlGroup.add(housing);

    const drlTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.022, 0.37),
      ledWhiteMat,
    );
    drlTop.position.set(0.066, 0.04, 0);
    hlGroup.add(drlTop);

    const drlOuter = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.065, 0.025),
      ledWhiteMat,
    );
    drlOuter.position.set(0.066, 0.015, side * 0.175);
    hlGroup.add(drlOuter);

    [-0.095, 0.0, 0.095].forEach((pz) => {
      const proj = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.032, 0.055),
        ledWhiteMat,
      );
      proj.position.set(0.064, -0.012, pz);
      hlGroup.add(proj);
    });

    frontFascia.add(hlGroup);
  });

  // 6. Iconic S-Class Rear Fascia (Wrap-Around Triangular Red LED Taillights, Chrome Trunk Bar & Exhausts)
  const rearFascia = new THREE.Group();
  carGroup.add(rearFascia);

  const trunkChromeBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.024, 1.38),
    chromeMat,
  );
  trunkChromeBar.position.set(bodyMinX + 0.005, 0.77, 0);
  rearFascia.add(trunkChromeBar);

  const rearBadgeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.042, 0.006, 8, 22),
    chromeMat,
  );
  rearBadgeRing.rotation.y = Math.PI / 2;
  rearBadgeRing.position.set(bodyMinX - 0.012, 0.705, 0);
  rearFascia.add(rearBadgeRing);

  [-1, 1].forEach((side) => {
    const tailGroup = new THREE.Group();
    tailGroup.position.set(bodyMinX + 0.055, 0.715, side * 0.56);
    tailGroup.rotation.y = side * 0.24;

    const tailMain = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.105, 0.44),
      taillightRedMat,
    );
    tailGroup.add(tailMain);

    const ledBladeTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.018, 0.41),
      taillightGlowMat,
    );
    ledBladeTop.position.set(-0.056, 0.026, 0);
    tailGroup.add(ledBladeTop);

    const ledBladeBot = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.015, 0.34),
      taillightGlowMat,
    );
    ledBladeBot.position.set(-0.056, -0.022, side * 0.03);
    tailGroup.add(ledBladeBot);

    const sideWrap = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.095, 0.065),
      taillightRedMat,
    );
    sideWrap.position.set(0.09, 0.004, side * 0.215);
    sideWrap.rotation.y = side * -0.22;
    tailGroup.add(sideWrap);

    rearFascia.add(tailGroup);
  });

  const rearDiffuser = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.13, 1.46),
    darkMeshMat,
  );
  rearDiffuser.position.set(bodyMinX + 0.065, 0.285, 0);
  rearFascia.add(rearDiffuser);

  const rearChromeStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.02, 1.48),
    chromeMat,
  );
  rearChromeStrip.position.set(bodyMinX + 0.01, 0.345, 0);
  rearFascia.add(rearChromeStrip);

  [-0.52, 0.52].forEach((zOff) => {
    const exhaustBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.072, 0.24),
      chromeMat,
    );
    exhaustBezel.position.set(bodyMinX + 0.02, 0.275, zOff);
    rearFascia.add(exhaustBezel);

    const exhaustBore = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.048, 0.2),
      underbodyMat,
    );
    exhaustBore.position.set(bodyMinX - 0.008, 0.275, zOff);
    rearFascia.add(exhaustBore);
  });

  // 7. Four Luxury Multi-Spoke Diamond-Cut Alloy Wheels with Rounded Lathe Tires
  const tireHalfW = wheelW / 2;
  const rimR = wheelR * 0.71;
  const tireProfile: THREE.Vector2[] = [
    new THREE.Vector2(rimR - 0.01, -tireHalfW + 0.015),
    new THREE.Vector2(rimR + 0.01, -tireHalfW),
    new THREE.Vector2(wheelR - 0.025, -tireHalfW),
    new THREE.Vector2(wheelR, -tireHalfW + 0.028),
    new THREE.Vector2(wheelR, tireHalfW - 0.028),
    new THREE.Vector2(wheelR - 0.025, tireHalfW),
    new THREE.Vector2(rimR + 0.01, tireHalfW),
    new THREE.Vector2(rimR - 0.01, tireHalfW - 0.015),
  ];
  const tireGeo = new THREE.LatheGeometry(tireProfile, 36);
  tireGeo.rotateX(Math.PI / 2);
  tireGeo.computeVertexNormals();

  const barrelGeo = new THREE.CylinderGeometry(
    rimR - 0.004,
    rimR - 0.004,
    wheelW - 0.02,
    32,
  );
  barrelGeo.rotateX(Math.PI / 2);

  const rimLipGeo = new THREE.TorusGeometry(rimR - 0.004, 0.011, 10, 36);
  const innerHubGeo = new THREE.CylinderGeometry(0.056, 0.06, 0.032, 20);
  innerHubGeo.rotateX(Math.PI / 2);

  const hubCapStarRingGeo = new THREE.TorusGeometry(0.032, 0.004, 6, 18);
  const spokeLen = rimR - 0.048;
  const spokeGeo = new THREE.BoxGeometry(spokeLen, 0.013, 0.014);
  const brakeDiscGeo = new THREE.CylinderGeometry(
    rimR * 0.76,
    rimR * 0.76,
    0.024,
    24,
  );
  brakeDiscGeo.rotateX(Math.PI / 2);
  const caliperGeo = new THREE.BoxGeometry(0.095, 0.145, 0.065);

  const wheelCoords: [number, number][] = [
    [wheelAxleX, wheelTrackZ],
    [wheelAxleX, -wheelTrackZ],
    [-wheelAxleX, wheelTrackZ],
    [-wheelAxleX, -wheelTrackZ],
  ];

  wheelCoords.forEach(([wx, wz]) => {
    const side = Math.sign(wz);
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, wheelR, wz);

    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wGroup.add(tire);

    const barrel = new THREE.Mesh(barrelGeo, wheelBarrelMat);
    wGroup.add(barrel);

    const rotor = new THREE.Mesh(brakeDiscGeo, brakeDiscMat);
    rotor.position.z = side * 0.02;
    wGroup.add(rotor);

    const caliper = new THREE.Mesh(caliperGeo, brakeCaliperMat);
    caliper.position.set(wx > 0 ? -0.11 : 0.11, 0.02, side * 0.022);
    wGroup.add(caliper);

    const faceZ = side * (tireHalfW - 0.016);

    const rimLip = new THREE.Mesh(rimLipGeo, alloyMat);
    rimLip.position.z = faceZ;
    wGroup.add(rimLip);

    const numPairs = 8;
    for (let p = 0; p < numPairs; p++) {
      const baseAngle = (p * Math.PI * 2) / numPairs;
      [-0.125, 0.125].forEach((offsetAngle) => {
        const ang = baseAngle + offsetAngle;
        const spoke = new THREE.Mesh(spokeGeo, alloyMat);
        const rMid = 0.048 + spokeLen / 2;
        spoke.position.set(
          Math.cos(ang) * rMid,
          Math.sin(ang) * rMid,
          faceZ - side * 0.008,
        );
        spoke.rotation.z = ang;
        wGroup.add(spoke);
      });
    }

    const hub = new THREE.Mesh(innerHubGeo, wheelBarrelMat);
    hub.position.z = faceZ - side * 0.004;
    wGroup.add(hub);

    const hubRing = new THREE.Mesh(hubCapStarRingGeo, chromeMat);
    hubRing.position.z = faceZ + side * 0.013;
    wGroup.add(hubRing);

    carGroup.add(wGroup);
  });

  return carGroup;
}
