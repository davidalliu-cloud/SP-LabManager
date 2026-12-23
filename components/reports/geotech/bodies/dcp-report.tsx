"use client";

import type { DcpData, DcpResults } from "@/lib/geotech/kinds/dcp";
import { fmt, isNum } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

/** Round up to the next multiple of step, at least one step. */
function niceCeil(value: number, step: number) {
  return Math.max(step, Math.ceil(value / step) * step);
}

/** Depth (down the side, growing downward) against cumulative blows, as a DCP log is drawn. */
function PenetrationChart({ points }: { points: Array<{ blows: number; depth: number }> }) {
  if (points.length < 2) return null;
  const width = 520;
  const height = 230;
  const left = 46;
  const top = 18;
  const right = 12;
  const bottom = 30;
  const maxBlows = niceCeil(Math.max(...points.map((p) => p.blows)), 10);
  const maxDepth = niceCeil(Math.max(...points.map((p) => p.depth)), 100);
  const x = (blows: number) => left + (blows / maxBlows) * (width - left - right);
  const y = (depth: number) => top + (depth / maxDepth) * (height - top - bottom);
  const blowTicks = Array.from({ length: maxBlows / 10 + 1 }, (_, i) => i * 10);
  const depthTicks = Array.from({ length: maxDepth / 100 + 1 }, (_, i) => i * 100);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.blows).toFixed(1)},${y(p.depth).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto mt-2 block w-[85%]" role="img" aria-label="DCP penetration curve">
      {blowTicks.map((t) => (
        <g key={`b${t}`}>
          <line x1={x(t)} x2={x(t)} y1={top} y2={height - bottom} stroke="#ccc" strokeWidth="0.5" />
          <text x={x(t)} y={top - 5} fontSize="8" textAnchor="middle">{t}</text>
        </g>
      ))}
      {depthTicks.map((t) => (
        <g key={`d${t}`}>
          <line x1={left} x2={width - right} y1={y(t)} y2={y(t)} stroke="#ccc" strokeWidth="0.5" />
          <text x={left - 4} y={y(t) + 3} fontSize="8" textAnchor="end">{t}</text>
        </g>
      ))}
      <rect x={left} y={top} width={width - left - right} height={height - top - bottom} fill="none" stroke="#000" strokeWidth="0.8" />
      <path d={path} fill="none" stroke="#5b193f" strokeWidth="1.5" />
      {points.map((p, i) => <circle key={i} cx={x(p.blows)} cy={y(p.depth)} r="2.2" fill="#5b193f" />)}
      <text x={(left + width - right) / 2} y={height - 8} fontSize="9" textAnchor="middle">Nr. kumulativ i goditjeve / Cumulative blows</text>
      <text x={12} y={(top + height - bottom) / 2} fontSize="9" textAnchor="middle" transform={`rotate(-90 12 ${(top + height - bottom) / 2})`}>Thellësia / Depth (mm)</text>
    </svg>
  );
}

/** SL-RA-GJ-7.8/1.9 — one certificate per test point. */
export function DcpReport({ ctx }: { ctx: GeotechReportContext<DcpData, DcpResults> }) {
  const { data, results, groupIndex } = ctx;
  const point = data.points[groupIndex] ?? data.points[0] ?? { readings: [] };
  const result = results.points[groupIndex] ?? results.points[0];
  const factor = isNum(point.hammerFactor) ? point.hammerFactor : 1;

  const extraMeta = [
    { sq: "PIKA E TESTIMIT", en: "TEST POINT", value: point.label },
    ...(point.layer ? [{ sq: "SHTRESA E PIKËS", en: "POINT LAYER", value: point.layer }] : []),
    ...(point.location ? [{ sq: "VENDI I PIKËS", en: "POINT LOCATION", value: point.location }] : [])
  ];

  const chartPoints = [{ blows: 0, depth: 0 }].concat(
    (result?.rows ?? [])
      .filter((row) => isNum(row.cumulativeBlows) && isNum(row.cumulativePenetrationMm))
      .map((row) => ({ blows: row.cumulativeBlows as number, depth: row.cumulativePenetrationMm as number }))
  );

  return (
    <GeotechReportPage ctx={ctx} extraMeta={extraMeta}>
      <div className="mt-2 grid grid-cols-[1fr_1fr] gap-x-6 text-[7.5pt]">
        <div className="font-bold">Karakteristikat e pajisjes / <span className="font-normal italic">DCP device characteristics</span>:</div>
        <div>{data.coneNote ?? ""}</div>
        <div>Lartësia e rënies së çekiçit / <span className="italic">Drop height</span>: <b>{data.dropHeight || "-"}</b></div>
        <div>Pesha e çekiçit / <span className="italic">Mass of hammer</span>: <b>{data.hammerMass || "-"}</b></div>
      </div>
      <table className="official-table mt-2 w-full border-collapse text-[6.5pt]">
        <thead>
          <tr>
            <th className={`${headCell} text-center`}>Nr. i goditjeve<br /><span className="font-normal italic">No. of blows</span></th>
            <th className={`${headCell} text-center`}>Nr. i goditjeve midis leximeve<br /><span className="font-normal italic">No. of blows between readings</span><br />A</th>
            <th className={`${headCell} text-center`}>Leximet aktuale<br /><span className="font-normal italic">Direct measurement</span><br />(mm)</th>
            <th className={`${headCell} text-center`}>Penetrimi kumulativ<br /><span className="font-normal italic">Cumulative penetration</span><br />B (mm)</th>
            <th className={`${headCell} text-center`}>Penetrimi midis leximeve<br /><span className="font-normal italic">Penetration between readings</span><br />C (mm)</th>
            <th className={`${headCell} text-center`}>Penetrimi për goditje<br /><span className="font-normal italic">Penetration per blow</span><br />D = C/A (mm)</th>
            <th className={`${headCell} text-center`}>Faktori i çekiçit<br /><span className="font-normal italic">Hammer factor</span><br />E</th>
            <th className={`${headCell} text-center`}>Indeksi i penetrimit<br /><span className="font-normal italic">Penetration index</span><br />D×E (mm/blow)</th>
            <th className={`${headCell} text-center`}>Vlera e CBR<br /><span className="font-normal italic">Estimated CBR</span><br />(%)</th>
            <th className={`${headCell} text-center`}>Lagështia<br /><span className="font-normal italic">Moisture</span><br />(%)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={`${cell} text-center`}>0</td>
            <td className={`${cell} text-center`}>0</td>
            <td className={`${cell} text-center`}>{fmt(point.initialReadingMm, 0)}</td>
            <td className={`${cell} text-center`}>0</td>
            <td className={`${cell} text-center`}>-</td>
            <td className={`${cell} text-center`}>-</td>
            <td className={`${cell} text-center`}>-</td>
            <td className={`${cell} text-center`}>-</td>
            <td className={`${cell} text-center`}>-</td>
            <td className={`${cell} text-center`}>-</td>
          </tr>
          {point.readings.map((reading, index) => {
            const row = result?.rows[index];
            if (!isNum(reading.blows) && !isNum(reading.readingMm)) return null;
            return (
              <tr key={index}>
                <td className={`${cell} text-center`}>{fmt(row?.cumulativeBlows, 0)}</td>
                <td className={`${cell} text-center`}>{fmt(reading.blows, 0)}</td>
                <td className={`${cell} text-center`}>{fmt(reading.readingMm, 0)}</td>
                <td className={`${cell} text-center`}>{fmt(row?.cumulativePenetrationMm, 0)}</td>
                <td className={`${cell} text-center`}>{fmt(row?.penetrationBetweenMm, 0)}</td>
                <td className={`${cell} text-center`}>{fmt(row?.penetrationPerBlowMm, 2)}</td>
                <td className={`${cell} text-center`}>{fmt(factor, 0)}</td>
                <td className={`${cell} text-center`}>{fmt(row?.penetrationIndex, 2)}</td>
                <td className={`${cell} text-center font-bold`}>{fmt(row?.cbr, 0)}</td>
                <td className={`${cell} text-center`}>{isNum(reading.moisturePercent) ? fmt(reading.moisturePercent, 1) : "_"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <PenetrationChart points={chartPoints} />
    </GeotechReportPage>
  );
}
