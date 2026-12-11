"use client";

import type { Client, LabTest, Project, Report, Sample, DynamicPlateTest } from "@/lib/types";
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
 * Dynamic plate load test — SL-RA-GJ-7.8/1.7, TP BF-StB Part B 8.3.
 *
 * A replica of the laboratory's own "Dynamic plate" (light weight deflectometer)
 * template. One report per tested point: the report's sequence number is the
 * point it certifies. Three measuring drops are printed — the settlement
 * amplitude Sc, the settlement velocity v and their ratio Sc/v, each with its
 * mean — and the dynamic deformation modulus Evd the instrument reports. The
 * settlement-time pulse diagram is drawn from the mean amplitude and the mean
 * Sc/v, the same way the template plots it.
 */

const cell = "border border-black px-1 py-0.5";
const headCell = "border border-black px-1 py-0.5 font-bold";

function show(value?: number | string, digits?: number) {
  if (value === undefined || value === null || value === "") return "-";
  return typeof value === "number" && digits !== undefined ? value.toFixed(digits) : String(value);
}

/** Round v up to the next multiple of step, never below step itself. */
function niceCeil(value: number, step: number) {
  if (!Number.isFinite(value) || value <= 0) return step;
  return Math.ceil(value / step - 1e-9) * step;
}

/**
 * The settlement–time diagram from the laboratory's template: time across the
 * bottom, the plate's settlement down the side. The impact drives the plate
 * down to its mean amplitude Sc at the mid-point of the pulse (time = mean
 * Sc/v) and it rebounds to zero, so the curve is a smooth symmetric dip. Drawn
 * as inline SVG so it prints with the certificate.
 */
function SettlementTimeChart({
  settlementMm,
  ratioMs
}: {
  settlementMm?: number;
  ratioMs?: number;
}) {
  if (
    typeof settlementMm !== "number" ||
    typeof ratioMs !== "number" ||
    settlementMm <= 0 ||
    ratioMs <= 0
  ) {
    return null;
  }

  const W = 520;
  const H = 220;
  const left = 50;
  const right = W - 16;
  const top = 34;
  const bottom = H - 30;

  // The pulse runs from 0 to twice the mean Sc/v, dipping to Sc at its centre.
  const tEnd = 2 * ratioMs;
  const xMax = niceCeil(tEnd, 0.5);
  const yMax = niceCeil(settlementMm, 0.1);
  const xStep = xMax > 4 ? 1 : 0.5;
  const yStep = yMax > 0.6 ? 0.2 : 0.1;

  const sx = (t: number) => left + (t / xMax) * (right - left);
  // Settlement grows downward: 0 at the top of the plot.
  const sy = (s: number) => top + (s / yMax) * (bottom - top);

  // Parabolic dip: s(t) = Sc · [1 − ((t − r)/r)²], 0 at the ends, Sc at t = r.
  const samples = 48;
  let path = "";
  for (let i = 0; i <= samples; i++) {
    const t = (tEnd * i) / samples;
    const s = settlementMm * (1 - ((t - ratioMs) / ratioMs) ** 2);
    const px = sx(t);
    const py = sy(Math.max(0, s));
    path += `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)} `;
  }

  const xTicks: number[] = [];
  for (let v = 0; v <= xMax + 1e-9; v += xStep) xTicks.push(Number(v.toFixed(2)));
  const yTicks: number[] = [];
  for (let v = 0; v <= yMax + 1e-9; v += yStep) yTicks.push(Number(v.toFixed(2)));

  // The marked peak: mean amplitude at the centre of the pulse.
  const peakX = sx(ratioMs);
  const peakY = sy(settlementMm);
  const diamond = (cx: number, cy: number, r: number) =>
    `${cx} ${cy - r} ${cx + r} ${cy} ${cx} ${cy + r} ${cx - r} ${cy}`;

  return (
    <div className="mt-3">
      <div className="text-center text-[8px] font-bold">
        Diagrama ulja për njësi të kohës /{" "}
        <span className="font-normal italic">Settlement – Time Diagram</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" style={{ maxHeight: 220 }}>
        <rect x={left} y={top} width={right - left} height={bottom - top} fill="none" stroke="black" strokeWidth={0.8} />
        {/* vertical gridlines + time labels along the top */}
        {xTicks.map((v) => {
          const x = sx(v);
          return (
            <g key={`x${v}`}>
              <line x1={x} y1={top} x2={x} y2={bottom} stroke="#bbb" strokeWidth={0.4} />
              <text x={x} y={top - 4} textAnchor="middle" fontSize={7} fill="black">
                {v.toFixed(1)}
              </text>
            </g>
          );
        })}
        {/* horizontal gridlines + settlement labels down the left */}
        {yTicks.map((v) => {
          const y = sy(v);
          return (
            <g key={`y${v}`}>
              <line x1={left} y1={y} x2={right} y2={y} stroke="#bbb" strokeWidth={0.4} />
              <text x={left - 4} y={y + 2.5} textAnchor="end" fontSize={7} fill="black">
                {v.toFixed(2)}
              </text>
            </g>
          );
        })}
        {/* pulse curve */}
        <path d={path.trim()} fill="none" stroke="black" strokeWidth={1.1} />
        {/* peak marker */}
        <polygon points={diamond(peakX, peakY, 2.6)} fill="black" />
        {/* axis captions */}
        <text x={(left + right) / 2} y={H - 18} textAnchor="middle" fontSize={7.5} fill="black">
          Koha / Time t (ms)
        </text>
        <text
          x={12}
          y={(top + bottom) / 2}
          textAnchor="middle"
          fontSize={7.5}
          fill="black"
          transform={`rotate(-90 12 ${(top + bottom) / 2})`}
        >
          Ulja / Settlement Sc (mm)
        </text>
      </svg>
    </div>
  );
}

export function DynamicPlateReportPreview({
  report,
  test,
  sample,
  client,
  project,
  dynamicPlate
}: {
  report: Report;
  test?: LabTest;
  sample?: Sample;
  client?: Client;
  project?: Project;
  dynamicPlate: DynamicPlateTest;
}) {
  const s = dynamicPlate;
  // One report per point: the report's sequence number (1-based) selects the
  // point it certifies. An empty object keeps the template drawing its "-" rows
  // if a point is somehow missing rather than throwing.
  const point =
    s.points?.[(report.reportSequence ?? 1) - 1] ?? s.points?.[0] ?? ({} as (typeof s.points)[number]);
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
        "PËRCAKTIMI I MODULIT TË DEFORMIMIT - PJASTRA DINAMIKE* / DEFORMATION MODULUS - DYNAMIC PLATE (300 mmØ plate)*"
    },
    { sq: "STANDARDI I TESTIMIT", en: "TEST STANDARD", value: test?.standard || s.standard || "TP BF-StB Pjesa B 8.3" },
    {
      sq: "VENDI KU ËSHTË PERFORMUAR TESTI",
      en: "TESTING LOCATION",
      value: s.testingLocation || "Në terren / In Field"
    }
  ];

  const drops = point.drops ?? [];
  const dropCount = drops.length || 3;

  return (
    <OfficialReportShell
      report={report}
      code="SL-RA-GJ-7.8/1.7"
      version="8"
      effectiveDate="13.04.2026"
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
            <th className={`${headCell} text-center`}>
              Ulja / <span className="font-normal italic">Settlement</span>
              <br />
              Sc (mm)
            </th>
            <th className={`${headCell} text-center`}>
              Vlera mes. / <span className="font-normal italic">Avg.</span>
              <br />
              Sc (mm)
            </th>
            <th className={`${headCell} text-center`}>
              Shpejtësia / <span className="font-normal italic">Velocity</span>
              <br />
              v (mm/s)
            </th>
            <th className={`${headCell} text-center`}>
              Vlera mes. / <span className="font-normal italic">Avg.</span>
              <br />
              v (mm/s)
            </th>
            <th className={`${headCell} text-center`}>
              Raporti / <span className="font-normal italic">Ratio</span>
              <br />
              Sc/v (ms)
            </th>
            <th className={`${headCell} text-center`}>
              Vlera mes. / <span className="font-normal italic">Avg.</span>
              <br />
              Sc/v (ms)
            </th>
            <th className={`${headCell} text-center`}>
              Moduli i deformimit
              <br />
              <span className="font-normal italic">Deformation modulus</span> Evd (MN/m²)
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: dropCount }, (_, index) => {
            const drop = drops[index];
            return (
              <tr key={index}>
                <td className={`${cell} text-center`}>{show(drop?.settlementMm, 3)}</td>
                {index === 0 ? (
                  <td className={`${cell} text-center`} rowSpan={dropCount}>
                    {show(point.averageSettlement, 3)}
                  </td>
                ) : null}
                <td className={`${cell} text-center`}>{show(drop?.velocityMmS, 1)}</td>
                {index === 0 ? (
                  <td className={`${cell} text-center`} rowSpan={dropCount}>
                    {show(point.averageVelocity, 1)}
                  </td>
                ) : null}
                <td className={`${cell} text-center`}>{show(drop?.ratioMs, 3)}</td>
                {index === 0 ? (
                  <td className={`${cell} text-center`} rowSpan={dropCount}>
                    {show(point.averageRatioMs, 3)}
                  </td>
                ) : null}
                {index === 0 ? (
                  <td className={`${cell} text-center font-bold`} rowSpan={dropCount}>
                    {show(point.modulusEvd, 1)}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>

      <SettlementTimeChart settlementMm={point.averageSettlement} ratioMs={point.averageRatioMs} />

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
          <tr>
            <td className={cell}>Ulja mesatare / <span className="italic">Average settlement</span></td>
            <td className={`${cell} text-center`}>Sc</td>
            <td className={`${cell} text-center`}>mm</td>
            <td className={`${cell} text-center`}>{show(point.averageSettlement, 3)}</td>
          </tr>
          <tr className="font-bold">
            <td className={cell}>Moduli i deformimit / <span className="italic">Deformation modulus</span></td>
            <td className={`${cell} text-center`}>Evd</td>
            <td className={`${cell} text-center`}>MN/m²</td>
            <td className={`${cell} text-center`}>{show(point.modulusEvd, 1)}</td>
          </tr>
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
