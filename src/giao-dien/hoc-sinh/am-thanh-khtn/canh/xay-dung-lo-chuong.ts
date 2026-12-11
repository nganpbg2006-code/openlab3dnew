import * as THREE from 'three';

export interface BellJarRig {
  group: THREE.Group;
  glassMaterial: THREE.MeshPhysicalMaterial;
  innerGlassMaterial: THREE.MeshPhysicalMaterial;
  stopcockHandle: THREE.Group;
  hoseOutletWorldLocal: THREE.Vector3;
  interiorCenterY: number;
  interiorRadius: number;
  interiorBottomY: number;
  interiorCylTopY: number;
}

/**
 * Builds the realistic borosilicate thick-walled glass Bell Jar + sealed machined
 * vacuum base plate, Viton O-ring gasket, acoustic foam pad, brass outlet fitting,
 * and rotating manual air-release stopcock valve.
 * Grounded so feet sit flush on y = 0.
 */
export function buildBellJar(isSoftwareGl: boolean): BellJarRig {
  const group = new THREE.Group();
  group.name = 'BellJarAssembly';

  // --- Shared PBR materials ---
  const machinedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x8f9aa8,
    metalness: 0.86,
    roughness: 0.28,
  });

  const darkBaseBodyMat = new THREE.MeshStandardMaterial({
    color: 0x2a3441,
    metalness: 0.45,
    roughness: 0.42,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    metalness: 0.05,
    roughness: 0.88,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c46,
    metalness: 0.9,
    roughness: 0.24,
  });

  const foamPadMat = new THREE.MeshStandardMaterial({
    color: 0x333c48,
    metalness: 0.02,
    roughness: 0.95,
  });

  // 1. Four rubber leveling feet touching y = 0
  const footGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.07, 20);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const foot = new THREE.Mesh(footGeo, rubberMat);
    foot.position.set(Math.cos(angle) * 1.48, 0.035, Math.sin(angle) * 1.48);
    foot.castShadow = true;
    foot.receiveShadow = true;
    group.add(foot);
  }

  // 2. Heavy cast-metal lower vacuum base pedestal (y = 0.06..0.24)
  const lowerBaseProfile = [
    new THREE.Vector2(0.0, 0.06),
    new THREE.Vector2(1.86, 0.06),
    new THREE.Vector2(1.9, 0.09),
    new THREE.Vector2(1.88, 0.22),
    new THREE.Vector2(1.82, 0.24),
    new THREE.Vector2(0.0, 0.24),
  ];
  const lowerBaseGeo = new THREE.LatheGeometry(lowerBaseProfile, 56);
  const lowerBaseMesh = new THREE.Mesh(lowerBaseGeo, darkBaseBodyMat);
  lowerBaseMesh.castShadow = true;
  lowerBaseMesh.receiveShadow = true;
  group.add(lowerBaseMesh);

  // 3. Machined stainless-steel top vacuum plate with beveled rim (y = 0.24..0.31)
  const topPlateProfile = [
    new THREE.Vector2(0.12, 0.24),
    new THREE.Vector2(1.78, 0.24),
    new THREE.Vector2(1.78, 0.295),
    new THREE.Vector2(1.74, 0.31),
    new THREE.Vector2(0.12, 0.31),
  ];
  const topPlateGeo = new THREE.LatheGeometry(topPlateProfile, 56);
  const topPlateMesh = new THREE.Mesh(topPlateGeo, machinedSteelMat);
  topPlateMesh.castShadow = true;
  topPlateMesh.receiveShadow = true;
  group.add(topPlateMesh);

  // 4. Black Viton O-ring gasket seal directly under the bell jar rim
  const gasketGeo = new THREE.TorusGeometry(1.48, 0.048, 16, 64);
  const gasketMesh = new THREE.Mesh(gasketGeo, rubberMat);
  gasketMesh.rotation.x = Math.PI / 2;
  gasketMesh.position.y = 0.315;
  gasketMesh.receiveShadow = true;
  group.add(gasketMesh);

  // 5. Central brass vacuum evacuation port recessed into plate
  const portRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.03, 24),
    brassMat,
  );
  portRing.position.y = 0.305;
  group.add(portRing);

  const portHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.035, 20),
    rubberMat,
  );
  portHole.position.y = 0.306;
  group.add(portHole);

  // 6. Soft acoustic isolation foam pad (scientifically prevents solid-borne sound conduction)
  // Positioned slightly offset or bridged with airflow vents so suction port remains functional
  const padMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.0, 0.13, 36),
    foamPadMat,
  );
  padMesh.position.y = 0.375; // Top surface at y = 0.44
  padMesh.castShadow = true;
  padMesh.receiveShadow = true;
  group.add(padMesh);

  // Subtle brass bevel trim ring around the foam pad
  const padRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.015, 10, 48),
    machinedSteelMat,
  );
  padRim.rotation.x = Math.PI / 2;
  padRim.position.y = 0.315;
  group.add(padRim);

  // 7. Side brass barbed vacuum outlet fitting on right (+X)
  const outletGroup = new THREE.Group();
  outletGroup.position.set(1.86, 0.16, 0);
  const hexNut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.09, 6),
    brassMat,
  );
  hexNut.rotation.z = Math.PI / 2;
  outletGroup.add(hexNut);

  const barbStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.068, 0.24, 18),
    brassMat,
  );
  barbStem.rotation.z = Math.PI / 2;
  barbStem.position.x = 0.14;
  outletGroup.add(barbStem);

  for (let b = 0; b < 2; b++) {
    const ridge = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.012, 8, 18),
      brassMat,
    );
    ridge.rotation.y = Math.PI / 2;
    ridge.position.x = 0.14 + b * 0.07;
    outletGroup.add(ridge);
  }
  group.add(outletGroup);

  // 8. Manual brass air-release stopcock valve at front-left of base
  const valveAngle = Math.PI * 0.78;
  const valveMount = new THREE.Group();
  valveMount.position.set(
    Math.cos(valveAngle) * 1.85,
    0.16,
    Math.sin(valveAngle) * 1.85,
  );
  valveMount.rotation.y = -valveAngle;

  const valveBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.24, 16),
    brassMat,
  );
  valveBody.rotation.z = Math.PI / 2;
  valveBody.position.x = 0.09;
  valveMount.add(valveBody);

  const stopcockHandle = new THREE.Group();
  stopcockHandle.position.set(0.16, 0.11, 0);
  const valveStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.14, 12),
    brassMat,
  );
  valveStem.position.y = -0.04;
  stopcockHandle.add(valveStem);

  const tBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.28, 12),
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      metalness: 0.25,
      roughness: 0.4,
    }),
  );
  tBar.rotation.z = Math.PI / 2;
  tBar.position.y = 0.03;
  stopcockHandle.add(tBar);
  valveMount.add(stopcockHandle);
  group.add(valveMount);

  // 9. Thick-Walled Borosilicate Glass Bell Jar (LatheGeometry with true double-wall contour)
  const outerR = 1.50;
  const wallT = 0.075;
  const innerR = outerR - wallT;
  const baseY = 0.315;
  const cylTopY = 2.42;
  const domeCenterY = cylTopY;

  // Outer glass surface profile (with flared ground-glass lip at bottom & blown top handle knob)
  const outerPts: THREE.Vector2[] = [
    new THREE.Vector2(outerR + 0.09, baseY),
    new THREE.Vector2(outerR + 0.09, baseY + 0.085),
    new THREE.Vector2(outerR + 0.015, baseY + 0.14),
    new THREE.Vector2(outerR, baseY + 0.24),
    new THREE.Vector2(outerR, cylTopY),
  ];

  // Smooth quarter-circle dome arc
  const domeSteps = 22;
  for (let i = 1; i <= domeSteps; i++) {
    const t = (i / domeSteps) * (Math.PI / 2);
    const r = Math.cos(t) * outerR;
    const y = domeCenterY + Math.sin(t) * outerR;
    // Stop near neck of knob
    if (r >= 0.18) {
      outerPts.push(new THREE.Vector2(r, y));
    }
  }

  // Blown glass top handle knob
  const domeTopY = domeCenterY + outerR;
  outerPts.push(
    new THREE.Vector2(0.16, domeTopY - 0.01),
    new THREE.Vector2(0.14, domeTopY + 0.11),
    new THREE.Vector2(0.28, domeTopY + 0.21),
    new THREE.Vector2(0.30, domeTopY + 0.30),
    new THREE.Vector2(0.22, domeTopY + 0.38),
    new THREE.Vector2(0.08, domeTopY + 0.42),
    new THREE.Vector2(0.0, domeTopY + 0.43),
  );

  const outerGlassGeo = new THREE.LatheGeometry(outerPts, 64);

  // Inner glass wall profile to visibly show borosilicate wall thickness
  const innerPts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, baseY + 0.02),
    new THREE.Vector2(innerR, cylTopY),
  ];
  for (let i = 1; i <= domeSteps; i++) {
    const t = (i / domeSteps) * (Math.PI / 2);
    const r = Math.max(0.001, Math.cos(t) * innerR);
    const y = domeCenterY + Math.sin(t) * innerR;
    innerPts.push(new THREE.Vector2(r, y));
  }
  const innerGlassGeo = new THREE.LatheGeometry(innerPts, 56);

  // Calibrated single-pass transparent borosilicate glass material
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe6f4fb,
    metalness: 0.1,
    roughness: 0.06,
    transmission: 0,
    envMapIntensity: 0.8,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    reflectivity: 0.85,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const innerGlassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xd9eef8,
    metalness: 0.04,
    roughness: 0.08,
    transparent: true,
    opacity: isSoftwareGl ? 0.14 : 0.16,
    clearcoat: 0.8,
    depthWrite: false,
    side: THREE.BackSide,
  });

  const outerGlassMesh = new THREE.Mesh(outerGlassGeo, glassMaterial);
  outerGlassMesh.renderOrder = 12;
  outerGlassMesh.castShadow = false;
  group.add(outerGlassMesh);

  const innerGlassMesh = new THREE.Mesh(innerGlassGeo, innerGlassMaterial);
  innerGlassMesh.renderOrder = 11;
  group.add(innerGlassMesh);

  // Ground-glass frosted bottom lip ring emphasizing real glass wall thickness
  const glassLipMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.38,
    metalness: 0.05,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const glassLipMesh = new THREE.Mesh(
    new THREE.RingGeometry(innerR, outerR + 0.085, 64),
    glassLipMat,
  );
  glassLipMesh.rotation.x = -Math.PI / 2;
  glassLipMesh.position.y = baseY + 0.022;
  glassLipMesh.renderOrder = 10;
  group.add(glassLipMesh);

  return {
    group,
    glassMaterial,
    innerGlassMaterial,
    stopcockHandle,
    hoseOutletWorldLocal: new THREE.Vector3(2.08, 0.16, 0),
    interiorCenterY: 1.65,
    interiorRadius: innerR - 0.12,
    interiorBottomY: 0.48,
    interiorCylTopY: cylTopY,
  };
}
