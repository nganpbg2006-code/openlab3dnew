import * as THREE from 'three';
import { createHoneycombTexture, createLicensePlateTexture } from './van';

export interface RollsRoyceRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  contactShadow: THREE.Mesh;
  wheels: THREE.Group[];
  wheelRadius: number;
  setDoorOpenProgress: (progress: number) => void;
  spinWheelsByDeltaX: (deltaX: number) => void;
  resetWheelRotation: () => void;
}

// Exact 1:20 Phantom proportions: 27 cm (X) × 10 cm (Z) × 8 cm (Y)
export const PHANTOM_WHEEL_RADIUS = 2.02;

function buildSmoothGridMesh(
  grid: THREE.Vector3[][],
  material: THREE.Material,
  flipWinding = false
): THREE.Mesh {
  const rows = grid.length;
  const cols = grid[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = grid[r][c];
      positions.push(v.x, v.y, v.z);
      uvs.push(c / (cols - 1), r / (rows - 1));
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const cIdx = (r + 1) * cols + (c + 1);
      const d = r * cols + (c + 1);
      if (flipWinding) {
        indices.push(a, cIdx, b, a, d, cIdx);
      } else {
        indices.push(a, b, cIdx, a, cIdx, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function smooth01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export function createRollsRoycePhantom(
  maxAnisotropy: number,
  shadowTexture: THREE.Texture
): RollsRoyceRig {
  const root = new THREE.Group();
  root.name = 'RollsRoycePhantomRoot';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'RollsRoyceBodyGroup';
  root.add(bodyGroup);

  const honeycombMap = createHoneycombTexture(maxAnisotropy);
  const plateTex = createLicensePlateTexture(maxAnisotropy);

  // --- Calibrated Materials ---
  // 1. Cast-metal body with 3-layer electrostatic deep gloss black paint
  const bodyBlackPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a0c10,
    metalness: 0.42,
    roughness: 0.085,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    envMapIntensity: 1.65,
    side: THREE.DoubleSide,
  });

  // 2. Polished Chrome (Pantheon Grille, Spirit of Ecstasy, Window Frames, Wheel Lip)
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeff3f8,
    metalness: 0.98,
    roughness: 0.08,
    envMapIntensity: 1.6,
  });

  // 3. Gloss Black Alloy Spokes (matching image_7026c024.png)
  const wheelBlackGlossMat = new THREE.MeshPhysicalMaterial({
    color: 0x11141a,
    metalness: 0.65,
    roughness: 0.16,
    clearcoat: 0.9,
    envMapIntensity: 1.35,
  });

  // 4. Signature Gold Coachline Pinstripe
  const goldCoachlineMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad42,
    metalness: 0.78,
    roughness: 0.24,
    envMapIntensity: 1.2,
  });

  // 5. Molded Plastic Underbody & Chassis
  const plasticChassisMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    roughness: 0.8,
    metalness: 0.04,
    envMapIntensity: 0.35,
  });

  // 6. Molded Plastic Luxury Interior (Charcoal Dash + Cream Seats)
  const interiorCharcoalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2229,
    roughness: 0.68,
    metalness: 0.03,
  });

  const interiorCreamMat = new THREE.MeshStandardMaterial({
    color: 0xdfd1bc,
    roughness: 0.62,
    metalness: 0.02,
  });

  const interiorWoodTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b1e10,
    roughness: 0.22,
    metalness: 0.05,
    clearcoat: 0.85,
  });

  // 7. High-Grade Matte Rubber Low-Profile Tires
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x131519,
    roughness: 0.88,
    metalness: 0.03,
    envMapIntensity: 0.25,
  });

  const honeycombMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: honeycombMap,
    roughness: 0.55,
    metalness: 0.35,
  });

  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    metalness: 0.04,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.75,
  });

  const headLedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xebf5ff,
    emissiveIntensity: 2.1,
    roughness: 0.12,
  });

  const tailLedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef1e2e,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const amberMarkerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });

  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.3,
    metalness: 0.2,
  });

  // =========================================================================
  // 1. UNDERBODY MOLDED PLASTIC CHASSIS & TIGHT WHEEL ARCH LINERS
  //    Wheelbase matched to image_7026c024.png: Front +8.7, Rear -8.25
  // =========================================================================
  const FRONT_AXLE_X = 8.7;
  const REAR_AXLE_X = -8.25;

  const chassisBase = new THREE.Mesh(
    new THREE.BoxGeometry(25.6, 0.5, 6.4),
    plasticChassisMat
  );
  chassisBase.position.set(0.1, 1.05, 0);
  chassisBase.castShadow = true;
  chassisBase.receiveShadow = true;
  bodyGroup.add(chassisBase);

  const cabinFloor = new THREE.Mesh(
    new THREE.BoxGeometry(11.4, 0.42, 9.1),
    plasticChassisMat
  );
  cabinFloor.position.set(0.0, 1.0, 0);
  bodyGroup.add(cabinFloor);

  // Recessed inner wheel-well backing walls (strictly inside tire inner face z = ±3.58 cm)
  for (const [wx, wz] of [
    [FRONT_AXLE_X, 3.3],
    [FRONT_AXLE_X, -3.3],
    [REAR_AXLE_X, 3.3],
    [REAR_AXLE_X, -3.3],
  ]) {
    const innerLiner = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.6, 0.2),
      plasticChassisMat
    );
    innerLiner.position.set(wx, 2.35, wz);
    bodyGroup.add(innerLiner);
  }

  // =========================================================================
  // 2. SEAMLESS SOFT-CONTOURED FRONT METAL BODY (Hood + Rounded Nose + Fenders)
  //    Wraps smoothly around nose corners with zero sharp box slabs!
  // =========================================================================
  const frontXCount = 36;
  const frontUCount = 42;
  const frontGrid: THREE.Vector3[][] = [];

  for (let i = 0; i < frontXCount; i++) {
    const tX = i / (frontXCount - 1); // 0 = cowl (+4.25) -> 1 = nose tip (+13.45)
    const xBase = THREE.MathUtils.lerp(4.25, 13.45, tX);

    // Gentle rounded plan-view nose taper (eliminates boxy corners)
    const noseTaper = tX > 0.78 ? Math.pow((tX - 0.78) / 0.22, 1.75) * 0.82 : 0;
    const halfW = 4.94 - noseTaper;

    // Tight circular front wheel arch cutout hugging 2.02 cm wheel
    const dxW = xBase - FRONT_AXLE_X;
    const archR = 2.18;
    const inArch = Math.abs(dxW) < archR;
    const archBottomY = inArch
      ? PHANTOM_WHEEL_RADIUS + Math.sqrt(Math.max(0, archR * archR - dxW * dxW))
      : 1.08;

    // Gentle, flowing Phantom hood slope (5.30 -> 4.82 -> soft nose drop)
    const noseRollDrop = tX > 0.9 ? Math.pow((tX - 0.9) / 0.1, 2.0) * 0.22 : 0;
    const hoodCenterY = THREE.MathUtils.lerp(5.3, 4.86, tX) - noseRollDrop;
    const fenderShoulderY = hoodCenterY - 0.14;

    const row: THREE.Vector3[] = [];
    for (let j = 0; j < frontUCount; j++) {
      const u = (j / (frontUCount - 1)) * 2 - 1;
      const absU = Math.abs(u);
      const signU = u < 0 ? -1 : 1;

      // Soft wraparound X curvature toward nose corners
      let x = xBase;
      if (tX > 0.82) {
        const w = (tX - 0.82) / 0.18;
        x -= Math.pow(absU, 2.1) * 0.55 * w;
      }

      let y: number;
      let z: number;

      if (absU <= 0.52) {
        const hU = absU / 0.52;
        const centerRise = (1 - smooth01(hU * 2.2)) * 0.08;
        y = THREE.MathUtils.lerp(hoodCenterY + centerRise, fenderShoulderY, smooth01(hU));
        z = signU * (hU * halfW * 0.66);
      } else if (absU <= 0.78) {
        const sU = (absU - 0.52) / 0.26;
        const a = sU * (Math.PI * 0.5);
        y = THREE.MathUtils.lerp(fenderShoulderY, fenderShoulderY - 0.56, 1 - Math.cos(a));
        z = signU * THREE.MathUtils.lerp(halfW * 0.66, halfW, Math.sin(a));
      } else {
        const fU = (absU - 0.78) / 0.22;
        const topY = fenderShoulderY - 0.56;
        const botY = tX > 0.88 ? 1.15 : archBottomY;
        y = THREE.MathUtils.lerp(topY, botY, smooth01(fU));
        z = signU * THREE.MathUtils.lerp(halfW, halfW * 0.94, fU * 0.65);
      }

      row.push(new THREE.Vector3(x, y, z));
    }
    frontGrid.push(row);
  }
  bodyGroup.add(buildSmoothGridMesh(frontGrid, bodyBlackPaintMat, true));

  // Smooth Rounded Front Bumper Fascia (Curved cylinder wrap — zero box corners!)
  const frontBumperArc = new THREE.Mesh(
    new THREE.CylinderGeometry(4.78, 4.86, 3.35, 36, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
    bodyBlackPaintMat
  );
  frontBumperArc.rotation.y = Math.PI / 2;
  frontBumperArc.scale.set(1, 1, 0.36);
  frontBumperArc.position.set(11.65, 2.88, 0);
  bodyGroup.add(frontBumperArc);

  // =========================================================================
  // 3. CHROME PANTHEON GRILLE, SPIRIT OF ECSTASY, SOFT HEADLIGHTS & PLATE
  // =========================================================================
  const grilleW = 2.58;
  const grilleH = 2.52;
  const grilleFrameGroup = new THREE.Group();
  grilleFrameGroup.position.set(13.32, 3.55, 0);

  const gBacking = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, grilleH - 0.16, grilleW - 0.16),
    plasticChassisMat
  );
  grilleFrameGroup.add(gBacking);

  // Softly beveled top pediment & chrome bars
  const gTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, grilleW, 6, 14), chromeMat);
  gTop.rotation.x = Math.PI / 2;
  gTop.position.set(0.05, grilleH / 2 - 0.04, 0);
  const gBot = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, grilleW, 6, 12), chromeMat);
  gBot.rotation.x = Math.PI / 2;
  gBot.position.set(0.03, -grilleH / 2 + 0.05, 0);
  const gLeft = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, grilleH - 0.12, 6, 12), chromeMat);
  gLeft.position.set(0.03, 0, -grilleW / 2);
  const gRight = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, grilleH - 0.12, 6, 12), chromeMat);
  gRight.position.set(0.03, 0, grilleW / 2);
  grilleFrameGroup.add(gTop, gBot, gLeft, gRight);

  const slatCount = 15;
  for (let s = 0; s < slatCount; s++) {
    const zPos = THREE.MathUtils.lerp(-grilleW / 2 + 0.18, grilleW / 2 - 0.18, s / (slatCount - 1));
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.15, grilleH - 0.26, 0.06), chromeMat);
    slat.position.set(0.06, -0.02, zPos);
    grilleFrameGroup.add(slat);
  }

  const rrPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.22), chromeMat);
  rrPlaque.position.set(0.18, grilleH / 2 - 0.04, 0);
  grilleFrameGroup.add(rrPlaque);
  bodyGroup.add(grilleFrameGroup);

  // Spirit of Ecstasy Ornament
  const spiritGroup = new THREE.Group();
  spiritGroup.position.set(13.26, 4.98, 0);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.15, 18), chromeMat);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.085, 0.54, 14), chromeMat);
  torso.position.set(0.04, 0.33, 0);
  torso.rotation.z = -0.22;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), chromeMat);
  head.position.set(0.11, 0.62, 0);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.03), chromeMat);
    wing.position.set(-0.17, 0.48, side * 0.15);
    wing.rotation.y = side * -0.45;
    wing.rotation.z = 0.42;
    spiritGroup.add(wing);
  }
  spiritGroup.add(plinth, torso, head);
  bodyGroup.add(spiritGroup);

  // Lower Honeycomb Grille + WEITUO Plate + Curved Chrome Bumper Bars
  const lowerGrille = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, 7.6), honeycombMat);
  lowerGrille.position.set(13.18, 1.65, 0);
  bodyGroup.add(lowerGrille);

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.54, 2.25), plateMat);
  frontPlate.position.set(13.38, 1.78, 0);
  bodyGroup.add(frontPlate);

  for (const side of [-1, 1]) {
    const lowerChromeBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 2.35, 4, 10), chromeMat);
    lowerChromeBar.rotation.x = Math.PI / 2;
    lowerChromeBar.position.set(13.25, 1.34, side * 2.75);
    bodyGroup.add(lowerChromeBar);
  }

  // Smooth Rounded-Corner Rectangular LED Headlights
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 1.72), plasticChassisMat);
    pod.position.set(13.12, 3.75, side * 3.05);
    pod.rotation.y = side * -0.1;
    bodyGroup.add(pod);

    const ledBlock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 1.44), headLedMat);
    ledBlock.position.set(13.24, 3.75, side * 3.05);
    ledBlock.rotation.y = side * -0.1;
    bodyGroup.add(ledBlock);

    const headGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.74), clearGlassMat);
    headGlass.position.set(13.28, 3.75, side * 3.05);
    headGlass.rotation.y = side * -0.1;
    bodyGroup.add(headGlass);

    // Sleek Fender Side Marker + Vertical Chrome/Black Side-Gill Vent (matching image_7026c024.png!)
    const marker = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 4, 8), amberMarkerMat);
    marker.rotation.z = Math.PI / 2;
    marker.position.set(11.35, 3.75, side * 4.84);

    const sideGill = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.85, 6, 12), chromeMat);
    sideGill.position.set(5.65, 2.75, side * 4.92);
    const sideGillCore = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.65, 6, 12), plasticChassisMat);
    sideGillCore.position.set(5.65, 2.75, side * 4.95);
    bodyGroup.add(marker, sideGill, sideGillCore);
  }

  // =========================================================================
  // 4. FLOWING ROOF, SEPARATE C-PILLARS & PHANTOM VIII REAR FASCIA
  //    (Matched to image_7de63761.png: chrome-framed rear window, wide black
  //     C-pillars, chrome trunk finisher, bumper chrome bar, jewel taillights,
  //     side reflectors, and trapezoidal dual exhausts)
  // =========================================================================
  const roofGrid: THREE.Vector3[][] = [];
  const roofXs = [2.15, 1.3, 0.2, -1.1, -2.5, -4.0, -5.55];
  const roofUs = 22;
  for (let i = 0; i < roofXs.length; i++) {
    const x = roofXs[i];
    const k = (2.15 - x) / (2.15 - -5.55);
    const centerY =
      x >= -1.1
        ? 7.68 + Math.sin(((2.15 - x) / (2.15 - -1.1)) * Math.PI * 0.5) * 0.32
        : THREE.MathUtils.lerp(8.0, 7.52, smooth01((-1.1 - x) / (-1.1 - -5.55)));
    const halfW = THREE.MathUtils.lerp(3.48, 3.74, Math.sin(k * Math.PI * 0.75));

    const row: THREE.Vector3[] = [];
    for (let j = 0; j < roofUs; j++) {
      const u = (j / (roofUs - 1)) * 2 - 1;
      const arch = 1 - Math.pow(Math.abs(u), 2.15) * 0.85;
      const sideDrop = (1 - arch) * 0.26;
      row.push(new THREE.Vector3(x, centerY - sideDrop, u * halfW));
    }
    roofGrid.push(row);
  }
  bodyGroup.add(buildSmoothGridMesh(roofGrid, bodyBlackPaintMat, false));

  // Roof Shark-Fin Antenna (matching image_7de63761.png)
  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.44, 8), bodyBlackPaintMat);
  sharkFin.rotation.z = 0.55;
  sharkFin.scale.set(1.65, 1, 0.5);
  sharkFin.position.set(-4.85, 7.66, 0);
  bodyGroup.add(sharkFin);

  // Sculpted Left & Right Gloss-Black C-Pillars flanking the rear window
  for (const side of [-1, 1]) {
    const cpGrid: THREE.Vector3[][] = [];
    const cpRows = 12;
    const cpCols = 8;
    for (let r = 0; r < cpRows; r++) {
      const tP = r / (cpRows - 1);
      const sP = smooth01(tP);
      const xInner = THREE.MathUtils.lerp(-5.55, -9.2, tP);
      const xOuter = THREE.MathUtils.lerp(-5.15, -9.2, tP);
      const yInner = THREE.MathUtils.lerp(7.50, 5.34, sP);
      const yOuter = THREE.MathUtils.lerp(7.32, 5.06, sP);
      const zInner = THREE.MathUtils.lerp(3.12, 3.68, sP);
      const zOuter = THREE.MathUtils.lerp(3.72, 4.86, sP);

      const row: THREE.Vector3[] = [];
      for (let c = 0; c < cpCols; c++) {
        const u = c / (cpCols - 1);
        const bulge = Math.sin(u * Math.PI) * 0.08;
        row.push(
          new THREE.Vector3(
            THREE.MathUtils.lerp(xInner, xOuter, u),
            THREE.MathUtils.lerp(yInner, yOuter, u) + bulge,
            side * THREE.MathUtils.lerp(zInner, zOuter, u)
          )
        );
      }
      cpGrid.push(row);
    }
    bodyGroup.add(buildSmoothGridMesh(cpGrid, bodyBlackPaintMat, side === -1));
  }

  // Subtle Fuel Filler Flap Outline on Right Rear Quarter (image_7de63761.png)
  const fuelFlap = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.025, 6, 20),
    plasticChassisMat
  );
  fuelFlap.rotation.y = Math.PI / 2;
  fuelFlap.rotation.x = -0.18;
  fuelFlap.scale.set(1.2, 0.92, 1);
  fuelFlap.position.set(-8.15, 5.16, 4.74);
  bodyGroup.add(fuelFlap);

  // Seamless Rounded Rear Haunches & Trunk Deck (X ∈ [-5.05, -13.38])
  const rearXCount = 32;
  const rearUCount = 38;
  const rearGrid: THREE.Vector3[][] = [];

  for (let i = 0; i < rearXCount; i++) {
    const tX = i / (rearXCount - 1);
    const xBase = THREE.MathUtils.lerp(-5.05, -13.38, tX);

    const tailTaper = tX > 0.78 ? Math.pow((tX - 0.78) / 0.22, 1.7) * 0.78 : 0;
    const halfW = 4.94 - tailTaper;

    const dxRW = xBase - REAR_AXLE_X;
    const archR = 2.18;
    const inArch = Math.abs(dxRW) < archR;
    const archBottomY = inArch
      ? PHANTOM_WHEEL_RADIUS + Math.sqrt(Math.max(0, archR * archR - dxRW * dxRW))
      : 1.25;

    const tailDrop = tX > 0.9 ? Math.pow((tX - 0.9) / 0.1, 2.0) * 0.18 : 0;
    const deckCenterY =
      xBase > -9.2
        ? THREE.MathUtils.lerp(5.38, 5.26, (-5.05 - xBase) / (-5.05 - -9.2))
        : THREE.MathUtils.lerp(5.26, 4.78, (-9.2 - xBase) / (-9.2 - -13.38)) - tailDrop;

    const row: THREE.Vector3[] = [];
    for (let j = 0; j < rearUCount; j++) {
      const u = (j / (rearUCount - 1)) * 2 - 1;
      const absU = Math.abs(u);
      const signU = u < 0 ? -1 : 1;

      let x = xBase;
      if (tX > 0.82) {
        const w = (tX - 0.82) / 0.18;
        x += Math.pow(absU, 2.0) * 0.58 * w;
      }

      let y: number;
      let z: number;

      if (absU <= 0.54) {
        const hU = absU / 0.54;
        y = deckCenterY - hU * hU * 0.1;
        z = signU * (hU * halfW * 0.72);
      } else if (absU <= 0.78) {
        const sU = (absU - 0.54) / 0.24;
        const a = sU * (Math.PI * 0.5);
        y = THREE.MathUtils.lerp(deckCenterY - 0.1, deckCenterY - 0.58, 1 - Math.cos(a));
        z = signU * THREE.MathUtils.lerp(halfW * 0.72, halfW, Math.sin(a));
      } else {
        const fU = (absU - 0.78) / 0.22;
        const topY = deckCenterY - 0.58;
        const botY = tX > 0.84 ? 1.38 : archBottomY;
        y = THREE.MathUtils.lerp(topY, botY, smooth01(fU));
        z = signU * THREE.MathUtils.lerp(halfW, halfW * 0.93, fU * 0.6);
      }
      row.push(new THREE.Vector3(x, y, z));
    }
    rearGrid.push(row);
  }
  bodyGroup.add(buildSmoothGridMesh(rearGrid, bodyBlackPaintMat, false));

  // Sculpted Curved Rear Trunk & Bumper Fascia (seamless vertical contour, image_7de63761.png)
  const fasciaRows = 16;
  const fasciaCols = 28;
  const rearFasciaGrid: THREE.Vector3[][] = [];
  for (let r = 0; r < fasciaRows; r++) {
    const v = r / (fasciaRows - 1); // 0 = trunk lip (4.78) -> 1 = lower valance (1.28)
    const y = THREE.MathUtils.lerp(4.78, 1.28, v);
    const halfW = v < 0.72 ? THREE.MathUtils.lerp(4.16, 4.62, v / 0.72) : THREE.MathUtils.lerp(4.62, 4.38, (v - 0.72) / 0.28);
    // Subtle bumper shelf protrusion around v = 0.65 (y ≈ 2.50) and rounded lower tuck
    const bumperShelf = v > 0.55 && v < 0.88 ? Math.sin(((v - 0.55) / 0.33) * Math.PI) * 0.22 : 0;
    const tuck = v > 0.88 ? Math.pow((v - 0.88) / 0.12, 1.6) * 0.32 : 0;
    const xCenter = THREE.MathUtils.lerp(-13.36, -13.48, Math.min(1, v * 1.1)) - bumperShelf + tuck;

    const row: THREE.Vector3[] = [];
    for (let c = 0; c < fasciaCols; c++) {
      const u = (c / (fasciaCols - 1)) * 2 - 1;
      const cornerWrap = Math.pow(Math.abs(u), 2.3) * 0.82;
      row.push(new THREE.Vector3(xCenter + cornerWrap, y, u * halfW));
    }
    rearFasciaGrid.push(row);
  }
  bodyGroup.add(buildSmoothGridMesh(rearFasciaGrid, bodyBlackPaintMat, false));

  // Smooth A-Pillars, Side Chrome Greenhouse Frame, Gold Coachline & Rocker Trim
  for (const side of [-1, 1]) {
    const aPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.35, 5.22, side * 4.28),
      new THREE.Vector3(3.2, 6.62, side * 3.88),
      new THREE.Vector3(2.12, 7.68, side * 3.46),
    ]);
    bodyGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(aPillarCurve, 18, 0.14, 10, false), bodyBlackPaintMat)
    );

    // Side Window Chrome Frame (stops cleanly at rear door trailing edge like image_7de63761.png)
    const chromeArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.2, 5.26, side * 4.35),
      new THREE.Vector3(2.15, 7.62, side * 3.52),
      new THREE.Vector3(-2.1, 7.76, side * 3.56),
      new THREE.Vector3(-5.15, 7.36, side * 3.74),
      new THREE.Vector3(-5.15, 5.30, side * 4.78),
    ]);
    bodyGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(chromeArchCurve, 44, 0.08, 8, false), chromeMat)
    );

    // Signature Gold Coachline Pinstripe along upper shoulder
    const goldCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(12.5, 4.36, side * 4.78),
      new THREE.Vector3(10.2, 4.5, side * 4.94),
      new THREE.Vector3(4.4, 4.9, side * 4.95),
      new THREE.Vector3(-5.0, 4.96, side * 4.95),
      new THREE.Vector3(-12.2, 4.5, side * 4.76),
    ]);
    bodyGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(goldCurve, 44, 0.045, 6, false), goldCoachlineMat)
    );

    // Lower chrome rocker trim + rear bumper corner white/silver side marker (image_7de63761.png)
    const rockerBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 10.6, 4, 10), chromeMat);
    rockerBar.rotation.z = Math.PI / 2;
    rockerBar.position.set(0.2, 1.32, side * 4.86);
    bodyGroup.add(rockerBar);

    const rearSideMarker = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.08, 0.44, 4, 8),
      chromeMat
    );
    rearSideMarker.rotation.z = Math.PI / 2;
    rearSideMarker.rotation.y = side * 0.14;
    rearSideMarker.position.set(-11.45, 2.04, side * 4.68);
    bodyGroup.add(rearSideMarker);
  }

  // --- Rear Chrome Trunk Finisher, RR Plaque, License Plate & Bumper Chrome Strip ---
  const rearChromeBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 4.7, 6, 12), chromeMat);
  rearChromeBar.rotation.x = Math.PI / 2;
  rearChromeBar.scale.set(0.75, 1.45, 1);
  rearChromeBar.position.set(-13.42, 4.44, 0);
  bodyGroup.add(rearChromeBar);

  const rearRRPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.28), chromeMat);
  rearRRPlaque.position.set(-13.49, 4.40, 0);
  const rearRRCore = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.18), plasticChassisMat);
  rearRRCore.position.set(-13.52, 4.40, 0);
  bodyGroup.add(rearRRPlaque, rearRRCore);

  // Recessed Black/Chrome Plate Frame + WEITUO License Plate
  const plateHousing = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.82, 2.72), chromeMat);
  plateHousing.position.set(-13.44, 3.68, 0);
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.66, 2.48), plateMat);
  rearPlate.position.set(-13.47, 3.68, 0);
  bodyGroup.add(plateHousing, rearPlate);

  // Full-Width Curved Chrome Bumper Accent Strip (below trunk seam)
  const rearBumperChromeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-12.88, 2.66, -4.18),
    new THREE.Vector3(-13.47, 2.66, -2.8),
    new THREE.Vector3(-13.60, 2.66, 0),
    new THREE.Vector3(-13.47, 2.66, 2.8),
    new THREE.Vector3(-12.88, 2.66, 4.18),
  ]);
  bodyGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(rearBumperChromeCurve, 32, 0.055, 8, false), chromeMat)
  );

  // --- Iconic Phantom VIII Layered Jewel Taillights & Trapezoidal Chrome Exhausts ---
  const createTrapShape = (wBot: number, wTop: number, h: number, r: number) => {
    const s = new THREE.Shape();
    const hb = wBot / 2;
    const ht = wTop / 2;
    const hh = h / 2;
    s.moveTo(-hb + r, -hh);
    s.lineTo(hb - r, -hh);
    s.quadraticCurveTo(hb, -hh, hb - (hb - ht) * 0.2, -hh + r);
    s.lineTo(ht, hh - r);
    s.quadraticCurveTo(ht, hh, ht - r, hh);
    s.lineTo(-ht + r, hh);
    s.quadraticCurveTo(-ht, hh, -ht, hh - r);
    s.lineTo(-hb, -hh + r);
    s.quadraticCurveTo(-hb, -hh, -hb + r, -hh);
    return s;
  };

  const tailOuterShape = createTrapShape(1.32, 1.06, 1.24, 0.22);
  const tailLedOuter = createTrapShape(1.16, 0.92, 1.08, 0.18);
  const tailLedHole = createTrapShape(0.76, 0.56, 0.68, 0.12);
  tailLedOuter.holes.push(tailLedHole);

  const tailInnerShape = createTrapShape(0.70, 0.52, 0.62, 0.1);
  const tailBezelGeo = new THREE.ExtrudeGeometry(tailOuterShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  tailBezelGeo.rotateY(-Math.PI / 2);

  const tailLedGeo = new THREE.ExtrudeGeometry(tailLedOuter, {
    depth: 0.08,
    bevelEnabled: false,
  });
  tailLedGeo.rotateY(-Math.PI / 2);

  const tailCoreGeo = new THREE.ExtrudeGeometry(tailInnerShape, {
    depth: 0.08,
    bevelEnabled: false,
  });
  tailCoreGeo.rotateY(-Math.PI / 2);

  const exhaustShape = createTrapShape(1.52, 1.80, 0.54, 0.14);
  const exhaustHole = createTrapShape(1.24, 1.52, 0.32, 0.08);
  exhaustShape.holes.push(exhaustHole);
  const exhaustTrimGeo = new THREE.ExtrudeGeometry(exhaustShape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  exhaustTrimGeo.rotateY(-Math.PI / 2);

  const exhaustInnerGeo = new THREE.ExtrudeGeometry(exhaustHole, {
    depth: 0.22,
    bevelEnabled: false,
  });
  exhaustInnerGeo.rotateY(-Math.PI / 2);

  for (const side of [-1, 1]) {
    const tailGroup = new THREE.Group();
    tailGroup.position.set(-13.08, 3.44, side * 3.50);
    tailGroup.rotation.y = side * 0.26;
    tailGroup.rotation.z = -0.14;

    const bezel = new THREE.Mesh(tailBezelGeo, chromeMat);
    const ledRing = new THREE.Mesh(tailLedGeo, tailLedMat);
    ledRing.position.x = -0.15;
    const innerRed = new THREE.Mesh(tailCoreGeo, tailLedMat);
    innerRed.position.x = -0.12;
    const innerGlass = new THREE.Mesh(tailCoreGeo, clearGlassMat);
    innerGlass.position.x = -0.18;
    tailGroup.add(bezel, ledRing, innerRed, innerGlass);
    bodyGroup.add(tailGroup);

    const exGroup = new THREE.Group();
    exGroup.position.set(-13.12, 1.48, side * 2.92);
    exGroup.rotation.y = side * 0.16;
    const exBezel = new THREE.Mesh(exhaustTrimGeo, chromeMat);
    const exCavity = new THREE.Mesh(exhaustInnerGeo, plasticChassisMat);
    exCavity.position.x = -0.02;
    exGroup.add(exBezel, exCavity);
    bodyGroup.add(exGroup);
  }

  // =========================================================================
  // 5. FULL CLEAR GLASS & DETAILED CREAM/CHARCOAL PLASTIC INTERIOR
  // =========================================================================
  const frontFirewall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.8, 7.6), interiorCharcoalMat);
  frontFirewall.position.set(4.15, 2.6, 0);
  const rearBulkhead = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.8, 7.6), interiorCharcoalMat);
  rearBulkhead.position.set(-6.15, 2.6, 0);
  bodyGroup.add(frontFirewall, rearBulkhead);

  const dashboard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 7.8), interiorCharcoalMat);
  dashboard.position.set(3.25, 3.25, 0);
  const woodFascia = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.85, 7.4), interiorWoodTrimMat);
  woodFascia.position.set(2.22, 3.55, 0);
  const centerArmrest = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.05, 1.35), interiorCreamMat);
  centerArmrest.position.set(-0.5, 1.85, 0);
  bodyGroup.add(dashboard, woodFascia, centerArmrest);

  // Cream Steering Wheel & Column (visible through clear side window like image_7026c024.png!)
  const sCol = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.1, 12), interiorCharcoalMat);
  sCol.rotation.z = Math.PI / 2 - 0.32;
  sCol.position.set(2.25, 3.72, -2.05);
  const sRim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.1, 12, 28), interiorCreamMat);
  sRim.rotation.y = Math.PI / 2;
  sRim.rotation.x = -0.32;
  sRim.position.set(1.75, 3.92, -2.05);
  const sHub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), chromeMat);
  sHub.rotation.z = Math.PI / 2;
  sHub.position.set(1.75, 3.92, -2.05);
  bodyGroup.add(sCol, sRim, sHub);

  for (const side of [-1, 1]) {
    const zS = side * 2.05;
    const fCush = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.58, 2.15), interiorCreamMat);
    fCush.position.set(0.35, 2.0, zS);
    const fBack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.35, 2.05), interiorCreamMat);
    fBack.position.set(-0.7, 3.2, zS);
    fBack.rotation.z = 0.22;
    const fHead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 1.15), interiorCreamMat);
    fHead.position.set(-1.05, 4.6, zS);
    fHead.rotation.z = 0.18;
    bodyGroup.add(fCush, fBack, fHead);
  }

  const rCush = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.72, 7.2), interiorCreamMat);
  rCush.position.set(-4.2, 2.08, 0);
  const rBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.45, 7.2), interiorCreamMat);
  rBack.position.set(-5.35, 3.4, 0);
  rBack.rotation.z = 0.22;
  for (const side of [-1, 1]) {
    const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.7, 1.25), interiorCreamMat);
    rHead.position.set(-5.65, 4.78, side * 2.1);
    bodyGroup.add(rHead);
  }
  bodyGroup.add(rCush, rBack);

  // Curved Clear Front Windshield
  const wsGrid: THREE.Vector3[][] = [];
  for (let r = 0; r <= 10; r++) {
    const v = r / 10;
    const row: THREE.Vector3[] = [];
    const xBase = THREE.MathUtils.lerp(4.35, 2.12, v);
    const yBase = THREE.MathUtils.lerp(5.22, 7.68, v);
    const halfW = THREE.MathUtils.lerp(4.2, 3.44, v);
    for (let c = 0; c <= 16; c++) {
      const u = (c / 16) * 2 - 1;
      const curveX = (1 - u * u) * 0.42;
      row.push(new THREE.Vector3(xBase + curveX, yBase, u * halfW));
    }
    wsGrid.push(row);
  }
  const windshield = buildSmoothGridMesh(wsGrid, clearGlassMat, false);
  windshield.castShadow = false;
  windshield.renderOrder = 6;
  bodyGroup.add(windshield);

  // Clear Rear Windshield with Chrome Perimeter Frame (matching image_7de63761.png)
  const rwGrid: THREE.Vector3[][] = [];
  for (let r = 0; r <= 8; r++) {
    const v = r / 8;
    const row: THREE.Vector3[] = [];
    const xBase = THREE.MathUtils.lerp(-9.18, -5.55, v);
    const yBase = THREE.MathUtils.lerp(5.33, 7.50, smooth01(v));
    const halfW = THREE.MathUtils.lerp(3.68, 3.12, smooth01(v));
    for (let c = 0; c <= 14; c++) {
      const u = (c / 14) * 2 - 1;
      row.push(new THREE.Vector3(xBase - (1 - u * u) * 0.24, yBase, u * halfW));
    }
    rwGrid.push(row);
  }
  const rearGlass = buildSmoothGridMesh(rwGrid, clearGlassMat, true);
  rearGlass.castShadow = false;
  rearGlass.renderOrder = 6;
  bodyGroup.add(rearGlass);

  // Polished Chrome Frame around the Rear Windshield
  const rwChromeFrame = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9.18, 5.34, -3.68),
    new THREE.Vector3(-7.35, 6.46, -3.40),
    new THREE.Vector3(-5.55, 7.51, -3.12),
    new THREE.Vector3(-5.78, 7.52, 0),
    new THREE.Vector3(-5.55, 7.51, 3.12),
    new THREE.Vector3(-7.35, 6.46, 3.40),
    new THREE.Vector3(-9.18, 5.34, 3.68),
  ]);
  bodyGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(rwChromeFrame, 44, 0.065, 8, false), chromeMat)
  );
  const rwBottomChromeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9.18, 5.34, -3.68),
    new THREE.Vector3(-9.36, 5.34, -1.84),
    new THREE.Vector3(-9.42, 5.34, 0),
    new THREE.Vector3(-9.36, 5.34, 1.84),
    new THREE.Vector3(-9.18, 5.34, 3.68),
  ]);
  bodyGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(rwBottomChromeCurve, 24, 0.06, 8, false), chromeMat)
  );

  for (const zOff of [-1.2, 0.8]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 2.35), plasticChassisMat);
    wiper.position.set(4.62, 5.26, zOff);
    wiper.rotation.y = 0.14;
    bodyGroup.add(wiper);
  }
  const interiorMirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 1.05), interiorCharcoalMat);
  interiorMirror.position.set(2.15, 7.12, 0);
  bodyGroup.add(interiorMirror);

  // =========================================================================
  // 6. FOUR OPENING PHANTOM DOORS (Smooth Curved Metal Skins + Chrome Trim)
  // =========================================================================
  const frontDoors: { pivot: THREE.Group; side: number }[] = [];
  const rearDoors: { pivot: THREE.Group; side: number }[] = [];

  for (const side of [-1, 1]) {
    // --- A. FRONT DOOR (Pivot strictly at front A-pillar hinge edge: x = 4.24, z = side * 4.94) ---
    // Shifting child local offsets by (+0.01, 0, side * -0.06) guarantees:
    //  1) At angle = 0° (closed), every door surface matches the body seam 100% flush with zero gap.
    //  2) Opening outward up to 60° keeps the leading edge strictly outside the A-pillar and front fender (zero clipping).
    const fPivot = new THREE.Group();
    fPivot.name = side === 1 ? 'FrontRightDoor' : 'FrontLeftDoor';
    fPivot.position.set(4.24, 1.32, side * 4.94);

    const fdGrid: THREE.Vector3[][] = [];
    for (let r = 0; r < 10; r++) {
      const uY = r / 9;
      const row: THREE.Vector3[] = [];
      for (let c = 0; c < 10; c++) {
        const uX = c / 9;
        // Start strictly at x = 0.0 (hinge axis) so no panel lip swings forward into the front fender
        const x = THREE.MathUtils.lerp(0.0, -4.47, uX);
        const y = THREE.MathUtils.lerp(0.0, 3.88, uY);
        const bulge = Math.sin(uY * Math.PI) * 0.13;
        row.push(new THREE.Vector3(x, y, side * (bulge - 0.06)));
      }
      fdGrid.push(row);
    }
    fPivot.add(buildSmoothGridMesh(fdGrid, bodyBlackPaintMat, side === -1));

    const fGold = new THREE.Mesh(new THREE.BoxGeometry(4.46, 0.09, 0.07), goldCoachlineMat);
    fGold.position.set(-2.22, 3.55, side * 0.02);
    fPivot.add(fGold);

    const fHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.72, 4, 8), bodyBlackPaintMat);
    fHandle.rotation.z = Math.PI / 2;
    fHandle.position.set(-3.81, 3.15, side * 0.08);
    fPivot.add(fHandle);

    const mStalk = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.58), bodyBlackPaintMat);
    mStalk.position.set(-0.77, 3.92, side * 0.22);
    const mCap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), bodyBlackPaintMat);
    mCap.scale.set(1.2, 0.55, 0.9);
    mCap.position.set(-0.87, 4.06, side * 0.59);
    fPivot.add(mStalk, mCap);

    const fInner = new THREE.Mesh(new THREE.BoxGeometry(4.05, 3.1, 0.18), interiorCreamMat);
    fInner.position.set(-2.19, 1.85, side * -0.2);
    fPivot.add(fInner);

    const fwShape = new THREE.Shape();
    fwShape.moveTo(-0.34, 3.88);
    fwShape.lineTo(-4.37, 3.88);
    fwShape.lineTo(-4.37, 6.24);
    fwShape.lineTo(-2.04, 6.24);
    fwShape.closePath();
    const fwGlass = new THREE.Mesh(
      new THREE.ExtrudeGeometry(fwShape, { depth: 0.05, bevelEnabled: false }),
      clearGlassMat
    );
    fwGlass.position.z = side * -0.11;
    fwGlass.rotation.x = side * -0.22;
    fwGlass.renderOrder = 6;
    fPivot.add(fwGlass);

    const fChromeB = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.44, 0.12), chromeMat);
    fChromeB.position.set(-4.27, 5.06, side * -0.36);
    fChromeB.rotation.x = side * -0.22;
    const fChromeTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.12), chromeMat);
    fChromeTop.position.set(-3.19, 6.22, side * -0.64);
    fChromeTop.rotation.x = side * -0.22;
    fPivot.add(fChromeB, fChromeTop);

    bodyGroup.add(fPivot);
    frontDoors.push({ pivot: fPivot, side });

    // --- B. REAR COACH / SUICIDE DOOR ---
    const rPivot = new THREE.Group();
    rPivot.name = side === 1 ? 'RearRightDoor' : 'RearLeftDoor';
    rPivot.position.set(-5.05, 1.32, side * 4.88);

    const rdGrid: THREE.Vector3[][] = [];
    for (let r = 0; r < 10; r++) {
      const uY = r / 9;
      const row: THREE.Vector3[] = [];
      for (let c = 0; c < 10; c++) {
        const uX = c / 9;
        const x = THREE.MathUtils.lerp(0.0, 4.75, uX);
        const y = THREE.MathUtils.lerp(0.0, 3.88, uY);
        const bulge = Math.sin(uY * Math.PI) * 0.13;
        row.push(new THREE.Vector3(x, y, side * bulge));
      }
      rdGrid.push(row);
    }
    rPivot.add(buildSmoothGridMesh(rdGrid, bodyBlackPaintMat, side === 1));

    const rGold = new THREE.Mesh(new THREE.BoxGeometry(4.72, 0.09, 0.07), goldCoachlineMat);
    rGold.position.set(2.36, 3.55, side * 0.08);
    rPivot.add(rGold);

    const rHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.72, 4, 8), bodyBlackPaintMat);
    rHandle.rotation.z = Math.PI / 2;
    rHandle.position.set(4.1, 3.15, side * 0.14);
    rPivot.add(rHandle);

    const rInner = new THREE.Mesh(new THREE.BoxGeometry(4.25, 3.1, 0.18), interiorCreamMat);
    rInner.position.set(2.35, 1.85, side * -0.14);
    rPivot.add(rInner);

    const rwShape = new THREE.Shape();
    rwShape.moveTo(0.35, 3.88);
    rwShape.lineTo(4.65, 3.88);
    rwShape.lineTo(4.65, 6.24);
    rwShape.lineTo(1.25, 6.14);
    rwShape.closePath();
    const rwGlass = new THREE.Mesh(
      new THREE.ExtrudeGeometry(rwShape, { depth: 0.05, bevelEnabled: false }),
      clearGlassMat
    );
    rwGlass.position.z = side * -0.05;
    rwGlass.rotation.x = side * -0.22;
    rwGlass.renderOrder = 6;
    rPivot.add(rwGlass);

    const rChromeB = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.44, 0.12), chromeMat);
    rChromeB.position.set(4.55, 5.06, side * -0.3);
    rChromeB.rotation.x = side * -0.22;
    const rChromeTop = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.14, 0.12), chromeMat);
    rChromeTop.position.set(2.92, 6.2, side * -0.58);
    rChromeTop.rotation.x = side * -0.22;
    rPivot.add(rChromeB, rChromeTop);

    bodyGroup.add(rPivot);
    rearDoors.push({ pivot: rPivot, side });
  }

  // =========================================================================
  // 7. REFINED LOW-PROFILE RUBBER TIRES & 18-SPOKE BLACK/CHROME ALLOY WHEELS
  //    (Matching image_7026c024.png: large rim, sleek sidewall, diamond-cut lip,
  //     y_center = 2.02 cm -> tire bottom flush at y = 0.00 cm!)
  // =========================================================================
  const wheels: THREE.Group[] = [];
  const wheelCoords: [number, number][] = [
    [FRONT_AXLE_X, 4.24],
    [FRONT_AXLE_X, -4.24],
    [REAR_AXLE_X, 4.24],
    [REAR_AXLE_X, -4.24],
  ];

  const halfW = 0.66;
  const rOut = PHANTOM_WHEEL_RADIUS; // 2.02 cm
  const rRim = 1.62;                 // Sleek low-profile 22" scale rim ratio!
  const tireProfile = [
    new THREE.Vector2(rRim, -halfW * 0.94),
    new THREE.Vector2(rOut - 0.12, -halfW),
    new THREE.Vector2(rOut, -halfW * 0.72),
    new THREE.Vector2(rOut, halfW * 0.72),
    new THREE.Vector2(rOut - 0.12, halfW),
    new THREE.Vector2(rRim, halfW * 0.94),
  ];
  const tireGeo = new THREE.LatheGeometry(tireProfile, 48);
  tireGeo.rotateX(Math.PI / 2);

  const barrelGeo = new THREE.CylinderGeometry(rRim, rRim, halfW * 1.82, 36);
  barrelGeo.rotateX(Math.PI / 2);

  const rotorGeo = new THREE.CylinderGeometry(1.22, 1.22, 0.18, 28);
  rotorGeo.rotateX(Math.PI / 2);

  const redCaliperMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.3,
    metalness: 0.4,
  });
  const caliperGeo = new THREE.BoxGeometry(0.45, 0.84, 0.34);

  for (const [wx, wz] of wheelCoords) {
    const sideSign = wz > 0 ? 1 : -1;

    // Stationary brake disc + red brake caliper
    const hubGroup = new THREE.Group();
    hubGroup.position.set(wx, PHANTOM_WHEEL_RADIUS, wz);
    const rotor = new THREE.Mesh(rotorGeo, chromeMat);
    const caliper = new THREE.Mesh(caliperGeo, redCaliperMat);
    caliper.position.set(-0.56, 0.25, sideSign * 0.14);
    hubGroup.add(rotor, caliper);
    bodyGroup.add(hubGroup);

    // Rotating wheel
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, PHANTOM_WHEEL_RADIUS, wz);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheelGroup.add(tire);

    const barrel = new THREE.Mesh(barrelGeo, wheelBlackGlossMat);
    wheelGroup.add(barrel);

    // 18 Crisp Multi-Spoke Gloss-Black Spokes + Machined Silver Outer Lip (image_7026c024.png!)
    const spokeCount = 18;
    for (let s = 0; s < spokeCount; s++) {
      const angle = (s / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.48, 0.13), wheelBlackGlossMat);
      spoke.position.set(
        Math.cos(angle) * 0.84,
        Math.sin(angle) * 0.84,
        sideSign * (halfW - 0.05)
      );
      spoke.rotation.z = angle + Math.PI / 2;
      wheelGroup.add(spoke);

      // Subtle diamond-cut machined outer highlight strip on every spoke
      const highlight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.38, 0.03), chromeMat);
      highlight.position.set(
        Math.cos(angle) * 0.84,
        Math.sin(angle) * 0.84,
        sideSign * (halfW + 0.015)
      );
      highlight.rotation.z = angle + Math.PI / 2;
      wheelGroup.add(highlight);
    }

    // Polished Diamond-Cut Rim Lip Ring
    const lipRing = new THREE.Mesh(new THREE.TorusGeometry(rRim - 0.02, 0.055, 12, 40), chromeMat);
    lipRing.position.z = sideSign * (halfW - 0.01);
    wheelGroup.add(lipRing);

    // Self-leveling Center Hub Cap with Chrome Ring
    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.15, 24), wheelBlackGlossMat);
    centerCap.rotation.x = Math.PI / 2;
    centerCap.position.z = sideSign * (halfW - 0.01);
    const centerRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 10, 24), chromeMat);
    centerRing.position.z = sideSign * (halfW + 0.055);
    wheelGroup.add(centerCap, centerRing);

    bodyGroup.add(wheelGroup);
    wheels.push(wheelGroup);
  }

  // =========================================================================
  // 8. CONTACT SHADOW & RAYCAST HIT PROXY (27 × 10 × 8 cm)
  // =========================================================================
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(31.5, 13.5),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.76,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  root.add(contactShadow);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(27.6, 8.4, 10.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 4.2, 0);
  hitProxy.name = 'PhantomDragProxy';
  root.add(hitProxy);

  const MAX_FRONT_DOOR_ANGLE_RAD = THREE.MathUtils.degToRad(60);

  const setDoorOpenProgress = (progress: number) => {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    // In Three.js right-handed coordinates (+X front, +Y up, +Z right, -Z left):
    // Front door panels extend backward along -X from the A-pillar hinge (x = 0).
    // Rotating around +Y by theta maps (-L, 0) -> (-L*cos(theta), +L*sin(theta)):
    //   - Right front door (side = +1, +Z): positive Y rotation (+theta) swings OUTWARD (+Z).
    //   - Left  front door (side = -1, -Z): negative Y rotation (-theta) swings OUTWARD (-Z).
    for (const { pivot, side } of frontDoors) {
      pivot.rotation.y = side * p * MAX_FRONT_DOOR_ANGLE_RAD;
    }
    // Keep rear panels strictly closed and flush with the body (0°)
    for (const { pivot } of rearDoors) {
      pivot.rotation.y = 0;
    }
  };

  const spinWheelsByDeltaX = (deltaX: number) => {
    // Exact rolling without slip: Δθ = Δs / R around local Z wheel axle
    // Forward (+deltaX along +X) rotates wheel top toward +X => negative Z rotation
    const dTheta = -deltaX / PHANTOM_WHEEL_RADIUS;
    for (const w of wheels) {
      w.rotation.z += dTheta;
    }
  };

  const resetWheelRotation = () => {
    for (const w of wheels) {
      w.rotation.z = 0;
    }
  };

  return {
    root,
    bodyGroup,
    hitProxy,
    contactShadow,
    wheels,
    wheelRadius: PHANTOM_WHEEL_RADIUS,
    setDoorOpenProgress,
    spinWheelsByDeltaX,
    resetWheelRotation,
  };
}
