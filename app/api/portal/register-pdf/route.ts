import { NextResponse } from "next/server";
import { formatPeriod, monthPeriod } from "@/lib/client-analysis";
import { formatEuropeanDate } from "@/lib/date-format";
import { currentPortalUser, readClientSlice } from "@/lib/portal/session";
import { buildRegisterRows, filterRegisterRows } from "@/lib/portal/register";
import { REPORT_STATUS_LABELS, STAGE_LABELS } from "@/lib/portal/view";
import { buildRegisterPdf, type RegisterPdfRow } from "@/lib/register-pdf";
import { testLifecycle } from "@/lib/sample-stage";

export const dynamic = "force-dynamic";

/**
 * The register table, downloaded as the client has it filtered.
 *
 * The page carries the same filters in the query string, so the button links
 * here with them attached and the sheet is built from filterRegisterRows — the
 * exact rows on screen, drawn by lib/register-pdf. Served as an attachment so
 * the download never replaces the portal tab.
 */
export async function GET(request: Request) {
  const user = await currentPortalUser();
  if (!user) return new NextResponse("Jo i autorizuar.", { status: 401 });

  const slice = await readClientSlice(user.clientId);
  if (!slice) return new NextResponse("Nuk u gjet.", { status: 404 });

  const url = new URL(request.url);
  const params = url.searchParams;
  const fallback = monthPeriod();
  const from = params.get("from") || fallback.from;
  const to = params.get("to") || fallback.to;
  const period = from <= to ? { from, to } : { from: to, to: from };

  const projectFilter = params.get("project") || "all";
  const testTypeFilter = params.get("testType") || "all";
  const plantFilter = params.get("plant") || "all";
  const objektiFilter = params.get("objekti") || "all";
  const reportStatusFilter = params.get("reportStatus") || "all";
  const search = params.get("q") || "";

  const allRows = buildRegisterRows(slice);
  const filtered = filterRegisterRows(allRows, {
    from: period.from,
    to: period.to,
    project: projectFilter,
    testType: testTypeFilter,
    plant: plantFilter,
    objekti: objektiFilter,
    reportStatus: reportStatusFilter,
    q: search
  });

  // Columns follow the page: the project column only when the client has more
  // than one, the plant column only when at least one row records a plant.
  const multipleProjects = slice.projects.length > 1;
  const hasPlants = allRows.some((row) => Boolean(row.plant));

  const projectName = (id: string) => slice.projects.find((project) => project.id === id)?.projectName || "";

  const rows: RegisterPdfRow[] = filtered.map(({ test, sample, project, reports, result, conductedDate, castingDate, plant, element, testLabel }) => ({
    date: conductedDate ? formatEuropeanDate(conductedDate) : "",
    casting: castingDate ? formatEuropeanDate(castingDate) : "",
    project: project?.projectName || "",
    sample: sample?.sampleCode || "",
    element,
    plant: plant || "",
    test: testLabel,
    result: result.result || "—",
    reports: reports.length
      ? reports.map((report) => `${report.reportNumber} (${report.reportSequence}/${report.totalReports})`).join("; ")
      : "Pa raport",
    status: STAGE_LABELS[testLifecycle(test, slice.reports).stage]
  }));

  // What the client filtered to, so the sheet says so on its face.
  const bits: string[] = [];
  if (projectFilter !== "all") bits.push(`Projekti: ${projectName(projectFilter) || projectFilter}`);
  if (testTypeFilter !== "all") bits.push(`Testi: ${testTypeFilter}`);
  if (plantFilter !== "all") bits.push(plantFilter === "none" ? "Pa impiant" : `Impianti: ${plantFilter}`);
  if (objektiFilter !== "all") bits.push(objektiFilter === "none" ? "Pa objekt" : `Objekti ${objektiFilter}`);
  if (reportStatusFilter !== "all") {
    bits.push(
      `Statusi: ${
        reportStatusFilter === "No Report"
          ? "Pa raport"
          : REPORT_STATUS_LABELS[reportStatusFilter as keyof typeof REPORT_STATUS_LABELS] ?? reportStatusFilter
      }`
    );
  }
  if (search) bits.push(`Kërkim: “${search}”`);
  const filterSummary = bits.length ? `Filtra: ${bits.join(", ")}` : "";

  const client = slice.clients[0];
  const blob = await buildRegisterPdf({
    clientName: client?.clientName || "",
    clientCode: client?.clientCode,
    periodLabel: formatPeriod(period),
    filterSummary,
    columns: { project: multipleProjects, plant: hasPlants },
    rows,
    issuedBy: "SARP & LAB sh.p.k."
  });

  const name = `regjister-${client?.clientCode ?? "klient"}-${period.from}-${period.to}.pdf`;
  return new NextResponse(await blob.arrayBuffer(), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store"
    }
  });
}
