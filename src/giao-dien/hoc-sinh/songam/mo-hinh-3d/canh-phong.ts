import * as THREE from 'three';
import {
  createConcreteWallTexture,
  createContactShadowTexture,
  createRoomDiagramTexture,
  createWoodParquetTexture,
} from './van-thu-tuc';
import {
  ECHO_DISTANCE_THRESHOLD,
  SOUND_SPEED_AIR,
  WavePhase,
} from '../kieu-du-lieu/mo-phong';

export interface RoomSceneState {
  phase: WavePhase;
  elapsedPhysical: number;
  totalPhysical: number;
  distanceMeters: number;
  hasEcho: boolean;
}

export interface RoomLabelPositions {
  source: THREE.Vector3;
  outgoing: THREE.Vector3;
  reflected: THREE.Vector3;
  wall: THREE.Vector3;
  showOutgoing: boolean;
  showReflected: boolean;
}

const FLOOR_Y = -2.2;
const ROOM_HEIGHT = 5.4;
const ROOM_DEPTH = 6.2;
const SOURCE_X = -6.2;
const MIN_DIST_M = 3;
const MAX_DIST_M = 30;
const MIN_SPAN_WORLD = 2.6; // Room length in world units at d = 3 m
const MAX_SPAN_WORLD = 13.6; // Room length in world units at d = 30 m

function distMetersToWorldSpan(d: number): number {
  const t = THREE.MathUtils.clamp((d - MIN_DIST_M) / (MAX_DIST_M - MIN_DIST_M), 0, 1);
  return THREE.MathUtils.lerp(MIN_SPAN_WORLD, MAX_SPAN_WORLD, t);
}

interface RoomWaveArc {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  delayFrac: number;
}

export class RoomEchoScene {
  public readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private readonly reflectingWallGroup = new THREE.Group();
  private readonly wallGlowMat: THREE.MeshStandardMaterial;
  private readonly speakerCone: THREE.Mesh;
  private readonly floorRulerLine: THREE.Line;
  private readonly rulerCapRight: THREE.Mesh;
  private readonly thresholdMarker: THREE.Group;

  // Wave visual components
  private readonly outgoingArcs: RoomWaveArc[] = [];
  private readonly reflectedArcs: RoomWaveArc[] = [];
  private readonly outgoingArrow: THREE.Group;
  private readonly reflectedArrow: THREE.Group;
  private readonly earRing: THREE.Mesh;
  private readonly earRingMat: THREE.MeshBasicMaterial;

  // Dynamic room distance state
  private targetDistanceM = 20;
  private currentDistanceM = 20;
  private currentWallX = SOURCE_X + distMetersToWorldSpan(20);

  // Wave kinematics
  private phase: WavePhase = 'idle';
  private waveProgress = 0; // 0 -> 1 outgoing, 1 -> 2 returning
  private elapsedPhysical = 0;
  private totalPhysical = (2 * 20) / SOUND_SPEED_AIR;
  private pulseDistanceM = 20;
  private wallFlash = 0;
  private speakerPulse = 0;
  private earFlash = 0;

  private readonly _srcPos = new THREE.Vector3();
  private readonly _outPos = new THREE.Vector3();
  private readonly _refPos = new THREE.Vector3();
  private readonly _wallPos = new THREE.Vector3();

  constructor(maxAnisotropy: number) {
    const woodTex = createWoodParquetTexture(maxAnisotropy);
    const concreteTex = createConcreteWallTexture(maxAnisotropy);
    const posterTex = createRoomDiagramTexture(maxAnisotropy);
    const shadowTex = createContactShadowTexture();
    this.disposables.push(woodTex, concreteTex, posterTex, shadowTex);

    // 1. Cutaway Room Architectural Shell (wide enough to accommodate full 30m track)
    const floorW = 18.6;
    const floorCenterX = 0.8;

    const floorGeo = new THREE.BoxGeometry(floorW, 0.34, ROOM_DEPTH);
    const floorMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.52,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(floorCenterX, FLOOR_Y - 0.17, 0);
    floor.receiveShadow = true;
    this.root.add(floor);
    this.disposables.push(floorGeo, floorMat);

    // Back plaster wall (neutral warm slate-ivory)
    const plasterMat = new THREE.MeshStandardMaterial({
      color: 0xe9eef4,
      roughness: 0.86,
      metalness: 0.02,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.6,
      metalness: 0.08,
    });
    const backWallGeo = new THREE.BoxGeometry(floorW, ROOM_HEIGHT, 0.28);
    const backWall = new THREE.Mesh(backWallGeo, plasterMat);
    backWall.position.set(floorCenterX, FLOOR_Y + ROOM_HEIGHT / 2, -ROOM_DEPTH / 2 - 0.14);
    backWall.receiveShadow = true;
    this.root.add(backWall);

    // Left end wall behind speaker
    const leftWallGeo = new THREE.BoxGeometry(0.32, ROOM_HEIGHT, ROOM_DEPTH + 0.28);
    const leftWall = new THREE.Mesh(leftWallGeo, plasterMat);
    leftWall.position.set(floorCenterX - floorW / 2 - 0.16, FLOOR_Y + ROOM_HEIGHT / 2, -0.14);
    leftWall.receiveShadow = true;
    this.root.add(leftWall);

    // Ceiling slab with recessed warm light strips
    const ceilGeo = new THREE.BoxGeometry(floorW + 0.32, 0.26, ROOM_DEPTH + 0.28);
    const ceil = new THREE.Mesh(ceilGeo, trimMat);
    ceil.position.set(floorCenterX - 0.16, FLOOR_Y + ROOM_HEIGHT + 0.13, -0.14);
    this.root.add(ceil);

    // Baseboard molding along back wall
    const baseGeo = new THREE.BoxGeometry(floorW, 0.22, 0.08);
    const base = new THREE.Mesh(baseGeo, trimMat);
    base.position.set(floorCenterX, FLOOR_Y + 0.11, -ROOM_DEPTH / 2 + 0.04);
    this.root.add(base);

    // Recessed acoustic ceiling light panels
    const panelGeo = new THREE.BoxGeometry(2.1, 0.04, 0.65);
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff7ed,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    [-4.2, 0.8, 5.8].forEach((lx) => {
      const p = new THREE.Mesh(panelGeo, panelMat);
      p.position.set(lx, FLOOR_Y + ROOM_HEIGHT - 0.02, 0);
      this.root.add(p);
    });

    // Classroom physics poster framed on back wall
    const frameGeo = new THREE.BoxGeometry(3.75, 2.38, 0.08);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.3 });
    const posterFrame = new THREE.Mesh(frameGeo, frameMat);
    posterFrame.position.set(-2.2, FLOOR_Y + 3.05, -ROOM_DEPTH / 2 + 0.04);
    const posterGeo = new THREE.PlaneGeometry(3.52, 2.18);
    const posterMat = new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.65 });
    const poster = new THREE.Mesh(posterGeo, posterMat);
    poster.position.set(-2.2, FLOOR_Y + 3.05, -ROOM_DEPTH / 2 + 0.085);
    this.root.add(posterFrame, poster);

    this.disposables.push(
      plasterMat,
      trimMat,
      backWallGeo,
      leftWallGeo,
      ceilGeo,
      baseGeo,
      panelGeo,
      panelMat,
      frameGeo,
      frameMat,
      posterGeo,
      posterMat,
    );

    // 2. Floor Distance Ruler & 11.35 m Echo Threshold Line
    const rulerMat = new THREE.LineBasicMaterial({ color: 0x0284c7 });
    const rulerGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(SOURCE_X, FLOOR_Y + 0.03, 1.85),
      new THREE.Vector3(this.currentWallX, FLOOR_Y + 0.03, 1.85),
    ]);
    this.floorRulerLine = new THREE.Line(rulerGeo, rulerMat);
    this.root.add(this.floorRulerLine);

    const capGeo = new THREE.BoxGeometry(0.08, 0.05, 0.55);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
    const capLeft = new THREE.Mesh(capGeo, capMat);
    capLeft.position.set(SOURCE_X, FLOOR_Y + 0.03, 1.85);
    this.rulerCapRight = new THREE.Mesh(capGeo, capMat);
    this.rulerCapRight.position.set(this.currentWallX, FLOOR_Y + 0.03, 1.85);
    this.root.add(capLeft, this.rulerCapRight);

    // Dashed amber threshold floor strip at d = 11.35 m (minimum distance for echo!)
    this.thresholdMarker = new THREE.Group();
    const threshX = SOURCE_X + distMetersToWorldSpan(ECHO_DISTANCE_THRESHOLD);
    const stripGeo = new THREE.BoxGeometry(0.09, 0.025, ROOM_DEPTH - 0.8);
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.5,
    });
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(threshX, FLOOR_Y + 0.02, 0);
    this.thresholdMarker.add(strip);
    this.root.add(this.thresholdMarker);

    this.disposables.push(rulerMat, rulerGeo, capGeo, capMat, stripGeo, stripMat);

    // 3. Sliding Concrete Reflecting Wall on the right
    const wallMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.78,
      metalness: 0.06,
    });
    const wallBodyGeo = new THREE.BoxGeometry(0.55, ROOM_HEIGHT - 0.04, ROOM_DEPTH - 0.16);
    const wallBody = new THREE.Mesh(wallBodyGeo, wallMat);
    wallBody.position.set(0.275, ROOM_HEIGHT / 2, 0);
    wallBody.castShadow = true;
    wallBody.receiveShadow = true;
    this.reflectingWallGroup.add(wallBody);

    // Acoustic reflection highlight plate on inner left face of the wall
    const glowPlaneGeo = new THREE.PlaneGeometry(ROOM_DEPTH - 0.5, ROOM_HEIGHT - 0.4);
    glowPlaneGeo.rotateY(-Math.PI / 2);
    this.wallGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.0,
      transparent: true,
      opacity: 0.0,
      roughness: 0.3,
    });
    const glowPlane = new THREE.Mesh(glowPlaneGeo, this.wallGlowMat);
    glowPlane.position.set(-0.015, ROOM_HEIGHT / 2, 0);
    this.reflectingWallGroup.add(glowPlane);

    // Metallic floor rail slider shoes under reflecting wall
    const shoeGeo = new THREE.BoxGeometry(0.75, 0.14, 0.45);
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.75 });
    [-2.4, 2.4].forEach((sz) => {
      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.position.set(0.275, 0.07, sz);
      this.reflectingWallGroup.add(shoe);
    });

    this.reflectingWallGroup.position.set(this.currentWallX, FLOOR_Y, 0);
    this.root.add(this.reflectingWallGroup);
    this.disposables.push(wallMat, wallBodyGeo, glowPlaneGeo, this.wallGlowMat, shoeGeo, shoeMat);

    // 4. Composite 3D Sound Source (Stylized Person Listener + Tripod Acoustic Speaker)
    const { speakerCone, earRing, earRingMat } = this.buildPersonAndSpeaker(shadowTex);
    this.speakerCone = speakerCone;
    this.earRing = earRing;
    this.earRingMat = earRingMat;

    // 5. Sound Wavefront Visualizers (Incident blue -> Reflected orange)
    const { outgoingArrow, reflectedArrow } = this.buildRoomWaves();
    this.outgoingArrow = outgoingArrow;
    this.reflectedArrow = reflectedArrow;
  }

  private buildPersonAndSpeaker(shadowTex: THREE.CanvasTexture): {
    speakerCone: THREE.Mesh;
    earRing: THREE.Mesh;
    earRingMat: THREE.MeshBasicMaterial;
  } {
    const actorGroup = new THREE.Group();
    actorGroup.position.set(SOURCE_X, FLOOR_Y, 0);

    // Grounded soft contact shadow
    const shadowGeo = new THREE.PlaneGeometry(2.6, 2.4);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(-0.2, 0.02, 0);
    actorGroup.add(shadow);

    // Stylized 7-part human student/observer standing at (-0.65, 0, -0.55)
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.65 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.85 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });

    const person = new THREE.Group();
    person.position.set(-0.62, 0, -0.52);

    const legGeo = new THREE.CapsuleGeometry(0.11, 0.68, 6, 10);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(0, 0.48, -0.14);
    leftLeg.castShadow = true;
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0, 0.48, 0.14);
    rightLeg.castShadow = true;

    const footGeo = new THREE.BoxGeometry(0.28, 0.1, 0.16);
    const f1 = new THREE.Mesh(footGeo, shoeMat);
    f1.position.set(0.05, 0.05, -0.14);
    const f2 = new THREE.Mesh(footGeo, shoeMat);
    f2.position.set(0.05, 0.05, 0.14);

    const torsoGeo = new THREE.CapsuleGeometry(0.24, 0.58, 8, 12);
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.set(0, 1.24, 0);
    torso.castShadow = true;

    const headGeo = new THREE.SphereGeometry(0.23, 18, 16);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.set(0.02, 1.88, 0);
    head.castShadow = true;

    const hairGeo = new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.set(-0.01, 1.91, 0);
    hair.rotation.z = 0.25;

    // Ear reception highlight ring near person's head
    const earRingGeo = new THREE.RingGeometry(0.26, 0.34, 24);
    const earRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const earRing = new THREE.Mesh(earRingGeo, earRingMat);
    earRing.position.set(0.02, 1.88, 0.28);
    person.add(leftLeg, rightLeg, f1, f2, torso, head, hair, earRing);
    actorGroup.add(person);

    // Composite Studio Acoustic Speaker on Tripod Stand at (0, 0, 0.48)
    const metalDarkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.32,
      metalness: 0.78,
    });
    const cabinetMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.25,
    });
    const accentCyanMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      roughness: 0.25,
      metalness: 0.3,
    });

    const speaker = new THREE.Group();
    speaker.position.set(0, 0, 0.48);

    // Tripod legs
    const tripodLegGeo = new THREE.CylinderGeometry(0.028, 0.028, 1.15, 8);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + 0.4;
      const leg = new THREE.Mesh(tripodLegGeo, metalDarkMat);
      leg.position.set(Math.cos(ang) * 0.24, 0.48, Math.sin(ang) * 0.24);
      leg.rotation.set(Math.sin(ang) * 0.42, 0, -Math.cos(ang) * 0.42);
      speaker.add(leg);
    }

    const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.35, 10);
    const pole = new THREE.Mesh(poleGeo, metalDarkMat);
    pole.position.y = 1.02;
    speaker.add(pole);

    // Speaker enclosure facing +X (toward right reflecting wall)
    const cabGeo = new THREE.BoxGeometry(0.54, 0.84, 0.56);
    const cab = new THREE.Mesh(cabGeo, cabinetMat);
    cab.position.set(0, 1.88, 0);
    cab.castShadow = true;
    speaker.add(cab);

    // Cyan woofer trim ring
    const trimGeo = new THREE.TorusGeometry(0.21, 0.022, 10, 24);
    trimGeo.rotateY(Math.PI / 2);
    const trim = new THREE.Mesh(trimGeo, accentCyanMat);
    trim.position.set(0.275, 1.82, 0);
    speaker.add(trim);

    // Vibrating speaker cone
    const coneGeo = new THREE.ConeGeometry(0.19, 0.14, 20);
    coneGeo.rotateZ(Math.PI / 2);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.45 });
    const speakerCone = new THREE.Mesh(coneGeo, coneMat);
    speakerCone.position.set(0.24, 1.82, 0);
    speaker.add(speakerCone);

    // Tweeter dome
    const tweetGeo = new THREE.SphereGeometry(0.065, 12, 10);
    const tweet = new THREE.Mesh(tweetGeo, accentCyanMat);
    tweet.position.set(0.26, 2.16, 0);
    speaker.add(tweet);

    actorGroup.add(speaker);
    this.root.add(actorGroup);

    this.disposables.push(
      shadowGeo,
      shadowMat,
      skinMat,
      shirtMat,
      pantsMat,
      hairMat,
      shoeMat,
      legGeo,
      footGeo,
      torsoGeo,
      headGeo,
      hairGeo,
      earRingGeo,
      earRingMat,
      metalDarkMat,
      cabinetMat,
      accentCyanMat,
      tripodLegGeo,
      poleGeo,
      cabGeo,
      trimGeo,
      coneGeo,
      coneMat,
      tweetGeo,
    );

    return { speakerCone, earRing, earRingMat };
  }

  private buildRoomWaves(): {
    outgoingArrow: THREE.Group;
    reflectedArrow: THREE.Group;
  } {
    // Vertical curved wave arcs propagating horizontally along +X / -X
    const arcGeo = new THREE.TorusGeometry(1.0, 0.048, 10, 32, Math.PI * 0.64);
    // Center arc pointing toward +X
    arcGeo.rotateZ(-(Math.PI * 0.64) / 2);
    this.disposables.push(arcGeo);

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i === 0 ? 0xffffff : 0x00b4ff,
        emissive: 0x0284c7,
        emissiveIntensity: 1.85,
        roughness: 0.14,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(arcGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 6;
      this.root.add(mesh);
      this.outgoingArcs.push({ mesh, mat, delayFrac: i * 0.09 });
      this.disposables.push(mat);
    }

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i === 0 ? 0xffef99 : 0xff6a00,
        emissive: 0xea580c,
        emissiveIntensity: 1.95,
        roughness: 0.14,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(arcGeo, mat);
      mesh.rotation.z = Math.PI; // Curve pointing left (-X) back toward listener
      mesh.visible = false;
      mesh.renderOrder = 6;
      this.root.add(mesh);
      this.reflectedArcs.push({ mesh, mat, delayFrac: i * 0.09 });
      this.disposables.push(mat);
    }

    const makeHorizArrow = (hex: number, pointRight: boolean) => {
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.15,
        roughness: 0.2,
      });
      const shaftGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.62, 10);
      shaftGeo.rotateZ(Math.PI / 2);
      const coneGeo = new THREE.ConeGeometry(0.14, 0.3, 12);
      coneGeo.rotateZ(pointRight ? -Math.PI / 2 : Math.PI / 2);
      const shaft = new THREE.Mesh(shaftGeo, mat);
      const cone = new THREE.Mesh(coneGeo, mat);
      shaft.position.x = pointRight ? -0.14 : 0.14;
      cone.position.x = pointRight ? 0.24 : -0.24;
      grp.add(shaft, cone);
      grp.visible = false;
      this.disposables.push(mat, shaftGeo, coneGeo);
      return grp;
    };

    const outgoingArrow = makeHorizArrow(0x00a2ff, true);
    const reflectedArrow = makeHorizArrow(0xff6a00, false);
    this.root.add(outgoingArrow, reflectedArrow);

    return { outgoingArrow, reflectedArrow };
  }

  public setTargetDistanceMeters(distanceM: number, immediate = false): void {
    this.targetDistanceM = THREE.MathUtils.clamp(distanceM, MIN_DIST_M, MAX_DIST_M);
    if (immediate) {
      this.currentDistanceM = this.targetDistanceM;
      this.currentWallX = SOURCE_X + distMetersToWorldSpan(this.currentDistanceM);
      this.reflectingWallGroup.position.x = this.currentWallX;
    }
    if (this.phase === 'idle') {
      this.pulseDistanceM = this.targetDistanceM;
      this.totalPhysical = (2 * this.pulseDistanceM) / SOUND_SPEED_AIR;
    }
  }

  public triggerVoicePulse(): void {
    this.pulseDistanceM = Number(this.targetDistanceM.toFixed(1));
    this.totalPhysical = (2 * this.pulseDistanceM) / SOUND_SPEED_AIR;
    this.elapsedPhysical = 0;
    this.waveProgress = 0;
    this.phase = 'outgoing';
    this.speakerPulse = 1.0;
    this.wallFlash = 0;
    this.earFlash = 0;
  }

  public reset(defaultDist = 20): void {
    this.phase = 'idle';
    this.waveProgress = 0;
    this.elapsedPhysical = 0;
    this.wallFlash = 0;
    this.speakerPulse = 0;
    this.earFlash = 0;
    this.setTargetDistanceMeters(defaultDist, false);
    this.hideWaves();
  }

  private hideWaves(): void {
    this.outgoingArcs.forEach((a) => (a.mesh.visible = false));
    this.reflectedArcs.forEach((a) => (a.mesh.visible = false));
    this.outgoingArrow.visible = false;
    this.reflectedArrow.visible = false;
  }

  public update(dt: number, elapsed: number, playbackSpeed: number): RoomSceneState {
    const clampedSpeed = THREE.MathUtils.clamp(playbackSpeed, 0.1, 2.5);

    // 1. Smoothly glide the reflecting wall to match slider d (m)
    this.currentDistanceM = THREE.MathUtils.damp(
      this.currentDistanceM,
      this.targetDistanceM,
      6.5,
      dt,
    );
    this.currentWallX = SOURCE_X + distMetersToWorldSpan(this.currentDistanceM);
    this.reflectingWallGroup.position.x = this.currentWallX;

    // Update floor ruler line to end flush at the reflecting wall
    const rPos = this.floorRulerLine.geometry.attributes.position as THREE.BufferAttribute;
    rPos.setXYZ(0, SOURCE_X, FLOOR_Y + 0.03, 1.85);
    rPos.setXYZ(1, this.currentWallX, FLOOR_Y + 0.03, 1.85);
    rPos.needsUpdate = true;
    this.rulerCapRight.position.x = this.currentWallX;

    // Show 11.35m threshold floor line whenever wall is near or past it
    this.thresholdMarker.visible = this.currentDistanceM >= 10.2;

    // 2. Speaker cone vibration & wall / ear flash decay
    if (this.speakerPulse > 0) {
      this.speakerPulse = Math.max(0, this.speakerPulse - dt * 2.5);
      this.speakerCone.position.x = 0.24 + Math.sin(elapsed * 55) * 0.045 * this.speakerPulse;
    } else {
      this.speakerCone.position.x = 0.24;
    }

    this.wallFlash = Math.max(0, this.wallFlash - dt * 2.1);
    this.wallGlowMat.emissiveIntensity = this.wallFlash * 1.8;
    this.wallGlowMat.opacity = this.wallFlash * 0.42;

    if (this.earFlash > 0) {
      this.earFlash = Math.max(0, this.earFlash - dt * 1.6);
      this.earRing.scale.setScalar(1 + (1 - this.earFlash) * 1.4);
      this.earRingMat.opacity = this.earFlash * 0.9;
    } else {
      this.earRingMat.opacity = 0;
    }

    // 3. Advance visual sound wave propagation with continuous playbackSpeed (0.1x - 2.5x)
    const waveY = FLOOR_Y + 1.85;
    if (this.phase === 'outgoing' || this.phase === 'returning') {
      const visualTotalSec = THREE.MathUtils.clamp((this.pulseDistanceM / 20) * 1.45, 0.55, 2.2);
      const progressStep = (dt * clampedSpeed * 2.0) / visualTotalSec;
      this.waveProgress = Math.min(this.waveProgress + progressStep, 2.0);
      this.elapsedPhysical = (this.waveProgress / 2.0) * this.totalPhysical;

      if (this.phase === 'outgoing' && this.waveProgress >= 1.0) {
        this.phase = 'returning';
        this.wallFlash = 1.0;
      }

      if (this.waveProgress >= 2.0) {
        this.phase = 'completed';
        this.elapsedPhysical = this.totalPhysical;
        this.earFlash = 1.0;
        this.hideWaves();
      } else {
        this.updateWaveMeshes(SOURCE_X + 0.45, this.currentWallX - 0.08, waveY);
      }
    } else if (this.phase === 'idle') {
      this.pulseDistanceM = Number(this.targetDistanceM.toFixed(1));
      this.totalPhysical = (2 * this.pulseDistanceM) / SOUND_SPEED_AIR;
    }

    const activeDist = this.phase === 'idle' ? this.targetDistanceM : this.pulseDistanceM;
    return {
      phase: this.phase,
      elapsedPhysical: this.elapsedPhysical,
      totalPhysical: this.totalPhysical,
      distanceMeters: activeDist,
      hasEcho: activeDist >= ECHO_DISTANCE_THRESHOLD,
    };
  }

  private updateWaveMeshes(startX: number, endX: number, waveY: number): void {
    let anyOut = false;
    this.outgoingArcs.forEach((entry, idx) => {
      const localP = this.waveProgress - entry.delayFrac;
      if (localP > 0 && localP < 1.0) {
        anyOut = true;
        entry.mesh.visible = true;
        const x = THREE.MathUtils.lerp(startX, endX, localP);
        const radius = 0.52 + localP * 1.15;
        entry.mesh.position.set(x - radius * 0.72, waveY, 0.25);
        entry.mesh.scale.set(radius * 0.72, radius, 1.0);
        const fade = Math.sin(localP * Math.PI) * 0.9 + 0.22;
        entry.mat.opacity = Math.min(1, fade) * (1 - idx * 0.16);
      } else {
        entry.mesh.visible = false;
      }
    });

    if (this.phase === 'outgoing' && anyOut) {
      const leadX = THREE.MathUtils.lerp(startX + 0.2, endX - 0.2, Math.min(this.waveProgress, 1));
      this.outgoingArrow.visible = true;
      this.outgoingArrow.position.set(leadX, waveY + 1.32, 0.3);
    } else {
      this.outgoingArrow.visible = false;
    }

    let anyRef = false;
    this.reflectedArcs.forEach((entry, idx) => {
      const localP = this.waveProgress - 1.0 - entry.delayFrac;
      if (localP > 0 && localP < 1.0) {
        anyRef = true;
        entry.mesh.visible = true;
        const x = THREE.MathUtils.lerp(endX, startX, localP);
        const radius = 0.55 + localP * 1.1;
        entry.mesh.position.set(x + radius * 0.72, waveY, 0.3);
        entry.mesh.scale.set(radius * 0.72, radius, 1.0);
        const fade = Math.sin(localP * Math.PI) * 0.9 + 0.25;
        entry.mat.opacity = Math.min(1, fade) * (1 - idx * 0.16);
      } else {
        entry.mesh.visible = false;
      }
    });

    if (this.phase === 'returning' && anyRef) {
      const p = Math.min(Math.max(this.waveProgress - 1.0, 0), 1);
      const leadX = THREE.MathUtils.lerp(endX - 0.2, startX + 0.2, p);
      this.reflectedArrow.visible = true;
      this.reflectedArrow.position.set(leadX, waveY - 1.25, 0.3);
    } else {
      this.reflectedArrow.visible = false;
    }
  }

  public getLabelPositions(): RoomLabelPositions {
    const waveY = FLOOR_Y + 1.85;
    const startX = SOURCE_X + 0.45;
    const endX = this.currentWallX - 0.08;

    this._srcPos.set(SOURCE_X - 0.25, FLOOR_Y + 2.68, 0.15);
    this._wallPos.set(this.currentWallX + 0.25, FLOOR_Y + 4.35, 0.2);

    const showOutgoing = this.phase === 'outgoing';
    const showReflected = this.phase === 'returning';

    if (showOutgoing) {
      const x = THREE.MathUtils.lerp(startX + 0.3, endX - 0.3, Math.min(this.waveProgress, 1));
      this._outPos.set(x, waveY + 1.65, 0.35);
    } else {
      this._outPos.set((startX + endX) * 0.5, waveY + 1.5, 0.35);
    }

    if (showReflected) {
      const p = Math.min(Math.max(this.waveProgress - 1.0, 0), 1);
      const x = THREE.MathUtils.lerp(endX - 0.3, startX + 0.3, p);
      this._refPos.set(x, waveY - 1.55, 0.35);
    } else {
      this._refPos.set((startX + endX) * 0.5, waveY - 1.4, 0.35);
    }

    return {
      source: this._srcPos,
      outgoing: this._outPos,
      reflected: this._refPos,
      wall: this._wallPos,
      showOutgoing,
      showReflected,
    };
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
