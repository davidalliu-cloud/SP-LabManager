"use client";

import type { Client, LabTest, Project, Report, Sample, StaticPlateTest, StaticPlateLayerType } from "@/lib/types";
import { formatEuropeanDate } from "@/lib/date-format";
import {
  OfficialReportShell,
  OfficialMetaGrid,
  OfficialEnvironmental,
  OfficialAsterisk,
  OfficialNotesAndFooter,
  samplingOperator
} from "./report-shared";
import type { OfficialMetaEntry } from "./report-shared";

/**
 * Static plate load test — SL-RA-GJ-7.8/1.6, CNR B.U. 146.
 *
 * A replica of the laboratory's own "Load plate" template. One report per tested
 * point: the report's sequence number is the point it certifies. The loading
 * curve is printed step by step — pressure, force, the three comparators'
 * settlements, their mean and the progressive settlement — and the deformation
 * modulus Me is read over the 0.10 MN/m² step the layer fixes.
 */

const cell = "border border-black px-1 py-0.5";
const headCell = "border border-black px-1 py-0.5 font-bold";

/** The pressures the modulus is read between, by layer. Matches deriveStaticPlateResults. */
const MODULUS_STEP: Record<StaticPlateLayerType, { low: number; high: number }> = {
  natural: { low: 0.05, high: 0.15 },
  subbase: { low: 0.15, high: 0.25 },
  base: { low: 0.25, high: 0.35 }
};

function show(value?: number | string, digits?: number) {
  if (value === undefined || value === null || value === "") return "-";
  return typeof value === "number" && digits !== undefined ? value.toFixed(digits) : String(value);
}

export function StaticPlateReportPreview({
  report,
  test,
  sample,
  client,
  project,
  staticPlate
}: {
  report: Report;
  test?: LabTest;
  sample?: Sample;
  client?: Client;
  project?: Project;
  staticPlate: StaticPlateTest;
}) {
  const s = staticPlate;
  // One report per point: the report's sequence number (1-based) selects the
  // point it certifies. An empty object keeps the template drawing its "-" rows
  // if a point is somehow missing rather than throwing.
  const point =
    s.points?.[(report.reportSequence ?? 1) - 1] ?? s.points?.[0] ?? ({} as (typeof s.points)[number]);
  const layerType: StaticPlateLayerType = point.layerType ?? "subbase";
  const stepPressures = MODULUS_STEP[layerType];
  const plateDiameterM = s.plateDiameterM ?? 0.3;
  const issueDate = report.issuedAt || report.approvedAt || s.testEndDate || sample?.reportDueDate;

  const entries: OfficialMetaEntry[] = [
    { sq: "Nr. REGJISTRI", en: "REGISTER No.", value: sample?.sampleCode },
    { sq: "KLIENTI", en: "PURCHASER", value: client?.clientName },
    { sq: "ADRESA", en: "ADRESS", value: client?.address },
    { sq: "KONTAKTET", en: "CONTACT", value: [client?.phone, client?.email].filter(Boolean).join(" ; ") },
    { sq: "OBJEKTI", en: "OBJECT", value: project?.projectName },
    { sq: "SHTRESA", en: "LAYER", value: point.layer || s.layer },
    { sq: "PIKA E TESTIMIT", en: "TEST POINT", value: point.pointLabel },
    { sq: "DATA E MARRJES SË POROSISË", en: "ORDER DATE", value: formatEuropeanDate(s.orderDate) },
    {
      sq: "DATA E TESTIMIT",
      en: "TESTING DATE",
      value: [formatEuropeanDate(s.testStartDate), formatEuropeanDate(s.testEndDate)]
        .filter((part) => part && part !== "-")
        .join(" – ")
    },
    {
      sq: "TESTI",
      en: "TEST",
      value:
        "MODULI I DEFORMIMIT - PJASTRA STATIKE* / MODULE OF DEFORMATION - STATIC PLATE (300 mmØ plate)*"
    },
    { sq: "DIAMETRI I PJASTRES", en: "PLATE DIAMETER", value: `${plateDiameterM.toFixed(3)} m` },
    { sq: "STANDARDI I TESTIMIT", en: "TEST STANDARD", value: test?.standard || s.standard || "CNR B.U. 146" },
    {
      sq: "VENDI KU ËSHTË PERFORMUAR TESTI",
      en: "TESTING LOCATION",
      value: s.testingLocation || "Në terren / In Field"
    }
  ];

  const rows = point.rows ?? [];

  const resultRows: Array<{ sq: string; en: string; symbol: string; unit: string; value?: string }> = [
    {
      sq: `Ulja për presion ${stepPressures.low.toFixed(2)} MN/m²`,
      en: `Settlement at ${stepPressures.low.toFixed(2)} MN/m²`,
      symbol: `S${stepPressures.low.toFixed(2)}`,
      unit: "mm",
      value: show(point.settlementLow, 2)
    },
    {
      sq: `Ulja për presion ${stepPressures.high.toFixed(2)} MN/m²`,
      en: `Settlement at ${stepPressures.high.toFixed(2)} MN/m²`,
      symbol: `S${stepPressures.high.toFixed(2)}`,
      unit: "mm",
      value: show(point.settlementHigh, 2)
    },
    {
      sq: "Moduli i deformimit",
      en: "Deformation modulus",
      symbol: `Me = D / [10·(S${stepPressures.high.toFixed(2)} − S${stepPressures.low.toFixed(2)})]`,
      unit: "MPa",
      value: show(point.modulusMpa, 2)
    },
    {
      sq: "Pasiguria në matje",
      en: "Measurement uncertainty",
      symbol: "U",
      unit: "MPa",
      value: show(point.uncertaintyMpa, 2)
    }
  ];

  return (
    <OfficialReportShell
      report={report}
      code="SL-RA-GJ-7.8/1.6"
      version="7"
      effectiveDate="06.02.2023"
      title="RAPORT TESTIM / TEST REPORT"
      className="compact-official-report"
    >
      <OfficialMetaGrid entries={entries} />
      <div className="official-meta mt-1 grid grid-cols-[315px_1fr] gap-x-8 gap-y-0.5 text-[10pt] leading-[1.15]">
        <OfficialEnvironmental
          temperature={s.temperature}
          humidity={s.humidity}
          humidityLabel={<>Lagështia relative / <span className="italic">Relative Humidity</span></>}
        />
      </div>

      <table className="official-table mt-2 w-full border-collapse text-[7px]">
        <thead>
          <tr>
            <th className={`${headCell} text-center`} rowSpan={2}>
              Presioni / <span className="font-normal italic">Pressure</span>
              <br />
              σₒ (MPa = MN/m²)
            </th>
            <th className={`${headCell} text-center`} rowSpan={2}>
              Forca / <span className="font-normal italic">Force</span>
              <br />
              F (kN)
            </th>
            <th className={`${headCell} text-center`} colSpan={3}>
              Ulja / <span className="font-normal italic">Settlement</span> (mm)
            </th>
            <th className={`${headCell} text-center`} rowSpan={2}>
              Mes. / <span className="font-normal italic">Avg.</span>
              <br />
              (mm)
            </th>
            <th className={`${headCell} text-center`} rowSpan={2}>
              Mesatarja progresive
              <br />
              <span className="font-normal italic">Average progressive</span> Sc (mm)
            </th>
          </tr>
          <tr>
            <th className={`${headCell} text-center`}>S1</th>
            <th className={`${headCell} text-center`}>S2</th>
            <th className={`${headCell} text-center`}>S3</th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, index) => (
              <tr key={index}>
                <td className={`${cell} text-center`}>{show(row.pressureMpa, 2)}</td>
                <td className={`${cell} text-center`}>{show(row.forceKn, 2)}</td>
                <td className={`${cell} text-center`}>{show(row.settlement1, 2)}</td>
                <td className={`${cell} text-center`}>{show(row.settlement2, 2)}</td>
                <td className={`${cell} text-center`}>{show(row.settlement3, 2)}</td>
                <td className={`${cell} text-center`}>{show(row.averageSettlement, 2)}</td>
                <td className={`${cell} text-center font-bold`}>{show(row.progressiveSettlement, 2)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td className={`${cell} text-center`} colSpan={7}>
                -
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <table className="official-table mt-3 w-full border-collapse text-[8px]">
        <thead>
          <tr>
            <th className={headCell}>
              Parametri / <span className="font-normal italic">Parameter</span>
            </th>
            <th className={`${headCell} text-center`}>
              Simboli / <span className="font-normal italic">Symbol</span>
            </th>
            <th className={`${headCell} text-center`}>
              Njësia / <span className="font-normal italic">Unit</span>
            </th>
            <th className={`${headCell} text-center`}>
              Vlera / <span className="font-normal italic">Value</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {resultRows.map((row) => (
            <tr key={row.symbol} className={row.symbol.startsWith("Me") ? "font-bold" : ""}>
              <td className={cell}>
                {row.sq} / <span className="italic">{row.en}</span>
              </td>
              <td className={`${cell} text-center`}>{row.symbol}</td>
              <td className={`${cell} text-center`}>{row.unit}</td>
              <td className={`${cell} text-center`}>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {s.instrumentModel || s.instrumentSerial ? (
        <div className="mt-1 text-[7px]">
          Pajisja / <span className="italic">Instrument</span>:{" "}
          {[s.instrumentModel, s.instrumentSerial && `S/N ${s.instrumentSerial}`].filter(Boolean).join(", ")}
        </div>
      ) : null}

      <OfficialAsterisk />
      <OfficialNotesAndFooter
        sampledBy={samplingOperator(sample)}
        layout="flow"
        notes={s.notes}
        issueDate={issueDate}
        testedBy={s.technicianName}
        responsible={s.checkedBy}
      />
    </OfficialReportShell>
  );
}
