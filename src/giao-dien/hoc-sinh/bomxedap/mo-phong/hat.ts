import * as THREE from 'three';
import { SimulationState, P0_ATM, P_MAX_SAFE } from './vat-ly';
import {
  TIRE_WALL_THICKNESS,
  computeTireProfileAtAngle,
} from './bien-dang-lop-xe';

export interface PumpSceneGeometryConstants {
  pumpX: number;
  cylinderInnerRadius: number;
  chamberFloorY: number;
  pistonMinUndersideY: number;
  pistonStrokeSpan: number;
  topCapY: number;
  topVentLocalX: number;
  pistonHoleLocalX: number;
  outletPortY: number;
  hoseCurve: THREE.CatmullRomCurve3;
  tireCenterX: number;
  tireCenterY: number;
  tireMajorRadius: number;
  tireInnerTubeRadius: number;
  tireValveAngle: number;
}

interface ChamberParticle {
  // Normalized cylinder coordinates: r in [0, 0.86], theta in [0, 2*PI], hFrac in [0.06, 0.94]
  r: number;
  theta: number;
  hFrac: number;
  vr: number;
  vTheta: number;
  vH: number;
  phase: number;
}

interface StreamParticle {
  t: number; // progress along path [0, 1]
  speed: number;
  offsetX: number;
  offsetZ: number;
  active: boolean;
}

interface TireParticle {
  phi: number; // angle around wheel [0, 2*PI]
  rLocal: number; // radial offset inside tube [0, 0.78]
  alpha: number; // tube cross-section angle (kept in back/mid cutaway half)
  vPhi: number;
  vAlpha: number;
  phase: number;
}

const MAX_INTAKE_STREAM = 34;
const MAX_CHAMBER_PARTICLES = 96;
const MAX_HOSE_STREAM = 36;
const MAX_TIRE_PARTICLES = 180;
const TOTAL_INSTANCES =
  MAX_INTAKE_STREAM +
  MAX_CHAMBER_PARTICLES +
  MAX_HOSE_STREAM +
  MAX_TIRE_PARTICLES;

// Reusable module-scope math objects (zero GC in render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _curvePos = new THREE.Vector3();
const _colorNormal = new THREE.Color('#2596eb');
const _colorAmbient = new THREE.Color('#38bdf8');
const _colorCompressed = new THREE.Color('#0284c7');
const _colorHigh = new THREE.Color('#0369a1');
const _colorDanger = new THREE.Color('#dc2626');

export class AirParticleSystem {
  public readonly mesh: THREE.InstancedMesh;
  private readonly cfg: PumpSceneGeometryConstants;
  private readonly intakeParticles: StreamParticle[] = [];
  private readonly chamberParticles: ChamberParticle[] = [];
  private readonly hoseParticles: StreamParticle[] = [];
  private readonly tireParticles: TireParticle[] = [];
  private elapsed = 0;

  constructor(cfg: PumpSceneGeometryConstants) {
    this.cfg = cfg;

    const geo = new THREE.SphereGeometry(0.068, 12, 10);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.08,
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 0.14,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, TOTAL_INSTANCES);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // Initialize Intake stream pool
    for (let i = 0; i < MAX_INTAKE_STREAM; i++) {
      this.intakeParticles.push({
        t: i / MAX_INTAKE_STREAM,
        speed: 0.85 + Math.random() * 0.35,
        offsetX: (Math.random() - 0.5) * 0.18,
        offsetZ: (Math.random() - 0.5) * 0.16 - 0.05,
        active: false,
      });
    }

    // Initialize Lower Pump Chamber pool
    for (let i = 0; i < MAX_CHAMBER_PARTICLES; i++) {
      // Keep particles mostly in the back/mid cutaway volume (theta in [0.15, PI - 0.15] -> -Z half, plus slight front margin)
      this.chamberParticles.push({
        r: 0.12 + Math.sqrt(Math.random()) * 0.72,
        theta: 0.12 + Math.random() * (Math.PI - 0.24),
        hFrac: 0.06 + Math.random() * 0.88,
        vr: (Math.random() - 0.5) * 0.35,
        vTheta: (Math.random() - 0.5) * 0.9,
        vH: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Initialize Hose stream pool
    for (let i = 0; i < MAX_HOSE_STREAM; i++) {
      this.hoseParticles.push({
        t: i / MAX_HOSE_STREAM,
        speed: 0.95 + Math.random() * 0.35,
        offsetX: (Math.random() - 0.5) * 0.06,
        offsetZ: (Math.random() - 0.5) * 0.06 - 0.03,
        active: false,
      });
    }

    // Initialize Tire interior pool
    for (let i = 0; i < MAX_TIRE_PARTICLES; i++) {
      this.tireParticles.push({
        phi: Math.random() * Math.PI * 2,
        rLocal: Math.random() * 0.72,
        // Keep in visible back half of cutaway tube cross-section
        alpha: Math.PI * 0.6 + Math.random() * Math.PI * 0.8,
        vPhi: (Math.random() - 0.5) * 0.9,
        vAlpha: (Math.random() - 0.5) * 1.4,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Hide all initially until first update
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < TOTAL_INSTANCES; i++) {
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, _colorNormal);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public update(
    state: SimulationState,
    dt: number,
    wheelCenterY = this.cfg.tireCenterY,
    tireInflation = 0,
    tirePulse = 0
  ): void {
    const safeDt = Math.min(dt, 0.05);
    this.elapsed += safeDt;

    const pistonUndersideY =
      this.cfg.pistonMinUndersideY +
      (state.yPiston - 0.05) * (this.cfg.pistonStrokeSpan / 0.95);
    const chamberHeight = Math.max(0.18, pistonUndersideY - this.cfg.chamberFloorY);

    let idx = 0;

    // ------------------------------------------------------------------
    // 1. INTAKE STREAM (Above top cap -> through left top vent -> through piston hole)
    // ------------------------------------------------------------------
    const intakeActive = state.inletValveOpen;
    const intakeSpeedScale = intakeActive
      ? Math.max(0.85, Math.min(2.6, 0.9 + state.inletFlow * 1.4))
      : 0;

    for (let i = 0; i < MAX_INTAKE_STREAM; i++) {
      const p = this.intakeParticles[i];
      if (intakeActive) {
        p.t += safeDt * p.speed * intakeSpeedScale * 0.95;
        if (p.t > 1) p.t -= 1;

        // Path: from y = topCapY + 0.85 down through topCap vent to pistonUndersideY - 0.25
        const startY = this.cfg.topCapY + 0.78;
        const endY = Math.max(this.cfg.chamberFloorY + 0.14, pistonUndersideY - 0.32);
        const curY = THREE.MathUtils.lerp(startY, endY, p.t);

        // Funnel slightly toward the vent hole as it passes through top cap and piston hole
        const funnel =
          p.t < 0.25
            ? THREE.MathUtils.lerp(1.5, 0.45, p.t / 0.25)
            : p.t > 0.78
              ? THREE.MathUtils.lerp(0.55, 1.35, (p.t - 0.78) / 0.22)
              : 0.65;

        const baseX = this.cfg.pumpX + this.cfg.pistonHoleLocalX;
        const x = baseX + p.offsetX * funnel;
        const z = -0.14 + p.offsetZ * funnel;
        const scale =
          p.t < 0.08
            ? p.t / 0.08
            : p.t > 0.9
              ? (1 - p.t) / 0.1
              : 1.0;

        _dummy.position.set(x, curY, z);
        _dummy.scale.setScalar(scale * 0.92);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(idx, _dummy.matrix);
        this.mesh.setColorAt(idx, _colorAmbient);
      } else {
        // Show 8 faint ambient molecules hovering softly above the intake vent
        if (i < 8) {
          const baseX = this.cfg.pumpX + this.cfg.pistonHoleLocalX;
          const hoverY =
            this.cfg.topCapY +
            0.35 +
            (i % 4) * 0.17 +
            Math.sin(this.elapsed * 1.6 + i * 1.4) * 0.05;
          const hoverX =
            baseX + Math.cos(this.elapsed * 1.1 + i * 2.1) * 0.22;
          const hoverZ = -0.1 + Math.sin(this.elapsed * 0.9 + i) * 0.12;
          _dummy.position.set(hoverX, hoverY, hoverZ);
          _dummy.scale.setScalar(0.72);
          _dummy.updateMatrix();
          this.mesh.setMatrixAt(idx, _dummy.matrix);
          this.mesh.setColorAt(idx, _colorAmbient);
        } else {
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          this.mesh.setMatrixAt(idx, _dummy.matrix);
        }
      }
      idx++;
    }

    // ------------------------------------------------------------------
    // 2. LOWER PUMP CHAMBER (Count proportional to nPump, packed tightly as V drops)
    // ------------------------------------------------------------------
    // At full stroke (nPump = 1.0), show ~72 particles; at dead space (nPump = 0.05), show ~8 particles
    const visibleChamberCount = Math.max(
      6,
      Math.min(MAX_CHAMBER_PARTICLES, Math.round(state.nPump * 72))
    );
    const pumpThermal = 1.0 + Math.max(0, state.pPump - P0_ATM) * 0.7;
    const pumpPressFrac = THREE.MathUtils.clamp(
      (state.pPump - P0_ATM) / (P_MAX_SAFE - P0_ATM),
      0,
      1
    );
    _color.copy(_colorNormal).lerp(_colorHigh, pumpPressFrac);
    if (state.pPump > 3.5) {
      _color.lerp(_colorDanger, (state.pPump - 3.5) / 0.8);
    }

    for (let i = 0; i < MAX_CHAMBER_PARTICLES; i++) {
      const p = this.chamberParticles[i];
      if (i < visibleChamberCount) {
        p.r += p.vr * safeDt * pumpThermal;
        p.theta += p.vTheta * safeDt * pumpThermal;
        p.hFrac += p.vH * safeDt * pumpThermal;

        // Drift right toward outlet port when exhausting
        if (state.outletValveOpen) {
          p.theta -= safeDt * 1.3;
          p.hFrac -= safeDt * 0.5;
        }

        if (p.r < 0.08) {
          p.r = 0.08;
          p.vr = Math.abs(p.vr);
        } else if (p.r > 0.84) {
          p.r = 0.84;
          p.vr = -Math.abs(p.vr);
        }

        if (p.theta < 0.14) {
          p.theta = 0.14;
          p.vTheta = Math.abs(p.vTheta);
        } else if (p.theta > Math.PI - 0.14) {
          p.theta = Math.PI - 0.14;
          p.vTheta = -Math.abs(p.vTheta);
        }

        if (p.hFrac < 0.07) {
          p.hFrac = 0.07;
          p.vH = Math.abs(p.vH);
        } else if (p.hFrac > 0.93) {
          p.hFrac = 0.93;
          p.vH = -Math.abs(p.vH);
        }

        const worldR = p.r * (this.cfg.cylinderInnerRadius - 0.1);
        const x = this.cfg.pumpX + Math.cos(p.theta) * worldR;
        const z = -Math.sin(p.theta) * worldR; // back half (-Z) so cutaway interior stays crisp
        const y = this.cfg.chamberFloorY + 0.06 + p.hFrac * (chamberHeight - 0.12);

        _dummy.position.set(x, y, z);
        _dummy.scale.setScalar(0.95);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(idx, _dummy.matrix);
        this.mesh.setColorAt(idx, _color);
      } else {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(idx, _dummy.matrix);
      }
      idx++;
    }

    // ------------------------------------------------------------------
    // 3. OUTLET HOSE STREAM (From outlet valve along hose curve into tire valve)
    // ------------------------------------------------------------------
    const exhaustActive = state.outletValveOpen;
    const exhaustSpeed = exhaustActive
      ? Math.max(1.0, Math.min(3.2, 1.0 + state.outletFlow * 1.5))
      : 0;

    for (let i = 0; i < MAX_HOSE_STREAM; i++) {
      const p = this.hoseParticles[i];
      if (exhaustActive) {
        p.t += safeDt * p.speed * exhaustSpeed * 0.95;
        if (p.t > 1) p.t -= 1;

        this.cfg.hoseCurve.getPointAt(p.t, _curvePos);
        const scale =
          p.t < 0.06 ? p.t / 0.06 : p.t > 0.94 ? (1 - p.t) / 0.06 : 1.0;

        _dummy.position.set(
          _curvePos.x + p.offsetX,
          _curvePos.y + Math.sin(p.t * 14 + i) * 0.035,
          _curvePos.z + p.offsetZ
        );
        _dummy.scale.setScalar(scale * 0.86);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(idx, _dummy.matrix);
        this.mesh.setColorAt(idx, _colorCompressed);
      } else {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(idx, _dummy.matrix);
      }
      idx++;
    }

    // ------------------------------------------------------------------
    // 4. TIRE INTERIOR CAVITY (Count proportional to pTire, fixed tire volume!)
    // ------------------------------------------------------------------
    // At pTire = 1.0 atm -> ~32 particles; at pTire = 4.0 atm -> 180 densely packed particles!
    const tireDensityFrac = THREE.MathUtils.clamp(
      (state.pTire - 0.5) / (P_MAX_SAFE - 0.5),
      0.12,
      1.0
    );
    const visibleTireCount = Math.max(
      24,
      Math.min(MAX_TIRE_PARTICLES, Math.round(tireDensityFrac * MAX_TIRE_PARTICLES))
    );
    const tireSpeedScale = 0.8 + (state.pTire - P0_ATM) * 0.55;
    const tirePressFrac = THREE.MathUtils.clamp(
      (state.pTire - P0_ATM) / (P_MAX_SAFE - P0_ATM),
      0,
      1
    );
    _color.copy(_colorNormal).lerp(_colorHigh, tirePressFrac);
    if (state.pTire >= 3.35) {
      _color.lerp(_colorDanger, THREE.MathUtils.clamp((state.pTire - 3.35) / 0.65, 0, 1));
    }

    for (let i = 0; i < MAX_TIRE_PARTICLES; i++) {
      const p = this.tireParticles[i];
      if (i < visibleTireCount) {
        p.phi += p.vPhi * safeDt * tireSpeedScale;
        p.alpha += p.vAlpha * safeDt * tireSpeedScale;
        if (p.alpha < Math.PI * 0.62) {
          p.alpha = Math.PI * 0.62;
          p.vAlpha = Math.abs(p.vAlpha);
        } else if (p.alpha > Math.PI * 1.38) {
          p.alpha = Math.PI * 1.38;
          p.vAlpha = -Math.abs(p.vAlpha);
        }

        const slice = computeTireProfileAtAngle(p.phi, tireInflation, tirePulse);
        const innerSpanR = Math.max(0.025, slice.halfRadial - TIRE_WALL_THICKNESS * 0.85);
        const innerDepthZ = Math.max(0.04, slice.halfDepthZ - TIRE_WALL_THICKNESS * 0.85);

        const radialOffset = Math.cos(p.alpha * 2) * p.rLocal * innerSpanR * 0.72;
        const zOffset = -0.04 - Math.abs(Math.sin(p.alpha)) * p.rLocal * innerDepthZ * 0.78;

        const rMajor = slice.rMid + radialOffset;
        const x = this.cfg.tireCenterX + Math.cos(p.phi) * rMajor;
        const y = wheelCenterY + Math.sin(p.phi) * rMajor;

        _dummy.position.set(x, y, zOffset);
        _dummy.scale.setScalar(0.75 + tireInflation * 0.22);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(idx, _dummy.matrix);
        this.mesh.setColorAt(idx, _color);
      } else {
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(idx, _dummy.matrix);
      }
      idx++;
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    if (Array.isArray(this.mesh.material)) {
      this.mesh.material.forEach((m) => m.dispose());
    } else {
      this.mesh.material.dispose();
    }
  }
}
