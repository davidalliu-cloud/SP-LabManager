"use client";

import Link from "next/link";
import { useMemo } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { StageCell } from "@/components/ui/stage-cell";
import { SortableTh, sortRows, useSort } from "@/components/ui/sortable-header";
import { DEFAULT_PAGE_SIZE, Pagination, paginate, useTablePage } from "@/components/ui/pagination";
import { FilterField, DateRangeField, useParamState } from "@/components/ui/filter-bar";
import { useLabStore } from "@/lib/lab-store";
import { useI18n } from "@/lib/i18n";
import { formatEuropeanDate } from "@/lib/date-format";
import { sampleCodeSortKey } from "@/lib/sample-code";
import { testLifecycle } from "@/lib/sample-stage";
import { getTestResultSummary } from "@/lib/test-result-summary";
import { SOUTH_LAB_CLIENT_CODES } from "@/lib/south-register";
import { buildSouthRegisterPdf } from "@/lib/south-register-pdf";

/**
 * The southern-coast cube register (Laboratori Jug).
 *
 * The Vlorë/Palasë/Dhërmi/Himarë satellite crushes cubes and cores on site and
 * sends everything else to Durrës, so this page is the register of exactly that
 * work: concrete-cube (compressive) and concrete-core tests, for the coastal
 * clients in lib/south-register. It reads the same store every other register
 * reads; nothing here is a separate copy of the data.
 */
const KIND_LABELS: Record<"cube" | "core", string> = {
  cube: "Kub / Cube",
  core: "Karotë / Core"
};

export default function SouthCubeRegisterPage() {
  const store = useLabStore();
  const { t } = useI18n();
  const [search, setSearch] = useParamState("q", "");
  const [clientId, setClientId] = useParamState("client");
  const [projectId, setProjectId] = useParamState("project");
  const [kind, setKind] = useParamState("kind");
  const [fromDate, setFromDate] = useParamState("from", "");
  const [toDate, setToDate] = useParamState("to", "");
  const { sort, toggle } = useSort("date", "desc");

  // The coastal clients, resolved from their codes. Pinned by code because the
  // stored location/address fields point at head offices, not the sites.
  const southClients = useMemo(() => {
    const wanted = new Set<string>(SOUTH_LAB_CLIENT_CODES);
    return store.clients
      .filter((client) => wanted.has(client.clientCode))
      .sort((a, b) => a.clientName.localeCompare(b.clientName));
  }, [store.clients]);
  const southClientIds = useMemo(() => new Set(southClients.map((client) => client.id)), [southClients]);

  const cubeByTest = useMemo(() => new Map(store.concreteTests.map((row) => [row.testId, row])), [store.concreteTests]);
  const coreByTest = useMemo(() => new Map(store.concreteCoreTests.map((row) => [row.testId, row])), [store.concreteCoreTests]);

  const rows = useMemo(() => {
    return store.tests
      .filter((test) => southClientIds.has(test.clientId) && (cubeByTest.has(test.id) || coreByTest.has(test.id)))
      .map((test) => {
        const cube = cubeByTest.get(test.id);
        const core = coreByTest.get(test.id);
        const rowKind: "cube" | "core" = cube ? "cube" : "core";
        const client = store.clients.find((row) => row.id === test.clientId);
        const project = store.projects.find((row) => row.id === test.projectId);
        const sample = store.samples.find((row) => row.id === test.sampleId);
        const result = getTestResultSummary(store, test);
        const date =
          result.testEndDate || cube?.testDate || cube?.castingDate || core?.testEndDate || test.completedAt?.slice(0, 10) || test.requiredTestDate;
        const castingDate = cube?.castingDate || core?.castingDate;
        const element = (cube?.element || core?.element || "").trim();
        const strengthClass = cube?.strengthClass || core?.resistanceClass || "";
        const ageDays = cube?.ageDays;
        const reports = store.reports.filter((row) => row.testId === test.id);
        return {
          test,
          kind: rowKind,
          clientName: client?.clientName ?? "",
          projectName: project?.projectName ?? "",
          sampleCode: sample?.sampleCode ?? "",
          element,
          strengthClass,
          ageDays,
          result: result.result,
          technicianName: result.technicianName ?? "",
          date: date ?? "",
          castingDate: castingDate ?? "",
          reports
        };
      });
  }, [store, southClientIds, cubeByTest, coreByTest]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (clientId !== "all" && row.test.clientId !== clientId) return false;
      if (projectId !== "all" && row.test.projectId !== projectId) return false;
      if (kind !== "all" && row.kind !== kind) return false;
      const day = row.date.slice(0, 10);
      if (fromDate && (!day || day < fromDate)) return false;
      if (toDate && (!day || day > toDate)) return false;
      if (q) {
        const haystack = [
          row.clientName,
          row.projectName,
          row.sampleCode,
          row.element,
          row.strengthClass,
          row.test.testCode,
          row.result,
          row.reports.map((report) => report.reportNumber).join(" ")
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, clientId, projectId, kind, fromDate, toDate]);

  const sortedRows = useMemo(
    () =>
      sortRows(
        filteredRows,
        (row) => {
          switch (sort.key) {
            case "client":
              return row.clientName;
            case "project":
              return row.projectName;
            case "sample":
              return sampleCodeSortKey(row.sampleCode);
            case "kind":
              return row.kind;
            case "class":
              return row.strengthClass;
            case "age":
              return row.ageDays;
            default:
              return row.date;
          }
        },
        sort
      ),
    [filteredRows, sort]
  );

  // Projects for the dropdown: only those that actually appear in this
  // register, so the filter never offers a project with no coastal cubes.
  const projectOptions = useMemo(() => {
    const ids = new Set(rows.map((row) => row.test.projectId));
    return store.projects
      .filter((project) => ids.has(project.id))
      .sort((a, b) => a.projectName.localeCompare(b.projectName));
  }, [rows, store.projects]);

  const urlParams = {
    q: search,
    client: clientId === "all" ? "" : clientId,
    project: projectId === "all" ? "" : projectId,
    kind: kind === "all" ? "" : kind,
    from: fromDate,
    to: toDate
  };
  const { page, pageCount, pageSize, from, to, setPage } = useTablePage(sortedRows.length, DEFAULT_PAGE_SIZE, urlParams);
  const pageRows = paginate(sortedRows, page, pageSize);

  const cubeCount = rows.filter((row) => row.kind === "cube").length;
  const coreCount = rows.length - cubeCount;

  function clearFilters() {
    setSearch("");
    setClientId("all");
    setProjectId("all");
    setKind("all");
    setFromDate("");
    setToDate("");
  }

  const filtersActive =
    Boolean(search) || clientId !== "all" || projectId !== "all" || kind !== "all" || Boolean(fromDate) || Boolean(toDate);

  async function downloadPdf() {
    // Built from the full filtered, sorted set — not just the page on screen —
    // so the sheet is the whole register as filtered, not one page of it.
    const periodLabel =
      fromDate || toDate
        ? `${fromDate ? formatEuropeanDate(fromDate) : "…"} – ${toDate ? formatEuropeanDate(toDate) : "…"}`
        : "Të gjitha datat";
    const bits: string[] = [];
    if (clientId !== "all") bits.push(`Klienti: ${store.clients.find((c) => c.id === clientId)?.clientName ?? clientId}`);
    if (projectId !== "all") bits.push(`Projekti: ${store.projects.find((p) => p.id === projectId)?.projectName ?? projectId}`);
    if (kind !== "all") bits.push(kind === "cube" ? "Vetëm kube" : "Vetëm karota");
    if (search) bits.push(`Kërkim: “${search}”`);
    const filterSummary = bits.length ? `Filtra: ${bits.join(", ")}` : "";

    const blob = await buildSouthRegisterPdf({
      periodLabel,
      filterSummary,
      rows: sortedRows.map((row) => ({
        date: row.date ? formatEuropeanDate(row.date) : "",
        casting: row.castingDate ? formatEuropeanDate(row.castingDate) : "",
        client: row.clientName,
        project: row.projectName,
        sample: row.sampleCode,
        element: row.element,
        kind: KIND_LABELS[row.kind],
        strengthClass: row.strengthClass,
        age: typeof row.ageDays === "number" && row.ageDays > 0 ? `${row.ageDays} ditë` : "",
        result: row.result,
        reports: row.reports.length
          ? row.reports.map((report) => `${report.reportNumber} (${report.reportSequence}/${report.totalReports})`).join("; ")
          : "Pa raport",
        status: t(`status.${testLifecycle(row.test, store.reports).stage}` as never)
      }))
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `regjistri-jug-${new Date().toISOString().slice(0, 10)}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader
        title="Regjistri Kubeve (Laboratori Jug)"
        description="Teste kubesh dhe karotash betoni për projektet në Vlorë, Palasë, Dhërmi dhe Himarë. Testet e tjera kryhen në laboratorin qendror në Durrës."
      />

      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <span className="rounded-md border border-line bg-white px-3 py-2 font-semibold text-ink">
          {southClients.length} klientë bregdetarë
        </span>
        <span className="rounded-md border border-line bg-white px-3 py-2 text-ink">
          {cubeCount} kube · {coreCount} karota
        </span>
        <button type="button" onClick={downloadPdf} className="btn-secondary px-3 py-2">
          Shkarko tabelën (PDF)
        </button>
      </div>

      <section className="mb-5 rounded-md border border-line bg-white p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <FilterField label="Kërko">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="input mt-1"
              placeholder="Klient, kampion, element, klasë, raport..."
            />
          </FilterField>
          <FilterField label="Klienti">
            <select value={clientId} onChange={(event) => setClientId(event.target.value)} className="input mt-1">
              <option value="all">Të gjithë klientët</option>
              {southClients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.clientName}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Projekti">
            <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="input mt-1">
              <option value="all">Të gjitha projektet</option>
              {projectOptions.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectName}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Lloji">
            <select value={kind} onChange={(event) => setKind(event.target.value)} className="input mt-1">
              <option value="all">Kube dhe karota</option>
              <option value="cube">Vetëm kube</option>
              <option value="core">Vetëm karota</option>
            </select>
          </FilterField>
          <DateRangeField label="Data" from={fromDate} to={toDate} onFrom={setFromDate} onTo={setToDate} />
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-ink">{filteredRows.length} teste</span>
          {filtersActive ? (
            <button type="button" onClick={clearFilters} className="btn-secondary px-3 py-2 text-xs">
              Pastro filtrat
            </button>
          ) : null}
        </div>
      </section>

      <div className="overflow-x-auto rounded-md border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="table-head">
            <tr>
              <SortableTh label="Data" sortKey="date" sort={sort} onToggle={toggle} className="px-4 py-3" />
              <SortableTh label="Klienti" sortKey="client" sort={sort} onToggle={toggle} className="px-4 py-3" />
              <SortableTh label="Projekti" sortKey="project" sort={sort} onToggle={toggle} className="px-4 py-3" />
              <SortableTh label="Kampioni" sortKey="sample" sort={sort} onToggle={toggle} className="px-4 py-3" />
              <th className="px-4 py-3">Elementi</th>
              <SortableTh label="Lloji" sortKey="kind" sort={sort} onToggle={toggle} className="px-4 py-3" />
              <SortableTh label="Klasa" sortKey="class" sort={sort} onToggle={toggle} className="px-4 py-3" />
              <SortableTh label="Mosha" sortKey="age" sort={sort} onToggle={toggle} className="px-4 py-3" />
              <th className="px-4 py-3">Rezultati</th>
              <th className="px-4 py-3">Raporti</th>
              <th className="px-4 py-3">Statusi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {pageRows.map((row) => (
              <tr key={row.test.id} className="align-top hover:bg-lab-mist/40">
                <td className="whitespace-nowrap px-4 py-3">
                  <Link href={`/tests/${row.test.id}`} className="font-semibold text-lab-burgundy hover:text-lab-purple">
                    {row.date ? formatEuropeanDate(row.date) : "—"}
                  </Link>
                  {row.castingDate ? (
                    <div className="text-[11px] text-muted">Betonimi: {formatEuropeanDate(row.castingDate)}</div>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-ink">{row.clientName || "—"}</td>
                <td className="px-4 py-3 text-muted">{row.projectName || "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-ink">{row.sampleCode || "—"}</td>
                <td className="px-4 py-3 text-muted">{row.element || "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink">{KIND_LABELS[row.kind]}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink">{row.strengthClass || "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink">
                  {typeof row.ageDays === "number" && row.ageDays > 0 ? `${row.ageDays} ditë` : "—"}
                </td>
                <td className="px-4 py-3 text-ink">
                  {row.result || "—"}
                  {row.technicianName ? <div className="text-[11px] text-muted">Tekniku: {row.technicianName}</div> : null}
                </td>
                <td className="px-4 py-3">
                  {row.reports.length ? (
                    <div className="flex flex-col gap-1">
                      {row.reports.map((report) => (
                        <Link
                          key={report.id}
                          href={`/reports/${report.id}`}
                          className="font-semibold text-lab-burgundy hover:text-lab-purple"
                        >
                          {report.reportNumber} ({report.reportSequence}/{report.totalReports})
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <span className="text-muted">Pa raport</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <StageCell lifecycle={testLifecycle(row.test, store.reports)} />
                </td>
              </tr>
            ))}
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-4 py-10 text-center text-sm text-muted">
                  Asnjë test kubi ose karote nuk përputhet me filtrat.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        <Pagination
          page={page}
          pageCount={pageCount}
          from={from}
          to={to}
          total={sortedRows.length}
          unfilteredTotal={rows.length}
          onPage={setPage}
        />
      </div>
    </div>
  );
}
