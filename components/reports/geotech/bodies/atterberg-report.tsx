"use client";

import { useId } from "react";
import { aLine, ATTERBERG_CLASS_LABELS, type AtterbergData, type AtterbergResults } from "@/lib/geotech/kinds/atterberg";
import { fmt, isNum } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

const W = 250;
const H = 190;
const M = { l: 34, r: 8, t: 8, b: 30 };

/** Flow curve: water content against blows on a log axis (or against cone penetration). */
function FlowCurve({ data, results }: { data: AtterbergData; results: AtterbergResults }) {
  const clipId = useId();
  const cone = data.method === "cone";
  const pts = data.liquidTrials
    .map((t, i) => ({ n: t.blowsOrPenetration, w: results.liquid[i]?.waterContent }))
    .filter((p): p is { n: number; w: number } => isNum(p.n) && p.n > 0 && isNum(p.w));
  if (!pts.length) return null;
  const tx = (n: number) => (cone ? n : Math.log10(n));
  const [x0, x1] = cone ? [10, 30] : [Math.log10(10), Math.log10(100)];
  const ws = pts.map((p) => p.w).concat(isNum(results.liquidLimit) ? [results.liquidLimit] : []);
  const yMin = Math.floor(Math.min(...ws) / 5) * 5 - 5;
  const yMax = Math.ceil(Math.max(...ws) / 5) * 5 + 5;
  const sx = (x: number) => M.l + ((x - x0) / (x1 - x0)) * (W - M.l - M.r);
  const sy = (y: number) => H - M.b - ((y - yMin) / (yMax - yMin)) * (H - M.t - M.b);
  const xTicks = cone ? [10, 15, 20, 25, 30] : [10, 15, 20, 25, 30, 40, 50, 60, 80, 100];
  const yTicks: number[] = [];
  for (let y = yMin; y <= yMax; y += 5) yTicks.push(y);
  const fit = results.flowCurve;
  const target = cone ? 20 : 25;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {xTicks.map((x) => (
        <g key={x}>
          <line x1={sx(tx(x))} x2={sx(tx(x))} y1={M.t} y2={H - M.b} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={sx(tx(x))} y={H - M.b + 10} fontSize={7} textAnchor="middle">{x}</text>
        </g>
      ))}
      {yTicks.map((y) => (
        <g key={y}>
          <line x1={M.l} x2={W - M.r} y1={sy(y)} y2={sy(y)} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={M.l - 3} y={sy(y) + 2.5} fontSize={7} textAnchor="end">{y}</text>
        </g>
      ))}
      <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="none" stroke="black" strokeWidth={0.7} />
      <clipPath id={clipId}>
        <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
      </clipPath>
      {fit ? (
        <line
          x1={sx(x0)}
          y1={sy(fit.slope * x0 + fit.intercept)}
          x2={sx(x1)}
          y2={sy(fit.slope * x1 + fit.intercept)}
          stroke="black"
          strokeWidth={1}
          clipPath={`url(#${clipId})`}
        />
      ) : null}
      {isNum(results.liquidLimit) && results.liquidLimit >= yMin && results.liquidLimit <= yMax ? (
        <g stroke="#b91c1c" strokeWidth={0.7} strokeDasharray="3 2">
          <line x1={sx(tx(target))} x2={sx(tx(target))} y1={H - M.b} y2={sy(results.liquidLimit)} />
          <line x1={M.l} x2={sx(tx(target))} y1={sy(results.liquidLimit)} y2={sy(results.liquidLimit)} />
        </g>
      ) : null}
      {pts.map((p, i) => <circle key={i} cx={sx(tx(p.n))} cy={sy(p.w)} r={2.3} fill="black" />)}
      <text x={(W + M.l) / 2} y={H - 4} fontSize={7.5} textAnchor="middle">{cone ? "Penetrimi / Penetration (mm)" : "Nr. i goditjeve / Number of blows"}</text>
      <text x={9} y={(H - M.b) / 2} fontSize={7.5} textAnchor="middle" transform={`rotate(-90 9 ${(H - M.b) / 2})`}>w (%)</text>
    </svg>
  );
}

/** Casagrande plasticity chart with the A-line, the U-line and this soil's point. */
function PlasticityChart({ results }: { results: AtterbergResults }) {
  const sx = (ll: number) => M.l + (ll / 100) * (W - M.l - M.r);
  const sy = (pi: number) => H - M.b - (pi / 60) * (H - M.t - M.b);
  const ll = results.liquidLimit;
  const pi = results.plasticityIndex;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {[0, 20, 40, 60, 80, 100].map((x) => (
        <g key={x}>
          <line x1={sx(x)} x2={sx(x)} y1={M.t} y2={H - M.b} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={sx(x)} y={H - M.b + 10} fontSize={7} textAnchor="middle">{x}</text>
        </g>
      ))}
      {[0, 10, 20, 30, 40, 50, 60].map((y) => (
        <g key={y}>
          <line x1={M.l} x2={W - M.r} y1={sy(y)} y2={sy(y)} stroke="#d4d4d4" strokeWidth={0.5} />
          <text x={M.l - 3} y={sy(y) + 2.5} fontSize={7} textAnchor="end">{y}</text>
        </g>
      ))}
      <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="none" stroke="black" strokeWidth={0.7} />
      {/* A-line PI = 0.73(LL − 20), from PI = 4; U-line PI = 0.9(LL − 8). */}
      <line x1={sx(25.48)} y1={sy(4)} x2={sx(100)} y2={sy(aLine(100))} stroke="black" strokeWidth={1} />
      <line x1={sx(16)} y1={sy(7.2)} x2={sx(74.7)} y2={sy(60)} stroke="black" strokeWidth={0.7} strokeDasharray="4 2" />
      <line x1={sx(50)} y1={sy(0)} x2={sx(50)} y2={sy(60)} stroke="black" strokeWidth={0.7} />
      <text x={sx(88)} y={sy(aLine(88)) + 10} fontSize={7}>A</text>
      <text x={sx(68)} y={sy(56)} fontSize={7}>U</text>
      <text x={sx(35)} y={sy(22)} fontSize={7} textAnchor="middle">CL</text>
      <text x={sx(72)} y={sy(45)} fontSize={7} textAnchor="middle">CH</text>
      <text x={sx(38)} y={sy(4)} fontSize={7} textAnchor="middle">ML</text>
      <text x={sx(75)} y={sy(14)} fontSize={7} textAnchor="middle">MH</text>
      {isNum(ll) && isNum(pi) && ll >= 0 && ll <= 100 && pi >= 0 && pi <= 60 ? (
        <circle cx={sx(ll)} cy={sy(pi)} r={3} fill="#b91c1c" />
      ) : null}
      <text x={(W + M.l) / 2} y={H - 4} fontSize={7.5} textAnchor="middle">Kufiri i rrjedhshmërisë / Liquid limit LL (%)</text>
      <text x={9} y={(H - M.b) / 2} fontSize={7.5} textAnchor="middle" transform={`rotate(-90 9 ${(H - M.b) / 2})`}>PI (%)</text>
    </svg>
  );
}

/** SL-RA-GJ-7.8/1.11 — liquid and plastic limit blocks, the plasticity graph and the plasticity index. */
export function AtterbergReport({ ctx }: { ctx: GeotechReportContext<AtterbergData, AtterbergResults> }) {
  const { data, results } = ctx;
  const cone = data.method === "cone";
  const ll = data.liquidTrials;
  const np = results.nonPlastic;

  return (
    <GeotechReportPage ctx={ctx}>
      <table className="official-table mt-3 w-full border-collapse text-[7pt]">
        <thead>
          <tr>
            <th className={`${headCell} text-center`} colSpan={2 + ll.length}>Kufiri i rrjedhshmërisë / <span className="font-normal italic">Liquid limit</span></th>
            <th className={`${headCell} text-center`} colSpan={4}>Limiti i plasticitetit / <span className="font-normal italic">Plastic limit</span></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={cell}>{cone ? "Penetrimi / Penetration" : "Goditjet / Blows"}</td>
            <td className={`${cell} text-center`}>{cone ? "mm" : "n°"}</td>
            {ll.map((t, i) => <td key={i} className={`${cell} text-center`}>{fmt(t.blowsOrPenetration, cone ? 1 : 0)}</td>)}
            <td className={cell}>Përmbajtja e lagështisë / Water content</td>
            <td className={`${cell} text-center`}>%</td>
            {[0, 1].map((i) => <td key={i} className={`${cell} text-center`}>{np ? "NP" : fmt(results.plastic[i]?.waterContent, 2)}</td>)}
          </tr>
          <tr>
            <td className={cell}>Përmbajtja e lagështisë / Water content</td>
            <td className={`${cell} text-center`}>%</td>
            {results.liquid.map((r, i) => <td key={i} className={`${cell} text-center`}>{fmt(r.waterContent, 2)}</td>)}
            <td className={`${cell} font-bold`}>Limiti i plasticitetit / Plastic limit</td>
            <td className={`${cell} text-center`}>%</td>
            <td className={`${cell} text-center font-bold`} colSpan={2}>{np ? "NP" : fmt(results.plasticLimit, 1)}</td>
          </tr>
          <tr>
            <td className={`${cell} font-bold`}>Kufiri i rrjedhshmërisë / Liquid limit</td>
            <td className={`${cell} text-center`}>%</td>
            <td className={`${cell} text-center font-bold`} colSpan={ll.length}>{fmt(results.liquidLimit, 1)}</td>
            <td className={cell}>Pasiguria në matje / Measurement uncertainty</td>
            <td className={`${cell} text-center`}>%</td>
            <td className={`${cell} text-center`} colSpan={2}>{data.plUncertainty ? `± ${data.plUncertainty}` : "-"}</td>
          </tr>
          <tr>
            <td className={cell}>Pasiguria në matje / Measurement uncertainty</td>
            <td className={`${cell} text-center`}>%</td>
            <td className={`${cell} text-center`} colSpan={ll.length}>{data.llUncertainty ? `± ${data.llUncertainty}` : "-"}</td>
            <td className={cell} colSpan={4} />
          </tr>
        </tbody>
      </table>

      <div className="mt-2 text-center text-[8pt] font-bold">GRAFIKU I PLASTICITETIT / <span className="font-normal italic">GRAPH OF PLASTICITY</span></div>
      <div className="mt-1 grid grid-cols-2 gap-3">
        <FlowCurve data={data} results={results} />
        <PlasticityChart results={results} />
      </div>

      <table className="official-table mt-2 w-full border-collapse text-[7.5pt]">
        <tbody>
          <tr>
            <td className={`${cell} font-bold`}>Indeksi i plasticitetit / <span className="italic font-normal">Plasticity index</span> PI = LL − PL</td>
            <td className={`${cell} text-center`}>%</td>
            <td className={`${cell} text-center font-bold`}>{np ? "NP" : fmt(results.plasticityIndex, 1)}</td>
          </tr>
          {results.classification ? (
            <tr>
              <td className={cell}>Klasifikimi sipas grafikut të plasticitetit / <span className="italic">Plasticity chart classification</span></td>
              <td className={`${cell} text-center`}>-</td>
              <td className={`${cell} text-center`}>{ATTERBERG_CLASS_LABELS[results.classification]}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </GeotechReportPage>
  );
}
