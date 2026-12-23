"use client";

import type { OedometerData, OedometerResults } from "@/lib/geotech/kinds/oedometer";
import { fmt, isNum } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

/**
 * SL-RA-GJ-7.8/1.18 — page 1 the specimen's initial and final state and the
 * load-step table, page 2 the e – log σ' curve, then one time – consolidation
 * curve per load step that has time readings (the paper form runs to seven
 * pages for a five-step test). The signatures close the last page.
 */

type Point = { x: number; y: number };

/** A semi-log chart (log x) drawn as inline SVG so it prints with the certificate. */
function SemiLogChart({
  points,
  xLabel,
  yLabel,
  invertY = false,
  yDigits = 2
}: {
  points: Point[];
  xLabel: string;
  yLabel: string;
  /** Settlement grows downwards on a time curve. */
  invertY?: boolean;
  yDigits?: number;
}) {
  const valid = points.filter((p) => p.x > 0 && Number.isFinite(p.y));
  if (valid.length < 2) return <div className="mt-2 text-[7pt] italic">Nuk ka të dhëna të mjaftueshme për grafikun / Not enough data for the graph.</div>;
  const width = 640;
  const height = 300;
  const pad = { left: 56, right: 16, top: 12, bottom: 40 };
  const minDecade = Math.floor(Math.log10(Math.min(...valid.map((p) => p.x))));
  const maxDecade = Math.ceil(Math.log10(Math.max(...valid.map((p) => p.x))));
  const decades = Math.max(1, maxDecade - minDecade);
  let yMin = Math.min(...valid.map((p) => p.y));
  let yMax = Math.max(...valid.map((p) => p.y));
  const span = yMax - yMin || Math.abs(yMax) || 1;
  yMin -= span * 0.08;
  yMax += span * 0.08;
  const px = (x: number) => pad.left + ((Math.log10(x) - minDecade) / decades) * (width - pad.left - pad.right);
  const py = (y: number) => {
    const t = (y - yMin) / (yMax - yMin);
    return invertY ? pad.top + t * (height - pad.top - pad.bottom) : height - pad.bottom - t * (height - pad.top - pad.bottom);
  };
  const xTicks = Array.from({ length: decades + 1 }, (_, i) => 10 ** (minDecade + i));
  const minorTicks = xTicks.slice(0, -1).flatMap((tick) => [2, 3, 4, 5, 6, 7, 8, 9].map((m) => tick * m));
  const yTicks = Array.from({ length: 6 }, (_, i) => yMin + ((yMax - yMin) * i) / 5);
  const path = valid.map((p, i) => `${i ? "L" : "M"}${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-2 w-full" style={{ maxHeight: 300 }}>
      <rect x={pad.left} y={pad.top} width={width - pad.left - pad.right} height={height - pad.top - pad.bottom} fill="none" stroke="black" strokeWidth={0.8} />
      {minorTicks.map((tick) => (
        <line key={`m${tick}`} x1={px(tick)} x2={px(tick)} y1={pad.top} y2={height - pad.bottom} stroke="#ccc" strokeWidth={0.4} />
      ))}
      {xTicks.map((tick) => (
        <g key={`x${tick}`}>
          <line x1={px(tick)} x2={px(tick)} y1={pad.top} y2={height - pad.bottom} stroke="#888" strokeWidth={0.6} />
          <text x={px(tick)} y={height - pad.bottom + 12} fontSize={9} textAnchor="middle">{tick >= 1 ? tick : tick.toPrecision(1)}</text>
        </g>
      ))}
      {yTicks.map((tick) => (
        <g key={`y${tick}`}>
          <line x1={pad.left} x2={width - pad.right} y1={py(tick)} y2={py(tick)} stroke="#ddd" strokeWidth={0.4} />
          <text x={pad.left - 4} y={py(tick) + 3} fontSize={9} textAnchor="end">{tick.toFixed(yDigits)}</text>
        </g>
      ))}
      <path d={path} fill="none" stroke="#1d4ed8" strokeWidth={1.4} />
      {valid.map((p, i) => (
        <circle key={i} cx={px(p.x)} cy={py(p.y)} r={2.6} fill="#1d4ed8" />
      ))}
      <text x={(width + pad.left) / 2} y={height - 6} fontSize={10} textAnchor="middle">{xLabel}</text>
      <text x={12} y={(height - pad.bottom) / 2} fontSize={10} textAnchor="middle" transform={`rotate(-90 12 ${(height - pad.bottom) / 2})`}>{yLabel}</text>
    </svg>
  );
}

export function OedometerReport({ ctx }: { ctx: GeotechReportContext<OedometerData, OedometerResults> }) {
  const { data, results } = ctx;
  const timeSteps = data.steps
    .map((step, index) => ({ step, index }))
    .filter(({ step }) => step.readings.filter((r) => isNum(r.timeMin) && (r.timeMin as number) > 0 && isNum(r.settlementMm)).length >= 2);
  const total = 2 + timeSteps.length;
  const page = (n: number) => `${n}/${total}`;

  const props: Array<[string, string, string, number | undefined, number | undefined, number]> = [
    ["Pesha volumore", "Unit weight", "g/cm³", results.initialUnitWeight, results.finalUnitWeight, 3],
    ["Përmbajtja e lagështisë", "Water content", "%", results.initialWaterContent, results.finalWaterContent, 2],
    ["Koeficienti i porozitetit", "Void ratio", "-", results.initialVoidRatio, results.finalVoidRatio, 3],
    ["Shkalla e ngopjes", "Saturation", "%", results.initialSaturation, results.finalSaturation, 1]
  ];

  const ePoints = results.steps
    .filter((s) => isNum(s.pressureKpa) && (s.pressureKpa as number) > 0 && isNum(s.voidRatio))
    .map((s) => ({ x: s.pressureKpa as number, y: s.voidRatio as number }));

  return (
    <>
      <GeotechReportPage ctx={ctx} page={page(1)} footer={false}>
        <table className="official-table mt-3 w-full border-collapse text-[7pt]">
          <thead>
            <tr>
              <th className={headCell}>Karakteristikat e mostrës / <span className="font-normal italic">Specimen properties</span></th>
              <th className={`${headCell} text-center`}>Njësia / <span className="font-normal italic">Unit</span></th>
              <th className={`${headCell} text-center`}>Fillestare / <span className="font-normal italic">Initial</span></th>
              <th className={`${headCell} text-center`}>Finale / <span className="font-normal italic">Final</span></th>
            </tr>
          </thead>
          <tbody>
            {props.map(([sq, en, unit, initial, final, digits]) => (
              <tr key={sq}>
                <td className={cell}>{sq} / <span className="italic">{en}</span></td>
                <td className={`${cell} text-center`}>{unit}</td>
                <td className={`${cell} text-center`}>{fmt(initial, digits)}</td>
                <td className={`${cell} text-center`}>{fmt(final, digits)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-1 text-[6.5pt]">
          D = {fmt(data.ringDiameterMm, 1)} mm; H0 = {fmt(data.initialHeightMm, 2)} mm; Gs = {fmt(data.specificGravity, 3)}; Ms = {fmt(results.dryMassG, 2)} g; Hs = {fmt(results.solidsHeightMm, 3)} mm
        </div>

        <table className="official-table mt-3 w-full border-collapse text-[7pt]">
          <thead>
            <tr>
              <th className={`${headCell} text-center`}>Nr.</th>
              <th className={`${headCell} text-center`}>Presioni / <span className="font-normal italic">Pressure</span> σ&apos; (kPa)</th>
              <th className={`${headCell} text-center`}>Ulja / <span className="font-normal italic">Settlement</span> ΔH (mm)</th>
              <th className={`${headCell} text-center`}>Lartësia / <span className="font-normal italic">Height</span> H (mm)</th>
              <th className={`${headCell} text-center`}>Koef. i porozitetit / <span className="font-normal italic">Void ratio</span> e</th>
              <th className={`${headCell} text-center`}>mv (m²/MN)</th>
            </tr>
          </thead>
          <tbody>
            {results.steps.map((s, index) => (
              <tr key={index}>
                <td className={`${cell} text-center`}>{index + 1}{s.unloading ? " (shk.)" : ""}</td>
                <td className={`${cell} text-center`}>{fmt(s.pressureKpa, 1)}</td>
                <td className={`${cell} text-center`}>{fmt(data.steps[index]?.settlementMm, 3)}</td>
                <td className={`${cell} text-center`}>{fmt(s.heightMm, 3)}</td>
                <td className={`${cell} text-center`}>{fmt(s.voidRatio, 4)}</td>
                <td className={`${cell} text-center`}>{fmt(s.mvM2PerMn, 4)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <table className="official-table mt-3 w-1/2 border-collapse text-[7pt]">
          <tbody>
            <tr>
              <td className={cell}>Indeksi i ngjeshjes / <span className="italic">Compression index</span> Cc</td>
              <td className={`${cell} text-center font-bold`}>{fmt(results.compressionIndex, 3)}</td>
            </tr>
            <tr>
              <td className={cell}>Indeksi i fryrjes / <span className="italic">Swelling index</span> Cs</td>
              <td className={`${cell} text-center font-bold`}>{fmt(results.swellingIndex, 3)}</td>
            </tr>
          </tbody>
        </table>
      </GeotechReportPage>

      <GeotechReportPage ctx={ctx} page={page(2)} continuation footer={timeSteps.length === 0}>
        <div className="mt-3 text-[8pt] font-bold">
          Grafiku / <span className="italic font-normal">Graph</span> 1: Varësia e presionit ndaj koeficientit të porozitetit / <span className="italic font-normal">Pressure vs. void ratio</span>
        </div>
        <SemiLogChart points={ePoints} xLabel="σ' (kPa)" yLabel="e" yDigits={3} />
      </GeotechReportPage>

      {timeSteps.map(({ step, index }, i) => (
        <GeotechReportPage key={index} ctx={ctx} page={page(3 + i)} continuation footer={i === timeSteps.length - 1}>
          <div className="mt-3 text-[8pt] font-bold">
            Grafiku / <span className="italic font-normal">Graph</span> {2 + i}: Kurba e varësisë së kohës ndaj konsolidimit të dherave / <span className="italic font-normal">Time – consolidation curve</span> (σ&apos; = {fmt(step.pressureKpa, 1)} kPa)
          </div>
          <SemiLogChart
            points={step.readings
              .filter((r) => isNum(r.timeMin) && (r.timeMin as number) > 0 && isNum(r.settlementMm))
              .map((r) => ({ x: r.timeMin as number, y: r.settlementMm as number }))}
            xLabel="Koha / Time (min)"
            yLabel="ΔH (mm)"
            invertY
            yDigits={3}
          />
        </GeotechReportPage>
      ))}
    </>
  );
}
