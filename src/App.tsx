import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Armchair,
  BedDouble,
  Calculator,
  CheckCircle2,
  Compass,
  Download,
  Flashlight,
  Globe,
  LampFloor,
  Lightbulb,
  Mail,
  Menu,
  Moon,
  NotebookPen,
  PencilRuler,
  Plus,
  SlidersHorizontal,
  Sun,
  Sunset,
  Table2,
  Trash2,
  TriangleAlert,
  X,
  Zap,
} from 'lucide-react';
import { FreeSketchCanvas } from './components/FreeSketchCanvas';
import { KeepNotesModal } from './components/KeepNotesModal';
import { LuminaireCalculatorModal } from './components/LuminaireCalculatorModal';
import { PrivacyConsent, PrivacyModalTab } from './components/PrivacyConsent';
import { RoomViewport3D } from './components/RoomViewport3D';
import {
  downloadStandaloneLocalHtml,
  formatCalculationNoteText,
} from './utils/localHtmlExporter';
import {
  CABLE_GAUGE_OPTIONS,
  evaluateElectricalCalculation,
  EXTERIOR_LIGHT_CATALOG,
  ExteriorLightNode,
  ExteriorLightType,
  FLOOR_COLOR_OPTIONS,
  FurnitureItem,
  FurnitureType,
  generateOptimalFixtures,
  getExteriorLightSpec,
  getLampSpec,
  getRoomAreaAndPerimeter,
  getRoomSpec,
  KELVIN_OPTIONS,
  kelvinCategoryLabel,
  kelvinToHex,
  LAMP_CATALOG,
  LampTypeId,
  LightFixtureNode,
  PERU_ROOM_TYPES,
  RoomDimensions,
  RoomShape,
  RoomTypeId,
  SiteBuilding,
  WALL_COLOR_OPTIONS,
} from './utils/peruLightingCalc';

type ActiveSection = 'plano' | 'esquema' | 'mundo_3d' | 'cuadro';

const QUICK_ROOM_PRESETS: Array<{
  label: string;
  shape: RoomShape;
  lengthM: number;
  widthM: number;
  armLengthM?: number;
  armWidthM?: number;
}> = [
  { label: '2×2 m (4 m²)', shape: 'cuadrada', lengthM: 2, widthM: 2 },
  { label: '3×3 m (9 m²)', shape: 'cuadrada', lengthM: 3, widthM: 3 },
  { label: '3×4 m (12 m²)', shape: 'rectangular', lengthM: 4, widthM: 3 },
  { label: '4×5 m (20 m²)', shape: 'rectangular', lengthM: 5, widthM: 4 },
  {
    label: 'Casa en L (5×4 m)',
    shape: 'forma_l',
    lengthM: 5,
    widthM: 4,
    armLengthM: 2.5,
    armWidthM: 2,
  },
];

function parseDecimalDraft(raw: string): number | null {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized || normalized === '.' || normalized === '-') return null;
  const val = Number(normalized);
  if (!Number.isFinite(val) || val <= 0) return null;
  return val;
}

export default function App() {
  const initialDims: RoomDimensions = {
    shape: 'rectangular',
    lengthM: 4,
    widthM: 3,
    heightM: 2.6,
    armLengthM: 2,
    armWidthM: 1.5,
  };

  const initialGeneration = useMemo(
    () => generateOptimalFixtures(initialDims, 'sala', 'panel_led', 3000),
    []
  );

  // Active Project State
  const [primaryBuilding, setPrimaryBuilding] = useState<SiteBuilding>({
    id: 'casa-1',
    name: 'Casa Principal',
    worldX: 0,
    worldZ: 0,
    dimensions: initialDims,
    roomType: 'sala',
    lampId: 'panel_led',
    kelvin: 3000,
    visualStyle: {
      wallColor: '#F3E9D2',
      floorColor: '#C69C6D',
      doorColor: '#7C4A2D',
    },
    fixtures: initialGeneration.fixtures,
  });

  const [extraBuildings, setExtraBuildings] = useState<SiteBuilding[]>([]);

  const [lengthDraft, setLengthDraft] = useState<string>('4');
  const [widthDraft, setWidthDraft] = useState<string>('3');
  const [heightDraft, setHeightDraft] = useState<string>('2.6');
  const [armLengthDraft, setArmLengthDraft] = useState<string>('2');
  const [armWidthDraft, setArmWidthDraft] = useState<string>('1.5');

  const [gridShape, setGridShape] = useState<{ cols: number; rows: number }>({
    cols: initialGeneration.gridCols,
    rows: initialGeneration.gridRows,
  });

  // UI & Theme State
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [lightsOn, setLightsOn] = useState<boolean>(true);
  const [afternoonMode, setAfternoonMode] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<ActiveSection>('plano');
  const [detailTab, setDetailTab] = useState<'electrico' | 'norma'>('electrico');
  const [keepModalOpen, setKeepModalOpen] = useState<boolean>(false);
  const [calcModalOpen, setCalcModalOpen] = useState<boolean>(false);
  const [privacyTab, setPrivacyTab] = useState<PrivacyModalTab | null>(null);

  // Electrical Circuit Parameters (Caída de tensión & Calibres)
  const [circuitLengthM, setCircuitLengthM] = useState<number>(15);
  const [cableSectionMm2, setCableSectionMm2] = useState<number>(2.5);

  // 3D Interaction State
  const [explore360, setExplore360] = useState<boolean>(false);
  const [selectedFixtureId, setSelectedFixtureId] = useState<string | null>(null);
  const [selectedExteriorId, setSelectedExteriorId] = useState<string | null>(null);
  const [exteriorKelvin, setExteriorKelvin] = useState<number>(5000);

  const [furniture, setFurniture] = useState<FurnitureItem[]>([
    { id: 'furn-init-table', type: 'mesa', x: 0.65, z: -0.25, rotationY: 0 },
    { id: 'furn-init-chair1', type: 'silla', x: 0.65, z: 0.45, rotationY: Math.PI },
    { id: 'furn-init-bed1', type: 'cama', x: -1.0, z: -0.2, rotationY: 0 },
  ]);

  const [exteriorLights, setExteriorLights] = useState<ExteriorLightNode[]>([
    {
      id: 'ext-init-poste',
      type: 'poste_luz',
      x: -3.2,
      z: 3.1,
      kelvin: 5000,
      watts: 60,
      lumens: 6600,
      heightM: 3.8,
    },
    {
      id: 'ext-init-lampara',
      type: 'lampara_jardin',
      x: 2.8,
      z: 2.2,
      kelvin: 3000,
      watts: 15,
      lumens: 1500,
      heightM: 0.8,
    },
  ]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const dimensions = primaryBuilding.dimensions;
  const roomType = primaryBuilding.roomType;
  const lampId = primaryBuilding.lampId;
  const kelvin = primaryBuilding.kelvin;
  const visualStyle = primaryBuilding.visualStyle;
  const fixtures = primaryBuilding.fixtures;
  const allBuildings = useMemo(
    () => [primaryBuilding, ...extraBuildings],
    [primaryBuilding, extraBuildings]
  );

  const syncPrimaryDraftsFromBuilding = (updated: SiteBuilding) => {
    setPrimaryBuilding(updated);
    setLengthDraft(String(updated.dimensions.lengthM));
    setWidthDraft(String(updated.dimensions.widthM));
    setHeightDraft(String(updated.dimensions.heightM));
    setArmLengthDraft(String(updated.dimensions.armLengthM));
    setArmWidthDraft(String(updated.dimensions.armWidthM));
  };

  const handleRoomTypeChange = (nextType: RoomTypeId) => {
    const spec = getRoomSpec(nextType);
    setPrimaryBuilding((prev) => ({
      ...prev,
      roomType: nextType,
      kelvin: spec.recommendedKelvin,
    }));
  };

  const handleGenerate = (
    overrideDims?: RoomDimensions,
    overrideRoom?: RoomTypeId,
    overrideLamp?: LampTypeId,
    overrideKelvin?: number
  ) => {
    const d = overrideDims ?? dimensions;
    const r = overrideRoom ?? roomType;
    const l = overrideLamp ?? lampId;
    const k = overrideKelvin ?? kelvin;

    const generated = generateOptimalFixtures(
      d,
      r,
      l,
      k,
      primaryBuilding.customPolygonXZ,
      primaryBuilding.isOpenPath,
      primaryBuilding.internalZones
    );
    setPrimaryBuilding((prev) => ({
      ...prev,
      dimensions: d,
      roomType: r,
      lampId: l,
      kelvin: k,
      fixtures: generated.fixtures,
    }));
    setGridShape({ cols: generated.gridCols, rows: generated.gridRows });
    setSelectedFixtureId(null);
    setLightsOn(true);
  };

  const handleShapeChange = (nextShape: RoomShape) => {
    const nextDims: RoomDimensions = {
      ...dimensions,
      shape: nextShape,
      widthM: nextShape === 'cuadrada' ? dimensions.lengthM : dimensions.widthM,
      armLengthM:
        nextShape === 'forma_l'
          ? Math.min(dimensions.lengthM - 0.5, Math.max(0.8, dimensions.lengthM * 0.5))
          : dimensions.armLengthM,
      armWidthM:
        nextShape === 'forma_l'
          ? Math.min(dimensions.widthM - 0.5, Math.max(0.8, dimensions.widthM * 0.5))
          : dimensions.armWidthM,
    };
    if (nextShape === 'cuadrada') {
      setWidthDraft(String(nextDims.lengthM));
    }
    if (nextShape === 'forma_l') {
      setArmLengthDraft(String(Number(nextDims.armLengthM.toFixed(2))));
      setArmWidthDraft(String(Number(nextDims.armWidthM.toFixed(2))));
    }
    handleGenerate(nextDims);
  };

  const handlePresetSelect = (preset: (typeof QUICK_ROOM_PRESETS)[number]) => {
    const nextArmL = preset.armLengthM ?? Number((preset.lengthM * 0.5).toFixed(2));
    const nextArmW = preset.armWidthM ?? Number((preset.widthM * 0.5).toFixed(2));
    const nextDims: RoomDimensions = {
      ...dimensions,
      shape: preset.shape,
      lengthM: preset.lengthM,
      widthM: preset.widthM,
      armLengthM: nextArmL,
      armWidthM: nextArmW,
    };
    setLengthDraft(String(preset.lengthM));
    setWidthDraft(String(preset.widthM));
    setArmLengthDraft(String(nextArmL));
    setArmWidthDraft(String(nextArmW));
    handleGenerate(nextDims);
  };

  const handleLengthChange = (raw: string) => {
    setLengthDraft(raw);
    const val = parseDecimalDraft(raw);
    if (val !== null) {
      const clamped = Math.min(30, Math.max(0.5, val));
      setPrimaryBuilding((prev) => ({
        ...prev,
        customPolygonXZ: undefined,
        isOpenPath: false,
        dimensions: {
          ...prev.dimensions,
          lengthM: clamped,
          widthM: prev.dimensions.shape === 'cuadrada' ? clamped : prev.dimensions.widthM,
          armLengthM: Math.min(prev.dimensions.armLengthM, Math.max(0.4, clamped - 0.4)),
        },
      }));
      if (dimensions.shape === 'cuadrada') {
        setWidthDraft(raw);
      }
    }
  };

  const handleWidthChange = (raw: string) => {
    setWidthDraft(raw);
    const val = parseDecimalDraft(raw);
    if (val !== null) {
      const clamped = Math.min(30, Math.max(0.5, val));
      setPrimaryBuilding((prev) => ({
        ...prev,
        customPolygonXZ: undefined,
        isOpenPath: false,
        dimensions: {
          ...prev.dimensions,
          widthM: clamped,
          armWidthM: Math.min(prev.dimensions.armWidthM, Math.max(0.4, clamped - 0.4)),
        },
      }));
    }
  };

  const handleHeightChange = (raw: string) => {
    setHeightDraft(raw);
    const val = parseDecimalDraft(raw);
    if (val !== null) {
      const clamped = Math.min(15, Math.max(0.5, val));
      setPrimaryBuilding((prev) => ({
        ...prev,
        dimensions: { ...prev.dimensions, heightM: clamped },
      }));
    }
  };

  const handleArmLengthChange = (raw: string) => {
    setArmLengthDraft(raw);
    const val = parseDecimalDraft(raw);
    if (val !== null) {
      const maxArm = Math.max(0.4, dimensions.lengthM - 0.3);
      const clamped = Math.min(maxArm, Math.max(0.4, val));
      setPrimaryBuilding((prev) => ({
        ...prev,
        dimensions: { ...prev.dimensions, armLengthM: clamped },
      }));
    }
  };

  const handleArmWidthChange = (raw: string) => {
    setArmWidthDraft(raw);
    const val = parseDecimalDraft(raw);
    if (val !== null) {
      const maxArm = Math.max(0.4, dimensions.widthM - 0.3);
      const clamped = Math.min(maxArm, Math.max(0.4, val));
      setPrimaryBuilding((prev) => ({
        ...prev,
        dimensions: { ...prev.dimensions, armWidthM: clamped },
      }));
    }
  };

  const handleAddFixture = (x: number, z: number, customLampId?: LampTypeId) => {
    const lid = customLampId ?? lampId;
    const spec = getLampSpec(lid);
    const nextFixture: LightFixtureNode = {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x,
      z,
      lampId: lid,
      kelvin,
      watts: spec.watts,
      lumens: spec.lumens,
    };
    setPrimaryBuilding((prev) => ({
      ...prev,
      fixtures: [...prev.fixtures, nextFixture],
    }));
    setLightsOn(true);
  };

  const handleRemoveFixture = (id: string) => {
    setPrimaryBuilding((prev) => ({
      ...prev,
      fixtures: prev.fixtures.filter((f) => f.id !== id),
    }));
    setExtraBuildings((prev) =>
      prev.map((b) => ({
        ...b,
        fixtures: b.fixtures.filter((f) => f.id !== id),
      }))
    );
    if (selectedFixtureId === id) setSelectedFixtureId(null);
  };

  const handleAddFurniture = (type: FurnitureType, x?: number, z?: number) => {
    const offset = (furniture.length % 4) * 0.45 - 0.6;
    const fx = x ?? Number((primaryBuilding.worldX + offset).toFixed(2));
    const fz =
      z ??
      Number(
        (primaryBuilding.worldZ + (type === 'cama' ? -0.3 : 0.35)).toFixed(2)
      );
    setFurniture((prev) => [
      ...prev,
      {
        id: `furn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type,
        x: fx,
        z: fz,
        rotationY: 0,
      },
    ]);
  };

  const handleRotateFurniture = (id: string) => {
    setFurniture((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, rotationY: item.rotationY + Math.PI / 2 } : item
      )
    );
  };

  const handleAutoFurnish = () => {
    const cx =
      primaryBuilding.worldX +
      (dimensions.shape === 'forma_l'
        ? -dimensions.lengthM / 2 + dimensions.armLengthM * 0.5
        : 0);
    const cz =
      primaryBuilding.worldZ +
      (dimensions.shape === 'forma_l'
        ? -dimensions.widthM / 2 + dimensions.armWidthM * 0.5
        : 0);

    setFurniture([
      {
        id: `furn-bed-${Date.now()}`,
        type: 'cama',
        x: Number((cx - 0.95).toFixed(2)),
        z: Number(cz.toFixed(2)),
        rotationY: 0,
      },
      {
        id: `furn-t-${Date.now()}`,
        type: 'mesa',
        x: Number((cx + 0.7).toFixed(2)),
        z: Number(cz.toFixed(2)),
        rotationY: 0,
      },
      {
        id: `furn-c1-${Date.now()}`,
        type: 'silla',
        x: Number((cx + 0.7).toFixed(2)),
        z: Number((cz + 0.68).toFixed(2)),
        rotationY: Math.PI,
      },
    ]);
  };

  const handleAddExteriorLight = (
    type: ExteriorLightType,
    x?: number,
    z?: number
  ) => {
    const spec = getExteriorLightSpec(type);
    const maxZ = allBuildings.reduce(
      (m, b) => Math.max(m, b.worldZ + b.dimensions.widthM / 2),
      1.5
    );
    const minX = allBuildings.reduce(
      (m, b) => Math.min(m, b.worldX - b.dimensions.lengthM / 2),
      -2
    );
    const maxX = allBuildings.reduce(
      (m, b) => Math.max(m, b.worldX + b.dimensions.lengthM / 2),
      2
    );

    const offsetIdx = exteriorLights.length;
    const autoX =
      type === 'poste_luz'
        ? minX - 1.2 + (offsetIdx % 4) * 2.4
        : type === 'faro'
        ? (minX + maxX) / 2 + ((offsetIdx % 3) - 1) * 1.8
        : maxX + 1.1;
    const autoZ =
      type === 'poste_luz'
        ? maxZ + 2.35
        : type === 'faro'
        ? maxZ + 0.8
        : maxZ - 0.6 + (offsetIdx % 3) * 1.1;

    const newNode: ExteriorLightNode = {
      id: `ext-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      x: Number((x ?? autoX).toFixed(2)),
      z: Number((z ?? autoZ).toFixed(2)),
      kelvin: exteriorKelvin || spec.defaultKelvin,
      watts: spec.watts,
      lumens: spec.lumens,
      heightM: spec.defaultHeightM,
    };
    setExteriorLights((prev) => [...prev, newNode]);
    setSelectedFixtureId(null);
    setSelectedExteriorId(newNode.id);
    setLightsOn(true);
  };

  const handleRemoveExteriorLight = (id: string) => {
    setExteriorLights((prev) => prev.filter((e) => e.id !== id));
    if (selectedExteriorId === id) setSelectedExteriorId(null);
  };

  const calc = useMemo(
    () =>
      evaluateElectricalCalculation(
        dimensions,
        roomType,
        fixtures,
        gridShape.cols,
        gridShape.rows,
        extraBuildings,
        exteriorLights,
        { circuitLengthM, cableSectionMm2 },
        primaryBuilding.customPolygonXZ,
        primaryBuilding.isOpenPath
      ),
    [
      dimensions,
      roomType,
      fixtures,
      gridShape,
      extraBuildings,
      exteriorLights,
      circuitLengthM,
      cableSectionMm2,
      primaryBuilding.customPolygonXZ,
      primaryBuilding.isOpenPath,
    ]
  );

  const roomSpec = getRoomSpec(roomType);
  const lampSpec = getLampSpec(lampId);

  const draftNote = useMemo(
    () => formatCalculationNoteText(dimensions, roomType, lampId, kelvin, calc, fixtures),
    [dimensions, roomType, lampId, kelvin, calc, fixtures]
  );

  const handleSectionChange = (section: ActiveSection) => {
    setActiveSection(section);
    if (section !== 'mundo_3d' && section !== 'plano' && explore360) {
      setExplore360(false);
    }
    if (section === 'cuadro') {
      setDetailTab('electrico');
    }
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Slide-out Left Hamburger Drawer (Fixed top-left menu accessible in all views) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[88vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full flex flex-col justify-between p-5 shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3.5">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    MECANOS ELECTRIC SAC
                  </div>
                  <div className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                    create by mejia · Menú Principal
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300"
                  aria-label="Cerrar menú lateral"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1">
                  Herramientas del Proyecto
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    setCalcModalOpen(true);
                  }}
                  className="btn-interactive w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                >
                  <Calculator className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />
                  <div className="text-left">
                    <div>Calculadora de iluminación</div>
                    <div className="text-[11px] opacity-80">
                      Ventana rápida: Lumen, Lux, Candela y fc
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSectionChange('plano')}
                  className={`btn-interactive w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    activeSection === 'plano'
                      ? 'bg-slate-900 dark:bg-amber-700 text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Lightbulb className="w-4 h-4 shrink-0" />
                  <div className="text-left">
                    <div>Diseño 3D y Medidas</div>
                    <div className="text-[11px] opacity-80">
                      Habitación cuadrada, rectangular o en L
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSectionChange('cuadro')}
                  className={`btn-interactive w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    activeSection === 'cuadro'
                      ? 'bg-amber-700 text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Zap className="w-4 h-4 shrink-0" />
                  <div className="text-left">
                    <div>Cálculos eléctricos</div>
                    <div className="text-[11px] opacity-80">
                      Potencia, corriente, caída de tensión y calibres
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSectionChange('esquema')}
                  className={`btn-interactive w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    activeSection === 'esquema'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <PencilRuler className="w-4 h-4 shrink-0" />
                  <div className="text-left">
                    <div>Esquema libre 2D</div>
                    <div className="text-[11px] opacity-80">
                      Trazar líneas, ambientes internos y generar 3D
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSectionChange('mundo_3d')}
                  className={`btn-interactive w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    activeSection === 'mundo_3d'
                      ? 'bg-indigo-700 text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Globe className="w-4 h-4 shrink-0" />
                  <div className="text-left">
                    <div>Mundo 3D del Proyecto</div>
                    <div className="text-[11px] opacity-80">
                      Puertas interactivas, árboles, muebles y modo tarde
                    </div>
                  </div>
                </button>
              </div>

              {/* Modo Noche Toggle */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setDarkMode((v) => !v)}
                  className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    {darkMode ? (
                      <Sun className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Moon className="w-4 h-4 text-indigo-700" />
                    )}
                    <span>Modo noche</span>
                  </span>
                  <span
                    className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                      darkMode ? 'bg-amber-600 justify-end' : 'bg-slate-300 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow" />
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  setKeepModalOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <NotebookPen className="w-3.5 h-3.5" />
                Notas Google Keep
              </button>
              <div className="pt-1 text-[11px] leading-snug">
                <div>Correo: anibalmejiacastillo07@gmail.com</div>
                <div>TikTok: @anibalote7</div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Sticky Top Bar Contract: Fixed Top-Left Hamburger + Brand, Center Nav, Primary CTA */}
      <header className="sticky top-0 z-40 bg-slate-950 text-white border-b border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-100 hover:bg-slate-800 hover:border-amber-500 transition-colors"
            aria-label="Abrir menú lateral"
            title="Menú lateral"
          >
            <Menu className="w-5 h-5" />
          </button>

          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleSectionChange('plano');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            MECANOS ELECTRIC SAC
          </a>
        </div>

        <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => handleSectionChange('plano')}
            className={`btn-interactive transition-colors whitespace-nowrap shrink-0 hover:text-white ${
              activeSection === 'plano' ? 'text-amber-400 underline underline-offset-8' : ''
            }`}
          >
            Plano 3D
          </button>
          <button
            type="button"
            onClick={() => handleSectionChange('esquema')}
            className={`btn-interactive transition-colors whitespace-nowrap shrink-0 hover:text-white ${
              activeSection === 'esquema' ? 'text-amber-400 underline underline-offset-8' : ''
            }`}
          >
            Esquema Libre
          </button>
          <button
            type="button"
            onClick={() => handleSectionChange('mundo_3d')}
            className={`btn-interactive transition-colors whitespace-nowrap shrink-0 hover:text-white ${
              activeSection === 'mundo_3d' ? 'text-amber-400 underline underline-offset-8' : ''
            }`}
          >
            Mundo 3D
          </button>
          <button
            type="button"
            onClick={() => handleSectionChange('cuadro')}
            className={`btn-interactive transition-colors whitespace-nowrap shrink-0 hover:text-white ${
              activeSection === 'cuadro' ? 'text-amber-400 underline underline-offset-8' : ''
            }`}
          >
            Cálculos 220V
          </button>
          <button
            type="button"
            onClick={() => setCalcModalOpen(true)}
            className="btn-interactive inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
          >
            <Calculator className="w-3.5 h-3.5" />
            Calculadora
          </button>
          <button
            type="button"
            onClick={() => setKeepModalOpen(true)}
            className="btn-interactive transition-colors whitespace-nowrap shrink-0 hover:text-white"
          >
            Notas Keep
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDarkMode((v) => !v)}
            className="btn-interactive inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-200 hover:bg-slate-800 transition-colors"
            title={darkMode ? 'Cambiar a modo claro' : 'Activar modo noche'}
            aria-label="Modo noche"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => downloadStandaloneLocalHtml(dimensions, roomType, lampId, kelvin)}
            className="btn-interactive inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Descargar Archivo Local</span>
            <span className="sm:hidden">Local</span>
          </button>
        </div>
      </header>

      {/* Active Project & Quick Mode Strip */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-slate-100 border-b border-slate-800 px-6 py-2.5"
      >
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-amber-300">create by mejia</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-slate-300 font-mono tabular-nums">
              Proyecto activo: {allBuildings.length} casa(s) · {calc.fixtureCount} luces int. · {exteriorLights.length} ext.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCalcModalOpen(true)}
              className="btn-interactive inline-flex items-center gap-1.5 rounded-md bg-amber-600/90 text-white px-2.5 py-1 text-xs font-semibold hover:bg-amber-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Calculator className="w-3.5 h-3.5" />
              Calc. Iluminación
            </button>

            <button
              type="button"
              onClick={() => handleSectionChange('esquema')}
              className={`btn-interactive inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'esquema'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <PencilRuler className="w-3.5 h-3.5" />
              Esquema Libre
            </button>

            <button
              type="button"
              onClick={() => {
                setExplore360(false);
                handleSectionChange('mundo_3d');
              }}
              className={`btn-interactive inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'mundo_3d'
                  ? 'bg-indigo-500 text-white'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Generar en 3D
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSection('mundo_3d');
                setExplore360((v) => !v);
              }}
              className={`btn-interactive inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                explore360
                  ? 'bg-amber-600 text-white'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              {explore360 ? 'Salir 360°' : 'Explorar 360°'}
            </button>
          </div>
        </div>
      </motion.div>

      {/* Mobile Section Tabs */}
      <div className="flex md:hidden items-center gap-1 px-4 pt-3">
        {(
          [
            { id: 'plano', label: 'Calculadora' },
            { id: 'esquema', label: 'Esquema' },
            { id: 'mundo_3d', label: 'Mundo 3D' },
            { id: 'cuadro', label: 'Cálculos' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleSectionChange(tab.id)}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md border ${
              activeSection === tab.id
                ? 'bg-slate-900 dark:bg-amber-600 text-white border-slate-900 dark:border-amber-600'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SECTION: ESQUEMA LIBRE (Line drawing + Multi-house + Enviar a Mundo 3D) */}
      {activeSection === 'esquema' ? (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-5 space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm"
          >
            <div>
              <h1 className="text-base font-bold text-slate-900 dark:text-white">
                Esquema Libre 2D — Editor CAD Ortogonal (ORTO 90°), Ambientes y Casas Múltiples
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Traza muros sobre la cuadrícula escalada en metros con modo ORTO 90°, Paso y Medida exacta (escribe un número + Enter o "Recortar y Fijar"), edita o agranda casas y presiona "Generar" al Mundo 3D.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
              <span>{allBuildings.length} edificación(es)</span>
              <span aria-hidden="true">·</span>
              <span>{calc.areaM2} m² totales</span>
              <span aria-hidden="true">·</span>
              <span>{calc.fixtureCount} luminarias</span>
            </div>
          </motion.div>

          <FreeSketchCanvas
            primaryBuilding={primaryBuilding}
            extraBuildings={extraBuildings}
            onUpdatePrimaryBuilding={syncPrimaryDraftsFromBuilding}
            onSetExtraBuildings={setExtraBuildings}
            onGenerateToWorld3D={() => {
              setExplore360(false);
              setActiveSection('mundo_3d');
            }}
          />
        </main>
      ) : activeSection === 'mundo_3d' ? (
        /* SECTION: DEDICATED MUNDO 3D DEL PROYECTO (Sección Luces, Mobiliario/Exteriores, Ir a Esquema, Modo Tarde) */
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-5 grid grid-cols-1 lg:grid-cols-[384px_1fr] gap-6 items-start">
          <motion.aside
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24 }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h1 className="text-base font-bold text-slate-900 dark:text-white">
                  Crear y Editar Proyecto 3D
                </h1>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Añade luces, camas, sillas y postes sobre suelo plano limpio. Haz clic en puertas para abrirlas.
                </p>
              </div>
            </div>

            {/* Direct Quick Action: Ir a esquema + Explorar + Modo Tarde */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSectionChange('esquema')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors"
              >
                <PencilRuler className="w-3.5 h-3.5" />
                Ir a esquema 2D
              </button>

              <button
                type="button"
                onClick={() => setAfternoonMode((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  afternoonMode
                    ? 'bg-amber-600 text-white hover:bg-amber-500'
                    : 'border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 hover:bg-amber-100'
                }`}
              >
                <Sunset className="w-3.5 h-3.5" />
                {afternoonMode ? 'Modo Tarde: ON' : 'Modo Tarde'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setExplore360((v) => !v)}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors shadow-sm ${
                explore360
                  ? 'bg-amber-700 text-white hover:bg-amber-800'
                  : 'bg-slate-900 dark:bg-indigo-600 text-white hover:bg-slate-800 dark:hover:bg-indigo-500'
              }`}
            >
              <Compass className="w-4 h-4" />
              {explore360 ? 'Salir de Explorar 360°' : 'Explorar Mundo 360°'}
            </button>

            <hr className="border-slate-100 dark:border-slate-800" />

            {/* 1. SECCIÓN DE LUCES (Lámparas, Focos, Luminarias, Faros) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-400">
                  1. Sección de Luces (Focos y Lámparas)
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {calc.fixtureCount + exteriorLights.length} activas
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {LAMP_CATALOG.filter((l) => !l.isIncandescent).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() =>
                      handleAddFixture(
                        Number((((fixtures.length % 3) - 1) * 0.85).toFixed(2)),
                        Number((Math.floor(fixtures.length / 3) * 0.6 - 0.3).toFixed(2)),
                        l.id
                      )
                    }
                    className="flex items-center gap-1.5 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/40 px-2.5 py-2 text-left text-xs font-medium text-slate-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="truncate">+ {l.shortLabel}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleAddExteriorLight('lampara_jardin')}
                  className="flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/40 px-2.5 py-2 text-left text-xs font-medium text-slate-900 dark:text-indigo-100 hover:bg-indigo-100 transition-colors"
                >
                  <Sun className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="truncate">+ Lámpara 15W</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddExteriorLight('faro')}
                  className="flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/40 px-2.5 py-2 text-left text-xs font-medium text-slate-900 dark:text-indigo-100 hover:bg-indigo-100 transition-colors"
                >
                  <Flashlight className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span className="truncate">+ Faro 50W</span>
                </button>
              </div>

              <div className="pt-0.5">
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Color / Kelvins de nuevas luces:
                </span>
                <div className="grid grid-cols-5 gap-1">
                  {KELVIN_OPTIONS.map((kOpt) => (
                    <button
                      key={kOpt.value}
                      type="button"
                      onClick={() => setExteriorKelvin(kOpt.value)}
                      className={`rounded-md border py-1 text-[11px] font-mono tabular-nums ${
                        exteriorKelvin === kOpt.value
                          ? 'border-amber-700 bg-amber-700 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {kOpt.value}K
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <hr className="border-slate-100 dark:border-slate-800" />

            {/* 2. MOBILIARIO Y EXTERIORES (Camas, Sillas, Mesas y Postes) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-400">
                  2. Mobiliario y Exteriores
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {furniture.length} muebles
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleAddFurniture('cama')}
                  className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-emerald-100 hover:bg-emerald-100 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <BedDouble className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    + Cama
                  </span>
                  <Plus className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleAddFurniture('silla')}
                  className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-emerald-100 hover:bg-emerald-100 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Armchair className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    + Silla
                  </span>
                  <Plus className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleAddFurniture('mesa')}
                  className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-emerald-100 hover:bg-emerald-100 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Table2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    + Mesa
                  </span>
                  <Plus className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleAddExteriorLight('poste_luz')}
                  className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-indigo-100 hover:bg-indigo-100 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <LampFloor className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                    + Poste 60W
                  </span>
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoFurnish}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  Amoblar rápido
                </button>
                {furniture.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFurniture([])}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    Vaciar muebles
                  </button>
                )}
              </div>

              {exteriorLights.length > 0 && (
                <div className="space-y-1 max-h-28 overflow-y-auto pt-1">
                  {exteriorLights.map((ext, idx) => {
                    const spec = getExteriorLightSpec(ext.type);
                    const isSel = ext.id === selectedExteriorId;
                    return (
                      <div
                        key={ext.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1 text-xs ${
                          isSel
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFixtureId(null);
                            setSelectedExteriorId(isSel ? null : ext.id);
                          }}
                          className="text-left flex-1 truncate font-medium text-slate-800 dark:text-slate-200"
                        >
                          #{idx + 1} · {spec.shortLabel} ({ext.kelvin}K)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveExteriorLight(ext.id)}
                          className="p-0.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <hr className="border-slate-100 dark:border-slate-800" />

            {/* House Colors */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                Colores vibrantes de Casa Principal
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {WALL_COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={`Pared: ${c.label}`}
                    onClick={() =>
                      setPrimaryBuilding((prev) => ({
                        ...prev,
                        visualStyle: { ...prev.visualStyle, wallColor: c.hex },
                      }))
                    }
                    className={`w-6 h-6 rounded-md border transition-transform ${
                      visualStyle.wallColor === c.hex
                        ? 'border-slate-900 dark:border-white scale-110 ring-2 ring-amber-500/40'
                        : 'border-slate-300 dark:border-slate-600 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
                {FLOOR_COLOR_OPTIONS.map((f) => (
                  <button
                    key={f.hex}
                    type="button"
                    title={`Piso: ${f.label}`}
                    onClick={() =>
                      setPrimaryBuilding((prev) => ({
                        ...prev,
                        visualStyle: { ...prev.visualStyle, floorColor: f.hex },
                      }))
                    }
                    className={`w-6 h-6 rounded-full border transition-transform ${
                      visualStyle.floorColor === f.hex
                        ? 'border-slate-900 dark:border-white scale-110 ring-2 ring-indigo-500/40'
                        : 'border-slate-300 dark:border-slate-600 hover:scale-105'
                    }`}
                    style={{ backgroundColor: f.hex }}
                  />
                ))}
              </div>
            </div>
          </motion.aside>

          {/* Right Extended 3D World Viewport + Exterior Load KPIs */}
          <section className="space-y-4 min-w-0">
            <div className="h-[560px] lg:h-[620px]">
              <RoomViewport3D
                buildings={allBuildings}
                primaryBuildingId={primaryBuilding.id}
                furniture={furniture}
                exteriorLights={exteriorLights}
                lightsOn={lightsOn}
                extendedWorld={true}
                afternoonMode={afternoonMode}
                explore360={explore360}
                selectedFixtureId={selectedFixtureId}
                selectedExteriorId={selectedExteriorId}
                onToggleAfternoonMode={() => setAfternoonMode((v) => !v)}
                onToggleExplore360={setExplore360}
                onToggleLights={() => setLightsOn((v) => !v)}
                onAddFixture={(x, z) => handleAddFixture(x, z)}
                onRemoveFixture={handleRemoveFixture}
                onSelectFixture={setSelectedFixtureId}
                onAddFurniture={(t, x, z) => handleAddFurniture(t, x, z)}
                onRotateFurniture={handleRotateFurniture}
                onAddExteriorLight={(type, x, z) => handleAddExteriorLight(type, x, z)}
                onRemoveExteriorLight={handleRemoveExteriorLight}
                onSelectExteriorLight={setSelectedExteriorId}
              />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm">
                <div className="text-xs text-slate-500 dark:text-slate-400">Casas en proyecto</div>
                <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {allBuildings.length} u ({calc.areaM2} m²)
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm">
                <div className="text-xs text-slate-500 dark:text-slate-400">Luces interiores</div>
                <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {calc.fixtureCount} u ({calc.interiorWatts} W)
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm">
                <div className="text-xs text-slate-500 dark:text-slate-400">Postes / Faros / Lámparas</div>
                <div className="mt-1 text-xl font-bold font-mono tabular-nums text-indigo-800 dark:text-indigo-300">
                  {calc.exteriorCount} u ({calc.exteriorWatts} W)
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm">
                <div className="text-xs text-slate-500 dark:text-slate-400">Carga total 220 V</div>
                <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {calc.totalWatts} W · {calc.currentAmps220V} A
                </div>
              </div>
            </div>
          </section>
        </main>
      ) : (
        /* SECTION: CALCULADORA DE LUMINARIAS (PLANO 3D) & CÁLCULOS ELÉCTRICOS */
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-5 grid grid-cols-1 lg:grid-cols-[376px_1fr] gap-6 items-start">
          {/* Left Parameter Rail */}
          <motion.aside
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-sm"
          >
            <div>
              <h1 className="text-base font-semibold text-slate-900 dark:text-white">
                {activeSection === 'cuadro'
                  ? 'Parámetros de Cálculo Eléctrico'
                  : 'Calculadora de Luminarias'}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {activeSection === 'cuadro'
                  ? 'Ajusta la longitud de circuito, calibre NH-80 y carga para verificar caída de tensión.'
                  : 'Edita medidas libres (desde 1 m), forma y ambiente según normas del Perú.'}
              </p>
            </div>

            {activeSection === 'cuadro' && (
              <div className="space-y-3 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Longitud del circuito desde tablero (m)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="200"
                    value={circuitLengthM}
                    onChange={(e) =>
                      setCircuitLengthM(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Calibre del conductor (NH-80 Cobre)
                  </label>
                  <select
                    value={cableSectionMm2}
                    onChange={(e) => setCableSectionMm2(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  >
                    {CABLE_GAUGE_OPTIONS.map((g) => (
                      <option key={g.mm2} value={g.mm2}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Room Shape Selector */}
            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Forma del ambiente o casa
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: 'cuadrada', label: 'Cuadrada' },
                    { id: 'rectangular', label: 'Rectangular' },
                    { id: 'forma_l', label: 'En forma de L' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleShapeChange(opt.id)}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      dimensions.shape === opt.id
                        ? 'bg-slate-900 dark:bg-amber-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Metros Presets */}
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Medidas rápidas
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_ROOM_PRESETS.map((preset) => {
                  const isActive =
                    dimensions.shape === preset.shape &&
                    dimensions.lengthM === preset.lengthM &&
                    dimensions.widthM === preset.widthM;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handlePresetSelect(preset)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-amber-700 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Free, clearable Dimensions Inputs */}
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="input-length"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  {dimensions.shape === 'cuadrada' ? 'Lado (m)' : 'Largo (m)'}
                </label>
                <input
                  id="input-length"
                  type="text"
                  inputMode="decimal"
                  placeholder="Ej. 1"
                  value={lengthDraft}
                  onChange={(e) => handleLengthChange(e.target.value)}
                  onBlur={() => {
                    if (parseDecimalDraft(lengthDraft) === null) {
                      setLengthDraft(String(dimensions.lengthM));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-amber-700 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="input-width"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Ancho (m)
                </label>
                <input
                  id="input-width"
                  type="text"
                  inputMode="decimal"
                  placeholder="Ej. 1"
                  disabled={dimensions.shape === 'cuadrada'}
                  value={dimensions.shape === 'cuadrada' ? lengthDraft : widthDraft}
                  onChange={(e) => handleWidthChange(e.target.value)}
                  onBlur={() => {
                    if (parseDecimalDraft(widthDraft) === null) {
                      setWidthDraft(String(dimensions.widthM));
                    }
                  }}
                  className={`w-full rounded-lg border px-2.5 py-2 text-sm font-mono tabular-nums focus:outline-none ${
                    dimensions.shape === 'cuadrada'
                      ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-500 cursor-not-allowed'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:border-amber-700'
                  }`}
                />
              </div>

              <div>
                <label
                  htmlFor="input-height"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Altura (m)
                </label>
                <input
                  id="input-height"
                  type="text"
                  inputMode="decimal"
                  placeholder="Ej. 2.6"
                  value={heightDraft}
                  onChange={(e) => handleHeightChange(e.target.value)}
                  onBlur={() => {
                    if (parseDecimalDraft(heightDraft) === null) {
                      setHeightDraft(String(dimensions.heightM));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-amber-700 focus:outline-none"
                />
              </div>
            </div>

            {dimensions.shape === 'forma_l' && (
              <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 p-3">
                <div>
                  <label
                    htmlFor="input-arm-length"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Ala vertical (m)
                  </label>
                  <input
                    id="input-arm-length"
                    type="text"
                    inputMode="decimal"
                    placeholder="Ej. 2"
                    value={armLengthDraft}
                    onChange={(e) => handleArmLengthChange(e.target.value)}
                    onBlur={() => {
                      if (parseDecimalDraft(armLengthDraft) === null) {
                        setArmLengthDraft(String(dimensions.armLengthM));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="input-arm-width"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Ala superior (m)
                  </label>
                  <input
                    id="input-arm-width"
                    type="text"
                    inputMode="decimal"
                    placeholder="Ej. 1.5"
                    value={armWidthDraft}
                    onChange={(e) => handleArmWidthChange(e.target.value)}
                    onBlur={() => {
                      if (parseDecimalDraft(armWidthDraft) === null) {
                        setArmWidthDraft(String(dimensions.armWidthM));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-amber-700 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* 3D Colors + Quick Furnish */}
            <div className="space-y-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Colores 3D de paredes y piso
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Casa + Puerta
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {WALL_COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={`Pared: ${c.label}`}
                    onClick={() =>
                      setPrimaryBuilding((prev) => ({
                        ...prev,
                        visualStyle: { ...prev.visualStyle, wallColor: c.hex },
                      }))
                    }
                    className={`w-6 h-6 rounded-md border transition-transform ${
                      visualStyle.wallColor === c.hex
                        ? 'border-slate-900 dark:border-white scale-110 ring-2 ring-amber-500/40'
                        : 'border-slate-300 dark:border-slate-600 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
                {FLOOR_COLOR_OPTIONS.map((f) => (
                  <button
                    key={f.hex}
                    type="button"
                    title={`Piso: ${f.label}`}
                    onClick={() =>
                      setPrimaryBuilding((prev) => ({
                        ...prev,
                        visualStyle: { ...prev.visualStyle, floorColor: f.hex },
                      }))
                    }
                    className={`w-6 h-6 rounded-full border transition-transform ${
                      visualStyle.floorColor === f.hex
                        ? 'border-slate-900 dark:border-white scale-110 ring-2 ring-indigo-500/40'
                        : 'border-slate-300 dark:border-slate-600 hover:scale-105'
                    }`}
                    style={{ backgroundColor: f.hex }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleAutoFurnish}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <BedDouble className="w-3.5 h-3.5 text-emerald-600" />
                  Amoblar (Cama + Mesa)
                </button>
                {furniture.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFurniture([])}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 transition-colors whitespace-nowrap"
                    title="Quitar muebles"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Vaciar ({furniture.length})
                  </button>
                )}
              </div>
            </div>

            <hr className="border-slate-100 dark:border-slate-800" />

            {/* Room Type */}
            <div>
              <label
                htmlFor="select-room"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Tipo de habitación (RNE EM.010)
              </label>
              <select
                id="select-room"
                value={roomType}
                onChange={(e) => handleRoomTypeChange(e.target.value as RoomTypeId)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-amber-700 focus:outline-none"
              >
                {PERU_ROOM_TYPES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label} ({r.targetLux} lx)
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {roomSpec.normaRef} · {roomSpec.description}
              </p>
            </div>

            {/* Lamp Type */}
            <div>
              <label
                htmlFor="select-lamp"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Tipo de foco o luminaria (Catálogo normativo Perú)
              </label>
              <select
                id="select-lamp"
                value={lampId}
                onChange={(e) =>
                  setPrimaryBuilding((prev) => ({
                    ...prev,
                    lampId: e.target.value as LampTypeId,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-amber-700 focus:outline-none"
              >
                {LAMP_CATALOG.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label} — {l.lumens} lm ({l.recommendedLuxRange})
                  </option>
                ))}
              </select>
              <div className="mt-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 p-2.5 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums">
                  <span className="font-semibold text-amber-800 dark:text-amber-400">
                    {lampSpec.watts} W · {lampSpec.lumens} lm · {lampSpec.efficacyLmPerW} lm/W
                  </span>
                  <span>
                    {lampSpec.ipRating} · Lux: {lampSpec.recommendedLuxRange}
                  </span>
                </div>
                <div>
                  <span className="font-semibold">Uso sugerido:</span> {lampSpec.recommendedRooms}
                </div>
                <div className="opacity-90">{lampSpec.note}</div>
              </div>
            </div>

            {/* Kelvin Selector */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Temperatura de color (Kelvins)
                </span>
                <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                  {kelvinCategoryLabel(kelvin)}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {KELVIN_OPTIONS.map((kOpt) => {
                  const selected = kelvin === kOpt.value;
                  return (
                    <button
                      key={kOpt.value}
                      type="button"
                      onClick={() => {
                        setPrimaryBuilding((prev) => ({
                          ...prev,
                          kelvin: kOpt.value,
                          fixtures: prev.fixtures.map((f) => ({
                            ...f,
                            kelvin: kOpt.value,
                          })),
                        }));
                      }}
                      className={`flex flex-col items-center justify-center rounded-lg border py-2 px-1 text-[11px] font-mono tabular-nums transition-colors ${
                        selected
                          ? 'border-slate-900 dark:border-amber-500 bg-slate-900 dark:bg-amber-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                      title={kOpt.label}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-slate-300 mb-1"
                        style={{ backgroundColor: kOpt.hex }}
                      />
                      {kOpt.value}K
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1 space-y-2">
              <button
                type="button"
                onClick={() => handleGenerate()}
                className="btn-interactive w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 transition-colors shadow-sm"
              >
                <Lightbulb className="w-4 h-4" />
                Generar Iluminación
              </button>

              <button
                type="button"
                onClick={() => setKeepModalOpen(true)}
                className="btn-interactive w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <NotebookPen className="w-3.5 h-3.5" />
                Guardar en Google Keep / Notas
              </button>
            </div>
          </motion.aside>

          {/* Right Primary Viewport & Electrical Summary */}
          <section className="space-y-5 min-w-0">
            {activeSection === 'plano' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="h-[520px] lg:h-[560px]"
              >
                <RoomViewport3D
                  buildings={allBuildings}
                  primaryBuildingId={primaryBuilding.id}
                  furniture={furniture}
                  exteriorLights={exteriorLights}
                  lightsOn={lightsOn}
                  extendedWorld={false}
                  afternoonMode={afternoonMode}
                  explore360={explore360}
                  selectedFixtureId={selectedFixtureId}
                  selectedExteriorId={selectedExteriorId}
                  onToggleAfternoonMode={() => setAfternoonMode((v) => !v)}
                  onToggleExplore360={setExplore360}
                  onToggleLights={() => setLightsOn((v) => !v)}
                  onAddFixture={(x, z) => handleAddFixture(x, z)}
                  onRemoveFixture={handleRemoveFixture}
                  onSelectFixture={setSelectedFixtureId}
                  onAddFurniture={(t, x, z) => handleAddFurniture(t, x, z)}
                  onRotateFurniture={handleRotateFurniture}
                  onAddExteriorLight={(type, x, z) => handleAddExteriorLight(type, x, z)}
                  onRemoveExteriorLight={handleRemoveExteriorLight}
                  onSelectExteriorLight={setSelectedExteriorId}
                />
              </motion.div>
            )}

            {/* 4-Column KPI Summary Strip */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-2 md:grid-cols-4 gap-3.5"
            >
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
                <div className="text-xs text-slate-500 dark:text-slate-400">Luminarias en plano</div>
                <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {calc.fixtureCount} u
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {allBuildings.length > 1
                    ? `${allBuildings.length} casas · ${kelvin} K`
                    : dimensions.shape === 'forma_l'
                    ? `Forma en L · ${kelvin} K`
                    : `Grilla ${calc.gridCols} × ${calc.gridRows} · ${kelvin} K`}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
                <div className="text-xs text-slate-500 dark:text-slate-400">Iluminancia lograda</div>
                <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {calc.achievedLux} lx
                </div>
                <div
                  className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${
                    calc.meetsRNE
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-800 dark:text-amber-400'
                  }`}
                >
                  {calc.meetsRNE ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      Cumple RNE (mín. {calc.minLuxRNE} lx)
                    </>
                  ) : (
                    <>
                      <TriangleAlert className="w-3.5 h-3.5 shrink-0" />
                      Falta (mín. {calc.minLuxRNE} lx)
                    </>
                  )}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
                <div className="text-xs text-slate-500 dark:text-slate-400">Carga y corriente 220 V</div>
                <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {calc.totalWatts} W
                </div>
                <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {calc.currentAmps220V} A · Caída {calc.voltageDropPercent}%
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
                <div className="text-xs text-slate-500 dark:text-slate-400">Protección CNE Perú</div>
                <div className="mt-1.5 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-tight">
                  {calc.recommendedBreaker}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                  NH-80 {calc.cableSectionMm2} mm²
                </div>
              </div>
            </motion.div>

            {/* Detailed Electrical & Peruvian Norm Section */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {detailTab === 'norma' ? (
                    <SlidersHorizontal className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                  ) : (
                    <Zap className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  )}
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {detailTab === 'norma'
                      ? 'Verificación Normativa RNE EM.010 y CNE Utilización (Perú)'
                      : 'Cálculos Eléctricos, Caída de Tensión y Calibres (220 V)'}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
                    <button
                      type="button"
                      onClick={() => setDetailTab('electrico')}
                      className={`px-2.5 py-1 rounded-md font-medium ${
                        detailTab === 'electrico'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Cálculos 220V
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab('norma')}
                      className={`px-2.5 py-1 rounded-md font-medium ${
                        detailTab === 'norma'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Norma Perú
                    </button>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums hidden sm:inline">
                    {calc.voltageSpec}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">Área / Perímetro</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                      {calc.areaM2} m² · {calc.perimeterM} m
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">Flujo luminoso instalado</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                      {calc.installedLumensTotal} lm (req. {calc.requiredLumensTotal} lm)
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">Caída de tensión (ΔV)</dt>
                    <dd
                      className={`font-mono tabular-nums font-semibold ${
                        calc.meetsVoltageDropCNE
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {calc.voltageDropV} V ({calc.voltageDropPercent}%) · {calc.circuitLengthM} m
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">Temperatura de color</dt>
                    <dd className="font-medium text-slate-900 dark:text-white inline-flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full border border-slate-300"
                        style={{ backgroundColor: kelvinToHex(kelvin) }}
                      />
                      <span className="font-mono tabular-nums">{kelvin} K</span>
                      <span className="text-slate-500 dark:text-slate-400 text-xs">
                        ({kelvinCategoryLabel(kelvin)})
                      </span>
                    </dd>
                  </div>
                </dl>

                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">Conductor recomendado</dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-white text-right">
                      {calc.recommendedCable}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">Interruptor Diferencial</dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-white text-right">
                      {calc.recommendedDifferential}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">Potencia aparente / Corriente</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                      {calc.apparentPowerVA} VA · {calc.currentAmps220V} A
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-1 border-b border-slate-100 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">Consumo est. (5h/día)</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                      {calc.estimatedMonthlyKWh} kWh/mes (~S/ {calc.estimatedMonthlySoles})
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Interactive List of Installed Luminaires */}
              {fixtures.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Luminarias en {primaryBuilding.name} (haz clic para ver ficha en 3D):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {fixtures.map((f, idx) => {
                      const isSel = f.id === selectedFixtureId;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setSelectedExteriorId(null);
                            setSelectedFixtureId(isSel ? null : f.id);
                            setActiveSection('plano');
                          }}
                          className={`rounded-md border px-2.5 py-1 text-xs font-mono tabular-nums transition-colors ${
                            isSel
                              ? 'border-amber-700 bg-amber-700 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          #{idx + 1} · {f.watts}W · {f.kelvin}K
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Normative Observations */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                {calc.normaObservations.map((obs, i) => (
                  <p key={i} className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    • {obs}
                  </p>
                ))}
                {detailTab === 'norma' && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    • Referencia {getRoomAreaAndPerimeter(dimensions, primaryBuilding.customPolygonXZ, primaryBuilding.isOpenPath).areaM2} m² ({roomSpec.normaRef}). Cada circuito derivado de alumbrado en 220 V ~ 60 Hz requiere puesta a tierra.
                  </p>
                )}
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Footer with MECANOS ELECTRIC SAC, Privacy Links & Creator Contact Info */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4 text-xs text-slate-600 dark:text-slate-400">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900 dark:text-white">
              MECANOS ELECTRIC SAC
            </span>
            <span aria-hidden="true">·</span>
            <span>create by mejia</span>
            <span aria-hidden="true">·</span>
            <span>Perú RNE EM.010 / CNE Utilización</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setPrivacyTab('privacidad')}
              className="hover:text-amber-700 dark:hover:text-amber-400 hover:underline whitespace-nowrap"
            >
              Política de Privacidad
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setPrivacyTab('cookies')}
              className="hover:text-amber-700 dark:hover:text-amber-400 hover:underline whitespace-nowrap"
            >
              Cookies
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setPrivacyTab('arco')}
              className="hover:text-amber-700 dark:hover:text-amber-400 hover:underline whitespace-nowrap"
            >
              Derechos ARCO / Reclamos
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setPrivacyTab('configurar')}
              className="hover:text-amber-700 dark:hover:text-amber-400 hover:underline whitespace-nowrap"
            >
              Configurar Privacidad
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-medium text-slate-700 dark:text-slate-300">
            <a
              href="mailto:anibalmejiacastillo07@gmail.com"
              className="inline-flex items-center gap-1.5 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              Correo: anibalmejiacastillo07@gmail.com
            </a>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span>TikTok: @anibalote7</span>
          </div>
        </div>
      </footer>

      {/* Google Keep & Local Notes Modal */}
      <KeepNotesModal
        isOpen={keepModalOpen}
        onClose={() => setKeepModalOpen(false)}
        draftNote={draftNote}
      />

      {/* Floating Photometric & Lighting Calculator Overlay Modal */}
      <LuminaireCalculatorModal
        isOpen={calcModalOpen}
        onClose={() => setCalcModalOpen(false)}
        defaultAreaM2={calc.areaM2}
        defaultRoomType={roomType}
        defaultLampId={lampId}
      />

      {/* Privacy & Local Storage Consent Banner + Policy / Cookies / ARCO Modal */}
      <PrivacyConsent
        externalOpenTab={privacyTab}
        onCloseExternalTab={() => setPrivacyTab(null)}
      />
    </div>
  );
}
