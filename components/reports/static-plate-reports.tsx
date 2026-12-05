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

/** Round v up to the next multiple of step, never below step itself. */
function niceCeil(value: number, step: number) {
  if (!Number.isFinite(value) || value <= 0) return step;
  return Math.ceil(value / step - 1e-9) * step;
}

/**
 * The load–deformation diagram from the laboratory's template: applied pressure
 * σ across the bottom, progressive settlement Sc down the side (the axis is
 * reversed, so the curve sinks as the load grows). A smooth line joins the
 * diamond markers, one per loading step. Drawn as inline SVG so it prints with
 * the certificate.
 */
function LoadDeformationChart({
  points
}: {
  points: Array<{ pressureMpa?: number; progressiveSettlement?: number }>;
}) {
  const data = points
    .filter(
      (p) => typeof p.pressureMpa === "number" && typeof p.progressiveSettlement === "number"
    )
    .map((p) => ({ x: p.pressureMpa as number, y: p.progressiveSettlement as number }))
    .sort((a, b) => a.x - b.x);

  if (data.length < 2) return null;

  const W = 520;
  const H = 220;
  const left = 50;
  const right = W - 16;
  const top = 34;
  const bottom = H - 30;

  const xMax = niceCeil(Math.max(...data.map((d) => d.x)), 0.05);
  const yMax = niceCeil(Math.max(...data.map((d) => d.y)), 0.5);
  const xStep = xMax > 0.4 ? 0.1 : 0.05;
  const yStep = yMax > 2 ? 1 : 0.5;

  const sx = (x: number) => left + (x / xMax) * (right - left);
  // Reversed: Sc = 0 sits at the top, growing downward.
  const sy = (y: number) => top + (y / yMax) * (bottom - top);

  const pts = data.map((d) => ({ px: sx(d.x), py: sy(d.y) }));

  // Catmull-Rom → cubic Bézier for the smoothed curve the template uses.
  let path = `M ${pts[0].px.toFixed(1)} ${pts[0].py.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.px + (p2.px - p0.px) / 6;
    const c1y = p1.py + (p2.py - p0.py) / 6;
    const c2x = p2.px - (p3.px - p1.px) / 6;
    const c2y = p2.py - (p3.py - p1.py) / 6;
    path += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.px.toFixed(1)} ${p2.py.toFixed(1)}`;
  }

  const xTicks: number[] = [];
  for (let v = 0; v <= xMax + 1e-9; v += xStep) xTicks.push(Number(v.toFixed(2)));
  const yTicks: number[] = [];
  for (let v = 0; v <= yMax + 1e-9; v += yStep) yTicks.push(Number(v.toFixed(2)));

  const diamond = (cx: number, cy: number, r: number) =>
    `${cx} ${cy - r} ${cx + r} ${cy} ${cx} ${cy + r} ${cx - r} ${cy}`;

  return (
    <div className="mt-3">
      <div className="text-center text-[8px] font-bold">
        Diagrama ngarkesë-deformim / <span className="font-normal italic">Load – Deformation Diagram</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" style={{ maxHeight: 220 }}>
        {/* plot frame */}
        <rect x={left} y={top} width={right - left} height={bottom - top} fill="none" stroke="black" strokeWidth={0.8} />
        {/* vertical gridlines + pressure labels along the top */}
        {xTicks.map((v) => {
          const x = sx(v);
          return (
            <g key={`x${v}`}>
              <line x1={x} y1={top} x2={x} y2={bottom} stroke="#bbb" strokeWidth={0.4} />
              <text x={x} y={top - 4} textAnchor="middle" fontSize={7} fill="black">
                {v.toFixed(2)}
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
        {/* curve */}
        <path d={path} fill="none" stroke="black" strokeWidth={1.1} />
        {/* diamond markers */}
        {pts.map((p, i) => (
          <polygon key={i} points={diamond(p.px, p.py, 2.6)} fill="black" />
        ))}
        {/* axis captions */}
        <text x={(left + right) / 2} y={H - 18} textAnchor="middle" fontSize={7.5} fill="black">
          Presioni / Pressure σₒ (MN/m²)
        </text>
        <text
          x={12}
          y={(top + bottom) / 2}
          textAnchor="middle"
          fontSize={7.5}
          fill="black"
          transform={`rotate(-90 12 ${(top + bottom) / 2})`}
        >
          Deformimi / Deformation S (mm)
        </text>
      </svg>
    </div>
  );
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

      <LoadDeformationChart points={rows} />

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
