import * as THREE from 'three';
import {
  createFishSkinTexture,
  createSeabedBumpTexture,
  createSeabedSandTexture,
  createSeaFanTexture,
  createShipSideDecalTexture,
  createSkyDomeTexture,
  createSonarConeTexture,
  createStrataCrossSectionTexture,
  createSunbeamTexture,
  createWakeFoamTexture,
  createWaterNormalTexture,
  createWaterVolumeTexture,
  FishSpecies,
} from './van-thu-tuc';
import { SOUND_SPEED_SEA, WavePhase } from '../kieu-du-lieu/mo-phong';

export interface OceanSceneState {
  phase: WavePhase;
  elapsedPhysical: number;
  totalPhysical: number;
  currentDepthMeters: number;
  pulseDepthMeters: number;
}

export interface OceanLabelPositions {
  sonar: THREE.Vector3;
  outgoing: THREE.Vector3;
  reflected: THREE.Vector3;
  seabed: THREE.Vector3;
  showOutgoing: boolean;
  showReflected: boolean;
}

const BLOCK_HALF_W = 10.5;
const BLOCK_HALF_D = 4.6;
const WATER_Y = 3.2;
const WATER_SEG_X = 72;
const WATER_SEG_Z = 30;
const EMITTER_LOCAL_Y = -0.62;
const MIN_DEPTH_M = 150;
const MAX_DEPTH_M = 3000;
const MIN_SEABED_DIST = 2.6;
const MAX_SEABED_DIST = 8.4;

interface WaveSample {
  y: number;
  dhdx: number;
  dhdz: number;
}

/** 4-train Stokes 2nd-order ocean wave height (sharper crests, broader troughs) */
function sampleOceanWaveHeight(x: number, z: number, t: number): number {
  const p1 = x * 0.85 + z * 0.34 + t * 2.1;
  const p2 = -x * 0.52 + z * 1.05 - t * 1.65;
  const p3 = x * 1.55 - z * 0.92 + t * 2.75;
  const p4 = x * 2.45 + z * 1.65 - t * 3.35;

  return (
    0.145 * (Math.sin(p1) - 0.28 * Math.cos(2 * p1)) +
    0.088 * (Math.sin(p2) - 0.24 * Math.cos(2 * p2)) +
    0.052 * (Math.sin(p3) - 0.2 * Math.cos(2 * p3)) +
    0.028 * (Math.sin(p4) - 0.14 * Math.cos(2 * p4))
  );
}

/** Zero-GC Stokes ocean wave height + exact analytical partial derivatives for crisp 3D normals */
function sampleOceanWaveWithGrad(x: number, z: number, t: number, out: WaveSample): void {
  const p1 = x * 0.85 + z * 0.34 + t * 2.1;
  const p2 = -x * 0.52 + z * 1.05 - t * 1.65;
  const p3 = x * 1.55 - z * 0.92 + t * 2.75;
  const p4 = x * 2.45 + z * 1.65 - t * 3.35;

  const h1 = 0.145 * (Math.sin(p1) - 0.28 * Math.cos(2 * p1));
  const h2 = 0.088 * (Math.sin(p2) - 0.24 * Math.cos(2 * p2));
  const h3 = 0.052 * (Math.sin(p3) - 0.2 * Math.cos(2 * p3));
  const h4 = 0.028 * (Math.sin(p4) - 0.14 * Math.cos(2 * p4));

  const d1 = 0.145 * (Math.cos(p1) + 0.56 * Math.sin(2 * p1));
  const d2 = 0.088 * (Math.cos(p2) + 0.48 * Math.sin(2 * p2));
  const d3 = 0.052 * (Math.cos(p3) + 0.4 * Math.sin(2 * p3));
  const d4 = 0.028 * (Math.cos(p4) + 0.28 * Math.sin(2 * p4));

  out.y = h1 + h2 + h3 + h4;
  out.dhdx = d1 * 0.85 - d2 * 0.52 + d3 * 1.55 + d4 * 2.45;
  out.dhdz = d1 * 0.34 + d2 * 1.05 - d3 * 0.92 + d4 * 1.65;
}

function terrainLocalHeight(x: number, z: number): number {
  const ridge = Math.exp(-Math.pow((x + 5.2) / 3.4, 2)) * 1.15;
  const trench = -Math.exp(-Math.pow((x - 5.2) / 3.6, 2)) * 1.25;
  const ripples =
    Math.sin(x * 0.55) * 0.22 +
    Math.cos(z * 0.72 + x * 0.3) * 0.16 +
    Math.sin(x * 1.3 - z * 0.9) * 0.08;
  return ridge + trench + ripples;
}

function depthMetersToWorldDist(depthM: number): number {
  const t = THREE.MathUtils.clamp((depthM - MIN_DEPTH_M) / (MAX_DEPTH_M - MIN_DEPTH_M), 0, 1);
  return THREE.MathUtils.lerp(MIN_SEABED_DIST, MAX_SEABED_DIST, t);
}

function worldDistToDepthMeters(dist: number): number {
  const t = THREE.MathUtils.clamp(
    (dist - MIN_SEABED_DIST) / (MAX_SEABED_DIST - MIN_SEABED_DIST),
    0,
    1,
  );
  return Math.round(THREE.MathUtils.lerp(MIN_DEPTH_M, MAX_DEPTH_M, t));
}

/** Build an anatomically contoured fusiform fish body with crisp side-projected UVs */
function createSculptedFishBodyGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.24, 24, 16);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    // Original sphere in [-0.24, 0.24]. Map X: +X is snout/head, -X is tail peduncle
    const nx = pos.getX(i) / 0.24; // -1 (tail) -> +1 (snout)
    const ny = pos.getY(i) / 0.24; // -1 (belly) -> +1 (dorsal)
    const nz = pos.getZ(i) / 0.24; // -1 -> +1 (thickness)

    // Fusiform silhouette profile: fuller behind head, sleek narrow peduncle toward tail
    const lengthScale = 1.62;
    const x = nx * 0.24 * lengthScale;

    let heightFactor = 1.0;
    let widthFactor = 0.44;
    if (nx < 0) {
      // Taper smoothly toward narrow tail base
      const t = -nx; // 0 at mid -> 1 at tail
      heightFactor = 1.0 - t * 0.68;
      widthFactor = 0.44 * (1.0 - t * 0.72);
    } else {
      // Slightly fuller chest & crisp tapered snout
      const t = nx;
      heightFactor = 1.0 - Math.pow(t, 1.8) * 0.35;
      widthFactor = 0.44 * (1.0 - Math.pow(t, 1.6) * 0.45);
    }

    // Subtle dorsal arch
    const archY = Math.sin((nx + 1) * 0.5 * Math.PI) * 0.018;
    const y = ny * 0.21 * heightFactor + archY;
    const z = nz * 0.22 * widthFactor;

    pos.setXYZ(i, x, y, z);

    // Side-planar UV so fish skin stripes/bands map crisply from snout (u=0) to tail (u=1)
    const u = THREE.MathUtils.clamp((1 - nx) * 0.5, 0.01, 0.99);
    const v = THREE.MathUtils.clamp(ny * 0.5 + 0.5, 0.01, 0.99);
    uv.setXY(i, u, v);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Deeply forked lunate caudal tail fin */
function createForkedTailGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.032);
  shape.quadraticCurveTo(-0.08, 0.14, -0.22, 0.21);
  shape.quadraticCurveTo(-0.14, 0.08, -0.11, 0.0);
  shape.quadraticCurveTo(-0.14, -0.08, -0.22, -0.21);
  shape.quadraticCurveTo(-0.08, -0.14, 0, -0.032);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.007);
  return geo;
}

/** Swept dorsal fin shape */
function createDorsalFinGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.16, 0);
  shape.quadraticCurveTo(0.05, 0.15, -0.16, 0.12);
  shape.quadraticCurveTo(-0.22, 0.05, -0.24, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.006);
  return geo;
}

/** Graceful pectoral side fin */
function createPectoralFinGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-0.05, 0.06, -0.15, 0.035);
  shape.quadraticCurveTo(-0.12, -0.045, 0, -0.035);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

interface FishActor {
  group: THREE.Group;
  tailPivot: THREE.Group;
  leftFin: THREE.Mesh;
  rightFin: THREE.Mesh;
  baseY: number;
  baseZ: number;
  speed: number;
  phase: number;
  dir: number;
  xPos: number;
  scale: number;
}

interface JellyActor {
  group: THREE.Group;
  bell: THREE.Mesh;
  tentacles: THREE.Mesh[];
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
}

interface WaveArcEntry {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  delayFrac: number;
}

interface BubbleState {
  x: number;
  y: number;
  z: number;
  speed: number;
  scale: number;
  phase: number;
}

export class OceanSonarScene {
  public readonly root = new THREE.Group();

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly shipGroup = new THREE.Group();
  private readonly seabedGroup = new THREE.Group();
  private readonly waterNormalTex: THREE.CanvasTexture;
  private readonly waterSurfaceGeo: THREE.PlaneGeometry;
  private readonly waterSurfaceBaseY: Float32Array;
  private readonly frontWaterWallGeo: THREE.PlaneGeometry;
  private readonly backWaterWallGeo: THREE.PlaneGeometry;
  private readonly leftWaterWallGeo: THREE.PlaneGeometry;
  private readonly rightWaterWallGeo: THREE.PlaneGeometry;
  private readonly frontMeniscusGeo: THREE.PlaneGeometry;
  private readonly frameLine: THREE.Line;
  private readonly wakeGeo: THREE.PlaneGeometry;
  private readonly wakeMesh: THREE.Mesh;
  private readonly _waveSample: WaveSample = { y: 0, dhdx: 0, dhdz: 0 };
  private readonly sunbeams: THREE.Mesh[] = [];
  private readonly clouds: THREE.Group[] = [];
  private readonly fishActors: FishActor[] = [];
  private readonly jellyActors: JellyActor[] = [];
  private readonly seaFans: THREE.Mesh[] = [];
  private readonly bubblesMesh: THREE.InstancedMesh;
  private readonly bubbleStates: BubbleState[] = [];
  private readonly radarBar: THREE.Mesh;
  private readonly propellerGroup: THREE.Group;
  private readonly sternFlagGeo: THREE.PlaneGeometry;
  private readonly sonarDomeMat: THREE.MeshStandardMaterial;
  private readonly sonarHaloMat: THREE.MeshBasicMaterial;

  // Sonar wave & volumetric scan beam visuals
  private readonly beamGroup = new THREE.Group();
  private readonly depthGuideLine: THREE.Line;
  private readonly sonarConeMesh: THREE.Mesh;
  private readonly sonarConeMat: THREE.MeshBasicMaterial;
  private readonly bathymetryGlow: THREE.Mesh;
  private readonly bathymetryGlowMat: THREE.MeshBasicMaterial;
  private readonly outgoingArcs: WaveArcEntry[] = [];
  private readonly reflectedArcs: WaveArcEntry[] = [];
  private readonly outgoingArrow: THREE.Group;
  private readonly reflectedArrow: THREE.Group;
  private readonly impactRing: THREE.Mesh;
  private readonly impactRingMat: THREE.MeshBasicMaterial;

  // Dynamic simulation state
  private targetSeabedShiftY = -2.2;
  private currentSeabedShiftY = -2.2;
  private targetShipX = 0;
  private currentShipX = 0;
  private autoCruise = false;
  private cruiseDirection = 1;

  // Wave kinematics
  private phase: WavePhase = 'idle';
  private waveProgress = 0;
  private elapsedPhysical = 0;
  private totalPhysical = (2 * 1500) / SOUND_SPEED_SEA;
  private pulseDepthMeters = 1500;
  private pulseShipX = 0;
  private pulseSeabedY = -2.2;
  private impactAge = 99;
  private emitterFlash = 0;
  private receiveFlash = 0;

  private onReturnSoundCallback?: () => void;

  // Reusable zero-GC math helpers
  private readonly _sonarPos = new THREE.Vector3();
  private readonly _outPos = new THREE.Vector3();
  private readonly _refPos = new THREE.Vector3();
  private readonly _seabedPos = new THREE.Vector3();
  private readonly _bubbleDummy = new THREE.Object3D();

  constructor(maxAnisotropy: number, isSoftwareGl: boolean) {
    const sandTex = createSeabedSandTexture(maxAnisotropy);
    const sandBumpTex = createSeabedBumpTexture(maxAnisotropy);
    const strataTex = createStrataCrossSectionTexture(maxAnisotropy);
    const waterVolTex = createWaterVolumeTexture();
    const sunbeamTex = createSunbeamTexture();
    const skyTex = createSkyDomeTexture();
    const wakeTex = createWakeFoamTexture();
    const sonarConeTex = createSonarConeTexture();
    const shipDecalTex = createShipSideDecalTexture(maxAnisotropy);
    this.waterNormalTex = createWaterNormalTexture(maxAnisotropy);

    this.disposables.push(
      sandTex,
      sandBumpTex,
      strataTex,
      waterVolTex,
      sunbeamTex,
      skyTex,
      wakeTex,
      sonarConeTex,
      shipDecalTex,
      this.waterNormalTex,
    );

    // 0. Sunlit Sky Dome + Distant Coastal Horizon Silhouette
    const skyGeo = new THREE.SphereGeometry(68, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.position.y = 3.2;
    this.root.add(skyDome);
    this.disposables.push(skyGeo, skyMat);

    // 1. Sculpted Stokes-Wave Ocean Surface with Analytical Normals & Dynamic Whitecap Vertex Colors
    this.waterSurfaceGeo = new THREE.PlaneGeometry(
      BLOCK_HALF_W * 2,
      BLOCK_HALF_D * 2,
      WATER_SEG_X,
      WATER_SEG_Z,
    );
    this.waterSurfaceGeo.rotateX(-Math.PI / 2);
    const posAttr = this.waterSurfaceGeo.attributes.position;
    this.waterSurfaceBaseY = new Float32Array(posAttr.count);
    const waterColors = new Float32Array(posAttr.count * 3);
    for (let i = 0; i < posAttr.count; i++) {
      this.waterSurfaceBaseY[i] = posAttr.getY(i);
      waterColors[i * 3] = 0.02;
      waterColors[i * 3 + 1] = 0.45;
      waterColors[i * 3 + 2] = 0.78;
    }
    this.waterSurfaceGeo.setAttribute('color', new THREE.BufferAttribute(waterColors, 3));

    const waterSurfaceMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0x02294d,
      emissiveIntensity: 0.24,
      roughness: 0.09,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      normalMap: this.waterNormalTex,
      normalScale: new THREE.Vector2(1.45, 1.45),
      transparent: true,
      opacity: isSoftwareGl ? 0.84 : 0.88,
      side: THREE.DoubleSide,
    });
    const waterSurface = new THREE.Mesh(this.waterSurfaceGeo, waterSurfaceMat);
    waterSurface.position.y = WATER_Y;
    waterSurface.receiveShadow = false;
    waterSurface.renderOrder = 3;
    this.root.add(waterSurface);
    this.disposables.push(this.waterSurfaceGeo, waterSurfaceMat);

    // Wave-conforming white frothy foam wake around the research vessel hull
    this.wakeGeo = new THREE.PlaneGeometry(6.8, 2.7, 14, 6);
    this.wakeGeo.rotateX(-Math.PI / 2);
    const wakeMat = new THREE.MeshBasicMaterial({
      map: wakeTex,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.wakeMesh = new THREE.Mesh(this.wakeGeo, wakeMat);
    this.wakeMesh.position.set(0, WATER_Y, 0);
    this.wakeMesh.renderOrder = 5;
    this.root.add(this.wakeMesh);
    this.disposables.push(this.wakeGeo, wakeMat);

    // 2. Ocean Cross-Section Translucent Water Walls (matched 1:1 to surface wave segments!)
    this.frontWaterWallGeo = new THREE.PlaneGeometry(BLOCK_HALF_W * 2, 1, WATER_SEG_X, 1);
    const frontWaterMat = new THREE.MeshBasicMaterial({
      map: waterVolTex,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const frontWall = new THREE.Mesh(this.frontWaterWallGeo, frontWaterMat);
    frontWall.position.set(0, 0, BLOCK_HALF_D);
    frontWall.renderOrder = 9;
    this.root.add(frontWall);

    // Crisp bright aqua-white waterline meniscus ribbon tracing the undulating front wave cut
    this.frontMeniscusGeo = new THREE.PlaneGeometry(BLOCK_HALF_W * 2, 1, WATER_SEG_X, 1);
    const frontMeniscusMat = new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const frontMeniscus = new THREE.Mesh(this.frontMeniscusGeo, frontMeniscusMat);
    frontMeniscus.position.set(0, 0, BLOCK_HALF_D + 0.015);
    frontMeniscus.renderOrder = 10;
    this.root.add(frontMeniscus);

    const sideWallMat = new THREE.MeshBasicMaterial({
      map: waterVolTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.backWaterWallGeo = new THREE.PlaneGeometry(BLOCK_HALF_W * 2, 1, WATER_SEG_X, 1);
    const backWall = new THREE.Mesh(this.backWaterWallGeo, sideWallMat);
    backWall.position.set(0, 0, -BLOCK_HALF_D);
    backWall.renderOrder = 2;
    this.root.add(backWall);

    this.leftWaterWallGeo = new THREE.PlaneGeometry(BLOCK_HALF_D * 2, 1, WATER_SEG_Z, 1);
    const leftWall = new THREE.Mesh(this.leftWaterWallGeo, sideWallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-BLOCK_HALF_W, 0, 0);
    leftWall.renderOrder = 2;
    this.root.add(leftWall);

    this.rightWaterWallGeo = new THREE.PlaneGeometry(BLOCK_HALF_D * 2, 1, WATER_SEG_Z, 1);
    const rightWall = new THREE.Mesh(this.rightWaterWallGeo, sideWallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(BLOCK_HALF_W, 0, 0);
    rightWall.renderOrder = 2;
    this.root.add(rightWall);

    this.disposables.push(
      this.frontWaterWallGeo,
      this.frontMeniscusGeo,
      this.backWaterWallGeo,
      this.leftWaterWallGeo,
      this.rightWaterWallGeo,
      frontWaterMat,
      frontMeniscusMat,
      sideWallMat,
    );

    // Crisp front glass edge rim framing the cross-section
    const frameMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.55,
    });
    const framePts = [
      new THREE.Vector3(-BLOCK_HALF_W, WATER_Y, BLOCK_HALF_D),
      new THREE.Vector3(-BLOCK_HALF_W, -4, BLOCK_HALF_D),
      new THREE.Vector3(BLOCK_HALF_W, -4, BLOCK_HALF_D),
      new THREE.Vector3(BLOCK_HALF_W, WATER_Y, BLOCK_HALF_D),
    ];
    const frameGeo = new THREE.BufferGeometry().setFromPoints(framePts);
    this.frameLine = new THREE.Line(frameGeo, frameMat);
    this.root.add(this.frameLine);
    this.disposables.push(frameGeo, frameMat);

    // 3. Volumetric Sunbeams piercing from surface into the ocean
    const beamGeo = new THREE.PlaneGeometry(2.9, 9.6);
    const beamMat = new THREE.MeshBasicMaterial({
      map: sunbeamTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamConfigs = [
      { x: -7.0, z: -1.8, rotZ: -0.22, scale: 1.05 },
      { x: -3.2, z: -0.6, rotZ: -0.18, scale: 1.2 },
      { x: 1.5, z: -1.4, rotZ: -0.2, scale: 1.1 },
      { x: 5.6, z: -0.8, rotZ: -0.17, scale: 0.95 },
      { x: -0.9, z: 1.6, rotZ: -0.19, scale: 0.85 },
    ];
    beamConfigs.forEach((cfg) => {
      const m = new THREE.Mesh(beamGeo, beamMat);
      m.position.set(cfg.x, WATER_Y - 4.3, cfg.z);
      m.rotation.z = cfg.rotZ;
      m.scale.set(cfg.scale, 1, 1);
      m.renderOrder = 4;
      this.root.add(m);
      this.sunbeams.push(m);
    });
    this.disposables.push(beamGeo, beamMat);

    // 4. Soft Sunlit Clouds above the ocean
    this.buildClouds();

    // 5. High-Detail Seabed Terrain + Geological Cutaway + Corals, Sea Fans, Rocks, Kelp
    this.buildSeabedAndReef(sandTex, sandBumpTex, strataTex);
    this.root.add(this.seabedGroup);

    // 6. High-Craft 25+ Part Hydrographic Survey Vessel
    const shipRefs = this.buildSurveyShip(shipDecalTex);
    this.radarBar = shipRefs.radarBar;
    this.propellerGroup = shipRefs.propellerGroup;
    this.sternFlagGeo = shipRefs.sternFlagGeo;
    this.sonarDomeMat = shipRefs.sonarDomeMat;
    this.sonarHaloMat = shipRefs.sonarHaloMat;
    this.shipGroup.position.set(0, WATER_Y, 0);
    this.root.add(this.shipGroup);

    // 7. Anatomically Detailed Multi-Species Reef Fish, Jellyfish & Micro-Bubbles
    this.buildMarineLife(maxAnisotropy);
    this.bubblesMesh = this.buildBubbles();

    // 8. Volumetric Sonar Cone + Bathymetry Glow + Crisp Textbook Wave Arcs & Arrows
    const waveAssets = this.buildSonarWaveVisuals(sonarConeTex);
    this.depthGuideLine = waveAssets.depthGuideLine;
    this.sonarConeMesh = waveAssets.sonarConeMesh;
    this.sonarConeMat = waveAssets.sonarConeMat;
    this.bathymetryGlow = waveAssets.bathymetryGlow;
    this.bathymetryGlowMat = waveAssets.bathymetryGlowMat;
    this.outgoingArrow = waveAssets.outgoingArrow;
    this.reflectedArrow = waveAssets.reflectedArrow;
    this.impactRing = waveAssets.impactRing;
    this.impactRingMat = waveAssets.impactRingMat;
    this.root.add(this.beamGroup);

    this.setTargetDepthMeters(1500, true);
  }

  private buildClouds(): void {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.9,
    });
    const puffGeo = new THREE.SphereGeometry(1, 14, 12);
    this.disposables.push(cloudMat, puffGeo);

    const cloudLocations = [
      { x: -8.2, y: 7.4, z: -6.5, s: 1.15 },
      { x: 1.5, y: 8.3, z: -8.0, s: 1.35 },
      { x: 8.6, y: 7.1, z: -5.8, s: 0.95 },
    ];
    cloudLocations.forEach((loc) => {
      const grp = new THREE.Group();
      const offsets = [
        [0, 0, 0, 1.0],
        [-0.95, -0.15, 0.1, 0.72],
        [0.95, -0.12, -0.05, 0.78],
        [0.3, 0.42, 0.1, 0.65],
      ];
      offsets.forEach(([ox, oy, oz, r]) => {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(ox, oy, oz);
        puff.scale.set(r * 1.4, r * 0.65, r * 0.85);
        grp.add(puff);
      });
      grp.position.set(loc.x, loc.y, loc.z);
      grp.scale.setScalar(loc.s);
      this.root.add(grp);
      this.clouds.push(grp);
    });
  }

  private buildSeabedAndReef(
    sandTex: THREE.CanvasTexture,
    sandBumpTex: THREE.CanvasTexture,
    strataTex: THREE.CanvasTexture,
  ): void {
    const segX = 64;
    const segZ = 28;
    const topGeo = new THREE.PlaneGeometry(BLOCK_HALF_W * 2, BLOCK_HALF_D * 2, segX, segZ);
    topGeo.rotateX(-Math.PI / 2);

    const pos = topGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, terrainLocalHeight(x, z));
    }
    topGeo.computeVertexNormals();

    const sandMat = new THREE.MeshStandardMaterial({
      map: sandTex,
      bumpMap: sandBumpTex,
      bumpScale: 0.24,
      roughness: 0.82,
      metalness: 0.05,
    });
    const seabedMesh = new THREE.Mesh(topGeo, sandMat);
    seabedMesh.receiveShadow = true;
    this.seabedGroup.add(seabedMesh);
    this.disposables.push(topGeo, sandMat);

    // Geological cutaway skirts
    const skirtBottom = -3.6;
    const strataMat = new THREE.MeshStandardMaterial({
      map: strataTex,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    this.disposables.push(strataMat);

    const buildSkirt = (isFrontBack: boolean, fixedCoord: number, invertWinding: boolean) => {
      const steps = isFrontBack ? segX : segZ;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const coord = isFrontBack
          ? THREE.MathUtils.lerp(-BLOCK_HALF_W, BLOCK_HALF_W, u)
          : THREE.MathUtils.lerp(-BLOCK_HALF_D, BLOCK_HALF_D, u);
        const x = isFrontBack ? coord : fixedCoord;
        const z = isFrontBack ? fixedCoord : coord;
        const topY = terrainLocalHeight(x, z);

        positions.push(x, topY, z);
        uvs.push(u * 2, 1);
        positions.push(x, skirtBottom, z);
        uvs.push(u * 2, 0);

        if (i < steps) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          if (!invertWinding) {
            indices.push(a, b, c, b, d, c);
          } else {
            indices.push(a, c, b, b, c, d);
          }
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      this.disposables.push(geo);
      return new THREE.Mesh(geo, strataMat);
    };

    this.seabedGroup.add(buildSkirt(true, BLOCK_HALF_D, false));
    this.seabedGroup.add(buildSkirt(true, -BLOCK_HALF_D, true));
    this.seabedGroup.add(buildSkirt(false, -BLOCK_HALF_W, true));
    this.seabedGroup.add(buildSkirt(false, BLOCK_HALF_W, false));

    const baseCapGeo = new THREE.PlaneGeometry(BLOCK_HALF_W * 2, BLOCK_HALF_D * 2);
    baseCapGeo.rotateX(Math.PI / 2);
    const baseCapMat = new THREE.MeshStandardMaterial({ color: 0x242226, roughness: 0.95 });
    const baseCap = new THREE.Mesh(baseCapGeo, baseCapMat);
    baseCap.position.y = skirtBottom;
    this.seabedGroup.add(baseCap);
    this.disposables.push(baseCapGeo, baseCapMat);

    // Instanced seabed boulders (54 varied stones grounded flush on seabed)
    const rockGeo = new THREE.DodecahedronGeometry(0.32, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.06,
    });
    const rockCount = 54;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const rockColors = [0x6a6764, 0x7b7265, 0x57636e, 0x8a7d6c, 0x505a61];

    for (let i = 0; i < rockCount; i++) {
      const rx = ((i * 73.13) % (BLOCK_HALF_W * 1.86)) - BLOCK_HALF_W * 0.93;
      const rz = ((i * 41.71) % (BLOCK_HALF_D * 1.72)) - BLOCK_HALF_D * 0.86;
      const ry = terrainLocalHeight(rx, rz);
      const s = 0.68 + ((i * 19) % 10) * 0.095;
      dummy.position.set(rx, ry + 0.06 * s, rz);
      dummy.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      dummy.scale.set(s * 1.3, s * 0.68, s * 1.08);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      tint.setHex(rockColors[i % rockColors.length]);
      rocks.setColorAt(i, tint);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.seabedGroup.add(rocks);
    this.disposables.push(rockGeo, rockMat);

    // Multi-species Coral Colonies (Rich jewel-toned Staghorn, Table, Brain & Sea Fans)
    const coralPalette = [0xe11d74, 0xef4444, 0xf59e0b, 0x06b6d4, 0x7c3aed, 0xf95700];
    const branchGeo = new THREE.CylinderGeometry(0.038, 0.088, 0.72, 8);
    branchGeo.translate(0, 0.36, 0);
    const tipGeo = new THREE.SphereGeometry(0.056, 8, 8);
    const brainGeo = new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const tableDiscGeo = new THREE.CylinderGeometry(0.46, 0.24, 0.1, 14);
    const tableStemGeo = new THREE.CylinderGeometry(0.09, 0.13, 0.38, 10);
    this.disposables.push(branchGeo, tipGeo, brainGeo, tableDiscGeo, tableStemGeo);

    const coralMats = coralPalette.map((hex) => {
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.12,
        roughness: 0.52,
        metalness: 0.06,
      });
      this.disposables.push(m);
      return m;
    });

    const coralCoords: Array<[number, number, number]> = [
      [-8.5, 2.2, 1.2],
      [-7.1, -1.8, 1.3],
      [-5.6, 1.6, 1.15],
      [-4.4, -2.5, 1.05],
      [-3.2, 2.8, 0.95],
      [-2.1, -1.9, 1.15],
      [2.1, 2.4, 1.0],
      [3.5, -2.2, 1.2],
      [4.9, 1.8, 1.05],
      [6.4, -1.4, 1.25],
      [7.6, 2.4, 0.95],
      [8.6, -2.3, 1.1],
      [-7.8, -3.0, 1.05],
      [1.3, -3.0, 0.9],
      [-6.0, -0.2, 1.1],
      [5.8, 0.4, 1.0],
    ];

    coralCoords.forEach(([cx, cz, scale], idx) => {
      const cluster = new THREE.Group();
      const mat = coralMats[idx % coralMats.length];
      const cy = terrainLocalHeight(cx, cz);

      if (idx % 4 === 0) {
        // Tiered Table Coral (Acropora)
        const stem = new THREE.Mesh(tableStemGeo, mat);
        stem.position.y = 0.18;
        const disc1 = new THREE.Mesh(tableDiscGeo, mat);
        disc1.position.y = 0.38;
        const disc2 = new THREE.Mesh(tableDiscGeo, coralMats[(idx + 1) % coralMats.length]);
        disc2.position.set(0.22, 0.56, 0.12);
        disc2.scale.setScalar(0.68);
        cluster.add(stem, disc1, disc2);
      } else if (idx % 4 === 1) {
        // Brain coral + vibrant tubular anemone fingers
        const mound = new THREE.Mesh(brainGeo, mat);
        mound.scale.set(1.22, 0.85, 1.12);
        cluster.add(mound);
        const accentMat = coralMats[(idx + 2) % coralMats.length];
        for (let b = 0; b < 4; b++) {
          const br = new THREE.Mesh(branchGeo, accentMat);
          br.position.set((b - 1.5) * 0.18, 0.02, 0.16);
          br.rotation.set(0.25, b * 1.6, (b - 1.5) * 0.28);
          br.scale.setScalar(0.62);
          cluster.add(br);
        }
      } else {
        // Detailed branching Staghorn coral with sub-branches
        for (let b = 0; b < 7; b++) {
          const ang = (b / 7) * Math.PI * 2 + idx;
          const tilt = 0.2 + (b % 3) * 0.16;
          const limb = new THREE.Group();
          const stem = new THREE.Mesh(branchGeo, mat);
          const hScale = 0.65 + (b % 3) * 0.28;
          stem.scale.set(1, hScale, 1);
          const tip = new THREE.Mesh(tipGeo, mat);
          tip.position.y = 0.72 * hScale;
          limb.add(stem, tip);
          limb.rotation.set(Math.cos(ang) * tilt, ang, Math.sin(ang) * tilt);
          cluster.add(limb);
        }
      }

      cluster.position.set(cx, cy - 0.03, cz);
      cluster.scale.setScalar(scale);
      this.seabedGroup.add(cluster);
    });

    // Lacey Gorgonian Sea Fans swaying in underwater currents
    const fanGeo = new THREE.PlaneGeometry(1.15, 1.15);
    fanGeo.translate(0, 0.56, 0);
    const fanColors = ['#fb7185', '#f59e0b', '#c084fc', '#2dd4bf'];
    const fanMats = fanColors.map((hex) => {
      const tex = createSeaFanTexture(hex);
      const m = new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.25,
        roughness: 0.65,
        side: THREE.DoubleSide,
      });
      this.disposables.push(tex, m);
      return m;
    });
    this.disposables.push(fanGeo);

    const fanSpots: Array<[number, number, number]> = [
      [-8.0, -0.5, 0.3],
      [-4.9, 2.3, -0.4],
      [-2.8, -2.9, 0.6],
      [3.1, 2.9, -0.25],
      [6.8, -2.5, 0.45],
      [8.2, 1.2, -0.5],
    ];
    fanSpots.forEach(([fx, fz, rotY], i) => {
      const fan = new THREE.Mesh(fanGeo, fanMats[i % fanMats.length]);
      fan.position.set(fx, terrainLocalHeight(fx, fz) - 0.03, fz);
      fan.rotation.y = rotY;
      this.seabedGroup.add(fan);
      this.seaFans.push(fan);
    });

    // Sea kelp blades (instanced)
    const kelpGeo = new THREE.PlaneGeometry(0.18, 1.35, 1, 5);
    kelpGeo.translate(0, 0.675, 0);
    const kPos = kelpGeo.attributes.position;
    for (let i = 0; i < kPos.count; i++) {
      const ky = kPos.getY(i);
      kPos.setX(i, kPos.getX(i) * (1 - ky * 0.42) + Math.sin(ky * 4.5) * 0.07);
    }
    kelpGeo.computeVertexNormals();
    const kelpMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const kelpCount = 34;
    const kelpMesh = new THREE.InstancedMesh(kelpGeo, kelpMat, kelpCount);
    for (let i = 0; i < kelpCount; i++) {
      const kx = ((i * 59.3) % (BLOCK_HALF_W * 1.82)) - BLOCK_HALF_W * 0.91;
      const kz = ((i * 29.7) % (BLOCK_HALF_D * 1.65)) - BLOCK_HALF_D * 0.825;
      const ky = terrainLocalHeight(kx, kz);
      const ks = 0.75 + (i % 5) * 0.19;
      dummy.position.set(kx, ky - 0.04, kz);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(ks, ks, ks);
      dummy.updateMatrix();
      kelpMesh.setMatrixAt(i, dummy.matrix);
    }
    kelpMesh.instanceMatrix.needsUpdate = true;
    kelpMesh.computeBoundingSphere();
    this.seabedGroup.add(kelpMesh);
    this.disposables.push(kelpGeo, kelpMat);
  }

  private buildSurveyShip(shipDecalTex: THREE.CanvasTexture): {
    radarBar: THREE.Mesh;
    propellerGroup: THREE.Group;
    sternFlagGeo: THREE.PlaneGeometry;
    sonarDomeMat: THREE.MeshStandardMaterial;
    sonarHaloMat: THREE.MeshBasicMaterial;
  } {
    const hullWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.26,
      metalness: 0.14,
    });
    const hullRedMat = new THREE.MeshStandardMaterial({
      color: 0xb91111,
      roughness: 0.38,
      metalness: 0.12,
    });
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.7,
      metalness: 0.15,
    });
    const darkNavyMat = new THREE.MeshStandardMaterial({
      color: 0x0a192f,
      roughness: 0.22,
      metalness: 0.45,
    });
    const bridgeGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x030e1c,
      roughness: 0.04,
      metalness: 0.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    const orangeAccentMat = new THREE.MeshStandardMaterial({
      color: 0xe64900,
      roughness: 0.3,
      metalness: 0.14,
    });
    const amberBandMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.28,
      metalness: 0.18,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.9,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.24,
      metalness: 0.88,
    });

    this.disposables.push(
      hullWhiteMat,
      hullRedMat,
      deckMat,
      darkNavyMat,
      bridgeGlassMat,
      orangeAccentMat,
      amberBandMat,
      chromeMat,
      brassMat,
    );

    const makeHullShape = (halfLen: number, halfBeam: number) => {
      const s = new THREE.Shape();
      s.moveTo(-halfLen, -halfBeam * 0.76);
      s.lineTo(halfLen * 0.38, -halfBeam);
      s.quadraticCurveTo(halfLen * 0.82, -halfBeam * 0.86, halfLen * 1.04, 0);
      s.quadraticCurveTo(halfLen * 0.82, halfBeam * 0.86, halfLen * 0.38, halfBeam);
      s.lineTo(-halfLen, halfBeam * 0.76);
      s.quadraticCurveTo(-halfLen * 1.06, 0, -halfLen, -halfBeam * 0.76);
      return s;
    };

    // 1. Lower Crimson Antifouling Hull + Keel Skeg (cleanly tucked below upper hull, zero Z-fighting)
    const lowerGeo = new THREE.ExtrudeGeometry(makeHullShape(2.24, 0.72), {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 3,
    });
    lowerGeo.rotateX(Math.PI / 2);
    const lowerHull = new THREE.Mesh(lowerGeo, hullRedMat);
    lowerHull.position.y = -0.02;
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = false;
    this.shipGroup.add(lowerHull);

    // Keel skeg bar along bottom centerline
    const keelGeo = new THREE.BoxGeometry(3.2, 0.14, 0.16);
    const keel = new THREE.Mesh(keelGeo, hullRedMat);
    keel.position.set(-0.2, -0.49, 0);
    this.shipGroup.add(keel);

    // Rudder & Brass 3-Blade Spinning Propeller at stern
    const rudderGeo = new THREE.BoxGeometry(0.28, 0.36, 0.05);
    const rudder = new THREE.Mesh(rudderGeo, darkNavyMat);
    rudder.position.set(-2.02, -0.36, 0);
    this.shipGroup.add(rudder);

    const propellerGroup = new THREE.Group();
    propellerGroup.position.set(-1.74, -0.36, 0);
    const hubGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.14, 10);
    hubGeo.rotateZ(Math.PI / 2);
    propellerGroup.add(new THREE.Mesh(hubGeo, brassMat));
    const propBladeGeo = new THREE.BoxGeometry(0.025, 0.22, 0.08);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(propBladeGeo, brassMat);
      const ang = (b / 3) * Math.PI * 2;
      blade.position.set(0, Math.cos(ang) * 0.11, Math.sin(ang) * 0.11);
      blade.rotation.set(ang, 0.35, 0);
      propellerGroup.add(blade);
    }
    this.shipGroup.add(propellerGroup);

    // 2. Upper Flared Steel Hull (bottom bevel at y=+0.01, top flat at y=+0.57)
    const upperGeo = new THREE.ExtrudeGeometry(makeHullShape(2.48, 0.82), {
      depth: 0.46,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.045,
      bevelSegments: 2,
    });
    upperGeo.rotateX(-Math.PI / 2);
    const upperHull = new THREE.Mesh(upperGeo, hullWhiteMat);
    upperHull.position.y = 0.06;
    upperHull.castShadow = true;
    upperHull.receiveShadow = false;
    this.shipGroup.add(upperHull);

    // Raised Bow Forecastle Bulwark (cleanly seated above deck & inside tapered bow)
    const bowDeckGeo = new THREE.BoxGeometry(1.02, 0.18, 0.96);
    const bowDeck = new THREE.Mesh(bowDeckGeo, hullWhiteMat);
    bowDeck.position.set(1.38, 0.67, 0);
    bowDeck.rotation.z = 0.07;
    this.shipGroup.add(bowDeck);

    // Hull Side Nameplate & Porthole Graphics ("SONAR 14.2") aligned parallel & cleanly outside the slanted hull sides
    const decalGeo = new THREE.PlaneGeometry(2.62, 0.42);
    const decalMat = new THREE.MeshStandardMaterial({
      map: shipDecalTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.35,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const hullSideAngle = 0.0575;
    const decalFront = new THREE.Mesh(decalGeo, decalMat);
    decalFront.position.set(-0.42, 0.32, 0.812);
    decalFront.rotation.y = -hullSideAngle;
    decalFront.renderOrder = 4;
    const decalBack = new THREE.Mesh(decalGeo, decalMat);
    decalBack.position.set(-0.42, 0.32, -0.812);
    decalBack.rotation.y = Math.PI + hullSideAngle;
    decalBack.renderOrder = 4;
    this.shipGroup.add(decalFront, decalBack);

    // Dark Navy Waterline Rub-Rail cleanly wrapping outside upper & lower hulls (zero Z-fighting)
    const stripeGeo = new THREE.ExtrudeGeometry(makeHullShape(2.51, 0.88), {
      depth: 0.09,
      bevelEnabled: false,
    });
    stripeGeo.rotateX(-Math.PI / 2);
    const stripe = new THREE.Mesh(stripeGeo, darkNavyMat);
    stripe.position.y = 0.01;
    this.shipGroup.add(stripe);

    // 3. Main Non-Slip Deck cleanly raised ABOVE upperHull top (y=0.576..0.608 vs hull top 0.57)
    const deckGeo = new THREE.ExtrudeGeometry(makeHullShape(2.36, 0.75), {
      depth: 0.032,
      bevelEnabled: false,
    });
    deckGeo.rotateX(-Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = 0.576;
    deck.receiveShadow = false;
    this.shipGroup.add(deck);

    // Slender brushed steel deck railing stanchions + top handrails
    const postGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6);
    const railLongGeo = new THREE.CylinderGeometry(0.014, 0.014, 3.65, 6);
    railLongGeo.rotateZ(Math.PI / 2);
    [-0.75, 0.75].forEach((rz) => {
      const rail = new THREE.Mesh(railLongGeo, chromeMat);
      rail.position.set(-0.22, 0.81, rz);
      this.shipGroup.add(rail);
      for (let px = -1.95; px <= 1.55; px += 0.5) {
        const post = new THREE.Mesh(postGeo, chromeMat);
        post.position.set(px, 0.68, rz);
        this.shipGroup.add(post);
      }
    });

    // 4. Tiered Superstructure Cabin + Orange Research Trim Band (WEGA style!)
    const cabin1Geo = new THREE.BoxGeometry(1.92, 0.52, 1.16);
    const cabin1 = new THREE.Mesh(cabin1Geo, hullWhiteMat);
    cabin1.position.set(0.08, 0.81, 0);
    cabin1.castShadow = true;
    this.shipGroup.add(cabin1);

    // Recessed side cabin windows (individual crisp dark frames)
    const cabWinGeo = new THREE.BoxGeometry(0.24, 0.18, 1.2);
    [-0.5, -0.1, 0.3, 0.68].forEach((wx) => {
      const w = new THREE.Mesh(cabWinGeo, bridgeGlassMat);
      w.position.set(wx, 0.84, 0);
      this.shipGroup.add(w);
    });

    // 5. Sloped Pilothouse Bridge with Individual Framed Windows & Amber Roof Visor
    const bridgeGeo = new THREE.BoxGeometry(1.24, 0.46, 1.02);
    const bridge = new THREE.Mesh(bridgeGeo, hullWhiteMat);
    bridge.position.set(0.32, 1.28, 0);
    bridge.castShadow = true;
    this.shipGroup.add(bridge);

    // Individual wrap-around bridge windows + white mullions
    const bWinSideGeo = new THREE.BoxGeometry(0.26, 0.21, 1.06);
    [-0.08, 0.26, 0.6].forEach((bx) => {
      const w = new THREE.Mesh(bWinSideGeo, bridgeGlassMat);
      w.position.set(bx, 1.32, 0);
      this.shipGroup.add(w);
    });
    const bWinFrontGeo = new THREE.BoxGeometry(0.06, 0.22, 0.82);
    const bWinFront = new THREE.Mesh(bWinFrontGeo, bridgeGlassMat);
    bWinFront.position.set(0.93, 1.32, 0);
    this.shipGroup.add(bWinFront);

    // Amber/orange bridge roof band + cantilevered sun visor
    const roofBandGeo = new THREE.BoxGeometry(1.32, 0.09, 1.12);
    const roofBand = new THREE.Mesh(roofBandGeo, amberBandMat);
    roofBand.position.set(0.34, 1.54, 0);
    this.shipGroup.add(roofBand);

    // Port (Red) & Starboard (Green) glowing navigation lanterns on bridge wings
    const navBulbGeo = new THREE.SphereGeometry(0.042, 8, 8);
    const portLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const stbdLightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const portLight = new THREE.Mesh(navBulbGeo, portLightMat);
    portLight.position.set(0.62, 1.52, -0.58);
    const stbdLight = new THREE.Mesh(navBulbGeo, stbdLightMat);
    stbdLight.position.set(0.62, 1.52, 0.58);
    this.shipGroup.add(portLight, stbdLight);

    // 6. Open Lattice Communication Mast + Spherical White Satellite Radome + Spinning Radar
    const mastLegGeo = new THREE.CylinderGeometry(0.022, 0.032, 0.98, 6);
    [
      [0.14, 0.1],
      [0.14, -0.1],
      [0.36, 0],
    ].forEach(([mx, mz]) => {
      const mLeg = new THREE.Mesh(mastLegGeo, chromeMat);
      mLeg.position.set(mx, 2.04, mz);
      this.shipGroup.add(mLeg);
    });
    const crossYardGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.68, 6);
    crossYardGeo.rotateX(Math.PI / 2);
    const crossYard = new THREE.Mesh(crossYardGeo, chromeMat);
    crossYard.position.set(0.22, 2.26, 0);
    this.shipGroup.add(crossYard);

    // Iconic white spherical satellite radome (Reference Image 3!)
    const radomeGeo = new THREE.SphereGeometry(0.17, 16, 14);
    const radome = new THREE.Mesh(radomeGeo, hullWhiteMat);
    radome.position.set(0.62, 1.76, 0);
    this.shipGroup.add(radome);

    const radarGeo = new THREE.BoxGeometry(0.68, 0.065, 0.095);
    const radarBar = new THREE.Mesh(radarGeo, orangeAccentMat);
    radarBar.position.set(0.22, 2.55, 0);
    this.shipGroup.add(radarBar);

    // 7. Twin Marine Funnels with Amber Stripes & Dark Exhaust Stacks
    const funnelGeo = new THREE.CylinderGeometry(0.12, 0.15, 0.62, 14);
    const funnelBandGeo = new THREE.CylinderGeometry(0.142, 0.148, 0.14, 14);
    const funnelCapGeo = new THREE.CylinderGeometry(0.132, 0.132, 0.12, 14);
    [-0.25, 0.25].forEach((fz) => {
      const f = new THREE.Mesh(funnelGeo, hullWhiteMat);
      f.position.set(-0.56, 1.32, fz);
      f.rotation.z = 0.12;
      f.castShadow = true;
      const band = new THREE.Mesh(funnelBandGeo, amberBandMat);
      band.position.set(-0.58, 1.44, fz);
      band.rotation.z = 0.12;
      const cap = new THREE.Mesh(funnelCapGeo, darkNavyMat);
      cap.position.set(-0.6, 1.64, fz);
      cap.rotation.z = 0.12;
      this.shipGroup.add(f, band, cap);
    });

    // 8. Twin Orange Rescue Lifeboats on Davits
    const boatGeo = new THREE.CapsuleGeometry(0.12, 0.38, 8, 12);
    boatGeo.rotateZ(Math.PI / 2);
    [-0.66, 0.66].forEach((bz) => {
      const lifeboat = new THREE.Mesh(boatGeo, orangeAccentMat);
      lifeboat.position.set(-0.24, 0.98, bz);
      this.shipGroup.add(lifeboat);
    });

    // 9. Stern Hydrographic A-Frame Gantry Crane + Fluttering Maritime Flag (Reference Image 2!)
    const legGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.86, 8);
    const leftLeg = new THREE.Mesh(legGeo, orangeAccentMat);
    leftLeg.position.set(-1.76, 0.92, 0.46);
    leftLeg.rotation.z = 0.22;
    const rightLeg = new THREE.Mesh(legGeo, orangeAccentMat);
    rightLeg.position.set(-1.76, 0.92, -0.46);
    rightLeg.rotation.z = 0.22;
    const crossBarGeo = new THREE.CylinderGeometry(0.036, 0.036, 1.0, 8);
    crossBarGeo.rotateX(Math.PI / 2);
    const crossBar = new THREE.Mesh(crossBarGeo, orangeAccentMat);
    crossBar.position.set(-1.86, 1.32, 0);
    this.shipGroup.add(leftLeg, rightLeg, crossBar);

    const flagPoleGeo = new THREE.CylinderGeometry(0.018, 0.02, 0.85, 8);
    const flagPole = new THREE.Mesh(flagPoleGeo, chromeMat);
    flagPole.position.set(-2.16, 0.96, 0);
    this.shipGroup.add(flagPole);

    const sternFlagGeo = new THREE.PlaneGeometry(0.54, 0.28, 10, 2);
    sternFlagGeo.translate(-0.27, 0, 0); // Attach left edge to pole, wave trailing aft (-X)
    const flagMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const sternFlag = new THREE.Mesh(sternFlagGeo, flagMat);
    sternFlag.position.set(-2.16, 1.24, 0);
    this.shipGroup.add(sternFlag);

    // 10. Bow Foremast & Anchor Winch
    const bowMastGeo = new THREE.CylinderGeometry(0.025, 0.036, 0.76, 8);
    const bowMast = new THREE.Mesh(bowMastGeo, chromeMat);
    bowMast.position.set(1.88, 1.02, 0);
    this.shipGroup.add(bowMast);

    // 11. Prominent Keel SONAR Transducer Pod ("Thiết bị phát sóng siêu âm")
    const sonarFairingGeo = new THREE.CylinderGeometry(0.32, 0.24, 0.16, 20);
    const sonarFairing = new THREE.Mesh(sonarFairingGeo, darkNavyMat);
    sonarFairing.position.set(0, -0.49, 0);
    this.shipGroup.add(sonarFairing);

    const sonarCollarGeo = new THREE.TorusGeometry(0.24, 0.032, 10, 24);
    sonarCollarGeo.rotateX(Math.PI / 2);
    const sonarCollar = new THREE.Mesh(sonarCollarGeo, chromeMat);
    sonarCollar.position.set(0, -0.56, 0);
    this.shipGroup.add(sonarCollar);

    const sonarDomeGeo = new THREE.SphereGeometry(
      0.22,
      20,
      14,
      0,
      Math.PI * 2,
      Math.PI * 0.45,
      Math.PI * 0.55,
    );
    const sonarDomeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.25,
    });
    const sonarDome = new THREE.Mesh(sonarDomeGeo, sonarDomeMat);
    sonarDome.position.set(0, -0.56, 0);
    this.shipGroup.add(sonarDome);

    const sonarHaloGeo = new THREE.RingGeometry(0.26, 0.37, 32);
    sonarHaloGeo.rotateX(Math.PI / 2);
    const sonarHaloMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    const sonarHalo = new THREE.Mesh(sonarHaloGeo, sonarHaloMat);
    sonarHalo.position.set(0, -0.61, 0);
    this.shipGroup.add(sonarHalo);

    this.disposables.push(
      lowerGeo,
      keelGeo,
      rudderGeo,
      hubGeo,
      propBladeGeo,
      upperGeo,
      bowDeckGeo,
      decalGeo,
      decalMat,
      stripeGeo,
      deckGeo,
      postGeo,
      railLongGeo,
      cabin1Geo,
      cabWinGeo,
      bridgeGeo,
      bWinSideGeo,
      bWinFrontGeo,
      roofBandGeo,
      navBulbGeo,
      portLightMat,
      stbdLightMat,
      mastLegGeo,
      crossYardGeo,
      radomeGeo,
      radarGeo,
      funnelGeo,
      funnelBandGeo,
      funnelCapGeo,
      boatGeo,
      legGeo,
      crossBarGeo,
      flagPoleGeo,
      sternFlagGeo,
      flagMat,
      bowMastGeo,
      sonarFairingGeo,
      sonarCollarGeo,
      sonarDomeGeo,
      sonarDomeMat,
      sonarHaloGeo,
      sonarHaloMat,
    );

    return { radarBar, propellerGroup, sternFlagGeo, sonarDomeMat, sonarHaloMat };
  }

  private buildMarineLife(maxAnisotropy: number): void {
    // High-craft Anatomically Sculpted Multi-Species Tropical Fish!
    const bodyGeo = createSculptedFishBodyGeometry();
    const tailGeo = createForkedTailGeometry();
    const dorsalGeo = createDorsalFinGeometry();
    const pecGeo = createPectoralFinGeometry();
    const eyeWhiteGeo = new THREE.SphereGeometry(0.032, 10, 8);
    const pupilGeo = new THREE.SphereGeometry(0.018, 8, 8);

    const speciesList: FishSpecies[] = ['clownfish', 'bluetang', 'butterfly'];
    const finHexes = [0xff5500, 0xffd000, 0xff9f00];

    const speciesMats = speciesList.map((sp) => {
      const tex = createFishSkinTexture(sp, maxAnisotropy);
      const mat = new THREE.MeshPhysicalMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.18,
        roughness: 0.18,
        metalness: 0.08,
        clearcoat: 0.95,
        clearcoatRoughness: 0.1,
      });
      this.disposables.push(tex, mat);
      return mat;
    });

    const finMats = finHexes.map((hex) => {
      const m = new THREE.MeshPhysicalMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.18,
        roughness: 0.24,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      });
      this.disposables.push(m);
      return m;
    });

    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.08 });

    this.disposables.push(
      bodyGeo,
      tailGeo,
      dorsalGeo,
      pecGeo,
      eyeWhiteGeo,
      pupilGeo,
      eyeWhiteMat,
      pupilMat,
    );

    for (let i = 0; i < 16; i++) {
      const spIdx = i % 3;
      const grp = new THREE.Group();

      const body = new THREE.Mesh(bodyGeo, speciesMats[spIdx]);
      grp.add(body);

      // Glossy 3D eyes on both sides of head
      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMat);
        eye.position.set(0.24, 0.048, side * 0.068);
        const pupil = new THREE.Mesh(pupilGeo, pupilMat);
        pupil.position.set(0.256, 0.05, side * 0.086);
        grp.add(eye, pupil);
      });

      // Swept Dorsal Fin & Ventral Fin
      const dorsal = new THREE.Mesh(dorsalGeo, finMats[spIdx]);
      dorsal.position.set(0.02, 0.16, 0);
      const ventral = new THREE.Mesh(dorsalGeo, finMats[spIdx]);
      ventral.position.set(-0.04, -0.14, 0);
      ventral.scale.set(0.65, -0.58, 1);
      grp.add(dorsal, ventral);

      // Animated Pectoral Side Fins
      const leftFin = new THREE.Mesh(pecGeo, finMats[spIdx]);
      leftFin.position.set(0.08, -0.025, 0.095);
      leftFin.rotation.y = 0.45;
      const rightFin = new THREE.Mesh(pecGeo, finMats[spIdx]);
      rightFin.position.set(0.08, -0.025, -0.095);
      rightFin.rotation.y = -0.45;
      grp.add(leftFin, rightFin);

      // Forked Tail Fin on articulated pivot
      const tailPivot = new THREE.Group();
      tailPivot.position.set(-0.35, 0, 0);
      const tailMesh = new THREE.Mesh(tailGeo, finMats[spIdx]);
      tailPivot.add(tailMesh);
      grp.add(tailPivot);

      const dir = i % 2 === 0 ? 1 : -1;
      const scale = 0.78 + (i % 4) * 0.15;
      grp.scale.set(dir * scale, scale, scale);

      const xPos = -8.2 + i * 1.1;
      const baseY = 1.65 - (i % 5) * 0.74;
      const baseZ = -2.8 + ((i * 1.73) % 5.6);
      grp.position.set(xPos, baseY, baseZ);
      this.root.add(grp);

      this.fishActors.push({
        group: grp,
        tailPivot,
        leftFin,
        rightFin,
        baseY,
        baseZ,
        speed: 0.46 + (i % 4) * 0.14,
        phase: i * 1.37,
        dir,
        xPos,
        scale,
      });
    }

    // Detailed Bioluminescent Jellyfish with inner radial core & undulating tentacles
    const bellGeo = new THREE.SphereGeometry(0.3, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6);
    const coreGeo = new THREE.SphereGeometry(0.14, 12, 10);
    const tentacleGeo = new THREE.CylinderGeometry(0.011, 0.005, 0.78, 5);
    tentacleGeo.translate(0, -0.39, 0);

    const jellyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5d0fe,
      emissive: 0xc084fc,
      emissiveIntensity: 0.4,
      roughness: 0.14,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      emissive: 0xf472b6,
      emissiveIntensity: 0.85,
      roughness: 0.3,
      transparent: true,
      opacity: 0.8,
    });
    const tentMat = new THREE.MeshBasicMaterial({
      color: 0xf0abfc,
      transparent: true,
      opacity: 0.52,
    });
    this.disposables.push(bellGeo, coreGeo, tentacleGeo, jellyMat, coreMat, tentMat);

    const jellySpots: Array<[number, number, number]> = [
      [-6.5, 0.55, 1.5],
      [-3.8, -0.85, -1.9],
      [4.7, 0.78, 1.8],
      [7.3, -0.55, -1.2],
      [2.8, -1.55, -2.5],
    ];
    jellySpots.forEach(([jx, jy, jz], idx) => {
      const grp = new THREE.Group();
      const bell = new THREE.Mesh(bellGeo, jellyMat);
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 0.07;
      core.scale.set(1, 0.72, 1);
      grp.add(bell, core);

      const tentacles: THREE.Mesh[] = [];
      for (let t = 0; t < 7; t++) {
        const ang = (t / 7) * Math.PI * 2;
        const r = t % 2 === 0 ? 0.15 : 0.08;
        const tent = new THREE.Mesh(tentacleGeo, tentMat);
        tent.position.set(Math.cos(ang) * r, 0.02, Math.sin(ang) * r);
        grp.add(tent);
        tentacles.push(tent);
      }
      grp.position.set(jx, jy, jz);
      grp.scale.setScalar(0.84 + (idx % 3) * 0.14);
      this.root.add(grp);
      this.jellyActors.push({
        group: grp,
        bell,
        tentacles,
        baseX: jx,
        baseY: jy,
        baseZ: jz,
        phase: idx * 1.45,
      });
    });
  }

  private buildBubbles(): THREE.InstancedMesh {
    const bubbleCount = 52;
    const bubbleGeo = new THREE.SphereGeometry(0.055, 8, 6);
    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.62,
    });
    const mesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    this.root.add(mesh);
    this.disposables.push(bubbleGeo, bubbleMat);

    for (let i = 0; i < bubbleCount; i++) {
      this.bubbleStates.push({
        x: ((i * 37.3) % (BLOCK_HALF_W * 1.75)) - BLOCK_HALF_W * 0.875,
        y: -2.5 + ((i * 1.13) % 5.2),
        z: ((i * 23.7) % (BLOCK_HALF_D * 1.5)) - BLOCK_HALF_D * 0.75,
        speed: 0.32 + (i % 5) * 0.11,
        scale: 0.55 + (i % 4) * 0.32,
        phase: i * 0.9,
      });
    }
    return mesh;
  }

  private buildSonarWaveVisuals(sonarConeTex: THREE.CanvasTexture): {
    depthGuideLine: THREE.Line;
    sonarConeMesh: THREE.Mesh;
    sonarConeMat: THREE.MeshBasicMaterial;
    bathymetryGlow: THREE.Mesh;
    bathymetryGlowMat: THREE.MeshBasicMaterial;
    outgoingArrow: THREE.Group;
    reflectedArrow: THREE.Group;
    impactRing: THREE.Mesh;
    impactRingMat: THREE.MeshBasicMaterial;
  } {
    // Vertical dashed measurement guide line
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -5, 0),
    ]);
    const lineMat = new THREE.LineDashedMaterial({
      color: 0xe0f2fe,
      dashSize: 0.2,
      gapSize: 0.15,
      transparent: true,
      opacity: 0.55,
    });
    const depthGuideLine = new THREE.Line(lineGeo, lineMat);
    depthGuideLine.computeLineDistances();
    this.beamGroup.add(depthGuideLine);
    this.disposables.push(lineGeo, lineMat);

    // Volumetric Multibeam Sonar Cone (inspired by Reference Images 1 & 3!)
    const coneGeo = new THREE.ConeGeometry(1.0, 1.0, 28, 1, true);
    coneGeo.translate(0, -0.5, 0); // Apex at local Y = 0, base at local Y = -1
    const sonarConeMat = new THREE.MeshBasicMaterial({
      map: sonarConeTex,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const sonarConeMesh = new THREE.Mesh(coneGeo, sonarConeMat);
    sonarConeMesh.renderOrder = 5;
    this.beamGroup.add(sonarConeMesh);
    this.disposables.push(coneGeo, sonarConeMat);

    // Illuminated seafloor bathymetry scan patch directly under the sonar beam
    const bathyGeo = new THREE.CircleGeometry(1.45, 32);
    bathyGeo.rotateX(-Math.PI / 2);
    const bathymetryGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const bathymetryGlow = new THREE.Mesh(bathyGeo, bathymetryGlowMat);
    bathymetryGlow.renderOrder = 6;
    this.beamGroup.add(bathymetryGlow);
    this.disposables.push(bathyGeo, bathymetryGlowMat);

    // Curved downward-convex ultrasonic wave arcs (crisp textbook Hình 14.2)
    const arcGeo = new THREE.TorusGeometry(1.0, 0.052, 12, 36, Math.PI * 0.62);
    arcGeo.rotateZ(-Math.PI / 2 - (Math.PI * 0.62) / 2);
    this.disposables.push(arcGeo);

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i === 0 ? 0xffffff : 0x00d4ff,
        emissive: 0x00b4ff,
        emissiveIntensity: 1.9,
        roughness: 0.14,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(arcGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 7;
      this.beamGroup.add(mesh);
      this.outgoingArcs.push({ mesh, mat, delayFrac: i * 0.085 });
      this.disposables.push(mat);
    }

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i === 0 ? 0xffef99 : 0xff7b00,
        emissive: 0xff6a00,
        emissiveIntensity: 2.0,
        roughness: 0.14,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(arcGeo, mat);
      mesh.rotation.z = Math.PI;
      mesh.visible = false;
      mesh.renderOrder = 7;
      this.beamGroup.add(mesh);
      this.reflectedArcs.push({ mesh, mat, delayFrac: i * 0.085 });
      this.disposables.push(mat);
    }

    const makeArrow = (hex: number, pointUp: boolean) => {
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.95,
        roughness: 0.25,
      });
      const shaftGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.58, 10);
      const coneGeoA = new THREE.ConeGeometry(0.135, 0.29, 12);
      const shaft = new THREE.Mesh(shaftGeo, mat);
      const cone = new THREE.Mesh(coneGeoA, mat);
      if (pointUp) {
        shaft.position.y = -0.14;
        cone.position.y = 0.24;
      } else {
        shaft.position.y = 0.14;
        cone.position.y = -0.24;
        cone.rotation.x = Math.PI;
      }
      grp.add(shaft, cone);
      grp.visible = false;
      this.disposables.push(mat, shaftGeo, coneGeoA);
      return grp;
    };

    const outgoingArrow = makeArrow(0x38bdf8, false);
    const reflectedArrow = makeArrow(0xf59e0b, true);
    this.beamGroup.add(outgoingArrow, reflectedArrow);

    const impactGeo = new THREE.RingGeometry(0.24, 0.39, 36);
    impactGeo.rotateX(-Math.PI / 2);
    const impactRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const impactRing = new THREE.Mesh(impactGeo, impactRingMat);
    impactRing.visible = false;
    impactRing.renderOrder = 8;
    this.beamGroup.add(impactRing);
    this.disposables.push(impactGeo, impactRingMat);

    return {
      depthGuideLine,
      sonarConeMesh,
      sonarConeMat,
      bathymetryGlow,
      bathymetryGlowMat,
      outgoingArrow,
      reflectedArrow,
      impactRing,
      impactRingMat,
    };
  }

  public getEmitterWorldY(): number {
    return WATER_Y + EMITTER_LOCAL_Y;
  }

  public getSeabedWorldYAt(x: number, z = 0): number {
    return this.currentSeabedShiftY + terrainLocalHeight(x, z);
  }

  public getCurrentDepthMeters(): number {
    const dist = this.getEmitterWorldY() - this.getSeabedWorldYAt(this.currentShipX, 0);
    return worldDistToDepthMeters(dist);
  }

  public setTargetDepthMeters(depthMeters: number, immediate = false): void {
    const desiredDist = depthMetersToWorldDist(depthMeters);
    const localH = terrainLocalHeight(this.targetShipX, 0);
    this.targetSeabedShiftY = this.getEmitterWorldY() - desiredDist - localH;
    if (immediate) {
      this.currentSeabedShiftY = this.targetSeabedShiftY;
      this.seabedGroup.position.y = this.currentSeabedShiftY;
    }
    if (this.phase === 'idle') {
      this.pulseDepthMeters = Math.round(depthMeters);
      this.totalPhysical = (2 * this.pulseDepthMeters) / SOUND_SPEED_SEA;
    }
  }

  public setTargetShipX(x: number): void {
    this.targetShipX = THREE.MathUtils.clamp(x, -5.8, 5.8);
  }

  public setAutoCruise(enabled: boolean): void {
    this.autoCruise = enabled;
  }

  public triggerSonarPulse(onReturnSound?: () => void): void {
    this.onReturnSoundCallback = onReturnSound;
    this.pulseShipX = this.currentShipX;
    this.pulseSeabedY = this.getSeabedWorldYAt(this.pulseShipX, 0);
    this.pulseDepthMeters = this.getCurrentDepthMeters();
    this.totalPhysical = (2 * this.pulseDepthMeters) / SOUND_SPEED_SEA;
    this.elapsedPhysical = 0;
    this.waveProgress = 0;
    this.phase = 'outgoing';
    this.impactAge = 99;
    this.emitterFlash = 1.0;
    this.receiveFlash = 0;
  }

  public reset(defaultDepth = 1500): void {
    this.phase = 'idle';
    this.waveProgress = 0;
    this.elapsedPhysical = 0;
    this.autoCruise = false;
    this.targetShipX = 0;
    this.impactAge = 99;
    this.emitterFlash = 0;
    this.receiveFlash = 0;
    this.setTargetDepthMeters(defaultDepth, false);
    this.hideWaves();
  }

  private hideWaves(): void {
    this.outgoingArcs.forEach((a) => (a.mesh.visible = false));
    this.reflectedArcs.forEach((a) => (a.mesh.visible = false));
    this.outgoingArrow.visible = false;
    this.reflectedArrow.visible = false;
    this.impactRing.visible = false;
  }

  public update(
    dt: number,
    elapsed: number,
    playbackSpeed: number,
    shipSpeed = 1.0,
  ): OceanSceneState {
    const clampedPlayback = THREE.MathUtils.clamp(playbackSpeed, 0.1, 2.5);
    const ambientRate = THREE.MathUtils.clamp(clampedPlayback, 0.3, 2.0);

    // 1. Auto-cruise survey ship smoothly over shallow reef & deep trench
    if (this.autoCruise) {
      const cruiseVel = 1.2 * THREE.MathUtils.clamp(shipSpeed, 0.3, 2.5) * ambientRate;
      this.targetShipX += this.cruiseDirection * cruiseVel * dt;
      if (this.targetShipX > 5.4) {
        this.targetShipX = 5.4;
        this.cruiseDirection = -1;
      } else if (this.targetShipX < -5.4) {
        this.targetShipX = -5.4;
        this.cruiseDirection = 1;
      }
    }

    // 2. Smoothly damp ship X & seabed depth elevation
    this.currentShipX = THREE.MathUtils.damp(this.currentShipX, this.targetShipX, 5.5, dt);
    this.currentSeabedShiftY = THREE.MathUtils.damp(
      this.currentSeabedShiftY,
      this.targetSeabedShiftY,
      5.5,
      dt,
    );
    this.seabedGroup.position.y = this.currentSeabedShiftY;

    // 3. Scroll water normal map & animate sculpted Stokes ocean waves with hull-displacement clearance
    this.waterNormalTex.offset.x = (elapsed * 0.085) % 1;
    this.waterNormalTex.offset.y = (elapsed * 0.042) % 1;

    // Sample ship buoyancy first so water surface gently parts beneath the hull interior without ever clipping the deck
    const hCenter = sampleOceanWaveHeight(this.currentShipX, 0, elapsed);
    const hBow = sampleOceanWaveHeight(this.currentShipX + 1.8, 0, elapsed);
    const hStern = sampleOceanWaveHeight(this.currentShipX - 1.8, 0, elapsed);
    const hPort = sampleOceanWaveHeight(this.currentShipX, -0.8, elapsed);
    const hStbd = sampleOceanWaveHeight(this.currentShipX, 0.8, elapsed);

    const bob = hCenter * 0.85 + 0.12;
    const pitch = THREE.MathUtils.clamp((hBow - hStern) * 0.14, -0.075, 0.075);
    const roll = THREE.MathUtils.clamp((hPort - hStbd) * 0.15, -0.065, 0.065);
    this.shipGroup.position.set(this.currentShipX, WATER_Y + bob, 0);
    this.shipGroup.rotation.set(roll, 0, pitch);

    const pos = this.waterSurfaceGeo.attributes.position as THREE.BufferAttribute;
    const norm = this.waterSurfaceGeo.attributes.normal as THREE.BufferAttribute;
    const col = this.waterSurfaceGeo.attributes.color as THREE.BufferAttribute;
    const sample = this._waveSample;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      sampleOceanWaveWithGrad(x, z, elapsed, sample);

      // Gentle hull-footprint displacement depression so waves lap cleanly on the waterline & never slice through the ship
      const hx = (x - this.currentShipX) / 2.55;
      const hz = z / 0.92;
      const hullDistSq = hx * hx + hz * hz;
      let waveY = sample.y;
      if (hullDistSq < 1.25) {
        const insideFactor = 1 - THREE.MathUtils.smoothstep(hullDistSq, 0.55, 1.25);
        const targetUnderHull = bob - 0.16;
        waveY = THREE.MathUtils.lerp(waveY, Math.min(waveY, targetUnderHull), insideFactor);
      }

      pos.setY(i, this.waterSurfaceBaseY[i] + waveY);

      // Exact analytical normal from partial derivatives so every wave slope catches crisp specular sunlight
      const nx = -sample.dhdx;
      const ny = 1.0;
      const nz = -sample.dhdz;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      norm.setXYZ(i, nx * invLen, ny * invLen, nz * invLen);

      // Rich linear-sRGB marine color ramp: deep navy troughs -> vivid cerulean slopes -> sunlit turquoise & whitecap crests
      const hNorm = THREE.MathUtils.clamp((sample.y + 0.25) / 0.54, 0, 1);
      const slopeBoost = Math.min(0.32, (sample.dhdx * sample.dhdx + sample.dhdz * sample.dhdz) * 0.18);
      const foam = THREE.MathUtils.smoothstep(hNorm + slopeBoost * 0.5, 0.68, 0.95);

      let r = THREE.MathUtils.lerp(0.004, 0.045, hNorm);
      let g = THREE.MathUtils.lerp(0.075, 0.52, hNorm);
      let b = THREE.MathUtils.lerp(0.24, 0.82, hNorm);

      // Blend crisp white-aqua seafoam onto sharp wave peaks
      if (foam > 0.001) {
        r = THREE.MathUtils.lerp(r, 0.9, foam);
        g = THREE.MathUtils.lerp(g, 0.97, foam);
        b = THREE.MathUtils.lerp(b, 1.0, foam);
      }
      col.setXYZ(i, r, g, b);
    }
    pos.needsUpdate = true;
    norm.needsUpdate = true;
    col.needsUpdate = true;

    // Seal all 4 cutaway water panes cleanly from sculpted wave top down to seabed contour
    const syncWallX = (geo: THREE.PlaneGeometry, fixedZ: number) => {
      const attr = geo.attributes.position as THREE.BufferAttribute;
      const cols = WATER_SEG_X + 1;
      for (let i = 0; i < cols; i++) {
        const x = attr.getX(i);
        const wave = sampleOceanWaveHeight(x, fixedZ, elapsed);
        attr.setY(i, WATER_Y + wave);
        const bedY = this.currentSeabedShiftY + terrainLocalHeight(x, fixedZ) - 0.06;
        attr.setY(i + cols, bedY);
      }
      attr.needsUpdate = true;
    };

    const syncWallZ = (geo: THREE.PlaneGeometry, fixedX: number, sign: number) => {
      const attr = geo.attributes.position as THREE.BufferAttribute;
      const cols = WATER_SEG_Z + 1;
      for (let i = 0; i < cols; i++) {
        const localX = attr.getX(i);
        const z = -sign * localX;
        const wave = sampleOceanWaveHeight(fixedX, z, elapsed);
        attr.setY(i, WATER_Y + wave);
        const bedY = this.currentSeabedShiftY + terrainLocalHeight(fixedX, z) - 0.06;
        attr.setY(i + cols, bedY);
      }
      attr.needsUpdate = true;
    };

    syncWallX(this.frontWaterWallGeo, BLOCK_HALF_D);
    syncWallX(this.backWaterWallGeo, -BLOCK_HALF_D);
    syncWallZ(this.leftWaterWallGeo, -BLOCK_HALF_W, 1);
    syncWallZ(this.rightWaterWallGeo, BLOCK_HALF_W, -1);

    // Sync crisp front waterline meniscus ribbon to highlight the undulating cross-section wave profile
    const menAttr = this.frontMeniscusGeo.attributes.position as THREE.BufferAttribute;
    const menCols = WATER_SEG_X + 1;
    for (let i = 0; i < menCols; i++) {
      const x = menAttr.getX(i);
      const topY = WATER_Y + sampleOceanWaveHeight(x, BLOCK_HALF_D, elapsed) + 0.02;
      menAttr.setY(i, topY);
      menAttr.setY(i + menCols, topY - 0.09);
    }
    menAttr.needsUpdate = true;

    const fAttr = this.frameLine.geometry.attributes.position as THREE.BufferAttribute;
    fAttr.setY(0, WATER_Y + sampleOceanWaveHeight(-BLOCK_HALF_W, BLOCK_HALF_D, elapsed));
    fAttr.setY(1, this.currentSeabedShiftY + terrainLocalHeight(-BLOCK_HALF_W, BLOCK_HALF_D));
    fAttr.setY(2, this.currentSeabedShiftY + terrainLocalHeight(BLOCK_HALF_W, BLOCK_HALF_D));
    fAttr.setY(3, WATER_Y + sampleOceanWaveHeight(BLOCK_HALF_W, BLOCK_HALF_D, elapsed));
    fAttr.needsUpdate = true;

    // 4. Conform wake plane vertices cleanly over the outer swells around the hull perimeter
    const wakeX = this.currentShipX - 0.35;
    this.wakeMesh.position.set(wakeX, WATER_Y, 0);
    const wPos = this.wakeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wPos.count; i++) {
      const lx = wPos.getX(i);
      const lz = wPos.getZ(i);
      const wx = wakeX + lx;
      let wy = sampleOceanWaveHeight(wx, lz, elapsed) + 0.028;
      const hx = (wx - this.currentShipX) / 2.55;
      const hz = lz / 0.92;
      const hullDistSq = hx * hx + hz * hz;
      if (hullDistSq < 1.25) {
        const insideFactor = 1 - THREE.MathUtils.smoothstep(hullDistSq, 0.55, 1.25);
        wy = THREE.MathUtils.lerp(wy, Math.min(wy, bob - 0.12), insideFactor);
      }
      wPos.setY(i, wy);
    }
    wPos.needsUpdate = true;

    this.radarBar.rotation.y = elapsed * 2.6;
    this.propellerGroup.rotation.x += dt * (this.autoCruise ? 14 * shipSpeed : 5.5);

    // Animate fluttering orange stern flag
    const flagAttr = this.sternFlagGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < flagAttr.count; i++) {
      const fx = flagAttr.getX(i); // 0 at pole -> -0.54 at trailing edge
      const dist = -fx;
      const flutter = Math.sin(elapsed * 8.5 + dist * 11) * 0.065 * (dist / 0.54);
      flagAttr.setZ(i, flutter);
    }
    flagAttr.needsUpdate = true;

    // 5. Sunbeam shimmer, sea fan sway & cloud drift
    this.sunbeams.forEach((b, i) => {
      b.rotation.z = -0.19 + Math.sin(elapsed * 0.5 + i * 1.3) * 0.035;
    });
    this.seaFans.forEach((f, i) => {
      f.rotation.z = Math.sin(elapsed * 1.15 + i * 1.2) * 0.07;
    });
    this.clouds.forEach((c, i) => {
      c.position.x += dt * (0.14 + i * 0.04);
      if (c.position.x > 14.5) c.position.x = -14.5;
    });

    // 6. Animate sculpted multi-species reef fish, jellyfish & rising micro-bubbles
    const floorClearanceY = this.currentSeabedShiftY + 1.45;
    for (const f of this.fishActors) {
      f.xPos += f.dir * f.speed * dt * ambientRate;
      if (f.xPos > BLOCK_HALF_W - 1.0) f.xPos = -(BLOCK_HALF_W - 1.0);
      if (f.xPos < -(BLOCK_HALF_W - 1.0)) f.xPos = BLOCK_HALF_W - 1.0;

      const swimY = Math.max(f.baseY + Math.sin(elapsed * 1.55 + f.phase) * 0.2, floorClearanceY);
      f.group.position.set(f.xPos, Math.min(swimY, WATER_Y - 0.65), f.baseZ);

      // Realistic sinusoidal body yaw + articulated tail wag + flapping pectoral fins
      const wag = Math.sin(elapsed * 8.5 * Math.min(ambientRate, 1.4) + f.phase);
      f.group.rotation.y = wag * 0.07;
      f.tailPivot.rotation.y = wag * 0.44;
      f.leftFin.rotation.y = 0.45 + Math.cos(elapsed * 7.0 + f.phase) * 0.28;
      f.rightFin.rotation.y = -0.45 - Math.cos(elapsed * 7.0 + f.phase) * 0.28;
    }

    for (const j of this.jellyActors) {
      const pulse = Math.sin(elapsed * 2.1 + j.phase);
      const jy = Math.max(j.baseY + Math.sin(elapsed * 0.8 + j.phase) * 0.34, floorClearanceY + 0.35);
      j.group.position.set(
        j.baseX + Math.cos(elapsed * 0.45 + j.phase) * 0.28,
        Math.min(jy, WATER_Y - 0.9),
        j.baseZ,
      );
      j.bell.scale.set(1 + pulse * 0.15, 1 - pulse * 0.13, 1 + pulse * 0.15);
      j.tentacles.forEach((t, ti) => {
        t.rotation.z = Math.sin(elapsed * 2.4 + j.phase + ti * 0.8) * 0.18;
      });
    }

    // Rising translucent micro-bubbles
    for (let i = 0; i < this.bubbleStates.length; i++) {
      const b = this.bubbleStates[i];
      b.y += b.speed * dt * ambientRate;
      const minY = this.currentSeabedShiftY + terrainLocalHeight(b.x, b.z) + 0.2;
      if (b.y > WATER_Y - 0.18 || b.y < minY) {
        b.y = minY;
      }
      this._bubbleDummy.position.set(
        b.x + Math.sin(elapsed * 1.8 + b.phase) * 0.08,
        b.y,
        b.z,
      );
      this._bubbleDummy.scale.setScalar(b.scale);
      this._bubbleDummy.updateMatrix();
      this.bubblesMesh.setMatrixAt(i, this._bubbleDummy.matrix);
    }
    this.bubblesMesh.instanceMatrix.needsUpdate = true;

    // 7. Update vertical depth guide line, volumetric sonar cone & bathymetry glow
    const activeX =
      this.phase === 'outgoing' || this.phase === 'returning' ? this.pulseShipX : this.currentShipX;
    const topY = this.getEmitterWorldY() + bob;
    const bottomY =
      this.phase === 'outgoing' || this.phase === 'returning'
        ? this.pulseSeabedY
        : this.getSeabedWorldYAt(activeX, 0);
    const span = Math.max(0.6, topY - bottomY);

    const gPos = this.depthGuideLine.geometry.attributes.position as THREE.BufferAttribute;
    gPos.setXYZ(0, activeX, topY - 0.04, 0);
    gPos.setXYZ(1, activeX, bottomY + 0.05, 0);
    gPos.needsUpdate = true;
    this.depthGuideLine.computeLineDistances();

    // Volumetric multibeam sonar cone smoothly aligns from keel transducer to seabed!
    const coneRadius = THREE.MathUtils.clamp(span * 0.32, 0.95, 2.55);
    this.sonarConeMesh.position.set(activeX, topY - 0.02, 0);
    this.sonarConeMesh.scale.set(coneRadius, span, coneRadius * 0.65);
    const isActivePulse = this.phase === 'outgoing' || this.phase === 'returning';
    this.sonarConeMat.opacity = isActivePulse ? 0.34 : 0.12;

    this.bathymetryGlow.position.set(activeX, bottomY + 0.06, 0);
    this.bathymetryGlow.scale.setScalar(coneRadius * 0.72);
    this.bathymetryGlowMat.color.setHex(this.phase === 'returning' ? 0xfbbf24 : 0x38bdf8);
    this.bathymetryGlowMat.opacity = isActivePulse ? 0.42 : 0.16;

    // 8. Sonar Emitter glow feedback
    this.emitterFlash = Math.max(0, this.emitterFlash - dt * 2.2);
    this.receiveFlash = Math.max(0, this.receiveFlash - dt * 1.8);
    if (this.receiveFlash > 0.05) {
      this.sonarDomeMat.color.setHex(0xfbbf24);
      this.sonarDomeMat.emissive.setHex(0xf59e0b);
      this.sonarDomeMat.emissiveIntensity = 1.5 + this.receiveFlash * 2.2;
      this.sonarHaloMat.color.setHex(0xfde68a);
    } else {
      this.sonarDomeMat.color.setHex(0x38bdf8);
      this.sonarDomeMat.emissive.setHex(0x0ea5e9);
      this.sonarDomeMat.emissiveIntensity =
        1.25 + this.emitterFlash * 2.5 + Math.sin(elapsed * 3) * 0.2;
      this.sonarHaloMat.color.setHex(0x7dd3fc);
    }

    // 9. Advance ultrasonic wave propagation with variable playbackSpeed (0.1x – 2.5x)
    const liveDepthM = this.getCurrentDepthMeters();
    if (this.phase === 'outgoing' || this.phase === 'returning') {
      const stepPhysical = dt * clampedPlayback;
      this.elapsedPhysical = Math.min(this.elapsedPhysical + stepPhysical, this.totalPhysical);
      this.waveProgress = (this.elapsedPhysical / this.totalPhysical) * 2.0;

      if (this.phase === 'outgoing' && this.waveProgress >= 1.0) {
        this.phase = 'returning';
        this.impactAge = 0;
      }

      if (this.waveProgress >= 2.0) {
        this.waveProgress = 2.0;
        this.elapsedPhysical = this.totalPhysical;
        this.phase = 'completed';
        this.receiveFlash = 1.0;
        this.hideWaves();
        this.onReturnSoundCallback?.();
      } else {
        this.updateWaveMeshes(activeX, topY, bottomY);
      }
    } else if (this.phase === 'idle') {
      this.pulseDepthMeters = liveDepthM;
      this.totalPhysical = (2 * liveDepthM) / SOUND_SPEED_SEA;
    }

    // Animate seabed reflection impact ring
    if (this.impactAge < 1.3) {
      this.impactAge += dt * Math.max(clampedPlayback, 0.35) * 1.15;
      const t = Math.min(this.impactAge / 1.1, 1);
      this.impactRing.visible = t < 1;
      this.impactRing.position.set(activeX, bottomY + 0.08, 0);
      this.impactRing.scale.setScalar(0.8 + t * 5.2);
      this.impactRingMat.opacity = (1 - t) * 0.9;
    } else {
      this.impactRing.visible = false;
    }

    return {
      phase: this.phase,
      elapsedPhysical: this.elapsedPhysical,
      totalPhysical: this.totalPhysical,
      currentDepthMeters: liveDepthM,
      pulseDepthMeters: this.phase === 'idle' ? liveDepthM : this.pulseDepthMeters,
    };
  }

  private updateWaveMeshes(beamX: number, topY: number, bottomY: number): void {
    let anyOutVisible = false;
    this.outgoingArcs.forEach((entry, idx) => {
      const localP = this.waveProgress - entry.delayFrac;
      if (localP > 0 && localP < 1.0) {
        anyOutVisible = true;
        entry.mesh.visible = true;
        const y = THREE.MathUtils.lerp(topY - 0.1, bottomY + 0.08, localP);
        const radius = 0.44 + localP * 1.2;
        entry.mesh.position.set(beamX, y + radius * 0.72, 0.18);
        entry.mesh.scale.set(radius, radius * 0.72, 1.0);
        const fade = Math.sin(localP * Math.PI) * 0.9 + 0.22;
        entry.mat.opacity = Math.min(1, fade) * (1 - idx * 0.16);
      } else {
        entry.mesh.visible = false;
      }
    });

    if (this.phase === 'outgoing' && anyOutVisible) {
      const leadY = THREE.MathUtils.lerp(topY - 0.25, bottomY + 0.45, Math.min(this.waveProgress, 1));
      this.outgoingArrow.visible = true;
      this.outgoingArrow.position.set(beamX - 1.25, leadY, 0.24);
    } else {
      this.outgoingArrow.visible = false;
    }

    let anyRefVisible = false;
    this.reflectedArcs.forEach((entry, idx) => {
      const localP = this.waveProgress - 1.0 - entry.delayFrac;
      if (localP > 0 && localP < 1.0) {
        anyRefVisible = true;
        entry.mesh.visible = true;
        const y = THREE.MathUtils.lerp(bottomY + 0.1, topY - 0.08, localP);
        const radius = 0.5 + localP * 1.15;
        entry.mesh.position.set(beamX, y - radius * 0.72, 0.24);
        entry.mesh.scale.set(radius, radius * 0.72, 1.0);
        const fade = Math.sin(localP * Math.PI) * 0.9 + 0.25;
        entry.mat.opacity = Math.min(1, fade) * (1 - idx * 0.16);
      } else {
        entry.mesh.visible = false;
      }
    });

    if (this.phase === 'returning' && anyRefVisible) {
      const leadP = Math.min(Math.max(this.waveProgress - 1.0, 0), 1);
      const leadY = THREE.MathUtils.lerp(bottomY + 0.45, topY - 0.25, leadP);
      this.reflectedArrow.visible = true;
      this.reflectedArrow.position.set(beamX + 1.28, leadY, 0.28);
    } else {
      this.reflectedArrow.visible = false;
    }
  }

  public getLabelPositions(): OceanLabelPositions {
    const activeX =
      this.phase === 'outgoing' || this.phase === 'returning' ? this.pulseShipX : this.currentShipX;
    const topY = this.getEmitterWorldY();
    const bottomY =
      this.phase === 'outgoing' || this.phase === 'returning'
        ? this.pulseSeabedY
        : this.getSeabedWorldYAt(activeX, 0);

    this._sonarPos.set(activeX + 0.35, topY - 0.02, 0.35);
    this._seabedPos.set(activeX, bottomY - 0.15, 0.45);

    const showOutgoing = this.phase === 'outgoing';
    const showReflected = this.phase === 'returning';

    if (showOutgoing) {
      const y = THREE.MathUtils.lerp(topY - 0.4, bottomY + 0.5, Math.min(this.waveProgress, 1));
      this._outPos.set(activeX - 1.65, y, 0.25);
    } else {
      this._outPos.set(activeX - 1.5, (topY + bottomY) * 0.5 + 0.4, 0.25);
    }

    if (showReflected) {
      const p = Math.min(Math.max(this.waveProgress - 1.0, 0), 1);
      const y = THREE.MathUtils.lerp(bottomY + 0.5, topY - 0.4, p);
      this._refPos.set(activeX + 1.68, y, 0.25);
    } else {
      this._refPos.set(activeX + 1.5, (topY + bottomY) * 0.5 - 0.4, 0.25);
    }

    return {
      sonar: this._sonarPos,
      outgoing: this._outPos,
      reflected: this._refPos,
      seabed: this._seabedPos,
      showOutgoing,
      showReflected,
    };
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
