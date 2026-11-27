import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Lightbulb,
  Move3d,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  kelvinToHex,
  LampTypeId,
  LightFixtureNode,
  RoomDimensions,
} from '../utils/peruLightingCalc';

export type InteractionMode = 'orbit' | 'place' | 'remove';
export type CameraPreset = 'isometric' | 'top';

interface RoomViewport3DProps {
  dimensions: RoomDimensions;
  fixtures: LightFixtureNode[];
  activeLampId: LampTypeId;
  activeKelvin: number;
  lightsOn: boolean;
  onToggleLights: () => void;
  onAddFixture: (x: number, z: number) => void;
  onRemoveFixture: (id: string) => void;
}

// Pre-allocated math helpers outside render loop
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _targetCtrlLook = new THREE.Vector3(0, 0.25, 0);

function createFloorGridTexture(lengthM: number, widthM: number): THREE.CanvasTexture {
  const pxPerMeter = 128;
  const w = Math.max(256, Math.round(lengthM * pxPerMeter));
  const h = Math.max(256, Math.round(widthM * pxPerMeter));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Clean architectural concrete/porcelain base
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  // Subtle 0.5m sub-grid
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= lengthM; x += 0.5) {
    const px = x * pxPerMeter;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }
  for (let z = 0; z <= widthM; z += 0.5) {
    const py = z * pxPerMeter;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();
  }

  // 1.0m architectural blueprint lines
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= lengthM; x += 1) {
    const px = x * pxPerMeter;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }
  for (let z = 0; z <= widthM; z += 1) {
    const py = z * pxPerMeter;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLightPoolTexture(hexColor: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, `${hexColor}CC`);
  grad.addColorStop(0.45, `${hexColor}66`);
  grad.addColorStop(1, `${hexColor}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDimensionBadgeTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCompositeFixture(
  fixture: LightFixtureNode,
  lightsOn: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { fixtureId: fixture.id };

  const kelvinHex = kelvinToHex(fixture.kelvin);
  const emissiveColor = lightsOn ? new THREE.Color(kelvinHex) : new THREE.Color('#334155');
  const emissiveInt = lightsOn ? 1.85 : 0.05;

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.75,
    roughness: 0.25,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.4,
    roughness: 0.55,
  });

  const diffuserMat = new THREE.MeshStandardMaterial({
    color: lightsOn ? new THREE.Color(kelvinHex) : new THREE.Color('#CBD5E1'),
    emissive: emissiveColor,
    emissiveIntensity: emissiveInt,
    roughness: 0.25,
    metalness: 0.05,
  });

  // Subtle vertical suspension guide line to floor shadow marker
  if (fixture.lampId === 'panel_led') {
    // 1. Recessed aluminum frame
    const outerFrame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.035, 28),
      metalMat
    );
    outerFrame.castShadow = true;
    group.add(outerFrame);

    // 2. Dark inner bezel ring
    const bezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.038, 28),
      darkTrimMat
    );
    group.add(bezel);

    // 3. Opal acrylic light diffuser
    const diffuser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.04, 28),
      diffuserMat
    );
    diffuser.position.y = -0.005;
    group.add(diffuser);

    // 4. Driver junction box on top
    const driver = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.05, 0.08),
      darkTrimMat
    );
    driver.position.y = 0.035;
    group.add(driver);
  } else if (fixture.lampId === 'tubo_led') {
    // 1. Batten metal chassis
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.04, 0.11),
      metalMat
    );
    chassis.castShadow = true;
    group.add(chassis);

    // 2. End caps
    const capGeo = new THREE.BoxGeometry(0.04, 0.065, 0.12);
    const capLeft = new THREE.Mesh(capGeo, darkTrimMat);
    capLeft.position.set(-0.46, -0.015, 0);
    const capRight = new THREE.Mesh(capGeo, darkTrimMat);
    capRight.position.set(0.46, -0.015, 0);
    group.add(capLeft, capRight);

    // 3. T8 LED glowing tube
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.88, 16),
      diffuserMat
    );
    tube.rotation.z = Math.PI / 2;
    tube.position.y = -0.035;
    group.add(tube);
  } else if (fixture.lampId === 'incandescente') {
    // 1. Ceiling rosette
    const rosette = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.1, 0.03, 20),
      darkTrimMat
    );
    group.add(rosette);

    // 2. Drop cord
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.18, 10),
      darkTrimMat
    );
    cord.position.y = -0.09;
    group.add(cord);

    // 3. Brass socket collar
    const socket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.048, 0.07, 16),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.25 })
    );
    socket.position.y = -0.19;
    group.add(socket);

    // 4. Bulb globe
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), diffuserMat);
    bulb.position.y = -0.27;
    group.add(bulb);
  } else {
    // Foco Bulbo LED (E27)
    // 1. Ceiling base rosette
    const rosette = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.03, 24),
      metalMat
    );
    group.add(rosette);

    // 2. Socket neck
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.06, 20),
      darkTrimMat
    );
    neck.position.y = -0.04;
    group.add(neck);

    // 3. Heat sink collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.048, 0.055, 20),
      metalMat
    );
    collar.position.y = -0.095;
    group.add(collar);

    // 4. Frosted LED dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.078, 20, 16), diffuserMat);
    dome.position.y = -0.145;
    group.add(dome);
  }

  return group;
}

export const RoomViewport3D: React.FC<RoomViewport3DProps> = ({
  dimensions,
  fixtures,
  activeLampId,
  activeKelvin,
  lightsOn,
  onToggleLights,
  onAddFixture,
  onRemoveFixture,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric');
  const [mode, setMode] = useState<InteractionMode>('orbit');
  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs so event listeners never tear down WebGL context
  const modeRef = useRef<InteractionMode>(mode);
  modeRef.current = mode;

  const callbacksRef = useRef({ onAddFixture, onRemoveFixture });
  callbacksRef.current = { onAddFixture, onRemoveFixture };

  const dimensionsRef = useRef(dimensions);
  dimensionsRef.current = dimensions;

  const sceneHandleRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    roomGroup: THREE.Group;
    fixturesGroup: THREE.Group;
    floorHitMesh: THREE.Mesh | null;
    requestRender: () => void;
    animateToPreset: (preset: CameraPreset) => void;
    disposeTextures: () => void;
  } | null>(null);

  // Initialize Three.js once on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL detection
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('No se pudo inicializar el visor WebGL 3D en este navegador.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.outline = 'none';

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('El contexto gráfico 3D se suspendió temporalmente.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      requestRender();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f9);
    scene.fog = new THREE.FogExp2(0xf1f5f9, 0.022);

    // Procedural Studio Environment Reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const aspect = (container.clientWidth || 800) / (container.clientHeight || 560);
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 120);
    camera.position.set(5.4, 5.2, 5.8);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 2.5;
    controls.maxDistance = 28;
    controls.target.set(0, 0.25, 0);
    controls.update();

    // Base architectural lighting rig (warm key + cool hemisphere fill)
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 0.8);
    keyLight.position.set(6, 11, 7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    const d = 9;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    // Infinite subtle architectural drafting ground below slab
    const groundGeo = new THREE.PlaneGeometry(80, 80);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xe9eef4,
      roughness: 0.95,
      metalness: 0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    ground.receiveShadow = true;
    scene.add(ground);

    const roomGroup = new THREE.Group();
    const fixturesGroup = new THREE.Group();
    scene.add(roomGroup);
    scene.add(fixturesGroup);

    const activeTextures: THREE.Texture[] = [];
    const disposeTextures = () => {
      while (activeTextures.length > 0) {
        activeTextures.pop()?.dispose();
      }
    };

    // On-demand render scheduler + software WebGL afterDraw pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let transitionActive = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const now = performance.now();
        const delta = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        if (transitionActive) {
          const lambda = 9;
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            _targetCamPos.x,
            lambda,
            delta
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            _targetCamPos.y,
            lambda,
            delta
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            _targetCamPos.z,
            lambda,
            delta
          );
          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            _targetCtrlLook.x,
            lambda,
            delta
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            _targetCtrlLook.y,
            lambda,
            delta
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            _targetCtrlLook.z,
            lambda,
            delta
          );

          if (camera.position.distanceTo(_targetCamPos) < 0.03) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetCtrlLook);
            transitionActive = false;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || transitionActive) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    const onControlsChange = () => requestRender();
    const onControlsStart = () => {
      transitionActive = false;
    };
    controls.addEventListener('change', onControlsChange);
    controls.addEventListener('start', onControlsStart);

    const animateToPreset = (preset: CameraPreset) => {
      const dims = dimensionsRef.current;
      const span = Math.max(dims.lengthM, dims.widthM, 3);
      if (preset === 'top') {
        _targetCamPos.set(0, span * 1.65 + 2.2, 0.05);
        _targetCtrlLook.set(0, 0, 0);
      } else {
        _targetCamPos.set(span * 1.1 + 1.4, span * 0.95 + 1.8, span * 1.2 + 1.4);
        _targetCtrlLook.set(0, 0.25, 0);
      }
      if (isSoftwareGl) {
        camera.position.copy(_targetCamPos);
        controls.target.copy(_targetCtrlLook);
        transitionActive = false;
      } else {
        transitionActive = true;
      }
      requestRender();
    };

    // Raycast click on floorplan (place or remove lights)
    let pointerDownPos = { x: 0, y: 0 };
    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };
    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 6) return; // Was an orbit drag, not a click

      const currentMode = modeRef.current;
      if (currentMode === 'orbit') return;

      const rect = canvas.getBoundingClientRect();
      _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);

      const handle = sceneHandleRef.current;
      if (!handle) return;

      if (currentMode === 'remove') {
        const hits = _raycaster.intersectObjects(handle.fixturesGroup.children, true);
        if (hits.length > 0) {
          let node: THREE.Object3D | null = hits[0].object;
          while (node && !node.userData?.fixtureId) {
            node = node.parent;
          }
          if (node?.userData?.fixtureId) {
            callbacksRef.current.onRemoveFixture(String(node.userData.fixtureId));
          }
        }
        return;
      }

      if (currentMode === 'place' && handle.floorHitMesh) {
        const hits = _raycaster.intersectObject(handle.floorHitMesh, false);
        if (hits.length > 0) {
          const pt = hits[0].point;
          const dims = dimensionsRef.current;
          // Snap to 0.25m architectural grid inside walls
          const margin = 0.25;
          const snappedX = THREE.MathUtils.clamp(
            Math.round(pt.x * 4) / 4,
            -dims.lengthM / 2 + margin,
            dims.lengthM / 2 - margin
          );
          const snappedZ = THREE.MathUtils.clamp(
            Math.round(pt.z * 4) / 4,
            -dims.widthM / 2 + margin,
            dims.widthM / 2 - margin
          );
          callbacksRef.current.onAddFixture(
            Number(snappedX.toFixed(2)),
            Number(snappedZ.toFixed(2))
          );
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneHandleRef.current = {
      scene,
      camera,
      renderer,
      controls,
      roomGroup,
      fixturesGroup,
      floorHitMesh: null,
      requestRender,
      animateToPreset,
      disposeTextures,
    };

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('start', onControlsStart);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      disposeTextures();
      envTex.dispose();
      controls.dispose();
      renderer.dispose();
      sceneHandleRef.current = null;
    };
  }, []);

  // Update room architecture & luminaires whenever inputs change
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle) return;

    const { roomGroup, fixturesGroup, renderer, requestRender } = handle;

    // Clear previous geometry/materials safely
    const disposeGroup = (grp: THREE.Group) => {
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      grp.clear();
    };

    disposeGroup(roomGroup);
    disposeGroup(fixturesGroup);

    const L = Math.max(1, dimensions.lengthM);
    const W = Math.max(1, dimensions.widthM);
    const H = Math.max(2.1, dimensions.heightM);
    const wallCutHeight = 0.82; // Clean low architectural cutaway so floorplan is unobstructed
    const wallThickness = 0.14;

    // 1. Floor slab with metric blueprint grid texture
    const floorTex = createFloorGridTexture(L, W);
    floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(L + wallThickness * 2, 0.08, W + wallThickness * 2),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.7,
        metalness: 0.05,
      })
    );
    floorSlab.position.y = -0.04;
    floorSlab.receiveShadow = true;
    roomGroup.add(floorSlab);

    const innerFloorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.65,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const innerFloor = new THREE.Mesh(new THREE.PlaneGeometry(L, W), innerFloorMat);
    innerFloor.rotation.x = -Math.PI / 2;
    innerFloor.position.y = 0.005;
    innerFloor.receiveShadow = true;
    roomGroup.add(innerFloor);
    handle.floorHitMesh = innerFloor;

    // 2. Cutaway architectural perimeter walls (composite wall + dark top cap)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0.02,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.5,
      metalness: 0.1,
    });

    const addWall = (w: number, d: number, px: number, pz: number) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(w, wallCutHeight, d),
        wallMat
      );
      wall.position.set(px, wallCutHeight / 2, pz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      roomGroup.add(wall);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), wallCapMat);
      cap.position.set(px, wallCutHeight + 0.015, pz);
      roomGroup.add(cap);
    };

    // North, South, East, West cutaway walls
    addWall(L + wallThickness * 2, wallThickness, 0, -W / 2 - wallThickness / 2);
    addWall(L + wallThickness * 2, wallThickness, 0, W / 2 + wallThickness / 2);
    addWall(wallThickness, W, -L / 2 - wallThickness / 2, 0);
    addWall(wallThickness, W, L / 2 + wallThickness / 2, 0);

    // 3. Ceiling reference wireframe at mounting height H (so fixture height is obvious without blocking sightlines)
    const ceilingEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(L, 0.01, W));
    const ceilingLine = new THREE.LineSegments(
      ceilingEdges,
      new THREE.LineDashedMaterial({
        color: 0x64748b,
        dashSize: 0.25,
        gapSize: 0.15,
        transparent: true,
        opacity: 0.5,
      })
    );
    ceilingLine.computeLineDistances();
    ceilingLine.position.y = H;
    roomGroup.add(ceilingLine);

    // Subtle corner vertical guide lines up to ceiling plane
    const cornerPts = [
      new THREE.Vector3(-L / 2, wallCutHeight, -W / 2),
      new THREE.Vector3(-L / 2, H, -W / 2),
      new THREE.Vector3(L / 2, wallCutHeight, -W / 2),
      new THREE.Vector3(L / 2, H, -W / 2),
      new THREE.Vector3(-L / 2, wallCutHeight, W / 2),
      new THREE.Vector3(-L / 2, H, W / 2),
      new THREE.Vector3(L / 2, wallCutHeight, W / 2),
      new THREE.Vector3(L / 2, H, W / 2),
    ];
    const cornerGeo = new THREE.BufferGeometry().setFromPoints(cornerPts);
    const cornerLines = new THREE.LineSegments(
      cornerGeo,
      new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.45 })
    );
    roomGroup.add(cornerLines);

    // 4. Dimension markers outside front & left perimeter
    const dimLenTex = createDimensionBadgeTexture(`${L.toFixed(2)} m`);
    const dimWidTex = createDimensionBadgeTexture(`${W.toFixed(2)} m`);
    dimLenTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    dimWidTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const lenBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.29),
      new THREE.MeshBasicMaterial({ map: dimLenTex, transparent: true })
    );
    lenBadge.rotation.x = -Math.PI / 2;
    lenBadge.position.set(0, 0.02, W / 2 + 0.58);
    roomGroup.add(lenBadge);

    const widBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.29),
      new THREE.MeshBasicMaterial({ map: dimWidTex, transparent: true })
    );
    widBadge.rotation.x = -Math.PI / 2;
    widBadge.rotation.z = Math.PI / 2;
    widBadge.position.set(-L / 2 - 0.58, 0.02, 0);
    roomGroup.add(widBadge);

    // Dimension guide ticks
    const dimTickPts = [
      new THREE.Vector3(-L / 2, 0.02, W / 2 + 0.36),
      new THREE.Vector3(L / 2, 0.02, W / 2 + 0.36),
      new THREE.Vector3(-L / 2 - 0.36, 0.02, -W / 2),
      new THREE.Vector3(-L / 2 - 0.36, 0.02, W / 2),
    ];
    const dimTickLines = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(dimTickPts),
      new THREE.LineBasicMaterial({ color: 0x475569 })
    );
    roomGroup.add(dimTickLines);

    // 5. Render each luminaire fixture + Kelvin floor light pool + real Three.js PointLight
    const poolTexCache = new Map<string, THREE.CanvasTexture>();

    fixtures.forEach((f, idx) => {
      const fixtureGroup = buildCompositeFixture(f, lightsOn);
      fixtureGroup.position.set(f.x, H, f.z);
      fixturesGroup.add(fixtureGroup);

      // Subtle vertical drop-line to floor position center dot
      const dropLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(f.x, H - 0.2, f.z),
          new THREE.Vector3(f.x, 0.02, f.z),
        ]),
        new THREE.LineDashedMaterial({
          color: 0x94a3b8,
          dashSize: 0.14,
          gapSize: 0.12,
          transparent: true,
          opacity: 0.4,
        })
      );
      dropLine.computeLineDistances();
      fixturesGroup.add(dropLine);

      // Floor projection center cross/ring
      const markerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.08, 0.115, 24),
        new THREE.MeshBasicMaterial({
          color: lightsOn ? 0xb45309 : 0x64748b,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      markerRing.rotation.x = -Math.PI / 2;
      markerRing.position.set(f.x, 0.018, f.z);
      fixturesGroup.add(markerRing);

      if (lightsOn) {
        const hex = kelvinToHex(f.kelvin);
        let poolTex = poolTexCache.get(hex);
        if (!poolTex) {
          poolTex = createLightPoolTexture(hex);
          poolTexCache.set(hex, poolTex);
        }

        const poolRadius = Math.max(1.8, Math.min(3.4, H * 0.95));
        const poolDisc = new THREE.Mesh(
          new THREE.PlaneGeometry(poolRadius, poolRadius),
          new THREE.MeshBasicMaterial({
            map: poolTex,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        );
        poolDisc.rotation.x = -Math.PI / 2;
        poolDisc.position.set(f.x, 0.015, f.z);
        fixturesGroup.add(poolDisc);

        // Cap active Three.js PointLights to 8 max to maintain fast shader performance
        if (idx < 8) {
          const pointLight = new THREE.PointLight(
            new THREE.Color(hex),
            Math.max(1.2, (f.lumens / 1000) * 1.4),
            Math.max(5, H * 2.4),
            1.6
          );
          pointLight.position.set(f.x, H - 0.22, f.z);
          fixturesGroup.add(pointLight);
        }
      }
    });

    requestRender();

    return () => {
      floorTex.dispose();
      dimLenTex.dispose();
      dimWidTex.dispose();
      poolTexCache.forEach((t) => t.dispose());
    };
  }, [dimensions, fixtures, lightsOn]);

  const handlePresetClick = (preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneHandleRef.current?.animateToPreset(preset);
  };

  return (
    <div className="relative w-full h-full min-h-[460px] bg-[#F1F5F9] overflow-hidden rounded-xl border border-slate-200/90">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className={`w-full h-full ${
          mode === 'place'
            ? 'cursor-crosshair'
            : mode === 'remove'
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* Fallback if WebGL unavailable */}
      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
          <p className="text-sm font-semibold text-slate-900">{webglError}</p>
          <p className="mt-1 text-xs text-slate-600">
            Puedes usar la exportación HTML local para visualizar el plano en 2D.
          </p>
        </div>
      )}

      {/* Top-Left Minimal Spec Readout (Zero Pills, Unboxed Typography) */}
      <div className="pointer-events-none absolute top-4 left-5 z-10 max-w-[90%]">
        <div className="text-xs font-medium text-slate-600 flex flex-wrap items-center gap-2 tabular-nums">
          <span className="font-semibold text-slate-900">
            {dimensions.lengthM.toFixed(2)} m × {dimensions.widthM.toFixed(2)} m
          </span>
          <span aria-hidden="true">·</span>
          <span>{(dimensions.lengthM * dimensions.widthM).toFixed(2)} m²</span>
          <span aria-hidden="true">·</span>
          <span>Perímetro {(2 * (dimensions.lengthM + dimensions.widthM)).toFixed(2)} m</span>
          <span aria-hidden="true">·</span>
          <span>{fixtures.length} luminaria{fixtures.length === 1 ? '' : 's'}</span>
          <span aria-hidden="true">·</span>
          <span>{activeKelvin} K</span>
        </div>
        {mode === 'place' && (
          <p className="mt-1 text-xs font-medium text-amber-800">
            Haz clic en cualquier punto del piso para colocar un foco ({activeLampId.replace('_', ' ')}).
          </p>
        )}
        {mode === 'remove' && (
          <p className="mt-1 text-xs font-medium text-rose-700">
            Haz clic sobre una luminaria en el plano para quitarla.
          </p>
        )}
      </div>

      {/* Collapsible Bottom Control Dock (Solid/Opaque over WebGL, No backdrop-blur) */}
      <div className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 flex flex-col items-center max-w-[94%]">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              Ocultar controles
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Mostrar controles
            </>
          )}
        </button>

        {dockOpen && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-md">
            <button
              type="button"
              onClick={() => handlePresetClick('isometric')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                cameraPreset === 'isometric'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Move3d className="w-3.5 h-3.5" />
              Vista 3D Plano
            </button>

            <button
              type="button"
              onClick={() => handlePresetClick('top')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                cameraPreset === 'top'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Plano Superior
            </button>

            <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" />

            <button
              type="button"
              onClick={() => setMode(mode === 'place' ? 'orbit' : 'place')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'place'
                  ? 'bg-amber-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              Colocar foco
            </button>

            <button
              type="button"
              onClick={() => setMode(mode === 'remove' ? 'orbit' : 'remove')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'remove'
                  ? 'bg-rose-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Quitar foco
            </button>

            <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" />

            <button
              type="button"
              onClick={onToggleLights}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                lightsOn
                  ? 'bg-amber-50 text-amber-900 border border-amber-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              {lightsOn ? 'Luces encendidas' : 'Luces apagadas'}
            </button>

            <button
              type="button"
              onClick={() => handlePresetClick(cameraPreset)}
              title="Centrar vista"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Centrar
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
