import * as THREE from 'three';

export interface PressureGaugeRig {
  group: THREE.Group;
  needlePivot: THREE.Group;
  leftBarbLocal: THREE.Vector3;
  rightBarbLocal: THREE.Vector3;
  setPressureKpa: (kpa: number) => void;
}

/**
 * Builds a precision laboratory analog Bourdon vacuum/pressure gauge (0..110 kPa)
 * mounted on a weighted bench pedestal with a brass T-manifold connecting the bell jar
 * and vacuum pump hoses. Grounded cleanly at local y = 0.
 */
export function buildPressureGauge(
  gaugeTexture: THREE.CanvasTexture,
): PressureGaugeRig {
  const group = new THREE.Group();
  group.name = 'PressureGaugeAssembly';

  const steelCaseMat = new THREE.MeshStandardMaterial({
    color: 0xd9e1e8,
    metalness: 0.9,
    roughness: 0.18,
  });

  const darkPedestalMat = new THREE.MeshStandardMaterial({
    color: 0x26313e,
    metalness: 0.45,
    roughness: 0.48,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c46,
    metalness: 0.9,
    roughness: 0.22,
  });

  const needleMat = new THREE.MeshStandardMaterial({
    color: 0xc81e1e,
    metalness: 0.18,
    roughness: 0.35,
  });

  const dialMat = new THREE.MeshStandardMaterial({
    map: gaugeTexture,
    emissive: 0xffffff,
    emissiveMap: gaugeTexture,
    emissiveIntensity: 0.28,
    roughness: 0.85,
    metalness: 0.0,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.08,
    clearcoat: 0.45,
    depthWrite: false,
  });

  // 1. Weighted cast base pedestal resting flush at y = 0
  const baseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.52, 0.0),
    new THREE.Vector2(0.50, 0.06),
    new THREE.Vector2(0.42, 0.13),
    new THREE.Vector2(0.24, 0.16),
    new THREE.Vector2(0.0, 0.16),
  ];
  const baseMesh = new THREE.Mesh(
    new THREE.LatheGeometry(baseProfile, 36),
    darkPedestalMat,
  );
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // 2. Brass T-Manifold block (y = 0.27) joining left/right vacuum hoses
  const manifoldY = 0.27;
  const manifoldBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.22, 0.22),
    brassMat,
  );
  manifoldBlock.position.y = manifoldY;
  manifoldBlock.castShadow = true;
  group.add(manifoldBlock);

  // Left & Right hose barb fittings on T-manifold
  for (const side of [-1, 1]) {
    const nut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.07, 6),
      brassMat,
    );
    nut.rotation.z = Math.PI / 2;
    nut.position.set(side * 0.19, manifoldY, 0);
    group.add(nut);

    const barb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.062, 0.16, 16),
      brassMat,
    );
    barb.rotation.z = Math.PI / 2;
    barb.position.set(side * 0.29, manifoldY, 0);
    group.add(barb);
  }

  // 3. Machined vertical brass gauge stem & hex collar
  const stemMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 0.36, 18),
    brassMat,
  );
  stemMesh.position.y = manifoldY + 0.26;
  stemMesh.castShadow = true;
  group.add(stemMesh);

  const hexCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.115, 0.11, 6),
    brassMat,
  );
  hexCollar.position.y = manifoldY + 0.36;
  group.add(hexCollar);

  // 4. Stainless-steel cylindrical Bourdon gauge housing (enlarged classroom-readable dial)
  const dialCenterY = 1.32;
  const gaugeRadius = 0.66;
  const gaugeDepth = 0.24;

  const caseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(gaugeRadius, gaugeRadius, gaugeDepth, 48),
    steelCaseMat,
  );
  caseMesh.rotation.x = Math.PI / 2;
  caseMesh.position.y = dialCenterY;
  caseMesh.castShadow = true;
  caseMesh.receiveShadow = true;
  group.add(caseMesh);

  // Rolled polished front bezel
  const bezelMesh = new THREE.Mesh(
    new THREE.TorusGeometry(gaugeRadius * 0.99, 0.044, 16, 52),
    steelCaseMat,
  );
  bezelMesh.position.set(0, dialCenterY, gaugeDepth / 2);
  group.add(bezelMesh);

  // 5. Calibrated kPa dial face
  const dialFace = new THREE.Mesh(
    new THREE.CircleGeometry(gaugeRadius * 0.94, 48),
    dialMat,
  );
  dialFace.position.set(0, dialCenterY, gaugeDepth / 2 + 0.004);
  group.add(dialFace);

  // 6. Tapered red pressure pointer needle + counter-tail + center brass cap
  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, dialCenterY, gaugeDepth / 2 + 0.022);

  // Tapered pointer blade pointing +Y at rotation.z = 0
  const needleShape = new THREE.Shape();
  needleShape.moveTo(-0.028, -0.13);
  needleShape.lineTo(0.028, -0.13);
  needleShape.lineTo(0.017, 0.02);
  needleShape.lineTo(0.007, 0.49);
  needleShape.lineTo(0.0, 0.525);
  needleShape.lineTo(-0.007, 0.49);
  needleShape.lineTo(-0.017, 0.02);
  needleShape.closePath();

  const needleGeo = new THREE.ExtrudeGeometry(needleShape, {
    depth: 0.014,
    bevelEnabled: false,
  });
  const needleMesh = new THREE.Mesh(needleGeo, needleMat);
  needleMesh.position.z = -0.007;
  needlePivot.add(needleMesh);

  // Center pivot cap
  const centerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.064, 0.038, 20),
    brassMat,
  );
  centerCap.rotation.x = Math.PI / 2;
  centerCap.position.z = 0.01;
  needlePivot.add(centerCap);

  group.add(needlePivot);

  // 7. Ultra-clear protective front glass lens (low glare so numerals remain razor-sharp)
  const frontGlass = new THREE.Mesh(
    new THREE.CircleGeometry(gaugeRadius * 0.94, 42),
    glassMat,
  );
  frontGlass.position.set(0, dialCenterY, gaugeDepth / 2 + 0.044);
  frontGlass.renderOrder = 9;
  group.add(frontGlass);

  const setPressureKpa = (kpa: number) => {
    const clamped = Math.max(0, Math.min(110, kpa));
    // Matches createPressureGaugeTexture: 0 kPa at bottom-left (+135 deg), 110 kPa at bottom-right (-135 deg)
    needlePivot.rotation.z = (3 * Math.PI) / 4 - (clamped / 110) * (1.5 * Math.PI);
  };

  setPressureKpa(101.3);

  return {
    group,
    needlePivot,
    leftBarbLocal: new THREE.Vector3(-0.36, manifoldY, 0),
    rightBarbLocal: new THREE.Vector3(0.36, manifoldY, 0),
    setPressureKpa,
  };
}
