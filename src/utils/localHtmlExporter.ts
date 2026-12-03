import {
  ElectricalCalculationResult,
  getLampSpec,
  getRoomSpec,
  kelvinCategoryLabel,
  LampTypeId,
  LightFixtureNode,
  normalizeDimensions,
  RoomDimensions,
  RoomTypeId,
} from './peruLightingCalc';

export function formatCalculationNoteText(
  dimensions: RoomDimensions,
  roomType: RoomTypeId,
  lampId: LampTypeId,
  kelvin: number,
  calc: ElectricalCalculationResult,
  fixtures: LightFixtureNode[]
): { title: string; body: string } {
  const norm = normalizeDimensions(dimensions);
  const roomSpec = getRoomSpec(roomType);
  const lampSpec = getLampSpec(lampId);

  const shapeLabel =
    norm.shape === 'cuadrada'
      ? 'Cuadrada'
      : norm.shape === 'forma_l'
      ? 'Forma en L'
      : 'Rectangular';

  const title = `Cálculo Eléctrico · ${roomSpec.label} (${shapeLabel} ${norm.lengthM}m × ${norm.widthM}m)`;

  const coordsList = fixtures
    .map(
      (f, idx) =>
        `  ${idx + 1}. (${(f.x + norm.lengthM / 2).toFixed(2)}m, ${(
          f.z +
          norm.widthM / 2
        ).toFixed(2)}m) — ${getLampSpec(f.lampId).shortLabel} · ${f.kelvin}K · ${
          f.watts
        }W`
    )
    .join('\n');

  const lWingLine =
    norm.shape === 'forma_l'
      ? `\n• Alas en L: Ala vertical ${norm.armLengthM} m · Ala superior ${norm.armWidthM} m`
      : '';

  const body = [
    `DIMENSIONES DEL PLANO (${shapeLabel.toUpperCase()})`,
    `• Largo × Ancho × Altura: ${norm.lengthM} m × ${norm.widthM} m × ${norm.heightM} m${lWingLine}`,
    `• Área: ${calc.areaM2} m² | Perímetro: ${calc.perimeterM} m`,
    ``,
    `ILUMINACIÓN GENERADA (RNE EM.010 PERÚ)`,
    `• Ambiente: ${roomSpec.label} (Mín. norma: ${calc.minLuxRNE} lx)`,
    `• Luminaria base: ${lampSpec.label}`,
    `• Temperatura de color: ${kelvin} K (${kelvinCategoryLabel(kelvin)})`,
    `• Cantidad total: ${calc.fixtureCount} luminaria(s)`,
    `• Flujo instalado: ${calc.installedLumensTotal} lm (Requerido: ${calc.requiredLumensTotal} lm)`,
    `• Iluminancia lograda: ${calc.achievedLux} lx — ${
      calc.meetsRNE ? 'CUMPLE RNE EM.010' : 'DÉFICIT LUMÍNICO'
    }`,
    ``,
    `CUADRO ELÉCTRICO (CNE UTILIZACIÓN · 220 V 60 Hz)`,
    `• Potencia total: ${calc.totalWatts} W (${calc.apparentPowerVA} VA)`,
    `• Corriente nominal (220V): ${calc.currentAmps220V} A`,
    `• Densidad de carga: ${calc.powerDensityWPerM2} W/m²`,
    `• Llave Termomagnética: ${calc.recommendedBreaker}`,
    `• Diferencial: ${calc.recommendedDifferential}`,
    `• Conductor: ${calc.recommendedCable}`,
    `• Consumo estimado (5h/día): ${calc.estimatedMonthlyKWh} kWh/mes (~S/ ${calc.estimatedMonthlySoles})`,
    ``,
    `UBICACIÓN EN PLANO (desde esquina sup. izq.):`,
    coordsList,
  ].join('\n');

  return { title, body };
}

/**
 * Generates a completely self-contained, single-file HTML calculator + interactive
 * floorplan (square, rectangular, or L-shape) that runs offline from file://.
 */
export function downloadStandaloneLocalHtml(
  dimensions: RoomDimensions,
  roomType: RoomTypeId,
  lampId: LampTypeId,
  kelvin: number
) {
  const norm = normalizeDimensions(dimensions);
  const htmlContent = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Lumex Perú Local — Calculadora Eléctrica 3D/Plano</title>
  <style>
    :root {
      --bg: #f7f8fa;
      --surface: #ffffff;
      --ink: #0f172a;
      --muted: #475569;
      --border: #e2e8f0;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.5;
    }
    header {
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 14px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    header h1 { margin: 0; font-size: 18px; font-weight: 700; }
    header span { font-size: 13px; color: var(--muted); }
    main {
      max-width: 1240px;
      margin: 24px auto;
      padding: 0 20px;
      display: grid;
      grid-template-columns: 360px 1fr;
      gap: 24px;
      align-items: start;
    }
    @media (max-width: 900px) {
      main { grid-template-columns: 1fr; }
    }
    .panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 20px;
    }
    .field { margin-bottom: 14px; }
    .field label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 5px;
      color: var(--ink);
    }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .row-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
    input, select {
      width: 100%;
      padding: 9px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 14px;
      background: #fff;
    }
    .btn {
      width: 100%;
      padding: 11px 16px;
      border: none;
      border-radius: 7px;
      background: #0f172a;
      color: #fff;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
    }
    .btn:hover { background: #1e293b; }
    .shapes { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; margin-bottom: 14px; }
    .shape-btn {
      padding: 7px 8px;
      border: 1px solid var(--border);
      border-radius: 6px;
      background: #f8fafc;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .shape-btn.active {
      background: #0f172a;
      color: #fff;
      border-color: #0f172a;
    }
    .canvas-wrap {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 18px;
    }
    canvas {
      width: 100%;
      height: 440px;
      display: block;
      background: #f1f5f9;
      border-radius: 8px;
      border: 1px solid var(--border);
      cursor: crosshair;
    }
    .metrics {
      margin-top: 18px;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
    }
    @media (max-width: 720px) {
      .metrics { grid-template-columns: repeat(2, 1fr); }
    }
    .metric {
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px;
      background: #fff;
    }
    .metric .k { font-size: 12px; color: var(--muted); }
    .metric .v { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 4px; }
    .norma-box {
      margin-top: 16px;
      padding: 14px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: #f8fafc;
      font-size: 13px;
    }
    .norma-box strong { display: block; margin-bottom: 6px; }
  </style>
</head>
<body>
  <header>
    <h1>MECANOS ELECTRIC SAC · create by mejia</h1>
    <span>RNE EM.010 & CNE Utilización · 220 V 60 Hz · Clic en el plano para agregar foco</span>
  </header>
  <main>
    <section class="panel">
      <div class="shapes">
        <button id="btn-cuad" class="shape-btn" onclick="setShape('cuadrada')">Cuadrada</button>
        <button id="btn-rect" class="shape-btn" onclick="setShape('rectangular')">Rectangular</button>
        <button id="btn-l" class="shape-btn" onclick="setShape('forma_l')">Forma en L</button>
      </div>
      <div class="row-3">
        <div class="field">
          <label for="len">Largo (m)</label>
          <input id="len" type="text" inputmode="decimal" value="${norm.lengthM}" />
        </div>
        <div class="field">
          <label for="wid">Ancho (m)</label>
          <input id="wid" type="text" inputmode="decimal" value="${norm.widthM}" />
        </div>
        <div class="field">
          <label for="hei">Altura (m)</label>
          <input id="hei" type="text" inputmode="decimal" value="${norm.heightM}" />
        </div>
      </div>
      <div id="l-fields" class="row-2" style="display:none;">
        <div class="field">
          <label for="armLen">Ala vertical (m)</label>
          <input id="armLen" type="text" inputmode="decimal" value="${norm.armLengthM}" />
        </div>
        <div class="field">
          <label for="armWid">Ala superior (m)</label>
          <input id="armWid" type="text" inputmode="decimal" value="${norm.armWidthM}" />
        </div>
      </div>
      <div class="field">
        <label for="room">Tipo de ambiente (Perú RNE)</label>
        <select id="room">
          <option value="dormitorio" ${roomType === 'dormitorio' ? 'selected' : ''}>Dormitorio (150 lx)</option>
          <option value="sala" ${roomType === 'sala' ? 'selected' : ''}>Sala / Comedor (150 lx)</option>
          <option value="cocina" ${roomType === 'cocina' ? 'selected' : ''}>Cocina (300 lx)</option>
          <option value="bano" ${roomType === 'bano' ? 'selected' : ''}>Baño (200 lx)</option>
          <option value="estudio" ${roomType === 'estudio' ? 'selected' : ''}>Estudio / Oficina (500 lx)</option>
          <option value="pasadizo" ${roomType === 'pasadizo' ? 'selected' : ''}>Pasadizo (100 lx)</option>
          <option value="comercio" ${roomType === 'comercio' ? 'selected' : ''}>Local Comercial (500 lx)</option>
          <option value="garaje" ${roomType === 'garaje' ? 'selected' : ''}>Garaje (100 lx)</option>
          <option value="patio" ${roomType === 'patio' ? 'selected' : ''}>Patio / Exterior (75 lx)</option>
        </select>
      </div>
      <div class="field">
        <label for="lamp">Tipo de luminaria</label>
        <select id="lamp">
          <option value="panel_led" ${lampId === 'panel_led' ? 'selected' : ''}>Panel LED 18W (1800 lm)</option>
          <option value="foco_led" ${lampId === 'foco_led' ? 'selected' : ''}>Foco Bulbo LED 12W (1140 lm)</option>
          <option value="tubo_led" ${lampId === 'tubo_led' ? 'selected' : ''}>Tubo LED T8 18W (1980 lm)</option>
          <option value="downlight_alta" ${lampId === 'downlight_alta' ? 'selected' : ''}>Downlight LED 24W (2640 lm)</option>
          <option value="aplique_pasillo" ${lampId === 'aplique_pasillo' ? 'selected' : ''}>Plafón LED 9W IP44 (850 lm)</option>
          <option value="hermetica_ip65" ${lampId === 'hermetica_ip65' ? 'selected' : ''}>Hermética IP65 36W (3960 lm)</option>
          <option value="campana_trabajo" ${lampId === 'campana_trabajo' ? 'selected' : ''}>Lineal Trabajo 40W (4800 lm)</option>
          <option value="incandescente" ${lampId === 'incandescente' ? 'selected' : ''}>Incandescente 60W (800 lm)</option>
        </select>
      </div>
      <div class="field">
        <label for="kelvin">Temperatura (Kelvins)</label>
        <select id="kelvin">
          <option value="2700" ${kelvin === 2700 ? 'selected' : ''}>2700 K · Cálida Suave</option>
          <option value="3000" ${kelvin === 3000 ? 'selected' : ''}>3000 K · Blanco Cálido</option>
          <option value="4000" ${kelvin === 4000 ? 'selected' : ''}>4000 K · Blanco Neutro</option>
          <option value="5000" ${kelvin === 5000 ? 'selected' : ''}>5000 K · Luz Día</option>
          <option value="6500" ${kelvin === 6500 ? 'selected' : ''}>6500 K · Blanco Frío</option>
        </select>
      </div>
      <button class="btn" onclick="generar()">Generar Iluminación</button>
    </section>

    <section class="canvas-wrap">
      <canvas id="planCanvas" width="840" height="440"></canvas>
      <div class="metrics" id="metrics"></div>
      <div class="norma-box" id="norma"></div>
    </section>
  </main>

  <script>
    const ROOMS = {
      dormitorio: { lux: 150, min: 100, name: 'Dormitorio' },
      sala: { lux: 150, min: 150, name: 'Sala / Comedor' },
      cocina: { lux: 300, min: 300, name: 'Cocina' },
      bano: { lux: 200, min: 150, name: 'Baño' },
      estudio: { lux: 500, min: 300, name: 'Estudio / Oficina' },
      pasadizo: { lux: 100, min: 100, name: 'Pasadizo' },
      comercio: { lux: 500, min: 500, name: 'Comercio' },
      garaje: { lux: 100, min: 75, name: 'Garaje' },
      patio: { lux: 75, min: 50, name: 'Patio / Exterior' }
    };
    const LAMPS = {
      panel_led: { w: 18, lm: 1800, pf: 0.92, name: 'Panel LED 18W' },
      foco_led: { w: 12, lm: 1140, pf: 0.9, name: 'Foco LED 12W' },
      tubo_led: { w: 18, lm: 1980, pf: 0.92, name: 'Tubo LED 18W' },
      downlight_alta: { w: 24, lm: 2640, pf: 0.94, name: 'Downlight LED 24W' },
      aplique_pasillo: { w: 9, lm: 850, pf: 0.9, name: 'Plafón LED 9W' },
      hermetica_ip65: { w: 36, lm: 3960, pf: 0.95, name: 'Hermética IP65 36W' },
      campana_trabajo: { w: 40, lm: 4800, pf: 0.95, name: 'Lineal Trabajo 40W' },
      incandescente: { w: 60, lm: 800, pf: 1.0, name: 'Incandescente 60W' }
    };
    let shapeMode = '${norm.shape}';
    let fixtures = [];

    function numVal(id, fallback) {
      const raw = document.getElementById(id).value.replace(',', '.').trim();
      const v = parseFloat(raw);
      return Number.isFinite(v) && v > 0 ? v : fallback;
    }

    function setShape(s) {
      shapeMode = s;
      document.getElementById('btn-cuad').className = 'shape-btn' + (s === 'cuadrada' ? ' active' : '');
      document.getElementById('btn-rect').className = 'shape-btn' + (s === 'rectangular' ? ' active' : '');
      document.getElementById('btn-l').className = 'shape-btn' + (s === 'forma_l' ? ' active' : '');
      document.getElementById('l-fields').style.display = s === 'forma_l' ? 'grid' : 'none';
      document.getElementById('wid').disabled = s === 'cuadrada';
      if (s === 'cuadrada') document.getElementById('wid').value = document.getElementById('len').value;
      generar();
    }

    function kelvinHex(k) {
      if (k <= 2700) return '#FFB36B';
      if (k <= 3200) return '#FFD1A3';
      if (k <= 4300) return '#FFF1E0';
      if (k <= 5500) return '#F7FAFF';
      return '#E4EEFF';
    }

    function getDims() {
      const L = Math.max(0.5, numVal('len', 3));
      const W = shapeMode === 'cuadrada' ? L : Math.max(0.5, numVal('wid', 3));
      const H = Math.max(0.5, numVal('hei', 2.6));
      const armL = Math.max(0.4, Math.min(L - 0.4, numVal('armLen', L * 0.5)));
      const armW = Math.max(0.4, Math.min(W - 0.4, numVal('armWid', W * 0.5)));
      const area = shapeMode === 'forma_l' ? L * W - (L - armL) * (W - armW) : L * W;
      return { L, W, H, armL, armW, area, perim: 2 * (L + W) };
    }

    function zoneGrid(cx, cz, zL, zW, target, hm, lamp, K) {
      const maxS = Math.max(1.4, hm * 1.65);
      let cols = Math.max(1, Math.ceil(zL / maxS));
      let rows = Math.max(1, Math.ceil(zW / maxS));
      while (cols * rows < target) {
        if (zL / cols >= zW / rows) cols++; else rows++;
      }
      const list = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          list.push({
            x: cx - zL / 2 + (zL / cols) * (c + 0.5),
            z: cz - zW / 2 + (zW / rows) * (r + 0.5),
            w: lamp.w, lm: lamp.lm, pf: lamp.pf, k: K
          });
        }
      }
      return list;
    }

    function generar() {
      const d = getDims();
      const room = ROOMS[document.getElementById('room').value] || ROOMS.sala;
      const lamp = LAMPS[document.getElementById('lamp').value] || LAMPS.panel_led;
      const K = parseInt(document.getElementById('kelvin').value, 10);

      const hm = Math.max(0.5, d.H - Math.min(0.85, d.H * 0.45));
      const kIdx = (2 * d.area) / (hm * d.perim);
      const cu = Math.min(0.78, Math.max(0.45, 0.42 + 0.34 * (1 - Math.exp(-0.75 * kIdx))));
      const reqLm = (room.lux * d.area) / (cu * 0.80);
      const minCount = Math.max(1, Math.ceil(reqLm / lamp.lm));

      if (shapeMode === 'forma_l') {
        const shareA = Math.max(1, Math.round((minCount * (d.L * d.armW)) / d.area));
        const shareB = Math.max(1, minCount - shareA);
        const listA = zoneGrid(0, -d.W / 2 + d.armW / 2, d.L, d.armW, shareA, hm, lamp, K);
        const listB = zoneGrid(-d.L / 2 + d.armL / 2, -d.W / 2 + d.armW + (d.W - d.armW) / 2, d.armL, d.W - d.armW, shareB, hm, lamp, K);
        fixtures = listA.concat(listB);
      } else {
        fixtures = zoneGrid(0, 0, d.L, d.W, minCount, hm, lamp, K);
      }
      renderAll();
    }

    function renderAll() {
      const d = getDims();
      const room = ROOMS[document.getElementById('room').value];
      const K = parseInt(document.getElementById('kelvin').value, 10);

      const canvas = document.getElementById('planCanvas');
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const pad = 56;
      const scale = Math.min((canvas.width - pad * 2) / d.L, (canvas.height - pad * 2) / d.W);
      const rw = d.L * scale;
      const rh = d.W * scale;
      const ox = (canvas.width - rw) / 2;
      const oy = (canvas.height - rh) / 2;

      ctx.save();
      ctx.beginPath();
      if (shapeMode === 'forma_l') {
        const ix = ox + d.armL * scale;
        const iy = oy + d.armW * scale;
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + rw, oy);
        ctx.lineTo(ox + rw, iy);
        ctx.lineTo(ix, iy);
        ctx.lineTo(ix, oy + rh);
        ctx.lineTo(ox, oy + rh);
        ctx.closePath();
      } else {
        ctx.rect(ox, oy, rw, rh);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.clip();

      fixtures.forEach((f) => {
        const px = ox + (f.x + d.L / 2) * scale;
        const py = oy + (f.z + d.W / 2) * scale;
        const rad = Math.max(scale * 1.15, 45);
        const grad = ctx.createRadialGradient(px, py, 4, px, py, rad);
        grad.addColorStop(0, kelvinHex(f.k) + 'CC');
        grad.addColorStop(1, kelvinHex(f.k) + '00');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= d.L; x += 0.5) {
        ctx.beginPath();
        ctx.moveTo(ox + x * scale, oy);
        ctx.lineTo(ox + x * scale, oy + rh);
        ctx.stroke();
      }
      for (let y = 0; y <= d.W; y += 0.5) {
        ctx.beginPath();
        ctx.moveTo(ox, oy + y * scale);
        ctx.lineTo(ox + rw, oy + y * scale);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (shapeMode === 'forma_l') {
        const ix = ox + d.armL * scale;
        const iy = oy + d.armW * scale;
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + rw, oy);
        ctx.lineTo(ox + rw, iy);
        ctx.lineTo(ix, iy);
        ctx.lineTo(ix, oy + rh);
        ctx.lineTo(ox, oy + rh);
        ctx.closePath();
      } else {
        ctx.rect(ox, oy, rw, rh);
      }
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '600 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(d.L.toFixed(2) + ' m', ox + rw / 2, oy - 14);
      ctx.save();
      ctx.translate(ox - 18, oy + rh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(d.W.toFixed(2) + ' m', 0, 0);
      ctx.restore();

      fixtures.forEach((f, i) => {
        const px = ox + (f.x + d.L / 2) * scale;
        const py = oy + (f.z + d.W / 2) * scale;
        ctx.fillStyle = kelvinHex(f.k);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(String(i + 1), px, py + 3.5);
      });

      const hm = Math.max(0.5, d.H - Math.min(0.85, d.H * 0.45));
      const kIdx = (2 * d.area) / (hm * d.perim);
      const cu = Math.min(0.78, Math.max(0.45, 0.42 + 0.34 * (1 - Math.exp(-0.75 * kIdx))));
      const totalLm = fixtures.reduce((s, f) => s + f.lm, 0);
      const totalW = fixtures.reduce((s, f) => s + f.w, 0);
      const totalVA = fixtures.reduce((s, f) => s + f.w / f.pf, 0);
      const amps = totalVA / 220;
      const lux = Math.round((totalLm * cu * 0.8) / d.area);
      const itm = amps <= 8 ? '2×10 A' : amps <= 13 ? '2×16 A' : '2×20 A';

      document.getElementById('metrics').innerHTML =
        '<div class="metric"><div class="k">Luminarias</div><div class="v">' + fixtures.length + ' u</div></div>' +
        '<div class="metric"><div class="k">Iluminancia</div><div class="v">' + lux + ' lx</div></div>' +
        '<div class="metric"><div class="k">Potencia</div><div class="v">' + totalW + ' W</div></div>' +
        '<div class="metric"><div class="k">Corriente 220V</div><div class="v">' + amps.toFixed(2) + ' A</div></div>';

      document.getElementById('norma').innerHTML =
        '<strong>Normativa Eléctrica Perú (RNE EM.010 & CNE Utilización)</strong>' +
        'Área: ' + d.area.toFixed(2) + ' m² · Perímetro: ' + d.perim.toFixed(2) + ' m · Altura: ' + d.H.toFixed(2) + ' m · Temp: ' + K + ' K<br>' +
        'Estado RNE (' + room.name + ', mín. ' + room.min + ' lx): ' + (lux >= room.min ? 'CUMPLE' : 'FALTA ILUMINACIÓN') + '<br>' +
        'Protección sugerida: ITM ' + itm + ' + Diferencial 2×25 A (30 mA) · Conductor NH-80 2.5 mm² (14 AWG).';
    }

    document.getElementById('planCanvas').addEventListener('click', function (e) {
      const rect = e.target.getBoundingClientRect();
      const cx = (e.clientX - rect.left) * (e.target.width / rect.width);
      const cy = (e.clientY - rect.top) * (e.target.height / rect.height);
      const d = getDims();
      const pad = 56;
      const scale = Math.min((e.target.width - pad * 2) / d.L, (e.target.height - pad * 2) / d.W);
      const ox = (e.target.width - d.L * scale) / 2;
      const oy = (e.target.height - d.W * scale) / 2;
      const rx = (cx - ox) / scale - d.L / 2;
      const rz = (cy - oy) / scale - d.W / 2;
      const inBox = rx >= -d.L / 2 && rx <= d.L / 2 && rz >= -d.W / 2 && rz <= d.W / 2;
      const inCutout = shapeMode === 'forma_l' && rx > -d.L / 2 + d.armL && rz > -d.W / 2 + d.armW;
      if (inBox && !inCutout) {
        const lamp = LAMPS[document.getElementById('lamp').value] || LAMPS.panel_led;
        const K = parseInt(document.getElementById('kelvin').value, 10);
        fixtures.push({ x: rx, z: rz, w: lamp.w, lm: lamp.lm, pf: lamp.pf, k: K });
        renderAll();
      }
    });

    setShape(shapeMode);
  </script>
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lumex-peru-${norm.shape}-${norm.lengthM}x${norm.widthM}m.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
