"use client";

import { CBR_PENETRATIONS, type CbrData, type CbrResults } from "@/lib/geotech/kinds/cbr";
import { fmt, isNum, polyval } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

const W = 250;
const H = 190;
const M = { l: 36, r: 8, t: 8, b: 30 };
const MARKERS = ["circle", "square", "triangle", "circle", "square"] as const;

function Marker({ x, y, kind }: { x: number; y: number; kind: (typeof MARKERS)[number] }) {
  if (kind === "square") return <rect x={x - 2.2} y={y - 2.2} width={4.4} height={4.4} fill="black" />;
  if (kind === "triangle") return <path d={`M${x},${y - 2.8} L${x + 2.6},${y + 2} L${x - 2.6},${y + 2} Z`} fill="black" />;
  return <circle cx={x} cy={y} r={2.3} fill="black" />;
}

function niceMax(value: number) {
  const steps = [1, 2, 2.5, 5, 10];
  const magnitude = 10 ** Math.floor(Math.log10(value || 1));
  for (const step of steps) if (step * magnitude >= value) return step * magnitude;
  return 10 * magnitude;
}

/** Load against penetration for each mould. */
function LoadChart({ results, data }: { results: CbrResults; data: CbrData }) {
  const loads = results.moulds.flatMap((m) => m.loadsKn.filter(isNum));
  if (!loads.length) return null;
  const xMax = 10;
  const yMax = niceMax(Math.max(...loads) * 1.05);
  const sx = (x: number) => M.l + (x / xMax) * (W - M.l - M.r);
  const sy = (y: number) => H - M.b - (y / yMax) * (H - M.t - M.b);
  const yTicks = Array.from({ length: 6 }, (_, i) => (yMax * i) / 5);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {[0, 2, 4, 6, 8, 10].map((x) => (
        <g key={x}>
          <line x1={sx(x)} x2={sx(x)} y1={M.t} y2={H - M.b} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={sx(x)} y={H - M.b + 10} fontSize={7} textAnchor="middle">{x}</text>
        </g>
      ))}
      {yTicks.map((y) => (
        <g key={y}>
          <line x1={M.l} x2={W - M.r} y1={sy(y)} y2={sy(y)} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={M.l - 3} y={sy(y) + 2.5} fontSize={7} textAnchor="end">{Number(y.toFixed(1))}</text>
        </g>
      ))}
      <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="none" stroke="black" strokeWidth={0.7} />
      {[2.5, 5].map((x) => <line key={x} x1={sx(x)} x2={sx(x)} y1={M.t} y2={H - M.b} stroke="#b91c1c" strokeWidth={0.6} strokeDasharray="3 2" />)}
      {results.moulds.map((m, mi) => {
        const pts = [{ x: 0, y: 0 }, ...CBR_PENETRATIONS.map((x, i) => ({ x, y: m.loadsKn[i] }))].filter((p): p is { x: number; y: number } => isNum(p.y));
        if (pts.length < 2) return null;
        return (
          <g key={mi}>
            <path d={pts.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ")} fill="none" stroke="black" strokeWidth={0.9} />
            {pts.slice(1).map((p, i) => <Marker key={i} x={sx(p.x)} y={sy(p.y)} kind={MARKERS[mi % MARKERS.length]} />)}
            <text x={sx(pts[pts.length - 1].x) - 3} y={sy(pts[pts.length - 1].y) - 4} fontSize={6.5} textAnchor="end">{data.moulds[mi]?.blows ?? mi + 1} god.</text>
          </g>
        );
      })}
      <text x={(W + M.l) / 2} y={H - 4} fontSize={7.5} textAnchor="middle">Penetrimi / Penetration (mm)</text>
      <text x={9} y={(H - M.b) / 2} fontSize={7.5} textAnchor="middle" transform={`rotate(-90 9 ${(H - M.b) / 2})`}>Ngarkesa / Load (kN)</text>
    </svg>
  );
}

/** CBR against dry density, with the 95 % and 100 % MDD read-offs. */
function DensityChart({ results, data }: { results: CbrResults; data: CbrData }) {
  const pts = results.moulds.filter((m) => isNum(m.dryDensity) && isNum(m.cbr)) as Array<{ dryDensity: number; cbr: number }>;
  if (!pts.length) return null;
  const mdd = data.maxDryDensity;
  const xs = pts.map((p) => p.dryDensity).concat(isNum(mdd) ? [mdd, mdd * 0.95] : []);
  const x0 = Math.floor((Math.min(...xs) - 0.02) * 50) / 50;
  const x1 = Math.ceil((Math.max(...xs) + 0.02) * 50) / 50;
  const ys = pts.map((p) => p.cbr).concat([results.cbrAt100, results.cbrAt95].filter(isNum));
  const yMax = niceMax(Math.max(...ys) * 1.1);
  const sx = (x: number) => M.l + ((x - x0) / (x1 - x0)) * (W - M.l - M.r);
  const sy = (y: number) => H - M.b - (Math.max(0, Math.min(y, yMax)) / yMax) * (H - M.t - M.b);
  const xTicks: number[] = [];
  const step = x1 - x0 > 0.3 ? 0.1 : 0.05;
  for (let x = Math.ceil(x0 / step) * step; x <= x1 + 1e-9; x += step) xTicks.push(Math.round(x * 100) / 100);
  const yTicks = Array.from({ length: 6 }, (_, i) => (yMax * i) / 5);
  const curve = results.curve;
  const lo = Math.min(...pts.map((p) => p.dryDensity), isNum(mdd) ? mdd * 0.95 : Infinity);
  const hi = Math.max(...pts.map((p) => p.dryDensity), isNum(mdd) ? mdd : -Infinity);
  const path = curve
    ? Array.from({ length: 41 }, (_, i) => lo + ((hi - lo) * i) / 40)
        .map((x, i) => `${i ? "L" : "M"}${sx(x).toFixed(1)},${sy(polyval(curve, x)).toFixed(1)}`)
        .join(" ")
    : "";
  const readOff = (density: number | undefined, value: number | undefined, label: string) =>
    isNum(density) && isNum(value) ? (
      <g key={label}>
        <line x1={sx(density)} x2={sx(density)} y1={H - M.b} y2={sy(value)} stroke="#b91c1c" strokeWidth={0.6} strokeDasharray="3 2" />
        <line x1={M.l} x2={sx(density)} y1={sy(value)} y2={sy(value)} stroke="#b91c1c" strokeWidth={0.6} strokeDasharray="3 2" />
        <text x={sx(density) + 2} y={M.t + 8} fontSize={6.5} fill="#b91c1c">{label}</text>
      </g>
    ) : null;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {xTicks.map((x) => (
        <g key={x}>
          <line x1={sx(x)} x2={sx(x)} y1={M.t} y2={H - M.b} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={sx(x)} y={H - M.b + 10} fontSize={7} textAnchor="middle">{x.toFixed(2)}</text>
        </g>
      ))}
      {yTicks.map((y) => (
        <g key={y}>
          <line x1={M.l} x2={W - M.r} y1={sy(y)} y2={sy(y)} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={M.l - 3} y={sy(y) + 2.5} fontSize={7} textAnchor="end">{Number(y.toFixed(1))}</text>
        </g>
      ))}
      <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="none" stroke="black" strokeWidth={0.7} />
      {path ? <path d={path} fill="none" stroke="black" strokeWidth={1} /> : null}
      {readOff(isNum(mdd) ? mdd * 0.95 : undefined, results.cbrAt95, "95%")}
      {readOff(mdd, results.cbrAt100, "100%")}
      {pts.map((p, i) => <circle key={i} cx={sx(p.dryDensity)} cy={sy(p.cbr)} r={2.3} fill="black" />)}
      <text x={(W + M.l) / 2} y={H - 4} fontSize={7.5} textAnchor="middle">Densiteti i thatë / Dry density (g/cm³)</text>
      <text x={9} y={(H - M.b) / 2} fontSize={7.5} textAnchor="middle" transform={`rotate(-90 9 ${(H - M.b) / 2})`}>CBR (%)</text>
    </svg>
  );
}

/** SL-RA-GJ-7.8/1.4 — Proctor reference, the three moulds, the two graphs and the CBR at 95 / 100 % MDD. */
export function CbrReport({ ctx }: { ctx: GeotechReportContext<CbrData, CbrResults> }) {
  const { data, results } = ctx;
  const moulds = results.moulds;
  const row = (label: string, unit: string, values: Array<number | undefined>, digits: number, bold = false) => (
    <tr className={bold ? "font-bold" : ""}>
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
          sq: "PROCTOR - CBR",
          en: "PROCTOR - CBR",
          value: [
            data.proctorMethod,
            isNum(data.maxDryDensity) ? `MDD = ${fmt(data.maxDryDensity, 3)} g/cm³` : "",
            isNum(data.optimumMoisture) ? `OMC = ${fmt(data.optimumMoisture, 2)} %` : ""
          ]
            .filter(Boolean)
            .join("; ")
        }
      ]}
    >
      <table className="official-table mt-3 w-full border-collapse text-[7pt]">
        <thead>
          <tr>
            <th className={headCell}>Përshkrimi / <span className="font-normal italic">Description</span></th>
            <th className={`${headCell} text-center`}>Njësia / <span className="font-normal italic">Unit</span></th>
            {moulds.map((_, i) => <th key={i} className={`${headCell} text-center`}>Fustela / <span className="font-normal italic">Mould</span> {i + 1}</th>)}
          </tr>
        </thead>
        <tbody>
          {row("Nr. i goditjeve / No. of blows", "n°", data.moulds.map((m) => m.blows), 0)}
          {row("Densiteti i lagur / Wet density", "g/cm³", moulds.map((m) => m.wetDensity), 3)}
          {row("Lagështia / Moisture content", "%", moulds.map((m) => m.waterContent), 2)}
          {row("Densiteti i thatë / Dry density", "g/cm³", moulds.map((m) => m.dryDensity), 3)}
          {row("Ngjeshja / Degree of compaction", "% MDD", moulds.map((m) => m.compaction), 1)}
          {row("CBR në 2.5 mm / CBR at 2.5 mm", "%", moulds.map((m) => m.cbr25), 1)}
          {row("CBR në 5.0 mm / CBR at 5.0 mm", "%", moulds.map((m) => m.cbr50), 1)}
          {row(`CBR pas ${data.soakDays ?? 4} ditësh / CBR after ${data.soakDays ?? 4} days`, "%", moulds.map((m) => m.cbr), 1, true)}
          {row("Fryrja / Swelling", "%", moulds.map((m) => m.swellPercent), 2)}
        </tbody>
      </table>

      <div className="mt-2 grid grid-cols-2 gap-3">
        <LoadChart results={results} data={data} />
        <DensityChart results={results} data={data} />
      </div>

      <table className="official-table mt-2 w-full border-collapse text-[7.5pt]">
        <thead>
          <tr>
            <th className={headCell}>Parametri / <span className="font-normal italic">Parameter</span></th>
            <th className={`${headCell} text-center`}>Njësia / <span className="font-normal italic">Unit</span></th>
            <th className={`${headCell} text-center`}>Rezultati / <span className="font-normal italic">Result</span></th>
          </tr>
        </thead>
        <tbody>
          <tr className="font-bold">
            <td className={cell}>CBR në 100% të densitetit maksimal / <span className="font-normal italic">CBR at 100% max. dry density</span></td>
            <td className={`${cell} text-center`}>%</td>
            <td className={`${cell} text-center`}>{fmt(results.cbrAt100, 1)}</td>
          </tr>
          <tr className="font-bold">
            <td className={cell}>CBR në 95% të densitetit maksimal / <span className="font-normal italic">CBR at 95% max. dry density</span></td>
            <td className={`${cell} text-center`}>%</td>
            <td className={`${cell} text-center`}>{fmt(results.cbrAt95, 1)}</td>
          </tr>
          <tr>
            <td className={cell}>Fryrja maksimale / <span className="italic">Maximum swelling</span></td>
            <td className={`${cell} text-center`}>%</td>
            <td className={`${cell} text-center`}>{fmt(results.maxSwell, 2)}</td>
          </tr>
        </tbody>
      </table>
    </GeotechReportPage>
  );
}
