import * as THREE from 'three';

export interface AlarmClockRig {
  group: THREE.Group;
  leftBellGroup: THREE.Group;
  rightBellGroup: THREE.Group;
  leftHammerPivot: THREE.Group;
  rightHammerPivot: THREE.Group;
  centerClapperPivot: THREE.Group;
  secondHandPivot: THREE.Group;
  minuteHandPivot: THREE.Group;
  hourHandPivot: THREE.Group;
  bellCenterLocal: THREE.Vector3;
}

/**
 * Builds a detailed, realistic twin-bell mechanical alarm clock for the physics experiment.
 * Includes cylindrical enameled casing, stepped chrome bezel, procedural dial, watch crystal,
 * moving hands, twin hollow chrome bells, dual animated hammers + central striker, brass finials,
 * arched carrying handle, angled ball feet, and rear winding keys.
 * Bottom of feet rests cleanly at local y = 0.
 */
export function buildAlarmClock(dialTexture: THREE.CanvasTexture): AlarmClockRig {
  const group = new THREE.Group();
  group.name = 'AlarmClockAssembly';

  // PBR materials with clear contrast in roughness/metalness
  const casePaintMat = new THREE.MeshPhysicalMaterial({
    color: 0x9f2222, // Classic crimson-enamel laboratory alarm clock housing
    metalness: 0.25,
    roughness: 0.28,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6ecf2,
    metalness: 0.94,
    roughness: 0.12,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a442,
    metalness: 0.92,
    roughness: 0.2,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.38,
  });

  const dialMat = new THREE.MeshStandardMaterial({
    map: dialTexture,
    roughness: 0.62,
    metalness: 0.02,
  });

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.04,
    transparent: true,
    opacity: 0.22,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const bodyCenterY = 0.84;
  const bodyRadius = 0.64;
  const bodyDepth = 0.38;

  // 1. Two angled chrome legs with brass ball feet touching local y = 0
  for (const side of [-1, 1]) {
    const legGroup = new THREE.Group();
    const legStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.072, 0.34, 18),
      chromeMat,
    );
    legStem.position.set(side * 0.42, 0.18, 0);
    legStem.rotation.z = side * 0.46;
    legStem.castShadow = true;
    legGroup.add(legStem);

    const ballFoot = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 18, 14),
      brassMat,
    );
    ballFoot.position.set(side * 0.50, 0.082, 0);
    ballFoot.castShadow = true;
    legGroup.add(ballFoot);
    group.add(legGroup);
  }

  // 2. Main cylindrical enameled metal clock housing
  const bodyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(bodyRadius, bodyRadius, bodyDepth, 48),
    casePaintMat,
  );
  bodyMesh.rotation.x = Math.PI / 2;
  bodyMesh.position.y = bodyCenterY;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Back chrome cap plate
  const backCap = new THREE.Mesh(
    new THREE.CylinderGeometry(bodyRadius * 0.96, bodyRadius * 0.98, 0.05, 42),
    chromeMat,
  );
  backCap.rotation.x = Math.PI / 2;
  backCap.position.set(0, bodyCenterY, -bodyDepth / 2 - 0.01);
  group.add(backCap);

  // 3. Stepped chrome front bezel ring
  const bezelMesh = new THREE.Mesh(
    new THREE.TorusGeometry(bodyRadius * 0.98, 0.052, 18, 56),
    chromeMat,
  );
  bezelMesh.position.set(0, bodyCenterY, bodyDepth / 2);
  bezelMesh.castShadow = true;
  group.add(bezelMesh);

  // 4. Recessed clock dial face
  const dialMesh = new THREE.Mesh(
    new THREE.CircleGeometry(bodyRadius * 0.93, 48),
    dialMat,
  );
  dialMesh.position.set(0, bodyCenterY, bodyDepth / 2 + 0.006);
  group.add(dialMesh);

  // 5. Clock hands (hour, minute, sweeping red second hand)
  const hourHandPivot = new THREE.Group();
  hourHandPivot.position.set(0, bodyCenterY, bodyDepth / 2 + 0.02);
  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, 0.30, 0.012),
    darkMetalMat,
  );
  hourHand.position.y = 0.11;
  hourHandPivot.add(hourHand);
  hourHandPivot.rotation.z = -Math.PI * 0.42; // ~10:10 aesthetic
  group.add(hourHandPivot);

  const minuteHandPivot = new THREE.Group();
  minuteHandPivot.position.set(0, bodyCenterY, bodyDepth / 2 + 0.032);
  const minuteHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.44, 0.01),
    darkMetalMat,
  );
  minuteHand.position.y = 0.18;
  minuteHandPivot.add(minuteHand);
  minuteHandPivot.rotation.z = Math.PI * 0.28;
  group.add(minuteHandPivot);

  const secondHandPivot = new THREE.Group();
  secondHandPivot.position.set(0, bodyCenterY, bodyDepth / 2 + 0.044);
  const secondHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.48, 0.008),
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      metalness: 0.2,
      roughness: 0.35,
    }),
  );
  secondHand.position.y = 0.17;
  secondHandPivot.add(secondHand);
  group.add(secondHandPivot);

  // Center brass hand cap
  const centerPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.042, 0.045, 16),
    brassMat,
  );
  centerPin.rotation.x = Math.PI / 2;
  centerPin.position.set(0, bodyCenterY, bodyDepth / 2 + 0.034);
  group.add(centerPin);

  // Watch crystal glass front
  const crystalMesh = new THREE.Mesh(
    new THREE.SphereGeometry(
      bodyRadius * 0.94,
      36,
      16,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.22,
    ),
    crystalMat,
  );
  crystalMesh.rotation.x = Math.PI / 2;
  crystalMesh.scale.set(1, 0.35, 1);
  crystalMesh.position.set(0, bodyCenterY, bodyDepth / 2 - 0.12);
  crystalMesh.renderOrder = 8;
  group.add(crystalMesh);

  // 6. Twin Hollow Chrome Dome Bells (Left & Right) mounted on angled posts
  const bellProfile = [
    new THREE.Vector2(0.0, 0.22),
    new THREE.Vector2(0.09, 0.215),
    new THREE.Vector2(0.20, 0.17),
    new THREE.Vector2(0.27, 0.09),
    new THREE.Vector2(0.295, 0.01),
    new THREE.Vector2(0.285, 0.0),
    new THREE.Vector2(0.255, 0.015),
    new THREE.Vector2(0.22, 0.10),
    new THREE.Vector2(0.08, 0.18),
    new THREE.Vector2(0.0, 0.185),
  ];
  const bellGeo = new THREE.LatheGeometry(bellProfile, 36);

  const createBellAssembly = (side: -1 | 1): THREE.Group => {
    const angle = side * 0.64; // ~36 deg from vertical
    const postDist = bodyRadius + 0.05;
    const bellRoot = new THREE.Group();
    bellRoot.position.set(
      Math.sin(angle) * postDist,
      bodyCenterY + Math.cos(angle) * postDist,
      0,
    );
    bellRoot.rotation.z = -angle;

    // Mounting post
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.044, 0.24, 14),
      brassMat,
    );
    post.position.y = 0.08;
    bellRoot.add(post);

    // Vibrating bell cup sub-group
    const bellCupGroup = new THREE.Group();
    bellCupGroup.position.y = 0.09;
    const bellMesh = new THREE.Mesh(bellGeo, chromeMat);
    bellMesh.castShadow = true;
    bellMesh.receiveShadow = true;
    bellCupGroup.add(bellMesh);

    // Top brass acorn finial nut
    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 14, 12),
      brassMat,
    );
    finial.position.y = 0.245;
    bellCupGroup.add(finial);

    bellRoot.add(bellCupGroup);
    group.add(bellRoot);
    return bellCupGroup;
  };

  const leftBellGroup = createBellAssembly(-1);
  const rightBellGroup = createBellAssembly(1);

  // 7. Curved Chrome Carrying Handle Arch spanning between the bell posts
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.38, bodyCenterY + 0.56, 0),
    new THREE.Vector3(-0.34, bodyCenterY + 0.94, 0),
    new THREE.Vector3(0.0, bodyCenterY + 1.08, 0),
    new THREE.Vector3(0.34, bodyCenterY + 0.94, 0),
    new THREE.Vector3(0.38, bodyCenterY + 0.56, 0),
  ]);
  const handleMesh = new THREE.Mesh(
    new THREE.TubeGeometry(handleCurve, 32, 0.026, 12, false),
    chromeMat,
  );
  handleMesh.castShadow = true;
  group.add(handleMesh);

  // 8. Dual Hammer Mechanism (Hai búa gõ vào hai chuông)
  // Positioned clearly between and beside the twin bells so both hammers are unmistakably visible
  const hammerPivotY = bodyCenterY + bodyRadius + 0.03;

  // Base turret housing on top of clock body
  const hammerTurret = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 0.10, 18),
    brassMat,
  );
  hammerTurret.position.set(0, bodyCenterY + bodyRadius + 0.01, 0);
  group.add(hammerTurret);

  const createHammer = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.045, hammerPivotY, 0.01);

    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, 0.34, 10),
      chromeMat,
    );
    arm.position.y = 0.16;
    pivot.add(arm);

    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.11, 16),
      brassMat,
    );
    head.rotation.z = Math.PI / 2;
    head.position.y = 0.33;
    head.castShadow = true;
    pivot.add(head);

    // Slight resting angle pointing toward its respective bell
    pivot.rotation.z = -side * 0.24;
    group.add(pivot);
    return pivot;
  };

  const leftHammerPivot = createHammer(-1);
  const rightHammerPivot = createHammer(1);

  // Central micro-clapper stem for mechanical realism
  const centerClapperPivot = new THREE.Group();
  centerClapperPivot.position.set(0, hammerPivotY, 0);
  group.add(centerClapperPivot);

  // 9. Rear Winding Keys & Setting Knobs (authentic 360-degree inspectable back)
  for (const side of [-1, 1]) {
    const keyShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.10, 12),
      brassMat,
    );
    keyShaft.rotation.x = Math.PI / 2;
    keyShaft.position.set(side * 0.22, bodyCenterY - 0.06, -bodyDepth / 2 - 0.06);
    group.add(keyShaft);

    const keyWing = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.075, 0.024),
      brassMat,
    );
    keyWing.position.set(side * 0.22, bodyCenterY - 0.06, -bodyDepth / 2 - 0.11);
    group.add(keyWing);
  }

  const alarmKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.08, 16),
    chromeMat,
  );
  alarmKnob.rotation.x = Math.PI / 2;
  alarmKnob.position.set(0, bodyCenterY + 0.18, -bodyDepth / 2 - 0.06);
  group.add(alarmKnob);

  return {
    group,
    leftBellGroup,
    rightBellGroup,
    leftHammerPivot,
    rightHammerPivot,
    centerClapperPivot,
    secondHandPivot,
    minuteHandPivot,
    hourHandPivot,
    bellCenterLocal: new THREE.Vector3(0, bodyCenterY + 0.45, 0),
  };
}
