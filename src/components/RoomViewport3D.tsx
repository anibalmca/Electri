import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BedDouble,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Flashlight,
  LampFloor,
  Lightbulb,
  Move3d,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Sun,
  Sunset,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  ExteriorLightNode,
  ExteriorLightType,
  FurnitureItem,
  FurnitureType,
  getExteriorLightSpec,
  getLampSpec,
  getRoomAreaAndPerimeter,
  getRoomSpec,
  getRoomVerticesXZ,
  isPointInsideRoom,
  kelvinCategoryLabel,
  kelvinToHex,
  LightFixtureNode,
  normalizeDimensions,
  SiteBuilding,
} from '../utils/peruLightingCalc';

export type InteractionMode =
  | 'orbit'
  | 'place_light'
  | 'remove_light'
  | 'place_table'
  | 'place_chair'
  | 'place_bed'
  | 'edit_furniture'
  | 'place_poste'
  | 'place_faro'
  | 'place_lampara'
  | 'remove_exterior';

export type CameraPreset = 'isometric' | 'top';

interface RoomViewport3DProps {
  buildings: SiteBuilding[];
  primaryBuildingId: string;
  furniture: FurnitureItem[];
  exteriorLights: ExteriorLightNode[];
  lightsOn: boolean;
  extendedWorld: boolean;
  afternoonMode: boolean;
  explore360: boolean;
  selectedFixtureId: string | null;
  selectedExteriorId: string | null;
  onToggleAfternoonMode: () => void;
  onToggleExplore360: (next: boolean) => void;
  onToggleLights: () => void;
  onAddFixture: (x: number, z: number) => void;
  onRemoveFixture: (id: string) => void;
  onSelectFixture: (id: string | null) => void;
  onAddFurniture: (type: FurnitureType, x: number, z: number) => void;
  onRotateFurniture: (id: string) => void;
  onAddExteriorLight: (type: ExteriorLightType, x: number, z: number) => void;
  onRemoveExteriorLight: (id: string) => void;
  onSelectExteriorLight: (id: string | null) => void;
}

const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _targetCtrlLook = new THREE.Vector3(0, 0.3, 0);
const _forwardVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Smooth, clean architectural floor texture WITHOUT any grid lines.
 */
function createCleanFloorTexture(
  lengthM: number,
  widthM: number,
  baseHex: string
): THREE.CanvasTexture {
  const pxPerMeter = 96;
  const w = Math.max(256, Math.round(lengthM * pxPerMeter));
  const h = Math.max(256, Math.round(widthM * pxPerMeter));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex || '#C69C6D';
  ctx.fillRect(0, 0, w, h);

  // Subtle organic satin sheen variation without visible grid lines
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.07)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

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
  grad.addColorStop(0, `${hexColor}FF`);
  grad.addColorStop(0.4, `${hexColor}99`);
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
  lightsOn: boolean,
  isSelected: boolean,
  afternoonMode: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { fixtureId: fixture.id };

  const kelvinHex = kelvinToHex(fixture.kelvin);
  const emissiveColor = lightsOn
    ? new THREE.Color(kelvinHex)
    : new THREE.Color('#334155');
  const emissiveInt = lightsOn ? (afternoonMode ? 3.2 : 2.35) : 0.05;

  const metalMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xf59e0b : 0xe2e8f0,
    metalness: 0.78,
    roughness: 0.22,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xb45309 : 0x1e293b,
    metalness: 0.4,
    roughness: 0.55,
  });
  const diffuserMat = new THREE.MeshStandardMaterial({
    color: lightsOn ? new THREE.Color(kelvinHex) : new THREE.Color('#CBD5E1'),
    emissive: emissiveColor,
    emissiveIntensity: emissiveInt,
    roughness: 0.18,
    metalness: 0.04,
  });

  if (fixture.lampId === 'panel_led' || fixture.lampId === 'downlight_alta') {
    const r = fixture.lampId === 'downlight_alta' ? 0.17 : 0.24;
    const outerFrame = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, 0.035, 28),
      metalMat
    );
    outerFrame.castShadow = true;
    group.add(outerFrame);

    const bezel = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.87, r * 0.87, 0.038, 28),
      darkTrimMat
    );
    group.add(bezel);

    const diffuser = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.78, r * 0.78, 0.042, 28),
      diffuserMat
    );
    diffuser.position.y = -0.005;
    group.add(diffuser);
  } else if (fixture.lampId === 'tubo_led' || fixture.lampId === 'hermetica_ip65') {
    const isIp65 = fixture.lampId === 'hermetica_ip65';
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, isIp65 ? 0.06 : 0.04, isIp65 ? 0.14 : 0.11),
      isIp65 ? darkTrimMat : metalMat
    );
    chassis.castShadow = true;
    group.add(chassis);

    const capGeo = new THREE.BoxGeometry(0.045, 0.075, isIp65 ? 0.15 : 0.12);
    const capLeft = new THREE.Mesh(capGeo, darkTrimMat);
    capLeft.position.set(-0.49, -0.015, 0);
    const capRight = new THREE.Mesh(capGeo, darkTrimMat);
    capRight.position.set(0.49, -0.015, 0);
    group.add(capLeft, capRight);

    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(isIp65 ? 0.042 : 0.028, isIp65 ? 0.042 : 0.028, 0.9, 16),
      diffuserMat
    );
    tube.rotation.z = Math.PI / 2;
    tube.position.y = -0.038;
    group.add(tube);
  } else if (fixture.lampId === 'campana_trabajo') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 12), darkTrimMat);
    stem.position.y = -0.07;
    group.add(stem);

    const heatsink = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 18), darkTrimMat);
    heatsink.position.y = -0.15;
    group.add(heatsink);

    const reflector = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.24, 0.11, 24, 1, false),
      metalMat
    );
    reflector.position.y = -0.22;
    reflector.castShadow = true;
    group.add(reflector);

    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.025, 22), diffuserMat);
    emitter.position.y = -0.27;
    group.add(emitter);
  } else if (fixture.lampId === 'aplique_pasillo') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.14), metalMat);
    group.add(base);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.1), diffuserMat);
    bar.position.y = -0.04;
    group.add(bar);
  } else if (fixture.lampId === 'incandescente') {
    const rosette = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.1, 0.03, 20),
      darkTrimMat
    );
    group.add(rosette);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.18, 10),
      darkTrimMat
    );
    cord.position.y = -0.09;
    group.add(cord);

    const socket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.048, 0.07, 16),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.25 })
    );
    socket.position.y = -0.19;
    group.add(socket);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.078, 20, 16), diffuserMat);
    bulb.position.y = -0.27;
    group.add(bulb);
  } else {
    const rosette = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.03, 24),
      metalMat
    );
    group.add(rosette);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.06, 20),
      darkTrimMat
    );
    neck.position.y = -0.04;
    group.add(neck);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.048, 0.055, 20),
      metalMat
    );
    collar.position.y = -0.095;
    group.add(collar);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.082, 20, 16), diffuserMat);
    dome.position.y = -0.145;
    group.add(dome);
  }

  // Visible luminous halo around lit fixture
  if (lightsOn) {
    const haloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(kelvinHex),
      transparent: true,
      opacity: afternoonMode ? 0.34 : 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSphere = new THREE.Mesh(
      new THREE.SphereGeometry(fixture.lampId === 'tubo_led' ? 0.44 : 0.34, 16, 12),
      haloMat
    );
    haloSphere.position.y = fixture.lampId === 'incandescente' ? -0.27 : -0.1;
    group.add(haloSphere);
  }

  const hitSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitSphere.position.y = -0.08;
  group.add(hitSphere);

  if (isSelected) {
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.34, 28),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.04;
    group.add(halo);
  }

  return group;
}

function buildPosteLuzGroup(
  item: ExteriorLightNode,
  lightsOn: boolean,
  isSelected: boolean,
  afternoonMode: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { exteriorId: item.id };

  const hex = kelvinToHex(item.kelvin);
  const poleMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xd97706 : 0x1e293b,
    metalness: 0.72,
    roughness: 0.32,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.85,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: lightsOn ? new THREE.Color(hex) : new THREE.Color('#94A3B8'),
    emissive: lightsOn ? new THREE.Color(hex) : new THREE.Color('#000000'),
    emissiveIntensity: lightsOn ? (afternoonMode ? 3.2 : 2.4) : 0,
    roughness: 0.15,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.25, 16), baseMat);
  plinth.position.y = 0.125;
  plinth.castShadow = true;
  group.add(plinth);

  const poleH = item.heightM;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.085, poleH, 16),
    poleMat
  );
  pole.position.y = poleH / 2 + 0.1;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.06), poleMat);
  arm.position.set(0.35, poleH + 0.06, 0);
  arm.castShadow = true;
  group.add(arm);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.22), poleMat);
  head.position.set(0.65, poleH + 0.04, 0);
  head.castShadow = true;
  group.add(head);

  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.18), lensMat);
  lens.position.set(0.65, poleH, 0);
  group.add(lens);

  if (lightsOn) {
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 14, 12),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity: afternoonMode ? 0.36 : 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.position.set(0.65, poleH - 0.12, 0);
    group.add(glow);
  }

  const hitBox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, poleH + 0.5, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = poleH / 2;
  group.add(hitBox);

  return group;
}

function buildFaroGroup(
  item: ExteriorLightNode,
  lightsOn: boolean,
  isSelected: boolean,
  afternoonMode: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { exteriorId: item.id };

  const hex = kelvinToHex(item.kelvin);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xd97706 : 0x334155,
    metalness: 0.75,
    roughness: 0.35,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: lightsOn ? new THREE.Color(hex) : new THREE.Color('#94A3B8'),
    emissive: lightsOn ? new THREE.Color(hex) : new THREE.Color('#000000'),
    emissiveIntensity: lightsOn ? (afternoonMode ? 3.4 : 2.6) : 0,
    roughness: 0.1,
  });

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.4, 14), bodyMat);
  stand.position.y = 0.2;
  stand.castShadow = true;
  group.add(stand);

  const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), bodyMat);
  yoke.position.y = 0.42;
  group.add(yoke);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.1), bodyMat);
  housing.position.set(0, 0.56, 0);
  housing.rotation.x = -0.35;
  housing.castShadow = true;
  group.add(housing);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.19, 0.02), lensMat);
  glass.position.set(0, 0.55, 0.055);
  glass.rotation.x = -0.35;
  group.add(glass);

  if (lightsOn) {
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 12, 10),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity: afternoonMode ? 0.35 : 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(0, 0.56, 0.14);
    group.add(halo);
  }

  const hitBox = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = 0.4;
  group.add(hitBox);

  return group;
}

function buildLamparaJardinGroup(
  item: ExteriorLightNode,
  lightsOn: boolean,
  isSelected: boolean,
  afternoonMode: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.userData = { exteriorId: item.id };

  const hex = kelvinToHex(item.kelvin);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isSelected ? 0xd97706 : 0x27272a,
    metalness: 0.65,
    roughness: 0.35,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: lightsOn ? new THREE.Color(hex) : new THREE.Color('#CBD5E1'),
    emissive: lightsOn ? new THREE.Color(hex) : new THREE.Color('#000000'),
    emissiveIntensity: lightsOn ? (afternoonMode ? 2.8 : 2.1) : 0,
    roughness: 0.25,
  });

  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.04, 16), bodyMat);
  flange.position.y = 0.02;
  group.add(flange);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.56, 16), bodyMat);
  stem.position.y = 0.32;
  stem.castShadow = true;
  group.add(stem);

  const diffuser = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 16), glowMat);
  diffuser.position.y = 0.68;
  group.add(diffuser);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.05, 16), bodyMat);
  cap.position.y = 0.79;
  cap.castShadow = true;
  group.add(cap);

  if (lightsOn) {
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity: afternoonMode ? 0.34 : 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.y = 0.68;
    group.add(halo);
  }

  return group;
}

/**
 * Interactive Architectural Door (clicking opens/closes smoothly)
 */
function buildArchitecturalDoor(
  buildingId: string,
  doorHeight: number,
  doorColor: string,
  initialAngle: number
): { group: THREE.Group; leafPivot: THREE.Group } {
  const group = new THREE.Group();
  group.userData = { doorBuildingId: buildingId };

  const h = Math.max(0.55, Math.min(2.08, doorHeight));
  const w = 0.9;

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x3f2e21,
    roughness: 0.52,
    metalness: 0.08,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(doorColor),
    roughness: 0.44,
    metalness: 0.08,
  });
  const panelTrimMat = new THREE.MeshStandardMaterial({
    color: 0x5c361e,
    roughness: 0.5,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.92,
  });

  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.2), frameMat);
  jambL.position.set(-w / 2, h / 2, 0);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.2), frameMat);
  jambR.position.set(w / 2, h / 2, 0);
  const header = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.06, 0.2), frameMat);
  header.position.set(0, h + 0.02, 0);
  group.add(jambL, jambR, header);

  const leafPivot = new THREE.Group();
  leafPivot.position.set(-w / 2 + 0.03, 0, -0.02);
  leafPivot.rotation.y = initialAngle;
  leafPivot.userData = { doorBuildingId: buildingId };

  const leaf = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.06, h - 0.02, 0.055),
    leafMat
  );
  leaf.position.set((w - 0.06) / 2, (h - 0.02) / 2, 0);
  leaf.castShadow = true;
  leaf.userData = { doorBuildingId: buildingId };
  leafPivot.add(leaf);

  const insetPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.26, h * 0.35, 0.065),
    panelTrimMat
  );
  insetPanel.position.set((w - 0.06) / 2, h * 0.62, 0);
  insetPanel.userData = { doorBuildingId: buildingId };
  leafPivot.add(insetPanel);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), brassMat);
  knob.position.set(w - 0.16, Math.min(0.95, h * 0.48), 0.044);
  const knobBack = knob.clone();
  knobBack.position.z = -0.044;
  knob.userData = { doorBuildingId: buildingId };
  knobBack.userData = { doorBuildingId: buildingId };
  leafPivot.add(knob, knobBack);

  group.add(leafPivot);

  const threshold = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.015, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.3 })
  );
  threshold.position.set(0, 0.008, 0);
  group.add(threshold);

  return { group, leafPivot };
}

function buildArchitecturalWindow(wallHeight: number): THREE.Group {
  const group = new THREE.Group();
  const winW = 1.25;
  const winH = Math.min(1.05, Math.max(0.35, wallHeight * 0.44));
  const sillY = Math.max(0.35, wallHeight * 0.38);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.28,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.28,
    transparent: true,
    opacity: 0.62,
  });

  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.055, 0.2), frameMat);
  topFrame.position.set(0, sillY + winH, 0);
  const botFrame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.06, 0.065, 0.22), frameMat);
  botFrame.position.set(0, sillY, 0);
  const midMullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, winH, 0.18), frameMat);
  midMullion.position.set(0, sillY + winH / 2, 0);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(winW - 0.06, winH - 0.05, 0.03),
    glassMat
  );
  glass.position.set(0, sillY + winH / 2, 0);

  group.add(topFrame, botFrame, midMullion, glass);
  return group;
}

function buildTableGroup(id: string): THREE.Group {
  const group = new THREE.Group();
  group.userData = { furnitureId: id, furnitureType: 'mesa' };

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xa46a39,
    roughness: 0.44,
    metalness: 0.08,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.75,
  });

  const tableW = 1.05;
  const tableD = 0.68;
  const tableH = 0.75;

  const top = new THREE.Mesh(new THREE.BoxGeometry(tableW, 0.045, tableD), woodMat);
  top.position.y = tableH;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(tableW - 0.1, 0.05, tableD - 0.1),
    legMat
  );
  apron.position.y = tableH - 0.045;
  group.add(apron);

  const legGeo = new THREE.CylinderGeometry(0.025, 0.02, tableH - 0.02, 12);
  const offsets: Array<[number, number]> = [
    [-tableW / 2 + 0.07, -tableD / 2 + 0.07],
    [tableW / 2 - 0.07, -tableD / 2 + 0.07],
    [-tableW / 2 + 0.07, tableD / 2 - 0.07],
    [tableW / 2 - 0.07, tableD / 2 - 0.07],
  ];
  offsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, (tableH - 0.02) / 2, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  return group;
}

function buildChairGroup(id: string): THREE.Group {
  const group = new THREE.Group();
  group.userData = { furnitureId: id, furnitureType: 'silla' };

  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    roughness: 0.72,
    metalness: 0.04,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8a5a36,
    roughness: 0.5,
    metalness: 0.05,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.75,
  });

  const seatW = 0.44;
  const seatD = 0.44;
  const seatH = 0.45;

  const seat = new THREE.Mesh(new THREE.BoxGeometry(seatW, 0.055, seatD), cushionMat);
  seat.position.y = seatH;
  seat.castShadow = true;
  seat.receiveShadow = true;
  group.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(seatW, 0.36, 0.04), woodMat);
  backrest.position.set(0, seatH + 0.24, -seatD / 2 + 0.02);
  backrest.castShadow = true;
  group.add(backrest);

  const legGeo = new THREE.CylinderGeometry(0.016, 0.013, seatH - 0.02, 10);
  const offsets: Array<[number, number]> = [
    [-seatW / 2 + 0.04, -seatD / 2 + 0.04],
    [seatW / 2 - 0.04, -seatD / 2 + 0.04],
    [-seatW / 2 + 0.04, seatD / 2 - 0.04],
    [seatW / 2 - 0.04, seatD / 2 - 0.04],
  ];
  offsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, (seatH - 0.02) / 2, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  return group;
}

/**
 * Composite 6-part 3D Bed (Cama)
 */
function buildBedGroup(id: string): THREE.Group {
  const group = new THREE.Group();
  group.userData = { furnitureId: id, furnitureType: 'cama' };

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e26,
    roughness: 0.52,
    metalness: 0.06,
  });
  const mattressMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
  });
  const blanketMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.78,
  });
  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.82,
  });

  const bedW = 1.35;
  const bedD = 1.9;

  // Base wooden frame
  const base = new THREE.Mesh(new THREE.BoxGeometry(bedW, 0.22, bedD), woodMat);
  base.position.y = 0.14;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Headboard
  const headboard = new THREE.Mesh(
    new THREE.BoxGeometry(bedW + 0.04, 0.85, 0.08),
    woodMat
  );
  headboard.position.set(0, 0.45, -bedD / 2 + 0.04);
  headboard.castShadow = true;
  group.add(headboard);

  // Mattress
  const mattress = new THREE.Mesh(
    new THREE.BoxGeometry(bedW - 0.06, 0.2, bedD - 0.1),
    mattressMat
  );
  mattress.position.set(0, 0.34, 0.03);
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  group.add(mattress);

  // Colorful duvet / blanket
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(bedW - 0.03, 0.215, bedD * 0.66),
    blanketMat
  );
  blanket.position.set(0, 0.345, bedD * 0.15);
  blanket.castShadow = true;
  group.add(blanket);

  // Two pillows
  const pillowGeo = new THREE.BoxGeometry(0.46, 0.1, 0.3);
  const p1 = new THREE.Mesh(pillowGeo, pillowMat);
  p1.position.set(-0.29, 0.48, -bedD / 2 + 0.28);
  p1.castShadow = true;
  const p2 = new THREE.Mesh(pillowGeo, pillowMat);
  p2.position.set(0.29, 0.48, -bedD / 2 + 0.28);
  p2.castShadow = true;
  group.add(p1, p2);

  return group;
}

function buildGardenPlanter(px: number, pz: number): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(px, 0, pz);

  const pot = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.34, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85, metalness: 0.05 })
  );
  pot.position.y = 0.17;
  pot.castShadow = true;
  grp.add(pot);

  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.04, 0.54),
    new THREE.MeshStandardMaterial({ color: 0x452c1e, roughness: 0.95 })
  );
  soil.position.y = 0.33;
  grp.add(soil);

  const bush = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.28, 1),
    new THREE.MeshStandardMaterial({ color: 0x3f8f29, roughness: 0.78 })
  );
  bush.position.y = 0.52;
  bush.castShadow = true;
  grp.add(bush);

  return grp;
}

function buildTreeGroup(px: number, pz: number, scaleFactor = 1, afternoonMode = false): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(px, -0.08, pz);
  grp.scale.setScalar(scaleFactor);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: afternoonMode ? 0x4b2e1b : 0x6f4327,
    roughness: 0.9,
  });
  const leafDark = new THREE.MeshStandardMaterial({
    color: afternoonMode ? 0x1d4d25 : 0x2d7a36,
    roughness: 0.82,
  });
  const leafMid = new THREE.MeshStandardMaterial({
    color: afternoonMode ? 0x296331 : 0x3f9642,
    roughness: 0.78,
  });
  const leafLight = new THREE.MeshStandardMaterial({
    color: afternoonMode ? 0x3b7c3b : 0x5ab854,
    roughness: 0.75,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.19, 1.55, 10), trunkMat);
  trunk.position.y = 0.77;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  grp.add(trunk);

  const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.86, 1), leafDark);
  canopy1.position.set(0, 1.85, 0);
  canopy1.castShadow = true;
  grp.add(canopy1);

  const canopy2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), leafMid);
  canopy2.position.set(0.35, 2.22, 0.22);
  canopy2.castShadow = true;
  grp.add(canopy2);

  const canopy3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 1), leafLight);
  canopy3.position.set(-0.3, 2.38, -0.18);
  canopy3.castShadow = true;
  grp.add(canopy3);

  return grp;
}

function buildFloorShape(verticesXZ: Array<[number, number]>): THREE.Shape {
  const shape = new THREE.Shape();
  verticesXZ.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  return shape;
}

export const RoomViewport3D: React.FC<RoomViewport3DProps> = ({
  buildings,
  primaryBuildingId,
  furniture,
  exteriorLights,
  lightsOn,
  extendedWorld,
  afternoonMode,
  explore360,
  selectedFixtureId,
  selectedExteriorId,
  onToggleAfternoonMode,
  onToggleExplore360,
  onToggleLights,
  onAddFixture,
  onRemoveFixture,
  onSelectFixture,
  onAddFurniture,
  onRotateFurniture,
  onAddExteriorLight,
  onRemoveExteriorLight,
  onSelectExteriorLight,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric');
  const [mode, setMode] = useState<InteractionMode>('orbit');
  const [dockOpen, setDockOpen] = useState(true);
  const [autoSpin360, setAutoSpin360] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const primaryBuilding =
    buildings.find((b) => b.id === primaryBuildingId) ?? buildings[0];

  const modeRef = useRef<InteractionMode>(mode);
  modeRef.current = mode;

  const exploreRef = useRef<boolean>(explore360);
  exploreRef.current = explore360;

  const autoSpinRef = useRef<boolean>(autoSpin360);
  autoSpinRef.current = autoSpin360;

  // Interactive door open/closed state & smooth animation targets
  const doorOpenMapRef = useRef<Record<string, boolean>>({});
  const doorPivotsRef = useRef<Map<string, THREE.Group>>(new Map());

  const callbacksRef = useRef({
    onAddFixture,
    onRemoveFixture,
    onSelectFixture,
    onAddFurniture,
    onRotateFurniture,
    onAddExteriorLight,
    onRemoveExteriorLight,
    onSelectExteriorLight,
  });
  callbacksRef.current = {
    onAddFixture,
    onRemoveFixture,
    onSelectFixture,
    onAddFurniture,
    onRotateFurniture,
    onAddExteriorLight,
    onRemoveExteriorLight,
    onSelectExteriorLight,
  };

  const primaryBuildingRef = useRef(primaryBuilding);
  primaryBuildingRef.current = primaryBuilding;

  const buildingsRef = useRef(buildings);
  buildingsRef.current = buildings;

  const exploreStateRef = useRef({
    yaw: 0,
    pitch: 0.12,
    pos: new THREE.Vector3(0, 1.55, 1.2),
    moveForward: false,
    moveBackward: false,
    moveLeft: false,
    moveRight: false,
    turnLeft: false,
    turnRight: false,
  });

  const sceneHandleRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    hemiLight: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    roomGroup: THREE.Group;
    fixturesGroup: THREE.Group;
    furnitureGroup: THREE.Group;
    exteriorGroup: THREE.Group;
    floorHitMesh: THREE.Mesh | null;
    groundHitMesh: THREE.Mesh | null;
    requestRender: () => void;
    animateToPreset: (preset: CameraPreset) => void;
    enterExploreMode: () => void;
    exitExploreMode: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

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
    renderer.toneMappingExposure = 1.08;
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
    scene.background = new THREE.Color(0xeaf1f8);
    scene.fog = new THREE.FogExp2(0xeaf1f8, 0.012);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const aspect = (container.clientWidth || 800) / (container.clientHeight || 560);
    const camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 160);
    camera.position.set(5.4, 5.2, 5.8);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 1.6;
    controls.maxDistance = 48;
    controls.target.set(0, 0.25, 0);
    controls.update();

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.56);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 0.85);
    keyLight.position.set(8, 15, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 48;
    const d = 18;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const roomGroup = new THREE.Group();
    const fixturesGroup = new THREE.Group();
    const furnitureGroup = new THREE.Group();
    const exteriorGroup = new THREE.Group();
    scene.add(roomGroup);
    scene.add(fixturesGroup);
    scene.add(furnitureGroup);
    scene.add(exteriorGroup);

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

        let keepLooping = false;

        // Animate interactive doors smoothly
        doorPivotsRef.current.forEach((pivot, bId) => {
          const isOpen = Boolean(doorOpenMapRef.current[bId]);
          const targetAngle = isOpen ? 1.48 : 0.06;
          if (Math.abs(pivot.rotation.y - targetAngle) > 0.01) {
            pivot.rotation.y = THREE.MathUtils.damp(
              pivot.rotation.y,
              targetAngle,
              10,
              delta
            );
            keepLooping = true;
          } else {
            pivot.rotation.y = targetAngle;
          }
        });

        if (exploreRef.current) {
          const st = exploreStateRef.current;
          const moveSpeed = 3.2 * delta;
          const rotSpeed = 1.5 * delta;

          if (autoSpinRef.current) {
            st.yaw += 0.48 * delta;
            keepLooping = true;
          }
          if (st.turnLeft) {
            st.yaw += rotSpeed;
            keepLooping = true;
          }
          if (st.turnRight) {
            st.yaw -= rotSpeed;
            keepLooping = true;
          }

          _forwardVec.set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)).normalize();
          _rightVec.set(Math.cos(st.yaw), 0, -Math.sin(st.yaw)).normalize();

          if (st.moveForward) {
            st.pos.addScaledVector(_forwardVec, moveSpeed);
            keepLooping = true;
          }
          if (st.moveBackward) {
            st.pos.addScaledVector(_forwardVec, -moveSpeed);
            keepLooping = true;
          }
          if (st.moveRight) {
            st.pos.addScaledVector(_rightVec, moveSpeed);
            keepLooping = true;
          }
          if (st.moveLeft) {
            st.pos.addScaledVector(_rightVec, -moveSpeed);
            keepLooping = true;
          }

          const dims = normalizeDimensions(primaryBuildingRef.current.dimensions);
          st.pos.x = THREE.MathUtils.clamp(st.pos.x, -26, 26);
          st.pos.z = THREE.MathUtils.clamp(st.pos.z, -26, 26);
          st.pos.y = Math.min(1.62, Math.max(0.45, dims.heightM * 0.65));

          camera.position.copy(st.pos);
          _euler.set(st.pitch, st.yaw, 0, 'YXZ');
          camera.quaternion.setFromEuler(_euler);
        } else {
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
            } else {
              keepLooping = true;
            }
          }
          controls.update();
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || transitionActive || keepLooping) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    const onControlsChange = () => {
      if (!exploreRef.current) requestRender();
    };
    const onControlsStart = () => {
      transitionActive = false;
    };
    controls.addEventListener('change', onControlsChange);
    controls.addEventListener('start', onControlsStart);

    const animateToPreset = (preset: CameraPreset) => {
      const list = buildingsRef.current;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      list.forEach((b) => {
        const dNorm = normalizeDimensions(b.dimensions);
        minX = Math.min(minX, b.worldX - dNorm.lengthM / 2);
        maxX = Math.max(maxX, b.worldX + dNorm.lengthM / 2);
        minZ = Math.min(minZ, b.worldZ - dNorm.widthM / 2);
        maxZ = Math.max(maxZ, b.worldZ + dNorm.widthM / 2);
      });
      const cx = (minX + maxX) / 2 || 0;
      const cz = (minZ + maxZ) / 2 || 0;
      const span = Math.max(maxX - minX, maxZ - minZ, 3);

      if (preset === 'top') {
        _targetCamPos.set(cx, span * 1.55 + 2.5, cz + 0.05);
        _targetCtrlLook.set(cx, 0, cz);
      } else {
        _targetCamPos.set(
          cx + span * 1.05 + 1.5,
          span * 0.85 + 2.2,
          cz + span * 1.15 + 1.6
        );
        _targetCtrlLook.set(cx, 0.35, cz);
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

    const enterExploreMode = () => {
      controls.enabled = false;
      transitionActive = false;
      const prim = primaryBuildingRef.current;
      const dims = normalizeDimensions(prim.dimensions);
      const st = exploreStateRef.current;
      const startX =
        prim.worldX +
        (dims.shape === 'forma_l' ? -dims.lengthM / 2 + dims.armLengthM * 0.5 : 0);
      const startZ =
        prim.worldZ +
        (dims.shape === 'forma_l'
          ? -dims.widthM / 2 + dims.armWidthM * 0.5
          : dims.widthM * 0.25);
      st.pos.set(startX, Math.min(1.62, Math.max(0.45, dims.heightM * 0.65)), startZ);
      st.yaw = 0.22;
      st.pitch = 0.14;
      camera.fov = 65;
      camera.updateProjectionMatrix();
      requestRender();
    };

    const exitExploreMode = () => {
      controls.enabled = true;
      camera.fov = 45;
      camera.updateProjectionMatrix();
      animateToPreset('isometric');
    };

    let pointerDownPos = { x: 0, y: 0 };
    let isDraggingLook = false;
    let lastDragPos = { x: 0, y: 0 };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
      if (exploreRef.current) {
        isDraggingLook = true;
        lastDragPos = { x: ev.clientX, y: ev.clientY };
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!exploreRef.current || !isDraggingLook) return;
      const dx = ev.clientX - lastDragPos.x;
      const dy = ev.clientY - lastDragPos.y;
      lastDragPos = { x: ev.clientX, y: ev.clientY };

      const st = exploreStateRef.current;
      st.yaw -= dx * 0.0055;
      st.pitch = THREE.MathUtils.clamp(
        st.pitch - dy * 0.0048,
        -Math.PI / 2.2,
        Math.PI / 2.08
      );
      requestRender();
    };

    const onPointerUp = (ev: PointerEvent) => {
      isDraggingLook = false;
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 6) return;

      const rect = canvas.getBoundingClientRect();
      _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);

      const handle = sceneHandleRef.current;
      if (!handle) return;

      const currentMode = modeRef.current;

      // Inspect luminaires, exterior lights, OR toggle interactive doors
      if (exploreRef.current || currentMode === 'orbit') {
        const fixHits = _raycaster.intersectObjects(handle.fixturesGroup.children, true);
        if (fixHits.length > 0) {
          let node: THREE.Object3D | null = fixHits[0].object;
          while (node && !node.userData?.fixtureId) {
            node = node.parent;
          }
          if (node?.userData?.fixtureId) {
            callbacksRef.current.onSelectExteriorLight(null);
            callbacksRef.current.onSelectFixture(String(node.userData.fixtureId));
            return;
          }
        }

        const extHits = _raycaster.intersectObjects(handle.exteriorGroup.children, true);
        if (extHits.length > 0) {
          let node: THREE.Object3D | null = extHits[0].object;
          while (node && !node.userData?.exteriorId) {
            node = node.parent;
          }
          if (node?.userData?.exteriorId) {
            callbacksRef.current.onSelectFixture(null);
            callbacksRef.current.onSelectExteriorLight(String(node.userData.exteriorId));
            return;
          }
        }

        // Check interactive door click
        const roomHits = _raycaster.intersectObjects(handle.roomGroup.children, true);
        if (roomHits.length > 0) {
          let node: THREE.Object3D | null = roomHits[0].object;
          while (node && !node.userData?.doorBuildingId) {
            node = node.parent;
          }
          if (node?.userData?.doorBuildingId) {
            const bid = String(node.userData.doorBuildingId);
            doorOpenMapRef.current[bid] = !doorOpenMapRef.current[bid];
            handle.requestRender();
            return;
          }
        }
        return;
      }

      if (currentMode === 'remove_light') {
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

      if (currentMode === 'remove_exterior') {
        const hits = _raycaster.intersectObjects(handle.exteriorGroup.children, true);
        if (hits.length > 0) {
          let node: THREE.Object3D | null = hits[0].object;
          while (node && !node.userData?.exteriorId) {
            node = node.parent;
          }
          if (node?.userData?.exteriorId) {
            callbacksRef.current.onRemoveExteriorLight(String(node.userData.exteriorId));
          }
        }
        return;
      }

      if (currentMode === 'edit_furniture') {
        const hits = _raycaster.intersectObjects(handle.furnitureGroup.children, true);
        if (hits.length > 0) {
          let node: THREE.Object3D | null = hits[0].object;
          while (node && !node.userData?.furnitureId) {
            node = node.parent;
          }
          if (node?.userData?.furnitureId) {
            callbacksRef.current.onRotateFurniture(String(node.userData.furnitureId));
          }
        }
        return;
      }

      if (
        (currentMode === 'place_poste' ||
          currentMode === 'place_faro' ||
          currentMode === 'place_lampara') &&
        handle.groundHitMesh
      ) {
        const hits = _raycaster.intersectObject(handle.groundHitMesh, false);
        if (hits.length > 0) {
          const pt = hits[0].point;
          const extType: ExteriorLightType =
            currentMode === 'place_poste'
              ? 'poste_luz'
              : currentMode === 'place_faro'
              ? 'faro'
              : 'lampara_jardin';
          callbacksRef.current.onAddExteriorLight(
            extType,
            Number((Math.round(pt.x * 2) / 2).toFixed(2)),
            Number((Math.round(pt.z * 2) / 2).toFixed(2))
          );
        }
        return;
      }

      if (
        (currentMode === 'place_light' ||
          currentMode === 'place_table' ||
          currentMode === 'place_chair' ||
          currentMode === 'place_bed') &&
        handle.floorHitMesh
      ) {
        const hits = _raycaster.intersectObject(handle.floorHitMesh, false);
        if (hits.length > 0) {
          const pt = hits[0].point;
          const prim = primaryBuildingRef.current;
          const localX = pt.x - prim.worldX;
          const localZ = pt.z - prim.worldZ;
          const dims = normalizeDimensions(prim.dimensions);
          const snappedX = Math.round(localX * 4) / 4;
          const snappedZ = Math.round(localZ * 4) / 4;
          const margin = currentMode === 'place_light' ? 0.15 : 0.35;
          const finalX = isPointInsideRoom(
            snappedX,
            snappedZ,
            dims,
            margin,
            prim.customPolygonXZ
          )
            ? snappedX
            : localX;
          const finalZ = isPointInsideRoom(
            snappedX,
            snappedZ,
            dims,
            margin,
            prim.customPolygonXZ
          )
            ? snappedZ
            : localZ;

          if (currentMode === 'place_light') {
            callbacksRef.current.onAddFixture(
              Number(finalX.toFixed(2)),
              Number(finalZ.toFixed(2))
            );
          } else {
            const furnType: FurnitureType =
              currentMode === 'place_table'
                ? 'mesa'
                : currentMode === 'place_bed'
                ? 'cama'
                : 'silla';
            callbacksRef.current.onAddFurniture(
              furnType,
              Number((prim.worldX + finalX).toFixed(2)),
              Number((prim.worldZ + finalZ).toFixed(2))
            );
          }
        }
      }
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (!exploreRef.current) return;
      const st = exploreStateRef.current;
      let changed = false;
      if (ev.code === 'KeyW' || ev.code === 'ArrowUp') {
        st.moveForward = true;
        changed = true;
      } else if (ev.code === 'KeyS' || ev.code === 'ArrowDown') {
        st.moveBackward = true;
        changed = true;
      } else if (ev.code === 'KeyA' || ev.code === 'ArrowLeft') {
        st.moveLeft = true;
        changed = true;
      } else if (ev.code === 'KeyD' || ev.code === 'ArrowRight') {
        st.moveRight = true;
        changed = true;
      }
      if (changed) {
        ev.preventDefault();
        requestRender();
      }
    };

    const onKeyUp = (ev: KeyboardEvent) => {
      const st = exploreStateRef.current;
      if (ev.code === 'KeyW' || ev.code === 'ArrowUp') st.moveForward = false;
      if (ev.code === 'KeyS' || ev.code === 'ArrowDown') st.moveBackward = false;
      if (ev.code === 'KeyA' || ev.code === 'ArrowLeft') st.moveLeft = false;
      if (ev.code === 'KeyD' || ev.code === 'ArrowRight') st.moveRight = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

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
      hemiLight,
      keyLight,
      roomGroup,
      fixturesGroup,
      furnitureGroup,
      exteriorGroup,
      floorHitMesh: null,
      groundHitMesh: null,
      requestRender,
      animateToPreset,
      enterExploreMode,
      exitExploreMode,
    };

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('start', onControlsStart);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      envTex.dispose();
      controls.dispose();
      renderer.dispose();
      sceneHandleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle) return;
    if (explore360) {
      handle.enterExploreMode();
    } else {
      setAutoSpin360(false);
      handle.exitExploreMode();
    }
  }, [explore360]);

  useEffect(() => {
    if (autoSpin360) {
      sceneHandleRef.current?.requestRender();
    }
  }, [autoSpin360]);

  // Rebuild all buildings, flat clean ground (no grid/road), doors, furniture, exterior fixtures & lights
  useEffect(() => {
    const handle = sceneHandleRef.current;
    if (!handle) return;

    const {
      scene,
      hemiLight,
      keyLight,
      roomGroup,
      fixturesGroup,
      furnitureGroup,
      exteriorGroup,
      renderer,
      requestRender,
    } = handle;

    const disposeGroup = (grp: THREE.Group) => {
      grp.traverse((obj) => {
        if (
          (obj as THREE.Mesh).isMesh ||
          (obj as THREE.LineSegments).isLineSegments ||
          (obj as THREE.Line).isLine
        ) {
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
    disposeGroup(furnitureGroup);
    disposeGroup(exteriorGroup);
    doorPivotsRef.current.clear();

    // Sky & Atmospheric Lighting: Day vs Modo Tarde (Warm Golden Dusk)
    if (afternoonMode) {
      const duskHex = 0x261f3b;
      scene.background = new THREE.Color(duskHex);
      scene.fog = new THREE.FogExp2(duskHex, 0.011);
      hemiLight.color.setHex(0x8b7bb8);
      hemiLight.groundColor.setHex(0x282135);
      hemiLight.intensity = 0.28;
      keyLight.color.setHex(0xff8c42);
      keyLight.intensity = 0.65;
      keyLight.position.set(14, 4.2, -10);
      renderer.toneMappingExposure = 1.18;
    } else {
      const bgHex = extendedWorld ? 0xcbe2f8 : 0xedf2f7;
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.FogExp2(bgHex, extendedWorld ? 0.007 : 0.014);
      hemiLight.color.setHex(0xf8fafc);
      hemiLight.groundColor.setHex(0xcbd5e1);
      hemiLight.intensity = 0.58;
      keyLight.color.setHex(0xfff7ed);
      keyLight.intensity = 0.88;
      keyLight.position.set(8, 15, 9);
      renderer.toneMappingExposure = 1.06;
    }

    // 1. Clean Flat Ground WITHOUT grid lines or street/pista
    const groundColor = extendedWorld
      ? afternoonMode
        ? 0x35502c
        : 0x6ea454
      : afternoonMode
      ? 0x302b40
      : 0xe7ecf2;

    const groundMat = new THREE.MeshStandardMaterial({
      color: groundColor,
      roughness: 0.92,
      metalness: 0,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.09;
    ground.receiveShadow = true;
    roomGroup.add(ground);
    handle.groundHitMesh = ground;

    // Bounding envelope across all buildings on the site
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    buildings.forEach((b) => {
      const dn = normalizeDimensions(b.dimensions);
      minX = Math.min(minX, b.worldX - dn.lengthM / 2);
      maxX = Math.max(maxX, b.worldX + dn.lengthM / 2);
      minZ = Math.min(minZ, b.worldZ - dn.widthM / 2);
      maxZ = Math.max(maxZ, b.worldZ + dn.widthM / 2);
    });

    if (extendedWorld) {
      const siteW = Math.max(8, maxX - minX + 4.5);
      const siteD = Math.max(7, maxZ - minZ + 4.0);
      const siteCx = (minX + maxX) / 2;
      const siteCz = (minZ + maxZ) / 2;

      // Subtle flat natural stone patio under & around the houses (no street/grid)
      const patio = new THREE.Mesh(
        new THREE.BoxGeometry(siteW, 0.04, siteD),
        new THREE.MeshStandardMaterial({
          color: afternoonMode ? 0x6f6860 : 0xd8cfc2,
          roughness: 0.88,
        })
      );
      patio.position.set(siteCx, -0.07, siteCz);
      patio.receiveShadow = true;
      roomGroup.add(patio);

      // Decorative perimeter trees around the project garden
      const treeSpots: Array<[number, number, number]> = [
        [minX - 3.6, minZ - 2.6, 1.1],
        [maxX + 3.6, minZ - 2.4, 0.98],
        [minX - 3.9, maxZ + 2.4, 1.05],
        [maxX + 3.8, maxZ + 2.5, 1.15],
        [siteCx - siteW * 0.36, minZ - 4.1, 0.92],
        [siteCx + siteW * 0.38, maxZ + 4.2, 1.0],
      ];
      treeSpots.forEach(([tx, tz, sc]) => {
        roomGroup.add(buildTreeGroup(tx, tz, sc, afternoonMode));
      });
    }

    const disposableTextures: THREE.Texture[] = [];
    const poolTexCache = new Map<string, THREE.CanvasTexture>();
    let activePointLights = 0;

    // 2. Render each building in the active project
    const visibleBuildings =
      extendedWorld || buildings.length > 1 ? buildings : [primaryBuilding];

    visibleBuildings.forEach((b) => {
      const norm = normalizeDimensions(b.dimensions);
      const L = norm.lengthM;
      const W = norm.widthM;
      const H = norm.heightM;
      const wallHeight = extendedWorld ? H : Math.min(0.95, Math.max(0.4, H * 0.72));
      const wallThickness = 0.14;
      const verticesXZ = getRoomVerticesXZ(norm, b.customPolygonXZ);
      const isOpenPath = Boolean(b.isOpenPath);

      const bGroup = new THREE.Group();
      bGroup.position.set(b.worldX, 0, b.worldZ);
      roomGroup.add(bGroup);

      if (extendedWorld && !isOpenPath) {
        const doorX = norm.shape === 'forma_l' ? -L / 2 + norm.armLengthM / 2 : 0;
        bGroup.add(buildGardenPlanter(doorX - 0.9, W / 2 + 0.55));
        bGroup.add(buildGardenPlanter(doorX + 0.9, W / 2 + 0.55));
      }

      // Clean floor (NO grid lines) when closed shape
      let floorShape: THREE.Shape | null = null;
      if (!isOpenPath && verticesXZ.length >= 3) {
        const floorTex = createCleanFloorTexture(L, W, b.visualStyle.floorColor);
        floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        disposableTextures.push(floorTex);

        floorShape = buildFloorShape(verticesXZ);
        const slabGeo = new THREE.ExtrudeGeometry(floorShape, {
          depth: 0.08,
          bevelEnabled: false,
        });
        slabGeo.rotateX(-Math.PI / 2);
        const floorSlab = new THREE.Mesh(
          slabGeo,
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 })
        );
        floorSlab.position.y = -0.08;
        floorSlab.receiveShadow = true;
        bGroup.add(floorSlab);

        const innerFloorGeo = new THREE.ShapeGeometry(floorShape);
        const posAttr = innerFloorGeo.attributes.position;
        const uvArray = new Float32Array(posAttr.count * 2);
        for (let i = 0; i < posAttr.count; i++) {
          uvArray[i * 2] = (posAttr.getX(i) + L / 2) / L;
          uvArray[i * 2 + 1] = (posAttr.getY(i) + W / 2) / W;
        }
        innerFloorGeo.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
        innerFloorGeo.rotateX(-Math.PI / 2);

        const innerFloor = new THREE.Mesh(
          innerFloorGeo,
          new THREE.MeshStandardMaterial({
            map: floorTex,
            roughness: 0.55,
            metalness: 0.05,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        );
        innerFloor.position.y = 0.005;
        innerFloor.receiveShadow = true;
        bGroup.add(innerFloor);
        if (b.id === primaryBuilding.id) {
          handle.floorHitMesh = innerFloor;
        }
      }

      // Solid opaque colorful walls + trim + baseboard
      const wallMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(b.visualStyle.wallColor),
        roughness: 0.68,
        metalness: 0.03,
      });
      const wallCapMat = new THREE.MeshStandardMaterial({
        color: extendedWorld ? 0x1e293b : 0x0f172a,
        roughness: 0.5,
      });
      const baseboardMat = new THREE.MeshStandardMaterial({
        color: 0x3f2e21,
        roughness: 0.55,
      });

      const edgeCount = isOpenPath ? verticesXZ.length - 1 : verticesXZ.length;
      let doorEdgeIndex = -1;
      let bestDoorScore = -Infinity;

      for (let i = 0; i < edgeCount; i++) {
        const [x1, z1] = verticesXZ[i];
        const [x2, z2] = verticesXZ[(i + 1) % verticesXZ.length];
        const dx = x2 - x1;
        const dz = z2 - z1;
        const edgeLen = Math.hypot(dx, dz);
        if (edgeLen < 0.05) continue;

        const mx = (x1 + x2) / 2;
        const mz = (z1 + z2) / 2;
        if (!isOpenPath && edgeLen >= 1.15) {
          const score = mz * 2 + edgeLen * 0.2;
          if (score > bestDoorScore) {
            bestDoorScore = score;
            doorEdgeIndex = i;
          }
        }

        const nx = dz / edgeLen;
        const nz = -dx / edgeLen;
        const cx = mx + nx * (wallThickness / 2);
        const cz = mz + nz * (wallThickness / 2);
        const angleY = -Math.atan2(dz, dx);

        const wallMesh = new THREE.Mesh(
          new THREE.BoxGeometry(edgeLen + wallThickness, wallHeight, wallThickness),
          wallMat
        );
        wallMesh.position.set(cx, wallHeight / 2, cz);
        wallMesh.rotation.y = angleY;
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        bGroup.add(wallMesh);

        const capMesh = new THREE.Mesh(
          new THREE.BoxGeometry(edgeLen + wallThickness, 0.04, wallThickness + 0.02),
          wallCapMat
        );
        capMesh.position.set(cx, wallHeight + 0.02, cz);
        capMesh.rotation.y = angleY;
        bGroup.add(capMesh);

        const baseboard = new THREE.Mesh(
          new THREE.BoxGeometry(edgeLen, 0.09, 0.022),
          baseboardMat
        );
        baseboard.position.set(mx - nx * 0.01, 0.045, mz - nz * 0.01);
        baseboard.rotation.y = angleY;
        bGroup.add(baseboard);
      }

      // Internal Partition Walls (for subdivided rooms like Sala, Cocina, Dormitorios)
      if (b.internalWalls && b.internalWalls.length > 0) {
        const partThick = 0.1;
        b.internalWalls.forEach((seg) => {
          const dx = seg.x2 - seg.x1;
          const dz = seg.z2 - seg.z1;
          const len = Math.hypot(dx, dz);
          if (len < 0.1) return;
          const mx = (seg.x1 + seg.x2) / 2;
          const mz = (seg.z1 + seg.z2) / 2;
          const ang = -Math.atan2(dz, dx);

          const pWall = new THREE.Mesh(
            new THREE.BoxGeometry(len, wallHeight, partThick),
            wallMat
          );
          pWall.position.set(mx, wallHeight / 2, mz);
          pWall.rotation.y = ang;
          pWall.castShadow = true;
          pWall.receiveShadow = true;
          bGroup.add(pWall);

          const pCap = new THREE.Mesh(
            new THREE.BoxGeometry(len, 0.035, partThick + 0.02),
            wallCapMat
          );
          pCap.position.set(mx, wallHeight + 0.018, mz);
          pCap.rotation.y = ang;
          bGroup.add(pCap);
        });
      }

      // Interactive Door + Window
      if (!isOpenPath && doorEdgeIndex >= 0) {
        const [dx1, dz1] = verticesXZ[doorEdgeIndex];
        const [dx2, dz2] = verticesXZ[(doorEdgeIndex + 1) % verticesXZ.length];
        const ex = dx2 - dx1;
        const ez = dz2 - dz1;
        const elen = Math.hypot(ex, ez);
        const enx = ez / elen;
        const enz = -ex / elen;
        const doorMx = (dx1 + dx2) / 2 + enx * (wallThickness / 2);
        const doorMz = (dz1 + dz2) / 2 + enz * (wallThickness / 2);
        const doorAngleY = -Math.atan2(ez, ex);

        const initialDoorAngle = doorOpenMapRef.current[b.id] ? 1.48 : 0.06;
        const { group: doorGroup, leafPivot } = buildArchitecturalDoor(
          b.id,
          wallHeight * 0.92,
          b.visualStyle.doorColor,
          initialDoorAngle
        );
        doorGroup.position.set(doorMx, 0, doorMz);
        doorGroup.rotation.y = doorAngleY;
        bGroup.add(doorGroup);
        doorPivotsRef.current.set(b.id, leafPivot);
      }

      if (!isOpenPath && !b.customPolygonXZ && L >= 1.6) {
        const windowGroup = buildArchitecturalWindow(wallHeight);
        windowGroup.position.set(0, 0, -W / 2 - wallThickness / 2);
        bGroup.add(windowGroup);
      }

      // Solid downward-facing ceiling in Extended 3D World
      if (extendedWorld && floorShape && !isOpenPath) {
        const ceilingGeo = new THREE.ShapeGeometry(floorShape);
        ceilingGeo.rotateX(Math.PI / 2);
        const ceilingMesh = new THREE.Mesh(
          ceilingGeo,
          new THREE.MeshStandardMaterial({
            color: afternoonMode ? 0xdbe2ef : 0xf8fafc,
            roughness: 0.82,
            side: THREE.FrontSide,
          })
        );
        ceilingMesh.position.y = H;
        bGroup.add(ceilingMesh);
      }

      // Subtle ceiling outline
      if (!isOpenPath) {
        const ceilingLoopPts: THREE.Vector3[] = [];
        for (let i = 0; i < verticesXZ.length; i++) {
          const [x1, z1] = verticesXZ[i];
          const [x2, z2] = verticesXZ[(i + 1) % verticesXZ.length];
          ceilingLoopPts.push(new THREE.Vector3(x1, H, z1), new THREE.Vector3(x2, H, z2));
        }
        const ceilingLine = new THREE.LineSegments(
          new THREE.BufferGeometry().setFromPoints(ceilingLoopPts),
          new THREE.LineDashedMaterial({
            color: afternoonMode ? 0x94a3b8 : 0x475569,
            dashSize: 0.25,
            gapSize: 0.15,
            transparent: true,
            opacity: 0.4,
          })
        );
        ceilingLine.computeLineDistances();
        bGroup.add(ceilingLine);
      }

      // Dimension badges on primary building
      if (b.id === primaryBuilding.id && !b.customPolygonXZ) {
        const dimLenTex = createDimensionBadgeTexture(`${L.toFixed(2)} m`);
        const dimWidTex = createDimensionBadgeTexture(`${W.toFixed(2)} m`);
        dimLenTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        dimWidTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        disposableTextures.push(dimLenTex, dimWidTex);

        const lenBadge = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 0.29),
          new THREE.MeshBasicMaterial({ map: dimLenTex, transparent: true })
        );
        lenBadge.rotation.x = -Math.PI / 2;
        lenBadge.position.set(0, 0.02, -W / 2 - 0.58);
        bGroup.add(lenBadge);

        const widBadge = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 0.29),
          new THREE.MeshBasicMaterial({ map: dimWidTex, transparent: true })
        );
        widBadge.rotation.x = -Math.PI / 2;
        widBadge.rotation.z = Math.PI / 2;
        widBadge.position.set(-L / 2 - 0.58, 0.02, 0);
        bGroup.add(widBadge);
      }

      // Luminaires for this building
      b.fixtures.forEach((f) => {
        const isSelected = f.id === selectedFixtureId;
        const fixtureGroup = buildCompositeFixture(
          f,
          lightsOn,
          isSelected,
          afternoonMode
        );
        fixtureGroup.position.set(b.worldX + f.x, H, b.worldZ + f.z);
        fixturesGroup.add(fixtureGroup);

        if (lightsOn) {
          const hex = kelvinToHex(f.kelvin);
          let poolTex = poolTexCache.get(hex);
          if (!poolTex) {
            poolTex = createLightPoolTexture(hex);
            poolTexCache.set(hex, poolTex);
          }

          const poolRadius = Math.max(1.6, Math.min(4.2, H * 1.15));
          const poolDisc = new THREE.Mesh(
            new THREE.PlaneGeometry(poolRadius, poolRadius),
            new THREE.MeshBasicMaterial({
              map: poolTex,
              transparent: true,
              opacity: afternoonMode ? 0.88 : 0.65,
              blending: afternoonMode ? THREE.AdditiveBlending : THREE.NormalBlending,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -1,
              polygonOffsetUnits: -1,
            })
          );
          poolDisc.rotation.x = -Math.PI / 2;
          poolDisc.position.set(b.worldX + f.x, 0.016, b.worldZ + f.z);
          fixturesGroup.add(poolDisc);

          if (activePointLights < 10) {
            activePointLights++;
            const intensityScale = afternoonMode ? 2.55 : 1.75;
            const pointLight = new THREE.PointLight(
              new THREE.Color(hex),
              Math.max(1.4, (f.lumens / 1000) * intensityScale),
              Math.max(5.5, H * 2.8),
              1.35
            );
            pointLight.position.set(b.worldX + f.x, Math.max(0.25, H - 0.22), b.worldZ + f.z);
            fixturesGroup.add(pointLight);
          }
        }
      });
    });

    // 3. Furniture (Mesas, Sillas, Camas)
    furniture.forEach((item) => {
      const fGroup =
        item.type === 'mesa'
          ? buildTableGroup(item.id)
          : item.type === 'cama'
          ? buildBedGroup(item.id)
          : buildChairGroup(item.id);
      fGroup.position.set(item.x, 0.005, item.z);
      fGroup.rotation.y = item.rotationY;
      furnitureGroup.add(fGroup);
    });

    // 4. Exterior Lights (Postes, Faros, Lámparas de Jardín)
    if (extendedWorld) {
      exteriorLights.forEach((ext) => {
        const isSel = ext.id === selectedExteriorId;
        const extGrp =
          ext.type === 'poste_luz'
            ? buildPosteLuzGroup(ext, lightsOn, isSel, afternoonMode)
            : ext.type === 'faro'
            ? buildFaroGroup(ext, lightsOn, isSel, afternoonMode)
            : buildLamparaJardinGroup(ext, lightsOn, isSel, afternoonMode);
        extGrp.position.set(ext.x, -0.05, ext.z);
        exteriorGroup.add(extGrp);

        if (lightsOn) {
          const hex = kelvinToHex(ext.kelvin);
          let poolTex = poolTexCache.get(hex);
          if (!poolTex) {
            poolTex = createLightPoolTexture(hex);
            poolTexCache.set(hex, poolTex);
          }
          const radius = ext.type === 'poste_luz' ? 5.6 : ext.type === 'faro' ? 4.8 : 2.5;
          const pool = new THREE.Mesh(
            new THREE.PlaneGeometry(radius, radius),
            new THREE.MeshBasicMaterial({
              map: poolTex,
              transparent: true,
              opacity: afternoonMode ? 0.85 : 0.62,
              blending: afternoonMode ? THREE.AdditiveBlending : THREE.NormalBlending,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -1,
              polygonOffsetUnits: -1,
            })
          );
          pool.rotation.x = -Math.PI / 2;
          pool.position.set(
            ext.x + (ext.type === 'poste_luz' ? 0.6 : 0),
            -0.035,
            ext.z
          );
          exteriorGroup.add(pool);

          if (activePointLights < 12) {
            activePointLights++;
            const plScale = afternoonMode ? 1.55 : 1.0;
            const pl = new THREE.PointLight(
              new THREE.Color(hex),
              (ext.type === 'poste_luz' ? 3.5 : ext.type === 'faro' ? 2.8 : 1.3) * plScale,
              ext.type === 'poste_luz' ? 10 : 7,
              1.35
            );
            pl.position.set(
              ext.x + (ext.type === 'poste_luz' ? 0.65 : 0),
              ext.heightM - 0.1,
              ext.z
            );
            exteriorGroup.add(pl);
          }
        }
      });
    }

    requestRender();

    return () => {
      disposableTextures.forEach((t) => t.dispose());
      poolTexCache.forEach((t) => t.dispose());
    };
  }, [
    buildings,
    primaryBuildingId,
    furniture,
    exteriorLights,
    lightsOn,
    extendedWorld,
    afternoonMode,
    selectedFixtureId,
    selectedExteriorId,
  ]);

  const handlePresetClick = (preset: CameraPreset) => {
    if (explore360) onToggleExplore360(false);
    setCameraPreset(preset);
    sceneHandleRef.current?.animateToPreset(preset);
  };

  const setMoveFlag = (
    key: 'moveForward' | 'moveBackward' | 'moveLeft' | 'moveRight' | 'turnLeft' | 'turnRight',
    active: boolean
  ) => {
    exploreStateRef.current[key] = active;
    if (active) sceneHandleRef.current?.requestRender();
  };

  const stepRotate360 = (deltaYaw: number) => {
    exploreStateRef.current.yaw += deltaYaw;
    sceneHandleRef.current?.requestRender();
  };

  const lookCeiling360 = (targetPitch: number) => {
    exploreStateRef.current.pitch = targetPitch;
    sceneHandleRef.current?.requestRender();
  };

  const norm = normalizeDimensions(primaryBuilding.dimensions);
  const { areaM2, perimeterM } = getRoomAreaAndPerimeter(
    norm,
    primaryBuilding.customPolygonXZ,
    primaryBuilding.isOpenPath
  );

  let selectedFixture: LightFixtureNode | null = null;
  let selectedBuildingForFixture: SiteBuilding = primaryBuilding;
  let selectedIndex = 0;
  for (const b of buildings) {
    const idx = b.fixtures.findIndex((f) => f.id === selectedFixtureId);
    if (idx >= 0) {
      selectedFixture = b.fixtures[idx];
      selectedBuildingForFixture = b;
      selectedIndex = idx + 1;
      break;
    }
  }
  const selectedLampSpec = selectedFixture ? getLampSpec(selectedFixture.lampId) : null;
  const selectedRoomSpec = getRoomSpec(selectedBuildingForFixture.roomType);

  const selectedExterior =
    exteriorLights.find((e) => e.id === selectedExteriorId) ?? null;
  const selectedExtSpec = selectedExterior
    ? getExteriorLightSpec(selectedExterior.type)
    : null;

  return (
    <div
      className={`relative w-full h-full min-h-[500px] overflow-hidden rounded-xl border shadow-sm ${
        afternoonMode
          ? 'bg-[#261f3b] border-indigo-900/70'
          : 'bg-[#EAF1F8] border-slate-200/90'
      }`}
    >
      <div
        ref={mountRef}
        className={`w-full h-full ${
          explore360
            ? 'cursor-move'
            : mode.startsWith('place_')
            ? 'cursor-crosshair'
            : mode.startsWith('remove_') || mode === 'edit_furniture'
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {webglError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
          <p className="text-sm font-semibold text-slate-900">{webglError}</p>
        </div>
      )}

      {/* Top-Left Spec Readout */}
      <div className="pointer-events-none absolute top-4 left-5 z-10 max-w-[66%]">
        <div
          className={`text-xs font-medium flex flex-wrap items-center gap-2 tabular-nums ${
            afternoonMode ? 'text-amber-100' : 'text-slate-800'
          }`}
        >
          <span
            className={`font-semibold ${
              afternoonMode ? 'text-white' : 'text-slate-950'
            }`}
          >
            {buildings.length > 1
              ? `Proyecto activo: ${buildings.length} edificaciones`
              : `${primaryBuilding.name}: ${norm.lengthM.toFixed(2)} m × ${norm.widthM.toFixed(2)} m`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{areaM2} m²</span>
          <span aria-hidden="true">·</span>
          <span>Perímetro {perimeterM} m</span>
        </div>
        {explore360 ? (
          <p
            className={`mt-1 text-xs font-medium ${
              afternoonMode ? 'text-amber-300' : 'text-amber-900'
            }`}
          >
            Explorando 360°: arrastra para mirar; haz clic en una puerta para abrirla/cerrarla o en una luminaria para ver su ficha.
          </p>
        ) : mode === 'place_poste' || mode === 'place_faro' || mode === 'place_lampara' ? (
          <p className="mt-1 text-xs font-medium text-indigo-400">
            Haz clic sobre el suelo plano exterior para colocar el punto de luz.
          </p>
        ) : mode === 'place_light' ? (
          <p className="mt-1 text-xs font-medium text-amber-500">
            Haz clic dentro del piso de la casa principal para colocar una luminaria.
          </p>
        ) : mode === 'place_table' || mode === 'place_chair' || mode === 'place_bed' ? (
          <p className="mt-1 text-xs font-medium text-emerald-500">
            Haz clic dentro del piso para colocar{' '}
            {mode === 'place_table'
              ? 'una mesa'
              : mode === 'place_bed'
              ? 'una cama'
              : 'una silla'}
            .
          </p>
        ) : mode === 'edit_furniture' ? (
          <p className="mt-1 text-xs font-medium text-indigo-400">
            Haz clic sobre una cama, mesa o silla para girarla 90°.
          </p>
        ) : (
          <p
            className={`mt-1 text-[11px] ${
              afternoonMode ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            Haz clic en cualquier puerta para abrirla/cerrarla, o en un foco/poste para inspeccionarlo.
          </p>
        )}
      </div>

      {/* Top-Right Quick Modo Tarde Toggle */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleAfternoonMode}
          className={`btn-interactive inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-sm transition-colors ${
            afternoonMode
              ? 'border-amber-500 bg-amber-600 text-white hover:bg-amber-500'
              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
          }`}
          title="Alternar entre iluminación de día y Modo Tarde (atardecer cálido)"
        >
          {afternoonMode ? (
            <>
              <Sunset className="w-3.5 h-3.5" />
              Modo Tarde Activo
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-600" />
              Activar Modo Tarde
            </>
          )}
        </button>
      </div>

      {/* Selected Interior Luminaire Inspector */}
      {selectedFixture && selectedLampSpec && (
        <div className="absolute top-14 right-4 z-20 w-[300px] rounded-xl border border-slate-200 bg-white/95 p-4 shadow-lg text-slate-900">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-amber-800">
                {selectedBuildingForFixture.name} · Luminaria #{selectedIndex}
              </div>
              <h3 className="text-sm font-bold text-slate-900 leading-snug">
                {selectedLampSpec.label}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectFixture(null)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between gap-2 py-0.5 border-b border-slate-100">
              <dt className="text-slate-500">Potencia / Flujo</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {selectedFixture.watts} W · {selectedFixture.lumens} lm
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-0.5 border-b border-slate-100">
              <dt className="text-slate-500">Eficacia / Cos φ</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {selectedLampSpec.efficacyLmPerW} lm/W · fp {selectedLampSpec.powerFactor}
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-0.5 border-b border-slate-100">
              <dt className="text-slate-500">Temperatura</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {selectedFixture.kelvin} K ({kelvinCategoryLabel(selectedFixture.kelvin)})
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-0.5">
              <dt className="text-slate-500">Corriente (220V)</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {(selectedFixture.watts / (220 * selectedLampSpec.powerFactor)).toFixed(3)} A
              </dd>
            </div>
          </dl>

          <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-700 space-y-1">
            <div className="font-semibold text-slate-900">
              Normativa Perú (RNE EM.010 & CNE)
            </div>
            <div>
              • {selectedRoomSpec.label}: mín.{' '}
              <span className="font-mono font-semibold">{selectedRoomSpec.minLuxRNE} lx</span>
            </div>
            <div>• Cable: NH-80 2.5 mm² (14 AWG) · ITM 2×10A / 2×16A</div>
          </div>

          <button
            type="button"
            onClick={() => {
              onRemoveFixture(selectedFixture!.id);
              onSelectFixture(null);
            }}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Quitar luminaria
          </button>
        </div>
      )}

      {/* Selected Exterior Light Inspector */}
      {selectedExterior && selectedExtSpec && (
        <div className="absolute top-14 right-4 z-20 w-[300px] rounded-xl border border-slate-200 bg-white/95 p-4 shadow-lg text-slate-900">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-indigo-800">
                Alumbrado Exterior 3D
              </div>
              <h3 className="text-sm font-bold text-slate-900 leading-snug">
                {selectedExtSpec.label}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectExteriorLight(null)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between gap-2 py-0.5 border-b border-slate-100">
              <dt className="text-slate-500">Potencia / Flujo</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {selectedExterior.watts} W · {selectedExterior.lumens} lm
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-0.5 border-b border-slate-100">
              <dt className="text-slate-500">Altura / Temperatura</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {selectedExterior.heightM} m · {selectedExterior.kelvin} K
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-0.5">
              <dt className="text-slate-500">Corriente (220V)</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900">
                {(selectedExterior.watts / (220 * selectedExtSpec.powerFactor)).toFixed(3)} A
              </dd>
            </div>
          </dl>
          <div className="mt-3 rounded-lg bg-indigo-50/70 border border-indigo-200 p-2.5 text-[11px] text-indigo-950 space-y-1">
            <div className="font-semibold">{selectedExtSpec.normaRef}</div>
            <div>{selectedExtSpec.description}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              onRemoveExteriorLight(selectedExterior.id);
              onSelectExteriorLight(null);
            }}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Quitar luminaria exterior
          </button>
        </div>
      )}

      {/* Explore 360° D-Pad + Motor 360° Panel */}
      {explore360 && (
        <div className="absolute bottom-24 right-4 z-20 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg space-y-2.5 text-slate-900">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-semibold text-slate-900">
              Control Explorar + Motor 360°
            </span>
            <button
              type="button"
              onClick={() => setAutoSpin360((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                autoSpin360
                  ? 'bg-amber-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {autoSpin360 ? (
                <>
                  <Pause className="w-3 h-3" />
                  Pausar 360°
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" />
                  Motor 360°
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 w-[132px] mx-auto">
            <div />
            <button
              type="button"
              onPointerDown={() => setMoveFlag('moveForward', true)}
              onPointerUp={() => setMoveFlag('moveForward', false)}
              onPointerLeave={() => setMoveFlag('moveForward', false)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-200 active:bg-slate-900 active:text-white flex items-center justify-center"
              title="Arriba / Avanzar"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />

            <button
              type="button"
              onPointerDown={() => setMoveFlag('moveLeft', true)}
              onPointerUp={() => setMoveFlag('moveLeft', false)}
              onPointerLeave={() => setMoveFlag('moveLeft', false)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-200 active:bg-slate-900 active:text-white flex items-center justify-center"
              title="Izquierda"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => lookCeiling360(0.78)}
              className="h-9 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 flex items-center justify-center text-[10px] font-bold"
              title="Mirar techo y luminarias"
            >
              Techo
            </button>
            <button
              type="button"
              onPointerDown={() => setMoveFlag('moveRight', true)}
              onPointerUp={() => setMoveFlag('moveRight', false)}
              onPointerLeave={() => setMoveFlag('moveRight', false)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-200 active:bg-slate-900 active:text-white flex items-center justify-center"
              title="Derecha"
            >
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => stepRotate360(Math.PI / 4)}
              className="h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center"
              title="Girar 45° izquierda"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={() => setMoveFlag('moveBackward', true)}
              onPointerUp={() => setMoveFlag('moveBackward', false)}
              onPointerLeave={() => setMoveFlag('moveBackward', false)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-200 active:bg-slate-900 active:text-white flex items-center justify-center"
              title="Abajo / Retroceder"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepRotate360(-Math.PI / 4)}
              className="h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center"
              title="Girar 45° derecha"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 flex flex-col items-center max-w-[97%]">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="btn-interactive mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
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
          <div className="flex flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-md text-slate-800">
            <button
              type="button"
              onClick={() => onToggleExplore360(!explore360)}
              className={`btn-interactive inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                explore360
                  ? 'bg-amber-700 text-white'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              {explore360 ? 'Salir 360°' : 'Explorar 360°'}
            </button>

            <button
              type="button"
              onClick={() => handlePresetClick('isometric')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                !explore360 && cameraPreset === 'isometric'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Move3d className="w-3.5 h-3.5" />
              3D
            </button>

            <button
              type="button"
              onClick={() => handlePresetClick('top')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                !explore360 && cameraPreset === 'top'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Vista Superior
            </button>

            <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" />

            <button
              type="button"
              onClick={() => {
                if (explore360) onToggleExplore360(false);
                setMode(mode === 'place_light' ? 'orbit' : 'place_light');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'place_light'
                  ? 'bg-amber-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              Foco
            </button>

            <button
              type="button"
              onClick={() => {
                if (explore360) onToggleExplore360(false);
                setMode(mode === 'place_bed' ? 'orbit' : 'place_bed');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'place_bed'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BedDouble className="w-3.5 h-3.5" />
              Cama
            </button>

            <button
              type="button"
              onClick={() => {
                if (explore360) onToggleExplore360(false);
                setMode(mode === 'place_table' ? 'orbit' : 'place_table');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'place_table'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Mesa
            </button>

            <button
              type="button"
              onClick={() => {
                if (explore360) onToggleExplore360(false);
                setMode(mode === 'place_chair' ? 'orbit' : 'place_chair');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'place_chair'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Armchair className="w-3.5 h-3.5" />
              Silla
            </button>

            {extendedWorld && (
              <>
                <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" />

                <button
                  type="button"
                  onClick={() => {
                    if (explore360) onToggleExplore360(false);
                    setMode(mode === 'place_poste' ? 'orbit' : 'place_poste');
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'place_poste'
                      ? 'bg-indigo-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <LampFloor className="w-3.5 h-3.5" />
                  Poste
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (explore360) onToggleExplore360(false);
                    setMode(mode === 'place_faro' ? 'orbit' : 'place_faro');
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'place_faro'
                      ? 'bg-indigo-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Flashlight className="w-3.5 h-3.5" />
                  Faro
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (explore360) onToggleExplore360(false);
                    setMode(mode === 'place_lampara' ? 'orbit' : 'place_lampara');
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'place_lampara'
                      ? 'bg-indigo-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  Lámpara
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (explore360) onToggleExplore360(false);
                setMode(mode === 'edit_furniture' ? 'orbit' : 'edit_furniture');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'edit_furniture'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="Girar mueble"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Girar
            </button>

            <button
              type="button"
              onClick={() => {
                if (explore360) onToggleExplore360(false);
                setMode(mode === 'remove_light' ? 'orbit' : 'remove_light');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'remove_light'
                  ? 'bg-rose-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
              title="Quitar foco"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Quitar
            </button>

            <button
              type="button"
              onClick={onToggleLights}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                lightsOn
                  ? 'bg-amber-50 text-amber-900 border border-amber-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              {lightsOn ? 'Encendidas' : 'Apagadas'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
