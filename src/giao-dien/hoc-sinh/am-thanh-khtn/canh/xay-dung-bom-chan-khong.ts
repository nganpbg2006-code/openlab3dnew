import * as THREE from 'three';

export interface VacuumPumpRig {
  group: THREE.Group;
  fanBladeGroup: THREE.Group;
  powerSwitchPivot: THREE.Group;
  powerLedMaterial: THREE.MeshStandardMaterial;
  pumpBodyGroup: THREE.Group;
  intakeBarbLocal: THREE.Vector3;
}

/**
 * Builds a realistic laboratory rotary-vane vacuum pump with cast chassis, rubber feet,
 * finned aluminum electric motor (InstancedMesh fins), spinning rear cooling fan,
 * rotary pump head with golden oil sight-glass, exhaust filter stack, arched carrying handle,
 * nameplate, and illuminated rocker power switch. Grounded cleanly at local y = 0.
 */
export function buildVacuumPump(
  nameplateTexture: THREE.CanvasTexture,
): VacuumPumpRig {
  const group = new THREE.Group();
  group.name = 'VacuumPumpAssembly';

  // Inner vibrating assembly so pump chassis gently hums while rubber feet stay planted
  const pumpBodyGroup = new THREE.Group();
  group.add(pumpBodyGroup);

  const enamelBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c4257, // Industrial slate-blue lab enamel
    metalness: 0.35,
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });

  const castAluminumMat = new THREE.MeshStandardMaterial({
    color: 0xa6b2be,
    metalness: 0.82,
    roughness: 0.32,
  });

  const darkCastMat = new THREE.MeshStandardMaterial({
    color: 0x1e2630,
    metalness: 0.5,
    roughness: 0.5,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    metalness: 0.05,
    roughness: 0.9,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c46,
    metalness: 0.9,
    roughness: 0.22,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.14,
  });

  // 1. Four rubber anti-vibration feet planted on y = 0
  const footGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.1, 16);
  const footOffsets: [number, number][] = [
    [-0.9, -0.52],
    [0.9, -0.52],
    [-0.9, 0.52],
    [0.9, 0.52],
  ];
  for (const [fx, fz] of footOffsets) {
    const foot = new THREE.Mesh(footGeo, rubberMat);
    foot.position.set(fx, 0.05, fz);
    foot.castShadow = true;
    foot.receiveShadow = true;
    group.add(foot);
  }

  // 2. Heavy steel mounting skid plate (y = 0.10..0.22)
  const basePlate = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.12, 1.32),
    darkCastMat,
  );
  basePlate.position.y = 0.16;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  pumpBodyGroup.add(basePlate);

  // 3. Rotary Vane Pump Head & Oil Reservoir Block (left side, facing bell jar)
  const pumpHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.06, 0.98),
    enamelBodyMat,
  );
  pumpHead.position.set(-0.56, 0.75, 0);
  pumpHead.castShadow = true;
  pumpHead.receiveShadow = true;
  pumpBodyGroup.add(pumpHead);

  // Machined aluminum front cover flange on pump head
  const frontFlange = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.92, 0.08),
    castAluminumMat,
  );
  frontFlange.position.set(-0.56, 0.74, 0.51);
  frontFlange.castShadow = true;
  pumpBodyGroup.add(frontFlange);

  // Corner hex bolts on front flange
  const boltGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.04, 6);
  const boltCoords: [number, number][] = [
    [-0.86, 1.12],
    [-0.26, 1.12],
    [-0.86, 0.38],
    [-0.26, 0.38],
  ];
  for (const [bx, by] of boltCoords) {
    const bolt = new THREE.Mesh(boltGeo, chromeMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(bx, by, 0.56);
    pumpBodyGroup.add(bolt);
  }

  // Circular Oil Level Sight Glass (authentic lab vacuum pump feature)
  const sightRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.028, 12, 28),
    brassMat,
  );
  sightRing.position.set(-0.56, 0.62, 0.555);
  pumpBodyGroup.add(sightRing);

  const oilBack = new THREE.Mesh(
    new THREE.CircleGeometry(0.145, 24),
    new THREE.MeshStandardMaterial({
      color: 0xb88628, // Golden vacuum pump oil
      roughness: 0.2,
      metalness: 0.15,
    }),
  );
  oilBack.position.set(-0.56, 0.62, 0.556);
  pumpBodyGroup.add(oilBack);

  const oilLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.014, 0.01),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
  );
  oilLine.position.set(-0.56, 0.64, 0.562);
  pumpBodyGroup.add(oilLine);

  // 4. Intake Manifold & Brass Hose Barb on left side of pump head
  const intakeBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.22, 20),
    castAluminumMat,
  );
  intakeBase.position.set(-0.74, 1.38, 0);
  pumpBodyGroup.add(intakeBase);

  const intakeElbow = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 14),
    brassMat,
  );
  intakeElbow.position.set(-0.74, 1.48, 0);
  pumpBodyGroup.add(intakeElbow);

  const intakeBarb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.068, 0.34, 16),
    brassMat,
  );
  intakeBarb.rotation.z = Math.PI / 2;
  intakeBarb.position.set(-0.94, 1.48, 0);
  pumpBodyGroup.add(intakeBarb);

  // Exhaust mist filter cap on top-right of pump head
  const exhaustCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.13, 0.24, 20),
    darkCastMat,
  );
  exhaustCap.position.set(-0.34, 1.39, -0.18);
  exhaustCap.castShadow = true;
  pumpBodyGroup.add(exhaustCap);

  // 5. Electric Motor Housing (right side, horizontal cylinder) with InstancedMesh Cooling Fins
  const motorCenterY = 0.78;
  const motorX = 0.42;
  const motorRadius = 0.46;
  const motorLength = 1.12;

  const motorCore = new THREE.Mesh(
    new THREE.CylinderGeometry(motorRadius, motorRadius, motorLength, 32),
    castAluminumMat,
  );
  motorCore.rotation.z = Math.PI / 2;
  motorCore.position.set(motorX, motorCenterY, 0);
  motorCore.castShadow = true;
  motorCore.receiveShadow = true;
  pumpBodyGroup.add(motorCore);

  // Instanced radial cooling fins around the electric motor (24 fins -> InstancedMesh!)
  const finCount = 24;
  const finGeo = new THREE.BoxGeometry(motorLength * 0.86, 0.022, 0.085);
  const finInstanced = new THREE.InstancedMesh(finGeo, castAluminumMat, finCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < finCount; i++) {
    const angle = (i / finCount) * Math.PI * 2;
    const r = motorRadius + 0.032;
    dummy.position.set(
      motorX,
      motorCenterY + Math.sin(angle) * r,
      Math.cos(angle) * r,
    );
    dummy.rotation.set(-angle, 0, 0);
    dummy.updateMatrix();
    finInstanced.setMatrixAt(i, dummy.matrix);
  }
  finInstanced.instanceMatrix.needsUpdate = true;
  finInstanced.computeBoundingSphere();
  pumpBodyGroup.add(finInstanced);

  // Rear cooling fan cowl + spinning cooling fan blades
  const cowlMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(motorRadius * 0.98, motorRadius * 0.92, 0.24, 28, 1, true),
    enamelBodyMat,
  );
  cowlMesh.rotation.z = Math.PI / 2;
  cowlMesh.position.set(motorX + motorLength / 2 + 0.1, motorCenterY, 0);
  pumpBodyGroup.add(cowlMesh);

  const fanBladeGroup = new THREE.Group();
  fanBladeGroup.position.set(motorX + motorLength / 2 + 0.14, motorCenterY, 0);
  const fanHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16),
    darkCastMat,
  );
  fanHub.rotation.z = Math.PI / 2;
  fanBladeGroup.add(fanHub);

  const bladeGeo = new THREE.BoxGeometry(0.025, 0.34, 0.09);
  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(bladeGeo, brassMat);
    const a = (b / 6) * Math.PI * 2;
    blade.position.set(0, Math.cos(a) * 0.2, Math.sin(a) * 0.2);
    blade.rotation.x = a;
    blade.rotation.y = 0.32;
    fanBladeGroup.add(blade);
  }
  pumpBodyGroup.add(fanBladeGroup);

  // Protective wire grille rings over rear fan
  for (const r of [0.18, 0.32, 0.43]) {
    const grilleRing = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.011, 8, 28),
      darkCastMat,
    );
    grilleRing.rotation.y = Math.PI / 2;
    grilleRing.position.set(motorX + motorLength / 2 + 0.22, motorCenterY, 0);
    pumpBodyGroup.add(grilleRing);
  }

  // 6. Electrical Terminal Box & Illuminated Power Switch (Công tắc bật/tắt)
  const switchBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.30, 0.46),
    darkCastMat,
  );
  switchBox.position.set(motorX + 0.02, motorCenterY + motorRadius + 0.14, 0.06);
  switchBox.castShadow = true;
  pumpBodyGroup.add(switchBox);

  // Rocker switch bezel on front face of terminal box
  const switchBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.14, 0.04),
    rubberMat,
  );
  switchBezel.position.set(motorX - 0.08, motorCenterY + motorRadius + 0.14, 0.295);
  pumpBodyGroup.add(switchBezel);

  const powerSwitchPivot = new THREE.Group();
  powerSwitchPivot.position.set(motorX - 0.08, motorCenterY + motorRadius + 0.14, 0.31);
  const rockerKey = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.09, 0.055),
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.1,
    }),
  );
  powerSwitchPivot.add(rockerKey);
  powerSwitchPivot.rotation.x = -0.22; // OFF tilt initially
  pumpBodyGroup.add(powerSwitchPivot);

  // Indicator LED next to rocker switch
  const powerLedMaterial = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0x10b981,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  const powerLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 14, 12),
    powerLedMaterial,
  );
  powerLed.position.set(motorX + 0.14, motorCenterY + motorRadius + 0.14, 0.30);
  pumpBodyGroup.add(powerLed);

  // 7. Side Specification Nameplate facing viewer
  const nameplateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.37),
    new THREE.MeshStandardMaterial({
      map: nameplateTexture,
      roughness: 0.45,
      metalness: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  nameplateMesh.position.set(motorX + 0.02, motorCenterY - 0.02, motorRadius + 0.062);
  pumpBodyGroup.add(nameplateMesh);

  // 8. Arched Steel Carrying Handle on top of pump
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.62, 1.28, 0),
    new THREE.Vector3(-0.56, 1.78, 0),
    new THREE.Vector3(0.0, 1.84, 0),
    new THREE.Vector3(0.42, 1.78, 0),
    new THREE.Vector3(0.48, 1.48, 0),
  ]);
  const handleMesh = new THREE.Mesh(
    new THREE.TubeGeometry(handleCurve, 28, 0.042, 12, false),
    chromeMat,
  );
  handleMesh.castShadow = true;
  pumpBodyGroup.add(handleMesh);

  // Rubber grip sleeve on carrying handle
  const gripMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.56, 14),
    rubberMat,
  );
  gripMesh.rotation.z = Math.PI / 2;
  gripMesh.position.set(-0.06, 1.83, 0);
  pumpBodyGroup.add(gripMesh);

  return {
    group,
    fanBladeGroup,
    powerSwitchPivot,
    powerLedMaterial,
    pumpBodyGroup,
    intakeBarbLocal: new THREE.Vector3(-1.12, 1.48, 0),
  };
}
