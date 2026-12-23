"use client";

import type { BrazilianData, BrazilianResults } from "@/lib/geotech/kinds/brazilian";
import { fmt } from "@/lib/geotech/math";
import { GeotechReportPage, cell, headCell, type GeotechReportContext } from "../geotech-report";

/** SL-RA-GJ-7.8/1.13 — one row per specimen, symbol and unit rows under the headings, as the sheet has them. */
export function BrazilianReport({ ctx }: { ctx: GeotechReportContext<BrazilianData, BrazilianResults> }) {
  const { data, results } = ctx;
  const extraMeta = [
    { sq: "METODA E MATURIMIT", en: "METHOD OF CURING", value: data.curingMethod },
    { sq: "KUSHTET E MOSTRËS NË KOHËN E TESTIMIT", en: "CONDITION OF SPECIMEN AT TIME OF TEST", value: data.specimenCondition },
    { sq: "KOHA E MATURIMIT", en: "AGE OF SPECIMEN", value: data.age }
  ].filter((entry) => entry.value);

  const headings: Array<[string, string, string, string]> = [
    ["Mostra", "Specimen", "", ""],
    ["Diametri i mostrës", "Diameter of the specimen", "D", "mm"],
    ["Gjatësia e mostrës", "Length of the specimen", "H", "mm"],
    ["Raporti", "Ratio", "H/D", "-"],
    ["Masa e mostrës në kohën e prodhimit", "Mass at the time of manufacture", "M0", "g"],
    ["Masa e mostrës në kohën e testimit", "Mass at the time of test", "M1", "g"],
    ["Diferenca në përqindje", "Percentage difference", "M1−M0", "%"],
    ["Forca maksimale e ushtruar", "Maximum force", "F", "N"],
    ["Rezistenca në tërheqje", "Indirect tensile strength", "Rit", "MPa"]
  ];

  return (
    <GeotechReportPage ctx={ctx} extraMeta={extraMeta}>
      <table className="official-table mt-3 w-full border-collapse text-[7pt]">
        <thead>
          <tr>
            {headings.map(([sq, en]) => (
              <th key={sq} className={`${headCell} text-center`}>{sq} / <span className="font-normal italic">{en}</span></th>
            ))}
          </tr>
          <tr>
            {headings.map(([sq, , symbol], index) => (
              <th key={sq} className={`${cell} text-center`}>{index === 0 ? <>Simboli / <span className="italic">Symbol</span></> : symbol}</th>
            ))}
          </tr>
          <tr>
            {headings.map(([sq, , , unit], index) => (
              <th key={sq} className={`${cell} text-center font-normal`}>{index === 0 ? <>Njësia / <span className="italic">Unit</span></> : unit}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.specimens.map((s, index) => {
            const r = results.specimens[index];
            return (
              <tr key={index}>
                <td className={`${cell} text-center`}>{s.label || index + 1}</td>
                <td className={`${cell} text-center`}>{fmt(s.diameterMm, 1)}</td>
                <td className={`${cell} text-center`}>{fmt(s.lengthMm, 1)}</td>
                <td className={`${cell} text-center`}>{fmt(r?.ratio, 2)}</td>
                <td className={`${cell} text-center`}>{fmt(s.massManufactureG, 0)}</td>
                <td className={`${cell} text-center`}>{fmt(s.massTestG, 0)}</td>
                <td className={`${cell} text-center`}>{fmt(r?.massChangePercent, 2)}</td>
                <td className={`${cell} text-center`}>{fmt(s.maxForceN, 0)}</td>
                <td className={`${cell} text-center font-bold`}>{fmt(r?.tensileStrengthMpa, 3)}</td>
              </tr>
            );
          })}
          <tr>
            <td className={`${cell} text-right font-bold`} colSpan={8}>Vlera mesatare / <span className="font-normal italic">Average value</span></td>
            <td className={`${cell} text-center font-bold`}>{fmt(results.averageTensileStrengthMpa, 3)}</td>
          </tr>
        </tbody>
      </table>
    </GeotechReportPage>
  );
}
