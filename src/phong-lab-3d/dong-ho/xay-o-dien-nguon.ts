import * as THREE from 'three';
import {
  createContactShadowTexture,
  createPowerStripTopTexture,
} from './van';

export interface StandalonePowerOutletHandles {
  root: THREE.Group;
  stripGroup: THREE.Group;
  stripAnchor: THREE.Object3D;
  socketAnchors: THREE.Object3D[];
  interactables: THREE.Object3D[];
  /**
   * Dây nối dài trắng của ổ (đợt sửa 3): hình học được vẽ lại động trong
   * stepDigitalTimerWorld — từ đầu dây ở ổ nối dài, cuộn dây trên bàn, qua
   * mép bàn xuống ổ điện âm sàn. `cordCoilPoints` là các điểm cuộn dây
   * (hệ cục bộ của stripGroup) để step dùng lại khi vẽ đường dây mới.
   */
  cordMesh: THREE.Mesh;
  cordCoilPoints: THREE.Vector3[];
  /** Toggle visual state of the red master rocker switch */
  setMasterPower: (on: boolean) => void;
  /** Highlight a specific socket (0..2) or hide highlight ring when null */
  setSocketHighlight: (
    socketIndex: number | null,
    mode?: 'ready' | 'snap',
  ) => void;
  /** Retrieve the world position & orientation of socket 0, 1, or 2 */
  getSocketWorldTransform: (
    socketIndex: number,
    outPos: THREE.Vector3,
    outQuat: THREE.Quaternion,
  ) => void;
  dispose: () => void;
}

export interface TimerAcCordHandles {
  root: THREE.Group;
  plugGroup: THREE.Group;
  plugAnchor: THREE.Object3D;
  interactables: THREE.Object3D[];
  /** Place plug in resting unplugged position behind timer */
  updatePlugRest: (grommetLocalPos: THREE.Vector3) => void;
  /** Smoothly animate plug between resting bench spot and a target socket transform (in timer assembly local space) */
  updatePlugToTarget: (
    progress: number,
    targetLocalPos: THREE.Vector3,
    targetLocalQuat: THREE.Quaternion,
    grommetLocalPos: THREE.Vector3,
  ) => void;
  /** Position plug freely during live pointer drag (in timer assembly local space) and dynamically flex the black power cord */
  updatePlugDragged: (
    dragLocalPos: THREE.Vector3,
    grommetLocalPos: THREE.Vector3,
    snapSocketLocal?: { pos: THREE.Vector3; quat: THREE.Quaternion } | null,
  ) => void;
  /** Return current world position of the 2-prong plug */
  getPlugWorldPos: (target: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

/**
 * Builds the standalone Điện Quang 3-outlet 220V extension power strip
 * with coiled white extension cord, centered cleanly at local (0, 0, 0)
 * on y = 0. Đợt sửa 3: bỏ hộp nguồn tường giả trên bàn (hộp đen + phích
 * tường) — dây trắng của ổ nối dài giờ được vẽ động trong
 * stepDigitalTimerWorld, đủ dài để cắm xuống ổ điện âm sàn dưới gầm bàn.
 */
export function buildStandalonePowerOutlet(
  maxAnisotropy: number,
): StandalonePowerOutletHandles {
  const root = new THREE.Group();
  root.name = 'StandalonePowerOutletRoot';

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
  const whiteAbsMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf2f5f9,
      roughness: 0.3,
      metalness: 0.04,
      clearcoat: 0.35,
      clearcoatRoughness: 0.24,
    }),
  );

  const whiteSideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.38,
      metalness: 0.05,
    }),
  );

  const whiteCordMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeef2f7,
      roughness: 0.42,
      metalness: 0.04,
    }),
  );

  const darkSlotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090c10,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0b64c,
      roughness: 0.2,
      metalness: 0.95,
    }),
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce3ec,
      roughness: 0.18,
      metalness: 0.92,
    }),
  );

  const redSwitchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xff2222),
      emissiveIntensity: 1.35,
      roughness: 0.26,
      metalness: 0.05,
    }),
  );

  // (Đợt sửa 3: đã bỏ hộp nguồn tường giả — wallBoxMat/wallLedMat cũ bị xóa.)

  const invisibleHitMat = trackMat(
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  const interactables: THREE.Object3D[] = [];

  // =========================================================================
  // 1. ĐIỆN QUANG 3-OUTLET EXTENSION STRIP (centered at local origin)
  // =========================================================================
  const stripGroup = new THREE.Group();
  // Offset so combined footprint (strip + coiled white cord + wall box) centers around (0, 0, 0)
  stripGroup.position.set(-0.52, 0, 0.72);
  root.add(stripGroup);

  const stripW = 0.64;
  const stripL = 1.88;
  const stripH = 0.24;

  // Ground contact shadow
  const shadowTex = createContactShadowTexture();
  disposables.push(shadowTex);
  const stripShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.25, 2.35)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    ),
  );
  stripShadow.rotation.x = -Math.PI / 2;
  stripShadow.position.set(0, 0.002, 0);
  stripShadow.raycast = () => {};
  stripShadow.userData.nonPickable = true;
  stripGroup.add(stripShadow);

  // Extruded beveled white ABS housing
  const bodyShape = new THREE.Shape();
  const hw = stripW / 2;
  const hl = stripL / 2;
  const cr = 0.048;
  bodyShape.moveTo(-hw + cr, -hl);
  bodyShape.lineTo(hw - cr, -hl);
  bodyShape.quadraticCurveTo(hw, -hl, hw, -hl + cr);
  bodyShape.lineTo(hw, hl - cr);
  bodyShape.quadraticCurveTo(hw, hl, hw - cr, hl);
  bodyShape.lineTo(-hw + cr, hl);
  bodyShape.quadraticCurveTo(-hw, hl, -hw, hl - cr);
  bodyShape.lineTo(-hw, -hl + cr);
  bodyShape.quadraticCurveTo(-hw, -hl, -hw + cr, -hl);

  const stripGeo = trackGeo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: stripH - 0.03,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.016,
      bevelThickness: 0.016,
    }),
  );
  stripGeo.rotateX(-Math.PI / 2);
  stripGeo.translate(0, 0.016, 0);

  const stripMesh = new THREE.Mesh(stripGeo, whiteAbsMat);
  stripMesh.castShadow = true;
  stripMesh.receiveShadow = true;
  stripGroup.add(stripMesh);

  // Mid-height mold parting seam
  const seamLine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(stripW + 0.034, 0.008, stripL + 0.034)),
    whiteSideMat,
  );
  seamLine.position.set(0, stripH * 0.42, 0);
  stripGroup.add(seamLine);

  // Top silkscreen face ("điện quang", OFF/RESET bezel, 3 socket outlines, "250V~ 16A")
  const stripTopTex = createPowerStripTopTexture(maxAnisotropy);
  disposables.push(stripTopTex);

  const topPlate = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(stripW - 0.01, stripL - 0.01)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: stripTopTex,
        roughness: 0.34,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    ),
  );
  topPlate.rotation.x = -Math.PI / 2;
  topPlate.position.set(0, stripH + 0.004, 0);
  topPlate.receiveShadow = true;
  stripGroup.add(topPlate);

  // 3D Black Bezel & Glowing Red Master Rocker Switch
  const switchGroup = new THREE.Group();
  switchGroup.position.set(0, stripH + 0.012, -0.63);
  stripGroup.add(switchGroup);

  const stripSwitchBezel = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.026, 0.145)),
    darkSlotMat,
  );
  switchGroup.add(stripSwitchBezel);

  const stripRedRocker = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.18, 0.042, 0.095)),
    redSwitchMat,
  );
  stripRedRocker.position.set(0, 0.012, 0);
  stripRedRocker.rotation.z = -0.18;
  switchGroup.add(stripRedRocker);

  const switchHit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.24)),
    invisibleHitMat,
  );
  switchHit.position.set(0, 0.03, 0);
  switchHit.userData = {
    powerOutletAction: 'toggleMasterSwitch',
  };
  switchGroup.add(switchHit);
  interactables.push(switchHit);
  switchGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.powerOutletAction = 'toggleMasterSwitch';
    }
  });

  // 3 Raised Beveled Universal Outlets (z = -0.26, +0.18, +0.62)
  const outletZPositions = [-0.26, 0.18, 0.62];
  const padGeo = trackGeo(new THREE.BoxGeometry(0.43, 0.018, 0.3));
  const slotFlatGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.022, 0.095));
  const slotRoundGeo = trackGeo(
    new THREE.CylinderGeometry(0.03, 0.03, 0.022, 14),
  );
  const innerBrassGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.012, 0.05));
  const socketHitGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.14, 0.38));

  const socketAnchors: THREE.Object3D[] = [];

  for (let i = 0; i < outletZPositions.length; i++) {
    const oz = outletZPositions[i];
    const sockGroup = new THREE.Group();
    sockGroup.position.set(0, stripH, oz);
    stripGroup.add(sockGroup);

    const pad = new THREE.Mesh(padGeo, whiteAbsMat);
    pad.position.set(0, 0.008, 0);
    sockGroup.add(pad);

    for (const side of [-1, 1]) {
      const sx = side * 0.105;

      const flatSlot = new THREE.Mesh(slotFlatGeo, darkSlotMat);
      flatSlot.position.set(sx - side * 0.012, 0.012, 0);
      sockGroup.add(flatSlot);

      const roundSlot = new THREE.Mesh(slotRoundGeo, darkSlotMat);
      roundSlot.position.set(sx + side * 0.018, 0.012, 0);
      sockGroup.add(roundSlot);

      const brassClip = new THREE.Mesh(innerBrassGeo, brassMat);
      brassClip.position.set(sx, 0.008, 0);
      sockGroup.add(brassClip);
    }

    const sockAnchor = new THREE.Object3D();
    sockAnchor.position.set(0, 0.018, 0);
    sockGroup.add(sockAnchor);
    socketAnchors.push(sockAnchor);

    const sockHit = new THREE.Mesh(socketHitGeo, invisibleHitMat);
    sockHit.position.set(0, 0.04, 0);
    sockHit.userData = {
      powerOutletAction: 'clickSocket',
      socketIndex: i,
    };
    sockGroup.add(sockHit);
    interactables.push(sockHit);
    sockGroup.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.userData.powerOutletAction = 'clickSocket';
        child.userData.socketIndex = i;
      }
    });
  }

  // Two center recessed mounting holes + chrome bottom screw
  const mountHoleGeo = trackGeo(
    new THREE.CylinderGeometry(0.022, 0.022, 0.02, 14),
  );
  for (const hz of [-0.04, 0.4]) {
    const hole = new THREE.Mesh(mountHoleGeo, darkSlotMat);
    hole.position.set(0, stripH + 0.005, hz);
    stripGroup.add(hole);
  }

  const bottomScrew = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 16)),
    chromeMat,
  );
  bottomScrew.position.set(0, stripH + 0.006, 0.84);
  stripGroup.add(bottomScrew);

  // =========================================================================
  // 2. ĐIỆN QUANG WHITE EXTENSION CORD (đợt sửa 3: chỉ còn phần cuộn dây
  // trên bàn; đoạn đuôi xuống ổ âm sàn do stepDigitalTimerWorld vẽ động
  // để dây luôn đủ dài tới ổ dù kéo ổ nối dài đi chỗ khác trên bàn)
  // =========================================================================
  const stripCordGrommet = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.044, 0.056, 0.14, 14)).rotateX(
      Math.PI / 2,
    ),
    whiteSideMat,
  );
  stripCordGrommet.position.set(0, 0.09, -hl - 0.05);
  stripGroup.add(stripCordGrommet);

  const whiteCordCoilPoints: THREE.Vector3[] = [
    new THREE.Vector3(0.0, 0.085, -hl - 0.09),
    new THREE.Vector3(0.32, 0.038, -hl - 0.42),
    // Loop 1 (outer oval beside strip)
    new THREE.Vector3(0.84, 0.038, -hl - 0.22),
    new THREE.Vector3(0.98, 0.038, -hl + 0.52),
    new THREE.Vector3(0.68, 0.038, -hl + 1.05),
    new THREE.Vector3(0.45, 0.044, -hl + 0.42),
    new THREE.Vector3(0.56, 0.042, -hl - 0.38),
    // Loop 2 (slightly stacked coil layer)
    new THREE.Vector3(0.92, 0.068, -hl - 0.12),
    new THREE.Vector3(1.06, 0.068, -hl + 0.58),
    new THREE.Vector3(0.74, 0.068, -hl + 1.12),
    new THREE.Vector3(0.54, 0.072, -hl + 0.34),
  ];

  const whiteExtensionCurve = new THREE.CatmullRomCurve3(whiteCordCoilPoints);
  const whiteCordMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(whiteExtensionCurve, 96, 0.035, 12, false)),
    whiteCordMat,
  );
  whiteCordMesh.castShadow = true;
  stripGroup.add(whiteCordMesh);

  // Target Snap Highlight Ring on the 3 Điện Quang outlets
  const plugRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 1.25,
      roughness: 0.25,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const targetSocketRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.18, 0.22, 32)).rotateX(-Math.PI / 2),
    plugRingMat,
  );
  targetSocketRing.position.set(0, stripH + 0.024, outletZPositions[1]);
  targetSocketRing.visible = false;
  targetSocketRing.raycast = () => {};
  stripGroup.add(targetSocketRing);

  // Label anchor above Điện Quang strip
  const stripAnchor = new THREE.Object3D();
  stripAnchor.position.set(0, stripH + 0.36, 0.18);
  stripGroup.add(stripAnchor);

  const setMasterPower = (on: boolean) => {
    stripRedRocker.rotation.z = on ? -0.18 : 0.18;
    redSwitchMat.emissiveIntensity = on ? 1.35 : 0.04;
  };

  const setSocketHighlight = (
    socketIndex: number | null,
    mode: 'ready' | 'snap' = 'ready',
  ) => {
    if (socketIndex === null || socketIndex < 0 || socketIndex > 2) {
      targetSocketRing.visible = false;
      return;
    }
    targetSocketRing.visible = true;
    targetSocketRing.position.z = outletZPositions[socketIndex];
    const hex = mode === 'snap' ? 0x22c55e : 0x38bdf8;
    plugRingMat.color.setHex(hex);
    plugRingMat.emissive.setHex(hex);
    plugRingMat.opacity = mode === 'snap' ? 1.0 : 0.78;
  };

  const getSocketWorldTransform = (
    socketIndex: number,
    outPos: THREE.Vector3,
    outQuat: THREE.Quaternion,
  ) => {
    const idx = THREE.MathUtils.clamp(socketIndex, 0, socketAnchors.length - 1);
    root.updateWorldMatrix(true, true);
    socketAnchors[idx].getWorldPosition(outPos);
    stripGroup.getWorldQuaternion(outQuat);
  };

  return {
    root,
    stripGroup,
    stripAnchor,
    socketAnchors,
    interactables,
    cordMesh: whiteCordMesh,
    cordCoilPoints: whiteCordCoilPoints,
    setMasterPower,
    setSocketHighlight,
    getSocketWorldTransform,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Builds the digital timer's attached 2-prong brass-blade AC plug + dynamic flexible black power cord.
 * Lives inside the digital timer's assemblyRoot local space and can plug into any separate
 * StandalonePowerOutlet placed anywhere on the lab bench.
 */
export function buildTimerAcCordAndPlug(): TimerAcCordHandles {
  const root = new THREE.Group();
  root.name = 'TimerAcCordAndPlug';

  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const darkSlotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090c10,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );

  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0b64c,
      roughness: 0.2,
      metalness: 0.95,
    }),
  );

  const plugBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b5360,
      roughness: 0.45,
      metalness: 0.1,
    }),
  );

  const plugGripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x353b45,
      roughness: 0.65,
      metalness: 0.06,
    }),
  );

  const cordBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x343d4b,
      roughness: 0.42,
      metalness: 0.16,
    }),
  );

  const invisibleHitMat = trackMat(
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  const interactables: THREE.Object3D[] = [];

  // =========================================================================
  // 1. DRAGGABLE 2-PRONG FLAT BRASS-BLADE AC PLUG (with ribbed strain-relief boot)
  // =========================================================================
  const plugGroup = new THREE.Group();
  root.add(plugGroup);

  const prongGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.23, 0.076));
  const prongHoleGeo = trackGeo(
    new THREE.CylinderGeometry(0.013, 0.013, 0.028, 10),
  ).rotateZ(Math.PI / 2);

  for (const side of [-1, 1]) {
    const px = side * 0.105;
    const prong = new THREE.Mesh(prongGeo, brassMat);
    prong.position.set(px, -0.105, 0);
    prong.castShadow = true;
    plugGroup.add(prong);

    const hole = new THREE.Mesh(prongHoleGeo, darkSlotMat);
    hole.position.set(px, -0.165, 0);
    plugGroup.add(hole);
  }

  const plugBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.38, 0.18, 0.24)),
    plugBodyMat,
  );
  plugBase.position.set(0, 0.09, 0);
  plugBase.castShadow = true;
  plugGroup.add(plugBase);

  const flange = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.045, 0.27)),
    plugGripMat,
  );
  flange.position.set(0, 0.185, 0);
  flange.castShadow = true;
  plugGroup.add(flange);

  const bootCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.05, 0.098, 0.35, 18)),
    plugBodyMat,
  );
  bootCore.position.set(0, 0.365, 0);
  bootCore.castShadow = true;
  plugGroup.add(bootCore);

  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const rad = THREE.MathUtils.lerp(0.104, 0.058, t);
    const ribY = 0.225 + t * 0.275;
    const rib = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(rad, 0.011, 8, 18)).rotateX(Math.PI / 2),
      plugGripMat,
    );
    rib.position.set(0, ribY, 0);
    plugGroup.add(rib);
  }

  const plugCordTail = new THREE.Object3D();
  plugCordTail.position.set(0, 0.53, 0);
  plugGroup.add(plugCordTail);

  const plugAnchor = new THREE.Object3D();
  plugAnchor.position.set(0, 0.65, 0);
  plugGroup.add(plugAnchor);

  const plugHit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.58, 0.94, 0.54)),
    invisibleHitMat,
  );
  plugHit.position.set(0, 0.22, 0);
  plugHit.userData = {
    action: 'dragAcPlug',
    digitalTimerAction: 'dragAcPlug',
    partId: '4',
  };
  plugGroup.add(plugHit);
  interactables.unshift(plugHit);
  plugGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.digitalTimerAction = 'dragAcPlug';
      child.userData.partId = '4';
    }
  });

  // =========================================================================
  // 2. DYNAMIC FLEXIBLE BLACK AC POWER CORD (in timer assembly local space)
  // =========================================================================
  const cordGroup = new THREE.Group();
  root.add(cordGroup);

  let currentCordGeo: THREE.BufferGeometry | null = null;
  let cordMesh: THREE.Mesh | null = null;

  // Natural unplugged resting position coiled neatly behind the timer
  const unpluggedLocalPos = new THREE.Vector3(0.45, 0.16, -2.15);
  const unpluggedLocalQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(0.14, 0.22, -1.28),
  );

  const TARGET_BLACK_CORD_LEN = 4.2;

  const _tmpTailLocal = new THREE.Vector3();
  const _tmpTailDir = new THREE.Vector3();
  const _tmpDragQuat = new THREE.Quaternion();
  const _lastTail = new THREE.Vector3(999, 999, 999);
  const _lastGrom = new THREE.Vector3(999, 999, 999);

  const rebuildCord = (grommetLocalPos: THREE.Vector3) => {
    _tmpTailLocal
      .copy(plugCordTail.position)
      .applyQuaternion(plugGroup.quaternion)
      .add(plugGroup.position);

    if (
      _tmpTailLocal.distanceToSquared(_lastTail) < 0.00002 &&
      grommetLocalPos.distanceToSquared(_lastGrom) < 0.00002 &&
      cordMesh
    ) {
      return;
    }
    _lastTail.copy(_tmpTailLocal);
    _lastGrom.copy(grommetLocalPos);

    _tmpTailDir.set(0, 1, 0).applyQuaternion(plugGroup.quaternion);

    const p0 = grommetLocalPos.clone();
    const p1 = p0.clone().add(new THREE.Vector3(0.02, -0.14, -0.42));
    p1.y = Math.max(0.044, p1.y);

    const pPreTail = _tmpTailLocal.clone().addScaledVector(_tmpTailDir, 0.28);
    pPreTail.y = Math.max(0.046, pPreTail.y);

    const chordDist = p1.distanceTo(pPreTail);
    const slackAmount = Math.max(
      0.06,
      (TARGET_BLACK_CORD_LEN - chordDist - 0.85) * 0.52,
    );
    const bowFactor = THREE.MathUtils.clamp(1 - (chordDist - 3.0) / 5.0, 0.15, 1.0);

    const dirX = pPreTail.x - p1.x;
    const dirZ = pPreTail.z - p1.z;
    const lenXZ = Math.max(0.001, Math.hypot(dirX, dirZ));
    const perpX = dirZ / lenXZ;
    const perpZ = -dirX / lenXZ;

    const mid1 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, pPreTail.x, 0.3) +
        (perpX * slackAmount * 0.95 - 0.16) * bowFactor,
      0.042,
      THREE.MathUtils.lerp(p1.z, pPreTail.z, 0.3) +
        (perpZ * slackAmount * 0.95 - 0.34) * bowFactor,
    );
    const mid2 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, pPreTail.x, 0.66) +
        (-perpX * slackAmount * 0.55 + 0.12) * bowFactor,
      0.042,
      THREE.MathUtils.lerp(p1.z, pPreTail.z, 0.66) +
        (-perpZ * slackAmount * 0.55 - 0.36) * bowFactor,
    );

    const curve = new THREE.CatmullRomCurve3([
      p0,
      p1,
      mid1,
      mid2,
      pPreTail,
      _tmpTailLocal.clone(),
    ]);
    const newGeo = new THREE.TubeGeometry(curve, 64, 0.036, 12, false);

    if (cordMesh) {
      cordMesh.geometry = newGeo;
      if (currentCordGeo) currentCordGeo.dispose();
    } else {
      cordMesh = new THREE.Mesh(newGeo, cordBlackMat);
      cordMesh.castShadow = true;
      cordMesh.userData.digitalTimerAction = 'dragAcPlug';
      cordMesh.userData.partId = '4';
      cordGroup.add(cordMesh);
    }
    currentCordGeo = newGeo;
  };

  const updatePlugRest = (grommetLocalPos: THREE.Vector3) => {
    plugGroup.position.copy(unpluggedLocalPos);
    plugGroup.quaternion.copy(unpluggedLocalQuat);
    rebuildCord(grommetLocalPos);
  };

  const updatePlugToTarget = (
    progress: number,
    targetLocalPos: THREE.Vector3,
    targetLocalQuat: THREE.Quaternion,
    grommetLocalPos: THREE.Vector3,
  ) => {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const arcLift = Math.sin(p * Math.PI) * 0.42;
    plugGroup.position.lerpVectors(unpluggedLocalPos, targetLocalPos, p);
    plugGroup.position.y += arcLift;
    plugGroup.quaternion.slerpQuaternions(
      unpluggedLocalQuat,
      targetLocalQuat,
      p,
    );
    rebuildCord(grommetLocalPos);
  };

  const updatePlugDragged = (
    dragLocalPos: THREE.Vector3,
    grommetLocalPos: THREE.Vector3,
    snapSocketLocal?: { pos: THREE.Vector3; quat: THREE.Quaternion } | null,
  ) => {
    // Allow comfortable ~70cm reach in world space (9.4 model units) so user can place the separate outlet freely
    const maxStretch = 9.4;
    let targetX = dragLocalPos.x;
    let targetZ = dragLocalPos.z;

    // Keep plug outside the timer's own rectangular chassis footprint
    if (Math.abs(targetX) < 1.62 && targetZ > -1.08 && targetZ < 1.12) {
      targetZ = -1.12;
    }

    const relX = targetX - grommetLocalPos.x;
    const relZ = targetZ - grommetLocalPos.z;
    const dist = Math.hypot(relX, relZ);
    if (dist > maxStretch) {
      targetX = grommetLocalPos.x + (relX / dist) * maxStretch;
      targetZ = grommetLocalPos.z + (relZ / dist) * maxStretch;
    }

    if (snapSocketLocal) {
      plugGroup.position.set(
        THREE.MathUtils.lerp(targetX, snapSocketLocal.pos.x, 0.58),
        snapSocketLocal.pos.y + 0.26,
        THREE.MathUtils.lerp(targetZ, snapSocketLocal.pos.z, 0.58),
      );
      plugGroup.quaternion.slerp(snapSocketLocal.quat, 0.38);
    } else {
      plugGroup.position.set(targetX, 0.44, targetZ);
      _tmpDragQuat.setFromEuler(new THREE.Euler(0.16, 0.24, -0.35));
      plugGroup.quaternion.slerp(_tmpDragQuat, 0.28);
    }

    rebuildCord(grommetLocalPos);
  };

  const getPlugWorldPos = (target: THREE.Vector3) => {
    plugGroup.getWorldPosition(target);
    return target;
  };

  return {
    root,
    plugGroup,
    plugAnchor,
    interactables,
    updatePlugRest,
    updatePlugToTarget,
    updatePlugDragged,
    getPlugWorldPos,
    dispose: () => {
      if (currentCordGeo) currentCordGeo.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
