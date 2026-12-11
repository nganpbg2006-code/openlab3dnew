import * as THREE from 'three';
import { SceneMaterials } from './vat-lieu';

export interface CarAndExhaustAssembly {
  carGroup: THREE.Group;
  exhaustGroup: THREE.Group;
  /**
   * Smoothly blends the car appearance:
   * - visibility: 0 (hidden) -> 1 (visible)
   * - xrayAmount: 0 (solid mirror-gloss Rosso Corsa Ferrari LaFerrari) -> 1 (translucent X-ray)
   */
  updateCarVisuals: (visibility: number, xrayAmount: number) => void;
  /**
   * Spins all 4 LaFerrari 5-spoke star wheels, cross-drilled carbon-ceramic rotors, axles & driveshaft
   * smoothly in place while the car body stays completely stationary on the studio floor.
   */
  spinWheels: (dt: number, isPlaying: boolean, rpm: number) => void;
  dispose: () => void;
}

interface HullStation {
  x: number;
  halfW: number;
  bottomY: number;
  beltY: number;
  hoodY: number;
  fenderPeak: number;
  shoulderPinch: number;
  noseSweep: number; // +X sweep at outer edges to carve the pointed F1 V-nose prow
  sideScoop: number; // 0..1 inward wasp-waist door sculpt diving into the massive rear side intakes
  cabinOpen: number; // 0 = solid hood/deck, 1 = open cockpit tub visible through smoked canopy glass
}

/**
 * Evaluates smooth semicircular wheel-arch flare lift for the outer fender lip around front (-1.36) & rear (+1.36) axles.
 */
function wheelArchLift(x: number): number {
  const archR = 0.415;
  let lift = 0;
  for (const ax of [-1.36, 1.36]) {
    const dx = Math.abs(x - ax);
    if (dx < archR) {
      const h = Math.sqrt(archR * archR - dx * dx);
      lift = Math.max(lift, h * 0.94);
    }
  }
  return lift;
}

/**
 * Builds a Class-A smooth, photo-faithful Ferrari LaFerrari lower body shell:
 * - 84 Catmull-Rom longitudinal slices x 56 smooth cross-section points
 * - Genuinely undercut open front F1 mouth (bottomY raised to 0.375 across nose tip so twin deep honeycomb intakes
 *   and the central vertical F1 pylon + swept red front wing + carbon splitter read with razor clarity!)
 * - Tall bulbous front fender arches flanking the deeply sculpted central hood S-duct channel
 *   (engineered with full clearance over the front 4-cylinder engine at y <= 0.703)
 * - Cinched wasp-waist door undercut carving deeply into massive triangular side air intakes
 * - Voluptuous wide rear haunches swelling over the rear wheels & crisp recessed Kammback rear fascia
 */
function buildLaFerrariLowerBody(): THREE.BufferGeometry {
  const controlStations: HullStation[] = [
    // Sharp pointed F1 V-nose brow (-X) — genuinely undercut at y = 0.38 so the F1 mouth is wide open!
    { x: -2.38, halfW: 0.24, bottomY: 0.385, beltY: 0.44, hoodY: 0.435, fenderPeak: 0.0, shoulderPinch: 0.86, noseSweep: 0.08, sideScoop: 0.0, cabinOpen: 0 },
    { x: -2.26, halfW: 0.66, bottomY: 0.375, beltY: 0.485, hoodY: 0.468, fenderPeak: 0.036, shoulderPinch: 0.88, noseSweep: 0.17, sideScoop: 0.0, cabinOpen: 0 },
    { x: -2.08, halfW: 0.89, bottomY: 0.355, beltY: 0.56, hoodY: 0.508, fenderPeak: 0.092, shoulderPinch: 0.88, noseSweep: 0.14, sideScoop: 0.0, cabinOpen: 0 },
    // Underbody drops down smoothly right behind the front radiator grilles (x = -1.92)
    { x: -1.90, halfW: 0.955, bottomY: 0.165, beltY: 0.655, hoodY: 0.605, fenderPeak: 0.105, shoulderPinch: 0.88, noseSweep: 0.07, sideScoop: 0.0, cabinOpen: 0 },
    // Tall muscular LaFerrari front fender crests over front axle (x = -1.36) with deep hood S-duct valley
    { x: -1.62, halfW: 0.985, bottomY: 0.158, beltY: 0.745, hoodY: 0.718, fenderPeak: 0.088, shoulderPinch: 0.88, noseSweep: 0.02, sideScoop: 0.0, cabinOpen: 0 },
    { x: -1.36, halfW: 0.995, bottomY: 0.16, beltY: 0.775, hoodY: 0.735, fenderPeak: 0.074, shoulderPinch: 0.88, noseSweep: 0.0, sideScoop: 0.0, cabinOpen: 0 },
    { x: -1.04, halfW: 0.965, bottomY: 0.16, beltY: 0.765, hoodY: 0.745, fenderPeak: 0.038, shoulderPinch: 0.88, noseSweep: 0.0, sideScoop: 0.08, cabinOpen: 0 },
    // Steeply raked windshield cowl (-0.82) transitioning into open cab-forward cockpit & pinched door waist
    { x: -0.78, halfW: 0.935, bottomY: 0.16, beltY: 0.752, hoodY: 0.748, fenderPeak: 0.012, shoulderPinch: 0.86, noseSweep: 0.0, sideScoop: 0.28, cabinOpen: 0.05 },
    { x: -0.52, halfW: 0.92, bottomY: 0.16, beltY: 0.742, hoodY: 0.738, fenderPeak: 0.005, shoulderPinch: 0.84, noseSweep: 0.0, sideScoop: 0.62, cabinOpen: 1.0 },
    { x: -0.05, halfW: 0.91, bottomY: 0.16, beltY: 0.738, hoodY: 0.738, fenderPeak: 0.008, shoulderPinch: 0.83, noseSweep: 0.0, sideScoop: 0.92, cabinOpen: 1.0 },
    { x: 0.42, halfW: 0.945, bottomY: 0.165, beltY: 0.762, hoodY: 0.748, fenderPeak: 0.026, shoulderPinch: 0.82, noseSweep: 0.0, sideScoop: 1.0, cabinOpen: 1.0 },
    // Massive muscular rear haunches erupting outward behind the triangular side intakes over rear axle (x = +1.36)
    { x: 0.78, halfW: 1.045, bottomY: 0.17, beltY: 0.84, hoodY: 0.785, fenderPeak: 0.052, shoulderPinch: 0.84, noseSweep: 0.0, sideScoop: 0.28, cabinOpen: 0.3 },
    { x: 1.12, halfW: 1.08, bottomY: 0.175, beltY: 0.885, hoodY: 0.805, fenderPeak: 0.062, shoulderPinch: 0.85, noseSweep: 0.0, sideScoop: 0.0, cabinOpen: 0 },
    { x: 1.44, halfW: 1.075, bottomY: 0.18, beltY: 0.88, hoodY: 0.795, fenderPeak: 0.055, shoulderPinch: 0.85, noseSweep: 0.0, sideScoop: 0.0, cabinOpen: 0 },
    // Sculpted rear V12 decklid tapering cleanly to crisp recessed LaFerrari Kammback tail (+X)
    { x: 1.78, halfW: 1.03, bottomY: 0.195, beltY: 0.84, hoodY: 0.765, fenderPeak: 0.036, shoulderPinch: 0.86, noseSweep: -0.02, sideScoop: 0.0, cabinOpen: 0 },
    { x: 2.08, halfW: 0.985, bottomY: 0.22, beltY: 0.78, hoodY: 0.725, fenderPeak: 0.018, shoulderPinch: 0.88, noseSweep: -0.06, sideScoop: 0.0, cabinOpen: 0 },
    { x: 2.26, halfW: 0.92, bottomY: 0.36, beltY: 0.715, hoodY: 0.695, fenderPeak: 0.008, shoulderPinch: 0.90, noseSweep: -0.08, sideScoop: 0.0, cabinOpen: 0 },
    { x: 2.33, halfW: 0.80, bottomY: 0.44, beltY: 0.675, hoodY: 0.675, fenderPeak: 0.0, shoulderPinch: 0.90, noseSweep: -0.05, sideScoop: 0.0, cabinOpen: 0 },
  ];

  const cA = new THREE.CatmullRomCurve3(
    controlStations.map((s) => new THREE.Vector3(s.x, s.halfW, s.bottomY))
  );
  const cB = new THREE.CatmullRomCurve3(
    controlStations.map((s) => new THREE.Vector3(s.beltY, s.hoodY, s.fenderPeak))
  );
  const cC = new THREE.CatmullRomCurve3(
    controlStations.map((s) => new THREE.Vector3(s.shoulderPinch, s.cabinOpen, s.noseSweep))
  );
  const cD = new THREE.CatmullRomCurve3(
    controlStations.map((s) => new THREE.Vector3(s.sideScoop, 0, 0))
  );

  const slices = 84;
  const ringPts = 56;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= slices; s++) {
    const u = s / slices;
    const pA = cA.getPoint(u);
    const pB = cB.getPoint(u);
    const pC = cC.getPoint(u);
    const pD = cD.getPoint(u);

    const xBase = pA.x;
    const halfW = pA.y;
    const baseBottomY = pA.z;
    const beltY = pB.x;
    const hoodY = pB.y;
    const fenderPeak = pB.z;
    const shoulderPinch = pC.x;
    const cabinOpen = THREE.MathUtils.clamp(pC.y, 0, 1);
    const noseSweep = pC.z;
    const sideScoop = THREE.MathUtils.clamp(pD.x, 0, 1);

    const archLift = wheelArchLift(xBase);
    const outerBotY = Math.min(beltY - 0.08, baseBottomY + archLift);
    const midY = outerBotY + (beltY - outerBotY) * 0.54;
    const topW = halfW * shoulderPinch;

    // Dramatic inward wasp-waist door pinch diving toward the rear triangular air ducts
    const midPinch = 1.0 - sideScoop * 0.145;
    const lowPinch = 1.0 - sideScoop * 0.085;

    // Open cockpit floor vs recessed central hood S-duct channel
    const centerTopY = THREE.MathUtils.lerp(hoodY, 0.49, cabinOpen);
    const innerTopY = THREE.MathUtils.lerp(hoodY + fenderPeak * 0.15, 0.53, cabinOpen);
    const outerTopY = beltY + fenderPeak;

    const ringCtrl: THREE.Vector3[] = [
      new THREE.Vector3(0, baseBottomY, 0.0),
      new THREE.Vector3(0, baseBottomY, halfW * 0.54),
      new THREE.Vector3(0, outerBotY, halfW * 0.86 * lowPinch),
      new THREE.Vector3(0, outerBotY + 0.075, halfW * 0.96 * lowPinch),
      new THREE.Vector3(0, midY, halfW * 1.0 * midPinch),
      new THREE.Vector3(0, beltY - 0.065, halfW * 0.97 * (0.96 + 0.04 * (1 - sideScoop))),
      new THREE.Vector3(0, outerTopY, topW * 0.94),
      new THREE.Vector3(0, innerTopY, topW * 0.52),
      new THREE.Vector3(0, centerTopY, 0.0),
      new THREE.Vector3(0, innerTopY, -topW * 0.52),
      new THREE.Vector3(0, outerTopY, -topW * 0.94),
      new THREE.Vector3(0, beltY - 0.065, -halfW * 0.97 * (0.96 + 0.04 * (1 - sideScoop))),
      new THREE.Vector3(0, midY, -halfW * 1.0 * midPinch),
      new THREE.Vector3(0, outerBotY + 0.075, -halfW * 0.96 * lowPinch),
      new THREE.Vector3(0, outerBotY, -halfW * 0.86 * lowPinch),
      new THREE.Vector3(0, baseBottomY, -halfW * 0.54),
    ];

    const ringSpline = new THREE.CatmullRomCurve3(ringCtrl, true, 'centripetal', 0.5);
    for (let p = 0; p < ringPts; p++) {
      const pt = ringSpline.getPoint(p / ringPts);
      const zNorm = Math.min(1, Math.abs(pt.z) / Math.max(0.18, halfW));
      const xSwept = xBase + noseSweep * zNorm * zNorm;
      positions.push(xSwept, pt.y, pt.z);
    }
  }

  for (let s = 0; s < slices; s++) {
    const baseA = s * ringPts;
    const baseB = (s + 1) * ringPts;
    for (let p = 0; p < ringPts; p++) {
      const nextP = (p + 1) % ringPts;
      const a = baseA + p;
      const b = baseA + nextP;
      const c = baseB + nextP;
      const d = baseB + p;
      indices.push(a, d, c);
      indices.push(a, c, b);
    }
  }

  // Sharp pointed F1 front prow cap & crisp rear Kammback cap
  const frontCenterIdx = positions.length / 3;
  positions.push(-2.415, 0.415, 0);
  for (let p = 0; p < ringPts; p++) {
    const nextP = (p + 1) % ringPts;
    indices.push(frontCenterIdx, p, nextP);
  }

  const lastBase = slices * ringPts;
  const rearCenterIdx = positions.length / 3;
  positions.push(2.345, 0.56, 0);
  for (let p = 0; p < ringPts; p++) {
    const nextP = (p + 1) % ringPts;
    indices.push(rearCenterIdx, lastBase + nextP, lastBase + p);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a silky curved 3D bicubic surface patch between two 3D spline rails
 * with smooth outward crown bulge.
 */
function buildCurvedPanelPatch(
  railAPts: THREE.Vector3[],
  railBPts: THREE.Vector3[],
  uSegs: number,
  vSegs: number,
  bulgeDir: THREE.Vector3,
  bulgeAmount: number
): THREE.BufferGeometry {
  const curveA = new THREE.CatmullRomCurve3(railAPts);
  const curveB = new THREE.CatmullRomCurve3(railBPts);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ptA = new THREE.Vector3();
  const ptB = new THREE.Vector3();
  const p = new THREE.Vector3();

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    curveA.getPoint(u, ptA);
    curveB.getPoint(u, ptB);

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      p.lerpVectors(ptA, ptB, v);
      const bulge = Math.sin(v * Math.PI) * (0.45 + 0.55 * Math.sin(u * Math.PI)) * bulgeAmount;
      p.addScaledVector(bulgeDir, bulge);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  const stride = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = (iu + 1) * stride + iv + 1;
      const d = (iu + 1) * stride + iv;
      indices.push(a, d, c);
      indices.push(a, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds:
 * 1) Photo-Faithful Rosso Corsa Ferrari LaFerrari Hypercar (Front, Side, Canopy & Rear matched 1:1 to real photos!)
 *    - Open recessed F1 front mouth, sculpted outer bumper cheeks, central vertical red nose pylon, swept red F1 front wing,
 *      flush carbon-fiber splitter, twin honeycomb grilles & angled carbon radiator tunnels
 *    - Deep sculpted central hood S-duct exhaust vent, V-crease seams & yellow Scuderia nose/fender shields
 *    - Crystalline silver-reflector swept vertical L-shaped LED headlights with 10-segment white DRL blades
 *    - Gloss-black fighter-jet teardrop canopy, wraparound windshield, single wiper & long-stalk carbon wing mirrors
 *    - Wasp-waist door undercut diving into huge pitch-black triangular side intakes & rear fender teardrop air outlets
 *    - Tapered V-trapezoid rear V12 glass window with thick angled black carbon louver frames & visible V12 red-spine engine bay
 *    - Full-width Rosso Corsa horizontal rear bar + iconic VERTICAL CENTRAL ROSSO CORSA F1 SPINE FIN
 *      topped with a chrome silver Prancing Horse and bottomed with the vertical rectangular F1 LED rain light matrix!
 *    - Twin circular Ferrari taillights (thick ruby-red LED ring + bright crystalline silver-white circular center core!)
 *    - Full-width honeycomb rear grille, gloss-carbon bumper beam with twin slim red reflectors, twin boxy Venturi diffuser tunnels,
 *      and authentic OUTBOARD QUAD EXHAUST TIPS framed by Rosso Corsa outer lower bumper cheeks!
 *    - Forged satin-titanium 5-spoke star wheels, yellow Ferrari center caps, carbon-ceramic discs & Modena Yellow Brembo calipers
 * 2) Complete stainless-steel exhaust system connecting front 4-cylinder engine -> central catalytic converter ->
 *    rear Y-split muffler -> authentic LaFerrari outboard quad chrome tailpipes!
 */
export function createCarAndExhaustAssembly(
  materials: SceneMaterials
): CarAndExhaustAssembly {
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMaterials.push(m);
    return m;
  };

  // Dedicated Ferrari interior, V12 showcase & drivetrain materials
  const cabinSeatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.56,
      metalness: 0.1,
      transparent: true,
      opacity: 1,
    })
  );
  const cabinDashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161a22,
      roughness: 0.48,
      metalness: 0.22,
      transparent: true,
      opacity: 1,
    })
  );
  const dashScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.72,
      roughness: 0.2,
      transparent: true,
      opacity: 1,
    })
  );
  const drivetrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.34,
      metalness: 0.82,
      transparent: true,
      opacity: 1,
    })
  );
  const gearboxMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.44,
      metalness: 0.72,
      transparent: true,
      opacity: 1,
    })
  );
  const fuelTankMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
      roughness: 0.38,
      metalness: 0.42,
      transparent: true,
      opacity: 1,
    })
  );
  const fuelLineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.65,
      transparent: true,
      opacity: 1,
    })
  );
  const deepCavityMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x05070a,
      roughness: 0.92,
      metalness: 0.08,
      transparent: false,
      opacity: 1,
      side: THREE.DoubleSide,
    })
  );
  const ferrariYellowCapMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      metalness: 0.25,
      roughness: 0.2,
      clearcoat: 0.9,
      transparent: false,
      opacity: 1,
    })
  );
  const tailWhiteCoreMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.65,
      metalness: 0.35,
      roughness: 0.12,
      clearcoat: 1.0,
      transparent: false,
      opacity: 1,
    })
  );

  // =========================================================================
  // 1. ROSSO CORSA FERRARI LaFERRARI HYPERCAR EXTERIOR (grounded flush at y = 0)
  // =========================================================================
  const carGroup = new THREE.Group();
  carGroup.name = 'FerrariLaFerrariHypercar';

  // 1A. Sculpted Rosso Corsa Lower Body Shell
  const bodyHullGeo = track(buildLaFerrariLowerBody());
  const bodyHullMesh = new THREE.Mesh(bodyHullGeo, materials.carPearlWhite);
  bodyHullMesh.castShadow = true;
  bodyHullMesh.receiveShadow = true;
  carGroup.add(bodyHullMesh);

  // Subtle contour wireframe lines ONLY visible in X-Ray mode
  const xrayLinesGeo = track(new THREE.EdgesGeometry(bodyHullGeo, 28));
  const xrayLinesMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xfca5a5,
      transparent: true,
      opacity: 0.0,
    })
  );
  const xrayLines = new THREE.LineSegments(xrayLinesGeo, xrayLinesMat);
  carGroup.add(xrayLines);

  // 4 Tight Sculpted Rosso Corsa Wheel-Arch Flare Lips framing all 4 wheel wells cleanly
  const archFlareGeo = track(
    new THREE.TorusGeometry(0.402, 0.02, 12, 32, Math.PI * 1.04)
  );
  [
    [-1.36, 0.975],
    [-1.36, -0.975],
    [1.36, 1.045],
    [1.36, -1.045],
  ].forEach(([ax, az]) => {
    const flare = new THREE.Mesh(archFlareGeo, materials.carPearlWhite);
    flare.position.set(ax, 0.355, az);
    flare.rotation.z = -0.02 * Math.PI;
    carGroup.add(flare);
  });

  // =========================================================================
  // 1B. GLOSS-BLACK FIGHTER-JET TEARDROP CANOPY (ROOF, WINDSHIELD, SIDE GLASS & LONG-STALK MIRRORS)
  // =========================================================================

  // Low-slung curved Gloss-Black LaFerrari Roof Panel seamlessly meeting the rear V12 glass header
  const roofGeo = track(
    buildCurvedPanelPatch(
      [
        new THREE.Vector3(-0.22, 1.11, -0.52),
        new THREE.Vector3(0.10, 1.15, -0.505),
        new THREE.Vector3(0.44, 1.132, -0.475),
        new THREE.Vector3(0.76, 1.068, -0.445),
      ],
      [
        new THREE.Vector3(-0.22, 1.11, 0.52),
        new THREE.Vector3(0.10, 1.15, 0.505),
        new THREE.Vector3(0.44, 1.132, 0.475),
        new THREE.Vector3(0.76, 1.068, 0.445),
      ],
      26,
      20,
      new THREE.Vector3(0, 1, 0),
      0.042
    )
  );
  const roofMesh = new THREE.Mesh(roofGeo, materials.carRoofBlack);
  roofMesh.castShadow = true;
  carGroup.add(roofMesh);

  // Subtle central roof recessed aero channel
  const roofScoopGeo = track(new THREE.BoxGeometry(0.32, 0.016, 0.14));
  const roofScoop = new THREE.Mesh(roofScoopGeo, materials.carTrimGlossBlack);
  roofScoop.position.set(0.36, 1.178, 0);
  roofScoop.rotation.z = -0.07;
  carGroup.add(roofScoop);

  const findCurveTForX = (curve: THREE.CatmullRomCurve3, targetX: number): number => {
    let lo = 0;
    let hi = 1;
    for (let iter = 0; iter < 24; iter++) {
      const mid = (lo + hi) * 0.5;
      if (curve.getPoint(mid).x < targetX) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return (lo + hi) * 0.5;
  };

  [-1, 1].forEach((side) => {
    // Continuous gloss-black A-pillar -> canopy cant-rail -> teardrop C-arch
    const canopyArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.84, 0.742, side * 0.735),
      new THREE.Vector3(-0.54, 0.94, side * 0.635),
      new THREE.Vector3(-0.22, 1.11, side * 0.52),
      new THREE.Vector3(0.10, 1.15, side * 0.505),
      new THREE.Vector3(0.44, 1.132, side * 0.475),
      new THREE.Vector3(0.76, 1.068, side * 0.445),
      new THREE.Vector3(0.92, 0.96, side * 0.50),
      new THREE.Vector3(0.84, 0.825, side * 0.65),
    ]);
    const canopyArchGeo = track(new THREE.TubeGeometry(canopyArchCurve, 54, 0.025, 14, false));
    const canopyArchMesh = new THREE.Mesh(canopyArchGeo, materials.carRoofBlack);
    canopyArchMesh.castShadow = true;
    carGroup.add(canopyArchMesh);

    // Sleek black teardrop window sail behind side glass
    const canopyRearSailGeo = track(
      buildCurvedPanelPatch(
        [
          new THREE.Vector3(0.44, 1.132, side * 0.475),
          new THREE.Vector3(0.76, 1.068, side * 0.445),
          new THREE.Vector3(0.92, 0.96, side * 0.50),
        ],
        [
          new THREE.Vector3(0.56, 0.785, side * 0.755),
          new THREE.Vector3(0.74, 0.818, side * 0.745),
          new THREE.Vector3(0.86, 0.84, side * 0.67),
        ],
        14,
        10,
        new THREE.Vector3(0, 0.35, side * 0.94),
        0.02
      )
    );
    carGroup.add(new THREE.Mesh(canopyRearSailGeo, materials.carRoofBlack));

    // Smoked Curved Teardrop Side Window Glass
    const tStart = findCurveTForX(canopyArchCurve, -0.80);
    const tEnd = findCurveTForX(canopyArchCurve, 0.54);
    const topPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const pt = canopyArchCurve.getPoint(THREE.MathUtils.lerp(tStart, tEnd, i / 12));
      topPts.push(new THREE.Vector3(pt.x, pt.y - 0.005, pt.z - side * 0.002));
    }
    const sideGlassGeo = track(
      buildCurvedPanelPatch(
        [
          new THREE.Vector3(-0.80, 0.745, side * 0.74),
          new THREE.Vector3(-0.42, 0.74, side * 0.748),
          new THREE.Vector3(0.02, 0.742, side * 0.75),
          new THREE.Vector3(0.36, 0.765, side * 0.755),
          new THREE.Vector3(0.58, 0.79, side * 0.745),
        ],
        topPts,
        28,
        14,
        new THREE.Vector3(0, 0.3, side * 0.95),
        0.025
      )
    );
    carGroup.add(new THREE.Mesh(sideGlassGeo, materials.carGlass));

    // SIGNATURE LaFERRARI LONG-STALK CARBON-FIBER WING MIRRORS (visible front & rear in ALL 4 photos!)
    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.81, 0.752, side * 0.745),
      new THREE.Vector3(-0.78, 0.835, side * 0.895),
      new THREE.Vector3(-0.74, 0.918, side * 1.045),
      new THREE.Vector3(-0.71, 0.938, side * 1.11),
    ]);
    const stalkGeo = track(new THREE.TubeGeometry(stalkCurve, 20, 0.011, 10, false));
    const stalkMesh = new THREE.Mesh(stalkGeo, materials.carTrimGlossBlack);
    stalkMesh.castShadow = true;
    carGroup.add(stalkMesh);

    const mirrorPod = new THREE.Group();
    mirrorPod.position.set(-0.71, 0.948, side * 1.13);
    mirrorPod.rotation.y = side * -0.18;

    const mirrorUpperGeo = track(new THREE.SphereGeometry(0.068, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
    mirrorUpperGeo.scale(1.38, 0.68, 1.12);
    const mirrorUpper = new THREE.Mesh(mirrorUpperGeo, materials.carPearlWhite);
    mirrorUpper.castShadow = true;
    mirrorPod.add(mirrorUpper);

    const mirrorLowerGeo = track(new THREE.SphereGeometry(0.066, 18, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52));
    mirrorLowerGeo.scale(1.35, 0.52, 1.08);
    mirrorPod.add(new THREE.Mesh(mirrorLowerGeo, materials.carRoofBlack));

    // Reflective mirror glass facing rearward (clearly visible in Rear Photos 1 & 2!)
    const mirrorGlassGeo = track(new THREE.CircleGeometry(0.044, 16));
    mirrorGlassGeo.scale(1.25, 0.7, 1);
    const mirrorGlass = new THREE.Mesh(mirrorGlassGeo, materials.chromeTip);
    mirrorGlass.position.set(0.072, -0.004, 0);
    mirrorGlass.rotation.y = Math.PI / 2;
    mirrorPod.add(mirrorGlass);

    carGroup.add(mirrorPod);
  });

  // STEEPLY RAKED CURVED WRAPAROUND FRONT WINDSHIELD
  const frontWindshieldGeo = track(
    buildCurvedPanelPatch(
      [
        new THREE.Vector3(-0.84, 0.745, -0.73),
        new THREE.Vector3(-0.90, 0.745, -0.36),
        new THREE.Vector3(-0.92, 0.748, 0.0),
        new THREE.Vector3(-0.90, 0.745, 0.36),
        new THREE.Vector3(-0.84, 0.745, 0.73),
      ],
      [
        new THREE.Vector3(-0.22, 1.11, -0.52),
        new THREE.Vector3(-0.255, 1.138, -0.26),
        new THREE.Vector3(-0.268, 1.148, 0.0),
        new THREE.Vector3(-0.255, 1.138, 0.26),
        new THREE.Vector3(-0.22, 1.11, 0.52),
      ],
      28,
      18,
      new THREE.Vector3(-0.46, 0.88, 0),
      0.036
    )
  );
  carGroup.add(new THREE.Mesh(frontWindshieldGeo, materials.carGlass));

  // Gloss-Black Windshield Cowl Trim Panel & Header Gasket
  const cowlPanelGeo = track(
    buildCurvedPanelPatch(
      [
        new THREE.Vector3(-0.96, 0.744, -0.68),
        new THREE.Vector3(-1.02, 0.745, 0.0),
        new THREE.Vector3(-0.96, 0.744, 0.68),
      ],
      [
        new THREE.Vector3(-0.82, 0.75, -0.735),
        new THREE.Vector3(-0.90, 0.753, 0.0),
        new THREE.Vector3(-0.82, 0.75, 0.735),
      ],
      22,
      6,
      new THREE.Vector3(0, 1, 0),
      0.008
    )
  );
  carGroup.add(new THREE.Mesh(cowlPanelGeo, materials.carRoofBlack));

  const roofHeaderCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 1.11, -0.525),
    new THREE.Vector3(-0.268, 1.15, 0),
    new THREE.Vector3(-0.22, 1.11, 0.525),
  ]);
  const roofHeaderGeo = track(new THREE.TubeGeometry(roofHeaderCurve, 24, 0.017, 8, false));
  carGroup.add(new THREE.Mesh(roofHeaderGeo, materials.carRoofBlack));

  // Single Signature LaFerrari Articulated Matte-Black Windshield Wiper (Photos 3 & 4!)
  const wiperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.89, 0.77, 0.04),
    new THREE.Vector3(-0.875, 0.776, -0.26),
    new THREE.Vector3(-0.84, 0.782, -0.58),
  ]);
  const wiperGeo = track(new THREE.TubeGeometry(wiperCurve, 18, 0.0085, 6, false));
  carGroup.add(new THREE.Mesh(wiperGeo, materials.carRoofBlack));

  // Interior Rear-View Mirror
  const mirrorStemGeo = track(new THREE.CylinderGeometry(0.007, 0.007, 0.065, 8));
  const mirrorStem = new THREE.Mesh(mirrorStemGeo, cabinDashMat);
  mirrorStem.position.set(-0.28, 1.09, 0);
  carGroup.add(mirrorStem);
  const interiorMirrorGeo = track(new THREE.BoxGeometry(0.028, 0.048, 0.16));
  const interiorMirror = new THREE.Mesh(interiorMirrorGeo, cabinDashMat);
  interiorMirror.position.set(-0.30, 1.054, 0);
  carGroup.add(interiorMirror);

  // =========================================================================
  // 1C. SCULPTED CENTRAL HOOD S-DUCT EXHAUST CHANNEL, V-CREASE SEAMS & SCUDERIA SHIELDS
  // =========================================================================

  // Recessed Matte-Black Hood S-Duct Radiator Exhaust Slot (Photos 3 & 4!)
  const hoodVentCavityGeo = track(
    buildCurvedPanelPatch(
      [
        new THREE.Vector3(-2.03, 0.556, -0.25),
        new THREE.Vector3(-2.07, 0.542, 0.0),
        new THREE.Vector3(-2.03, 0.556, 0.25),
      ],
      [
        new THREE.Vector3(-1.82, 0.658, -0.27),
        new THREE.Vector3(-1.85, 0.644, 0.0),
        new THREE.Vector3(-1.82, 0.658, 0.27),
      ],
      18,
      8,
      new THREE.Vector3(0, 1, 0),
      0.005
    )
  );
  carGroup.add(new THREE.Mesh(hoodVentCavityGeo, materials.carTrimGlossBlack));

  // Deep shadow step bar inside the S-duct mouth
  const ventLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.02, 0.562, -0.245),
    new THREE.Vector3(-2.06, 0.55, 0.0),
    new THREE.Vector3(-2.02, 0.562, 0.245),
  ]);
  const ventLipGeo = track(new THREE.TubeGeometry(ventLipCurve, 18, 0.011, 8, false));
  carGroup.add(new THREE.Mesh(ventLipGeo, deepCavityMat));

  // Converging V-Shaped LaFerrari Hood Sculpt Crease Lines flanking the central S-duct
  [-1, 1].forEach((side) => {
    const hoodSeamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.28, 0.482, side * 0.14),
      new THREE.Vector3(-2.06, 0.55, side * 0.28),
      new THREE.Vector3(-1.82, 0.658, side * 0.36),
      new THREE.Vector3(-1.58, 0.748, side * 0.42),
      new THREE.Vector3(-1.34, 0.77, side * 0.46),
      new THREE.Vector3(-0.96, 0.766, side * 0.55),
    ]);
    const hoodSeamGeo = track(new THREE.TubeGeometry(hoodSeamCurve, 28, 0.0055, 6, false));
    carGroup.add(new THREE.Mesh(hoodSeamGeo, deepCavityMat));

    const outerSeamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.04, 0.592, side * 0.54),
      new THREE.Vector3(-1.74, 0.742, side * 0.58),
      new THREE.Vector3(-1.34, 0.812, side * 0.63),
      new THREE.Vector3(-0.94, 0.785, side * 0.69),
    ]);
    const outerSeamGeo = track(new THREE.TubeGeometry(outerSeamCurve, 22, 0.005, 6, false));
    carGroup.add(new THREE.Mesh(outerSeamGeo, deepCavityMat));
  });

  // Iconic Yellow Scuderia Ferrari Nose Crest Emblem perched on the pointed F1 prow (Photos 3 & 4!)
  const noseShieldGeo = track(new THREE.PlaneGeometry(0.064, 0.074));
  const noseShield = new THREE.Mesh(noseShieldGeo, materials.carSideDecalMat);
  noseShield.position.set(-2.30, 0.472, 0);
  noseShield.rotation.order = 'YXZ';
  noseShield.rotation.y = -Math.PI / 2;
  noseShield.rotation.x = -1.16;
  carGroup.add(noseShield);

  // Iconic Yellow Scuderia Ferrari Fender Shields on both front fenders just ahead of the mirrors (Photos 3 & 4!)
  const fenderShieldGeo = track(new THREE.PlaneGeometry(0.092, 0.106));
  [-1, 1].forEach((side) => {
    const fShield = new THREE.Mesh(fenderShieldGeo, materials.carSideDecalMat);
    fShield.position.set(-0.95, 0.718, side * 0.922);
    fShield.rotation.order = 'YXZ';
    fShield.rotation.y = side > 0 ? 0.1 : Math.PI - 0.1;
    fShield.rotation.x = -0.38;
    carGroup.add(fShield);
  });

  // =========================================================================
  // 1D. CRYSTALLINE SILVER-REFLECTOR SWEPT L-SHAPED LaFERRARI LED HEADLIGHTS (Photos 3 & 4!)
  // =========================================================================
  const hlProjectorRingGeo = track(new THREE.TorusGeometry(0.04, 0.008, 10, 24));
  const hlProjectorLensGeo = track(new THREE.SphereGeometry(0.035, 16, 12));
  const hlDrlSegGeo = track(new THREE.BoxGeometry(0.048, 0.013, 0.026));

  [-1, 1].forEach((side) => {
    const hlInnerRail = [
      new THREE.Vector3(-2.05, 0.59, side * 0.625),
      new THREE.Vector3(-1.86, 0.73, side * 0.688),
      new THREE.Vector3(-1.60, 0.83, side * 0.732),
      new THREE.Vector3(-1.32, 0.858, side * 0.775),
    ];
    const hlOuterRail = [
      new THREE.Vector3(-1.97, 0.61, side * 0.768),
      new THREE.Vector3(-1.78, 0.754, side * 0.822),
      new THREE.Vector3(-1.55, 0.842, side * 0.842),
      new THREE.Vector3(-1.31, 0.856, side * 0.818),
    ];

    // Dark outer bezel frame around headlight pocket
    const hlBezelGeo = track(
      buildCurvedPanelPatch(
        hlInnerRail.map((v) => v.clone().add(new THREE.Vector3(-0.008, -0.002, side * -0.008))),
        hlOuterRail.map((v) => v.clone().add(new THREE.Vector3(0.004, -0.002, side * 0.008))),
        20,
        8,
        new THREE.Vector3(-0.22, 0.94, side * 0.25).normalize(),
        0.01
      )
    );
    carGroup.add(new THREE.Mesh(hlBezelGeo, materials.carRoofBlack));

    // Bright crystalline metallic silver inner reflector dish (gives the authentic bright glassy look in Photo 4!)
    const hlReflectorGeo = track(
      buildCurvedPanelPatch(
        hlInnerRail,
        hlOuterRail,
        20,
        8,
        new THREE.Vector3(-0.22, 0.94, side * 0.25).normalize(),
        0.015
      )
    );
    carGroup.add(new THREE.Mesh(hlReflectorGeo, materials.carStripeSilver));

    // Flush curved polycarbonate clear headlight lens
    const hlLensGeo = track(
      buildCurvedPanelPatch(
        hlInnerRail.map((v) => v.clone().add(new THREE.Vector3(-0.006, 0.014, side * 0.005))),
        hlOuterRail.map((v) => v.clone().add(new THREE.Vector3(-0.006, 0.014, side * 0.005))),
        20,
        8,
        new THREE.Vector3(-0.22, 0.94, side * 0.25).normalize(),
        0.025
      )
    );
    carGroup.add(new THREE.Mesh(hlLensGeo, materials.headlightGlass));

    // Glowing Bi-Xenon Projector Lamp at the lower front pocket (lit crisp white-blue like Photo 4!)
    const projGroup = new THREE.Group();
    projGroup.position.set(-1.92, 0.652, side * 0.715);
    projGroup.rotation.y = Math.PI / 2 + side * -0.18;
    projGroup.rotation.x = -0.45;
    projGroup.add(new THREE.Mesh(hlProjectorRingGeo, materials.carRoofBlack));
    const projCore = new THREE.Mesh(hlProjectorLensGeo, materials.headlightDrl);
    projCore.scale.set(1, 1, 0.62);
    projGroup.add(projCore);
    carGroup.add(projGroup);

    // 10 Segmented Bright-White LED DRL Blades sweeping smoothly up the outer ridge of the headlight
    const drlCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.99, 0.618, side * 0.752),
      new THREE.Vector3(-1.795, 0.764, side * 0.812),
      new THREE.Vector3(-1.565, 0.85, side * 0.832),
      new THREE.Vector3(-1.335, 0.864, side * 0.808),
    ]);
    for (let i = 0; i < 10; i++) {
      const t = (i + 0.4) / 10;
      const pt = drlCurve.getPoint(t);
      const tan = drlCurve.getTangent(t);
      const seg = new THREE.Mesh(hlDrlSegGeo, materials.headlightDrl);
      seg.position.copy(pt).add(new THREE.Vector3(-0.004, 0.015, side * 0.006));
      seg.lookAt(pt.clone().add(tan));
      seg.rotateY(Math.PI / 2);
      carGroup.add(seg);
    }
  });

  // =========================================================================
  // 1E. OPEN DEEP F1 FRONT MOUTH, OUTER BUMPER CHEEKS, CENTRAL NOSE PYLON,
  //     TWIN HONEYCOMB GRILLES, RED F1 FRONT WING & FLUSH CARBON SPLITTER (Photos 3 & 4!)
  // =========================================================================

  [-1, 1].forEach((side) => {
    // Deep recessed twin front honeycomb radiator grilles spanning cleanly across the open mouth
    const grillePatchGeo = track(
      buildCurvedPanelPatch(
        [
          new THREE.Vector3(-2.14, 0.165, side * 0.07),
          new THREE.Vector3(-2.06, 0.165, side * 0.44),
          new THREE.Vector3(-1.95, 0.165, side * 0.78),
        ],
        [
          new THREE.Vector3(-2.18, 0.39, side * 0.07),
          new THREE.Vector3(-2.10, 0.41, side * 0.44),
          new THREE.Vector3(-1.98, 0.405, side * 0.78),
        ],
        16,
        6,
        new THREE.Vector3(-1, 0, 0),
        0.012
      )
    );
    carGroup.add(new THREE.Mesh(grillePatchGeo, materials.frontPlateMat));

    // Sculpted Carbon-Fiber Inner Radiator Tunnel Uprights inside the front mouth (Photo 4!)
    const uprightShape = new THREE.Shape();
    uprightShape.moveTo(0, 0);
    uprightShape.lineTo(0.28, 0);
    uprightShape.lineTo(0.21, 0.24);
    uprightShape.lineTo(0.05, 0.24);
    uprightShape.closePath();
    const uprightGeo = track(
      new THREE.ExtrudeGeometry(uprightShape, {
        depth: 0.065,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      })
    );
    const upright = new THREE.Mesh(uprightGeo, materials.carTrimGlossBlack);
    upright.position.set(-2.22, 0.16, side * 0.50 - 0.032);
    upright.rotation.y = side * -0.24;
    carGroup.add(upright);

    // Sculpted Outer Rosso Corsa Front Bumper Cheeks framing the left & right corners of the wide mouth (Photos 3 & 4!)
    const frontCheekGeo = track(
      buildCurvedPanelPatch(
        [
          new THREE.Vector3(-2.08, 0.165, side * 0.76),
          new THREE.Vector3(-1.98, 0.165, side * 0.90),
          new THREE.Vector3(-1.80, 0.165, side * 0.96),
        ],
        [
          new THREE.Vector3(-2.13, 0.43, side * 0.75),
          new THREE.Vector3(-2.02, 0.47, side * 0.89),
          new THREE.Vector3(-1.82, 0.52, side * 0.955),
        ],
        14,
        10,
        new THREE.Vector3(-0.35, 0.05, side * 0.93).normalize(),
        0.025
      )
    );
    const frontCheek = new THREE.Mesh(frontCheekGeo, materials.carPearlWhite);
    frontCheek.castShadow = true;
    carGroup.add(frontCheek);
  });

  // Sculpted Central Rosso Corsa Vertical F1 Nose Pylon dividing the wide mouth cleanly in two
  const pylonShape = new THREE.Shape();
  pylonShape.moveTo(-2.365, 0.165);
  pylonShape.lineTo(-2.10, 0.165);
  pylonShape.lineTo(-2.14, 0.435);
  pylonShape.lineTo(-2.405, 0.418);
  pylonShape.quadraticCurveTo(-2.375, 0.29, -2.365, 0.165);
  const pylonGeo = track(
    new THREE.ExtrudeGeometry(pylonShape, {
      depth: 0.095,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 3,
    })
  );
  pylonGeo.translate(0, 0, -0.0475);
  const pylonMesh = new THREE.Mesh(pylonGeo, materials.carPearlWhite);
  pylonMesh.castShadow = true;
  carGroup.add(pylonMesh);

  // Swept Rosso Corsa F1 Lower Front Wing Blade (firmly joined to central pylon & outer cheeks, Photo 4!)
  const f1WingShape = new THREE.Shape();
  f1WingShape.moveTo(0, -0.76);
  f1WingShape.quadraticCurveTo(0.24, -0.50, 0.285, 0);
  f1WingShape.quadraticCurveTo(0.24, 0.50, 0, 0.76);
  f1WingShape.lineTo(-0.14, 0.70);
  f1WingShape.quadraticCurveTo(0.06, 0.42, 0.10, 0);
  f1WingShape.quadraticCurveTo(0.06, -0.42, -0.14, -0.70);
  f1WingShape.closePath();

  const f1WingGeo = track(
    new THREE.ExtrudeGeometry(f1WingShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    })
  );
  f1WingGeo.rotateX(Math.PI / 2);
  f1WingGeo.rotateY(Math.PI);
  const f1WingMesh = new THREE.Mesh(f1WingGeo, materials.carPearlWhite);
  f1WingMesh.position.set(-2.115, 0.186, 0);
  f1WingMesh.castShadow = true;
  carGroup.add(f1WingMesh);

  // Flush Woven Carbon-Fiber Lower Aero Splitter Tray wrapping smoothly around front bumper cheeks (zero gap!)
  const splitterPlateShape = new THREE.Shape();
  splitterPlateShape.moveTo(-0.26, -0.96);
  splitterPlateShape.quadraticCurveTo(0.14, -0.86, 0.295, -0.44);
  splitterPlateShape.quadraticCurveTo(0.355, 0, 0.295, 0.44);
  splitterPlateShape.quadraticCurveTo(0.14, 0.86, -0.26, 0.96);
  splitterPlateShape.lineTo(-0.36, 0.88);
  splitterPlateShape.lineTo(-0.36, -0.88);
  splitterPlateShape.closePath();

  const splitterPlateGeo = track(
    new THREE.ExtrudeGeometry(splitterPlateShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.006,
      bevelSegments: 2,
    })
  );
  splitterPlateGeo.rotateX(Math.PI / 2);
  splitterPlateGeo.rotateY(Math.PI);
  const splitterPlateMesh = new THREE.Mesh(splitterPlateGeo, materials.carTrimGlossBlack);
  splitterPlateMesh.position.set(-2.065, 0.165, 0);
  splitterPlateMesh.castShadow = true;
  carGroup.add(splitterPlateMesh);

  // =========================================================================
  // 1F. CARBON-FIBER SIDE SKIRTS, MASSIVE TRIANGULAR SIDE AIR INTAKES & REAR FENDER TEARDROP VENTS
  // =========================================================================
  const sideSkirtGeo = track(new THREE.BoxGeometry(1.94, 0.036, 0.11));

  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(sideSkirtGeo, materials.carTrimGlossBlack);
    skirt.position.set(0.0, 0.164, side * 0.915);
    skirt.castShadow = true;
    carGroup.add(skirt);

    // MASSIVE DEEP PITCH-BLACK TRIANGULAR SIDE AIR INTAKE DUCT (exact Photo 3 side silhouette!)
    const sideIntakeGeo = track(
      buildCurvedPanelPatch(
        [
          new THREE.Vector3(0.24, 0.34, side * 0.835),
          new THREE.Vector3(0.58, 0.26, side * 0.915),
          new THREE.Vector3(0.94, 0.29, side * 1.035),
        ],
        [
          new THREE.Vector3(0.28, 0.40, side * 0.835),
          new THREE.Vector3(0.66, 0.65, side * 0.94),
          new THREE.Vector3(0.95, 0.79, side * 1.04),
        ],
        14,
        10,
        new THREE.Vector3(0, 0, side * 1),
        0.015
      )
    );
    carGroup.add(new THREE.Mesh(sideIntakeGeo, deepCavityMat));

    // Carbon-fiber horizontal splitter vane inside the massive side air intake
    const sideVaneCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.40, 0.43, side * 0.88),
      new THREE.Vector3(0.68, 0.48, side * 0.965),
      new THREE.Vector3(0.93, 0.52, side * 1.045),
    ]);
    const sideVaneGeo = track(new THREE.TubeGeometry(sideVaneCurve, 14, 0.015, 8, false));
    carGroup.add(new THREE.Mesh(sideVaneGeo, materials.carTrimGlossBlack));

    // Sharp Rosso Corsa diagonal character-line blade sweeping from lower door into rear haunch
    const slashBladeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.72, 0.38, side * 0.922),
      new THREE.Vector3(-0.22, 0.34, side * 0.882),
      new THREE.Vector3(0.24, 0.36, side * 0.852),
      new THREE.Vector3(0.68, 0.67, side * 0.96),
      new THREE.Vector3(0.98, 0.83, side * 1.04),
    ]);
    const slashBladeGeo = track(new THREE.TubeGeometry(slashBladeCurve, 28, 0.022, 10, false));
    carGroup.add(new THREE.Mesh(slashBladeGeo, materials.carPearlWhite));

    // Iconic Curved Teardrop Dark Air-Outlet Vents tucked into the inner valley of each rear haunch (Photos 1 & 2!)
    const shoulderVentGeo = track(
      buildCurvedPanelPatch(
        [
          new THREE.Vector3(1.16, 0.885, side * 0.52),
          new THREE.Vector3(1.42, 0.865, side * 0.59),
          new THREE.Vector3(1.66, 0.855, side * 0.66),
        ],
        [
          new THREE.Vector3(1.18, 0.918, side * 0.64),
          new THREE.Vector3(1.44, 0.908, side * 0.72),
          new THREE.Vector3(1.66, 0.882, side * 0.76),
        ],
        12,
        6,
        new THREE.Vector3(0, 1, 0),
        0.008
      )
    );
    carGroup.add(new THREE.Mesh(shoulderVentGeo, deepCavityMat));
  });

  // =========================================================================
  // 1G. TAPERED V-TRAPEZOID V12 GLASS ENGINE WINDOW, ANGLED BLACK CARBON LOUVER FRAMES
  //     & VISIBLE V12 ENGINE BAY WITH RED CENTRAL SPINE (Exact Rear Photos 1 & 2!)
  // =========================================================================
  const rearDeckGroup = new THREE.Group();
  rearDeckGroup.name = 'LaFerrariV12RearDeck';

  // Dramatically Tapered V-Trapezoid Smoked Glass V12 Showcase Window (Wide at roof -> Narrow rounded base!)
  const v12GlassGeo = track(
    buildCurvedPanelPatch(
      [
        new THREE.Vector3(0.75, 1.06, -0.42),
        new THREE.Vector3(1.12, 0.965, -0.35),
        new THREE.Vector3(1.52, 0.868, -0.265),
        new THREE.Vector3(1.88, 0.782, -0.18),
      ],
      [
        new THREE.Vector3(0.75, 1.06, 0.42),
        new THREE.Vector3(1.12, 0.965, 0.35),
        new THREE.Vector3(1.52, 0.868, 0.265),
        new THREE.Vector3(1.88, 0.782, 0.18),
      ],
      22,
      14,
      new THREE.Vector3(0, 1, 0),
      0.018
    )
  );
  rearDeckGroup.add(new THREE.Mesh(v12GlassGeo, materials.carGlass));

  // Bottom rounded black rubber/carbon trim frame closing the V-trapezoid glass window cleanly
  const glassBottomCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.86, 0.788, -0.20),
    new THREE.Vector3(1.91, 0.778, 0),
    new THREE.Vector3(1.86, 0.788, 0.20),
  ]);
  const glassBottomGeo = track(new THREE.TubeGeometry(glassBottomCurve, 18, 0.018, 8, false));
  rearDeckGroup.add(new THREE.Mesh(glassBottomGeo, materials.carRoofBlack));

  // Thick Angled Carbon-Black Louvered Side Bezels flanking the V-trapezoid glass (exact Photos 1 & 2!)
  [-1, 1].forEach((side) => {
    const louverFrameGeo = track(
      buildCurvedPanelPatch(
        [
          new THREE.Vector3(0.74, 1.065, side * 0.42),
          new THREE.Vector3(1.12, 0.97, side * 0.35),
          new THREE.Vector3(1.52, 0.872, side * 0.265),
          new THREE.Vector3(1.88, 0.786, side * 0.185),
        ],
        [
          new THREE.Vector3(0.74, 1.055, side * 0.545),
          new THREE.Vector3(1.12, 0.962, side * 0.455),
          new THREE.Vector3(1.52, 0.866, side * 0.35),
          new THREE.Vector3(1.88, 0.782, side * 0.245),
        ],
        18,
        6,
        new THREE.Vector3(0, 1, 0),
        0.008
      )
    );
    rearDeckGroup.add(new THREE.Mesh(louverFrameGeo, materials.carTrimGlossBlack));

    // Crisp dark louver heat-vent slats stepping down each angled black frame
    const slatGeo = track(new THREE.BoxGeometry(0.028, 0.008, 0.085));
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const sx = THREE.MathUtils.lerp(0.84, 1.76, t);
      const sy = THREE.MathUtils.lerp(1.042, 0.816, t);
      const sz = side * THREE.MathUtils.lerp(0.465, 0.235, t);
      const slat = new THREE.Mesh(slatGeo, deepCavityMat);
      slat.position.set(sx, sy, sz);
      slat.rotation.z = -0.24;
      slat.rotation.y = side * -0.22;
      rearDeckGroup.add(slat);
    }

    // Visible sculpted carbon-silver V12 intake airboxes under the rear glass (Photos 1 & 2!)
    const v12BankGeo = track(new THREE.BoxGeometry(0.72, 0.075, 0.145));
    const v12Bank = new THREE.Mesh(v12BankGeo, materials.carTrimGlossBlack);
    v12Bank.position.set(1.36, 0.785, side * 0.145);
    v12Bank.rotation.z = -0.22;
    rearDeckGroup.add(v12Bank);

    const v12RunnerGeo = track(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 10));
    for (let r = 0; r < 5; r++) {
      const runner = new THREE.Mesh(v12RunnerGeo, materials.carStripeSilver);
      runner.position.set(1.08 + r * 0.13, 0.84 - r * 0.028, side * 0.15);
      runner.rotation.x = side * 0.45;
      rearDeckGroup.add(runner);
    }
  });

  // Iconic Bold Rosso Corsa Central V12 Engine Spine Bar clearly visible through the glass (Photos 1 & 2!)
  const v12RedSpineGeo = track(new THREE.BoxGeometry(0.82, 0.042, 0.048));
  const v12RedSpine = new THREE.Mesh(v12RedSpineGeo, materials.carPearlWhite);
  v12RedSpine.position.set(1.36, 0.805, 0);
  v12RedSpine.rotation.z = -0.22;
  rearDeckGroup.add(v12RedSpine);

  carGroup.add(rearDeckGroup);

  // =========================================================================
  // 1H. ICONIC PHOTO-FAITHFUL LaFERRARI REAR FASCIA (EXACT PHOTOS 1 & 2!):
  //     - Sharp Full-Width Horizontal Rosso Corsa Kammback Bar
  //     - Vertical Central Rosso Corsa F1 Spine Fin + Silver Prancing Horse + Vertical F1 LED Rain Light
  //     - Twin Circular Ferrari Taillights (Ruby-Red Ring + Bright Crystalline Silver-White Core!)
  //     - Full-Width Black Honeycomb Rear Grille + Carbon Bumper Beam + Twin Slim Red Reflectors
  //     - Twin Deep Boxy Carbon Venturi Diffuser Tunnels + Rosso Corsa Outer Lower Exhaust Cheeks!
  // =========================================================================

  // Sharp Full-Width Horizontal Rosso Corsa Rear Kammback Spoiler Bar linking the two circular taillights
  const rearBarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.22, 0.652, -0.82),
    new THREE.Vector3(2.33, 0.658, -0.42),
    new THREE.Vector3(2.365, 0.66, 0.0),
    new THREE.Vector3(2.33, 0.658, 0.42),
    new THREE.Vector3(2.22, 0.652, 0.82),
  ]);
  const rearBarGeo = track(new THREE.TubeGeometry(rearBarCurve, 34, 0.026, 12, false));
  const rearBarMesh = new THREE.Mesh(rearBarGeo, materials.carPearlWhite);
  rearBarMesh.castShadow = true;
  carGroup.add(rearBarMesh);

  // Full-width recessed black honeycomb rear mesh grille (y = 0.42 .. 0.65)
  const rearGrilleGeo = track(
    buildCurvedPanelPatch(
      [
        new THREE.Vector3(2.22, 0.425, -0.84),
        new THREE.Vector3(2.31, 0.43, -0.44),
        new THREE.Vector3(2.34, 0.432, 0.0),
        new THREE.Vector3(2.31, 0.43, 0.44),
        new THREE.Vector3(2.22, 0.425, 0.84),
      ],
      [
        new THREE.Vector3(2.21, 0.648, -0.83),
        new THREE.Vector3(2.31, 0.655, -0.44),
        new THREE.Vector3(2.345, 0.658, 0.0),
        new THREE.Vector3(2.31, 0.655, 0.44),
        new THREE.Vector3(2.21, 0.648, 0.83),
      ],
      24,
      8,
      new THREE.Vector3(1, 0, 0),
      0.01
    )
  );
  carGroup.add(new THREE.Mesh(rearGrilleGeo, materials.frontPlateMat));

  // Gloss Carbon-Fiber Horizontal Rear Bumper Beam right under the honeycomb grille (Photos 1 & 2!)
  const carbonBeamGeo = track(
    buildCurvedPanelPatch(
      [
        new THREE.Vector3(2.23, 0.34, -0.88),
        new THREE.Vector3(2.32, 0.345, -0.44),
        new THREE.Vector3(2.355, 0.348, 0.0),
        new THREE.Vector3(2.32, 0.345, 0.44),
        new THREE.Vector3(2.23, 0.34, 0.88),
      ],
      [
        new THREE.Vector3(2.22, 0.428, -0.85),
        new THREE.Vector3(2.315, 0.434, -0.44),
        new THREE.Vector3(2.348, 0.436, 0.0),
        new THREE.Vector3(2.315, 0.434, 0.44),
        new THREE.Vector3(2.22, 0.428, 0.85),
      ],
      24,
      6,
      new THREE.Vector3(1, 0, 0),
      0.014
    )
  );
  carGroup.add(new THREE.Mesh(carbonBeamGeo, materials.carTrimGlossBlack));

  // Twin Slim Horizontal Glowing Red Rear Reflector Strips embedded in the carbon bumper beam (Photos 1 & 2!)
  const rearReflectorGeo = track(new THREE.BoxGeometry(0.018, 0.02, 0.21));
  [-0.52, 0.52].forEach((zOff) => {
    const ref = new THREE.Mesh(rearReflectorGeo, materials.tailLightRed);
    ref.position.set(2.322, 0.376, zOff);
    ref.rotation.y = Math.sign(zOff) * 0.14;
    carGroup.add(ref);
  });

  // SIGNATURE CENTRAL VERTICAL ROSSO CORSA F1 SPINE FIN (exact Photo 1 & 2 centerpiece!)
  const rearSpineShape = new THREE.Shape();
  rearSpineShape.moveTo(2.24, 0.165);
  rearSpineShape.lineTo(2.365, 0.165);
  rearSpineShape.lineTo(2.388, 0.35);
  rearSpineShape.lineTo(2.392, 0.648);
  rearSpineShape.quadraticCurveTo(2.37, 0.668, 2.26, 0.655);
  rearSpineShape.lineTo(2.24, 0.165);
  const rearSpineGeo = track(
    new THREE.ExtrudeGeometry(rearSpineShape, {
      depth: 0.135,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.012,
      bevelSegments: 3,
    })
  );
  rearSpineGeo.translate(0, 0, -0.0675);
  const rearSpineMesh = new THREE.Mesh(rearSpineGeo, materials.carPearlWhite);
  rearSpineMesh.castShadow = true;
  carGroup.add(rearSpineMesh);

  // Gleaming Chrome-Silver Prancing Horse (Cavallino Rampante) mounted on the upper vertical red spine (Photos 1 & 2!)
  const rearHorseGeo = track(new THREE.PlaneGeometry(0.095, 0.105));
  const rearHorse = new THREE.Mesh(rearHorseGeo, materials.rearPlateMat);
  rearHorse.position.set(2.408, 0.538, 0);
  rearHorse.rotation.y = Math.PI / 2;
  carGroup.add(rearHorse);

  // Iconic Vertical Rectangular F1 LED Rain Light Housing at the base of the central red spine (Photos 1 & 2!)
  const f1RainHousingGeo = track(new THREE.BoxGeometry(0.022, 0.115, 0.088));
  const f1RainHousing = new THREE.Mesh(f1RainHousingGeo, deepCavityMat);
  f1RainHousing.position.set(2.376, 0.232, 0);
  carGroup.add(f1RainHousing);

  // Crisp 3x5 Grid of Glowing F1 Rain Light LED Dots
  const f1LedDotGeo = track(new THREE.SphereGeometry(0.0055, 8, 8));
  for (let row = 0; row < 5; row++) {
    for (let col = -1; col <= 1; col++) {
      const dot = new THREE.Mesh(f1LedDotGeo, materials.tailLightRed);
      dot.position.set(2.388, 0.194 + row * 0.019, col * 0.022);
      carGroup.add(dot);
    }
  }

  // TWIN ICONIC CIRCULAR FERRARI TAILLIGHTS (Thick Ruby-Red Ring + Bright Crystalline Silver-White Core, Photos 1 & 2!)
  const tailBezelGeo = track(new THREE.TorusGeometry(0.106, 0.014, 14, 34));
  tailBezelGeo.rotateY(Math.PI / 2);
  const tailHaloGeo = track(new THREE.TorusGeometry(0.082, 0.024, 14, 34));
  tailHaloGeo.rotateY(Math.PI / 2);
  const tailWhiteCoreGeo = track(new THREE.CylinderGeometry(0.052, 0.052, 0.024, 24));
  tailWhiteCoreGeo.rotateZ(Math.PI / 2);
  const tailInnerRingGeo = track(new THREE.TorusGeometry(0.052, 0.0055, 10, 24));
  tailInnerRingGeo.rotateY(Math.PI / 2);

  [-0.815, 0.815].forEach((zOff) => {
    const tlGroup = new THREE.Group();
    tlGroup.position.set(2.248, 0.602, zOff);
    tlGroup.rotation.y = Math.sign(zOff) * 0.26;

    tlGroup.add(new THREE.Mesh(tailBezelGeo, materials.carRoofBlack));
    const halo = new THREE.Mesh(tailHaloGeo, materials.tailLightRed);
    halo.position.x = 0.01;
    tlGroup.add(halo);
    const whiteCore = new THREE.Mesh(tailWhiteCoreGeo, tailWhiteCoreMat);
    whiteCore.position.x = 0.008;
    tlGroup.add(whiteCore);
    const silverRing = new THREE.Mesh(tailInnerRingGeo, materials.carStripeSilver);
    silverRing.position.x = 0.021;
    tlGroup.add(silverRing);

    carGroup.add(tlGroup);
  });

  // TWIN DEEP BOXY CARBON-FIBER VENTURI DIFFUSER TUNNELS + ROSSO CORSA OUTER EXHAUST CHEEKS (Photos 1 & 2!)
  const diffuserBackingGeo = track(new THREE.BoxGeometry(0.26, 0.175, 1.78));
  const diffuserBacking = new THREE.Mesh(diffuserBackingGeo, deepCavityMat);
  diffuserBacking.position.set(2.14, 0.25, 0);
  carGroup.add(diffuserBacking);

  // Two sculpted active Venturi tunnel boxes flanking the central red spine
  const venturiTunnelWallGeo = track(new THREE.BoxGeometry(0.24, 0.165, 0.022));
  const venturiTunnelRoofGeo = track(new THREE.BoxGeometry(0.24, 0.02, 0.34));
  const venturiTunnelFloorGeo = track(new THREE.BoxGeometry(0.22, 0.014, 0.32));

  [-1, 1].forEach((side) => {
    const innerFin = new THREE.Mesh(venturiTunnelWallGeo, materials.carTrimGlossBlack);
    innerFin.position.set(2.26, 0.25, side * 0.155);
    carGroup.add(innerFin);

    const outerFin = new THREE.Mesh(venturiTunnelWallGeo, materials.carTrimGlossBlack);
    outerFin.position.set(2.24, 0.25, side * 0.495);
    carGroup.add(outerFin);

    const roof = new THREE.Mesh(venturiTunnelRoofGeo, materials.carTrimGlossBlack);
    roof.position.set(2.25, 0.335, side * 0.325);
    carGroup.add(roof);

    // Subtle titanium-edged active lower diffuser flap inside each Venturi tunnel (clearly visible in Photo 2!)
    const flap = new THREE.Mesh(venturiTunnelFloorGeo, materials.carStripeSilver);
    flap.position.set(2.24, 0.205, side * 0.325);
    flap.rotation.z = 0.12;
    carGroup.add(flap);

    // Sculpted Rosso Corsa Outer Rear Bumper Cheeks wrapping smoothly down and around the outboard quad exhausts!
    const rearCheekGeo = track(
      buildCurvedPanelPatch(
        [
          new THREE.Vector3(2.10, 0.185, side * 0.94),
          new THREE.Vector3(2.18, 0.185, side * 0.87),
          new THREE.Vector3(2.23, 0.185, side * 0.56),
        ],
        [
          new THREE.Vector3(2.08, 0.56, side * 0.985),
          new THREE.Vector3(2.20, 0.55, side * 0.91),
          new THREE.Vector3(2.25, 0.36, side * 0.88),
        ],
        12,
        8,
        new THREE.Vector3(0.35, 0, side * 0.92).normalize(),
        0.025
      )
    );
    carGroup.add(new THREE.Mesh(rearCheekGeo, materials.carPearlWhite));

    // Lower curved Rosso Corsa chin cradling underneath each twin exhaust pair (exact Photos 1 & 2!)
    const exhaustCradleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.24, 0.19, side * 0.55),
      new THREE.Vector3(2.23, 0.182, side * 0.72),
      new THREE.Vector3(2.17, 0.21, side * 0.88),
      new THREE.Vector3(2.16, 0.38, side * 0.92),
    ]);
    const exhaustCradleGeo = track(new THREE.TubeGeometry(exhaustCradleCurve, 18, 0.022, 10, false));
    carGroup.add(new THREE.Mesh(exhaustCradleGeo, materials.carPearlWhite));
  });

  // =========================================================================
  // 1I. FERRARI CAB-FORWARD COCKPIT INTERIOR (Visible through smoked canopy & X-Ray!)
  // =========================================================================
  const cabinGroup = new THREE.Group();
  cabinGroup.name = 'PassengerCabinInterior';

  const dashGeo = track(new THREE.BoxGeometry(0.36, 0.15, 1.24));
  const dash = new THREE.Mesh(dashGeo, cabinDashMat);
  dash.position.set(-0.50, 0.72, 0);
  cabinGroup.add(dash);

  const binnacleGeo = track(new THREE.BoxGeometry(0.20, 0.085, 0.34));
  const binnacle = new THREE.Mesh(binnacleGeo, cabinDashMat);
  binnacle.position.set(-0.44, 0.815, -0.32);
  cabinGroup.add(binnacle);

  const screenGeo = track(new THREE.BoxGeometry(0.026, 0.075, 0.22));
  const screen = new THREE.Mesh(screenGeo, dashScreenMat);
  screen.position.set(-0.34, 0.81, -0.32);
  screen.rotation.z = -0.18;
  cabinGroup.add(screen);

  const consoleGeo = track(new THREE.BoxGeometry(0.86, 0.11, 0.18));
  const centerConsole = new THREE.Mesh(consoleGeo, cabinDashMat);
  centerConsole.position.set(-0.04, 0.62, 0);
  cabinGroup.add(centerConsole);

  const steeringGroup = new THREE.Group();
  steeringGroup.position.set(-0.26, 0.80, -0.32);
  steeringGroup.rotation.z = -0.28;

  const colGeo = track(new THREE.CylinderGeometry(0.02, 0.026, 0.22, 12));
  colGeo.rotateZ(Math.PI / 2);
  const col = new THREE.Mesh(colGeo, drivetrainMat);
  col.position.x = -0.10;
  steeringGroup.add(col);

  const wheelRimGeo = track(new THREE.TorusGeometry(0.135, 0.018, 10, 26));
  wheelRimGeo.rotateY(Math.PI / 2);
  steeringGroup.add(new THREE.Mesh(wheelRimGeo, cabinDashMat));

  const topStripeGeo = track(new THREE.BoxGeometry(0.038, 0.022, 0.024));
  const topStripe = new THREE.Mesh(topStripeGeo, materials.carPearlWhite);
  topStripe.position.set(0, 0.135, 0);
  steeringGroup.add(topStripe);

  const wheelHubGeo = track(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 14));
  wheelHubGeo.rotateZ(Math.PI / 2);
  steeringGroup.add(new THREE.Mesh(wheelHubGeo, ferrariYellowCapMat));

  const wheelSpokeGeo = track(new THREE.BoxGeometry(0.016, 0.12, 0.022));
  [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].forEach((ang) => {
    const sp = new THREE.Mesh(wheelSpokeGeo, drivetrainMat);
    sp.position.set(0, Math.cos(ang) * 0.064, Math.sin(ang) * 0.064);
    sp.rotation.x = ang;
    steeringGroup.add(sp);
  });
  cabinGroup.add(steeringGroup);

  const cushionGeo = track(new THREE.BoxGeometry(0.40, 0.08, 0.36));
  const backrestGeo = track(new THREE.BoxGeometry(0.085, 0.40, 0.34));
  const headrestGeo = track(new THREE.BoxGeometry(0.072, 0.115, 0.18));

  [-0.32, 0.32].forEach((zPos) => {
    const sg = new THREE.Group();
    sg.position.set(0.14, 0.56, zPos);

    const cushion = new THREE.Mesh(cushionGeo, cabinSeatMat);
    cushion.position.set(-0.08, 0, 0);
    sg.add(cushion);

    const backrest = new THREE.Mesh(backrestGeo, cabinSeatMat);
    backrest.position.set(0.12, 0.20, 0);
    backrest.rotation.z = -0.32;
    sg.add(backrest);

    const headrest = new THREE.Mesh(headrestGeo, cabinDashMat);
    headrest.position.set(0.20, 0.43, 0);
    headrest.rotation.z = -0.22;
    sg.add(headrest);

    cabinGroup.add(sg);
  });
  carGroup.add(cabinGroup);

  // =========================================================================
  // 1J. DRIVETRAIN & FUEL SYSTEM (Preserved in exact alignment with front engine & catalyst!)
  // =========================================================================
  const drivetrainGroup = new THREE.Group();
  drivetrainGroup.name = 'DrivetrainAndFuelSystem';

  const tankBodyGeo = track(new THREE.BoxGeometry(0.46, 0.19, 0.34));
  const fuelTank = new THREE.Mesh(tankBodyGeo, fuelTankMat);
  fuelTank.position.set(0.96, 0.37, -0.49);
  drivetrainGroup.add(fuelTank);

  const strapGeo = track(new THREE.BoxGeometry(0.035, 0.21, 0.36));
  [-0.13, 0.13].forEach((dx) => {
    const strap = new THREE.Mesh(strapGeo, gearboxMat);
    strap.position.set(0.96 + dx, 0.37, -0.49);
    drivetrainGroup.add(strap);
  });

  const fillerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.12, 0.44, -0.62),
    new THREE.Vector3(1.24, 0.62, -0.78),
    new THREE.Vector3(1.3, 0.72, -0.84),
  ]);
  const fillerGeo = track(new THREE.TubeGeometry(fillerCurve, 14, 0.022, 10, false));
  drivetrainGroup.add(new THREE.Mesh(fillerGeo, fuelLineMat));

  const fuelLineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.73, 0.36, -0.48),
    new THREE.Vector3(0.0, 0.34, -0.46),
    new THREE.Vector3(-0.85, 0.35, -0.42),
    new THREE.Vector3(-1.12, 0.52, -0.28),
    new THREE.Vector3(-1.3, 0.62, -0.16),
    new THREE.Vector3(-1.46, 0.635, -0.125),
  ]);
  const fuelLineGeo = track(new THREE.TubeGeometry(fuelLineCurve, 36, 0.014, 8, false));
  drivetrainGroup.add(new THREE.Mesh(fuelLineGeo, fuelLineMat));

  const gearboxGeo = track(new THREE.CylinderGeometry(0.095, 0.125, 0.34, 16));
  gearboxGeo.rotateZ(Math.PI / 2);
  const gearbox = new THREE.Mesh(gearboxGeo, gearboxMat);
  gearbox.position.set(-0.96, 0.39, -0.22);
  drivetrainGroup.add(gearbox);

  const driveshaftGroup = new THREE.Group();
  driveshaftGroup.position.set(0.2, 0.36, -0.28);

  const driveshaftGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 2.28, 14));
  driveshaftGeo.rotateZ(Math.PI / 2);
  driveshaftGroup.add(new THREE.Mesh(driveshaftGeo, drivetrainMat));

  const uJointGeo = track(new THREE.BoxGeometry(0.055, 0.064, 0.064));
  [-1.02, 0.0, 1.02].forEach((xOff) => {
    const uj = new THREE.Mesh(uJointGeo, gearboxMat);
    uj.position.x = xOff;
    driveshaftGroup.add(uj);
  });
  drivetrainGroup.add(driveshaftGroup);

  const diffGeo = track(new THREE.SphereGeometry(0.105, 16, 14));
  const rearDiff = new THREE.Mesh(diffGeo, gearboxMat);
  rearDiff.position.set(1.36, 0.35, -0.24);
  drivetrainGroup.add(rearDiff);

  const spinningAxles: THREE.Object3D[] = [];
  const axleGeo = track(new THREE.CylinderGeometry(0.022, 0.022, 1.66, 12));
  axleGeo.rotateX(Math.PI / 2);
  const axleCollarGeo = track(new THREE.BoxGeometry(0.048, 0.048, 0.045));

  [-1.36, 1.36].forEach((axleX) => {
    const axleObj = new THREE.Group();
    axleObj.position.set(axleX, 0.35, 0);
    axleObj.add(new THREE.Mesh(axleGeo, drivetrainMat));
    [-0.55, 0.55].forEach((zOff) => {
      const collar = new THREE.Mesh(axleCollarGeo, gearboxMat);
      collar.position.z = zOff;
      axleObj.add(collar);
    });
    drivetrainGroup.add(axleObj);
    spinningAxles.push(axleObj);
  });

  carGroup.add(drivetrainGroup);

  // =========================================================================
  // 1K. FOUR FORGED 5-SPOKE STAR LaFERRARI WHEELS + YELLOW CENTER CAPS + MODENA YELLOW CALIPERS
  // =========================================================================
  const wheelRadius = 0.355;
  const wheelCoords: [number, number][] = [
    [-1.36, 0.895],
    [-1.36, -0.895],
    [1.36, 0.965],
    [1.36, -0.965],
  ];

  const wellGeo = track(new THREE.CylinderGeometry(0.395, 0.395, 0.27, 28));
  wellGeo.rotateX(Math.PI / 2);

  const tireTorusGeo = track(new THREE.TorusGeometry(0.272, 0.083, 20, 44));
  const tireTreadGeo = track(new THREE.CylinderGeometry(0.353, 0.353, 0.19, 44, 1, true));
  tireTreadGeo.rotateX(Math.PI / 2);
  const rimOuterGeo = track(new THREE.TorusGeometry(0.256, 0.016, 14, 36));
  const rimMachinedLipGeo = track(new THREE.TorusGeometry(0.262, 0.0045, 8, 36));
  const rimBarrelGeo = track(new THREE.CylinderGeometry(0.25, 0.25, 0.24, 30));
  rimBarrelGeo.rotateX(Math.PI / 2);

  const starSpokeGeo = track(new THREE.BoxGeometry(0.022, 0.228, 0.026));
  const lugBoltGeo = track(new THREE.CylinderGeometry(0.007, 0.007, 0.018, 6));
  lugBoltGeo.rotateX(Math.PI / 2);

  const hubGeo = track(new THREE.CylinderGeometry(0.056, 0.056, 0.24, 20));
  hubGeo.rotateX(Math.PI / 2);
  const yellowCapGeo = track(new THREE.CylinderGeometry(0.034, 0.036, 0.016, 20));
  yellowCapGeo.rotateX(Math.PI / 2);
  const discGeo = track(new THREE.CylinderGeometry(0.208, 0.208, 0.024, 28));
  discGeo.rotateX(Math.PI / 2);
  const caliperGeo = track(new THREE.BoxGeometry(0.08, 0.18, 0.068));

  const spinningWheels: THREE.Group[] = [];

  wheelCoords.forEach(([wx, wz]) => {
    const side = Math.sign(wz);

    const well = new THREE.Mesh(wellGeo, deepCavityMat);
    well.position.set(wx, wheelRadius + 0.01, side * 0.80);
    carGroup.add(well);

    const wheelAnchor = new THREE.Group();
    wheelAnchor.position.set(wx, wheelRadius, wz);

    const wheelSpinGroup = new THREE.Group();

    const tire = new THREE.Mesh(tireTorusGeo, materials.tireRubber);
    tire.castShadow = true;
    wheelSpinGroup.add(tire);

    wheelSpinGroup.add(new THREE.Mesh(tireTreadGeo, materials.tireRubber));
    wheelSpinGroup.add(new THREE.Mesh(rimBarrelGeo, deepCavityMat));

    const rimLip = new THREE.Mesh(rimOuterGeo, materials.alloyRim);
    rimLip.position.z = side * 0.105;
    wheelSpinGroup.add(rimLip);

    const machinedLip = new THREE.Mesh(rimMachinedLipGeo, materials.carStripeSilver);
    machinedLip.position.z = side * 0.114;
    wheelSpinGroup.add(machinedLip);

    for (let s = 0; s < 5; s++) {
      const baseAngle = (s * Math.PI * 2) / 5;
      [-0.088, 0.088].forEach((spread) => {
        const angle = baseAngle + spread;
        const spoke = new THREE.Mesh(starSpokeGeo, materials.alloyRim);
        const rMid = 0.14;
        spoke.position.set(
          Math.cos(angle) * rMid,
          Math.sin(angle) * rMid,
          side * 0.098
        );
        spoke.rotation.z = angle - Math.PI / 2 + spread * 0.9;
        wheelSpinGroup.add(spoke);
      });

      const lug = new THREE.Mesh(lugBoltGeo, materials.carStripeSilver);
      const lugAng = baseAngle + Math.PI / 5;
      lug.position.set(Math.cos(lugAng) * 0.044, Math.sin(lugAng) * 0.044, side * 0.118);
      wheelSpinGroup.add(lug);
    }

    wheelSpinGroup.add(new THREE.Mesh(hubGeo, materials.alloyRim));

    const yellowCap = new THREE.Mesh(yellowCapGeo, ferrariYellowCapMat);
    yellowCap.position.z = side * 0.122;
    wheelSpinGroup.add(yellowCap);

    const disc = new THREE.Mesh(discGeo, materials.brakeDisc);
    disc.position.z = side * 0.025;
    wheelSpinGroup.add(disc);

    wheelAnchor.add(wheelSpinGroup);
    spinningWheels.push(wheelSpinGroup);

    const caliper = new THREE.Mesh(caliperGeo, materials.brakeCaliper);
    caliper.position.set(wx < 0 ? 0.148 : -0.148, 0.02, side * 0.038);
    wheelAnchor.add(caliper);

    carGroup.add(wheelAnchor);
  });

  // =========================================================================
  // 2. COMPLETE STAINLESS-STEEL EXHAUST SYSTEM -> AUTHENTIC LaFERRARI OUTBOARD QUAD TAILPIPES!
  //    (Aligned identically with engineModel.ts, catalyticConverterModel.ts & gasSimulation.ts!)
  // =========================================================================
  const exhaustGroup = new THREE.Group();
  exhaustGroup.name = 'ExhaustSystemGroup';

  const exhaustY = 0.38;

  const upstreamPipeGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.26, 20));
  upstreamPipeGeo.rotateZ(Math.PI / 2);
  const upstreamPipe = new THREE.Mesh(upstreamPipeGeo, materials.exhaustPipeSteel);
  upstreamPipe.position.set(-0.92, exhaustY, 0);
  upstreamPipe.castShadow = true;
  exhaustGroup.add(upstreamPipe);

  const flexGeo = track(new THREE.CylinderGeometry(0.086, 0.086, 0.18, 22));
  flexGeo.rotateZ(Math.PI / 2);
  const flexCoupler = new THREE.Mesh(flexGeo, materials.heatShieldMetal);
  flexCoupler.position.set(-0.97, exhaustY, 0);
  exhaustGroup.add(flexCoupler);

  const downstreamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.82, exhaustY, 0),
    new THREE.Vector3(1.12, exhaustY + 0.02, 0),
    new THREE.Vector3(1.36, exhaustY + 0.11, 0),
    new THREE.Vector3(1.64, exhaustY - 0.02, 0),
    new THREE.Vector3(1.86, 0.3, 0),
  ]);
  const downstreamPipeGeo = track(new THREE.TubeGeometry(downstreamCurve, 28, 0.066, 18, false));
  const downstreamPipe = new THREE.Mesh(downstreamPipeGeo, materials.exhaustPipeSteel);
  downstreamPipe.castShadow = true;
  exhaustGroup.add(downstreamPipe);

  const mufflerGroup = new THREE.Group();
  mufflerGroup.position.set(1.9, 0.29, 0);

  const mufflerBodyGeo = track(new THREE.CylinderGeometry(0.13, 0.13, 0.72, 24));
  mufflerBodyGeo.rotateX(Math.PI / 2);
  mufflerBodyGeo.scale(1.08, 0.72, 1);
  const mufflerBody = new THREE.Mesh(mufflerBodyGeo, materials.exhaustPipeSteel);
  mufflerBody.castShadow = true;
  mufflerGroup.add(mufflerBody);

  const mufflerBandGeo = track(new THREE.TorusGeometry(0.133, 0.011, 10, 24));
  mufflerBandGeo.scale(1.08, 0.72, 1);
  [-0.24, 0.24].forEach((zOff) => {
    const band = new THREE.Mesh(mufflerBandGeo, materials.flangeMetal);
    band.position.z = zOff;
    mufflerGroup.add(band);
  });
  exhaustGroup.add(mufflerGroup);

  // Twin curved stainless Y-branches routing from rear muffler out to the LaFerrari outboard QUAD exhaust pairs!
  const tipOuterGeo = track(new THREE.CylinderGeometry(0.056, 0.052, 0.26, 24, 1, true));
  tipOuterGeo.rotateZ(Math.PI / 2);
  const tipRimGeo = track(new THREE.TorusGeometry(0.055, 0.009, 12, 24));
  tipRimGeo.rotateY(Math.PI / 2);
  const tipBoreGeo = track(new THREE.CylinderGeometry(0.047, 0.047, 0.18, 18));
  tipBoreGeo.rotateZ(Math.PI / 2);

  [-1, 1].forEach((side) => {
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.92, 0.285, side * 0.30),
      new THREE.Vector3(2.04, 0.265, side * 0.56),
      new THREE.Vector3(2.14, 0.252, side * 0.69),
    ]);
    const branchGeo = track(new THREE.TubeGeometry(branchCurve, 18, 0.044, 14, false));
    exhaustGroup.add(new THREE.Mesh(branchGeo, materials.exhaustPipeSteel));

    // Twin large round LaFerrari exhaust tips on each far outer corner (exact Photos 1 & 2!)
    [0.62, 0.76].forEach((absZ, idx) => {
      const zPos = side * absZ;
      const xTip = idx === 0 ? 2.22 : 2.19; // Slight stagger following the curved rear bumper contour!

      const tipOuter = new THREE.Mesh(tipOuterGeo, materials.chromeTip);
      tipOuter.position.set(xTip, 0.252, zPos);
      tipOuter.castShadow = true;
      exhaustGroup.add(tipOuter);

      const tipRim = new THREE.Mesh(tipRimGeo, materials.chromeTip);
      tipRim.position.set(xTip + 0.13, 0.252, zPos);
      exhaustGroup.add(tipRim);

      const tipBore = new THREE.Mesh(tipBoreGeo, deepCavityMat);
      tipBore.position.set(xTip + 0.04, 0.252, zPos);
      exhaustGroup.add(tipBore);
    });
  });

  const clampGeo = track(new THREE.TorusGeometry(0.076, 0.013, 10, 20));
  clampGeo.rotateY(Math.PI / 2);
  [-0.86, 1.02].forEach((xPos) => {
    const clamp = new THREE.Mesh(clampGeo, materials.flangeMetal);
    clamp.position.set(xPos, exhaustY, 0);
    exhaustGroup.add(clamp);
  });

  // =========================================================================
  // 3. SMOOTH SOLID <-> X-RAY <-> HIDDEN TRANSITION + IN-PLACE WHEEL SPIN
  // =========================================================================
  let lastWasTransparent = false;

  function updateCarVisuals(visibility: number, xrayAmount: number): void {
    const vis = THREE.MathUtils.clamp(visibility, 0, 1);
    const xray = THREE.MathUtils.clamp(xrayAmount, 0, 1);

    carGroup.visible = vis > 0.015;
    if (!carGroup.visible) return;

    const needsTransparency = vis < 0.985 || xray > 0.02;

    if (needsTransparency !== lastWasTransparent) {
      lastWasTransparent = needsTransparency;
      const bodyMats = [
        materials.carPearlWhite,
        materials.carRoofBlack,
        materials.carTrimGlossBlack,
        materials.carStripeSilver,
        materials.frontPlateMat,
        materials.carInteriorDark,
        materials.headlightDrl,
        materials.tailLightRed,
        materials.tireRubber,
        materials.alloyRim,
        materials.brakeDisc,
        materials.brakeCaliper,
        deepCavityMat,
        ferrariYellowCapMat,
        tailWhiteCoreMat,
      ];
      bodyMats.forEach((m) => {
        m.transparent = needsTransparency;
        m.depthWrite = !needsTransparency;
        m.needsUpdate = true;
      });
    }

    materials.carPearlWhite.opacity = vis * THREE.MathUtils.lerp(1.0, 0.2, xray);
    materials.carRoofBlack.opacity = vis * THREE.MathUtils.lerp(1.0, 0.24, xray);
    materials.carGlass.opacity = vis * THREE.MathUtils.lerp(0.52, 0.14, xray);
    materials.carTrimGlossBlack.opacity = vis * THREE.MathUtils.lerp(1.0, 0.34, xray);
    materials.carStripeSilver.opacity = vis * THREE.MathUtils.lerp(1.0, 0.3, xray);
    materials.carSideDecalMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.32, xray);
    materials.frontPlateMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.28, xray);
    materials.rearPlateMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.35, xray);
    materials.carInteriorDark.opacity = vis * THREE.MathUtils.lerp(1.0, 0.35, xray);
    materials.headlightGlass.opacity = vis * THREE.MathUtils.lerp(0.36, 0.18, xray);
    materials.headlightDrl.opacity = vis * THREE.MathUtils.lerp(1.0, 0.55, xray);
    materials.tailLightRed.opacity = vis * THREE.MathUtils.lerp(1.0, 0.65, xray);
    deepCavityMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.22, xray);
    ferrariYellowCapMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.78, xray);
    tailWhiteCoreMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.55, xray);

    materials.tireRubber.opacity = vis * THREE.MathUtils.lerp(1.0, 0.72, xray);
    materials.alloyRim.opacity = vis * THREE.MathUtils.lerp(1.0, 0.82, xray);
    materials.brakeDisc.opacity = vis * THREE.MathUtils.lerp(1.0, 0.76, xray);
    materials.brakeCaliper.opacity = vis * THREE.MathUtils.lerp(1.0, 0.88, xray);

    const internalOpacity = vis * THREE.MathUtils.lerp(1.0, 0.85, xray);
    cabinSeatMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.7, xray);
    cabinDashMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.78, xray);
    dashScreenMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.88, xray);
    drivetrainMat.opacity = internalOpacity;
    gearboxMat.opacity = internalOpacity;
    fuelTankMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.92, xray);
    fuelLineMat.opacity = vis * THREE.MathUtils.lerp(1.0, 0.95, xray);

    xrayLinesMat.opacity = vis * xray * 0.24;
    xrayLines.visible = xrayLinesMat.opacity > 0.01;
  }

  // Tốc độ góc bánh xe được làm mượt: damp về tốc độ mục tiêu theo rpm (rad/s)
  // để bánh không giật khi kéo thanh RPM hay bấm Phát/Tạm dừng — dừng thì bánh
  // quay chậm dần rồi mới đứng hẳn, thay vì đứng khựng trong một khung hình.
  // Trục truyền động giữ tỉ lệ 2,4× như cũ.
  let currentWheelOmega = 0;

  function spinWheels(dt: number, isPlaying: boolean, rpm: number): void {
    const rpmNorm = THREE.MathUtils.clamp((rpm - 1000) / 3500, 0, 1);
    const targetOmega = isPlaying ? 3.8 + rpmNorm * 11.2 : 0;
    currentWheelOmega = THREE.MathUtils.damp(
      currentWheelOmega,
      targetOmega,
      3.0,
      Math.max(dt, 0)
    );
    const deltaAngle = currentWheelOmega * Math.max(dt, 0);
    if (deltaAngle === 0) return;

    for (let i = 0; i < spinningWheels.length; i++) {
      spinningWheels[i].rotation.z += deltaAngle;
    }
    for (let i = 0; i < spinningAxles.length; i++) {
      spinningAxles[i].rotation.z += deltaAngle;
    }
    driveshaftGroup.rotation.x += deltaAngle * 2.4;
  }

  return {
    carGroup,
    exhaustGroup,
    updateCarVisuals,
    spinWheels,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
    },
  };
}
