import * as THREE from 'three';
import { SceneMaterials } from './vat-lieu';

export interface CatalyticConverterAssembly {
  rootGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  updateVisualState: (params: {
    cutawayProgress: number; // 0 = closed shell, 1 = cutaway open
    shellVisibility: number; // 0 = shell hidden, 1 = shell visible
    hoverAmount: number; // 0..1 subtle teal highlight in overview
    processGlow: number; // 0..1 gentle glow inside core during process view
  }) => void;
  dispose: () => void;
}

/**
 * Builds the hero 3D Catalytic Converter ("Hộp chứa chất xúc tác") positioned
 * authentically inside the sports coupe's central exhaust tunnel at (0, 0.38, 0):
 * - Inlet & outlet sculpted conical reducers + bolted steel flanges (InstancedMesh hex bolts)
 * - Outer metallic casing split into Lower/Rear Half + Front/Upper Cutaway Half
 * - Retention collar & Illustrative Multi-Channel Honeycomb Core (real 3D hexagonal tubes via InstancedMesh)
 * - Dedicated raycasting hit proxy on layer 1 for click-to-zoom interaction
 */
export function createCatalyticConverterAssembly(
  materials: SceneMaterials
): CatalyticConverterAssembly {
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'CatalyticConverterHero';
  rootGroup.position.set(0, 0.38, 0);

  // Sized to fit authentically inside the underbody exhaust tunnel while zooming richly in macro close-up
  const shellLength = 1.18;
  const shellRadius = 0.255;
  const ovalY = 0.84;
  const ovalZ = 1.14;

  // =========================================================================
  // 1. INLET & OUTLET CONICAL REDUCERS + 3-BOLT MOUNTING FLANGES
  // =========================================================================
  const permanentHardwareGroup = new THREE.Group();
  rootGroup.add(permanentHardwareGroup);

  const conePoints = [
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.088, 0.06),
    new THREE.Vector2(0.18, 0.16),
    new THREE.Vector2(shellRadius, 0.25),
  ];
  const coneLatheGeo = track(new THREE.LatheGeometry(conePoints, 32));

  // Inlet cone (-X side)
  const inletCone = new THREE.Mesh(coneLatheGeo, materials.exhaustPipeSteel);
  inletCone.rotation.z = -Math.PI / 2;
  inletCone.position.x = -(shellLength / 2 + 0.25);
  inletCone.scale.set(ovalY, 1, ovalZ);
  inletCone.castShadow = true;
  permanentHardwareGroup.add(inletCone);

  // Outlet cone (+X side)
  const outletCone = new THREE.Mesh(coneLatheGeo, materials.exhaustPipeSteel);
  outletCone.rotation.z = Math.PI / 2;
  outletCone.position.x = shellLength / 2 + 0.25;
  outletCone.scale.set(ovalY, 1, ovalZ);
  outletCone.castShadow = true;
  permanentHardwareGroup.add(outletCone);

  // 3-bolt triangular flanges at both ends
  const flangeShape = new THREE.Shape();
  const fR = 0.125;
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + Math.PI / 6;
    const bx = Math.cos(angle) * fR;
    const by = Math.sin(angle) * fR;
    flangeShape.absarc(bx, by, 0.042, angle - Math.PI / 2, angle + Math.PI / 2, false);
  }
  flangeShape.closePath();

  const boreHole = new THREE.Path();
  boreHole.absarc(0, 0, 0.066, 0, Math.PI * 2, true);
  flangeShape.holes.push(boreHole);

  const flangeGeo = track(
    new THREE.ExtrudeGeometry(flangeShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  flangeGeo.rotateY(Math.PI / 2);

  const flangePositionsX = [-(shellLength / 2 + 0.26), shellLength / 2 + 0.235];
  flangePositionsX.forEach((xPos) => {
    const flange = new THREE.Mesh(flangeGeo, materials.flangeMetal);
    flange.position.x = xPos;
    permanentHardwareGroup.add(flange);
  });

  // Hex bolts via InstancedMesh
  const boltGeo = track(new THREE.CylinderGeometry(0.014, 0.014, 0.054, 6));
  boltGeo.rotateZ(Math.PI / 2);
  const boltInstanced = new THREE.InstancedMesh(boltGeo, materials.chromeTip, 6);
  const dummy = new THREE.Object3D();
  let boltIdx = 0;
  flangePositionsX.forEach((xPos) => {
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3 + Math.PI / 6;
      const by = Math.sin(angle) * fR;
      const bz = Math.cos(angle) * fR;
      dummy.position.set(xPos + 0.013, by, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      boltInstanced.setMatrixAt(boltIdx++, dummy.matrix);
    }
  });
  boltInstanced.count = boltIdx;
  boltInstanced.computeBoundingSphere();
  permanentHardwareGroup.add(boltInstanced);

  // =========================================================================
  // 2. OUTER METALLIC SHELL: LOWER/REAR HALF + REMOVABLE CUTAWAY HALF
  // =========================================================================
  const shellRoot = new THREE.Group();
  rootGroup.add(shellRoot);

  const cutawayStart = -Math.PI * 0.72;
  const cutawayLength = Math.PI * 0.96;
  const fixedStart = cutawayStart + cutawayLength;
  const fixedLength = Math.PI * 2 - cutawayLength;

  // Lower/Rear Fixed Outer Shell Half
  const lowerShellGroup = new THREE.Group();
  shellRoot.add(lowerShellGroup);

  const lowerOuterGeo = track(
    new THREE.CylinderGeometry(
      shellRadius,
      shellRadius,
      shellLength,
      36,
      1,
      true,
      fixedStart,
      fixedLength
    )
  );
  lowerOuterGeo.rotateZ(-Math.PI / 2);
  lowerOuterGeo.scale(1, ovalY, ovalZ);
  const lowerOuterMesh = new THREE.Mesh(lowerOuterGeo, materials.brushedSteel);
  lowerOuterMesh.castShadow = true;
  lowerShellGroup.add(lowerOuterMesh);

  const lowerInnerGeo = track(
    new THREE.CylinderGeometry(
      shellRadius - 0.018,
      shellRadius - 0.018,
      shellLength,
      36,
      1,
      true,
      fixedStart,
      fixedLength
    )
  );
  lowerInnerGeo.rotateZ(-Math.PI / 2);
  lowerInnerGeo.scale(1, ovalY, ovalZ);
  const lowerInnerMesh = new THREE.Mesh(lowerInnerGeo, materials.heatShieldMetal);
  lowerShellGroup.add(lowerInnerMesh);

  // Cutaway Highlight Edge Bars showing metal wall thickness
  const rimEdgeGeo = track(new THREE.BoxGeometry(shellLength + 0.01, 0.018, 0.02));
  [cutawayStart, fixedStart].forEach((theta) => {
    const wy = -Math.sin(theta) * (shellRadius - 0.009) * ovalY;
    const wz = Math.cos(theta) * (shellRadius - 0.009) * ovalZ;
    const edgeBar = new THREE.Mesh(rimEdgeGeo, materials.cutawayRimMetal);
    edgeBar.position.set(0, wy, wz);
    edgeBar.rotation.x = theta;
    lowerShellGroup.add(edgeBar);
  });

  // End collar rings
  const endRingGeo = track(new THREE.TorusGeometry(shellRadius, 0.014, 10, 36));
  endRingGeo.rotateY(Math.PI / 2);
  endRingGeo.scale(1, ovalY, ovalZ);
  [-shellLength / 2, shellLength / 2].forEach((xPos) => {
    const ring = new THREE.Mesh(endRingGeo, materials.flangeMetal);
    ring.position.x = xPos;
    permanentHardwareGroup.add(ring);
  });

  // Upper/Front Cutaway Shell Half
  const cutawayShellGroup = new THREE.Group();
  shellRoot.add(cutawayShellGroup);

  const upperOuterGeo = track(
    new THREE.CylinderGeometry(
      shellRadius + 0.002,
      shellRadius + 0.002,
      shellLength,
      36,
      1,
      true,
      cutawayStart,
      cutawayLength
    )
  );
  upperOuterGeo.rotateZ(-Math.PI / 2);
  upperOuterGeo.scale(1, ovalY, ovalZ);
  const upperShellMat = materials.brushedSteel.clone();
  const upperOuterMesh = new THREE.Mesh(upperOuterGeo, upperShellMat);
  upperOuterMesh.castShadow = true;
  cutawayShellGroup.add(upperOuterMesh);

  // Heat-shield reinforcement ribs
  const ribGeo = track(
    new THREE.CylinderGeometry(
      shellRadius + 0.012,
      shellRadius + 0.012,
      0.065,
      32,
      1,
      true,
      cutawayStart + 0.06,
      cutawayLength - 0.12
    )
  );
  ribGeo.rotateZ(-Math.PI / 2);
  ribGeo.scale(1, ovalY, ovalZ);
  [-0.34, 0, 0.34].forEach((xPos) => {
    const rib = new THREE.Mesh(ribGeo, materials.heatShieldMetal);
    rib.position.x = xPos;
    cutawayShellGroup.add(rib);
  });

  // Thermal retention mat collar framing the core
  const matCollarGeo = track(
    new THREE.CylinderGeometry(
      shellRadius - 0.025,
      shellRadius - 0.025,
      shellLength - 0.06,
      32,
      1,
      true,
      fixedStart,
      fixedLength
    )
  );
  matCollarGeo.rotateZ(-Math.PI / 2);
  matCollarGeo.scale(1, ovalY, ovalZ);
  const matCollar = new THREE.Mesh(matCollarGeo, materials.thermalMat);
  lowerShellGroup.add(matCollar);

  // =========================================================================
  // 3. ILLUSTRATIVE MULTI-CHANNEL HONEYCOMB CORE (Minh họa cấu tạo)
  // =========================================================================
  const coreGroup = new THREE.Group();
  coreGroup.name = 'IllustrativeHoneycombCore';
  rootGroup.add(coreGroup);

  const coreLength = 1.0;
  const hexRadius = 0.027;
  const hexWallGeo = track(
    new THREE.CylinderGeometry(hexRadius, hexRadius, coreLength, 6, 1, true)
  );
  hexWallGeo.rotateZ(-Math.PI / 2);

  const cellPositions: { y: number; z: number; isFrontUpper: boolean }[] = [];
  const dy = hexRadius * 1.62;
  const dz = hexRadius * Math.sqrt(3) * 1.06;
  const maxRy = (shellRadius - 0.045) * ovalY;
  const maxRz = (shellRadius - 0.045) * ovalZ;

  for (let row = -8; row <= 8; row++) {
    for (let col = -8; col <= 8; col++) {
      const y = row * dy;
      const z = col * dz + (Math.abs(row) % 2 === 1 ? dz * 0.5 : 0);
      const norm = (y * y) / (maxRy * maxRy) + (z * z) / (maxRz * maxRz);
      if (norm <= 0.92) {
        const isFrontUpper = y > 0.015 && z > 0.03;
        cellPositions.push({ y, z, isFrontUpper });
      }
    }
  }

  const honeycombInstanced = new THREE.InstancedMesh(
    hexWallGeo,
    materials.ceramicHoneycomb,
    cellPositions.length
  );
  const cellColor = new THREE.Color();
  cellPositions.forEach((cell, i) => {
    const lenScale = cell.isFrontUpper ? 0.42 : 1.0;
    const xShift = cell.isFrontUpper ? -coreLength * 0.29 : 0;
    dummy.position.set(xShift, cell.y, cell.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(lenScale, 1, 1);
    dummy.updateMatrix();
    honeycombInstanced.setMatrixAt(i, dummy.matrix);

    const shade = 0.92 + ((i * 19) % 13) * 0.01;
    cellColor.setRGB(shade, shade * 0.97, shade * 0.92);
    honeycombInstanced.setColorAt(i, cellColor);
  });
  honeycombInstanced.computeBoundingSphere();
  coreGroup.add(honeycombInstanced);

  const coreGlowGeo = track(
    new THREE.CylinderGeometry(0.18, 0.18, coreLength * 0.9, 24, 1, true)
  );
  coreGlowGeo.rotateZ(-Math.PI / 2);
  coreGlowGeo.scale(1, ovalY, ovalZ);
  const coreGlowMat = new THREE.MeshBasicMaterial({
    color: 0x14b8a6,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const coreGlowMesh = new THREE.Mesh(coreGlowGeo, coreGlowMat);
  coreGroup.add(coreGlowMesh);

  // =========================================================================
  // 4. INTERACTIVE CLICK PROXY & HOVER RING (Layer 1)
  // =========================================================================
  const hitProxyGeo = track(new THREE.BoxGeometry(1.75, 0.72, 0.78));
  const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.name = 'CatalyticConverterHitProxy';
  hitProxy.layers.set(1);
  rootGroup.add(hitProxy);

  const highlightGeo = track(
    new THREE.CylinderGeometry(
      shellRadius + 0.042,
      shellRadius + 0.042,
      shellLength + 0.06,
      36,
      1,
      true
    )
  );
  highlightGeo.rotateZ(-Math.PI / 2);
  highlightGeo.scale(1, ovalY, ovalZ);
  const highlightMesh = new THREE.Mesh(highlightGeo, materials.converterHighlight);
  rootGroup.add(highlightMesh);

  function updateVisualState(params: {
    cutawayProgress: number;
    shellVisibility: number;
    hoverAmount: number;
    processGlow: number;
  }): void {
    const { cutawayProgress, shellVisibility, hoverAmount, processGlow } = params;

    const lowerAlpha = THREE.MathUtils.clamp(shellVisibility, 0, 1);
    lowerShellGroup.visible = lowerAlpha > 0.015;
    materials.heatShieldMetal.opacity = lowerAlpha;
    materials.thermalMat.opacity = lowerAlpha;
    materials.cutawayRimMetal.opacity =
      lowerAlpha * THREE.MathUtils.clamp(cutawayProgress * 1.4, 0.2, 1);

    const upperAlpha = lowerAlpha * (1 - cutawayProgress);
    cutawayShellGroup.visible = upperAlpha > 0.015;
    cutawayShellGroup.position.set(
      0,
      cutawayProgress * 0.42,
      cutawayProgress * 0.26
    );
    cutawayShellGroup.rotation.x = -cutawayProgress * 0.35;

    upperShellMat.opacity = upperAlpha;
    materials.brushedSteel.opacity = lowerAlpha;

    materials.converterHighlight.opacity = hoverAmount * 0.28;
    highlightMesh.visible = hoverAmount > 0.01;

    coreGlowMat.opacity = processGlow * 0.14;
    coreGlowMesh.visible = processGlow > 0.01;
  }

  return {
    rootGroup,
    hitProxy,
    updateVisualState,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      hitProxyMat.dispose();
      coreGlowMat.dispose();
      upperShellMat.dispose();
    },
  };
}
