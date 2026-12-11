/**
 * Kiểm thử Điều khiển Nhân vật Góc nhìn Thứ nhất, Chế độ chuyên sâu (L), Thoát (X) & Tối ưu Tầm nhìn 60 FPS:
 * Chạy bằng: npx tsx kiem-thu/nhan-vat-fps-va-toi-uu-tam-nhin.test.ts
 */
import * as THREE from 'three';
import {
  CHARACTER_MODEL_GLB_URL,
  CHARACTER_TARGET_HEIGHT_M,
  FP_EYE_FORWARD_OFFSET_M,
  FP_EYE_HEIGHT_M,
  FP_PITCH_MAX_RAD,
  FP_PITCH_MIN_RAD,
  FirstPersonController,
  buildFirstPersonHandRig3D,
  buildFirstPersonLegsRig3D,
  buildLabCharacterModel3D,
  createLabCollisionObstacles,
  findBestLookTargetNearCharacter,
  findNearbyLookHintNearCharacter,
  normalizeCharacterModelScaleAndFloor,
  resolveCharacterCollisionXZ,
} from '../src/phong-lab-3d/nhan-vat-goc-nhin-thu-nhat';
import {
  SceneViewPerformanceEngine,
  classifyDistanceTier,
  enforceSceneFrustumCulled,
  isObjectCulledOutOfView,
} from '../src/phong-lab-3d/toi-uu-tam-nhin-60fps';
import { labSoundEngine } from '../src/phong-lab-3d/dong-co-am-thanh-phong-lab';

let checks = 0;
let failures = 0;

function check(name: string, cond: boolean, detail?: string): void {
  checks += 1;
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function testCollisionAndPitchClamp(): void {
  console.log('1. Chuẩn hóa GLB 1.7m chạm sàn y=0, Va chạm Box3 & Giới hạn góc nhìn -80°..+80°:');
  check(
    'Đường dẫn GLB khớp đúng Meshy_AI_Boy_Cartoon_Figure_20261207_image-to-3d-texture.glb',
    CHARACTER_MODEL_GLB_URL ===
      'https://huggingface.co/datasets/tuongvytrinhnguyen/3D-boy/resolve/main/Meshy_AI_Boy_Cartoon_Figure_20261207_image-to-3d-texture.glb',
  );

  const rawDummyModel = new THREE.Group();
  const rawMesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.4, 0.8));
  rawMesh.position.set(2.5, -1.2, -3.1);
  rawDummyModel.add(rawMesh);
  const norm = normalizeCharacterModelScaleAndFloor(rawDummyModel, CHARACTER_TARGET_HEIGHT_M);
  check(
    'Tự động chuẩn hóa chiều cao nhân vật về 1.7 đơn vị và chân chạm đúng sàn y = 0',
    Math.abs(norm.height - 1.7) < 1e-4 && Math.abs(norm.minY) < 1e-4,
    `height=${norm.height.toFixed(4)}, minY=${norm.minY.toFixed(4)}`,
  );

  const obstacles = createLabCollisionObstacles();
  const benchHit = resolveCharacterCollisionXZ(0, 2.0, 0, 0.5, obstacles);
  check(
    'Va chạm bàn thí nghiệm chặn không cho đi xuyên vào bàn',
    benchHit.collided && benchHit.z >= 1.26,
    `resolved=(${benchHit.x.toFixed(2)}, ${benchHit.z.toFixed(2)})`,
  );

  const wallHit = resolveCharacterCollisionXZ(6.5, 2.0, 8.5, 2.0, obstacles);
  check(
    'Va chạm tường phòng giới hạn X trong khoảng an toàn',
    wallHit.collided && wallHit.x < 6.94,
    `x=${wallHit.x.toFixed(2)}`,
  );

  const ctrl = new FirstPersonController(obstacles);
  ctrl.enterFirstPerson(false);
  ctrl.applyLookDelta(0, -10);
  check(
    'Giới hạn góc ngẩng tối đa +80°',
    Math.abs(ctrl.pitch - FP_PITCH_MAX_RAD) < 1e-6,
    `pitch=${ctrl.pitch}`,
  );
  ctrl.applyLookDelta(0, 20);
  check(
    'Giới hạn góc cúi tối đa -80°',
    Math.abs(ctrl.pitch - FP_PITCH_MIN_RAD) < 1e-6,
    `pitch=${ctrl.pitch}`,
  );
}

function testMovementBobbingAndSpecializedLook(): void {
  console.log('2. Di chuyển, Tách Pitch Camera khỏi Thân nhân vật y=0, Ẩn Đầu Góc nhìn 1 & Đổi Góc nhìn 3:');
  const cam = new THREE.PerspectiveCamera(54, 16 / 9, 0.05, 40);
  const charModel = buildLabCharacterModel3D({ modelUrl: null });
  const handRig = buildFirstPersonHandRig3D();
  const legsRig = buildFirstPersonLegsRig3D();
  const ctrl = new FirstPersonController();
  ctrl.enterFirstPerson(false);

  // Đặt ở khoảng sàn thoáng (3.2, 0, 3.6) rồi xoay 45° đi tiến theo hướng tâm ngắm
  ctrl.charPos.set(3.2, 0, 3.6);
  ctrl.yaw = Math.PI / 4;
  ctrl.pitch = 0;
  const startX = ctrl.charPos.x;
  const startZ = ctrl.charPos.z;
  let walkSteps = 0;
  for (let i = 0; i < 30; i++) {
    ctrl.step(
      0.03,
      { forward: 1, strafe: 0, sprint: false },
      cam,
      charModel,
      handRig,
      { onFootstep: () => { walkSteps++; } },
      legsRig,
    );
  }
  const dx = ctrl.charPos.x - startX;
  const dz = ctrl.charPos.z - startZ;
  check(
    'Đi theo đúng hướng tâm ngắm xoay 45° (-X, -Z)',
    dx < -0.5 && dz < -0.5 && Math.abs(dx - dz) < 0.05,
    `dx=${dx.toFixed(3)}, dz=${dz.toFixed(3)}`,
  );
  check('Phát tín hiệu bước chân đồng bộ khi đi bộ', walkSteps >= 1, `walkSteps=${walkSteps}`);

  // Cúi nhìn xuống -70°: chỉ Camera xoay Pitch, cơ thể nhân vật vẫn đứng thẳng vuông góc sàn y = 0
  ctrl.pitch = (-70 * Math.PI) / 180;
  ctrl.step(0.016, { forward: 0, strafe: 0, sprint: false }, cam, charModel, handRig, undefined, legsRig);
  check(
    'Tách Pitch camera khỏi cơ thể: cúi nhìn -70° chỉ xoay camera, nhân vật vẫn đứng thẳng y=0 (rotX=0, rotZ=0)',
    charModel.group.visible === true &&
      Math.abs(charModel.group.position.y) < 1e-6 &&
      Math.abs(charModel.group.rotation.x) < 1e-6 &&
      Math.abs(charModel.group.rotation.z) < 1e-6 &&
      Math.abs(charModel.group.rotation.y - ctrl.yaw) < 1e-6 &&
      Math.abs(cam.rotation.x - ctrl.pitch) < 1e-4,
    `charY=${charModel.group.position.y.toFixed(4)}, rotX=${charModel.group.rotation.x.toFixed(4)}, camPitch=${cam.rotation.x.toFixed(3)}`,
  );

  // Camera đặt ở y ≈ 1.65m và dịch về trước ~0.12m theo hướng nhìn
  const expectedCamX = ctrl.charPos.x - Math.sin(ctrl.yaw) * FP_EYE_FORWARD_OFFSET_M;
  const expectedCamZ = ctrl.charPos.z - Math.cos(ctrl.yaw) * FP_EYE_FORWARD_OFFSET_M;
  check(
    'Camera Góc nhìn 1 đặt ở tầm mắt 1.65m và dịch về trước 0.12m',
    Math.abs(cam.position.y - FP_EYE_HEIGHT_M) < 0.05 &&
      Math.hypot(cam.position.x - expectedCamX, cam.position.z - expectedCamZ) < 0.04,
    `cam=(${cam.position.x.toFixed(3)}, ${cam.position.y.toFixed(3)}, ${cam.position.z.toFixed(3)})`,
  );

  const headGroup = charModel.group.getObjectByName('char_head_group');
  const torsoGroup = charModel.group.getObjectByName('char_torso_group');
  const leftArm = charModel.group.getObjectByName('fp_left_arm');
  const rightArm = charModel.group.getObjectByName('fp_right_arm');
  const leftWatch = charModel.group.getObjectByName('fp_left_watch');
  const leftHip = charModel.group.getObjectByName('fp_leg_left_hip');
  const rightHip = charModel.group.getObjectByName('fp_leg_right_hip');

  let hasBoxGeoInCharacter = false;
  charModel.group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).geometry instanceof THREE.BoxGeometry) {
      hasBoxGeoInCharacter = true;
    }
  });

  check(
    'Góc nhìn 1 chỉ ẩn duy nhất phần Đầu, giữ thân/vai/tay/đồng hồ/chân gắn kết chặt chẽ',
    Boolean(
      headGroup &&
        headGroup.visible === false &&
        charModel.isFirstPersonHeadHidden() === true &&
        torsoGroup &&
        torsoGroup.visible === true &&
        leftArm &&
        leftArm.parent === torsoGroup &&
        rightArm &&
        rightArm.parent === torsoGroup &&
        leftWatch &&
        leftHip &&
        rightHip &&
        !hasBoxGeoInCharacter,
    ),
    `headVis=${headGroup?.visible}, armsInTorso=${leftArm?.parent === torsoGroup}, box=${hasBoxGeoInCharacter}`,
  );
  check(
    'Ẩn hoàn toàn các khối tay/chân rời cũ tránh đè lên nhân vật',
    handRig.group.visible === false && legsRig.group.visible === false,
  );

  // Kiểm tra hai chân bước luân phiên khi chạy
  ctrl.step(0.03, { forward: 1, strafe: 0, sprint: true }, cam, charModel, handRig, undefined, legsRig);
  check(
    'Hai chân gắn vào hông cử động luân phiên ngược pha khi bước',
    Boolean(leftHip && rightHip && leftHip.rotation.x * rightHip.rotation.x <= 0),
    `L=${leftHip?.rotation.x.toFixed(3)}, R=${rightHip?.rotation.x.toFixed(3)}`,
  );

  // Chuyển nhanh sang Góc nhìn Thứ 3 (Third-Person) để kiểm tra toàn thân
  const tpMode = ctrl.togglePerspective();
  ctrl.step(0.016, { forward: 0, strafe: 0, sprint: false }, cam, charModel, handRig, undefined, legsRig);
  const camDistToChar = Math.hypot(cam.position.x - ctrl.charPos.x, cam.position.z - ctrl.charPos.z);
  check(
    'Chuyển sang Góc nhìn Thứ 3 hiện đầy đủ Đầu & camera lùi ra sau quan sát toàn thân',
    tpMode === 'third-person' &&
      headGroup?.visible === true &&
      charModel.isFirstPersonHeadHidden() === false &&
      camDistToChar > 0.65 &&
      Math.abs(charModel.group.rotation.x) < 1e-6,
    `mode=${tpMode}, headVis=${headGroup?.visible}, camDist=${camDistToChar.toFixed(2)}`,
  );

  // Quay lại Góc nhìn 1
  const backFpMode = ctrl.togglePerspective();
  ctrl.step(0.016, { forward: 0, strafe: 0, sprint: false }, cam, charModel, handRig, undefined, legsRig);
  check(
    'Chuyển lại Góc nhìn 1 khôi phục trạng thái ẩn Đầu tại đúng vị trí đứng',
    backFpMode === 'first-person' && headGroup?.visible === false,
  );

  // Kiểm tra nhảy Space + trọng lực hạ cánh
  const jumped = ctrl.jump();
  let peakJumpY = 0;
  for (let i = 0; i < 40; i++) {
    ctrl.step(0.03, { forward: 0, strafe: 0, sprint: false }, cam, charModel, handRig, undefined, legsRig);
    if (cam.position.y - FP_EYE_HEIGHT_M > peakJumpY) {
      peakJumpY = cam.position.y - FP_EYE_HEIGHT_M;
    }
  }
  check(
    'Nhảy Space đưa camera & nhân vật nhấc bổng lên rồi rơi xuống tiếp đất y = 0',
    jumped && peakJumpY > 0.35 && ctrl.isGrounded && Math.abs(ctrl.jumpY) < 1e-5,
    `peakJumpY=${peakJumpY.toFixed(2)}, grounded=${ctrl.isGrounded}`,
  );

  let sprintSteps = 0;
  for (let i = 0; i < 30; i++) {
    ctrl.step(
      0.03,
      { forward: 1, strafe: 0, sprint: true },
      cam,
      charModel,
      handRig,
      { onFootstep: () => { sprintSteps++; } },
      legsRig,
    );
  }
  check(
    'Chạy nhanh tăng nhịp bước chân rõ rệt so với đi bộ',
    sprintSteps >= walkSteps,
    `sprint=${sprintSteps}, walk=${walkSteps}`,
  );

  // Chế độ chuyên sâu (L)
  ctrl.charPos.set(0, 0, 2.0);
  ctrl.yaw = 0;
  const preset = ctrl.enterBenchLook(true);
  check(
    'Phím L chuyển sang Chế độ chuyên sâu nhìn rõ bàn thí nghiệm',
    ctrl.mode === 'bench-look' && ctrl.enteredBenchLookFromFp && preset.id === 'lab-bench',
  );
  check(
    'Gợi ý gần bàn khi đứng ở (0, 2.0) trả về tên Bàn thí nghiệm trung tâm',
    findNearbyLookHintNearCharacter(0, 2.0, 0) === 'Bàn thí nghiệm trung tâm',
  );
  check(
    'Ở xa bàn/bảng (0, 5.8) không hiện gợi ý gần làm rối tâm ngắm',
    findNearbyLookHintNearCharacter(0, 5.8, Math.PI) === null,
  );

  // Thoát về overview -> hiện lại nhân vật đầy đủ (bao gồm Đầu) tại vị trí vừa dừng
  ctrl.exitToOverview();
  ctrl.step(0.016, { forward: 0, strafe: 0, sprint: false }, cam, charModel, handRig, undefined, legsRig);
  check(
    'Thoát nhân vật hiện lại toàn bộ mô hình (cả Đầu) tại đúng vị trí dừng',
    charModel.group.visible === true &&
      headGroup?.visible === true &&
      handRig.group.visible === false &&
      legsRig.group.visible === false &&
      Math.abs(charModel.group.position.x - ctrl.charPos.x) < 1e-4 &&
      Math.abs(charModel.group.position.z - ctrl.charPos.z) < 1e-4,
  );

  const bbTarget = findBestLookTargetNearCharacter(0, -1.9, 0);
  check('Phím L nhận diện đúng Bảng đen khi đứng gần & hướng về bảng đen', bbTarget.id === 'blackboard');

  let soundThrew = false;
  try {
    labSoundEngine.playFootstep(false, 0);
    labSoundEngine.playFootstep(true, 1);
  } catch {
    soundThrew = true;
  }
  check('playFootstep an toàn trên mọi môi trường', !soundThrew);

  charModel.dispose();
  handRig.dispose();
  legsRig.dispose();
}

function testFrustumAndDistanceLodCulling(): void {
  console.log('3. Active View-Frustum Culling & Distance LOD Tiers (<2.5m / 2.5–6m / >6m):');
  check('Phân cấp < 2.5m = near', classifyDistanceTier(1.8) === 'near');
  check('Phân cấp 2.5–6.0m = medium', classifyDistanceTier(4.2) === 'medium');
  check('Phân cấp > 6.0m = far', classifyDistanceTier(7.5) === 'far');

  const scene = new THREE.Scene();
  const nearGroup = new THREE.Group();
  nearGroup.position.set(0, 1.0, -1.8);
  const nearMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4));
  nearMesh.castShadow = true;
  nearMesh.frustumCulled = false;
  const microNode = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05));
  microNode.userData.lodMicroDetail = true;
  nearGroup.add(nearMesh, microNode);

  const behindGroup = new THREE.Group();
  behindGroup.position.set(0, 1.0, 5.0);
  const behindMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5));
  behindMesh.castShadow = true;
  behindGroup.add(behindMesh);

  const farGroup = new THREE.Group();
  farGroup.position.set(0, 1.0, -7.2);
  const farDetail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2));
  farDetail.userData.lodDetailOnly = true;
  farGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5)), farDetail);

  scene.add(nearGroup, behindGroup, farGroup);
  enforceSceneFrustumCulled(scene);
  check('enforceSceneFrustumCulled bật frustumCulled = true', (nearMesh as THREE.Mesh).frustumCulled === true);

  const cam = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 40);
  cam.position.set(0, 1.5, 0);
  cam.lookAt(0, 1.0, -3);
  cam.updateMatrixWorld(true);

  let lazyUpgraded = false;
  const engine = new SceneViewPerformanceEngine();
  engine.evaluate(cam, 1000, [
    {
      id: 'near',
      object: nearGroup,
      radiusM: 0.4,
      onLazyUpgrade: () => {
        lazyUpgraded = true;
      },
    },
    { id: 'behind', object: behindGroup, radiusM: 0.4 },
    { id: 'far', object: farGroup, radiusM: 0.4 },
  ]);

  check('Vật trước mặt (< 2.5m) trong tầm nhìn, giữ shadow & chi tiết micro + tải lazy', !isObjectCulledOutOfView(nearGroup) && nearMesh.castShadow && microNode.visible && lazyUpgraded);
  check('Vật sau lưng ngoài tầm nhìn bị tạm tắt shadow', isObjectCulledOutOfView(behindGroup) && (behindMesh as THREE.Mesh).castShadow === false);
  check('Vật ở xa (> 6.0m) ẩn bớt chi tiết phụ lodDetailOnly', !isObjectCulledOutOfView(farGroup) && (farDetail as THREE.Mesh).visible === false);

  cam.lookAt(0, 1.0, 5.0);
  cam.updateMatrixWorld(true);
  engine.evaluate(cam, 1020, [
    { id: 'near', object: nearGroup, radiusM: 0.4 },
    { id: 'behind', object: behindGroup, radiusM: 0.4 },
    { id: 'far', object: farGroup, radiusM: 0.4 },
  ]);
  check('Quay camera lại đối tượng vừa bị ẩn -> khôi phục shadow tức thì', !isObjectCulledOutOfView(behindGroup) && (behindMesh as THREE.Mesh).castShadow === true);
}

function testGazeDrivenLazyZoneStreamingAndGroupCulling(): void {
  console.log('4. Tải dữ liệu theo hướng nhìn (Gaze-Driven Lazy Streaming) & Ẩn nguyên cụm bảng/kệ ngoài tầm nhìn:');
  const cam = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 40);
  cam.position.set(0, 1.65, 2.5);
  // Khởi tạo: nhìn về phía trước (-Z), 2 khu vực ở tường phải (+X) và tường trái (-X) đều nằm ngoài tầm nhìn
  cam.lookAt(0, 1.5, -2.0);
  cam.updateMatrixWorld(true);

  const loaded = new Map<string, THREE.Group>();
  const engine = new SceneViewPerformanceEngine();
  const zones = [
    {
      id: 'wall-right-a',
      worldPos: new THREE.Vector3(6.9, 2.2, -0.2),
      radiusM: 1.5,
      isLoaded: () => loaded.has('wall-right-a'),
      onLoad: () => {
        const g = new THREE.Group();
        g.position.set(6.9, 2.2, -0.2);
        loaded.set('wall-right-a', g);
      },
    },
    {
      id: 'wall-right-b',
      worldPos: new THREE.Vector3(6.9, 2.2, 2.5),
      radiusM: 1.5,
      isLoaded: () => loaded.has('wall-right-b'),
      onLoad: () => {
        const g = new THREE.Group();
        g.position.set(6.9, 2.2, 2.5);
        loaded.set('wall-right-b', g);
      },
    },
    {
      id: 'wall-left',
      worldPos: new THREE.Vector3(-6.8, 2.1, 0.6),
      radiusM: 1.5,
      isLoaded: () => loaded.has('wall-left'),
      onLoad: () => {
        const g = new THREE.Group();
        g.position.set(-6.8, 2.1, 0.6);
        loaded.set('wall-left', g);
      },
    },
  ];

  const firstTick = engine.evaluateLazyZones(cam, 1000, zones, 1);
  check(
    'Khi chưa nhìn tới tường trái/phải thì KHÔNG tải trước (loaded=0)',
    firstTick.length === 0 && loaded.size === 0,
    `loaded=${loaded.size}`,
  );

  // Quay sang nhìn tường bên phải (+X)
  cam.lookAt(6.9, 2.2, 1.1);
  cam.updateMatrixWorld(true);
  const secondTick = engine.evaluateLazyZones(cam, 1100, zones, 1);
  check(
    'Quay sang nhìn tường phải chỉ nạp tối đa 1 cụm mỗi nhịp tránh giật lag, tường trái chưa nhìn vẫn chưa nạp',
    secondTick.length === 1 && loaded.size === 1 && !loaded.has('wall-left'),
    `secondTick=${secondTick.join(',')}`,
  );

  // Nhịp tiếp theo tự nạp cụm còn lại trên tường phải nếu vẫn nằm trong tầm nhìn
  const thirdTick = engine.evaluateLazyZones(cam, 1200, zones, 1);
  check(
    'Nhịp tiếp theo nạp tiếp cụm thứ 2 đang trong tầm nhìn, vẫn giữ tường trái chưa nạp',
    thirdTick.length === 1 && loaded.has('wall-right-a') && loaded.has('wall-right-b') && !loaded.has('wall-left'),
  );

  // Kiểm tra ẩn toàn bộ group (cullWholeGroupWhenOutOfView) khi quay lưng sang tường trái
  const rightWallA = loaded.get('wall-right-a')!;
  cam.lookAt(-6.8, 2.1, 0.6);
  cam.updateMatrixWorld(true);
  engine.evaluateLazyZones(cam, 1300, zones, 1);
  engine.evaluate(cam, 1300, [
    {
      id: 'wall-right-a',
      object: rightWallA,
      radiusM: 1.5,
      cullWholeGroupWhenOutOfView: true,
    },
  ]);
  check(
    'Quay lưng sang tường trái -> vừa nạp tường trái theo tầm nhìn, vừa ẩn trọn cụm tường phải (visible=false)',
    loaded.has('wall-left') && rightWallA.visible === false && isObjectCulledOutOfView(rightWallA),
  );

  // Quay lại nhìn tường phải -> tự bật visible = true tức thì
  cam.lookAt(6.9, 2.2, -0.2);
  cam.updateMatrixWorld(true);
  engine.evaluate(cam, 1400, [
    {
      id: 'wall-right-a',
      object: rightWallA,
      radiusM: 1.5,
      cullWholeGroupWhenOutOfView: true,
    },
  ]);
  check(
    'Quay lại nhìn tường phải -> khôi phục hiển thị toàn bộ cụm tức thì',
    rightWallA.visible === true && !isObjectCulledOutOfView(rightWallA),
  );
}

function main(): void {
  testCollisionAndPitchClamp();
  testMovementBobbingAndSpecializedLook();
  testFrustumAndDistanceLodCulling();
  testGazeDrivenLazyZoneStreamingAndGroupCulling();
  console.log(`\nFPS & Culling: ${checks - failures}/${checks} kiểm tra đạt.`);
  if (failures > 0) {
    process.exitCode = 1;
  }
}

main();
