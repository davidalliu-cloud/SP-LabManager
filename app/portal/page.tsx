import { redirect } from "next/navigation";
import { SummaryCard } from "@/components/ui/summary-card";
import { PlantComparison } from "@/components/portal/plant-comparison";
import { batchingPlantsBySample } from "@/lib/batching-plant";
import { round } from "@/lib/calculations";
import { formatPeriod, monthPeriod } from "@/lib/client-analysis";
import { formatEuropeanDate } from "@/lib/date-format";
import { currentPortalUser, readClientSlice } from "@/lib/portal/session";
import {
  COMPLETED_TEST_STATUSES,
  DETAIL_LABELS,
  REPORT_STATUS_LABELS,
  STAGE_LABELS,
  TONE_CLASS,
  WAITING_TEST_STATUSES,
  clientVisibleReports
} from "@/lib/portal/view";
import { testLifecycle, type Lifecycle } from "@/lib/sample-stage";
import { getStatusTone } from "@/lib/status";
import { getTestResultSummary } from "@/lib/test-result-summary";
import type { ReportStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = { title: "Portali i klientit — SARP & LAB" };

const REPORT_STATUS_FILTERS: Array<ReportStatus | "No Report"> = [
  "Report Drafted",
  "Pending Approval",
  "Approved",
  "Rejected",
  "Issued",
  "Sent to Client",
  "No Report"
];

function dateInRange(value: string | undefined, from: string, to: string) {
  if (!value) return false;
  const date = value.slice(0, 10);
  return (!from || date >= from) && (!to || date <= to);
}

/**
 * What a client's own people see: their client page, as the laboratory sees it.
 *
 * Deliberately the same page — the same four tiles, the same client card, the
 * same share-of-reports bars, the same filters, and the same wide register with
 * the measured result and the lifecycle stage on every row. A client who rings
 * about a sample and a technician who looks it up then read one page, in one
 * vocabulary, off one register; that is the only way this saves the phone call
 * it was built to save.
 *
 * One thing is added. Where the client's pours name the batching plant they
 * were mixed at, the register carries an Impianti column, the filters carry the
 * plant, and a comparison of what each plant has given sits above the table —
 * the question a client with two plants asks first, and the one they used to
 * answer by reading thirty certificates side by side. The laboratory's own
 * client page carries the same column on its cube table, so the two still read
 * off one register in one vocabulary.
 *
 * Two things are left off, and only these two. There is no column of links into
 * the test and the sample, because a client has no business inside the
 * laboratory's working records; and a report's file opens only once it has been
 * approved, though its number and stage are listed from the moment it exists.
 *
 * Rendered on the server from one client's slice of the register. Nothing of
 * anyone else's is fetched, so there is no fuller copy sitting in the page for
 * someone to open the console and read — which is the whole reason this is not
 * the laboratory's own client page with the menus taken off.
 */
export default async function PortalPage({
  searchParams
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    project?: string;
    testType?: string;
    plant?: string;
    objekti?: string;
    reportStatus?: string;
    q?: string;
  }>;
}) {
  const user = await currentPortalUser();
  if (!user) redirect("/portal/login");

  const slice = await readClientSlice(user.clientId);
  if (!slice) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16 text-center">
        <p className="text-sm text-muted">Llogaria juaj nuk është e lidhur me asnjë klient. Ju lutemi kontaktoni laboratorin.</p>
      </main>
    );
  }

  const params = await searchParams;
  const fallback = monthPeriod();
  const rawFrom = params.from || fallback.from;
  const rawTo = params.to || fallback.to;
  const period = rawFrom <= rawTo ? { from: rawFrom, to: rawTo } : { from: rawTo, to: rawFrom };

  // The table filters, which narrow what is on screen. The date window is the
  // period above: changing it rescopes both the table and the downloaded
  // summary, so the register on screen and the sheet that is produced from it
  // always cover the same span.
  const projectFilter = params.project || "all";
  const testTypeFilter = params.testType || "all";
  const plantFilter = params.plant || "all";
  const objektiFilter = params.objekti || "all";
  const reportStatusFilter = params.reportStatus || "all";
  const search = params.q || "";

  const client = slice.clients[0];
  const analysisPeriodLabel = formatPeriod(period);
  const openable = new Set(clientVisibleReports(slice).map((report) => report.id));
  const plantBySample = batchingPlantsBySample(slice.concreteTests, slice.tests);

  // The structural element a test was run on — the column, beam or pour the
  // concrete came from, the cut a core was taken from, or the element a
  // rebound-hammer certificate covers. Held at the test level for concrete and
  // cores; a sclerometer visit carries one per tested element, so the distinct
  // labels are joined. Blank for families that record no element.
  const concreteByTest = new Map(slice.concreteTests.map((row) => [row.testId, row]));
  const coreByTest = new Map(slice.concreteCoreTests.map((row) => [row.testId, row]));
  const sclerometerByTest = new Map(slice.sclerometerTests.map((row) => [row.testId, row]));
  const elementForTest = (testId: string): string => {
    const concrete = concreteByTest.get(testId);
    if (concrete?.element?.trim()) return concrete.element.trim();
    const core = coreByTest.get(testId);
    if (core?.element?.trim()) return core.element.trim();
    const sclerometer = sclerometerByTest.get(testId);
    if (sclerometer?.elements?.length) {
      const labels = Array.from(
        new Set(sclerometer.elements.map((entry) => entry.element?.trim()).filter((label): label is string => Boolean(label)))
      );
      if (labels.length) return labels.join(", ");
    }
    return "";
  };

  // A concrete compressive test's label should state the specimen age (e.g.
  // "- 28 ditë"), but some were booked without it. The age is always on the
  // worksheet, so append it when the label omits it — all cubes of one test
  // share an age — so a 7-day result never reads the same as a 28-day one.
  const testLabelFor = (testId: string, testType: string): string => {
    if (/dit[ëe]/i.test(testType)) return testType;
    const concrete = concreteByTest.get(testId);
    if (!concrete) return testType;
    const specimenAges = Array.from(
      new Set((concrete.specimens ?? []).map((sp) => sp.ageDays).filter((age): age is number => typeof age === "number" && age > 0))
    );
    const age = specimenAges.length === 1 ? specimenAges[0] : typeof concrete.ageDays === "number" && concrete.ageDays > 0 ? concrete.ageDays : undefined;
    return age ? `${testType} - ${age} ditë` : testType;
  };

  // The object/block a pour belongs to — "OBJEKT(I) N" — is written inside the
  // element text (the register has no column of its own for it). Parse the
  // number so it can drive a filter; blank when the element names no object.
  const objektiFromElement = (element: string): string => {
    const match = element.match(/\bOBJEKT(?:I)?\b[\s.:,-]*([0-9]+(?:-[0-9]+)?)/i);
    return match ? match[1] : "";
  };

  const rows = slice.tests
    .map((test) => {
      const sample = slice.samples.find((row) => row.id === test.sampleId);
      const project = slice.projects.find((row) => row.id === test.projectId);
      const reports = slice.reports.filter((row) => row.testId === test.id);
      const result = getTestResultSummary(slice, test);
      const conductedDate = result.testEndDate || test.completedAt?.slice(0, 10) || test.requiredTestDate;
      const element = elementForTest(test.id);
      const objekti = objektiFromElement(element);
      const testLabel = testLabelFor(test.id, test.testType);
      // The casting date — data e betonimit — for a concrete pour (or a cut core).
      const castingDate = concreteByTest.get(test.id)?.castingDate || coreByTest.get(test.id)?.castingDate;
      return { test, sample, project, reports, result, conductedDate, plant: plantBySample.get(test.sampleId), element, objekti, castingDate, testLabel };
    })
    .sort((a, b) => a.conductedDate.localeCompare(b.conductedDate) || a.test.testCode.localeCompare(b.test.testCode));

  const testTypes = Array.from(new Set(rows.map(({ test }) => test.testType))).sort();
  // The plants this client's own pours were mixed at. Everything to do with the
  // plant — the column, the filter and the comparison below — appears only when
  // there is at least one, so a client who never records it sees the page they
  // have always seen.
  const plants = Array.from(new Set(rows.map(({ plant }) => plant).filter((plant): plant is string => Boolean(plant)))).sort();
  const somePourHasNoPlant = rows.some(({ plant }) => !plant);
  // The objects (blocks) this client's work was poured into, parsed from the
  // element text. The Objekti filter appears only when at least one row names
  // one; a range like "24-15" sorts after 24 but before 25.
  const objektis = Array.from(new Set(rows.map(({ objekti }) => objekti).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, "sq", { numeric: true })
  );
  const someRowHasNoObjekti = rows.some(({ objekti }) => !objekti);
  // A client's portal usually covers a single project, and naming it on every
  // row then wastes a column on something already known. So the project — the
  // column and its filter — appears only when this client has more than one.
  const multipleProjects = slice.projects.length > 1;
  // Three filters always show (test type, report status, search); project,
  // plant and object each add one when the client's data warrants it. The grid
  // widens to match so the row stays even. Static class names so Tailwind keeps
  // them.
  const filterCount = 3 + (multipleProjects ? 1 : 0) + (plants.length ? 1 : 0) + (objektis.length ? 1 : 0);
  const filterColsClass =
    filterCount >= 6 ? "xl:grid-cols-6" : filterCount === 5 ? "xl:grid-cols-5" : filterCount === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3";

  const filteredRows = rows.filter(({ test, sample, project, reports, result, conductedDate, plant, element, objekti, testLabel }) => {
    const reportStatusMatch =
      reportStatusFilter === "all" ||
      (reportStatusFilter === "No Report"
        ? reports.length === 0
        : reports.some((report) => report.reportStatus === reportStatusFilter));
    const haystack = [
      project?.projectName,
      sample?.sampleCode,
      sample?.sampleType,
      element,
      test.testCode,
      testLabel,
      reports.map((report) => report.reportNumber).join(" "),
      result.result,
      plant
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return (
      (projectFilter === "all" || test.projectId === projectFilter) &&
      (testTypeFilter === "all" || test.testType === testTypeFilter) &&
      (plantFilter === "all" || (plantFilter === "none" ? !plant : plant === plantFilter)) &&
      (objektiFilter === "all" || (objektiFilter === "none" ? !objekti : objekti === objektiFilter)) &&
      reportStatusMatch &&
      dateInRange(conductedDate, period.from, period.to) &&
      (!search || haystack.includes(search.toLowerCase()))
    );
  });

  const waitingTests = rows.filter(({ test }) => WAITING_TEST_STATUSES.includes(test.status)).length;
  const completedTests = rows.filter(({ test }) => COMPLETED_TEST_STATUSES.includes(test.status)).length;
  const totalReports = slice.reports.length;
  const sentReports = slice.reports.filter((report) => ["Sent to Client", "Issued"].includes(report.reportStatus)).length;

  const reportTypeBreakdown = Array.from(
    slice.reports.reduce((map, report) => {
      const test = slice.tests.find((row) => row.id === report.testId);
      const label = test?.testType ?? "Pa test";
      map.set(label, (map.get(label) ?? 0) + 1);
      return map;
    }, new Map<string, number>())
  )
    .map(([label, count]) => ({ label, count, percent: totalReports ? Math.round((count / totalReports) * 100) : 0 }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  /**
   * Çfarë ka dhënë secili impiant — the comparison the plant column exists for.
   *
   * Measured over the client's whole register rather than the download period,
   * because it sits above a table that lists the whole register; a panel scoped
   * to the month someone picked for the PDF would quietly disagree with the rows
   * underneath it.
   *
   * Every cube counts once — from the specimen list where the worksheet has one,
   * from the single stored result where it is an older test. No pass or fail
   * column: conformity against the class is judged by EN 206 over the whole
   * pour, and this page has no business making a declaration no report made.
   */
  const plantStrengths = new Map<string, number[]>();
  for (const concrete of slice.concreteTests) {
    const sampleId = slice.tests.find((row) => row.id === concrete.testId)?.sampleId;
    const plant = sampleId ? plantBySample.get(sampleId) : undefined;
    if (!plant) continue;
    const values = concrete.specimens?.length
      ? concrete.specimens.map((specimen) => specimen.compressiveStrengthMpa)
      : [concrete.compressiveStrengthMpa];
    const list = plantStrengths.get(plant) ?? [];
    for (const value of values) {
      if (typeof value === "number" && Number.isFinite(value) && value > 0) list.push(value);
    }
    plantStrengths.set(plant, list);
  }
  const plantRows = [...plantStrengths.entries()]
    .filter(([, values]) => values.length)
    .map(([plant, values]) => ({
      plant,
      cubes: values.length,
      average: round(values.reduce((sum, value) => sum + value, 0) / values.length, 2),
      min: round(Math.min(...values), 2),
      max: round(Math.max(...values), 2)
    }))
    .sort((a, b) => a.plant.localeCompare(b.plant, "sq"));
  /**
   * One scale for every plant, in whole 5 MPa steps around the results.
   *
   * Not from zero. Two plants supplying one site differ by a megapascal or two,
   * and on a 0–40 track both sit in the last tenth of it, touching, which is
   * exactly the comparison this panel exists to show. These are ranges with
   * their own low and high end rather than bars growing out of an origin, so a
   * window that starts where the concrete does is honest as long as both ends
   * are printed — and they are, under the bars. Ten megapascals is the narrowest
   * window allowed, so a single plant cannot fill the track and look like a
   * spread it does not have.
   */
  const plantAxis = (() => {
    if (!plantRows.length) return { from: 0, to: 10 };
    const low = Math.floor(Math.min(...plantRows.map((row) => row.min)) / 5) * 5;
    const high = Math.ceil(Math.max(...plantRows.map((row) => row.max)) / 5) * 5;
    return { from: low, to: Math.max(high, low + 10) };
  })();

  const summaryHref = `/api/portal/summary?from=${period.from}&to=${period.to}`;
  const clearHref = `/portal?from=${period.from}&to=${period.to}`;

  return (
    <main className="min-h-screen bg-lab-mist pb-16">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          {/* The brand block doubles as the home link: wherever a client lands,
              clicking it returns them to the portal register. */}
          <a href="/portal" className="flex items-center gap-4" title="Kthehu te portali / Back to portal">
            <img src="/brand/sarp-logo.png" alt="SARP" className="h-auto w-32" />
            <div>
              <div className="text-sm font-semibold text-ink">{client.clientName}</div>
              <div className="text-xs text-muted">
                {client.clientCode} · {user.fullName ?? user.email}
              </div>
            </div>
          </a>
          <div className="flex items-center gap-2">
            <a href="/portal" className="btn-secondary">← Portali / Back to portal</a>
            <form method="post" action="/api/portal/logout">
              <button type="submit" className="btn-secondary">Dil / Sign out</button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8 border-b border-line pb-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lab-burgundy">Portali i klientit</div>
          <h1 className="mt-3 text-4xl font-bold tracking-[-0.02em] text-ink">
            {client.clientCode} - {client.clientName}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            Pasqyra e testeve, kampionëve dhe raporteve për këtë klient — e njëjta gjendje që shikon laboratori, në
            çastin që hapet faqja.
          </p>
        </div>

        {/*
          The period. Defaulted to the current month because that is what is
          asked for nine times in ten, but any range can be set. It scopes both
          the register below and the downloaded summary, so the two always agree.
          The table's own filters ride along as hidden fields, so changing the
          period does not quietly clear them.
        */}
        <section className="mb-5 rounded-lg border border-line bg-lab-porcelain p-4">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="project" value={projectFilter} />
            <input type="hidden" name="testType" value={testTypeFilter} />
            <input type="hidden" name="plant" value={plantFilter} />
            <input type="hidden" name="objekti" value={objektiFilter} />
            <input type="hidden" name="reportStatus" value={reportStatusFilter} />
            <input type="hidden" name="q" value={search} />
            <div>
              <label htmlFor="from" className="text-xs font-semibold uppercase tracking-wide text-muted">Nga</label>
              <input id="from" name="from" type="date" defaultValue={period.from} className="field mt-1 w-44" />
            </div>
            <div>
              <label htmlFor="to" className="text-xs font-semibold uppercase tracking-wide text-muted">Deri</label>
              <input id="to" name="to" type="date" defaultValue={period.to} className="field mt-1 w-44" />
            </div>
            <button type="submit" className="btn-secondary">Ndrysho periudhën</button>
            <a href={summaryHref} className="btn-primary">Shkarko përmbledhjen</a>
            {/* A fresh start: a bare /portal clears the period and every filter
                back to defaults and re-renders from the current register. */}
            <a href="/portal" className="btn-secondary">Rifresko / Refresh</a>
            <p className="basis-full text-xs leading-5 text-muted">
              Periudha ({analysisPeriodLabel}) cakton si tabelën e regjistrit poshtë, ashtu edhe përmbledhjen që
              shkarkohet — të dyja mbulojnë të njëjtën periudhë.
            </p>
          </form>
        </section>

        <section className="mb-5 grid gap-4 md:grid-cols-4">
          <SummaryCard label="Teste të kryera" value={completedTests} tone="green" />
          <SummaryCard label="Teste në pritje/proces" value={waitingTests} tone="amber" />
          <SummaryCard label="Raporte të gjeneruara" value={totalReports} tone="purple" />
          <SummaryCard label="Raporte dërguar klientit" value={sentReports} tone="green" />
        </section>

        <section className="mb-5 grid gap-4 xl:grid-cols-[1fr_1.2fr]">
          <div className="surface-card p-4">
            <h2 className="text-base font-semibold text-ink">Informacioni i klientit</h2>
            <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
              <Info label="Kodi" value={client.clientCode} />
              <Info label="Email" value={client.email || "-"} />
              <Info label="Kontakt" value={client.contactPerson || "-"} />
              <Info label="Telefon" value={client.phone || "-"} />
              <Info label="Adresë" value={client.address || "-"} />
              <Info label="Projekte" value={slice.projects.length || "-"} />
            </div>
          </div>
          <div className="surface-card p-4">
            <h2 className="text-base font-semibold text-ink">Përqindja e raporteve sipas tipit të testit</h2>
            <div className="mt-4 space-y-3">
              {reportTypeBreakdown.length ? (
                reportTypeBreakdown.map((item) => (
                  <div key={item.label}>
                    <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-ink">{item.label}</span>
                      <span className="text-muted">
                        {item.count} raporte · {item.percent}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-lab-mist">
                      <div className="h-2 rounded-full bg-lab-burgundy" style={{ width: `${item.percent}%` }} />
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-sm text-muted">Nuk ka ende raporte të gjeneruara për këtë klient.</div>
              )}
            </div>
          </div>
        </section>

        <PlantComparison rows={plantRows} axis={plantAxis} />

        <section className="surface-card mb-5 p-4">
          <form method="get">
            <input type="hidden" name="from" value={period.from} />
            <input type="hidden" name="to" value={period.to} />
            <div className={`grid gap-3 md:grid-cols-3 ${filterColsClass}`}>
              {multipleProjects ? (
                <label className="text-sm font-medium text-ink">
                  Projekti
                  <select name="project" defaultValue={projectFilter} className="input mt-1">
                    <option value="all">Të gjitha projektet</option>
                    {slice.projects.map((project) => (
                      <option key={project.id} value={project.id}>{project.projectName}</option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="text-sm font-medium text-ink">
                Tipi i testit
                <select name="testType" defaultValue={testTypeFilter} className="input mt-1">
                  <option value="all">Të gjitha testet</option>
                  {testTypes.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </label>
              {plants.length ? (
                <label className="text-sm font-medium text-ink">
                  Impianti
                  <select name="plant" defaultValue={plantFilter} className="input mt-1">
                    <option value="all">Të gjithë impiantet</option>
                    {plants.map((plant) => (
                      <option key={plant} value={plant}>{plant}</option>
                    ))}
                    {somePourHasNoPlant ? <option value="none">Pa impiant të shënuar</option> : null}
                  </select>
                </label>
              ) : null}
              {objektis.length ? (
                <label className="text-sm font-medium text-ink">
                  Objekti
                  <select name="objekti" defaultValue={objektiFilter} className="input mt-1">
                    <option value="all">Të gjithë objektet</option>
                    {objektis.map((objekti) => (
                      <option key={objekti} value={objekti}>Objekti {objekti}</option>
                    ))}
                    {someRowHasNoObjekti ? <option value="none">Pa objekt të shënuar</option> : null}
                  </select>
                </label>
              ) : null}
              <label className="text-sm font-medium text-ink">
                Statusi i raportit
                <select name="reportStatus" defaultValue={reportStatusFilter} className="input mt-1">
                  <option value="all">Të gjitha</option>
                  {REPORT_STATUS_FILTERS.map((status) => (
                    <option key={status} value={status}>{REPORT_STATUS_LABELS[status]}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-ink">
                Kërko
                <input name="q" defaultValue={search} className="input mt-1" placeholder="Kod, raport, rezultat..." />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm text-muted">
              <span>
                <span className="font-semibold text-ink">{filteredRows.length}</span> rreshta nga{" "}
                <span className="font-semibold text-ink">{rows.length}</span> teste.
              </span>
              <span className="flex gap-2">
                <button type="submit" className="btn-primary px-3 py-2">Filtro</button>
                <a href={clearHref} className="btn-secondary px-3 py-2">Pastro filtrat</a>
              </span>
            </div>
          </form>
        </section>

        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table
              className={`w-full ${
                plants.length && multipleProjects
                  ? "min-w-[1320px]"
                  : plants.length || multipleProjects
                    ? "min-w-[1200px]"
                    : "min-w-[1040px]"
              } text-left text-sm`}
            >
              <thead className="table-head">
                <tr>
                  <th className="px-4 py-3">Data e testimit</th>
                  {multipleProjects ? <th className="px-4 py-3">Projekti</th> : null}
                  <th className="px-4 py-3">Kampioni</th>
                  <th className="px-4 py-3">Elementi</th>
                  {plants.length ? <th className="px-4 py-3">Impianti</th> : null}
                  <th className="px-4 py-3">Testi</th>
                  <th className="px-4 py-3">Rezultati</th>
                  <th className="px-4 py-3">Raportet</th>
                  <th className="px-4 py-3">Statusi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRows.map(({ test, sample, project, reports, result, conductedDate, plant, element, castingDate, testLabel }) => (
                  <tr key={test.id} className="align-top">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{formatEuropeanDate(conductedDate)}</div>
                      {castingDate ? (
                        <div className="text-xs text-muted">Data e betonimit: {formatEuropeanDate(castingDate)}</div>
                      ) : null}
                    </td>
                    {multipleProjects ? <td className="px-4 py-3">{project?.projectName ?? "-"}</td> : null}
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{sample?.sampleCode ?? "-"}</div>
                      <div className="text-xs text-muted">{sample?.sampleType ?? "-"}</div>
                    </td>
                    <td className="px-4 py-3">{element || "-"}</td>
                    {plants.length ? <td className="px-4 py-3">{plant ?? "-"}</td> : null}
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{testLabel}</div>
                      <div className="text-xs text-muted">{test.testCode}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="max-w-md font-medium text-ink">{result.result}</div>
                      {result.technicianName ? (
                        <div className="mt-1 text-xs text-muted">Tekniku: {result.technicianName}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {reports.length ? (
                        <div className="flex flex-col gap-1.5">
                          {reports.map((report) =>
                            openable.has(report.id) ? (
                              // The number opens the report to read; Shkarko saves it. Two
                              // links because they are two different jobs: an engineer going
                              // down the register wants to glance at a result, and the one
                              // filing it with the works documents wants a named file.
                              <div key={report.id} className="flex flex-wrap items-baseline gap-x-2">
                                <a
                                  href={`/api/portal/report/${report.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-semibold text-lab-burgundy hover:text-lab-purple"
                                >
                                  {report.reportNumber} ({report.reportSequence}/{report.totalReports})
                                </a>
                                <a
                                  href={`/api/portal/report/${report.id}?download=1`}
                                  className="text-xs text-muted underline underline-offset-2 hover:text-lab-purple"
                                >
                                  Shkarko
                                </a>
                              </div>
                            ) : (
                              <div key={report.id}>
                                <div className="font-semibold text-ink">
                                  {report.reportNumber} ({report.reportSequence}/{report.totalReports})
                                </div>
                                <div className="text-xs text-muted">
                                  {REPORT_STATUS_LABELS[report.reportStatus] ?? report.reportStatus} — hapet pas
                                  miratimit
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      ) : (
                        <span className="text-muted">Pa raport</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Stage lifecycle={testLifecycle(test, slice.reports)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!filteredRows.length ? (
            <div className="p-6 text-sm text-muted">Nuk u gjetën teste ose raporte për filtrat e zgjedhur.</div>
          ) : null}
        </div>

        <p className="mt-5 text-xs leading-5 text-muted">
          Raportet hapen pasi të jenë aprovuar nga përgjegjësi i laboratorit; deri atëherë shfaqet numri dhe faza e
          tyre. Kampionët numërohen sipas datës së pranimit, testet sipas datës së përfundimit dhe raportet sipas datës
          së lëshimit.
        </p>
        <p className="mt-4 text-center text-[11px] leading-5 text-muted">
          SARP &amp; LAB sh.p.k. · Autostrada Tiranë-Durrës, km 29, Durrës · ISO/IEC 17025
        </p>
      </div>
    </main>
  );
}

function Info({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 font-medium text-ink">{value}</div>
    </div>
  );
}

/** The register's own stage badge, rendered without the client-side i18n provider. */
function Stage({ lifecycle }: { lifecycle: Lifecycle }) {
  return (
    <div className="flex flex-col items-start gap-0.5">
      <span
        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${TONE_CLASS[getStatusTone(lifecycle.stage)]}`}
      >
        {STAGE_LABELS[lifecycle.stage]}
      </span>
      <span className="text-[11px] leading-tight text-muted">{DETAIL_LABELS[lifecycle.detail]}</span>
    </div>
  );
}
