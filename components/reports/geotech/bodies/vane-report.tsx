"use client";

import type { VaneData, VaneResults } from "@/lib/geotech/kinds/vane";
import { fmt, isNum } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

/**
 * SL-RA-GJ-7.8/1.19 — a parameter table (No. / Parameter / Reference method /
 * Result / Unit), the readings it came from, and the consistency class.
 */
export function VaneReport({ ctx }: { ctx: GeotechReportContext<VaneData, VaneResults> }) {
  const { data, results, record } = ctx;
  const standard = record.standard || ctx.def.defaultStandard;
  const vaneUnit = data.vaneUnit === "kg/cm2" ? "kg/cm²" : "N/cm²";
  const readings = (values: Array<number | undefined>, digits: number) =>
    values.filter(isNum).map((value) => value.toFixed(digits)).join("; ") || "-";

  const rows: Array<[string, string, string, string, string]> = [
    ["Rezistenca në prerje (vane portabël)", "Shear strength (portable vane)", standard, fmt(results.vaneMean, 2), vaneUnit],
    ["Rezistenca në prerje e padrenuar (vane)", "Undrained shear strength (vane)", standard, fmt(results.vaneCuKpa, 1), "kPa"],
    ["Rezistenca në shtypje (penetrometër xhepi)", "Unconfined compressive strength (pocket penetrometer)", "Manuali CONTROLS", fmt(results.penetrometerMean, 2), "kg/cm²"],
    ["Rezistenca në prerje e padrenuar (qu/2)", "Undrained shear strength (qu/2)", "Manuali CONTROLS", fmt(results.penetrometerCuKpa, 1), "kPa"]
  ];

  return (
    <GeotechReportPage ctx={ctx}>
      <table className="official-table mt-3 w-full border-collapse text-[7.5pt]">
        <thead>
          <tr>
            <th className={`${headCell} text-center`}>Nr. / <span className="font-normal italic">No.</span></th>
            <th className={headCell}>Parametri / <span className="font-normal italic">Parameter</span></th>
            <th className={`${headCell} text-center`}>Metoda reference / <span className="font-normal italic">Reference method</span></th>
            <th className={`${headCell} text-center`}>Rezultati / <span className="font-normal italic">Result</span></th>
            <th className={`${headCell} text-center`}>Njësia / <span className="font-normal italic">Unit</span></th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={`${cell} font-bold`} colSpan={5}>
              Rezistenca në prerje e dherave kohezive natyrale / <span className="font-normal italic">Shear strength tests (total stress)</span>
            </td>
          </tr>
          {rows.map(([sq, en, method, result, unit], index) => (
            <tr key={sq}>
              <td className={`${cell} text-center`}>{index + 1}</td>
              <td className={cell}>{sq} / <span className="italic">{en}</span></td>
              <td className={`${cell} text-center`}>{method}</td>
              <td className={`${cell} text-center font-bold`}>{result}</td>
              <td className={`${cell} text-center`}>{unit}</td>
            </tr>
          ))}
          <tr>
            <td className={`${cell} font-bold`} colSpan={5}>
              Përcaktimi i klasifikimit të dherave kohezive / <span className="font-normal italic">Classification</span>
            </td>
          </tr>
          <tr>
            <td className={`${cell} text-center`}>{rows.length + 1}</td>
            <td className={cell}>Konsistenca (cu = {fmt(results.cuKpa, 1)} kPa) / <span className="italic">Consistency</span></td>
            <td className={`${cell} text-center`}>BS EN ISO 14688-2</td>
            <td className={`${cell} text-center font-bold`}>{results.consistencySq ? `${results.consistencySq} / ${results.consistencyEn}` : "-"}</td>
            <td className={`${cell} text-center`}>-</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-1 text-[6.5pt]">
        Leximet / <span className="italic">Readings</span> — vane ({vaneUnit}): {readings(data.vaneReadings, 2)}; penetrometër (kg/cm²): {readings(data.penetrometerReadings, 2)}
      </div>
    </GeotechReportPage>
  );
}
