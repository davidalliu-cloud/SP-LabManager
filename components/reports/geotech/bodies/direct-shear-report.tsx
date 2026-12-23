"use client";

import type { DirectShearData, DirectShearResults } from "@/lib/geotech/kinds/direct-shear";
import { fmt, isNum } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

const SERIES_COLORS = ["#5b193f", "#1f5fa8", "#2f8a3b", "#b8641c", "#6b6b6b"];

function niceMax(value: number) {
  if (!(value > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) if (value <= step * magnitude) return step * magnitude;
  return 10 * magnitude;
}

/** A small linear XY chart: polylines with markers, optional straight line. */
function XYChart({
  series,
  line,
  xLabel,
  yLabel,
  xMin = 0,
  yMin = 0
}: {
  series: Array<{ label: string; points: Array<{ x: number; y: number }>; joined: boolean }>;
  line?: { slope: number; intercept: number };
  xLabel: string;
  yLabel: string;
  xMin?: number;
  yMin?: number;
}) {
  const width = 330;
  const height = 210;
  const left = 36;
  const right = 8;
  const top = 8;
  const bottom = 30;
  const all = series.flatMap((s) => s.points);
  const xMax = niceMax(Math.max(...all.map((p) => p.x), 1) * 1.05);
  const yMax = niceMax(Math.max(...all.map((p) => p.y), line ? line.intercept + line.slope * xMax : 0, 1) * 1.05);
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const x = (v: number) => left + ((v - xMin) / (xMax - xMin)) * plotW;
  const y = (v: number) => top + (1 - (v - yMin) / (yMax - yMin)) * plotH;
  const ticks = (max: number) => Array.from({ length: 6 }, (_, i) => (max / 5) * i);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height: "auto" }}>
      {ticks(yMax).map((v) => (
        <g key={`y${v}`}>
          <line x1={left} x2={left + plotW} y1={y(v)} y2={y(v)} stroke="#ddd" strokeWidth={0.6} />
          <text x={left - 3} y={y(v) + 3} fontSize={7} textAnchor="end">{Number(v.toFixed(2))}</text>
        </g>
      ))}
      {ticks(xMax).map((v) => (
        <g key={`x${v}`}>
          <line x1={x(v)} x2={x(v)} y1={top} y2={top + plotH} stroke="#ddd" strokeWidth={0.6} />
          <text x={x(v)} y={top + plotH + 10} fontSize={7} textAnchor="middle">{Number(v.toFixed(2))}</text>
        </g>
      ))}
      <rect x={left} y={top} width={plotW} height={plotH} fill="none" stroke="#000" strokeWidth={0.8} />
      {line ? (
        <line
          x1={x(0)}
          y1={y(Math.max(yMin, line.intercept))}
          x2={x(xMax)}
          y2={y(Math.min(yMax, line.intercept + line.slope * xMax))}
          stroke="#000"
          strokeDasharray="4 2"
          strokeWidth={0.9}
        />
      ) : null}
      {series.map((s, index) => {
        const color = SERIES_COLORS[index % SERIES_COLORS.length];
        const sorted = s.joined ? [...s.points].sort((a, b) => a.x - b.x) : s.points;
        return (
          <g key={s.label}>
            {s.joined && sorted.length > 1 ? (
              <polyline points={sorted.map((p) => `${x(p.x)},${y(p.y)}`).join(" ")} fill="none" stroke={color} strokeWidth={1.2} />
            ) : null}
            {sorted.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.y)} r={2} fill={color} />)}
          </g>
        );
      })}
      {series.length > 1 ? (
        <g>
          {series.map((s, index) => (
            <g key={s.label} transform={`translate(${left + 6 + index * 62}, ${top + 8})`}>
              <rect width={8} height={3} y={-3} fill={SERIES_COLORS[index % SERIES_COLORS.length]} />
              <text x={11} y={0} fontSize={7}>{s.label}</text>
            </g>
          ))}
        </g>
      ) : null}
      <text x={left + plotW / 2} y={height - 3} fontSize={8} textAnchor="middle">{xLabel}</text>
      <text x={9} y={top + plotH / 2} fontSize={8} textAnchor="middle" transform={`rotate(-90 9 ${top + plotH / 2})`}>{yLabel}</text>
    </svg>
  );
}

/** SL-RA-GJ-7.8/1.8 — specimen table with c′ and φ′, then the envelope and the shear curves. */
export function DirectShearReport({ ctx }: { ctx: GeotechReportContext<DirectShearData, DirectShearResults> }) {
  const { data, results } = ctx;
  const count = data.specimens.length;
  const head = (sq: string, en: string, symbol: string, unit: string) => (
    <th className={`${headCell} text-center`}>
      {sq}
      <br />
      <span className="font-normal italic">{en}</span>
      <br />
      {symbol}
      <br />
      {unit}
    </th>
  );
  const envelopePoints = data.specimens
    .map((s, i) => ({ x: s.normalStressKPa, y: results.specimens[i]?.peakShearStressKPa }))
    .filter((p): p is { x: number; y: number } => isNum(p.x) && isNum(p.y));
  const c = results.reportedCohesionKPa;
  const phi = results.reportedFrictionAngleDeg;
  const line = isNum(c) && isNum(phi) ? { intercept: c, slope: Math.tan((phi * Math.PI) / 180) } : undefined;
  const curves = data.specimens.map((s) => ({
    label: `σv = ${fmt(s.normalStressKPa, 0)} kPa`,
    joined: true,
    points: s.readings
      .filter((r): r is { displacementMm: number; shearStressKPa: number } => isNum(r.displacementMm) && isNum(r.shearStressKPa))
      .map((r) => ({ x: r.displacementMm, y: r.shearStressKPa }))
  })).filter((s) => s.points.length > 0);

  return (
    <GeotechReportPage ctx={ctx}>
      <table className="official-table mt-3 w-full border-collapse text-[6.5pt]">
        <thead>
          <tr>
            {head("Mostra nr.", "Sample no.", "", "")}
            {head("Forca normale", "Normal stress", "σv", "[kPa]")}
            {head("Sipërfaqja", "Cross section", "[A]", "[cm²]")}
            {head("Lartësia para testimit", "Height before test", "[Ho]", "[mm]")}
            {head("Densiteti volumor", "Bulk density", "[γn]", "[g/cm³]")}
            {head("Lartësia pas testimit", "Height after test", "[H]", "[mm]")}
            {head("Forca maks. në prerje", "Max. shear stress", "[τf]", "[kPa]")}
            {head("Zhvendosja maks.", "Max. shear displacement", "[Sh]", "[mm]")}
            {head("Shpejtësia", "Velocity", "[V]", "[mic]")}
            {head("Kohezioni", "Cohesion", "[C′]", "[kPa]")}
            {head("Këndi i fërkimit", "Frictional angle", "[Φ′]", "[°]")}
          </tr>
        </thead>
        <tbody>
          {data.specimens.map((s, index) => (
            <tr key={index}>
              <td className={`${cell} text-center`}>{index + 1}</td>
              <td className={`${cell} text-center`}>{fmt(s.normalStressKPa, 0)}</td>
              <td className={`${cell} text-center`}>{fmt(s.areaCm2, 0)}</td>
              <td className={`${cell} text-center`}>{fmt(s.heightBeforeMm, 1)}</td>
              <td className={`${cell} text-center`}>{fmt(s.bulkDensity, 3)}</td>
              <td className={`${cell} text-center`}>{fmt(s.heightAfterMm, 1)}</td>
              <td className={`${cell} text-center font-semibold`}>{fmt(results.specimens[index]?.peakShearStressKPa, 1)}</td>
              <td className={`${cell} text-center`}>{fmt(results.specimens[index]?.peakDisplacementMm, 2)}</td>
              <td className={`${cell} text-center`}>{isNum(s.velocity) ? s.velocity : "-"}</td>
              {index === 0 ? (
                <>
                  <td className={`${cell} text-center font-bold`} rowSpan={count}>{fmt(c, 0)}</td>
                  <td className={`${cell} text-center font-bold`} rowSpan={count}>{fmt(phi, 0)}</td>
                </>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 grid grid-cols-2 gap-4">
        <div>
          <div className="text-center text-[7pt] font-bold">
            Grafiku / <span className="italic font-normal">Graph</span> 1. Forca në prerje vs forca normale / <span className="italic font-normal">Shear stress vs. normal stress</span>
          </div>
          <XYChart series={[{ label: "τf", points: envelopePoints, joined: false }]} line={line} xLabel="σv [kPa]" yLabel="τf [kPa]" />
          {line ? (
            <div className="text-center text-[7pt]">τf = {fmt(c, 1)} + σv · tan {fmt(phi, 1)}°</div>
          ) : null}
        </div>
        <div>
          <div className="text-center text-[7pt] font-bold">
            Grafiku / <span className="italic font-normal">Graph</span> 2. Forca në prerje vs zhvendosja / <span className="italic font-normal">Shear stress vs. shear displacement</span>
          </div>
          {curves.length ? (
            <XYChart series={curves} xLabel="Sh [mm]" yLabel="τ [kPa]" />
          ) : (
            <div className="mt-6 text-center text-[7pt] text-muted">-</div>
          )}
        </div>
      </div>
    </GeotechReportPage>
  );
}
