"use client";

import { proctorEnergy, zeroAirVoidsDensity, type ProctorData, type ProctorResults } from "@/lib/geotech/kinds/proctor";
import { fmt, isNum, polyval } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

/** Dry density against water content: the points, the fitted parabola, the optimum, and the ZAV line when Gs is known. */
function CompactionChart({ data, results }: { data: ProctorData; results: ProctorResults }) {
  const pts = results.points.filter((p) => isNum(p.waterContent) && isNum(p.dryDensity)) as Array<{ waterContent: number; dryDensity: number }>;
  if (pts.length < 2) return null;
  const W = 520;
  const H = 230;
  const m = { l: 46, r: 12, t: 10, b: 32 };
  const ws = pts.map((p) => p.waterContent);
  const ds = pts.map((p) => p.dryDensity);
  const xMin = Math.max(0, Math.floor(Math.min(...ws) - 2));
  const xMax = Math.ceil(Math.max(...ws) + 2);
  const yMin = Math.floor((Math.min(...ds) - 0.05) * 20) / 20;
  const yMax = Math.ceil((Math.max(...ds, results.fittedMdd ?? 0, (results.mddKgM3 ?? 0) / 1000) + 0.05) * 20) / 20;
  const sx = (x: number) => m.l + ((x - xMin) / (xMax - xMin)) * (W - m.l - m.r);
  const sy = (y: number) => H - m.b - ((y - yMin) / (yMax - yMin)) * (H - m.t - m.b);
  const curve = results.curve;
  const curvePath = curve
    ? Array.from({ length: 61 }, (_, i) => {
        const x = Math.min(...ws) + ((Math.max(...ws) - Math.min(...ws)) * i) / 60;
        return `${i ? "L" : "M"}${sx(x).toFixed(1)},${sy(polyval(curve, x)).toFixed(1)}`;
      }).join(" ")
    : "";
  const gs = data.specificGravity;
  const zavPath = isNum(gs)
    ? Array.from({ length: 41 }, (_, i) => xMin + ((xMax - xMin) * i) / 40)
        .map((x) => ({ x, y: zeroAirVoidsDensity(gs, x) }))
        .filter((p) => p.y >= yMin && p.y <= yMax)
        .map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`)
        .join(" ")
    : "";
  const xTicks = Array.from({ length: xMax - xMin + 1 }, (_, i) => xMin + i).filter((x) => (xMax - xMin > 12 ? x % 2 === 0 : true));
  const yTicks: number[] = [];
  for (let y = yMin; y <= yMax + 1e-9; y += 0.05) yTicks.push(Math.round(y * 100) / 100);
  // The cross-hair marks what the certificate reports.
  const omc = results.omc;
  const mdd = isNum(results.mddKgM3) ? results.mddKgM3 / 1000 : undefined;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto mt-2 w-full" style={{ maxHeight: 230 }}>
      {xTicks.map((x) => (
        <g key={`x${x}`}>
          <line x1={sx(x)} x2={sx(x)} y1={m.t} y2={H - m.b} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={sx(x)} y={H - m.b + 11} fontSize={8} textAnchor="middle">{x}</text>
        </g>
      ))}
      {yTicks.map((y) => (
        <g key={`y${y}`}>
          <line x1={m.l} x2={W - m.r} y1={sy(y)} y2={sy(y)} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={m.l - 4} y={sy(y) + 3} fontSize={8} textAnchor="end">{y.toFixed(2)}</text>
        </g>
      ))}
      <rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} fill="none" stroke="black" strokeWidth={0.8} />
      {zavPath ? <path d={zavPath} fill="none" stroke="#2563eb" strokeWidth={0.9} strokeDasharray="4 3" /> : null}
      {curvePath ? <path d={curvePath} fill="none" stroke="black" strokeWidth={1.2} /> : null}
      {isNum(omc) && isNum(mdd) && mdd >= yMin && mdd <= yMax ? (
        <g stroke="#b91c1c" strokeWidth={0.8} strokeDasharray="3 2">
          <line x1={sx(omc)} x2={sx(omc)} y1={sy(mdd)} y2={H - m.b} />
          <line x1={m.l} x2={sx(omc)} y1={sy(mdd)} y2={sy(mdd)} />
        </g>
      ) : null}
      {pts.map((p, i) => (
        <rect key={i} x={sx(p.waterContent) - 2.5} y={sy(p.dryDensity) - 2.5} width={5} height={5} fill="black" />
      ))}
      <text x={(W + m.l) / 2} y={H - 4} fontSize={8.5} textAnchor="middle">Përmbajtja e lagështisë / Moisture content w (%)</text>
      <text x={10} y={(H - m.b) / 2} fontSize={8.5} textAnchor="middle" transform={`rotate(-90 10 ${(H - m.b) / 2})`}>Densiteti i thatë / Dry density (g/cm³)</text>
      {zavPath ? <text x={W - m.r - 4} y={m.t + 10} fontSize={7.5} textAnchor="end" fill="#2563eb">ZAV (Gs = {fmt(gs, 2)})</text> : null}
    </svg>
  );
}

/** SL-RA-GJ-7.8/1.3 — the points table, the compaction curve and the OMC / MDD result block. */
export function ProctorReport({ ctx }: { ctx: GeotechReportContext<ProctorData, ProctorResults> }) {
  const { data, results } = ctx;
  const count = Math.max(results.points.length, 1);
  const energy = proctorEnergy(data.method);
  const row = (label: string, unit: string, values: Array<number | undefined>, digits: number) => (
    <tr>
      <td className={cell}>{label}</td>
      <td className={`${cell} text-center`}>{unit}</td>
      {values.map((value, index) => <td key={index} className={`${cell} text-center`}>{fmt(value, digits)}</td>)}
    </tr>
  );

  return (
    <GeotechReportPage
      ctx={ctx}
      extraMeta={[
        {
          sq: "METODA E TESTIMIT",
          en: "TEST METHOD",
          value: `${data.method} — ${energy === "Modified" ? "Proktor i modifikuar / Modified Proctor" : "Proktor standard / Standard Proctor"}`
        }
      ]}
    >
      <table className="official-table mt-3 w-full border-collapse text-[7pt]">
        <thead>
          <tr>
            <th className={headCell} rowSpan={2}>Parametri i matur / <span className="font-normal italic">Parameter</span></th>
            <th className={`${headCell} text-center`} rowSpan={2}>Njësia / <span className="font-normal italic">Unit</span></th>
            {Array.from({ length: count }, (_, i) => <th key={i} className={`${headCell} text-center`}>Mostra / <span className="font-normal italic">Sample</span></th>)}
          </tr>
          <tr>
            {Array.from({ length: count }, (_, i) => <th key={i} className={`${headCell} text-center`}>{i + 1}</th>)}
          </tr>
        </thead>
        <tbody>
          {row("Përmbajtja e lagështisë / Moisture content", "%", results.points.map((p) => p.waterContent), 2)}
          {row("Densiteti i lagur / Wet density", "g/cm³", results.points.map((p) => p.wetDensity), 3)}
          {row("Densiteti i thatë / Dry density", "g/cm³", results.points.map((p) => p.dryDensity), 3)}
        </tbody>
      </table>

      <CompactionChart data={data} results={results} />

      <table className="official-table mt-2 w-full border-collapse text-[7.5pt]">
        <thead>
          <tr>
            <th className={headCell}>Parametri i matur / <span className="font-normal italic">Parameter</span></th>
            <th className={`${headCell} text-center`}>Njësia / <span className="font-normal italic">Unit</span></th>
            <th className={`${headCell} text-center`}>Rezultati i testimit / <span className="font-normal italic">Test result</span></th>
            <th className={`${headCell} text-center`}>Pasiguria në matje / <span className="font-normal italic">Measurement uncertainty</span></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={cell}>Përmbajtja optimale e lagështisë / <span className="italic">Optimum moisture content</span></td>
            <td className={`${cell} text-center`}>%</td>
            <td className={`${cell} text-center font-bold`}>{fmt(results.omc, 1)}</td>
            <td className={`${cell} text-center`}>{data.omcUncertainty ? `± ${data.omcUncertainty}` : "-"}</td>
          </tr>
          <tr>
            <td className={cell}>Densiteti maksimal i thatë / <span className="italic">Maximum dry density</span></td>
            <td className={`${cell} text-center`}>kg/m³</td>
            <td className={`${cell} text-center font-bold`}>{fmt(results.mddKgM3, 0)}</td>
            <td className={`${cell} text-center`}>{data.mddUncertainty ? `± ${data.mddUncertainty}` : "-"}</td>
          </tr>
        </tbody>
      </table>
    </GeotechReportPage>
  );
}
