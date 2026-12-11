import * as THREE from 'three';
import { PartId } from './mo-phong';
import {
  LedDisplayController,
  createBackPanelTexture,
  createContactShadowTexture,
  createFrontPanelTexture,
  createLedDisplayTexture,
  createPowderCoatBumpTexture,
} from './van';

export interface TimerModelHandles {
  root: THREE.Group;
  tiltedBody: THREE.Group;
  ledDisplay: LedDisplayController;
  togglePivot: THREE.Group;
  knobPivot: THREE.Group;
  resetButtonMesh: THREE.Mesh;
  resetRestZ: number;
  powerRockerPivot: THREE.Group;
  powerRockerMaterial: THREE.MeshStandardMaterial;
  powerGlowLight: THREE.PointLight;
  socketRingA: THREE.Mesh;
  socketRingB: THREE.Mesh;
  socketRingC: THREE.Mesh;
  socketAnchors: {
    A: THREE.Object3D;
    B: THREE.Object3D;
    C: THREE.Object3D;
  };
  acGrommetAnchor: THREE.Object3D;
  partAnchors: Record<PartId, THREE.Object3D>;
  interactables: THREE.Object3D[];
  dispose: () => void;
}

export function buildTimerModel(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): TimerModelHandles {
  const root = new THREE.Group();
  root.name = 'DigitalTimerRoot';

  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // --- Shared PBR Materials ---
  const powderBump = createPowderCoatBumpTexture();
  disposables.push(powderBump);

  const creamCaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xede7d5, // Authentic light cream lab enamel
      roughness: 0.44,
      metalness: 0.14,
      bumpMap: powderBump,
      bumpScale: 0.004,
    }),
  );

  const creamTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdad3c0,
      roughness: 0.5,
      metalness: 0.18,
    }),
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6ebf0,
      roughness: 0.18,
      metalness: 0.92,
    }),
  );

  const darkRubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1e23,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );

  const blackPlasticMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e242c,
      roughness: 0.46,
      metalness: 0.08,
    }),
  );

  const whiteKnobMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f6f9,
      roughness: 0.3,
      metalness: 0.04,
    }),
  );

  const redResetMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
    }),
  );

  // Dimensions of the timer casing
  const W = 2.86;
  const H = 1.62;
  const D = 1.88;
  const halfD = D / 2;

  // --- Grounded Contact Shadow Plane (y = 0.003) ---
  const shadowTex = createContactShadowTexture();
  disposables.push(shadowTex);
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 2.8)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    ),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.003, 0.05);
  shadowPlane.raycast = () => {};
  shadowPlane.userData.nonPickable = true;
  root.add(shadowPlane);

  // --- Tilted Main Body Group ---
  // Tilted upward ~11 degrees around X so front panel faces student ergonomically
  // Positioned so rear rubber feet and front chrome bail stand sit flush at y = 0
  const tiltAngle = -0.185; // ~10.6 deg upward tilt
  const tiltedBody = new THREE.Group();
  tiltedBody.position.set(0, 1.03, 0);
  tiltedBody.rotation.x = tiltAngle;
  root.add(tiltedBody);

  // --- 1. Primary Silhouette: Extruded Beveled Cream Metal Outer Shell ---
  const shellShape = new THREE.Shape();
  const sw = W / 2;
  const sh = H / 2;
  const r = 0.085;
  shellShape.moveTo(-sw + r, -sh);
  shellShape.lineTo(sw - r, -sh);
  shellShape.quadraticCurveTo(sw, -sh, sw, -sh + r);
  shellShape.lineTo(sw, sh - r);
  shellShape.quadraticCurveTo(sw, sh, sw - r, sh);
  shellShape.lineTo(-sw + r, sh);
  shellShape.quadraticCurveTo(-sw, sh, -sw, sh - r);
  shellShape.lineTo(-sw, -sh + r);
  shellShape.quadraticCurveTo(-sw, -sh, -sw + r, -sh);

  const shellGeo = trackGeo(
    new THREE.ExtrudeGeometry(shellShape, {
      depth: D - 0.1,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.045,
      bevelThickness: 0.05,
    }),
  );
  shellGeo.translate(0, 0, -(D - 0.1) / 2);

  const shellMesh = new THREE.Mesh(shellGeo, creamCaseMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  tiltedBody.add(shellMesh);

  // Mid-chassis horizontal seam line (authentic 2-piece bent sheet-metal enclosure)
  const seamBand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(W + 0.095, 0.014, D - 0.08)),
    creamTrimMat,
  );
  seamBand.position.set(0, -0.08, 0);
  tiltedBody.add(seamBand);

  // Side ventilation louver strips on left and right walls
  const sideSlotGeo = trackGeo(new THREE.BoxGeometry(0.02, 0.045, 0.72));
  const darkRecessMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191e,
      roughness: 0.9,
      metalness: 0.1,
    }),
  );
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const slot = new THREE.Mesh(sideSlotGeo, darkRecessMat);
      slot.position.set(side * (W / 2 + 0.042), 0.24 - i * 0.12, -0.05);
      tiltedBody.add(slot);
    }
  }

  // --- 2. Under-Chassis Chrome Bail Stand / Carry Handle + Rubber Feet ---
  // Side mounting pivot bosses for the metallic stand
  const bossGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.11, 0.08, 24));
  bossGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const boss = new THREE.Mesh(bossGeo, blackPlasticMat);
    boss.position.set(side * (W / 2 + 0.05), -H / 2 + 0.24, 0.42);
    tiltedBody.add(boss);

    const screwCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.025, 16)).rotateZ(
        Math.PI / 2,
      ),
      chromeMat,
    );
    screwCap.position.set(side * (W / 2 + 0.095), -H / 2 + 0.24, 0.42);
    tiltedBody.add(screwCap);
  }

  // U-shaped chrome tubular stand angled down to rest cleanly on table y = 0
  const standCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-(W / 2 + 0.078), 0.547, 0.518),
      new THREE.Vector3(-(W / 2 + 0.082), 0.14, 0.68),
      new THREE.Vector3(-(W / 2 - 0.16), 0.045, 0.72),
      new THREE.Vector3(0, 0.045, 0.73),
      new THREE.Vector3(W / 2 - 0.16, 0.045, 0.72),
      new THREE.Vector3(W / 2 + 0.082, 0.14, 0.68),
      new THREE.Vector3(W / 2 + 0.078, 0.547, 0.518),
    ],
    false,
    'catmullrom',
    0.25,
  );
  const standGeo = trackGeo(
    new THREE.TubeGeometry(standCurve, 44, 0.042, 16, false),
  );
  const standMesh = new THREE.Mesh(standGeo, chromeMat);
  standMesh.castShadow = true;
  root.add(standMesh);

  // Two non-slip black rubber sleeves on the bottom bar of the front bail stand
  const sleeveGeo = trackGeo(
    new THREE.CylinderGeometry(0.052, 0.052, 0.46, 18),
  );
  sleeveGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const sleeve = new THREE.Mesh(sleeveGeo, darkRubberMat);
    sleeve.position.set(side * 0.68, 0.045, 0.722);
    sleeve.castShadow = true;
    root.add(sleeve);
  }

  // Two rear cylindrical rubber feet resting on table y = 0
  const rearFootGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 0.1, 20));
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(rearFootGeo, darkRubberMat);
    foot.position.set(side * 1.12, 0.05, -0.78);
    foot.castShadow = true;
    root.add(foot);
  }

  // --- 3. FRONT PANEL (a) Mặt trước ---
  const frontPanelTex = createFrontPanelTexture(maxAnisotropy);
  disposables.push(frontPanelTex);
  const frontFaceZ = halfD + 0.002;

  const frontPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: frontPanelTex,
      roughness: 0.34,
      metalness: 0.42,
    }),
  );
  const frontPanelMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.68, 1.46)),
    frontPanelMat,
  );
  frontPanelMesh.position.set(0, 0, frontFaceZ);
  frontPanelMesh.receiveShadow = true;
  tiltedBody.add(frontPanelMesh);

  // 4 corner chrome Phillips mounting screws on front panel
  const screwHeadGeo = trackGeo(
    new THREE.CylinderGeometry(0.036, 0.036, 0.022, 16),
  );
  screwHeadGeo.rotateX(Math.PI / 2);
  const frontScrewCoords: Array<[number, number]> = [
    [-1.23, 0.63],
    [1.23, 0.63],
    [-1.23, -0.63],
    [1.23, -0.63],
  ];
  for (const [sx, sy] of frontScrewCoords) {
    const screw = new THREE.Mesh(screwHeadGeo, chromeMat);
    screw.position.set(sx, sy, frontFaceZ + 0.009);
    tiltedBody.add(screw);
  }

  // --- 3A. 4-Digit Red 7-Segment LED Display Window ---
  const ledDisplay = createLedDisplayTexture(maxAnisotropy);
  disposables.push(ledDisplay);

  const bezelGroup = new THREE.Group();
  bezelGroup.position.set(0, 0.23, frontFaceZ + 0.005);
  tiltedBody.add(bezelGroup);

  // Molded black ABS outer display frame
  const bezelFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.42, 0.56, 0.055)),
    blackPlasticMat,
  );
  bezelFrame.castShadow = true;
  bezelGroup.add(bezelFrame);

  // Glowing 7-segment LED substrate plane
  const ledPlaneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: ledDisplay.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: ledDisplay.texture,
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.05,
    }),
  );
  const ledPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.3, 0.45)),
    ledPlaneMat,
  );
  ledPlane.name = 'scale_display';
  ledPlane.position.z = 0.029;
  bezelGroup.add(ledPlane);

  // Tinted glossy ruby-black protective acrylic cover glass
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x3a080c,
      roughness: 0.06,
      metalness: 0.0,
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
    }),
  );
  const ledGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.32, 0.47)),
    glassMat,
  );
  ledGlass.position.z = 0.036;
  ledGlass.renderOrder = 2;
  bezelGroup.add(ledGlass);

  // --- Interactive Hit Proxy Helper ---
  const interactables: THREE.Object3D[] = [];
  const invisibleHitMat = trackMat(
    new THREE.MeshBasicMaterial({
      visible: false,
    }),
  );

  // --- 3B. (1) Toggle Switch "THANG ĐO" ---
  const toggleGroup = new THREE.Group();
  toggleGroup.position.set(-0.84, -0.34, frontFaceZ);
  tiltedBody.add(toggleGroup);

  // Hex mounting nut & threaded collar
  const hexNut = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.04, 6)).rotateX(
      Math.PI / 2,
    ),
    chromeMat,
  );
  hexNut.position.z = 0.02;
  toggleGroup.add(hexNut);

  const bushing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.075, 20)).rotateX(
      Math.PI / 2,
    ),
    chromeMat,
  );
  bushing.position.z = 0.045;
  toggleGroup.add(bushing);

  const togglePivot = new THREE.Group();
  togglePivot.position.z = 0.065;
  toggleGroup.add(togglePivot);

  // Chrome bat-handle lever
  const leverShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.034, 0.019, 0.24, 18)).rotateX(
      Math.PI / 2,
    ),
    chromeMat,
  );
  leverShaft.position.z = 0.12;
  leverShaft.castShadow = true;
  togglePivot.add(leverShaft);

  const leverTip = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.035, 16, 16)),
    chromeMat,
  );
  leverTip.position.z = 0.24;
  togglePivot.add(leverTip);

  // Generous hit box for (1) THANG ĐO
  const toggleHit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.44, 0.36)),
    invisibleHitMat,
  );
  toggleHit.position.set(0.05, 0, 0.14);
  toggleHit.userData = {
    action: 'toggleRange',
    digitalTimerAction: 'toggleRange',
    partId: '1' as PartId,
  };
  toggleGroup.add(toggleHit);
  interactables.push(toggleHit);
  toggleGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.digitalTimerAction = 'toggleRange';
      child.userData.partId = '1';
    }
  });

  // --- 3C. (2) White Rotary Knob "MODE" ---
  const modeBaseGroup = new THREE.Group();
  modeBaseGroup.position.set(0.08, -0.37, frontFaceZ);
  tiltedBody.add(modeBaseGroup);

  // Dark recess collar behind knob
  const knobCollar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.195, 0.21, 0.045, 32)).rotateX(
      Math.PI / 2,
    ),
    blackPlasticMat,
  );
  knobCollar.position.z = 0.02;
  modeBaseGroup.add(knobCollar);

  const knobPivot = new THREE.Group();
  knobPivot.position.z = 0.045;
  modeBaseGroup.add(knobPivot);

  // Main white skirted rotary knob body
  const knobSkirt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.155, 0.185, 0.16, 32)).rotateX(
      Math.PI / 2,
    ),
    whiteKnobMat,
  );
  knobSkirt.position.z = 0.08;
  knobSkirt.castShadow = true;
  knobPivot.add(knobSkirt);

  // 14 subtle tactile molded grip ribs around the white knob circumference
  const ribGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.022, 0.135));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, whiteKnobMat);
    rib.position.set(Math.cos(a) * 0.162, Math.sin(a) * 0.162, 0.085);
    rib.rotation.z = a;
    knobPivot.add(rib);
  }

  // Raised finger bar / pointer ridge on front face of white knob (points along +Y at angle 0)
  const knobBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.056, 0.27, 0.075)),
    whiteKnobMat,
  );
  knobBar.position.set(0, 0.01, 0.185);
  knobBar.castShadow = true;
  knobPivot.add(knobBar);

  // High-contrast crimson/navy pointer stripe on top of finger bar
  const pointerStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 0.135, 0.025)),
    trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35 }),
    ),
  );
  pointerStripe.position.set(0, 0.075, 0.22);
  knobPivot.add(pointerStripe);

  // Hit cylinder for (2) MODE knob
  const knobHit = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.32, 16)).rotateX(
      Math.PI / 2,
    ),
    invisibleHitMat,
  );
  knobHit.position.z = 0.14;
  knobHit.userData = {
    action: 'cycleMode',
    digitalTimerAction: 'cycleMode',
    partId: '2' as PartId,
  };
  modeBaseGroup.add(knobHit);
  interactables.push(knobHit);
  modeBaseGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.digitalTimerAction = 'cycleMode';
      child.userData.partId = '2';
    }
  });

  // --- 3D. (3) Red Push Button "RESET" ---
  const resetGroup = new THREE.Group();
  resetGroup.position.set(0.9, -0.34, frontFaceZ);
  tiltedBody.add(resetGroup);

  const resetBezel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.155, 0.06, 28)).rotateX(
      Math.PI / 2,
    ),
    chromeMat,
  );
  resetBezel.position.z = 0.03;
  resetGroup.add(resetBezel);

  const resetRestZ = 0.105;
  const resetButtonMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.112, 0.116, 0.14, 28)).rotateX(
      Math.PI / 2,
    ),
    redResetMat,
  );
  resetButtonMesh.position.z = resetRestZ;
  resetButtonMesh.castShadow = true;
  resetGroup.add(resetButtonMesh);

  // Subtle rounded rim cap on Reset button
  const resetDomedCap = new THREE.Mesh(
    trackGeo(
      new THREE.SphereGeometry(
        0.11,
        24,
        12,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.35,
      ),
    ).rotateX(Math.PI / 2),
    redResetMat,
  );
  resetDomedCap.scale.z = 0.28;
  resetDomedCap.position.z = 0.065;
  resetButtonMesh.add(resetDomedCap);

  const resetHit = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 16)).rotateX(
      Math.PI / 2,
    ),
    invisibleHitMat,
  );
  resetHit.position.z = 0.12;
  resetHit.userData = {
    action: 'resetTimer',
    digitalTimerAction: 'resetTimer',
    partId: '3' as PartId,
  };
  resetGroup.add(resetHit);
  interactables.push(resetHit);
  resetGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.digitalTimerAction = 'resetTimer';
      child.userData.partId = '3';
    }
  });

  // --- 4. BACK PANEL (b) Mặt sau ---
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0, -halfD - 0.002);
  backGroup.rotation.y = Math.PI; // Local +Z now points outward from the rear face!
  tiltedBody.add(backGroup);

  const backPanelTex = createBackPanelTexture(maxAnisotropy);
  disposables.push(backPanelTex);

  const backPanelMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.68, 1.46)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: backPanelTex,
        roughness: 0.48,
        metalness: 0.26,
      }),
    ),
  );
  backPanelMesh.receiveShadow = true;
  backGroup.add(backPanelMesh);

  // 4 rear corner mounting screws
  for (const [sx, sy] of frontScrewCoords) {
    const screw = new THREE.Mesh(screwHeadGeo, chromeMat);
    screw.position.set(sx, sy, 0.009);
    backGroup.add(screw);
  }

  // --- 4A. Rear Stamped Ventilation Louvers (top-right area of back panel) ---
  const ventBacking = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.18, 0.36, 0.025)),
    darkRecessMat,
  );
  ventBacking.position.set(0.64, 0.32, 0.004);
  backGroup.add(ventBacking);

  const louverGeo = trackGeo(new THREE.BoxGeometry(1.12, 0.024, 0.032));
  for (let i = 0; i < 7; i++) {
    const fin = new THREE.Mesh(louverGeo, creamTrimMat);
    fin.position.set(0.64, 0.44 - i * 0.042, 0.018);
    fin.rotation.x = 0.32;
    backGroup.add(fin);
  }

  // --- 4B. (4) Illuminated Red Rocker Switch "POWER" (AC 220V) ---
  const powerGroup = new THREE.Group();
  powerGroup.position.set(-0.82, 0.04, 0);
  backGroup.add(powerGroup);

  // Snap-in black nylon rectangular bezel
  const powerBezel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.36, 0.06)),
    blackPlasticMat,
  );
  powerBezel.position.z = 0.025;
  powerGroup.add(powerBezel);

  // Pivoting translucent ruby-red illuminated rocker actuator
  const powerRockerPivot = new THREE.Group();
  powerRockerPivot.position.z = 0.055;
  powerGroup.add(powerRockerPivot);

  const powerRockerMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: new THREE.Color(0xff1e1e),
      emissiveIntensity: 0.0,
      roughness: 0.25,
      metalness: 0.05,
    }),
  );

  const rockerBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.175, 0.29, 0.095)),
    powerRockerMaterial,
  );
  rockerBody.position.z = 0.03;
  rockerBody.castShadow = true;
  powerRockerPivot.add(rockerBody);

  // Subtle local red glow light on rear panel when power switch is ON
  const powerGlowLight = new THREE.PointLight(0xff2b2b, 0.0, 0.35, 2);
  powerGlowLight.position.set(0, 0, 0.24);
  powerGroup.add(powerGlowLight);

  const powerHit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.52, 0.32)),
    invisibleHitMat,
  );
  powerHit.position.z = 0.1;
  powerHit.userData = {
    action: 'togglePower',
    digitalTimerAction: 'togglePower',
    partId: '4' as PartId,
  };
  powerGroup.add(powerHit);
  interactables.push(powerHit);
  powerGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.digitalTimerAction = 'togglePower';
      child.userData.partId = '4';
    }
  });

  // AC 220V power cord rubber strain-relief grommet + cord beneath POWER switch
  const grommetBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 0.08, 18)).rotateX(
      Math.PI / 2,
    ),
    darkRubberMat,
  );
  grommetBase.position.set(-0.82, -0.44, 0.04);
  backGroup.add(grommetBase);

  const grommetBoot = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.048, 0.068, 0.16, 16)).rotateX(
      Math.PI / 2,
    ),
    darkRubberMat,
  );
  grommetBoot.position.set(-0.82, -0.44, 0.14);
  backGroup.add(grommetBoot);

  // Molded cylindrical fuse cap next to AC cord
  const fuseHolder = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.068, 0.072, 0.09, 20)).rotateX(
      Math.PI / 2,
    ),
    blackPlasticMat,
  );
  fuseHolder.position.set(-0.42, -0.44, 0.045);
  backGroup.add(fuseHolder);

  // Anchor at the exact tip of the rear AC strain-relief boot for the dynamic 2-prong power cord
  const acGrommetAnchor = new THREE.Object3D();
  acGrommetAnchor.position.set(-0.82, -0.44, 0.21);
  backGroup.add(acGrommetAnchor);

  // --- 4C. (5) Three 5-Pin Circular DIN Photogate Sockets: A, B, C (+18V) ---
  const buildDin5Socket = (
    lx: number,
    ly: number,
    action: 'inspectA' | 'inspectB' | 'inspectC',
    accentHex: number,
  ) => {
    const g = new THREE.Group();
    g.position.set(lx, ly, 0);
    backGroup.add(g);

    // Outer molded black cylindrical housing
    const body = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.135, 0.145, 0.075, 28)).rotateX(
        Math.PI / 2,
      ),
      blackPlasticMat,
    );
    body.position.z = 0.035;
    body.castShadow = true;
    g.add(body);

    // Recessed brushed metal DIN shielding ring
    const shieldRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.102, 0.015, 12, 28)),
      chromeMat,
    );
    shieldRing.position.z = 0.072;
    g.add(shieldRing);

    // Status accent collar (glows subtly when connected / inspected)
    const statusRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.145, 0.011, 10, 28)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: new THREE.Color(accentHex),
          emissiveIntensity: 0.0,
          roughness: 0.4,
        }),
      ),
    );
    statusRing.position.z = 0.018;
    g.add(statusRing);

    // Dark recessed interior well
    const well = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 24)).rotateX(
        Math.PI / 2,
      ),
      darkRecessMat,
    );
    well.position.z = 0.068;
    g.add(well);

    // 5 circular pin holes in authentic 180-degree DIN-5 semicircle pattern
    const pinHoleGeo = trackGeo(
      new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10),
    ).rotateX(Math.PI / 2);
    const pinRimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb8c2cc,
        metalness: 0.85,
        roughness: 0.3,
      }),
    );
    const pinAngles = [
      -Math.PI * 0.5,
      -Math.PI * 0.25,
      0,
      Math.PI * 0.25,
      Math.PI * 0.5,
    ];
    for (const ang of pinAngles) {
      const px = Math.sin(ang) * 0.056;
      const py = Math.cos(ang) * 0.056 - 0.01;
      const pinHole = new THREE.Mesh(pinHoleGeo, pinRimMat);
      pinHole.position.set(px, py, 0.076);
      g.add(pinHole);
    }

    // Anchor where plugged DIN-5 cable connector attaches
    const anchor = new THREE.Object3D();
    anchor.position.set(0, 0, 0.08);
    g.add(anchor);

    // Generous click target
    const hit = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 16)).rotateX(
        Math.PI / 2,
      ),
      invisibleHitMat,
    );
    hit.position.z = 0.09;
    hit.userData = {
      action,
      digitalTimerAction: action,
      partId: '5' as PartId,
    };
    g.add(hit);
    interactables.push(hit);
    g.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.userData.digitalTimerAction = action;
        child.userData.partId = '5';
      }
    });

    return { anchor, statusRing };
  };

  const sockA = buildDin5Socket(0.24, -0.22, 'inspectA', 0x38bdf8);
  const sockB = buildDin5Socket(0.66, -0.22, 'inspectB', 0xf59e0b);
  const sockC = buildDin5Socket(1.08, -0.22, 'inspectC', 0xef4444);

  // --- 5. World Anchor Points for 3D Numbered Callouts (1)–(5) ---
  const createAnchor = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
  ) => {
    const obj = new THREE.Object3D();
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  const partAnchors: Record<PartId, THREE.Object3D> = {
    '1': createAnchor(toggleGroup, -0.18, 0.22, 0.22),
    '2': createAnchor(modeBaseGroup, 0.0, 0.26, 0.24),
    '3': createAnchor(resetGroup, 0.16, 0.2, 0.2),
    '4': createAnchor(powerGroup, -0.14, 0.26, 0.16),
    '5': createAnchor(backGroup, 0.66, -0.02, 0.18),
  };

  return {
    root,
    tiltedBody,
    ledDisplay,
    togglePivot,
    knobPivot,
    resetButtonMesh,
    resetRestZ,
    powerRockerPivot,
    powerRockerMaterial,
    powerGlowLight,
    socketRingA: sockA.statusRing,
    socketRingB: sockB.statusRing,
    socketRingC: sockC.statusRing,
    socketAnchors: {
      A: sockA.anchor,
      B: sockB.anchor,
      C: sockC.anchor,
    },
    acGrommetAnchor,
    partAnchors,
    interactables,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
