/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createProceduralTextures, ProceduralTextureBundle } from './van-thu-tuc';

export interface TiltSceneLabels {
  earth: { x: number; y: number; visible: boolean };
  moon: { x: number; y: number; visible: boolean };
  ascNode: { x: number; y: number; visible: boolean };
  descNode: { x: number; y: number; visible: boolean };
  sunDir: { x: number; y: number; visible: boolean };
}

export interface OrbitalTiltSceneConfig {
  moonInclination: number; // 0 or 5.14
  nodeAngleDeg: number; // 0° = Eclipse Season (line of nodes points at Sun), 90° = Non-eclipse season
}

const _vTmp = new THREE.Vector3();
const _vMoon = new THREE.Vector3();
const _vNode1 = new THREE.Vector3();
const _vNode2 = new THREE.Vector3();

const ORBIT_R = 6.2;
const VISUAL_TILT_DEG = 16;

export class OrbitalTiltScene3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextureBundle;
  private clock = new THREE.Clock();
  private rafId: number | null = null;
  private isDisposed = false;

  private config: OrbitalTiltSceneConfig;
  private onLabelsUpdate: (labels: TiltSceneLabels) => void;

  private currentTiltRad = 0;
  private currentNodeYawRad = 0;
  private moonOrbitTheta = 0;

  private earthMesh!: THREE.Mesh;
  private earthClouds!: THREE.Mesh;
  private moonMesh!: THREE.Mesh;
  private lunarPlanePivot = new THREE.Group();
  private lunarTiltGroup = new THREE.Group();
  private ascNodeMesh!: THREE.Mesh;
  private descNodeMesh!: THREE.Mesh;
  private dropLine!: THREE.Line;
  private dropLinePosAttr!: THREE.BufferAttribute;
  private dropSpotMesh!: THREE.Mesh;
  private resizeObserver: ResizeObserver;
  private lastLabelEmitMs = 0;

  constructor(
    container: HTMLElement,
    initialConfig: OrbitalTiltSceneConfig,
    onLabelsUpdate: (labels: TiltSceneLabels) => void
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.onLabelsUpdate = onLabelsUpdate;
    this.currentTiltRad =
      initialConfig.moonInclination > 0
        ? THREE.MathUtils.degToRad(VISUAL_TILT_DEG)
        : 0;
    this.currentNodeYawRad = THREE.MathUtils.degToRad(initialConfig.nodeAngleDeg);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const isHeadless =
      navigator.webdriver || /HeadlessChrome/i.test(navigator.userAgent);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(isHeadless ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040711);
    this.scene.fog = new THREE.FogExp2(0x040711, 0.009);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.25;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    this.camera.position.set(7.5, 6.2, 13.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 30;
    this.controls.target.set(0, 0, 0);
    this.controls.update();

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy()
    );

    this.buildScene();
    this.renderer.compile(this.scene, this.camera);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.startLoop();
  }

  public updateConfig(next: Partial<OrbitalTiltSceneConfig>) {
    this.config = { ...this.config, ...next };
  }

  private buildScene() {
    // Sunlight coming from -X
    const sunDirLight = new THREE.DirectionalLight(0xfff5dc, 2.8);
    sunDirLight.position.set(-20, 1, 0);
    this.scene.add(sunDirLight);

    const hemi = new THREE.HemisphereLight(0x60a5fa, 0x0f172a, 0.55);
    this.scene.add(hemi);

    // 1. Ecliptic Plane (Hoàng đạo - cyan grid + translucent disc)
    const grid = new THREE.PolarGridHelper(ORBIT_R * 1.25, 12, 5, 64, 0x0284c7, 0x1e3a5f);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    this.scene.add(grid);

    const eclipticDisc = new THREE.Mesh(
      new THREE.CircleGeometry(ORBIT_R * 1.15, 72),
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.07,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    eclipticDisc.rotation.x = -Math.PI / 2;
    this.scene.add(eclipticDisc);

    // 2. Incoming Sunlight Direction Beams (from -X to Earth) + Earth Shadow Cone (+X)
    const sunRayGroup = new THREE.Group();
    const beamMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.55,
    });
    for (const zOff of [-1.0, 0, 1.0]) {
      const pts = [new THREE.Vector3(-11.5, 0, zOff), new THREE.Vector3(-2.0, 0, zOff)];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), beamMat);
      sunRayGroup.add(line);
    }
    // Arrowhead indicating sunlight from left
    const arrowCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.75, 16),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    arrowCone.rotation.z = -Math.PI / 2;
    arrowCone.position.set(-8.6, 0, 0);
    sunRayGroup.add(arrowCone);
    this.scene.add(sunRayGroup);

    // Earth's horizontal shadow cone (+X along ecliptic plane)
    const umbraLen = 9.5;
    const umbraGeo = new THREE.CylinderGeometry(1.42, 0.12, umbraLen, 36, 1, true);
    umbraGeo.translate(0, -umbraLen / 2, 0);
    const umbraCone = new THREE.Mesh(
      umbraGeo,
      new THREE.MeshBasicMaterial({
        color: 0x020617,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    umbraCone.rotation.z = Math.PI / 2;
    this.scene.add(umbraCone);

    // 3. Earth at Center
    const earthGroup = new THREE.Group();
    this.earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 48, 36),
      new THREE.MeshStandardMaterial({
        map: this.textures.earthColor,
        bumpMap: this.textures.earthBump,
        bumpScale: 0.04,
        roughnessMap: this.textures.earthRoughness,
        roughness: 0.85,
      })
    );
    this.earthClouds = new THREE.Mesh(
      new THREE.SphereGeometry(1.48, 36, 28),
      new THREE.MeshStandardMaterial({
        map: this.textures.earthClouds,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    earthGroup.add(this.earthMesh, this.earthClouds);
    this.scene.add(earthGroup);

    // 4. Tilted Lunar Orbital Plane (Bạch đạo) inside Node Yaw Pivot
    this.scene.add(this.lunarPlanePivot);
    this.lunarPlanePivot.add(this.lunarTiltGroup);

    // Lunar Plane Translucent Disc
    const lunarDisc = new THREE.Mesh(
      new THREE.CircleGeometry(ORBIT_R, 72),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    lunarDisc.rotation.x = -Math.PI / 2;
    this.lunarTiltGroup.add(lunarDisc);

    // Lunar Orbit Ring Tube
    const orbitTube = new THREE.Mesh(
      new THREE.TorusGeometry(ORBIT_R, 0.045, 12, 96),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    orbitTube.rotation.x = Math.PI / 2;
    this.lunarTiltGroup.add(orbitTube);

    // Line of Nodes (Intersection line along local X of lunarPlanePivot)
    const nodeLinePts = [
      new THREE.Vector3(-ORBIT_R * 1.18, 0, 0),
      new THREE.Vector3(ORBIT_R * 1.18, 0, 0),
    ];
    const nodeLineGeo = new THREE.BufferGeometry().setFromPoints(nodeLinePts);
    const nodeLine = new THREE.Line(
      nodeLineGeo,
      new THREE.LineDashedMaterial({
        color: 0xf43f5e,
        dashSize: 0.35,
        gapSize: 0.22,
      })
    );
    nodeLine.computeLineDistances();
    this.lunarPlanePivot.add(nodeLine);

    // Ascending & Descending Node Spheres (always lie on Ecliptic intersection!)
    const nodeGeo = new THREE.SphereGeometry(0.24, 20, 16);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    this.ascNodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
    this.ascNodeMesh.position.set(ORBIT_R, 0, 0);
    this.descNodeMesh = new THREE.Mesh(nodeGeo, nodeMat);
    this.descNodeMesh.position.set(-ORBIT_R, 0, 0);
    this.lunarPlanePivot.add(this.ascNodeMesh, this.descNodeMesh);

    // 5. Orbiting Moon
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 36, 28),
      new THREE.MeshStandardMaterial({
        map: this.textures.moonColor,
        bumpMap: this.textures.moonBump,
        bumpScale: 0.03,
        roughness: 0.9,
      })
    );
    this.lunarTiltGroup.add(this.moonMesh);

    // 6. Vertical Height Drop Line from Moon to Ecliptic Plane
    this.dropLinePosAttr = new THREE.BufferAttribute(new Float32Array(6), 3);
    const dropGeo = new THREE.BufferGeometry();
    dropGeo.setAttribute('position', this.dropLinePosAttr);
    this.dropLine = new THREE.Line(
      dropGeo,
      new THREE.LineBasicMaterial({
        color: 0xf87171,
        transparent: true,
        opacity: 0.75,
      })
    );
    this.scene.add(this.dropLine);

    this.dropSpotMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.24, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf87171,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.dropSpotMesh.rotation.x = -Math.PI / 2;
    this.dropSpotMesh.position.y = 0.02;
    this.scene.add(this.dropSpotMesh);
  }

  private project(worldPos: THREE.Vector3) {
    _vTmp.copy(worldPos).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return {
      x: ((_vTmp.x + 1) * 0.5) * w,
      y: ((-_vTmp.y + 1) * 0.5) * h,
      visible: _vTmp.z > -1 && _vTmp.z < 1,
    };
  }

  private handleResize() {
    if (this.isDisposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop() {
    this.clock.start();
    const animate = () => {
      if (this.isDisposed) return;
      this.rafId = requestAnimationFrame(animate);

      const delta = Math.min(this.clock.getDelta(), 0.1);
      this.moonOrbitTheta = (this.moonOrbitTheta + delta * 0.85) % (Math.PI * 2);

      const targetTilt =
        this.config.moonInclination > 0
          ? THREE.MathUtils.degToRad(VISUAL_TILT_DEG)
          : 0;
      const targetYaw = THREE.MathUtils.degToRad(this.config.nodeAngleDeg);

      this.currentTiltRad = THREE.MathUtils.damp(this.currentTiltRad, targetTilt, 6, delta);
      this.currentNodeYawRad = THREE.MathUtils.damp(this.currentNodeYawRad, targetYaw, 6, delta);

      this.lunarPlanePivot.rotation.y = this.currentNodeYawRad;
      // Rotate tilted plane around local X (the Line of Nodes)
      this.lunarTiltGroup.rotation.x = this.currentTiltRad;

      // Move Moon around tilted orbit
      this.moonMesh.position.set(
        Math.cos(this.moonOrbitTheta) * ORBIT_R,
        0,
        Math.sin(this.moonOrbitTheta) * ORBIT_R
      );
      this.earthMesh.rotation.y += delta * 0.2;
      this.earthClouds.rotation.y += delta * 0.27;

      // Compute world positions for vertical drop line & labels
      this.lunarPlanePivot.updateMatrixWorld(true);
      this.moonMesh.getWorldPosition(_vMoon);
      this.ascNodeMesh.getWorldPosition(_vNode1);
      this.descNodeMesh.getWorldPosition(_vNode2);

      const hasHeight = Math.abs(_vMoon.y) > 0.12;
      this.dropLine.visible = hasHeight;
      this.dropSpotMesh.visible = hasHeight;
      if (hasHeight) {
        const arr = this.dropLinePosAttr.array as Float32Array;
        arr[0] = _vMoon.x;
        arr[1] = _vMoon.y;
        arr[2] = _vMoon.z;
        arr[3] = _vMoon.x;
        arr[4] = 0.02;
        arr[5] = _vMoon.z;
        this.dropLinePosAttr.needsUpdate = true;
        this.dropSpotMesh.position.set(_vMoon.x, 0.02, _vMoon.z);
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      // Emit projected HTML labels throttled to ~9.5 Hz to avoid React re-render storms
      const nowMs = performance.now();
      if (nowMs - this.lastLabelEmitMs >= 105) {
        this.lastLabelEmitMs = nowMs;
        this.onLabelsUpdate({
          earth: this.project(_vTmp.set(0, -1.95, 0)),
          moon: this.project(_vTmp.set(_vMoon.x, _vMoon.y + 0.9, _vMoon.z)),
          ascNode: this.project(_vTmp.set(_vNode1.x, _vNode1.y + 0.55, _vNode1.z)),
          descNode: this.project(_vTmp.set(_vNode2.x, _vNode2.y + 0.55, _vNode2.z)),
          sunDir: this.project(_vTmp.set(-8.6, 0.85, 0)),
        });
      }
    };
    this.rafId = requestAnimationFrame(animate);
  }

  public dispose() {
    this.isDisposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.textures.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
    if (this.scene.environment) this.scene.environment.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
