import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lightbulb,
  NotebookPen,
  SlidersHorizontal,
  TriangleAlert,
  Zap,
} from 'lucide-react';
import { KeepNotesModal } from './components/KeepNotesModal';
import { RoomViewport3D } from './components/RoomViewport3D';
import { downloadStandaloneLocalHtml, formatCalculationNoteText } from './utils/localHtmlExporter';
import {
  evaluateElectricalCalculation,
  generateOptimalFixtures,
  getLampSpec,
  getRoomSpec,
  KELVIN_OPTIONS,
  kelvinCategoryLabel,
  kelvinToHex,
  LAMP_CATALOG,
  LampTypeId,
  LightFixtureNode,
  PERU_ROOM_TYPES,
  RoomDimensions,
  RoomTypeId,
} from './utils/peruLightingCalc';

type ActiveSection = 'plano' | 'cuadro' | 'norma';

const QUICK_ROOM_PRESETS: Array<{ label: string; lengthM: number; widthM: number }> = [
  { label: '2×2 m (4 m²)', lengthM: 2, widthM: 2 },
  { label: '3×3 m (9 m²)', lengthM: 3, widthM: 3 },
  { label: '3×4 m (12 m²)', lengthM: 3, widthM: 4 },
  { label: '4×4 m (16 m²)', lengthM: 4, widthM: 4 },
  { label: '4×5 m (20 m²)', lengthM: 4, widthM: 5 },
];

export default function App() {
  const [dimensions, setDimensions] = useState<RoomDimensions>({
    lengthM: 4,
    widthM: 3,
    heightM: 2.6,
  });
  const [roomType, setRoomType] = useState<RoomTypeId>('sala');
  const [lampId, setLampId] = useState<LampTypeId>('panel_led');
  const [kelvin, setKelvin] = useState<number>(3000);
  const [lightsOn, setLightsOn] = useState<boolean>(true);
  const [activeSection, setActiveSection] = useState<ActiveSection>('plano');
  const [keepModalOpen, setKeepModalOpen] = useState<boolean>(false);

  const initialGeneration = useMemo(
    () => generateOptimalFixtures({ lengthM: 4, widthM: 3, heightM: 2.6 }, 'sala', 'panel_led', 3000),
    []
  );

  const [fixtures, setFixtures] = useState<LightFixtureNode[]>(initialGeneration.fixtures);
  const [gridShape, setGridShape] = useState<{ cols: number; rows: number }>({
    cols: initialGeneration.gridCols,
    rows: initialGeneration.gridRows,
  });

  const handleRoomTypeChange = (nextType: RoomTypeId) => {
    setRoomType(nextType);
    const spec = getRoomSpec(nextType);
    setKelvin(spec.recommendedKelvin);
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

    const generated = generateOptimalFixtures(d, r, l, k);
    setFixtures(generated.fixtures);
    setGridShape({ cols: generated.gridCols, rows: generated.gridRows });
    setLightsOn(true);
  };

  const handlePresetSelect = (lengthM: number, widthM: number) => {
    const nextDims = { ...dimensions, lengthM, widthM };
    setDimensions(nextDims);
    handleGenerate(nextDims);
  };

  const handleAddFixture = (x: number, z: number) => {
    const spec = getLampSpec(lampId);
    const nextFixture: LightFixtureNode = {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x,
      z,
      lampId,
      kelvin,
      watts: spec.watts,
      lumens: spec.lumens,
    };
    setFixtures((prev) => [...prev, nextFixture]);
  };

  const handleRemoveFixture = (id: string) => {
    setFixtures((prev) => prev.filter((f) => f.id !== id));
  };

  const calc = useMemo(
    () =>
      evaluateElectricalCalculation(
        dimensions,
        roomType,
        fixtures,
        gridShape.cols,
        gridShape.rows
      ),
    [dimensions, roomType, fixtures, gridShape]
  );

  const roomSpec = getRoomSpec(roomType);
  const lampSpec = getLampSpec(lampId);

  const draftNote = useMemo(
    () => formatCalculationNoteText(dimensions, roomType, lampId, kelvin, calc, fixtures),
    [dimensions, roomType, lampId, kelvin, calc, fixtures]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveSection('plano');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Lumex Perú
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setActiveSection('plano')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 ${
              activeSection === 'plano' ? 'text-slate-900 underline underline-offset-8' : ''
            }`}
          >
            Plano 3D
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('cuadro')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 ${
              activeSection === 'cuadro' ? 'text-slate-900 underline underline-offset-8' : ''
            }`}
          >
            Cuadro Eléctrico
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('norma')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 ${
              activeSection === 'norma' ? 'text-slate-900 underline underline-offset-8' : ''
            }`}
          >
            Norma Perú
          </button>
          <button
            type="button"
            onClick={() => setKeepModalOpen(true)}
            className="transition-colors whitespace-nowrap shrink-0 hover:text-slate-900"
          >
            Notas Keep
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => downloadStandaloneLocalHtml(dimensions, roomType, lampId, kelvin)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar Archivo Local
          </button>
        </div>
      </header>

      {/* Main Architectural Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 py-5 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
        {/* Left Parameter Rail */}
        <aside className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h1 className="text-base font-semibold text-slate-900">
              Medidas y Parámetros
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Elige los metros de la habitación y genera la iluminación según normas del Perú.
            </p>
          </div>

          {/* Quick Metros Presets */}
          <div>
            <span className="block text-xs font-medium text-slate-600 mb-2">
              Medidas rápidas
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ROOM_PRESETS.map((preset) => {
                const isActive =
                  dimensions.lengthM === preset.lengthM &&
                  dimensions.widthM === preset.widthM;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handlePresetSelect(preset.lengthM, preset.widthM)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dimensions Inputs */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="input-length"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Largo (m)
              </label>
              <input
                id="input-length"
                type="number"
                min={1}
                max={20}
                step={0.5}
                value={dimensions.lengthM}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                  setDimensions((d) => ({ ...d, lengthM: val }));
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="input-width"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Ancho (m)
              </label>
              <input
                id="input-width"
                type="number"
                min={1}
                max={20}
                step={0.5}
                value={dimensions.widthM}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                  setDimensions((d) => ({ ...d, widthM: val }));
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="input-height"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Altura (m)
              </label>
              <input
                id="input-height"
                type="number"
                min={2.1}
                max={6}
                step={0.1}
                value={dimensions.heightM}
                onChange={(e) => {
                  const val = Math.max(2.1, Math.min(6, Number(e.target.value) || 2.6));
                  setDimensions((d) => ({ ...d, heightM: val }));
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Room Type (RNE EM.010) */}
          <div>
            <label
              htmlFor="select-room"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Tipo de habitación (RNE EM.010)
            </label>
            <select
              id="select-room"
              value={roomType}
              onChange={(e) => handleRoomTypeChange(e.target.value as RoomTypeId)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {PERU_ROOM_TYPES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label} ({r.targetLux} lx)
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              {roomSpec.normaRef} · {roomSpec.description}
            </p>
          </div>

          {/* Lamp Type */}
          <div>
            <label
              htmlFor="select-lamp"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Tipo de foco o luminaria
            </label>
            <select
              id="select-lamp"
              value={lampId}
              onChange={(e) => setLampId(e.target.value as LampTypeId)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {LAMP_CATALOG.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label} — {l.lumens} lm
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">{lampSpec.note}</p>
          </div>

          {/* Kelvin Temperature Selector */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="select-kelvin" className="font-medium text-slate-700">
                Temperatura de color (Kelvins)
              </label>
              <span className="font-mono text-slate-600 tabular-nums">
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
                      setKelvin(kOpt.value);
                      setFixtures((prev) =>
                        prev.map((f) => ({ ...f, kelvin: kOpt.value }))
                      );
                    }}
                    className={`flex flex-col items-center justify-center rounded-lg border py-2 px-1 text-[11px] font-mono tabular-nums transition-colors ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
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

          {/* Primary Generate Button */}
          <div className="pt-1 space-y-2.5">
            <button
              type="button"
              onClick={() => handleGenerate()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-800 transition-colors"
            >
              <Lightbulb className="w-4 h-4" />
              Generar Iluminación
            </button>

            <button
              type="button"
              onClick={() => setKeepModalOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <NotebookPen className="w-3.5 h-3.5" />
              Guardar en Google Keep / Notas
            </button>
          </div>
        </aside>

        {/* Right Primary Viewport & Electrical Summary */}
        <section className="space-y-5 min-w-0">
          {/* Mobile Section Switcher */}
          <div className="flex md:hidden items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveSection('plano')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                activeSection === 'plano' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Plano 3D
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('cuadro')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                activeSection === 'cuadro' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Cuadro 220V
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('norma')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md ${
                activeSection === 'norma' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Norma Perú
            </button>
          </div>

          {/* 3D Architectural Floorplan Viewport */}
          {activeSection === 'plano' && (
            <div className="h-[490px] lg:h-[520px]">
              <RoomViewport3D
                dimensions={dimensions}
                fixtures={fixtures}
                activeLampId={lampId}
                activeKelvin={kelvin}
                lightsOn={lightsOn}
                onToggleLights={() => setLightsOn((v) => !v)}
                onAddFixture={handleAddFixture}
                onRemoveFixture={handleRemoveFixture}
              />
            </div>
          )}

          {/* 4-Column KPI Summary Strip (Consistent single-level elevation, tabular-nums) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Luminarias en plano</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {calc.fixtureCount} u
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                Grilla {calc.gridCols} × {calc.gridRows} · {kelvin} K
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Iluminancia lograda</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {calc.achievedLux} lx
              </div>
              <div
                className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${
                  calc.meetsRNE ? 'text-emerald-700' : 'text-amber-800'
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

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Carga y corriente 220 V</div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {calc.totalWatts} W
              </div>
              <div className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                {calc.currentAmps220V} A · {calc.powerDensityWPerM2} W/m²
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Protección CNE Perú</div>
              <div className="mt-1.5 text-base font-bold font-mono tabular-nums text-slate-900 leading-tight">
                {calc.recommendedBreaker}
              </div>
              <div className="mt-1 text-xs text-slate-500 truncate">
                Cable NH-80 2.5 mm²
              </div>
            </div>
          </div>

          {/* Detailed Electrical & Peruvian Norm Section */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {activeSection === 'norma' ? (
                  <SlidersHorizontal className="w-4 h-4 text-slate-700" />
                ) : (
                  <Zap className="w-4 h-4 text-amber-700" />
                )}
                <h2 className="text-base font-semibold text-slate-900">
                  {activeSection === 'norma'
                    ? 'Verificación Normativa RNE EM.010 y CNE Utilización (Perú)'
                    : 'Detalle Eléctrico del Circuito Derivado de Alumbrado'}
                </h2>
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                {calc.voltageSpec}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Área / Perímetro</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {calc.areaM2} m² · {calc.perimeterM} m
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Flujo luminoso instalado</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {calc.installedLumensTotal} lm (req. {calc.requiredLumensTotal} lm)
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Índice de local (K) / CU</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    K = {calc.roomIndexK} · CU = {calc.utilizationFactor} · FM = {calc.maintenanceFactor}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Temperatura de color</dt>
                  <dd className="font-medium text-slate-900 inline-flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full border border-slate-300"
                      style={{ backgroundColor: kelvinToHex(kelvin) }}
                    />
                    <span className="font-mono tabular-nums">{kelvin} K</span>
                    <span className="text-slate-500 text-xs">
                      ({kelvinCategoryLabel(kelvin)})
                    </span>
                  </dd>
                </div>
              </dl>

              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Conductor recomendado</dt>
                  <dd className="font-mono font-medium text-slate-900 text-right">
                    {calc.recommendedCable}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Interruptor Diferencial</dt>
                  <dd className="font-mono font-medium text-slate-900 text-right">
                    {calc.recommendedDifferential}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Potencia aparente / Corriente</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {calc.apparentPowerVA} VA · {calc.currentAmps220V} A
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">Consumo est. (5h/día)</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {calc.estimatedMonthlyKWh} kWh/mes (~S/ {calc.estimatedMonthlySoles})
                  </dd>
                </div>
              </dl>
            </div>

            {/* Normative Observations */}
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              {calc.normaObservations.map((obs, i) => (
                <p key={i} className="text-xs text-slate-600 leading-relaxed">
                  • {obs}
                </p>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Google Keep & Local Notes Modal */}
      <KeepNotesModal
        isOpen={keepModalOpen}
        onClose={() => setKeepModalOpen(false)}
        draftNote={draftNote}
      />
    </div>
  );
}
