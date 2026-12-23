"use client";

import type { HydrometerData, HydrometerResults } from "@/lib/geotech/kinds/hydrometer";
import { fmt, isNum } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";
import { LogGradingChart } from "./sieve-report";

const HYDROMETER_BANDS = [
  { from: 0.0001, to: 0.002, label: "Argjilë / Clay" },
  { from: 0.002, to: 0.075, label: "Lym / Silt" },
  { from: 0.075, to: 4.75, label: "Rërë / Sand" },
  { from: 4.75, to: 75, label: "Zhavorr / Pebbles" },
  { from: 75, to: 1000, label: "Popla" }
];

/**
 * SL-RA-GJ-7.8/1.5 — two sheets, as the lab's form: page 1 the sieve and
 * hydrometer tables with the correction factors and calibration; page 2 the
 * soil fractions and the combined grading diagram.
 */
export function HydrometerReport({ ctx }: { ctx: GeotechReportContext<HydrometerData, HydrometerResults> }) {
  const { data, results } = ctx;
  const sieveRows = data.sieves
    .map((row, index) => ({ row, result: results.sieves[index] }))
    .sort((a, b) => (b.row.sizeMm ?? -1) - (a.row.sizeMm ?? -1));
  const readings = data.readings
    .map((row, index) => ({ row, result: results.readings[index] }))
    .filter(({ row }) => isNum(row.reading));
  const curve = [
    ...sieveRows.filter(({ row, result }) => isNum(row.sizeMm) && isNum(result?.passingPercent)).map(({ row, result }) => ({ size: row.sizeMm as number, passing: result!.passingPercent as number })),
    ...readings.filter(({ result }) => isNum(result?.diameterMm) && isNum(result?.totalPercent)).map(({ result }) => ({ size: result!.diameterMm as number, passing: result!.totalPercent as number }))
  ];
  const param = (label: string, value: number | undefined, unit = "", digits = 2) => (
    <tr>
      <td className={cell}>{label}</td>
      <td className={`${cell} text-center`}>{fmt(value, digits)}{unit ? ` ${unit}` : ""}</td>
    </tr>
  );

  return (
    <>
      <GeotechReportPage ctx={ctx} page="1/2">
        <div className="mt-2 grid grid-cols-[1fr_190px] gap-3">
          <table className="official-table w-full border-collapse text-[6.5pt]">
            <thead>
              <tr>
                <th className={`${headCell} text-center`} colSpan={2}>Hapja e sitës / <span className="font-normal italic">Sieve aperture</span></th>
                <th className={`${headCell} text-center`}>Pesha e grimcave / <span className="font-normal italic">Weight of grains</span> (g)</th>
                <th className={`${headCell} text-center`}>Mbetja / <span className="font-normal italic">Retained</span> (%)</th>
                <th className={`${headCell} text-center`}>Kalimi / <span className="font-normal italic">Passing</span> (%)</th>
              </tr>
              <tr>
                <th className={`${headCell} text-center`}>(in)</th>
                <th className={`${headCell} text-center`}>(mm)</th>
                <th className={headCell} colSpan={3} />
              </tr>
            </thead>
            <tbody>
              {sieveRows.map(({ row, result }, index) => (
                <tr key={index}>
                  <td className={`${cell} text-center`}>{row.label ?? ""}</td>
                  <td className={`${cell} text-center`}>{row.sizeMm ?? "-"}</td>
                  <td className={`${cell} text-center`}>{fmt(row.retainedG, 2)}</td>
                  <td className={`${cell} text-center`}>{fmt(result?.retainedPercent, 2)}</td>
                  <td className={`${cell} text-center`}>{fmt(result?.passingPercent, 1)}</td>
                </tr>
              ))}
              <tr>
                <td className={`${cell} text-center`} colSpan={2}>&lt; 0.075</td>
                <td className={`${cell} text-center`}>{fmt(results.finesG, 2)}</td>
                <td className={`${cell} text-center`}>{fmt(results.finesPassingPercent, 1)}</td>
                <td className={cell} />
              </tr>
              <tr>
                <td className={cell} colSpan={2}>Shuma / <span className="italic">Sum</span> (g)</td>
                <td className={`${cell} text-center`}>{fmt(results.sumRetainedG, 2)}</td>
                <td className={cell} colSpan={2} />
              </tr>
              <tr>
                <td className={cell} colSpan={2}>Pesha fillestare / <span className="italic">Initial weight</span> (g)</td>
                <td className={`${cell} text-center`}>{fmt(data.sieveInitialMassG, 2)}</td>
                <td className={cell} colSpan={2} />
              </tr>
            </tbody>
          </table>
          <table className="official-table w-full self-start border-collapse text-[6.5pt]">
            <thead>
              <tr><th className={headCell} colSpan={2}>Faktorët e korrigjimit / <span className="font-normal italic">Correction factors</span></th></tr>
            </thead>
            <tbody>
              {param("Agjenti shpërndarës / Dispersing agent Cd", data.dispersantCorrection)}
              {param("Menisku / Meniscus Cm", data.meniscusCorrection)}
              {param("Temperatura / Temperature intercept", data.temperatureIntercept)}
              {param("Temperatura / Temperature slope", data.temperatureSlope)}
              <tr><th className={headCell} colSpan={2}>Karakteristikat fizike / <span className="font-normal italic">Physical characteristics</span></th></tr>
              {param("Pesha e tharë / Dried weight", data.driedMassG, "g")}
              {param("Pesha specifike / Specific weight", data.specificGravity, "g/cm³", 3)}
              <tr><th className={headCell} colSpan={2}>Kalibrimi i hidrometrit / <span className="font-normal italic">Hydrometer calibration</span></th></tr>
              {param("Intercept", data.calibrationIntercept, "", 3)}
              {param("Slope", data.calibrationSlope, "", 3)}
            </tbody>
          </table>
        </div>

        <div className="mt-2 text-center text-[7.5pt] font-bold">Analiza e hidrometrisë / <span className="italic font-normal">Hydrometer analysis</span></div>
        <table className="official-table mt-1 w-full border-collapse text-[6.5pt]">
          <thead>
            <tr>
              <th className={`${headCell} text-center`}>Data / <span className="font-normal italic">Date</span></th>
              <th className={`${headCell} text-center`}>Ora / <span className="font-normal italic">Hour</span></th>
              <th className={`${headCell} text-center`}>Koha / <span className="font-normal italic">Time</span> (min)</th>
              <th className={`${headCell} text-center`}>Temp. (°C)</th>
              <th className={`${headCell} text-center`}>Leximi / <span className="font-normal italic">Reading</span> R</th>
              <th className={`${headCell} text-center`}>R′ = R + Cm</th>
              <th className={`${headCell} text-center`}>Korr. temp. / <span className="font-normal italic">Temp. corr.</span></th>
              <th className={`${headCell} text-center`}>Diametri / <span className="font-normal italic">Diameter</span> (mm)</th>
              <th className={`${headCell} text-center`}>E pjesshme / <span className="font-normal italic">Partial</span> (%)</th>
              <th className={`${headCell} text-center`}>Totale / <span className="font-normal italic">Total</span> (%)</th>
            </tr>
          </thead>
          <tbody>
            {readings.map(({ row, result }, index) => (
              <tr key={index}>
                <td className={`${cell} text-center`}>{index === 0 && data.startDate ? data.startDate.split("-").reverse().join(".") : ""}</td>
                <td className={`${cell} text-center`}>{row.clock ?? ""}</td>
                <td className={`${cell} text-center`}>{row.timeMin ?? "-"}</td>
                <td className={`${cell} text-center`}>{fmt(row.temperatureC, 2)}</td>
                <td className={`${cell} text-center`}>{fmt(row.reading, 2)}</td>
                <td className={`${cell} text-center`}>{fmt(result?.correctedReading, 2)}</td>
                <td className={`${cell} text-center`}>{fmt(result?.temperatureCorrection, 2)}</td>
                <td className={`${cell} text-center`}>{fmt(result?.diameterMm, 5)}</td>
                <td className={`${cell} text-center`}>{fmt(result?.partialPercent, 2)}</td>
                <td className={`${cell} text-center`}>{fmt(result?.totalPercent, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </GeotechReportPage>

      <GeotechReportPage ctx={ctx} page="2/2" continuation footer={false}>
        <div className="mt-4 text-center text-[8pt] font-bold">
          ANALIZA E HIDROMETRISË DHE SHPËRNDARJES SË GRIMCAVE ME SITA / <span className="italic font-normal">GRAIN ANALYSIS DIAGRAM</span>
        </div>
        <div className="mt-1 text-[7pt]">
          Nr. regjistri / <span className="italic">Register No.</span>: <b>{ctx.sample?.sampleCode ?? "-"}</b>
          {ctx.record.samplingLocation ? <> · Vendi / <span className="italic">Location</span>: <b>{ctx.record.samplingLocation}</b></> : null}
          {ctx.record.boreholeNo ? <> · Shpimi / <span className="italic">Borehole</span>: <b>{ctx.record.boreholeNo}</b></> : null}
          {ctx.record.depth ? <> · Thellësia / <span className="italic">Depth</span>: <b>{ctx.record.depth}</b></> : null}
        </div>
        <table className="official-table mt-2 w-full border-collapse text-[7pt]">
          <thead>
            <tr>
              <th className={`${headCell} text-center`}>Argjilë / <span className="font-normal italic">Clay</span></th>
              <th className={`${headCell} text-center`}>Lym / <span className="font-normal italic">Silt</span></th>
              <th className={`${headCell} text-center`}>Argjilë + lym / <span className="font-normal italic">Silt + clay</span></th>
              <th className={`${headCell} text-center`}>Rërë / <span className="font-normal italic">Sand</span></th>
              <th className={`${headCell} text-center`}>Zhavorre / <span className="font-normal italic">Pebbles</span></th>
              <th className={`${headCell} text-center`}>Popla / <span className="font-normal italic">Boulders</span></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {[results.clayPercent, results.siltPercent, results.finesPercent, results.sandPercent, results.gravelPercent, results.bouldersPercent].map((value, index) => (
                <td key={index} className={`${cell} text-center font-semibold`}>{fmt(value, 2)} %</td>
              ))}
            </tr>
          </tbody>
        </table>
        <div className="mt-4">
          <LogGradingChart points={curve} minSize={0.001} maxSize={100} bands={HYDROMETER_BANDS} xLabel="Diametri i grimcave / Diameter of grains [mm]" height={300} />
        </div>
      </GeotechReportPage>
    </>
  );
}
