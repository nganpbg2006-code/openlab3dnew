import * as THREE from 'three';

interface AirParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseScale: number;
  threshold: number; // Visible only when airDensity > threshold
}

interface SoundWaveRing {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  phase: number; // 0..1 expansion lifecycle
}

export interface PhysicsEffectsRig {
  group: THREE.Group;
  update: (
    dt: number,
    airDensity: number,
    waveStrength: number,
    pumpRunning: boolean,
    restoringAir: boolean,
  ) => void;
}

const _dummy = new THREE.Object3D();
const _tmpPos = new THREE.Vector3();

/**
 * Builds scientifically accurate 3D physics visualizations:
 * 1. Air molecules inside the bell jar (InstancedMesh) moving via thermal motion,
 *    pulled toward the bottom intake port when pumping, scaling down to 0 in ideal vacuum.
 * 2. Airflow droplets moving through both vacuum hoses when pumping or restoring air.
 * 3. Concentric 3D sound wavefront rings radiating from the ringing bells.
 *    STRICT SCIENTIFIC RULE: When waveStrength <= 0.002 (ideal vacuum or clock off),
 *    ZERO sound waves are drawn through the vacuum.
 */
export function buildPhysicsEffects(
  bellJarWorldPos: THREE.Vector3,
  jarInnerRadius: number,
  jarBottomY: number,
  jarCylTopY: number,
  alarmBellCenterWorld: THREE.Vector3,
  hoseCurve1: THREE.CatmullRomCurve3,
  hoseCurve2: THREE.CatmullRomCurve3,
): PhysicsEffectsRig {
  const group = new THREE.Group();
  group.name = 'PhysicsEffectsGroup';

  // --- 1. Air Molecules Inside Bell Jar (InstancedMesh) ---
  const AIR_COUNT = 220;
  const airGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const airMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const airInstanced = new THREE.InstancedMesh(airGeo, airMat, AIR_COUNT);
  airInstanced.frustumCulled = false;
  airInstanced.renderOrder = 5;

  const particles: AirParticle[] = [];
  const domeTop = jarCylTopY + jarInnerRadius;

  const sampleInsideJar = () => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const y = jarBottomY + Math.random() * (domeTop - jarBottomY - 0.12);
      let maxR = jarInnerRadius;
      if (y > jarCylTopY) {
        const dy = y - jarCylTopY;
        maxR = Math.sqrt(Math.max(0.02, jarInnerRadius * jarInnerRadius - dy * dy));
      }
      const r = Math.sqrt(Math.random()) * Math.max(0.08, maxR - 0.06);
      const theta = Math.random() * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;

      // Avoid spawning inside the alarm clock solid core
      const distClock = Math.hypot(x, y - 1.28, z);
      if (distClock > 0.76 || y > 2.25) {
        return { x, y, z };
      }
    }
    return { x: 0.9, y: 2.3, z: 0.3 };
  };

  for (let i = 0; i < AIR_COUNT; i++) {
    const p = sampleInsideJar();
    const speed = 0.42 + Math.random() * 0.55;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    particles.push({
      x: p.x,
      y: p.y,
      z: p.z,
      vx: Math.sin(phi) * Math.cos(theta) * speed,
      vy: Math.cos(phi) * speed,
      vz: Math.sin(phi) * Math.sin(theta) * speed,
      baseScale: 0.78 + Math.random() * 0.52,
      // Spread thresholds evenly from 0.006 to 0.995 so at 0.005 (ideal vacuum) ZERO particles show
      threshold: 0.006 + (i / AIR_COUNT) * 0.985,
    });
  }
  group.add(airInstanced);

  // --- 2. Airflow Stream Particles Traveling Inside Vacuum Hoses ---
  const FLOW_COUNT = 28;
  const flowGeo = new THREE.SphereGeometry(0.038, 8, 8);
  const flowMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.85,
  });
  const flowInstanced = new THREE.InstancedMesh(flowGeo, flowMat, FLOW_COUNT);
  flowInstanced.frustumCulled = false;
  flowInstanced.renderOrder = 6;
  const flowOffsets = new Float32Array(FLOW_COUNT);
  for (let i = 0; i < FLOW_COUNT; i++) {
    flowOffsets[i] = i / FLOW_COUNT;
  }
  group.add(flowInstanced);

  // --- 3. Concentric 3D Acoustic Sound Wavefronts ---
  // Multi-oriented translucent rings radiating symmetrically around the vibrating bells
  const soundWavesGroup = new THREE.Group();
  soundWavesGroup.position.copy(alarmBellCenterWorld);
  group.add(soundWavesGroup);

  const WAVE_COUNT = 6;
  const waveRings: SoundWaveRing[] = [];
  const ringGeo = new THREE.TorusGeometry(1.0, 0.018, 12, 64);

  for (let i = 0; i < WAVE_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x0284c7 : 0x0ea5e9,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.renderOrder = 14;
    // Slight varied tilts so sound waves feel volumetric in 3D from any orbit angle
    ring.rotation.x = (i % 3) * 0.24 - 0.24;
    ring.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.16;
    soundWavesGroup.add(ring);
    waveRings.push({
      mesh: ring,
      material: mat,
      phase: i / WAVE_COUNT,
    });
  }

  // Secondary subtle outer acoustic wave rings (propagating outside bell jar only when air is present)
  const OUTER_WAVE_COUNT = 4;
  const outerWaveRings: SoundWaveRing[] = [];
  for (let i = 0; i < OUTER_WAVE_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0369a1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.renderOrder = 15;
    ring.rotation.y = (i % 2 === 0 ? 0.15 : -0.15);
    soundWavesGroup.add(ring);
    outerWaveRings.push({
      mesh: ring,
      material: mat,
      phase: i / OUTER_WAVE_COUNT,
    });
  }

  let flowPhase = 0;

  const update = (
    dt: number,
    airDensity: number,
    waveStrength: number,
    pumpRunning: boolean,
    restoringAir: boolean,
  ) => {
    const clampedDt = Math.min(dt, 0.05);

    // 1. Update Air Molecules inside Bell Jar
    const isSuctionActive = pumpRunning && airDensity > 0.006;
    const isIntakeActive = restoringAir && airDensity < 0.995;

    for (let i = 0; i < AIR_COUNT; i++) {
      const p = particles[i];
      const active = airDensity > p.threshold;

      if (!active) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        airInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      // Suction pulls air downward toward the central exhaust port at bottom
      if (isSuctionActive) {
        p.vx += -p.x * 0.65 * clampedDt;
        p.vz += -p.z * 0.65 * clampedDt;
        p.vy -= 1.15 * clampedDt;
      } else if (isIntakeActive) {
        // Air rushes upward and swirls outward from the intake valve
        p.vy += 1.05 * clampedDt;
        p.vx += (Math.random() - 0.5) * 1.4 * clampedDt;
        p.vz += (Math.random() - 0.5) * 1.4 * clampedDt;
      } else {
        // Gentle thermal agitation
        p.vx += (Math.random() - 0.5) * 0.6 * clampedDt;
        p.vy += (Math.random() - 0.5) * 0.6 * clampedDt;
        p.vz += (Math.random() - 0.5) * 0.6 * clampedDt;
      }

      // Clamp particle speed for realistic calm molecular motion
      const speed = Math.hypot(p.vx, p.vy, p.vz);
      const maxSpeed = isSuctionActive || isIntakeActive ? 1.55 : 0.92;
      if (speed > maxSpeed) {
        const s = maxSpeed / speed;
        p.vx *= s;
        p.vy *= s;
        p.vz *= s;
      }

      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.z += p.vz * clampedDt;

      // Confine strictly inside bell jar interior (cylinder + hemispherical dome)
      if (p.y < jarBottomY) {
        if (isSuctionActive) {
          // Respawn near top while pumping so continuous downward evacuation is visible
          const respawn = sampleInsideJar();
          p.x = respawn.x;
          p.y = jarCylTopY + Math.random() * (jarInnerRadius * 0.65);
          p.z = respawn.z;
          p.vy = -0.35;
        } else {
          p.y = jarBottomY;
          p.vy = Math.abs(p.vy);
        }
      }

      if (p.y <= jarCylTopY) {
        const r = Math.hypot(p.x, p.z);
        if (r > jarInnerRadius) {
          const nx = p.x / r;
          const nz = p.z / r;
          p.x = nx * jarInnerRadius;
          p.z = nz * jarInnerRadius;
          const dot = p.vx * nx + p.vz * nz;
          if (dot > 0) {
            p.vx -= 2 * dot * nx;
            p.vz -= 2 * dot * nz;
          }
        }
      } else {
        const dy = p.y - jarCylTopY;
        const dist = Math.hypot(p.x, dy, p.z);
        if (dist > jarInnerRadius) {
          const nx = p.x / dist;
          const ny = dy / dist;
          const nz = p.z / dist;
          p.x = nx * jarInnerRadius;
          p.y = jarCylTopY + ny * jarInnerRadius;
          p.z = nz * jarInnerRadius;
          const dot = p.vx * nx + p.vy * ny + p.vz * nz;
          if (dot > 0) {
            p.vx -= 2 * dot * nx;
            p.vy -= 2 * dot * ny;
            p.vz -= 2 * dot * nz;
          }
        }
      }

      // Smoothly shrink molecules just before they disappear
      const fadeMargin = Math.min(1, (airDensity - p.threshold) / 0.05);
      _dummy.position.set(
        bellJarWorldPos.x + p.x,
        p.y,
        bellJarWorldPos.z + p.z,
      );
      _dummy.scale.setScalar(p.baseScale * fadeMargin);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      airInstanced.setMatrixAt(i, _dummy.matrix);
    }
    airInstanced.instanceMatrix.needsUpdate = true;

    // 2. Update Vacuum Hose Airflow Indicators
    const showFlow = isSuctionActive || isIntakeActive;
    flowInstanced.visible = showFlow;
    if (showFlow) {
      const dir = isSuctionActive ? 1 : -1;
      flowPhase = (flowPhase + dir * clampedDt * 0.72 + 10) % 1;
      flowMat.color.setHex(isSuctionActive ? 0x0ea5e9 : 0x10b981);

      for (let i = 0; i < FLOW_COUNT; i++) {
        const uTotal = (flowOffsets[i] + flowPhase) % 1;
        if (uTotal < 0.45) {
          hoseCurve1.getPoint(uTotal / 0.45, _tmpPos);
        } else {
          hoseCurve2.getPoint((uTotal - 0.45) / 0.55, _tmpPos);
        }
        _dummy.position.copy(_tmpPos);
        _dummy.scale.setScalar(0.85);
        _dummy.updateMatrix();
        flowInstanced.setMatrixAt(i, _dummy.matrix);
      }
      flowInstanced.instanceMatrix.needsUpdate = true;
    }

    // 3. Update Acoustic Sound Wavefronts
    // STRICT SCIENTIFIC ACCURACY: No sound waves rendered in ideal vacuum (waveStrength <= 0.002)
    const hasWaves = waveStrength > 0.002;
    soundWavesGroup.visible = hasWaves;

    if (hasWaves) {
      const waveSpeed = 0.62;
      // Inner waves radiating from clock bells through the air inside the jar
      for (let i = 0; i < WAVE_COUNT; i++) {
        const w = waveRings[i];
        w.phase = (w.phase + clampedDt * waveSpeed) % 1;

        // Radius shrinks slightly when air is very thin so waves never look strong in near-vacuum
        const maxInnerRadius = 0.58 + 0.78 * Math.pow(waveStrength, 0.45);
        const radius = 0.34 + w.phase * (maxInnerRadius - 0.34);
        w.mesh.scale.setScalar(radius);

        // Smooth fade-in and fade-out envelope scaled by waveStrength
        const envelope = Math.sin(w.phase * Math.PI);
        w.material.opacity = envelope * waveStrength * 0.78;
      }

      // Outer waves transmitted outside the bell jar to observer (fade rapidly as air gets thin)
      const outerTransmit = Math.max(0, (waveStrength - 0.08) / 0.92);
      for (let i = 0; i < OUTER_WAVE_COUNT; i++) {
        const w = outerWaveRings[i];
        w.phase = (w.phase + clampedDt * (waveSpeed * 0.75)) % 1;
        if (outerTransmit <= 0.01) {
          w.mesh.visible = false;
          continue;
        }
        w.mesh.visible = true;
        const radius = 1.56 + w.phase * (1.25 * outerTransmit + 0.35);
        w.mesh.scale.setScalar(radius);
        const envelope = Math.sin(w.phase * Math.PI);
        w.material.opacity = envelope * outerTransmit * 0.45;
      }
    }
  };

  return {
    group,
    update,
  };
}
