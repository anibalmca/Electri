import {
  ElectricalCalculationResult,
  getLampSpec,
  getRoomSpec,
  kelvinCategoryLabel,
  LampTypeId,
  LightFixtureNode,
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
  const roomSpec = getRoomSpec(roomType);
  const lampSpec = getLampSpec(lampId);

  const title = `Cálculo Eléctrico · ${roomSpec.label} (${dimensions.lengthM}m × ${dimensions.widthM}m)`;

  const coordsList = fixtures
    .map(
      (f, idx) =>
        `  ${idx + 1}. (${(f.x + dimensions.lengthM / 2).toFixed(2)}m, ${(
          f.z +
          dimensions.widthM / 2
        ).toFixed(2)}m) — ${getLampSpec(f.lampId).shortLabel} · ${f.kelvin}K · ${
          f.watts
        }W`
    )
    .join('\n');

  const body = [
    `DIMENSIONES DEL PLANO`,
    `• Largo × Ancho × Altura: ${dimensions.lengthM} m × ${dimensions.widthM} m × ${dimensions.heightM} m`,
    `• Área: ${calc.areaM2} m² | Perímetro: ${calc.perimeterM} m`,
    ``,
    `ILUMINACIÓN GENERADA (RNE EM.010 PERÚ)`,
    `• Ambiente: ${roomSpec.label} (Mín. norma: ${calc.minLuxRNE} lx)`,
    `• Luminaria base: ${lampSpec.label}`,
    `• Temperatura de color: ${kelvin} K (${kelvinCategoryLabel(kelvin)})`,
    `• Cantidad total: ${calc.fixtureCount} luminaria(s) (${calc.gridCols} × ${calc.gridRows})`,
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
 * Generates a completely self-contained, single-file HTML calculator + interactive 2D/isometric
 * floorplan that runs offline from any local file (file://) without server dependencies.
 */
export function downloadStandaloneLocalHtml(
  dimensions: RoomDimensions,
  roomType: RoomTypeId,
  lampId: LampTypeId,
  kelvin: number
) {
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
      --accent: #b45309;
      --accent-soft: #fef3c7;
      --ok: #047857;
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
    input, select {
      width: 100%;
      padding: 9px 11px;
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
    .presets { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
    .preset-btn {
      padding: 5px 10px;
      border: 1px solid var(--border);
      border-radius: 6px;
      background: #f8fafc;
      font-size: 12px;
      cursor: pointer;
    }
    .preset-btn:hover { border-color: #94a3b8; }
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
    <h1>Lumex Perú · Archivo Local</h1>
    <span>RNE EM.010 & CNE Utilización · 220 V 60 Hz · Clic en el plano para agregar foco</span>
  </header>
  <main>
    <section class="panel">
      <div class="presets">
        <button class="preset-btn" onclick="setDims(2,2)">2×2 m (4 m²)</button>
        <button class="preset-btn" onclick="setDims(3,3)">3×3 m (9 m²)</button>
        <button class="preset-btn" onclick="setDims(3,4)">3×4 m (12 m²)</button>
        <button class="preset-btn" onclick="setDims(4,4)">4×4 m (16 m²)</button>
        <button class="preset-btn" onclick="setDims(5,4)">5×4 m (20 m²)</button>
      </div>
      <div class="row-2">
        <div class="field">
          <label for="len">Largo (m)</label>
          <input id="len" type="number" step="0.5" min="1" max="20" value="${dimensions.lengthM}" />
        </div>
        <div class="field">
          <label for="wid">Ancho (m)</label>
          <input id="wid" type="number" step="0.5" min="1" max="20" value="${dimensions.widthM}" />
        </div>
      </div>
      <div class="field">
        <label for="hei">Altura techo (m)</label>
        <input id="hei" type="number" step="0.1" min="2.1" max="6" value="${dimensions.heightM}" />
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
        </select>
      </div>
      <div class="field">
        <label for="lamp">Tipo de luminaria</label>
        <select id="lamp">
          <option value="panel_led" ${lampId === 'panel_led' ? 'selected' : ''}>Panel LED 18W (1800 lm)</option>
          <option value="foco_led" ${lampId === 'foco_led' ? 'selected' : ''}>Foco Bulbo LED 12W (1140 lm)</option>
          <option value="tubo_led" ${lampId === 'tubo_led' ? 'selected' : ''}>Tubo LED T8 18W (1980 lm)</option>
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
      comercio: { lux: 500, min: 500, name: 'Comercio' }
    };
    const LAMPS = {
      panel_led: { w: 18, lm: 1800, pf: 0.9, name: 'Panel LED 18W' },
      foco_led: { w: 12, lm: 1140, pf: 0.9, name: 'Foco LED 12W' },
      tubo_led: { w: 18, lm: 1980, pf: 0.92, name: 'Tubo LED 18W' },
      incandescente: { w: 60, lm: 800, pf: 1.0, name: 'Incandescente 60W' }
    };
    let fixtures = [];

    function kelvinHex(k) {
      if (k <= 2700) return '#FFB36B';
      if (k <= 3200) return '#FFD1A3';
      if (k <= 4300) return '#FFF1E0';
      if (k <= 5500) return '#F7FAFF';
      return '#E4EEFF';
    }

    function setDims(l, w) {
      document.getElementById('len').value = l;
      document.getElementById('wid').value = w;
      generar();
    }

    function generar() {
      const L = Math.max(1, parseFloat(document.getElementById('len').value) || 3);
      const W = Math.max(1, parseFloat(document.getElementById('wid').value) || 3);
      const H = Math.max(2.1, parseFloat(document.getElementById('hei').value) || 2.6);
      const room = ROOMS[document.getElementById('room').value];
      const lamp = LAMPS[document.getElementById('lamp').value];
      const K = parseInt(document.getElementById('kelvin').value, 10);

      const area = L * W;
      const hm = Math.max(1.0, H - 0.85);
      const kIdx = area / (hm * (L + W));
      const cu = Math.min(0.78, Math.max(0.45, 0.42 + 0.34 * (1 - Math.exp(-0.75 * kIdx))));
      const fm = 0.80;
      const reqLm = (room.lux * area) / (cu * fm);
      const minCount = Math.max(1, Math.ceil(reqLm / lamp.lm));

      let cols = Math.max(1, Math.ceil(L / Math.max(1.8, hm * 1.65)));
      let rows = Math.max(1, Math.ceil(W / Math.max(1.8, hm * 1.65)));
      while (cols * rows < minCount) {
        if (L / cols >= W / rows) cols++; else rows++;
      }

      fixtures = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          fixtures.push({
            x: -L / 2 + (L / cols) * (c + 0.5),
            z: -W / 2 + (W / rows) * (r + 0.5),
            w: lamp.w, lm: lamp.lm, pf: lamp.pf, k: K
          });
        }
      }
      renderAll();
    }

    function renderAll() {
      const L = Math.max(1, parseFloat(document.getElementById('len').value) || 3);
      const W = Math.max(1, parseFloat(document.getElementById('wid').value) || 3);
      const H = Math.max(2.1, parseFloat(document.getElementById('hei').value) || 2.6);
      const room = ROOMS[document.getElementById('room').value];
      const K = parseInt(document.getElementById('kelvin').value, 10);

      const canvas = document.getElementById('planCanvas');
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const pad = 56;
      const scale = Math.min((canvas.width - pad * 2) / L, (canvas.height - pad * 2) / W);
      const rw = L * scale;
      const rh = W * scale;
      const ox = (canvas.width - rw) / 2;
      const oy = (canvas.height - rh) / 2;

      // Room floor
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox, oy, rw, rh);

      // Light pools
      fixtures.forEach((f) => {
        const px = ox + (f.x + L / 2) * scale;
        const py = oy + (f.z + W / 2) * scale;
        const rad = Math.max(scale * 1.15, 45);
        const grad = ctx.createRadialGradient(px, py, 4, px, py, rad);
        grad.addColorStop(0, kelvinHex(f.k) + 'CC');
        grad.addColorStop(1, kelvinHex(f.k) + '00');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      });

      // Metric grid
      ctx.strokeStyle = 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= L; x += 0.5) {
        ctx.beginPath();
        ctx.moveTo(ox + x * scale, oy);
        ctx.lineTo(ox + x * scale, oy + rh);
        ctx.stroke();
      }
      for (let y = 0; y <= W; y += 0.5) {
        ctx.beginPath();
        ctx.moveTo(ox, oy + y * scale);
        ctx.lineTo(ox + rw, oy + y * scale);
        ctx.stroke();
      }

      // Walls
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.strokeRect(ox, oy, rw, rh);

      // Dimensions
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(L.toFixed(2) + ' m', ox + rw / 2, oy - 14);
      ctx.save();
      ctx.translate(ox - 18, oy + rh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(W.toFixed(2) + ' m', 0, 0);
      ctx.restore();

      // Fixtures
      fixtures.forEach((f, i) => {
        const px = ox + (f.x + L / 2) * scale;
        const py = oy + (f.z + W / 2) * scale;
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

      const area = L * W;
      const hm = Math.max(1.0, H - 0.85);
      const kIdx = area / (hm * (L + W));
      const cu = Math.min(0.78, Math.max(0.45, 0.42 + 0.34 * (1 - Math.exp(-0.75 * kIdx))));
      const totalLm = fixtures.reduce((s, f) => s + f.lm, 0);
      const totalW = fixtures.reduce((s, f) => s + f.w, 0);
      const totalVA = fixtures.reduce((s, f) => s + f.w / f.pf, 0);
      const amps = totalVA / 220;
      const lux = Math.round((totalLm * cu * 0.8) / area);
      const itm = amps <= 8 ? '2×10 A' : amps <= 13 ? '2×16 A' : '2×20 A';

      document.getElementById('metrics').innerHTML =
        '<div class="metric"><div class="k">Luminarias</div><div class="v">' + fixtures.length + ' u</div></div>' +
        '<div class="metric"><div class="k">Iluminancia</div><div class="v">' + lux + ' lx</div></div>' +
        '<div class="metric"><div class="k">Potencia</div><div class="v">' + totalW + ' W</div></div>' +
        '<div class="metric"><div class="k">Corriente 220V</div><div class="v">' + amps.toFixed(2) + ' A</div></div>';

      document.getElementById('norma').innerHTML =
        '<strong>Normativa Eléctrica Perú (RNE EM.010 & CNE Utilización)</strong>' +
        'Área: ' + area.toFixed(2) + ' m² · Perímetro: ' + (2 * (L + W)).toFixed(2) + ' m · Temperatura: ' + K + ' K<br>' +
        'Estado RNE (' + room.name + ', mín. ' + room.min + ' lx): ' + (lux >= room.min ? 'CUMPLE' : 'FALTA ILUMINACIÓN') + '<br>' +
        'Protección sugerida: ITM ' + itm + ' + Diferencial 2×25 A (30 mA) · Conductor NH-80 2.5 mm² (14 AWG).';
    }

    document.getElementById('planCanvas').addEventListener('click', function (e) {
      const rect = e.target.getBoundingClientRect();
      const cx = (e.clientX - rect.left) * (e.target.width / rect.width);
      const cy = (e.clientY - rect.top) * (e.target.height / rect.height);
      const L = Math.max(1, parseFloat(document.getElementById('len').value) || 3);
      const W = Math.max(1, parseFloat(document.getElementById('wid').value) || 3);
      const pad = 56;
      const scale = Math.min((e.target.width - pad * 2) / L, (e.target.height - pad * 2) / W);
      const ox = (e.target.width - L * scale) / 2;
      const oy = (e.target.height - W * scale) / 2;
      if (cx >= ox && cx <= ox + L * scale && cy >= oy && cy <= oy + W * scale) {
        const lamp = LAMPS[document.getElementById('lamp').value];
        const K = parseInt(document.getElementById('kelvin').value, 10);
        fixtures.push({
          x: (cx - ox) / scale - L / 2,
          z: (cy - oy) / scale - W / 2,
          w: lamp.w, lm: lamp.lm, pf: lamp.pf, k: K
        });
        renderAll();
      }
    });

    generar();
  </script>
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lumex-peru-${dimensions.lengthM}x${dimensions.widthM}m.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
