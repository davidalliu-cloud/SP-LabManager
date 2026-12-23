"use client";

import type { ReactNode } from "react";
import type { Client, LabTest, Project, Report, Sample } from "@/lib/types";
import type { GeotechKindDef } from "@/lib/geotech/kind";
import type { GeotechTest } from "@/lib/geotech/types";
import { geotechKindDef } from "@/lib/geotech/registry";
import { formatEuropeanDate } from "@/lib/date-format";
import {
  OfficialAsterisk,
  OfficialEnvironmental,
  OfficialMetaGrid,
  OfficialNotesAndFooter,
  OfficialReportShell,
  samplingOperator,
  type OfficialMetaEntry
} from "../report-shared";
import { GEOTECH_REPORT_BODIES } from "./bodies";

/** Everything a soil certificate body needs. */
export interface GeotechReportContext<D = any, R = any> {
  def: GeotechKindDef<D, R>;
  record: GeotechTest<D, R>;
  data: D;
  results: R;
  report: Report;
  /** Which certificate of the test this is, 0-based — an index into def.reportGroups(). */
  groupIndex: number;
  test?: LabTest;
  sample?: Sample;
  client?: Client;
  project?: Project;
}

export const cell = "border border-black px-1 py-0.5";
export const headCell = "border border-black px-1 py-0.5 font-bold";

/**
 * One A4 sheet of a soil certificate: letterhead, the shared meta block, the
 * body the test supplies, and the signature/legal footer. A certificate that
 * runs to two sheets renders two of these with page="1/2" and "2/2" and
 * `continuation` on the second, which drops the meta block and keeps the
 * footer only where `footer` is set.
 */
export function GeotechReportPage({
  ctx,
  children,
  page = "1/1",
  continuation = false,
  footer = true,
  extraMeta = [],
  layout = "flow"
}: {
  ctx: GeotechReportContext;
  children: ReactNode;
  page?: string;
  continuation?: boolean;
  footer?: boolean;
  /** Rows the test adds after TESTI/STANDARD (e.g. the DCP hammer). */
  extraMeta?: OfficialMetaEntry[];
  layout?: "pinned" | "flow" | "split";
}) {
  const { def, record: r, report, test, sample, client, project } = ctx;
  const issueDate = report.issuedAt || report.approvedAt || r.testEndDate || sample?.reportDueDate;
  const dates = [formatEuropeanDate(r.testStartDate), formatEuropeanDate(r.testEndDate)]
    .filter((part, index, all) => part && part !== "-" && all.indexOf(part) === index)
    .join(" – ");

  const entries: OfficialMetaEntry[] = [
    { sq: "Nr. REGJISTRI", en: "REGISTER No.", value: sample?.sampleCode },
    { sq: "KLIENTI", en: "PURCHASER", value: client?.clientName },
    { sq: "ADRESA", en: "ADRESS", value: client?.address },
    { sq: "KONTAKTET", en: "CONTACT", value: [client?.phone, client?.email].filter(Boolean).join(" ; ") },
    { sq: "OBJEKTI", en: "OBJECT", value: project?.projectName },
    ...(r.sampleDescription ? [{ sq: "KAMPIONI", en: "SAMPLE", value: r.sampleDescription }] : []),
    ...(r.layer ? [{ sq: "SHTRESA", en: "LAYER", value: r.layer }] : []),
    ...(r.samplingLocation ? [{ sq: def.field ? "VENDI" : "VENDI I MARRJES SË MOSTRËS", en: def.field ? "LOCATION" : "SAMPLING LOCATION", value: r.samplingLocation }] : []),
    ...(r.boreholeNo ? [{ sq: "SHPIMI Nr.", en: "BOREHOLE No.", value: r.boreholeNo }] : []),
    ...(r.depth ? [{ sq: "THELLËSIA E MARRJES SË MOSTRËS", en: "SAMPLING DEPTH", value: r.depth }] : []),
    def.field
      ? { sq: "DATA E MARRJES SË POROSISË", en: "ORDER DATE", value: formatEuropeanDate(r.orderDate) }
      : { sq: "DATA E MARRJES SË KAMPIONIT", en: "SAMPLING DATE", value: formatEuropeanDate(r.samplingDate) },
    { sq: "DATA E TESTIMIT", en: "TESTING DATE", value: dates },
    { sq: "OPERATORI I MARRJES SË KAMPIONIT", en: "SAMPLING OPERATOR", value: samplingOperator(sample) },
    { sq: "TESTI", en: "TEST", value: `${def.reportTitleSq} / ${def.reportTitleEn}` },
    { sq: "STANDARDI I TESTIMIT", en: "TEST STANDARD", value: r.standard || test?.standard || def.defaultStandard },
    ...extraMeta,
    { sq: "VENDI KU ËSHTË PERFORMUAR TESTI", en: "TESTING LOCATION", value: r.testingLocation || def.defaultTestingLocation }
  ];

  return (
    <OfficialReportShell
      report={report}
      code={def.reportCode}
      version={def.reportVersion}
      effectiveDate={def.reportEffectiveDate}
      page={page}
      className="compact-official-report"
    >
      {continuation ? null : (
        <>
          <OfficialMetaGrid entries={entries} className="mt-3" />
          <div className="official-meta mt-1 grid grid-cols-[315px_1fr] gap-x-8 gap-y-0.5 text-[10pt] leading-[1.15]">
            <OfficialEnvironmental
              temperature={r.temperature}
              humidity={r.humidity}
              humidityLabel={<>Lagështia relative / <span className="italic">Relative Humidity</span></>}
            />
          </div>
        </>
      )}
      {children}
      {footer ? (
        <>
          <OfficialAsterisk />
          <OfficialNotesAndFooter
            sampledBy={samplingOperator(sample)}
            layout={layout}
            notes={r.notes}
            issueDate={issueDate}
            testedBy={r.technicianName}
            responsible={r.checkedBy}
          />
        </>
      ) : null}
    </OfficialReportShell>
  );
}

export function GeotechReportPreview({
  report,
  test,
  sample,
  client,
  project,
  geotech
}: {
  report: Report;
  test?: LabTest;
  sample?: Sample;
  client?: Client;
  project?: Project;
  geotech: GeotechTest;
}) {
  const def = geotechKindDef(geotech.kind);
  // Derive again rather than trust the stored results: a report opened after a
  // calculation fix shows the corrected figures, and an old record saved before
  // a result field existed still prints it.
  const results = def.derive(geotech.data as never);
  const Body = GEOTECH_REPORT_BODIES[geotech.kind];
  const ctx: GeotechReportContext = {
    def,
    record: geotech,
    data: geotech.data,
    results,
    report,
    groupIndex: Math.max(0, (report.reportSequence ?? 1) - 1),
    test,
    sample,
    client,
    project
  };
  return <Body ctx={ctx} />;
}
