import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  CornerDownLeft,
  Globe,
  Grid,
  LayoutGrid,
  Lightbulb,
  Minus,
  Move,
  Plus,
  Spline,
  Square,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  buildSubdividedHouseTemplate,
  generateOptimalFixtures,
  getLampSpec,
  getRoomAreaAndPerimeter,
  getRoomSpec,
  getRoomVerticesXZ,
  LAMP_CATALOG,
  LampTypeId,
  PERU_ROOM_TYPES,
  RoomShape,
  RoomTypeId,
  SiteBuilding,
} from '../utils/peruLightingCalc';

interface FreeSketchCanvasProps {
  primaryBuilding: SiteBuilding;
  extraBuildings: SiteBuilding[];
  onUpdatePrimaryBuilding: (updated: SiteBuilding) => void;
  onSetExtraBuildings: (buildings: SiteBuilding[]) => void;
  onGenerateToWorld3D: () => void;
}

type SketchTool = 'draw_lines' | 'draw_internal_wall' | 'draw_rect' | 'select_move';

interface ClickRipple {
  wx: number;
  wz: number;
  startMs: number;
}

interface PendingSegmentConfirm {
  mode: 'outer' | 'internal';
  lengthM: number;
  draftLength: string;
}

interface PendingInternalWall {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  lengthM: number;
  draftLength: string;
}

const BASE_PIXELS_PER_METER = 36;

export const FreeSketchCanvas: React.FC<FreeSketchCanvasProps> = ({
  primaryBuilding,
  extraBuildings,
  onUpdatePrimaryBuilding,
  onSetExtraBuildings,
  onGenerateToWorld3D,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<SketchTool>('draw_lines');
  const [selectedId, setSelectedId] = useState<string>(primaryBuilding.id);
  const [zoom, setZoom] = useState<number>(1.35);
  const [snapMeters, setSnapMeters] = useState<number>(0.5);
  const [orthoMode, setOrthoMode] = useState<boolean>(true);

  // Polyline / free line drawing state
  const [linePoints, setLinePoints] = useState<Array<[number, number]>>([]);
  const [hoverPoint, setHoverPoint] = useState<[number, number] | null>(null);
  const [exactCadDraft, setExactCadDraft] = useState<string>('');
  const lastAimDirRef = useRef<[number, number]>([1, 0]);

  // Segment confirmation & quick adjustment state
  const [pendingConfirm, setPendingConfirm] = useState<PendingSegmentConfirm | null>(null);

  // Internal wall two-click + Recortar y Fijar state
  const [internalWallStart, setInternalWallStart] = useState<[number, number] | null>(null);
  const [pendingInternalWall, setPendingInternalWall] = useState<PendingInternalWall | null>(null);

  // Quick rectangle drawing state
  const [drawStart, setDrawStart] = useState<{ x: number; z: number } | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; z: number } | null>(null);

  const [dragMoveState, setDragMoveState] = useState<{
    id: string;
    offsetX: number;
    offsetZ: number;
  } | null>(null);

  // Click ripple animation ring
  const ripplesRef = useRef<ClickRipple[]>([]);
  const [, setRippleTick] = useState(0);

  const pixelsPerMeter = BASE_PIXELS_PER_METER * zoom;
  const allBuildings = [primaryBuilding, ...extraBuildings];
  const selectedBuilding =
    allBuildings.find((b) => b.id === selectedId) ?? primaryBuilding;

  const triggerCanvasRipple = (wx: number, wz: number) => {
    ripplesRef.current.push({ wx, wz, startMs: performance.now() });
    setRippleTick((t) => t + 1);
  };

  useEffect(() => {
    if (ripplesRef.current.length === 0) return;
    let raf = 0;
    const step = () => {
      const now = performance.now();
      ripplesRef.current = ripplesRef.current.filter((r) => now - r.startMs < 460);
      setRippleTick((t) => t + 1);
      if (ripplesRef.current.length > 0) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ripplesRef.current.length]);

  const updateBuildingById = (id: string, patch: Partial<SiteBuilding>) => {
    if (id === primaryBuilding.id) {
      onUpdatePrimaryBuilding({ ...primaryBuilding, ...patch });
    } else {
      onSetExtraBuildings(
        extraBuildings.map((b) => (b.id === id ? { ...b, ...patch } : b))
      );
    }
  };

  const handleGenerateSelected = () => {
    const gen = generateOptimalFixtures(
      selectedBuilding.dimensions,
      selectedBuilding.roomType,
      selectedBuilding.lampId,
      selectedBuilding.kelvin,
      selectedBuilding.customPolygonXZ,
      selectedBuilding.isOpenPath,
      selectedBuilding.internalZones
    );
    updateBuildingById(selectedBuilding.id, { fixtures: gen.fixtures });
  };

  const handleGenerateAllBuildings = () => {
    const primGen = generateOptimalFixtures(
      primaryBuilding.dimensions,
      primaryBuilding.roomType,
      primaryBuilding.lampId,
      primaryBuilding.kelvin,
      primaryBuilding.customPolygonXZ,
      primaryBuilding.isOpenPath,
      primaryBuilding.internalZones
    );
    onUpdatePrimaryBuilding({ ...primaryBuilding, fixtures: primGen.fixtures });

    const nextExtras = extraBuildings.map((b) => {
      const gen = generateOptimalFixtures(
        b.dimensions,
        b.roomType,
        b.lampId,
        b.kelvin,
        b.customPolygonXZ,
        b.isOpenPath,
        b.internalZones
      );
      return { ...b, fixtures: gen.fixtures };
    });
    onSetExtraBuildings(nextExtras);
  };

  const handleSubdivideSelected = () => {
    const { internalWalls, internalZones } = buildSubdividedHouseTemplate(
      selectedBuilding.dimensions
    );
    const gen = generateOptimalFixtures(
      selectedBuilding.dimensions,
      selectedBuilding.roomType,
      selectedBuilding.lampId,
      selectedBuilding.kelvin,
      selectedBuilding.customPolygonXZ,
      selectedBuilding.isOpenPath,
      internalZones
    );
    updateBuildingById(selectedBuilding.id, {
      internalWalls,
      internalZones,
      fixtures: gen.fixtures,
    });
  };

  const handleResizeBuilding = (nextL: number, nextW: number) => {
    const safeL = Math.max(1, Math.min(40, Number(nextL.toFixed(2))));
    const safeW = Math.max(1, Math.min(40, Number(nextW.toFixed(2))));
    const currL = Math.max(1, selectedBuilding.dimensions.lengthM);
    const currW = Math.max(1, selectedBuilding.dimensions.widthM);
    const scaleX = safeL / currL;
    const scaleZ = safeW / currW;

    const scaledPoly = selectedBuilding.customPolygonXZ?.map(([vx, vz]) => [
      Number((vx * scaleX).toFixed(2)),
      Number((vz * scaleZ).toFixed(2)),
    ] as [number, number]);

    const scaledInternalWalls = selectedBuilding.internalWalls?.map((iw) => ({
      ...iw,
      x1: Number((iw.x1 * scaleX).toFixed(2)),
      z1: Number((iw.z1 * scaleZ).toFixed(2)),
      x2: Number((iw.x2 * scaleX).toFixed(2)),
      z2: Number((iw.z2 * scaleZ).toFixed(2)),
    }));

    const scaledZones = selectedBuilding.internalZones?.map((z) => ({
      ...z,
      x: Number((z.x * scaleX).toFixed(2)),
      z: Number((z.z * scaleZ).toFixed(2)),
      lengthM: Number((z.lengthM * scaleX).toFixed(2)),
      widthM: Number((z.widthM * scaleZ).toFixed(2)),
    }));

    const nextDims = {
      ...selectedBuilding.dimensions,
      lengthM: safeL,
      widthM: safeW,
      armLengthM: Number((selectedBuilding.dimensions.armLengthM * scaleX).toFixed(2)),
      armWidthM: Number((selectedBuilding.dimensions.armWidthM * scaleZ).toFixed(2)),
    };

    const gen = generateOptimalFixtures(
      nextDims,
      selectedBuilding.roomType,
      selectedBuilding.lampId,
      selectedBuilding.kelvin,
      scaledPoly,
      selectedBuilding.isOpenPath,
      scaledZones
    );

    updateBuildingById(selectedBuilding.id, {
      dimensions: nextDims,
      customPolygonXZ: scaledPoly,
      internalWalls: scaledInternalWalls,
      internalZones: scaledZones,
      fixtures: gen.fixtures,
    });
  };

  const handleScaleBuilding = (deltaM: number) => {
    handleResizeBuilding(
      selectedBuilding.dimensions.lengthM + deltaM,
      selectedBuilding.dimensions.widthM + deltaM
    );
  };

  const finalizePolylineShape = (
    pts: Array<[number, number]>,
    isOpenPath: boolean
  ) => {
    if (pts.length < (isOpenPath ? 2 : 3)) return;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    pts.forEach(([x, z]) => {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    });

    const cx = Number(((minX + maxX) / 2).toFixed(2));
    const cz = Number(((minZ + maxZ) / 2).toFixed(2));
    const lengthM = Number(Math.max(1, maxX - minX).toFixed(2));
    const widthM = Number(Math.max(1, maxZ - minZ).toFixed(2));

    const localPoly: Array<[number, number]> = pts.map(([x, z]) => [
      Number((x - cx).toFixed(2)),
      Number((z - cz).toFixed(2)),
    ]);

    const dims = {
      shape: 'poligono' as RoomShape,
      lengthM,
      widthM,
      heightM: 2.6,
      armLengthM: Number((lengthM * 0.5).toFixed(2)),
      armWidthM: Number((widthM * 0.5).toFixed(2)),
    };

    const gen = generateOptimalFixtures(
      dims,
      'sala',
      'panel_led',
      3000,
      localPoly,
      isOpenPath
    );

    const newHouse: SiteBuilding = {
      id: `trazo-${Date.now()}`,
      name: isOpenPath
        ? `Muro / Trazo ${allBuildings.length + 1}`
        : `Casa ${allBuildings.length + 1}`,
      worldX: cx,
      worldZ: cz,
      dimensions: dims,
      customPolygonXZ: localPoly,
      isOpenPath,
      roomType: 'sala',
      lampId: 'panel_led',
      kelvin: 3000,
      visualStyle: {
        wallColor: '#F3E9D2',
        floorColor: '#C69C6D',
        doorColor: '#7C4A2D',
      },
      fixtures: gen.fixtures,
    };

    onSetExtraBuildings([...extraBuildings, newHouse]);
    setSelectedId(newHouse.id);
    setLinePoints([]);
    setHoverPoint(null);
    setPendingConfirm(null);
  };

  const handleAddSideHouseQuick = () => {
    const maxRight = allBuildings.reduce(
      (m, b) => Math.max(m, b.worldX + b.dimensions.lengthM / 2),
      0
    );
    const newDims = {
      shape: 'rectangular' as RoomShape,
      lengthM: 5,
      widthM: 4,
      heightM: 2.6,
      armLengthM: 2.5,
      armWidthM: 2,
    };
    const gen = generateOptimalFixtures(newDims, 'sala', 'panel_led', 3000);
    const newHouse: SiteBuilding = {
      id: `casa-${Date.now()}`,
      name: `Casa ${allBuildings.length + 1}`,
      worldX: Number((maxRight + 3.5).toFixed(2)),
      worldZ: 0,
      dimensions: newDims,
      roomType: 'sala',
      lampId: 'panel_led',
      kelvin: 3000,
      visualStyle: {
        wallColor: '#E07A5F',
        floorColor: '#C69C6D',
        doorColor: '#7C4A2D',
      },
      fixtures: gen.fixtures,
    };
    onSetExtraBuildings([...extraBuildings, newHouse]);
    setSelectedId(newHouse.id);
  };

  const constrainOrtho = (
    rawX: number,
    rawZ: number,
    anchorX: number,
    anchorZ: number
  ): [number, number] => {
    if (!orthoMode) return [rawX, rawZ];
    const dx = rawX - anchorX;
    const dz = rawZ - anchorZ;
    if (Math.abs(dx) >= Math.abs(dz)) {
      return [rawX, anchorZ];
    }
    return [anchorX, rawZ];
  };

  const updateAimDir = (dx: number, dz: number) => {
    const mag = Math.hypot(dx, dz);
    if (mag > 0.05) {
      lastAimDirRef.current = [dx / mag, dz / mag];
    }
  };

  const applyAdjustedSegmentLength = (newLengthM: number, lockAfterTrim = false) => {
    const safeLen = Math.max(0.1, Math.min(40, newLengthM));
    if (linePoints.length >= 2 && pendingConfirm) {
      const prev = linePoints[linePoints.length - 2];
      const curr = linePoints[linePoints.length - 1];
      const dx = curr[0] - prev[0];
      const dz = curr[1] - prev[1];
      const dist = Math.hypot(dx, dz) || 1;
      const ux = dx / dist;
      const uz = dz / dist;
      updateAimDir(ux, uz);
      const nx = Number((prev[0] + ux * safeLen).toFixed(2));
      const nz = Number((prev[1] + uz * safeLen).toFixed(2));
      const updated = [...linePoints.slice(0, -1), [nx, nz] as [number, number]];
      setLinePoints(updated);
      if (lockAfterTrim) {
        setPendingConfirm(null);
        setExactCadDraft('');
      } else {
        setPendingConfirm({
          mode: 'outer',
          lengthM: Number(safeLen.toFixed(2)),
          draftLength: String(Number(safeLen.toFixed(2))),
        });
      }
      return;
    }

    // Direct CAD projection from current anchor point along aim direction
    if (linePoints.length >= 1) {
      const anchor = linePoints[linePoints.length - 1];
      const [ux, uz] = lastAimDirRef.current;
      const nx = Number((anchor[0] + ux * safeLen).toFixed(2));
      const nz = Number((anchor[1] + uz * safeLen).toFixed(2));
      setLinePoints([...linePoints, [nx, nz]]);
      setPendingConfirm(null);
      setExactCadDraft('');
    }
  };

  const applyInternalWallTrimAndFix = (newLengthM: number, commitNow = false) => {
    const safeLen = Math.max(0.2, Math.min(40, newLengthM));
    if (pendingInternalWall) {
      const dx = pendingInternalWall.x2 - pendingInternalWall.x1;
      const dz = pendingInternalWall.z2 - pendingInternalWall.z1;
      const dist = Math.hypot(dx, dz) || 1;
      const ux = dx / dist;
      const uz = dz / dist;
      const nx2 = Number((pendingInternalWall.x1 + ux * safeLen).toFixed(2));
      const nz2 = Number((pendingInternalWall.z1 + uz * safeLen).toFixed(2));

      if (commitNow) {
        const nextWall = {
          id: `iw-${Date.now()}`,
          x1: pendingInternalWall.x1,
          z1: pendingInternalWall.z1,
          x2: nx2,
          z2: nz2,
        };
        updateBuildingById(selectedBuilding.id, {
          internalWalls: [...(selectedBuilding.internalWalls ?? []), nextWall],
        });
        setPendingInternalWall(null);
        setInternalWallStart(null);
      } else {
        setPendingInternalWall({
          ...pendingInternalWall,
          x2: nx2,
          z2: nz2,
          lengthM: Number(safeLen.toFixed(2)),
          draftLength: String(Number(safeLen.toFixed(2))),
        });
      }
      return;
    }

    if (internalWallStart && commitNow) {
      const [ux, uz] = lastAimDirRef.current;
      const nx2 = Number((internalWallStart[0] + ux * safeLen).toFixed(2));
      const nz2 = Number((internalWallStart[1] + uz * safeLen).toFixed(2));
      const nextWall = {
        id: `iw-${Date.now()}`,
        x1: internalWallStart[0],
        z1: internalWallStart[1],
        x2: nx2,
        z2: nz2,
      };
      updateBuildingById(selectedBuilding.id, {
        internalWalls: [...(selectedBuilding.internalWalls ?? []), nextWall],
      });
      setInternalWallStart(null);
      setExactCadDraft('');
    }
  };

  const screenToWorldMeters = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, z: 0 };
    const rect = canvas.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * canvas.width;
    const py = ((clientY - rect.top) / rect.height) * canvas.height;
    const wx = (px - canvas.width / 2) / pixelsPerMeter;
    const wz = (py - canvas.height / 2) / pixelsPerMeter;
    const invSnap = Math.round(1 / snapMeters);
    return {
      x: Number((Math.round(wx * invSnap) / invSnap).toFixed(2)),
      z: Number((Math.round(wz * invSnap) / invSnap).toFixed(2)),
    };
  };

  const findBuildingAt = (wx: number, wz: number): SiteBuilding | null => {
    for (let i = allBuildings.length - 1; i >= 0; i--) {
      const b = allBuildings[i];
      const halfL = b.dimensions.lengthM / 2 + 0.35;
      const halfW = b.dimensions.widthM / 2 + 0.35;
      if (
        wx >= b.worldX - halfL &&
        wx <= b.worldX + halfL &&
        wz >= b.worldZ - halfW &&
        wz <= b.worldZ + halfW
      ) {
        return b;
      }
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = screenToWorldMeters(e.clientX, e.clientY);
    triggerCanvasRipple(pt.x, pt.z);

    if (tool === 'draw_lines') {
      if (linePoints.length >= 3) {
        const [fx, fz] = linePoints[0];
        if (Math.hypot(pt.x - fx, pt.z - fz) <= 0.48) {
          finalizePolylineShape(linePoints, false);
          return;
        }
      }
      if (linePoints.length > 0) {
        const [lx, lz] = linePoints[linePoints.length - 1];
        const [ox, oz] = constrainOrtho(pt.x, pt.z, lx, lz);
        const segLen = Number(Math.hypot(ox - lx, oz - lz).toFixed(2));
        if (segLen < 0.1) return;
        updateAimDir(ox - lx, oz - lz);
        const nextPts = [...linePoints, [ox, oz] as [number, number]];
        setLinePoints(nextPts);
        setPendingConfirm({
          mode: 'outer',
          lengthM: segLen,
          draftLength: String(segLen),
        });
        setExactCadDraft(String(segLen));
        return;
      }
      setLinePoints([[pt.x, pt.z]]);
      setPendingConfirm(null);
      setExactCadDraft('');
      return;
    }

    if (tool === 'draw_internal_wall') {
      if (pendingInternalWall) return;
      const rawLocalX = Number((pt.x - selectedBuilding.worldX).toFixed(2));
      const rawLocalZ = Number((pt.z - selectedBuilding.worldZ).toFixed(2));
      if (!internalWallStart) {
        setInternalWallStart([rawLocalX, rawLocalZ]);
        setExactCadDraft('');
      } else {
        const [ox, oz] = constrainOrtho(
          rawLocalX,
          rawLocalZ,
          internalWallStart[0],
          internalWallStart[1]
        );
        const segLen = Number(
          Math.hypot(ox - internalWallStart[0], oz - internalWallStart[1]).toFixed(2)
        );
        if (segLen >= 0.2) {
          updateAimDir(ox - internalWallStart[0], oz - internalWallStart[1]);
          setPendingInternalWall({
            x1: internalWallStart[0],
            z1: internalWallStart[1],
            x2: ox,
            z2: oz,
            lengthM: segLen,
            draftLength: String(segLen),
          });
          setExactCadDraft(String(segLen));
        }
      }
      return;
    }

    if (tool === 'draw_rect') {
      setDrawStart(pt);
      setDrawCurrent(pt);
      return;
    }

    const hit = findBuildingAt(pt.x, pt.z);
    if (hit) {
      setSelectedId(hit.id);
      setDragMoveState({
        id: hit.id,
        offsetX: pt.x - hit.worldX,
        offsetZ: pt.z - hit.worldZ,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = screenToWorldMeters(e.clientX, e.clientY);

    if (tool === 'draw_lines') {
      if (linePoints.length > 0) {
        const [lx, lz] = linePoints[linePoints.length - 1];
        const [ox, oz] = constrainOrtho(pt.x, pt.z, lx, lz);
        updateAimDir(ox - lx, oz - lz);
        setHoverPoint([ox, oz]);
      } else {
        setHoverPoint([pt.x, pt.z]);
      }
      return;
    }

    if (tool === 'draw_internal_wall') {
      if (internalWallStart) {
        const rawLocalX = Number((pt.x - selectedBuilding.worldX).toFixed(2));
        const rawLocalZ = Number((pt.z - selectedBuilding.worldZ).toFixed(2));
        const [ox, oz] = constrainOrtho(
          rawLocalX,
          rawLocalZ,
          internalWallStart[0],
          internalWallStart[1]
        );
        updateAimDir(ox - internalWallStart[0], oz - internalWallStart[1]);
        setHoverPoint([
          Number((selectedBuilding.worldX + ox).toFixed(2)),
          Number((selectedBuilding.worldZ + oz).toFixed(2)),
        ]);
      } else {
        setHoverPoint([pt.x, pt.z]);
      }
      return;
    }

    if (tool === 'draw_rect' && drawStart) {
      setDrawCurrent(pt);
      return;
    }

    if (tool === 'select_move' && dragMoveState) {
      updateBuildingById(dragMoveState.id, {
        worldX: Number((pt.x - dragMoveState.offsetX).toFixed(2)),
        worldZ: Number((pt.z - dragMoveState.offsetZ).toFixed(2)),
      });
    }
  };

  const handlePointerUp = () => {
    if (tool === 'draw_rect' && drawStart && drawCurrent) {
      const minX = Math.min(drawStart.x, drawCurrent.x);
      const maxX = Math.max(drawStart.x, drawCurrent.x);
      const minZ = Math.min(drawStart.z, drawCurrent.z);
      const maxZ = Math.max(drawStart.z, drawCurrent.z);

      const lengthM = Number((maxX - minX).toFixed(2));
      const widthM = Number((maxZ - minZ).toFixed(2));

      if (lengthM >= 1 && widthM >= 1) {
        const cx = Number(((minX + maxX) / 2).toFixed(2));
        const cz = Number(((minZ + maxZ) / 2).toFixed(2));
        const shape: RoomShape =
          Math.abs(lengthM - widthM) < 0.01 ? 'cuadrada' : 'rectangular';
        const dims = {
          shape,
          lengthM,
          widthM,
          heightM: 2.6,
          armLengthM: Number((lengthM * 0.5).toFixed(2)),
          armWidthM: Number((widthM * 0.5).toFixed(2)),
        };
        const gen = generateOptimalFixtures(dims, 'sala', 'panel_led', 3000);
        const newHouse: SiteBuilding = {
          id: `casa-${Date.now()}`,
          name: `Casa ${allBuildings.length + 1}`,
          worldX: cx,
          worldZ: cz,
          dimensions: dims,
          roomType: 'sala',
          lampId: 'panel_led',
          kelvin: 3000,
          visualStyle: {
            wallColor: '#F3E9D2',
            floorColor: '#C69C6D',
            doorColor: '#7C4A2D',
          },
          fixtures: gen.fixtures,
        };
        onSetExtraBuildings([...extraBuildings, newHouse]);
        setSelectedId(newHouse.id);
      }
      setDrawStart(null);
      setDrawCurrent(null);
    }

    setDragMoveState(null);
  };

  // Render CLEAN technical 2D architectural plan (ONLY lines & simple circles + crisp square grid)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // 10 cm (0.10 m) fine square grid when zoom allows (>= 38 px/m)
    const step10cm = pixelsPerMeter * 0.1;
    if (step10cm >= 4.2) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.045)';
      ctx.lineWidth = 1;
      for (let x = cx % step10cm; x < w; x += step10cm) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = cy % step10cm; y < h; y += step10cm) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }

    // 0.50 m (50 cm) intermediate square grid
    const step50cm = pixelsPerMeter * 0.5;
    if (step50cm >= 8) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 1;
      for (let x = cx % step50cm; x < w; x += step50cm) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = cy % step50cm; y < h; y += step50cm) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }

    // 1.00 m major architectural square grid + metric scale ruler numbers
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.lineWidth = 1;
    const minMeterX = Math.floor(-cx / pixelsPerMeter);
    const maxMeterX = Math.ceil((w - cx) / pixelsPerMeter);
    const minMeterZ = Math.floor(-cy / pixelsPerMeter);
    const maxMeterZ = Math.ceil((h - cy) / pixelsPerMeter);

    ctx.fillStyle = '#64748B';
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';

    for (let mx = minMeterX; mx <= maxMeterX; mx++) {
      const px = cx + mx * pixelsPerMeter;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
      if (mx !== 0) {
        ctx.fillText(`${mx}m`, px, 13);
      }
    }

    ctx.textAlign = 'left';
    for (let mz = minMeterZ; mz <= maxMeterZ; mz++) {
      const py = cy + mz * pixelsPerMeter;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
      if (mz !== 0) {
        ctx.fillText(`${mz}m`, 5, py - 3);
      }
    }

    // Origin crosshair (0, 0 m)
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.32)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top-right scale box inside CAD sheet
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.fillRect(w - 222, 10, 212, 24);
    ctx.strokeRect(w - 222, 10, 212, 24);
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `Escala: 1 cuadro = 1.00 m · ${orthoMode ? 'ORTO 90°' : 'Libre'}`,
      w - 16,
      25
    );

    // Draw every building cleanly using ONLY LINES & SIMPLE CIRCLES
    allBuildings.forEach((b) => {
      const bx = cx + b.worldX * pixelsPerMeter;
      const bz = cy + b.worldZ * pixelsPerMeter;
      const verts = getRoomVerticesXZ(b.dimensions, b.customPolygonXZ);
      const isSelected = b.id === selectedId;

      ctx.save();
      ctx.beginPath();
      verts.forEach(([vx, vz], idx) => {
        const px = bx + vx * pixelsPerMeter;
        const py = bz + vz * pixelsPerMeter;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      if (!b.isOpenPath) {
        ctx.closePath();
        if (isSelected) {
          ctx.fillStyle = 'rgba(217, 119, 6, 0.04)';
          ctx.fill();
        }
      }

      // Crisp wall lines only
      ctx.lineWidth = isSelected ? 3.2 : 2.2;
      ctx.strokeStyle = isSelected ? '#B45309' : '#0F172A';
      ctx.lineCap = 'square';
      ctx.lineJoin = 'miter';
      ctx.stroke();

      // Internal partition wall lines
      if (b.internalWalls && b.internalWalls.length > 0) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.0;
        b.internalWalls.forEach((iw) => {
          ctx.beginPath();
          ctx.moveTo(bx + iw.x1 * pixelsPerMeter, bz + iw.z1 * pixelsPerMeter);
          ctx.lineTo(bx + iw.x2 * pixelsPerMeter, bz + iw.z2 * pixelsPerMeter);
          ctx.stroke();
        });
      }

      // Internal room zone labels (minimal technical blueprint text)
      if (b.internalZones && b.internalZones.length > 0) {
        ctx.fillStyle = '#64748B';
        ctx.font = '600 10px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        b.internalZones.forEach((z) => {
          ctx.fillText(
            z.name,
            bx + z.x * pixelsPerMeter,
            bz + z.z * pixelsPerMeter - 12
          );
        });
      }

      // Dimension readouts along outer walls (meters + cm when decimal)
      const edgeLimit = b.isOpenPath ? verts.length - 1 : verts.length;
      ctx.fillStyle = isSelected ? '#B45309' : '#475569';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < edgeLimit; i++) {
        const [x1, z1] = verts[i];
        const [x2, z2] = verts[(i + 1) % verts.length];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len >= 0.4) {
          const mx = bx + ((x1 + x2) / 2) * pixelsPerMeter;
          const mz = bz + ((z1 + z2) / 2) * pixelsPerMeter;
          ctx.fillText(`${len.toFixed(2)} m`, mx, mz - 7);
        }
      }

      // Luminaires represented strictly as SIMPLE CLEAN CIRCLES (no oversized icons)
      b.fixtures.forEach((f) => {
        const fx = bx + f.x * pixelsPerMeter;
        const fz = bz + f.z * pixelsPerMeter;

        ctx.strokeStyle = isSelected ? '#B45309' : '#0F172A';
        ctx.lineWidth = 1.6;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(fx, fz, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp center dot inside circle
        ctx.fillStyle = isSelected ? '#B45309' : '#0F172A';
        ctx.beginPath();
        ctx.arc(fx, fz, 1.8, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();

      const { areaM2 } = getRoomAreaAndPerimeter(
        b.dimensions,
        b.customPolygonXZ,
        b.isOpenPath
      );
      const topY = bz + Math.min(...verts.map((v) => v[1])) * pixelsPerMeter - 18;
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        b.isOpenPath ? `${b.name}` : `${b.name} · ${areaM2} m² · ${b.fixtures.length} ○`,
        bx,
        topY
      );
    });

    // Active outer polyline preview
    if (tool === 'draw_lines' && linePoints.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      linePoints.forEach(([x, z], idx) => {
        const px = cx + x * pixelsPerMeter;
        const py = cy + z * pixelsPerMeter;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      if (hoverPoint) {
        ctx.lineTo(
          cx + hoverPoint[0] * pixelsPerMeter,
          cy + hoverPoint[1] * pixelsPerMeter
        );
      }
      ctx.stroke();

      ctx.fillStyle = '#92400E';
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < linePoints.length - 1; i++) {
        const [x1, z1] = linePoints[i];
        const [x2, z2] = linePoints[i + 1];
        const len = Math.hypot(x2 - x1, z2 - z1);
        ctx.fillText(
          `${len.toFixed(2)} m (${Math.round(len * 100)} cm)`,
          cx + ((x1 + x2) / 2) * pixelsPerMeter,
          cy + ((z1 + z2) / 2) * pixelsPerMeter - 10
        );
      }
      if (hoverPoint) {
        const [lx, lz] = linePoints[linePoints.length - 1];
        const len = Math.hypot(hoverPoint[0] - lx, hoverPoint[1] - lz);
        if (len >= 0.1) {
          ctx.fillText(
            `${len.toFixed(2)} m`,
            cx + ((lx + hoverPoint[0]) / 2) * pixelsPerMeter,
            cy + ((lz + hoverPoint[1]) / 2) * pixelsPerMeter - 10
          );
        }
      }

      linePoints.forEach(([x, z], idx) => {
        const px = cx + x * pixelsPerMeter;
        const py = cy + z * pixelsPerMeter;
        ctx.fillStyle = idx === 0 && linePoints.length >= 3 ? '#059669' : '#B45309';
        ctx.beginPath();
        ctx.arc(px, py, idx === 0 ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    // Active internal wall preview + pending trim preview
    if (tool === 'draw_internal_wall' && (internalWallStart || pendingInternalWall)) {
      const bx = cx + selectedBuilding.worldX * pixelsPerMeter;
      const bz = cy + selectedBuilding.worldZ * pixelsPerMeter;
      ctx.save();
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 2.6;
      if (pendingInternalWall) {
        const x1 = bx + pendingInternalWall.x1 * pixelsPerMeter;
        const z1 = bz + pendingInternalWall.z1 * pixelsPerMeter;
        const x2 = bx + pendingInternalWall.x2 * pixelsPerMeter;
        const z2 = bz + pendingInternalWall.z2 * pixelsPerMeter;
        ctx.beginPath();
        ctx.moveTo(x1, z1);
        ctx.lineTo(x2, z2);
        ctx.stroke();
        ctx.fillStyle = '#047857';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${pendingInternalWall.lengthM.toFixed(2)} m (${Math.round(
            pendingInternalWall.lengthM * 100
          )} cm)`,
          (x1 + x2) / 2,
          (z1 + z2) / 2 - 10
        );
      } else if (internalWallStart && hoverPoint) {
        const x1 = bx + internalWallStart[0] * pixelsPerMeter;
        const z1 = bz + internalWallStart[1] * pixelsPerMeter;
        const x2 = cx + hoverPoint[0] * pixelsPerMeter;
        const z2 = cy + hoverPoint[1] * pixelsPerMeter;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(x1, z1);
        ctx.lineTo(x2, z2);
        ctx.stroke();
        ctx.setLineDash([]);
        const distM = Math.hypot(
          hoverPoint[0] - (selectedBuilding.worldX + internalWallStart[0]),
          hoverPoint[1] - (selectedBuilding.worldZ + internalWallStart[1])
        );
        ctx.fillStyle = '#047857';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${distM.toFixed(2)} m`, (x1 + x2) / 2, (z1 + z2) / 2 - 10);
      }
      ctx.restore();
    }

    // Active rectangle preview
    if (tool === 'draw_rect' && drawStart && drawCurrent) {
      const minX = Math.min(drawStart.x, drawCurrent.x);
      const maxX = Math.max(drawStart.x, drawCurrent.x);
      const minZ = Math.min(drawStart.z, drawCurrent.z);
      const maxZ = Math.max(drawStart.z, drawCurrent.z);
      const px = cx + minX * pixelsPerMeter;
      const py = cy + minZ * pixelsPerMeter;
      const pw = (maxX - minX) * pixelsPerMeter;
      const ph = (maxZ - minZ) * pixelsPerMeter;

      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(px, py, pw, ph);
      ctx.setLineDash([]);

      const lenM = (maxX - minX).toFixed(2);
      const widM = (maxZ - minZ).toFixed(2);
      ctx.fillStyle = '#B45309';
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${lenM} m × ${widM} m`, px + pw / 2, py + ph / 2);
    }

    // Smooth click ripple rings
    const now = performance.now();
    ripplesRef.current.forEach((r) => {
      const t = Math.min(1, (now - r.startMs) / 460);
      const px = cx + r.wx * pixelsPerMeter;
      const py = cy + r.wz * pixelsPerMeter;
      ctx.strokeStyle = `rgba(217, 119, 6, ${(1 - t).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 4 + t * 24, 0, Math.PI * 2);
      ctx.stroke();
    });
  }, [
    allBuildings,
    selectedId,
    selectedBuilding,
    tool,
    linePoints,
    internalWallStart,
    pendingInternalWall,
    hoverPoint,
    drawStart,
    drawCurrent,
    pixelsPerMeter,
    orthoMode,
  ]);

  const currentLampSpec = getLampSpec(selectedBuilding.lampId);
  const currentRoomSpec = getRoomSpec(selectedBuilding.roomType);

  return (
    <div className="space-y-4">
      {/* Main CAD Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTool('draw_lines');
              setInternalWallStart(null);
            }}
            className={`btn-interactive inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              tool === 'draw_lines'
                ? 'bg-amber-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Spline className="w-3.5 h-3.5" />
            Trazar Líneas (10 m / 5 m)
          </button>

          <button
            type="button"
            onClick={() => {
              setTool('draw_internal_wall');
              setLinePoints([]);
              setPendingConfirm(null);
            }}
            className={`btn-interactive inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              tool === 'draw_internal_wall'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            División Interna
          </button>

          <button
            type="button"
            onClick={() => {
              setTool('draw_rect');
              setInternalWallStart(null);
            }}
            className={`btn-interactive inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              tool === 'draw_rect'
                ? 'bg-amber-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
            Rectángulo
          </button>

          <button
            type="button"
            onClick={() => {
              setTool('select_move');
              setInternalWallStart(null);
            }}
            className={`btn-interactive inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              tool === 'select_move'
                ? 'bg-slate-900 dark:bg-slate-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            Mover / Editar
          </button>

          <button
            type="button"
            onClick={handleAddSideHouseQuick}
            className="btn-interactive inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-600" />
            + Casa al costado
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateSelected}
            className="btn-interactive inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            Luces en Forma
          </button>

          <button
            type="button"
            onClick={handleGenerateAllBuildings}
            className="btn-interactive inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            Luces en Todo ({allBuildings.length})
          </button>

          {/* Primary "Generar" button to send entire project to 3D */}
          <button
            type="button"
            onClick={() => {
              handleGenerateAllBuildings();
              onGenerateToWorld3D();
            }}
            className="btn-interactive inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800 shadow-sm"
          >
            <Globe className="w-3.5 h-3.5" />
            Generar (Ir a 3D)
          </button>
        </div>
      </div>

      {/* Inline CAD Exact Measure + ORTO 90° + "Recortar y Fijar" Bar */}
      {((tool === 'draw_lines' && linePoints.length > 0) ||
        (tool === 'draw_internal_wall' && (internalWallStart || pendingInternalWall))) && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-3 text-xs text-amber-950 dark:text-amber-100">
            <span>
              {tool === 'draw_internal_wall' ? (
                <>
                  <strong>División interna</strong>
                  {pendingInternalWall
                    ? ` · Tramo: ${pendingInternalWall.lengthM.toFixed(2)} m (${Math.round(
                        pendingInternalWall.lengthM * 100
                      )} cm)`
                    : ' · Apunta en ORTO 90° o escribe medida + Enter'}
                </>
              ) : (
                <>
                  <strong>{linePoints.length} vértice(s)</strong>
                  {pendingConfirm
                    ? ` · Tramo marcado: ${pendingConfirm.lengthM.toFixed(2)} m (${Math.round(
                        pendingConfirm.lengthM * 100
                      )} cm)`
                    : ' · Apunta hacia donde trazar y escribe medida + Enter o haz clic.'}
                </>
              )}
            </span>

            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 rounded-lg border border-amber-300 dark:border-amber-700 px-2 py-1">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Medida exacta (m):
              </span>
              {(pendingConfirm || pendingInternalWall) && (
                <button
                  type="button"
                  onClick={() => {
                    if (tool === 'draw_internal_wall' && pendingInternalWall) {
                      const next = Math.max(0.2, pendingInternalWall.lengthM - 0.5);
                      setExactCadDraft(String(Number(next.toFixed(2))));
                      applyInternalWallTrimAndFix(next, false);
                    } else if (pendingConfirm) {
                      const next = Math.max(0.1, pendingConfirm.lengthM - 0.5);
                      setExactCadDraft(String(Number(next.toFixed(2))));
                      applyAdjustedSegmentLength(next, false);
                    }
                  }}
                  className="btn-interactive rounded px-1.5 py-0.5 text-[11px] font-mono bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
                  title="Acortar 0.5 m"
                >
                  -0.5
                </button>
              )}
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ej. 5"
                value={exactCadDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setExactCadDraft(val);
                  const parsed = parseFloat(val.replace(',', '.'));
                  if (Number.isFinite(parsed) && parsed >= 0.2) {
                    if (tool === 'draw_internal_wall' && pendingInternalWall) {
                      applyInternalWallTrimAndFix(parsed, false);
                    } else if (tool === 'draw_lines' && pendingConfirm) {
                      applyAdjustedSegmentLength(parsed, false);
                    }
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const parsed = parseFloat(exactCadDraft.replace(',', '.'));
                    const fallbackLen =
                      tool === 'draw_internal_wall'
                        ? pendingInternalWall?.lengthM ?? 2
                        : pendingConfirm?.lengthM ?? 4;
                    const finalLen =
                      Number.isFinite(parsed) && parsed >= 0.1 ? parsed : fallbackLen;
                    if (tool === 'draw_internal_wall') {
                      applyInternalWallTrimAndFix(finalLen, true);
                    } else {
                      applyAdjustedSegmentLength(finalLen, true);
                    }
                  }
                }}
                className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-0.5 text-xs font-mono tabular-nums text-center focus:border-amber-700 focus:outline-none"
              />
              {(pendingConfirm || pendingInternalWall) && (
                <button
                  type="button"
                  onClick={() => {
                    if (tool === 'draw_internal_wall' && pendingInternalWall) {
                      const next = pendingInternalWall.lengthM + 0.5;
                      setExactCadDraft(String(Number(next.toFixed(2))));
                      applyInternalWallTrimAndFix(next, false);
                    } else if (pendingConfirm) {
                      const next = pendingConfirm.lengthM + 0.5;
                      setExactCadDraft(String(Number(next.toFixed(2))));
                      applyAdjustedSegmentLength(next, false);
                    }
                  }}
                  className="btn-interactive rounded px-1.5 py-0.5 text-[11px] font-mono bg-slate-100 dark:bg-slate-800 hover:bg-slate-200"
                  title="Alargar 0.5 m"
                >
                  +0.5
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const parsed = parseFloat(exactCadDraft.replace(',', '.'));
                  const fallbackLen =
                    tool === 'draw_internal_wall'
                      ? pendingInternalWall?.lengthM ?? 2
                      : pendingConfirm?.lengthM ?? 4;
                  const finalLen =
                    Number.isFinite(parsed) && parsed >= 0.1 ? parsed : fallbackLen;
                  if (tool === 'draw_internal_wall') {
                    applyInternalWallTrimAndFix(finalLen, true);
                  } else {
                    applyAdjustedSegmentLength(finalLen, true);
                  }
                }}
                className="btn-interactive inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <Check className="w-3 h-3" />
                Recortar y Fijar
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {tool === 'draw_lines' && linePoints.length >= 3 && (
              <button
                type="button"
                onClick={() => finalizePolylineShape(linePoints, false)}
                className="btn-interactive inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Cerrar Casa
              </button>
            )}
            {tool === 'draw_lines' && linePoints.length >= 2 && (
              <button
                type="button"
                onClick={() => finalizePolylineShape(linePoints, true)}
                className="btn-interactive inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-900"
              >
                <CornerDownLeft className="w-3.5 h-3.5" />
                Trazo Abierto
              </button>
            )}
            {tool === 'draw_lines' && (
              <button
                type="button"
                onClick={() => {
                  setLinePoints((p) => p.slice(0, -1));
                  setPendingConfirm(null);
                  setExactCadDraft('');
                }}
                className="btn-interactive inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Deshacer
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setLinePoints([]);
                setPendingConfirm(null);
                setInternalWallStart(null);
                setPendingInternalWall(null);
                setExactCadDraft('');
              }}
              className="btn-interactive inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium text-rose-700"
            >
              <X className="w-3.5 h-3.5" />
              Cancelar
            </button>
          </div>
        </motion.div>
      )}

      {/* Main CAD Sheet + Properties Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_348px] gap-4 items-start">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-sm">
          {/* Scale, Grid Precision & Zoom Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2 px-1">
            <span>
              {tool === 'draw_lines'
                ? 'Plano técnico limpio (solo líneas y círculos ○). Haz clic para trazar segmentos.'
                : tool === 'draw_internal_wall'
                ? `Haz clic en 2 puntos dentro de ${selectedBuilding.name} para trazar una división interna.`
                : tool === 'draw_rect'
                ? 'Arrastra para crear una casa o ambiente rectangular.'
                : 'Haz clic en una casa para seleccionarla o arrástrala al costado.'}
            </span>

            <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
              <button
                type="button"
                onClick={() => setOrthoMode((v) => !v)}
                className={`btn-interactive rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                  orthoMode
                    ? 'border-amber-700 bg-amber-700 text-white'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
                title="Restringir trazo a ángulos rectos horizontales/verticales (90°)"
              >
                ORTO 90° {orthoMode ? 'ON' : 'OFF'}
              </button>

              <select
                value={snapMeters}
                onChange={(e) => setSnapMeters(Number(e.target.value))}
                className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-700 dark:text-slate-200"
                title="Precisión de trazado"
              >
                <option value={0.1}>Paso 10 cm (0.10 m)</option>
                <option value={0.25}>Paso 25 cm (0.25 m)</option>
                <option value={0.5}>Paso 50 cm (0.50 m)</option>
                <option value={1}>Paso 1.00 m</option>
              </select>

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.25).toFixed(2))))}
                className="btn-interactive rounded border border-slate-200 dark:border-slate-700 p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Alejar"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] w-11 text-center">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.8, Number((z + 0.25).toFixed(2))))}
                className="btn-interactive rounded border border-slate-200 dark:border-slate-700 p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Acercar (ver escala 10 cm)"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={880}
            height={490}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onWheel={(e) => {
              e.preventDefault();
              setZoom((z) =>
                Math.min(
                  2.8,
                  Math.max(0.6, Number((z + (e.deltaY < 0 ? 0.15 : -0.15)).toFixed(2)))
                )
              );
            }}
            className={`w-full h-[470px] rounded-lg border border-slate-200 dark:border-slate-700 ${
              tool === 'select_move'
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-crosshair'
            }`}
          />
        </div>

        {/* Selected House / Environments / Detailed Lamp Selector */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Editando: {selectedBuilding.name}
            </h3>
            {selectedBuilding.id !== primaryBuilding.id && (
              <button
                type="button"
                onClick={() => {
                  onSetExtraBuildings(
                    extraBuildings.filter((b) => b.id !== selectedBuilding.id)
                  );
                  setSelectedId(primaryBuilding.id);
                }}
                className="btn-interactive inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {allBuildings.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedId(b.id)}
                className={`btn-interactive rounded-md px-2.5 py-1 text-xs font-medium ${
                  b.id === selectedBuilding.id
                    ? 'bg-slate-900 dark:bg-amber-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nombre de edificación
            </label>
            <input
              type="text"
              value={selectedBuilding.name}
              onChange={(e) =>
                updateBuildingById(selectedBuilding.id, { name: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-sm text-slate-900 dark:text-white focus:border-amber-700 focus:outline-none"
            />
          </div>

          {/* Resize / Enlarge / Shrink House (Works for ALL shapes & custom polygons) */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Largo (m)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="40"
                  value={selectedBuilding.dimensions.lengthM}
                  onChange={(e) => {
                    const val = Math.max(1, Number(e.target.value) || 1);
                    handleResizeBuilding(val, selectedBuilding.dimensions.widthM);
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ancho (m)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="40"
                  value={selectedBuilding.dimensions.widthM}
                  onChange={(e) => {
                    const val = Math.max(1, Number(e.target.value) || 1);
                    handleResizeBuilding(selectedBuilding.dimensions.lengthM, val);
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleScaleBuilding(-1)}
                className="btn-interactive flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-1.5 text-xs font-medium hover:bg-slate-100"
              >
                <Minus className="w-3 h-3" />
                Achicar 1 m
              </button>
              <button
                type="button"
                onClick={() => handleScaleBuilding(1)}
                className="btn-interactive flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-1.5 text-xs font-medium hover:bg-slate-100"
              >
                <Plus className="w-3 h-3" />
                Agrandar 1 m
              </button>
            </div>
          </div>

          {/* Subdivide Large House into Rooms or Remove Last Internal Wall */}
          {!selectedBuilding.isOpenPath && (
            <div className="space-y-1.5">
              {!selectedBuilding.customPolygonXZ && (
                <button
                  type="button"
                  onClick={handleSubdivideSelected}
                  className="btn-interactive w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-2 text-xs font-semibold text-indigo-900 dark:text-indigo-200 hover:bg-indigo-100"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Dividir Casa en Ambientes (Sala, Cocina, Cuartos)
                </button>
              )}
              {(selectedBuilding.internalWalls?.length ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    updateBuildingById(selectedBuilding.id, {
                      internalWalls: (selectedBuilding.internalWalls ?? []).slice(0, -1),
                    })
                  }
                  className="btn-interactive w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Quitar última división interna ({selectedBuilding.internalWalls?.length})
                </button>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Uso / Ambiente (Norma RNE Perú)
            </label>
            <select
              value={selectedBuilding.roomType}
              onChange={(e) => {
                const rt = e.target.value as RoomTypeId;
                const spec = getRoomSpec(rt);
                const gen = generateOptimalFixtures(
                  selectedBuilding.dimensions,
                  rt,
                  spec.recommendedLampId,
                  spec.recommendedKelvin,
                  selectedBuilding.customPolygonXZ,
                  selectedBuilding.isOpenPath,
                  selectedBuilding.internalZones
                );
                updateBuildingById(selectedBuilding.id, {
                  roomType: rt,
                  lampId: spec.recommendedLampId,
                  kelvin: spec.recommendedKelvin,
                  fixtures: gen.fixtures,
                });
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
            >
              {PERU_ROOM_TYPES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label} ({r.targetLux} lx)
                </option>
              ))}
            </select>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {currentRoomSpec.normaRef}
            </div>
          </div>

          {/* Detailed Normative Lamp Catalog */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Luminaria según ambiente y normativa
            </label>
            <select
              value={selectedBuilding.lampId}
              onChange={(e) => {
                const lid = e.target.value as LampTypeId;
                const gen = generateOptimalFixtures(
                  selectedBuilding.dimensions,
                  selectedBuilding.roomType,
                  lid,
                  selectedBuilding.kelvin,
                  selectedBuilding.customPolygonXZ,
                  selectedBuilding.isOpenPath,
                  selectedBuilding.internalZones
                );
                updateBuildingById(selectedBuilding.id, {
                  lampId: lid,
                  fixtures: gen.fixtures,
                });
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
            >
              {LAMP_CATALOG.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.shortLabel} · {l.lumens} lm · {l.recommendedLuxRange} ({l.recommendedRooms})
                </option>
              ))}
            </select>
            <div className="mt-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-2 text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
              <div>
                <strong>{currentLampSpec.lumens} lm</strong> · {currentLampSpec.watts} W ·{' '}
                {currentLampSpec.efficacyLmPerW} lm/W ({currentLampSpec.ipRating})
              </div>
              <div>Ideal: {currentLampSpec.recommendedRooms} · {currentLampSpec.recommendedLuxRange}</div>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 p-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
            <div>
              <strong>{selectedBuilding.fixtures.length} luminarias (○)</strong> generadas para{' '}
              {selectedBuilding.name}.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
