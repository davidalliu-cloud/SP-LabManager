"use client";

import type { SieveData, SieveResults } from "@/lib/geotech/kinds/sieve";
import { fmt, isNum } from "@/lib/geotech/math";
import { gradingCurvePath } from "../../report-shared";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

/**
 * A semi-log grading chart (size across on a log scale, % passing up), drawn
 * as inline SVG so it prints with the certificate. Shared by the sieve and the
 * hydrometer certificates.
 */
export function LogGradingChart({
  points,
  minSize = 0.001,
  maxSize = 100,
  bands = [],
  xLabel = "Hapja e sitës / Sieve opening [mm]",
  yLabel = "Kalimi / Passing [%]",
  height = 220
}: {
  points: Array<{ size: number; passing: number }>;
  minSize?: number;
  maxSize?: number;
  /** Soil-class boundaries drawn as dashed verticals with a label over each band. */
  bands?: Array<{ from: number; to: number; label: string }>;
  xLabel?: string;
  yLabel?: string;
  height?: number;
}) {
  const width = 680;
  const left = 44;
  const right = 12;
  const top = bands.length ? 22 : 10;
  const bottom = 30;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const logMin = Math.log10(minSize);
  const logMax = Math.log10(maxSize);
  const x = (size: number) => left + ((Math.log10(size) - logMin) / (logMax - logMin)) * plotW;
  const y = (passing: number) => top + (1 - passing / 100) * plotH;
  const sorted = points.filter((p) => p.size >= minSize && p.size <= maxSize).sort((a, b) => a.size - b.size);
  const path = gradingCurvePath(sorted.map((p) => ({ x: x(p.size), y: y(p.passing) })));
  const decades: number[] = [];
  for (let e = Math.ceil(logMin); e <= Math.floor(logMax); e++) decades.push(10 ** e);
  const minors: number[] = [];
  for (let e = Math.floor(logMin); e < Math.ceil(logMax); e++) for (let m = 2; m <= 9; m++) {
    const v = m * 10 ** e;
    if (v > minSize && v < maxSize) minors.push(v);
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" style={{ height: "auto" }}>
      {minors.map((v) => <line key={`m${v}`} x1={x(v)} x2={x(v)} y1={top} y2={top + plotH} stroke="#ddd" strokeWidth={0.5} />)}
      {decades.map((v) => <line key={`d${v}`} x1={x(v)} x2={x(v)} y1={top} y2={top + plotH} stroke="#999" strokeWidth={0.7} />)}
      {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((p) => (
        <g key={p}>
          <line x1={left} x2={left + plotW} y1={y(p)} y2={y(p)} stroke={p % 50 === 0 ? "#999" : "#ddd"} strokeWidth={0.6} />
          <text x={left - 4} y={y(p) + 3} fontSize={8} textAnchor="end">{p}</text>
        </g>
      ))}
      {decades.map((v) => (
        <text key={`t${v}`} x={x(v)} y={top + plotH + 11} fontSize={8} textAnchor="middle">{v >= 1 ? v : v.toString()}</text>
      ))}
      {bands.map((band) => (
        <g key={band.label}>
          {band.from > minSize ? <line x1={x(band.from)} x2={x(band.from)} y1={top - 12} y2={top + plotH} stroke="#000" strokeDasharray="3 2" strokeWidth={0.7} /> : null}
          <text x={(x(Math.max(band.from, minSize)) + x(Math.min(band.to, maxSize))) / 2} y={top - 4} fontSize={7.5} textAnchor="middle">{band.label}</text>
        </g>
      ))}
      <rect x={left} y={top} width={plotW} height={plotH} fill="none" stroke="#000" strokeWidth={0.8} />
      {path ? <path d={path} fill="none" stroke="#5b193f" strokeWidth={1.4} /> : null}
      {sorted.map((p, i) => <circle key={i} cx={x(p.size)} cy={y(p.passing)} r={2} fill="#5b193f" />)}
      <text x={left + plotW / 2} y={height - 4} fontSize={8.5} textAnchor="middle">{xLabel}</text>
      <text x={10} y={top + plotH / 2} fontSize={8.5} textAnchor="middle" transform={`rotate(-90 10 ${top + plotH / 2})`}>{yLabel}</text>
    </svg>
  );
}

/** ASTM D2487 classes over the grading axis. */
export const SOIL_BANDS = [
  { from: 0.0001, to: 0.075, label: "Pjesë të imta / Fines" },
  { from: 0.075, to: 4.75, label: "Rërë / Sand" },
  { from: 4.75, to: 75, label: "Zhavorr / Gravel" },
  { from: 75, to: 1000, label: "Popla" }
];

/** SL-RA-GJ-7.8/1.20 — progressive retained table, then the grading curve. */
export function SieveReport({ ctx }: { ctx: GeotechReportContext<SieveData, SieveResults> }) {
  const { data, results } = ctx;
  const rows = data.rows
    .map((row, index) => ({ row, result: results.rows[index] }))
    .filter(({ row }) => isNum(row.sizeMm))
    .sort((a, b) => (b.row.sizeMm as number) - (a.row.sizeMm as number));
  const points = rows
    .filter(({ result }) => isNum(result?.passingPercent))
    .map(({ row, result }) => ({ size: row.sizeMm as number, passing: result!.passingPercent as number }));

  return (
    <GeotechReportPage ctx={ctx}>
      <table className="official-table mt-3 w-full border-collapse text-[7pt]">
        <thead>
          <tr>
            <th className={`${headCell} text-center`}>Sitat / <span className="font-normal italic">Sieves</span> [mm]</th>
            <th className={`${headCell} text-center`}>Masa mbetëse progresive / <span className="font-normal italic">Progressive retaining mass</span> [g]</th>
            <th className={`${headCell} text-center`}>Masa mbetëse progresive / <span className="font-normal italic">Progressive retaining mass</span> [%]</th>
            <th className={`${headCell} text-center`}>Kalimi progresiv / <span className="font-normal italic">Progressive passing</span> [%]</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ row, result }, index) => (
            <tr key={index}>
              <td className={`${cell} text-center`}>{row.sizeMm}</td>
              <td className={`${cell} text-center`}>{fmt(row.cumulativeRetainedG, 1)}</td>
              <td className={`${cell} text-center`}>{fmt(result?.retainedPercent, 1)}</td>
              <td className={`${cell} text-center font-semibold`}>{fmt(result?.passingPercent, 1)}</td>
            </tr>
          ))}
          <tr>
            <td className={cell}>Masa e mostrës para testimit / <span className="italic">Sample mass before testing</span></td>
            <td className={`${cell} text-center`}>{fmt(data.initialMassG, 1)}</td>
            <td className={`${cell} text-center`}>{isNum(data.initialMassG) ? "100.0" : "-"}</td>
            <td className={cell} />
          </tr>
        </tbody>
      </table>

      <table className="official-table mt-2 w-full border-collapse text-[7pt]">
        <tbody>
          <tr>
            <td className={`${cell} text-center`}>Zhavorr / <span className="italic">Gravel</span>: <b>{fmt(results.gravelPercent, 1)} %</b></td>
            <td className={`${cell} text-center`}>Rërë / <span className="italic">Sand</span>: <b>{fmt(results.sandPercent, 1)} %</b></td>
            <td className={`${cell} text-center`}>Pjesë të imta / <span className="italic">Fines</span>: <b>{fmt(results.finesPercent, 1)} %</b></td>
            <td className={`${cell} text-center`}>D10 / D30 / D60: {fmt(results.d10, 3)} / {fmt(results.d30, 3)} / {fmt(results.d60, 3)} mm</td>
            <td className={`${cell} text-center`}>Cu: {fmt(results.uniformity, 2)}; Cc: {fmt(results.curvature, 2)}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-3 text-center text-[8pt] font-bold">
        GRAFIKU I SHPËRNDARJES SË MADHËSISË SË GRIMCËS / <span className="italic font-normal">GRAIN SIZE DISTRIBUTION GRAPH</span>
      </div>
      <LogGradingChart points={points} minSize={0.01} maxSize={100} bands={SOIL_BANDS} />
    </GeotechReportPage>
  );
}
