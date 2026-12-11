import * as THREE from 'three';
import { SceneInstance } from '../nghiep-vu/kieu-du-lieu';
import { BENCH_SURFACE_Y } from './dong-co-moi-truong-phong-lab';
import { createContactShadowTexture } from './dung-cu/van';
import { createWoodBlock, WoodBlockRig } from './dung-cu/khoi-go';
import {
  createRollsRoycePhantom,
  RollsRoyceRig,
} from './dung-cu/rolls-royce-phantom';

/**
 * 1 cm in dungcu.git model space = 0.01 m in OpenLab 3D world space (1:1 metric scale).
 * - Khối gỗ: 12 × 6 × 3 cm  =>  0.12 × 0.06 × 0.03 m
 * - Rolls-Royce 1:20: 27 × 10 × 8 cm  =>  0.27 × 0.10 × 0.08 m
 */
export const FRICTION_WORLD_SCALE = 0.01;

// Exact friction decelerations (converted from cm/s² to m/s²)
export const WOOD_SLIDE_DECEL_MPS2 = 0.38; // 38.0 cm/s² (sliding friction)
export const CAR_ROLL_DECEL_MPS2 = 0.105; // 10.5 cm/s² (smooth natural rolling friction)
export const CAR_MAX_PULLBACK_M = 0.14; // 14 cm max pull-back windup
export const CAR_MAX_LAUNCH_SPEED_MPS = 0.78; // 78 cm/s peak pull-back launch velocity
export const CAR_TEST_PUSH_SPEED_MPS = 0.44; // 44 cm/s graceful "Đẩy chạy thử" initial velocity

// Physical lab tabletop extents (5.20 m × 2.52 m) & car footprint (0.27 m × 0.10 m)
const TABLE_HALF_X_M = 2.6;
const TABLE_HALF_Z_M = 1.26;
const CAR_HALF_LENGTH_M = 0.135;
const CAR_HALF_WIDTH_M = 0.05;
const CAR_SAFE_EDGE_MARGIN_M = 0.025;
const CAR_EDGE_BRAKE_ZONE_M = 0.16;

export function getCarSafeBenchLimits(yawRad: number): {
  maxX: number;
  maxZ: number;
} {
  const absCos = Math.abs(Math.cos(yawRad));
  const absSin = Math.abs(Math.sin(yawRad));
  const halfExtX = CAR_HALF_LENGTH_M * absCos + CAR_HALF_WIDTH_M * absSin;
  const halfExtZ = CAR_HALF_LENGTH_M * absSin + CAR_HALF_WIDTH_M * absCos;
  return {
    maxX: Math.max(0.2, TABLE_HALF_X_M - CAR_SAFE_EDGE_MARGIN_M - halfExtX),
    maxZ: Math.max(0.15, TABLE_HALF_Z_M - CAR_SAFE_EDGE_MARGIN_M - halfExtZ),
  };
}

export function clampCarToSafeBench(
  x: number,
  z: number,
  yawRad: number,
): { x: number; z: number; clamped: boolean } {
  const { maxX, maxZ } = getCarSafeBenchLimits(yawRad);
  const cx = THREE.MathUtils.clamp(x, -maxX, maxX);
  const cz = THREE.MathUtils.clamp(z, -maxZ, maxZ);
  return { x: cx, z: cz, clamped: cx !== x || cz !== z };
}

export function computeCarDistanceToSafeEdge(
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
  yawRad: number,
): number {
  const { maxX, maxZ } = getCarSafeBenchLimits(yawRad);
  let minDist = Infinity;
  if (Math.abs(dirX) > 1e-5) {
    const targetX = dirX > 0 ? maxX : -maxX;
    minDist = Math.min(minDist, (targetX - x) / dirX);
  }
  if (Math.abs(dirZ) > 1e-5) {
    const targetZ = dirZ > 0 ? maxZ : -maxZ;
    minDist = Math.min(minDist, (targetZ - z) / dirZ);
  }
  return Math.max(0, minDist);
}

export interface WoodBlockRuntimeData {
  rig: WoodBlockRig;
  onEdge: boolean;
  tiltAngleRad: number;
  velocityX: number; // m/s along world X
  velocityZ: number; // m/s along world Z
  lastSlideDistanceCm: number;
  lastSpeedCmps: number;
  sliding: boolean;
}

export interface RollsRoyceRuntimeData {
  rig: RollsRoyceRig;
  doorsOpen: boolean;
  doorProgress: number;
  pullbackRatio: number; // 0..1 while winding spring
  windingActive: boolean;
  velocityForward: number; // m/s along car's local +X forward axis
  lastRollDistanceCm: number;
  lastSpeedCmps: number;
  rolling: boolean;
  pullBarGroup: THREE.Group;
  pullBarFill: THREE.Mesh;
  pullBarMat: THREE.MeshStandardMaterial;
  pullArrowGroup: THREE.Group;
  pullArrowShaft: THREE.Mesh;
  pullArrowHead: THREE.Mesh;
}

export interface FrictionToolTelemetry {
  archetype: 'friction-wood-block' | 'rolls-royce-phantom';
  // Wood block fields
  woodOnEdge?: boolean;
  contactAreaCm2?: number;
  // Car fields
  doorsOpen?: boolean;
  pullbackPct?: number;
  // Motion telemetry
  isMoving: boolean;
  speedCmps: number;
  distanceCm: number;
}

const frictionTelemetryMap = new Map<string, FrictionToolTelemetry>();

export function getFrictionToolTelemetry(
  instanceId: string,
): FrictionToolTelemetry | undefined {
  return frictionTelemetryMap.get(instanceId);
}

let cachedDungcuShadowTex: THREE.CanvasTexture | null = null;
function getDungcuShadowTexture(): THREE.CanvasTexture {
  if (!cachedDungcuShadowTex) {
    cachedDungcuShadowTex = createContactShadowTexture();
    cachedDungcuShadowTex.userData.__sharedCache = true;
  }
  return cachedDungcuShadowTex;
}

/**
 * Build Khối gỗ (12×6×3 cm) using verbatim woodBlock.ts geometry & textures.
 * Dimensions are strictly provided as caption notes (chú thích) in UI, never as 3D cages.
 */
export function buildFrictionWoodBlockModel(): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'friction_wood_block_root';

  const rig = createWoodBlock(8, getDungcuShadowTexture());
  rig.root.scale.setScalar(FRICTION_WORLD_SCALE);
  // Hide inner contact shadow if desired or keep subtle so it sits cleanly on OpenLab bench
  rig.contactShadow.raycast = () => {};
  rig.contactShadow.userData.nonPickable = true;

  // Tag sub-parts for direct mouse interaction (tap/click to flip 90°, drag/flick to slide)
  rig.bodyPivot.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      const isHook =
        child.parent?.name === 'BrassEyeletHook' ||
        child.name === 'BrassEyeletHook';
      child.userData.frictionSubPart = isHook ? 'wood-hook' : 'wood-body';
    }
  });

  wrapper.add(rig.root);

  const rt: WoodBlockRuntimeData = {
    rig,
    onEdge: false,
    tiltAngleRad: 0,
    velocityX: 0,
    velocityZ: 0,
    lastSlideDistanceCm: 0,
    lastSpeedCmps: 0,
    sliding: false,
  };
  wrapper.userData.woodRuntime = rt;
  return wrapper;
}

/**
 * Build Rolls-Royce 1:20 (27×10×8 cm) using verbatim rollsRoycePhantom.ts geometry & textures.
 * Includes subtle pull-back tension indicator behind rear bumper (visible ONLY while pulling back).
 */
export function buildRollsRoycePhantomModel(): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'rolls_royce_phantom_root';

  const rig = createRollsRoycePhantom(8, getDungcuShadowTexture());
  rig.root.scale.setScalar(FRICTION_WORLD_SCALE);
  rig.contactShadow.raycast = () => {};
  rig.contactShadow.userData.nonPickable = true;

  // Tag ONLY the 2 opening front doors as 'car-door' (rear panels stay flush with body)
  rig.root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    let cur: THREE.Object3D | null = child;
    let isDoor = false;
    while (cur && cur !== rig.root) {
      if (cur.name === 'FrontRightDoor' || cur.name === 'FrontLeftDoor') {
        isDoor = true;
        break;
      }
      cur = cur.parent;
    }
    child.userData.frictionSubPart = isDoor ? 'car-door' : 'car-body';
  });

  wrapper.add(rig.root);

  // Pull-back spring visual bar behind rear bumper (-X in car space), hidden unless winding
  const pullBarGroup = new THREE.Group();
  pullBarGroup.name = 'pullback_indicator';
  pullBarGroup.visible = false;
  pullBarGroup.position.set(-0.152, 0.005, 0);

  const trackBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.144, 0.022),
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  trackBg.rotation.x = -Math.PI / 2;
  trackBg.position.x = -0.072;
  trackBg.raycast = () => {};
  pullBarGroup.add(trackBg);

  const pullBarMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    metalness: 0.2,
  });
  const pullBarFill = new THREE.Mesh(
    new THREE.BoxGeometry(0.134, 0.004, 0.013),
    pullBarMat,
  );
  pullBarFill.position.set(-0.005, 0.003, 0);
  pullBarFill.raycast = () => {};
  pullBarGroup.add(pullBarFill);

  wrapper.add(pullBarGroup);

  // Subtle forward launch arrow in front of the nose (+X) showing spring launch direction & power
  const pullArrowGroup = new THREE.Group();
  pullArrowGroup.name = 'pullback_launch_arrow';
  pullArrowGroup.visible = false;
  pullArrowGroup.position.set(0.152, 0.006, 0);

  const pullArrowShaft = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.0035, 0.011),
    pullBarMat,
  );
  pullArrowShaft.position.set(0.05, 0, 0);
  pullArrowShaft.raycast = () => {};

  const pullArrowHead = new THREE.Mesh(
    new THREE.ConeGeometry(0.017, 0.036, 3),
    pullBarMat,
  );
  pullArrowHead.rotation.z = -Math.PI / 2;
  pullArrowHead.rotation.x = Math.PI / 6;
  pullArrowHead.scale.set(1, 1, 0.25);
  pullArrowHead.position.set(0.115, 0, 0);
  pullArrowHead.raycast = () => {};

  pullArrowGroup.add(pullArrowShaft, pullArrowHead);
  wrapper.add(pullArrowGroup);

  const rt: RollsRoyceRuntimeData = {
    rig,
    doorsOpen: false,
    doorProgress: 0,
    pullbackRatio: 0,
    windingActive: false,
    velocityForward: 0,
    lastRollDistanceCm: 0,
    lastSpeedCmps: 0,
    rolling: false,
    pullBarGroup,
    pullBarFill,
    pullBarMat,
    pullArrowGroup,
    pullArrowShaft,
    pullArrowHead,
  };
  wrapper.userData.carRuntime = rt;
  return wrapper;
}

export function applyFrictionToolState(
  instanceRoot: THREE.Object3D,
  instance: SceneInstance,
): void {
  let woodRt: WoodBlockRuntimeData | null = null;
  let carRt: RollsRoyceRuntimeData | null = null;

  instanceRoot.traverse((child) => {
    if (!woodRt && child.userData?.woodRuntime) {
      woodRt = child.userData.woodRuntime as WoodBlockRuntimeData;
    }
    if (!carRt && child.userData?.carRuntime) {
      carRt = child.userData.carRuntime as RollsRoyceRuntimeData;
    }
  });

  if (woodRt) {
    const rt = woodRt as WoodBlockRuntimeData;
    rt.onEdge = Boolean(instance.instanceState.woodOnEdge);
  }
  if (carRt) {
    const rt = carRt as RollsRoyceRuntimeData;
    rt.doorsOpen = Boolean(instance.instanceState.carDoorsOpen);
  }
}

export function getWoodBlockRuntime(
  instanceRoot: THREE.Object3D,
): WoodBlockRuntimeData | null {
  let found: WoodBlockRuntimeData | null = null;
  instanceRoot.traverse((child) => {
    if (!found && child.userData?.woodRuntime) {
      found = child.userData.woodRuntime as WoodBlockRuntimeData;
    }
  });
  return found;
}

export function getRollsRoyceRuntime(
  instanceRoot: THREE.Object3D,
): RollsRoyceRuntimeData | null {
  let found: RollsRoyceRuntimeData | null = null;
  instanceRoot.traverse((child) => {
    if (!found && child.userData?.carRuntime) {
      found = child.userData.carRuntime as RollsRoyceRuntimeData;
    }
  });
  return found;
}

export function launchWoodBlockSlide(
  instanceRoot: THREE.Object3D,
  vxMps: number,
  vzMps: number,
): void {
  const rt = getWoodBlockRuntime(instanceRoot);
  if (!rt) return;
  const maxSpeed = 0.65;
  const mag = Math.hypot(vxMps, vzMps);
  const scale = mag > maxSpeed ? maxSpeed / mag : 1;
  rt.velocityX = vxMps * scale;
  rt.velocityZ = vzMps * scale;
  rt.lastSlideDistanceCm = 0;
  rt.sliding = mag > 0.04;
}

export function launchRollsRoycePullback(
  instanceRoot: THREE.Object3D,
  pullbackRatio: number,
): void {
  const rt = getRollsRoyceRuntime(instanceRoot);
  if (!rt) return;
  const clamped = THREE.MathUtils.clamp(pullbackRatio, 0, 1);
  rt.windingActive = false;
  rt.pullbackRatio = 0;
  rt.pullBarGroup.visible = false;
  rt.pullArrowGroup.visible = false;
  instanceRoot.position.y = BENCH_SURFACE_Y;
  instanceRoot.rotation.x = 0;
  instanceRoot.rotation.z = 0;
  if (clamped >= 0.05) {
    // Smooth nonlinear spring curve so even light pull-backs glide cleanly
    const speedCurve = 0.22 + 0.78 * Math.pow(clamped, 0.85);
    rt.velocityForward = speedCurve * CAR_MAX_LAUNCH_SPEED_MPS;
    rt.lastRollDistanceCm = 0;
    rt.rolling = true;
  }
}

export function updateRollsRoyceWindupVisual(
  instanceRoot: THREE.Object3D,
  pullbackRatio: number,
  active: boolean,
): void {
  const rt = getRollsRoyceRuntime(instanceRoot);
  if (!rt) return;
  const ratio = THREE.MathUtils.clamp(pullbackRatio, 0, 1);
  rt.windingActive = active;
  rt.pullbackRatio = ratio;
  const show = active && ratio > 0.02;
  rt.pullBarGroup.visible = show;
  rt.pullArrowGroup.visible = show;
  if (show) {
    const fillLen = Math.max(0.01, ratio * 0.134);
    rt.pullBarFill.scale.x = fillLen / 0.134;
    rt.pullBarFill.position.x = -fillLen * 0.5 - 0.005;

    // Forward arrow grows cleanly with charge ratio (4 cm -> 13 cm shaft)
    const shaftLen = 0.035 + ratio * 0.095;
    rt.pullArrowShaft.scale.x = shaftLen / 0.1;
    rt.pullArrowShaft.position.x = shaftLen * 0.5;
    rt.pullArrowHead.position.x = shaftLen + 0.016;

    if (ratio > 0.72) {
      rt.pullBarMat.color.setHex(0xef4444);
      rt.pullBarMat.emissive.setHex(0xdc2626);
    } else if (ratio > 0.35) {
      rt.pullBarMat.color.setHex(0xf59e0b);
      rt.pullBarMat.emissive.setHex(0xd97706);
    } else {
      rt.pullBarMat.color.setHex(0x10b981);
      rt.pullBarMat.emissive.setHex(0x059669);
    }
  }
}

/**
 * Launch model car with direct hand-push velocity (positive = forward, negative = reverse).
 */
export function launchRollsRoyceVelocity(
  instanceRoot: THREE.Object3D,
  forwardSpeedMps: number,
): void {
  const rt = getRollsRoyceRuntime(instanceRoot);
  if (!rt) return;
  rt.windingActive = false;
  rt.pullbackRatio = 0;
  rt.pullBarGroup.visible = false;
  rt.pullArrowGroup.visible = false;
  instanceRoot.position.y = BENCH_SURFACE_Y;
  instanceRoot.rotation.x = 0;
  instanceRoot.rotation.z = 0;
  const clamped = THREE.MathUtils.clamp(
    forwardSpeedMps,
    -CAR_MAX_LAUNCH_SPEED_MPS,
    CAR_MAX_LAUNCH_SPEED_MPS,
  );
  if (Math.abs(clamped) >= 0.06) {
    rt.velocityForward = clamped;
    rt.lastRollDistanceCm = 0;
    rt.rolling = true;
  }
}

/**
 * Mode 2 — Nút "Đẩy chạy thử":
 * Gives the car a smooth initial forward velocity so it rolls gracefully straight across
 * the workbench and decelerates cleanly to a safe stop inside the tabletop bounds.
 * If already parked too close to the forward edge, gently steps back along its axis for runway.
 */
export function launchRollsRoyceTestPush(
  instanceRoot: THREE.Object3D,
): { launched: boolean; repositionedForRunway: boolean } {
  const rt = getRollsRoyceRuntime(instanceRoot);
  if (!rt) return { launched: false, repositionedForRunway: false };

  rt.windingActive = false;
  rt.pullbackRatio = 0;
  rt.pullBarGroup.visible = false;
  rt.pullArrowGroup.visible = false;

  // Lock flat on tabletop
  instanceRoot.position.y = BENCH_SURFACE_Y;
  instanceRoot.rotation.x = 0;
  instanceRoot.rotation.z = 0;

  const yaw = instanceRoot.rotation.y;
  const fwdX = Math.cos(yaw);
  const fwdZ = -Math.sin(yaw);

  const safeStart = clampCarToSafeBench(
    instanceRoot.position.x,
    instanceRoot.position.z,
    yaw,
  );
  instanceRoot.position.x = safeStart.x;
  instanceRoot.position.z = safeStart.z;

  let runwayM = computeCarDistanceToSafeEdge(
    instanceRoot.position.x,
    instanceRoot.position.z,
    fwdX,
    fwdZ,
    yaw,
  );
  let repositionedForRunway = false;

  if (runwayM < 0.28) {
    const backRoomM = computeCarDistanceToSafeEdge(
      instanceRoot.position.x,
      instanceRoot.position.z,
      -fwdX,
      -fwdZ,
      yaw,
    );
    const stepBackM = Math.min(backRoomM, Math.max(0.55 - runwayM, 0.35));
    if (stepBackM > 0.05) {
      const next = clampCarToSafeBench(
        instanceRoot.position.x - fwdX * stepBackM,
        instanceRoot.position.z - fwdZ * stepBackM,
        yaw,
      );
      instanceRoot.position.x = next.x;
      instanceRoot.position.z = next.z;
      runwayM = computeCarDistanceToSafeEdge(
        instanceRoot.position.x,
        instanceRoot.position.z,
        fwdX,
        fwdZ,
        yaw,
      );
      repositionedForRunway = true;
    }
  }

  // Choose a graceful initial speed tailored to available runway so it rolls smoothly and stops safely
  const comfortableMaxSpeed = Math.sqrt(
    2 * CAR_ROLL_DECEL_MPS2 * Math.max(0.18, runwayM - 0.05),
  );
  const launchSpeed = THREE.MathUtils.clamp(
    Math.min(CAR_TEST_PUSH_SPEED_MPS, comfortableMaxSpeed),
    0.22,
    CAR_TEST_PUSH_SPEED_MPS,
  );

  rt.velocityForward = launchSpeed;
  rt.lastRollDistanceCm = 0;
  rt.rolling = true;
  return { launched: true, repositionedForRunway };
}

/**
 * Immediately stop model car motion and reset pullback gauge.
 */
export function stopRollsRoyce(instanceRoot: THREE.Object3D): void {
  const rt = getRollsRoyceRuntime(instanceRoot);
  if (!rt) return;
  rt.velocityForward = 0;
  rt.rolling = false;
  rt.windingActive = false;
  rt.pullbackRatio = 0;
  rt.lastSpeedCmps = 0;
  rt.pullBarGroup.visible = false;
  rt.pullArrowGroup.visible = false;
}

// Bench bounds in OpenLab 3D world meters for wood block sliding
const BENCH_LIMIT_X = 2.46;
const BENCH_LIMIT_Z = 1.12;

/**
 * Smooth 60FPS keyboard/direct steering & throttle driving on the lab bench.
 * throttle: -1..1 (S/Down = -1, W/Up = +1), steer: -1..1 (D/Right = -1, A/Left = +1).
 */
export function driveRollsRoyceStep(
  instanceRoot: THREE.Object3D,
  throttle: number,
  steer: number,
  dt: number,
): boolean {
  const rt = getRollsRoyceRuntime(instanceRoot);
  if (!rt) return false;
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

  // Smooth steering (works even while stationary so user can aim the car effortlessly!)
  if (Math.abs(steer) > 0.01) {
    const steerSign = throttle < -0.05 ? -1 : 1;
    const turnRateRadPerSec = 2.15;
    instanceRoot.rotation.y += steer * steerSign * turnRateRadPerSec * safeDt;
  }

  // Smooth throttle acceleration along local +X
  if (Math.abs(throttle) > 0.01) {
    const targetSpeed = throttle * 0.42; // 42 cm/s comfortable lab bench cruise speed
    rt.velocityForward = THREE.MathUtils.damp(
      rt.velocityForward,
      targetSpeed,
      8.5,
      safeDt,
    );
    rt.rolling = true;
    rt.windingActive = false;
    rt.pullBarGroup.visible = false;
    rt.pullArrowGroup.visible = false;
  }

  return Math.abs(throttle) > 0.01 || Math.abs(steer) > 0.01;
}

/**
 * Per-frame 60FPS update for all Friction tools (`friction-wood-block`, `rolls-royce-phantom`)
 * on the OpenLab 3D bench.
 */
export function stepFrictionToolsWorld(
  entries: Array<{
    instanceId: string;
    archetype: string;
    group: THREE.Object3D;
    isBeingDragged: boolean;
  }>,
  dt: number,
  onPersistPosition?: (instanceId: string, pos: [number, number, number]) => void,
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

  for (const entry of entries) {
    if (entry.archetype === 'friction-wood-block') {
      const rt = getWoodBlockRuntime(entry.group);
      if (!rt) continue;

      // Smooth 90° tilt animation between flat (12×6 = 72 cm²) and edge (12×3 = 36 cm²)
      const targetTilt = rt.onEdge ? Math.PI / 2 : 0;
      if (Math.abs(rt.tiltAngleRad - targetTilt) > 0.0005) {
        rt.tiltAngleRad = THREE.MathUtils.damp(
          rt.tiltAngleRad,
          targetTilt,
          12,
          safeDt,
        );
        if (Math.abs(rt.tiltAngleRad - targetTilt) <= 0.001) {
          rt.tiltAngleRad = targetTilt;
        }
        rt.rig.setTiltAngle(rt.tiltAngleRad);
      }

      // Sliding friction deceleration (38 cm/s² = 0.38 m/s²)
      if (rt.sliding && !entry.isBeingDragged) {
        const speed = Math.hypot(rt.velocityX, rt.velocityZ);
        if (speed <= 0.005) {
          rt.velocityX = 0;
          rt.velocityZ = 0;
          rt.sliding = false;
          rt.lastSpeedCmps = 0;
          onPersistPosition?.(entry.instanceId, [
            entry.group.position.x,
            entry.group.position.y,
            entry.group.position.z,
          ]);
        } else {
          const decelStep = WOOD_SLIDE_DECEL_MPS2 * safeDt;
          const nextSpeed = Math.max(0, speed - decelStep);
          const ratio = nextSpeed / speed;
          const avgSpeed = (speed + nextSpeed) * 0.5;
          const dirX = rt.velocityX / speed;
          const dirZ = rt.velocityZ / speed;

          const nextX = entry.group.position.x + dirX * avgSpeed * safeDt;
          const nextZ = entry.group.position.z + dirZ * avgSpeed * safeDt;

          const clampedX = THREE.MathUtils.clamp(nextX, -BENCH_LIMIT_X, BENCH_LIMIT_X);
          const clampedZ = THREE.MathUtils.clamp(nextZ, -BENCH_LIMIT_Z, BENCH_LIMIT_Z);
          const movedM = Math.hypot(
            clampedX - entry.group.position.x,
            clampedZ - entry.group.position.z,
          );
          entry.group.position.x = clampedX;
          entry.group.position.z = clampedZ;
          rt.lastSlideDistanceCm += movedM * 100;

          if (clampedX !== nextX || clampedZ !== nextZ || nextSpeed <= 0.005) {
            rt.velocityX = 0;
            rt.velocityZ = 0;
            rt.sliding = false;
            rt.lastSpeedCmps = 0;
            onPersistPosition?.(entry.instanceId, [
              entry.group.position.x,
              entry.group.position.y,
              entry.group.position.z,
            ]);
          } else {
            rt.velocityX *= ratio;
            rt.velocityZ *= ratio;
            rt.lastSpeedCmps = nextSpeed * 100;
          }
        }
      } else if (entry.isBeingDragged) {
        rt.velocityX = 0;
        rt.velocityZ = 0;
        rt.sliding = false;
        rt.lastSpeedCmps = 0;
      }

      frictionTelemetryMap.set(entry.instanceId, {
        archetype: 'friction-wood-block',
        woodOnEdge: rt.onEdge,
        contactAreaCm2: rt.onEdge ? 36 : 72,
        isMoving: rt.sliding,
        speedCmps: rt.lastSpeedCmps,
        distanceCm: rt.lastSlideDistanceCm,
      });
    } else if (entry.archetype === 'rolls-royce-phantom') {
      const rt = getRollsRoyceRuntime(entry.group);
      if (!rt) continue;

      // Always keep all 4 tires planted flush on the workbench plane (no sinking, floating, or tilting)
      entry.group.position.y = BENCH_SURFACE_Y;
      entry.group.rotation.x = 0;
      entry.group.rotation.z = 0;

      // Keep car strictly within rotated safe bench footprint even after rotation
      const yaw = entry.group.rotation.y;
      const safeNow = clampCarToSafeBench(
        entry.group.position.x,
        entry.group.position.z,
        yaw,
      );
      if (safeNow.clamped) {
        entry.group.position.x = safeNow.x;
        entry.group.position.z = safeNow.z;
      }

      // Smooth 2-door opening/closing animation (lerp/damp between 0° and 60°)
      const targetDoor = rt.doorsOpen ? 1 : 0;
      if (Math.abs(rt.doorProgress - targetDoor) > 0.0005) {
        rt.doorProgress = THREE.MathUtils.damp(
          rt.doorProgress,
          targetDoor,
          8.5,
          safeDt,
        );
        if (Math.abs(rt.doorProgress - targetDoor) <= 0.001) {
          rt.doorProgress = targetDoor;
        }
        rt.rig.setDoorOpenProgress(rt.doorProgress);
      }

      // Natural rolling-friction glide along car's local +X axis with soft edge braking
      if (rt.rolling && !entry.isBeingDragged && !rt.windingActive) {
        const speed = rt.velocityForward;
        if (Math.abs(speed) <= 0.004) {
          rt.velocityForward = 0;
          rt.rolling = false;
          rt.lastSpeedCmps = 0;
          onPersistPosition?.(entry.instanceId, [
            entry.group.position.x,
            BENCH_SURFACE_Y,
            entry.group.position.z,
          ]);
        } else {
          const sign = Math.sign(speed);
          const mag = Math.abs(speed);

          // Car local +X in world XZ plane: (cos(rotY), -sin(rotY))
          const fwdX = Math.cos(yaw);
          const fwdZ = -Math.sin(yaw);
          const travelDirX = sign * fwdX;
          const travelDirZ = sign * fwdZ;

          // Compute exact distance remaining to safe tabletop edge in travel direction
          const distToEdgeM = computeCarDistanceToSafeEdge(
            entry.group.position.x,
            entry.group.position.z,
            travelDirX,
            travelDirZ,
            yaw,
          );

          // Apply smooth protective braking when entering the edge safety zone so the car
          // decelerates gently to a stop right before the table edge (never falls off!)
          let effectiveDecel = CAR_ROLL_DECEL_MPS2;
          if (distToEdgeM < CAR_EDGE_BRAKE_ZONE_M) {
            const safeStopDist = Math.max(distToEdgeM, 0.012);
            const edgeBrakeDecel = (mag * mag) / (2 * safeStopDist) + 0.18;
            effectiveDecel = Math.max(effectiveDecel, edgeBrakeDecel);
          }

          const nextMag = Math.max(0, mag - effectiveDecel * safeDt);
          const avgMag = (mag + nextMag) * 0.5;
          const stepDistM = sign * avgMag * safeDt;

          const prevX = entry.group.position.x;
          const prevZ = entry.group.position.z;
          const nextX = prevX + fwdX * stepDistM;
          const nextZ = prevZ + fwdZ * stepDistM;

          const clampedPos = clampCarToSafeBench(nextX, nextZ, yaw);
          entry.group.position.x = clampedPos.x;
          entry.group.position.z = clampedPos.z;
          entry.group.position.y = BENCH_SURFACE_Y;

          // Actual signed displacement along car's forward axis => exact Δθ = Δs / R
          const actualSignedDistM =
            (clampedPos.x - prevX) * fwdX + (clampedPos.z - prevZ) * fwdZ;
          rt.rig.spinWheelsByDeltaX(actualSignedDistM * 100);
          rt.lastRollDistanceCm += Math.abs(actualSignedDistM) * 100;

          if (clampedPos.clamped || nextMag <= 0.004) {
            rt.velocityForward = 0;
            rt.rolling = false;
            rt.lastSpeedCmps = 0;
            onPersistPosition?.(entry.instanceId, [
              entry.group.position.x,
              BENCH_SURFACE_Y,
              entry.group.position.z,
            ]);
          } else {
            rt.velocityForward = sign * nextMag;
            rt.lastSpeedCmps = nextMag * 100;
          }
        }
      } else if (entry.isBeingDragged && !rt.windingActive) {
        rt.velocityForward = 0;
        rt.rolling = false;
        rt.lastSpeedCmps = 0;
      }

      frictionTelemetryMap.set(entry.instanceId, {
        archetype: 'rolls-royce-phantom',
        doorsOpen: rt.doorsOpen,
        pullbackPct: Math.round(rt.pullbackRatio * 100),
        isMoving: rt.rolling,
        speedCmps: rt.lastSpeedCmps,
        distanceCm: rt.lastRollDistanceCm,
      });
    }
  }
}
