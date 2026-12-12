import type { LabTest, Project, Report, Sample } from "../types";
import type { ClientSlice } from "./session";
import { getTestResultSummary, type TestResultSummary } from "../test-result-summary";
import { batchingPlantsBySample } from "../batching-plant";

/**
 * The portal register — shared between the page and the PDF download.
 *
 * The on-screen table and the downloaded table have to agree row for row, so
 * the rows are built and filtered here once and read from both. Everything a
 * row shows that is not a plain field — the result line, the plant, the
 * structural element, the object it belongs to, and the test label with its
 * age — is derived here, the same way for both.
 */

export type RegisterRow = {
  test: LabTest;
  sample?: Sample;
  project?: Project;
  reports: Report[];
  result: TestResultSummary;
  /** When the test was carried out (end date, else completed, else scheduled). */
  conductedDate: string;
  /** The concrete pour / core casting date, when there is one. */
  castingDate?: string;
  /** The batching plant the pour was mixed at, when recorded. */
  plant?: string;
  /** The structural element the test was run on. */
  element: string;
  /** The object / block number parsed from the element, "" when none. */
  objekti: string;
  /** The test type, with the specimen age appended when the label omits it. */
  testLabel: string;
};

export type RegisterFilters = {
  from: string;
  to: string;
  project?: string;
  testType?: string;
  plant?: string;
  objekti?: string;
  reportStatus?: string;
  q?: string;
};

/** Inclusive date-window test on a yyyy-mm-dd string; an empty bound is open. */
export function dateInRange(value: string | undefined, from: string, to: string) {
  if (!value) return false;
  const date = value.slice(0, 10);
  return (!from || date >= from) && (!to || date <= to);
}

/** The object/block written inside the element text ("OBJEKT 24"), or "". */
export function objektiFromElement(element: string): string {
  const match = element.match(/\bOBJEKT(?:I)?\b[\s.:,-]*([0-9]+(?:-[0-9]+)?)/i);
  return match ? match[1] : "";
}

/** Every register row for a client's slice, derived and sorted as shown. */
export function buildRegisterRows(slice: ClientSlice): RegisterRow[] {
  const plantBySample = batchingPlantsBySample(slice.concreteTests, slice.tests);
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

  return slice.tests
    .map((test) => {
      const sample = slice.samples.find((row) => row.id === test.sampleId);
      const project = slice.projects.find((row) => row.id === test.projectId);
      const reports = slice.reports.filter((row) => row.testId === test.id);
      const result = getTestResultSummary(slice, test);
      const conductedDate = result.testEndDate || test.completedAt?.slice(0, 10) || test.requiredTestDate;
      const element = elementForTest(test.id);
      const objekti = objektiFromElement(element);
      const testLabel = testLabelFor(test.id, test.testType);
      const castingDate = concreteByTest.get(test.id)?.castingDate || coreByTest.get(test.id)?.castingDate;
      return {
        test,
        sample,
        project,
        reports,
        result,
        conductedDate,
        castingDate,
        plant: plantBySample.get(test.sampleId),
        element,
        objekti,
        testLabel
      };
    })
    .sort((a, b) => a.conductedDate.localeCompare(b.conductedDate) || a.test.testCode.localeCompare(b.test.testCode));
}

/** The register rows kept by a set of filters — the same test the page runs. */
export function filterRegisterRows(rows: RegisterRow[], filters: RegisterFilters): RegisterRow[] {
  const projectFilter = filters.project || "all";
  const testTypeFilter = filters.testType || "all";
  const plantFilter = filters.plant || "all";
  const objektiFilter = filters.objekti || "all";
  const reportStatusFilter = filters.reportStatus || "all";
  const search = (filters.q || "").toLowerCase();

  return rows.filter(({ test, sample, project, reports, result, conductedDate, plant, element, objekti, testLabel }) => {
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
      dateInRange(conductedDate, filters.from, filters.to) &&
      (!search || haystack.includes(search))
    );
  });
}
