import * as THREE from 'three';
import { LAB_STAND_DIM } from './cau-hinh';
import { createContactShadowTexture } from './van';

export interface HangSlotInfo {
  index: number;
  ringCenter: THREE.Vector3;
  hangPoint: THREE.Vector3;
  innerGlowMesh: THREE.Mesh;
  outerGlowMesh: THREE.Mesh;
  innerGlowMat: THREE.MeshBasicMaterial;
  outerGlowMat: THREE.MeshBasicMaterial;
}

export interface LabStandAssembly {
  group: THREE.Group;
  slots: HangSlotInfo[];
  updateRingHighlights: (
    isDraggingBody: boolean,
    snapCandidateSlot: number | null,
    occupiedSlots: Set<number>,
    elapsedSec: number,
  ) => void;
  dispose: () => void;
}

function createRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hd = d / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return s;
}

/**
 * Builds the multi-part matte-black powder-coated retort stand (#1E293B) with:
 * - Heavy beveled 15 x 22 cm rectangular base + rubber feet + subtle contact shadow at y = 0
 * - 48.6 cm tall vertical pole + socket flange + locking hex nut
 * - Bosshead clamp ("khớp nối con bọ") with dual T-handle thumbscrews
 * - Horizontal steel crossbar with 3 aligned eyelet hanging rings
 * - Emerald-teal glow highlight halos around empty hanging rings while dragging a dynamometer
 */
export function createLabStand(): LabStandAssembly {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const matteBlackMat = new THREE.MeshStandardMaterial({
    color: 0x243044,
    metalness: 0.42,
    roughness: 0.48,
    envMapIntensity: 1.25,
  });
  const darkCastMat = new THREE.MeshStandardMaterial({
    color: 0x161f2e,
    metalness: 0.48,
    roughness: 0.42,
    envMapIntensity: 1.3,
  });
  const steelHardwareMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ee,
    metalness: 0.94,
    roughness: 0.18,
    envMapIntensity: 1.55,
  });
  const rubberFootMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    metalness: 0.05,
    roughness: 0.88,
  });
  disposables.push(matteBlackMat, darkCastMat, steelHardwareMat, rubberFootMat);

  const { POLE_X, POLE_Z, BASE_W, BASE_D, BASE_H, POLE_HEIGHT, CLAMP_Y } = LAB_STAND_DIM;

  // Soft contact shadow directly under the retort stand rectangular base
  const contactTex = createContactShadowTexture();
  const baseShadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const baseShadowGeo = new THREE.PlaneGeometry(BASE_W + 0.55, BASE_D + 0.55);
  baseShadowGeo.rotateX(-Math.PI / 2);
  const baseShadowMesh = new THREE.Mesh(baseShadowGeo, baseShadowMat);
  baseShadowMesh.position.set(POLE_X, 0.004, POLE_Z);
  baseShadowMesh.raycast = () => {};
  group.add(baseShadowMesh);
  disposables.push(contactTex, baseShadowMat, baseShadowGeo);

  const standGroup = new THREE.Group();
  group.add(standGroup);

  // Four low-profile rubber feet sitting flush at y = 0
  const footGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.018, 20);
  const footOffsets: Array<[number, number]> = [
    [-BASE_W / 2 + 0.22, -BASE_D / 2 + 0.24],
    [BASE_W / 2 - 0.22, -BASE_D / 2 + 0.24],
    [-BASE_W / 2 + 0.22, BASE_D / 2 - 0.24],
    [BASE_W / 2 - 0.22, BASE_D / 2 - 0.24],
  ];
  for (const [fx, fz] of footOffsets) {
    const foot = new THREE.Mesh(footGeo, rubberFootMat);
    foot.position.set(POLE_X + fx, 0.009, POLE_Z + fz);
    standGroup.add(foot);
  }
  disposables.push(footGeo);

  // Heavy beveled rectangular base plate (15 x 22 cm)
  const baseShape = createRoundedRectShape(BASE_W, BASE_D, 0.08);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: BASE_H - 0.024,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 3,
  });
  baseGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, matteBlackMat);
  baseMesh.position.set(POLE_X, 0.018 + 0.012, POLE_Z);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  standGroup.add(baseMesh);
  disposables.push(baseGeo);

  // Socket flange & locking hex nut
  const socketGeo = new THREE.CylinderGeometry(0.115, 0.145, 0.11, 28);
  const socketMesh = new THREE.Mesh(socketGeo, darkCastMat);
  socketMesh.position.set(POLE_X, BASE_H + 0.055, POLE_Z);
  socketMesh.castShadow = true;
  socketMesh.receiveShadow = true;
  standGroup.add(socketMesh);
  disposables.push(socketGeo);

  const lockNutGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.045, 6);
  const lockNutMesh = new THREE.Mesh(lockNutGeo, steelHardwareMat);
  lockNutMesh.position.set(POLE_X, BASE_H + 0.125, POLE_Z);
  lockNutMesh.castShadow = true;
  standGroup.add(lockNutMesh);
  disposables.push(lockNutGeo);

  // Tall vertical stand pole (~48.6 cm) + rounded end cap
  const poleRadius = 0.052;
  const poleGeo = new THREE.CylinderGeometry(poleRadius, poleRadius, POLE_HEIGHT, 28);
  const poleMesh = new THREE.Mesh(poleGeo, matteBlackMat);
  poleMesh.position.set(POLE_X, BASE_H + POLE_HEIGHT / 2, POLE_Z);
  poleMesh.castShadow = true;
  poleMesh.receiveShadow = true;
  standGroup.add(poleMesh);
  disposables.push(poleGeo);

  const poleCapGeo = new THREE.SphereGeometry(poleRadius * 1.02, 20, 14);
  const poleCapMesh = new THREE.Mesh(poleCapGeo, darkCastMat);
  poleCapMesh.position.set(POLE_X, BASE_H + POLE_HEIGHT, POLE_Z);
  standGroup.add(poleCapMesh);
  disposables.push(poleCapGeo);

  // Bosshead clamp ("khớp nối con bọ") with dual T-handle thumbscrews
  const clampGroup = new THREE.Group();
  clampGroup.position.set(POLE_X, CLAMP_Y, POLE_Z);
  standGroup.add(clampGroup);

  const clampBodyGeo = new THREE.BoxGeometry(0.21, 0.22, 0.28);
  const clampBodyMesh = new THREE.Mesh(clampBodyGeo, darkCastMat);
  clampBodyMesh.position.set(0, 0, 0.05);
  clampBodyMesh.castShadow = true;
  clampBodyMesh.receiveShadow = true;
  clampGroup.add(clampBodyMesh);
  disposables.push(clampBodyGeo);

  const buildThumbscrew = (
    shaftLen: number,
    rotAxis: 'x' | 'z' | 'y',
    rotAngle: number,
    pos: [number, number, number],
  ) => {
    const screwGrp = new THREE.Group();
    screwGrp.position.set(...pos);
    if (rotAxis === 'x') screwGrp.rotation.x = rotAngle;
    else if (rotAxis === 'z') screwGrp.rotation.z = rotAngle;
    else screwGrp.rotation.y = rotAngle;

    const shaftGeo = new THREE.CylinderGeometry(0.019, 0.019, shaftLen, 16);
    const shaftMesh = new THREE.Mesh(shaftGeo, steelHardwareMat);
    shaftMesh.position.y = shaftLen / 2;
    screwGrp.add(shaftMesh);

    const knobGeo = new THREE.CylinderGeometry(0.048, 0.044, 0.065, 16);
    const knobMesh = new THREE.Mesh(knobGeo, matteBlackMat);
    knobMesh.position.y = shaftLen + 0.025;
    knobMesh.castShadow = true;
    screwGrp.add(knobMesh);

    const wingGeo = new THREE.BoxGeometry(0.145, 0.032, 0.032);
    const wingMesh = new THREE.Mesh(wingGeo, darkCastMat);
    wingMesh.position.y = shaftLen + 0.042;
    wingMesh.castShadow = true;
    screwGrp.add(wingMesh);

    disposables.push(shaftGeo, knobGeo, wingGeo);
    clampGroup.add(screwGrp);
  };

  buildThumbscrew(0.14, 'z', Math.PI / 2, [-0.09, 0, 0]);
  buildThumbscrew(0.12, 'x', 0, [0, 0.095, 0.1]);

  // Horizontal steel crossbar across the 3 hang stations
  const barLen = LAB_STAND_DIM.CROSSBAR_END_X - LAB_STAND_DIM.CROSSBAR_START_X;
  const barCenterX = (LAB_STAND_DIM.CROSSBAR_START_X + LAB_STAND_DIM.CROSSBAR_END_X) / 2;
  const barRadius = 0.04;
  const barGeo = new THREE.CylinderGeometry(barRadius, barRadius, barLen, 24);
  barGeo.rotateZ(Math.PI / 2);
  const barMesh = new THREE.Mesh(barGeo, matteBlackMat);
  barMesh.position.set(barCenterX, CLAMP_Y, LAB_STAND_DIM.CROSSBAR_Z);
  barMesh.castShadow = true;
  barMesh.receiveShadow = true;
  standGroup.add(barMesh);
  disposables.push(barGeo);

  const barCapGeo = new THREE.SphereGeometry(barRadius * 1.03, 16, 12);
  const barCapLeft = new THREE.Mesh(barCapGeo, darkCastMat);
  barCapLeft.position.set(LAB_STAND_DIM.CROSSBAR_START_X, CLAMP_Y, LAB_STAND_DIM.CROSSBAR_Z);
  const barCapRight = new THREE.Mesh(barCapGeo, darkCastMat);
  barCapRight.position.set(LAB_STAND_DIM.CROSSBAR_END_X, CLAMP_Y, LAB_STAND_DIM.CROSSBAR_Z);
  standGroup.add(barCapLeft, barCapRight);
  disposables.push(barCapGeo);

  // Three aligned eyelet hanging rings + emerald-teal glow highlight halos
  const collarGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.095, 22);
  collarGeo.rotateZ(Math.PI / 2);
  const stemGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.06, 14);
  const eyeletGeo = new THREE.TorusGeometry(0.052, 0.013, 14, 32);
  eyeletGeo.rotateY(Math.PI / 2);

  const innerGlowGeo = new THREE.TorusGeometry(0.092, 0.014, 14, 36);
  const outerGlowGeo = new THREE.TorusGeometry(0.128, 0.008, 12, 36);
  disposables.push(collarGeo, stemGeo, eyeletGeo, innerGlowGeo, outerGlowGeo);

  const slots: HangSlotInfo[] = [];
  LAB_STAND_DIM.HANG_SLOTS_X.forEach((slotX, idx) => {
    const z = LAB_STAND_DIM.CROSSBAR_Z;

    const collarMesh = new THREE.Mesh(collarGeo, darkCastMat);
    collarMesh.position.set(slotX, CLAMP_Y, z);
    collarMesh.castShadow = true;
    standGroup.add(collarMesh);

    const stemMesh = new THREE.Mesh(stemGeo, steelHardwareMat);
    stemMesh.position.set(slotX, CLAMP_Y - 0.068, z);
    standGroup.add(stemMesh);

    const eyeletMesh = new THREE.Mesh(eyeletGeo, steelHardwareMat);
    eyeletMesh.position.set(slotX, LAB_STAND_DIM.RING_CENTER_Y, z);
    eyeletMesh.castShadow = true;
    standGroup.add(eyeletMesh);

    const innerGlowMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const innerGlowMesh = new THREE.Mesh(innerGlowGeo, innerGlowMat);
    innerGlowMesh.position.set(slotX, LAB_STAND_DIM.RING_CENTER_Y, z);
    innerGlowMesh.visible = false;
    innerGlowMesh.renderOrder = 14;
    innerGlowMesh.raycast = () => {};
    standGroup.add(innerGlowMesh);

    const outerGlowMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const outerGlowMesh = new THREE.Mesh(outerGlowGeo, outerGlowMat);
    outerGlowMesh.position.set(slotX, LAB_STAND_DIM.RING_CENTER_Y, z);
    outerGlowMesh.visible = false;
    outerGlowMesh.renderOrder = 13;
    outerGlowMesh.raycast = () => {};
    standGroup.add(outerGlowMesh);

    disposables.push(innerGlowMat, outerGlowMat);

    slots.push({
      index: idx,
      ringCenter: new THREE.Vector3(slotX, LAB_STAND_DIM.RING_CENTER_Y, z),
      hangPoint: new THREE.Vector3(slotX, LAB_STAND_DIM.RING_HANG_Y, z),
      innerGlowMesh,
      outerGlowMesh,
      innerGlowMat,
      outerGlowMat,
    });
  });

  const updateRingHighlights = (
    isDraggingBody: boolean,
    snapCandidateSlot: number | null,
    occupiedSlots: Set<number>,
    elapsedSec: number,
  ) => {
    const gentleWave = 0.5 + 0.5 * Math.sin(elapsedSec * 5.2);
    for (const slot of slots) {
      const isEmpty = !occupiedSlots.has(slot.index);
      const show = isDraggingBody && isEmpty;
      slot.innerGlowMesh.visible = show;
      slot.outerGlowMesh.visible = show;
      if (!show) continue;

      const isTarget = snapCandidateSlot === slot.index;
      if (isTarget) {
        slot.innerGlowMat.color.setHex(0x10b981);
        slot.innerGlowMat.opacity = 0.96;
        const sc = 1.18 + gentleWave * 0.1;
        slot.innerGlowMesh.scale.setScalar(sc);

        slot.outerGlowMat.color.setHex(0x34d399);
        slot.outerGlowMat.opacity = 0.65;
        slot.outerGlowMesh.scale.setScalar(1.25 + gentleWave * 0.16);
      } else {
        slot.innerGlowMat.color.setHex(0x14b8a6);
        slot.innerGlowMat.opacity = 0.62 + gentleWave * 0.24;
        slot.innerGlowMesh.scale.setScalar(0.98 + gentleWave * 0.06);

        slot.outerGlowMat.color.setHex(0x2dd4bf);
        slot.outerGlowMat.opacity = 0.28 + gentleWave * 0.18;
        slot.outerGlowMesh.scale.setScalar(1.02 + gentleWave * 0.1);
      }
    }
  };

  return {
    group,
    slots,
    updateRingHighlights,
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
