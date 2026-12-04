import { batchingPlant, batchingPlantsBySample } from "./batching-plant";
import { labMonthly, quantityMode, type OfferValues } from "./offer-fill";
import { priceReport, type PriceSource } from "./offer-pricing";
import { plateOnly } from "./truck-plates";
import type {
  Client,
  ConcreteCompressiveTest,
  LabTest,
  OfferRecord,
  Project,
  Report,
  Sample,
  SteelTensileTest
} from "./types";

/**
 * Përmbledhje e punës për një klient — the monthly analysis a client is sent,
 * and the sheet that goes in front of an invoice.
 *
 * Two dates could anchor a period like this and they disagree, so both are
 * reported rather than one chosen: a sample received on 28 September is tested
 * in October and reported in November, and a month scoped on any single one of
 * those omits work the client will recognise as theirs. So:
 *
 *   - samples are counted by the date they were received,
 *   - tests by the date they were completed,
 *   - reports by the date they were issued.
 *
 * The invoice line is the reports: that is what the client is billed for and
 * what they can check against their own records.
 */
export type AnalysisPeriod = { from: string; to: string };

export type ClientAnalysis = {
  client: Client | undefined;
  period: AnalysisPeriod;
  samplesReceived: number;
  testsCompleted: number;
  reportsIssued: number;
  /** Working days from sample received to report issued, averaged. */
  averageTurnaroundDays: number | undefined;
  projects: Array<{ id: string; name: string; samples: number; tests: number; reports: number }>;
  /**
   * What was done, with the samples it was done on and the certificates it
   * produced named beside it.
   *
   * A client reading a month's work starts at the test name and then wants the
   * two things that make the line checkable: how many of their samples went
   * through it, and which report numbers came out. The numbers are listed
   * rather than only counted, so the row reconciles against the client's own
   * file without reading the whole report table underneath it.
   */
  byTestType: Array<{
    label: string;
    samples: number;
    tests: number;
    reports: number;
    reportNumbers: string[];
    /** Compressive-strength spread, where the type produces a numeric result. */
    result?: { specimens: number; averageMpa: number; minMpa: number; maxMpa: number };
  }>;
  /**
   * The same three counts against the material, not the test.
   *
   * byTestType answers what was done; this answers what it was done to,
   * which is the division a client reads first - forty sets of cubes, nine
   * rebar, two sands. Neither stands in for the other: one material is
   * tested several ways, and one test type runs on several materials.
   */
  bySampleType: Array<{ type: string; samples: number; tests: number; reports: number }>;
  byMonth: Array<{ key: string; label: string; samples: number; tests: number; reports: number }>;
  concrete: ConcreteSummary | undefined;
  concreteRows: ConcreteCubeRow[];
  steel: SteelSummary | undefined;
  steelRows: SteelBarRow[];
  /**
   * Every certificate the period issued, priced one by one.
   *
   * Not printed as a table any more: each number is already named under its
   * own test type and, for concrete and steel, against its register number and
   * its results. This is the detail the valuation is summed from — and what to
   * read when a figure on it has to be explained.
   */
  reportRows: Array<{
    reportNumber: string;
    sampleCode: string;
    projectName: string;
    testType: string;
    issuedAt: string | undefined;
    status: string;
    /** The catalogue line this work was billed on, when one matched. */
    code?: string;
    unitPrice?: number;
    value?: number;
    priceSource: PriceSource;
    /** Why the figure should be looked at before it reaches an invoice. */
    caution?: string;
  }>;
  pricing: AnalysisPricing;
};

/**
 * What the period is worth.
 *
 * The sheet already listed the work; this puts a figure beside it, so the page
 * a client checks off against their own records is the page that goes in front
 * of the invoice. Prices come from the client's accepted offer where the
 * project has one, and from the 2026 catalogue where it does not.
 *
 * `unpriced` is the honest part: work that matched no catalogue line is
 * counted and named rather than quietly left out of the total.
 */
export type AnalysisPricing = {
  subtotal: number;
  vat: number;
  total: number;
  vatRate: number;
  /** One line per catalogue code, which is how an invoice reads. */
  lines: Array<{
    code: string;
    name: string;
    unit: string;
    reports: number;
    unitPrice: number;
    value: number;
    source: PriceSource;
    caution?: string;
  }>;
  unpriced: number;
  /** The offers the prices came from, by number, for the sheet to name. */
  offerNumbers: string[];
  /**
   * Set when the work is covered by a framework contract at a monthly rate.
   *
   * Then the lines above stop being the bill and become the evidence: they
   * show what the month's testing was worth, while what the client owes is the
   * agreed rate for however many months the period covers. Billing such a
   * client per report would be charging them twice for work the rate already
   * bought.
   */
  framework?: {
    rate: number;
    months: number;
    contracted: number;
    offerNumbers: string[];
  };
};

/** Calendar months a period touches, counting both ends. */
function monthsInPeriod(period: AnalysisPeriod): number {
  const [fromYear, fromMonth] = period.from.split("-").map(Number);
  const [toYear, toMonth] = period.to.split("-").map(Number);
  if (!fromYear || !toYear) return 1;
  return Math.max(1, (toYear - fromYear) * 12 + (toMonth - fromMonth) + 1);
}

/**
 * One line per pour and age — the table this summary exists for.
 *
 * A client wants to read down a month of concrete and see, for each set of
 * cubes: which register number, which element, when it was cast, when it was
 * broken, at what age, what each cube gave and what the set averaged. That is
 * the sheet they can put beside their own pour records, and it is the reason
 * the whole page is landscape.
 */
export type ConcreteCubeRow = {
  sampleCode: string;
  projectName: string;
  element: string;
  /**
   * Impianti — which batching plant the pour was mixed at, where the worksheet
   * said so. Undefined is the common case and prints as a dash: most clients
   * never record it. A cube that names its own plant overrides this one.
   */
  batchingPlant: string | undefined;
  strengthClass: string;
  castingDate: string;
  testDate: string;
  ageDays: number | undefined;
  /** One entry per cube, each its own line on the sheet. */
  cubes: ConcreteCubeLine[];
  averageMpa: number | undefined;
  reportNumber: string;
};

export type ConcreteCubeLine = {
  specimenCode: string;
  ageDays: number | undefined;
  weightKg: number | undefined;
  loadKn: number | undefined;
  strengthMpa: number | undefined;
  truckPlate: string | undefined;
  /**
   * Impianti, where this cube's own plate line named it. Per cube rather than
   * per pour because that is how it is written: one delivery note per lorry,
   * and a pour can arrive from two plants.
   */
  batchingPlant: string | undefined;
};

export type ConcreteSummary = {
  specimens: number;
  averageStrengthMpa: number;
  minStrengthMpa: number;
  maxStrengthMpa: number;
  byClass: Array<{ strengthClass: string; specimens: number; averageStrengthMpa: number }>;
};

/**
 * One line per tested bar — the steel sheet, read the way the cube sheet is.
 *
 * Reinforcement arrives as a bundle and leaves as a certificate per diameter,
 * three bars to a set, so the client has the same question of it that they have
 * of concrete: for each set, which register number, which diameter, what each
 * bar gave and what the set averaged.
 */
export type SteelBarRow = {
  sampleCode: string;
  projectName: string;
  element: string;
  /** Ø nominale — the size ordered, which is how a client reads the sheet. */
  nominalDiameterMm: number | undefined;
  /** Data e furnizimit, where the worksheet carried it. */
  supplyDate: string;
  testDate: string;
  bars: SteelBarLine[];
  /** The set's own averages — the figures its certificate declares. */
  averageYieldMpa: number | undefined;
  averageTensileMpa: number | undefined;
  averageRatio: number | undefined;
  averageElongationPercent: number | undefined;
  reportNumber: string;
};

export type SteelBarLine = {
  specimenCode: string;
  nominalDiameterMm: number | undefined;
  actualDiameterMm: number | undefined;
  unitWeightKgPerM: number | undefined;
  yieldStrengthMpa: number | undefined;
  tensileStrengthMpa: number | undefined;
  /** Rm / Re, computed here exactly as the certificate computes it. */
  ratio: number | undefined;
  elongationPercent: number | undefined;
};

/**
 * Steel across the period.
 *
 * No pass/fail and no grade column, for the same reason the concrete summary
 * has none: the limits a bar is judged against are printed on its own
 * certificate beside the grade, and a summary that declared conformity would be
 * making a declaration the laboratory has not made anywhere else.
 */
export type SteelSummary = {
  specimens: number;
  averageYieldMpa: number | undefined;
  averageTensileMpa: number | undefined;
  averageRatio: number | undefined;
  averageElongationPercent: number | undefined;
};

const MONTHS_SQ = [
  "Janar", "Shkurt", "Mars", "Prill", "Maj", "Qershor",
  "Korrik", "Gusht", "Shtator", "Tetor", "Nëntor", "Dhjetor"
];

/** A stored date or timestamp falls inside the period, compared as calendar days. */
function inPeriod(value: string | undefined, period: AnalysisPeriod) {
  if (!value) return false;
  const day = value.slice(0, 10);
  return day >= period.from && day <= period.to;
}

/** The date a report actually went out; falls back through the lifecycle. */
export function reportIssuedOn(report: Report) {
  return report.issuedAt ?? report.approvedAt ?? report.createdAt;
}

function monthKey(value: string) {
  return value.slice(0, 7);
}

function monthLabel(key: string) {
  const [year, month] = key.split("-");
  return `${MONTHS_SQ[Number(month) - 1] ?? month} ${year}`;
}

function round(value: number, places = 1) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/** A measured figure, or nothing. Zero is a missing reading, not a result. */
function positive(value: number | undefined) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

/** The mean of the readings that are there, or nothing if none are. */
function mean(values: Array<number | undefined>, places = 2) {
  const usable = values.filter((value): value is number => positive(value) !== undefined);
  return usable.length ? round(usable.reduce((sum, value) => sum + value, 0) / usable.length, places) : undefined;
}

/**
 * Cuts a test's specimens into the sets its certificates were issued for.
 *
 * A set of specimens is not a report. Six cubes from one pour are broken under
 * one register number and reported on two certificates, three cubes each —
 * which is what the report form holds and what the client is sent. Steel is cut
 * the same way: by diameter, then in threes.
 *
 * This summary used to name one report per test, so a pour of six cubes printed
 * one number against all six, and a pour of fifty printed one number against
 * fifty. Each report carries the codes of the specimens it covers, so the set
 * is read back off the report rather than guessed. Specimens no report claims
 * come last under a dash, which is the honest answer for a set whose report has
 * not been drafted yet.
 */
function specimenSets<T>(items: T[], codeOf: (item: T) => string, reports: Report[]) {
  const claimed = new Set<number>();
  const sets: Array<{ reportNumber: string; items: T[] }> = [];
  const ordered = [...reports].sort(
    (a, b) => (a.reportSequence ?? 0) - (b.reportSequence ?? 0) || a.reportNumber.localeCompare(b.reportNumber)
  );

  for (const report of ordered) {
    const codes = new Set((report.specimenCodes ?? []).map((code) => String(code).trim()));
    const picked: T[] = [];
    items.forEach((item, index) => {
      if (claimed.has(index) || !codes.has(codeOf(item).trim())) return;
      claimed.add(index);
      picked.push(item);
    });
    if (picked.length) sets.push({ reportNumber: report.reportNumber, items: picked });
  }

  const unclaimed = items.filter((_, index) => !claimed.has(index));
  // One report and nothing matched: the oldest tests hold a single result with
  // no specimen list and were reported under the register number itself, so the
  // report is named rather than lost. Two reports and nothing matched is left
  // as a dash — there is then no way to tell which set a specimen belongs to,
  // and a guess on a client's sheet is worse than a question mark.
  if (items.length && unclaimed.length === items.length && ordered.length === 1) {
    return [{ reportNumber: ordered[0].reportNumber, items }];
  }
  if (unclaimed.length) sets.push({ reportNumber: "—", items: unclaimed });
  return sets;
}

export function buildClientAnalysis(
  source: {
    clients: Client[];
    projects: Project[];
    samples: Sample[];
    tests: LabTest[];
    reports: Report[];
    concreteTests: ConcreteCompressiveTest[];
    steelTests?: SteelTensileTest[];
    /** The offer register, for pricing at what the client actually agreed. */
    offers?: OfferRecord[];
  },
  clientId: string,
  period: AnalysisPeriod
): ClientAnalysis {
  const client = source.clients.find((row) => row.id === clientId);
  const projectName = (id: string) => source.projects.find((row) => row.id === id)?.projectName ?? "—";

  const samples = source.samples.filter((row) => row.clientId === clientId);
  const sampleById = new Map(samples.map((row) => [row.id, row]));

  const periodSamples = samples.filter((row) => inPeriod(row.dateReceived, period));
  // A completed test is one carrying a completion date, not one whose status
  // still reads "Completed". The status moves on the moment a report is drafted
  // and approved, so filtering on it counted nothing: BREGU had sixteen tests
  // finished in September, every one of them sitting at "Report Approved" or
  // "Sent to Client", and the summary would have reported zero work done
  // alongside twenty-one issued reports.
  //
  // completedAt is the honest field: it is set when the technician finishes and
  // cleared again if the results are rejected, so rework does not count twice.
  const periodTests = source.tests.filter(
    (row) => row.clientId === clientId && inPeriod(row.completedAt, period)
  );
  // A rejected report was never issued, so it is not work the client is billed
  // for and does not belong on a summary that accompanies an invoice.
  const periodReports = source.reports.filter(
    (row) =>
      row.clientId === clientId &&
      row.reportStatus !== "Rejected" &&
      inPeriod(reportIssuedOn(row), period)
  );

  // --- turnaround ---------------------------------------------------------
  // Measured from the sample arriving to its report going out, which is the
  // span the client experiences. Concrete waits 28 days by design, so this is
  // reported as-is rather than judged against a target.
  const spans: number[] = [];
  for (const report of periodReports) {
    const sample = sampleById.get(report.sampleId);
    const issued = reportIssuedOn(report);
    if (!sample?.dateReceived || !issued) continue;
    const days = Math.round(
      (new Date(issued.slice(0, 10)).getTime() - new Date(sample.dateReceived.slice(0, 10)).getTime()) / 86_400_000
    );
    if (Number.isFinite(days) && days >= 0) spans.push(days);
  }
  const averageTurnaroundDays = spans.length
    ? round(spans.reduce((sum, value) => sum + value, 0) / spans.length)
    : undefined;

  // --- by project ---------------------------------------------------------
  const projectIds = new Set<string>([
    ...periodSamples.map((row) => row.projectId),
    ...periodTests.map((row) => row.projectId),
    ...periodReports.map((row) => row.projectId)
  ]);
  const projects = [...projectIds]
    .map((id) => ({
      id,
      name: projectName(id),
      samples: periodSamples.filter((row) => row.projectId === id).length,
      tests: periodTests.filter((row) => row.projectId === id).length,
      reports: periodReports.filter((row) => row.projectId === id).length
    }))
    .sort((a, b) => b.reports - a.reports || b.tests - a.tests || a.name.localeCompare(b.name, "sq"));

  // --- by test type -------------------------------------------------------
  type TestTypeTally = { tests: number; reports: number; samples: Set<string>; reportNumbers: string[] };
  const testTypes = new Map<string, TestTypeTally>();
  const tally = (label: string) => {
    const row = testTypes.get(label) ?? { tests: 0, reports: 0, samples: new Set<string>(), reportNumbers: [] };
    testTypes.set(label, row);
    return row;
  };
  for (const test of periodTests) {
    const row = tally(test.testType);
    row.tests += 1;
    // Samples counted distinct: one set of cubes is broken at 7 days and again
    // at 28, which is two tests on one sample, and a sample column that read
    // two here would disagree with every other table on the sheet.
    row.samples.add(test.sampleId);
  }
  const testById = new Map(source.tests.map((row) => [row.id, row]));
  for (const report of periodReports) {
    const test = testById.get(report.testId);
    const row = tally(test?.testType ?? "—");
    row.reports += 1;
    row.reportNumbers.push(report.reportNumber);
    // A report issued this month for a test finished last month still brings
    // its sample to this row, so the sample count covers the work listed
    // beside it rather than only the part of it that was tested in the period.
    row.samples.add(report.sampleId);
  }
  // Compressive-strength results carried per test type, so the summary can show
  // the avg/min/max spread beside the counts wherever the type gives a number.
  // Grouped by the test's own type — one row per type, not per strength class.
  const periodTestById = new Map(periodTests.map((test) => [test.id, test]));
  const strengthsByType = new Map<string, number[]>();
  for (const concrete of source.concreteTests) {
    const test = periodTestById.get(concrete.testId);
    if (!test) continue;
    const values = concrete.specimens?.length
      ? concrete.specimens.map((specimen) => specimen.compressiveStrengthMpa)
      : [concrete.compressiveStrengthMpa];
    for (const value of values) {
      if (typeof value === "number" && Number.isFinite(value) && value > 0) {
        const list = strengthsByType.get(test.testType) ?? [];
        list.push(value);
        strengthsByType.set(test.testType, list);
      }
    }
  }

  const byTestType = [...testTypes.entries()]
    .map(([label, row]) => {
      const strengths = strengthsByType.get(label);
      const result = strengths?.length
        ? {
            specimens: strengths.length,
            averageMpa: round(strengths.reduce((sum, value) => sum + value, 0) / strengths.length, 2),
            minMpa: round(Math.min(...strengths), 2),
            maxMpa: round(Math.max(...strengths), 2)
          }
        : undefined;
      return {
        label,
        samples: row.samples.size,
        tests: row.tests,
        reports: row.reports,
        // Numerically, so 985/26 follows 984/26 instead of 9841/26.
        reportNumbers: [...row.reportNumbers].sort((a, b) => a.localeCompare(b, "sq", { numeric: true })),
        result
      };
    })
    .sort((a, b) => b.tests - a.tests || b.reports - a.reports);

  // --- by sample type -----------------------------------------------------
  // Neither a test nor a report carries the material - each carries the
  // sample - so both are counted through it, on the same three dates as
  // everything else here. A test whose sample has left the register counts
  // under a dash rather than going missing from the totals.
  const sampleTypes = new Map<string, { samples: number; tests: number; reports: number }>();
  const bumpSampleType = (type: string, field: "samples" | "tests" | "reports") => {
    const row = sampleTypes.get(type) ?? { samples: 0, tests: 0, reports: 0 };
    row[field] += 1;
    sampleTypes.set(type, row);
  };
  for (const sample of periodSamples) bumpSampleType(sample.sampleType || "—", "samples");
  for (const test of periodTests) {
    bumpSampleType(sampleById.get(test.sampleId)?.sampleType || "—", "tests");
  }
  for (const report of periodReports) {
    bumpSampleType(sampleById.get(report.sampleId)?.sampleType || "—", "reports");
  }
  const bySampleType = [...sampleTypes.entries()]
    .map(([type, counts]) => ({ type, ...counts }))
    .sort(
      (a, b) =>
        b.samples - a.samples || b.reports - a.reports || b.tests - a.tests || a.type.localeCompare(b.type, "sq")
    );

  // --- by month -----------------------------------------------------------
  const monthKeys = new Set<string>([
    ...periodSamples.map((row) => monthKey(row.dateReceived)),
    ...periodTests.map((row) => monthKey(row.completedAt ?? "")),
    ...periodReports.map((row) => monthKey(reportIssuedOn(row) ?? ""))
  ]);
  monthKeys.delete("");
  const byMonth = [...monthKeys]
    .sort()
    .map((key) => ({
      key,
      label: monthLabel(key),
      samples: periodSamples.filter((row) => monthKey(row.dateReceived) === key).length,
      tests: periodTests.filter((row) => monthKey(row.completedAt ?? "") === key).length,
      reports: periodReports.filter((row) => monthKey(reportIssuedOn(row) ?? "") === key).length
    }));

  // --- concrete strengths -------------------------------------------------
  const concrete = summariseConcrete(source.concreteTests, periodTests, sampleById);

  // Which certificates cover this client's work, drafts included: a number is
  // reserved for a set the moment its report is drafted, and the set should
  // name it. Rejected reports are left out — that number was never issued.
  // Read off the whole register rather than the period's reports, because a set
  // broken on the 28th is reported in the following month and its number
  // exists all the same; naming it is what lets the client find the document.
  const reportsByTest = new Map<string, Report[]>();
  for (const report of source.reports) {
    if (report.reportStatus === "Rejected" || report.reportKind) continue;
    if (report.clientId !== clientId && !sampleById.has(report.sampleId)) continue;
    reportsByTest.set(report.testId, [...(reportsByTest.get(report.testId) ?? []), report]);
  }
  // Resolved over the client's whole concrete register rather than the period's
  // tests, because the plant is typed on whichever worksheet the technician had
  // open — often the 7-day one, which a 28-day period does not contain.
  const plantBySample = batchingPlantsBySample(source.concreteTests, source.tests);
  const concreteRows: ConcreteCubeRow[] = periodTests.flatMap((test): ConcreteCubeRow[] => {
    const result = source.concreteTests.find((row) => row.testId === test.id);
    if (!result) return [];
    const sample = sampleById.get(test.sampleId);
    const specimens = result.specimens?.length ? result.specimens : undefined;
    // One line per cube. Older tests hold a single result rather than a
    // specimen list, so they become a set of one rather than disappearing.
    const cubes: ConcreteCubeLine[] = specimens
      ? specimens.map((specimen) => ({
          specimenCode: specimen.specimenCode,
          ageDays: specimen.ageDays,
          weightKg: specimen.weightKg,
          loadKn: specimen.maximumLoadKn,
          strengthMpa: specimen.compressiveStrengthMpa,
          truckPlate: plateOnly(specimen.truckPlate ?? "") || undefined,
          batchingPlant: batchingPlant(specimen.truckPlate)
        }))
      : [
          {
            specimenCode: sample?.sampleCode ?? "—",
            ageDays: result.ageDays,
            weightKg: result.weight,
            loadKn: result.maximumLoadKn,
            strengthMpa: result.compressiveStrengthMpa,
            truckPlate: plateOnly(result.truckPlates?.[0] ?? "") || undefined,
            batchingPlant: batchingPlant(result.truckPlates?.[0])
          }
        ];
    const pour = {
      sampleCode: sample?.sampleCode ?? "—",
      projectName: projectName(test.projectId),
      // Element as the worksheet recorded it, falling back to how the sample
      // was described at reception — which is what it is called on site.
      element: result.element || sample?.sampleDescription || "—",
      batchingPlant: sample ? plantBySample.get(sample.id) : undefined,
      strengthClass: result.strengthClass || sample?.notes?.match(/C\d+\/\d+/)?.[0] || "—",
      castingDate: result.castingDate || sample?.concretingDate || "—",
      testDate: result.testEndDate || result.testDate || test.completedAt?.slice(0, 10) || "—",
      ageDays: specimens?.[0]?.ageDays ?? result.ageDays ?? test.scheduledAgeDays
    };
    // One row per certificate rather than one per test, and the average with
    // it: six cubes from one pour are two reports of three, each declaring its
    // own mean, and the sheet used to print one of those numbers against all
    // six — or against fifty, on a pour that ran to fifty.
    return specimenSets(cubes, (cube) => cube.specimenCode, reportsByTest.get(test.id) ?? []).map((set) => ({
      ...pour,
      cubes: set.items,
      averageMpa: mean(set.items.map((cube) => cube.strengthMpa)),
      reportNumber: set.reportNumber
    }));
  });

  // Reading order is the pour: when it was cast, then which register number,
  // then 7-day before 28-day — the sequence the client's own site diary runs in.
  concreteRows.sort(
    (a: ConcreteCubeRow, b: ConcreteCubeRow) =>
      a.castingDate.localeCompare(b.castingDate) ||
      a.sampleCode.localeCompare(b.sampleCode) ||
      (a.ageDays ?? 0) - (b.ageDays ?? 0) ||
      // Two certificates off one pour at one age: keep them in the order they
      // were numbered, so the sheet reads the way the documents are filed.
      a.reportNumber.localeCompare(b.reportNumber, "sq", { numeric: true })
  );

  // --- steel, read the same way as the cubes --------------------------------
  //
  // A bundle of reinforcement is tested bar by bar and certified by diameter,
  // three bars to a certificate, so the set here is the certificate's set and
  // its averages are the figures that certificate declares.
  const steelRows: SteelBarRow[] = (source.steelTests ?? []).length
    ? periodTests.flatMap((test): SteelBarRow[] => {
        const steel = source.steelTests?.find((row) => row.testId === test.id);
        if (!steel?.specimens?.length) return [];
        const sample = sampleById.get(test.sampleId);
        const bars: SteelBarLine[] = steel.specimens.map((specimen) => {
          const yieldStrengthMpa = positive(specimen.yieldStrengthMpa);
          const tensileStrengthMpa = positive(specimen.tensileStrengthMpa);
          return {
            specimenCode: specimen.specimenCode,
            nominalDiameterMm: positive(specimen.nominalDiameterMm),
            actualDiameterMm: positive(specimen.actualDiameterMm),
            unitWeightKgPerM: positive(specimen.unitWeightKgPerM),
            yieldStrengthMpa,
            tensileStrengthMpa,
            // Computed rather than stored, exactly as the certificate computes
            // it, so the two documents cannot disagree.
            ratio:
              yieldStrengthMpa && tensileStrengthMpa ? round(tensileStrengthMpa / yieldStrengthMpa, 2) : undefined,
            elongationPercent: positive(specimen.elongationPercent)
          };
        });
        const bundle = {
          sampleCode: sample?.sampleCode ?? "—",
          projectName: projectName(test.projectId),
          element: sample?.sampleDescription || sample?.sampleType || "Shufër çeliku",
          supplyDate: steel.supplyDate || "—",
          testDate: steel.testEndDate || steel.testStartDate || test.completedAt?.slice(0, 10) || "—"
        };
        return specimenSets(bars, (bar) => bar.specimenCode, reportsByTest.get(test.id) ?? []).map((set) => ({
          ...bundle,
          // The certificate's own diameter: a set is cut by diameter before it
          // is cut into threes, so every bar in it is the same size.
          nominalDiameterMm: set.items[0]?.nominalDiameterMm ?? set.items[0]?.actualDiameterMm,
          bars: set.items,
          averageYieldMpa: mean(set.items.map((bar) => bar.yieldStrengthMpa)),
          averageTensileMpa: mean(set.items.map((bar) => bar.tensileStrengthMpa)),
          averageRatio: mean(set.items.map((bar) => bar.ratio)),
          averageElongationPercent: mean(set.items.map((bar) => bar.elongationPercent)),
          reportNumber: set.reportNumber
        }));
      })
    : [];

  // Chronological like the cube sheet, then by register number and diameter.
  steelRows.sort(
    (a, b) =>
      a.testDate.localeCompare(b.testDate) ||
      a.sampleCode.localeCompare(b.sampleCode) ||
      (a.nominalDiameterMm ?? 0) - (b.nominalDiameterMm ?? 0) ||
      a.reportNumber.localeCompare(b.reportNumber, "sq", { numeric: true })
  );

  const steel = summariseSteel(steelRows);

  // --- the invoice line ---------------------------------------------------
  //
  // Each report is priced on the catalogue line its sample and test belong to,
  // at the price the client's own accepted offer put on that line where their
  // project has one. A report whose sample has gone from the register prices
  // as unmatched rather than as nothing: it is still work that was done, and
  // it should be visible on the sheet as a question.
  const acceptedFor = (projectId: string) =>
    source.offers?.find((offer) => offer.status === "Pranuar" && offer.projectId === projectId);

  const reportRows = periodReports
    .map((report) => {
      const test = testById.get(report.testId);
      const sample = sampleById.get(report.sampleId);
      const priced = priceReport(sample?.sampleType ?? "", test?.testType ?? "", acceptedFor(report.projectId));
      return {
        reportNumber: report.reportNumber,
        sampleCode: sample?.sampleCode ?? "—",
        projectName: projectName(report.projectId),
        testType: test?.testType ?? "—",
        issuedAt: reportIssuedOn(report),
        status: report.reportStatus,
        code: priced.code,
        unitPrice: priced.unitPrice,
        value: priced.unitPrice,
        priceSource: priced.source,
        caution: priced.caution
      };
    })
    .sort((a, b) => (a.issuedAt ?? "").localeCompare(b.issuedAt ?? "") || a.reportNumber.localeCompare(b.reportNumber));

  const pricing = summarisePricing(
    reportRows,
    periodReports.map((report) => acceptedFor(report.projectId)),
    period
  );

  return {
    client,
    period,
    samplesReceived: periodSamples.length,
    testsCompleted: periodTests.length,
    reportsIssued: periodReports.length,
    averageTurnaroundDays,
    projects,
    byTestType,
    bySampleType,
    byMonth,
    concrete,
    concreteRows,
    steel,
    steelRows,
    reportRows,
    pricing
  };
}

const VAT_RATE = 0.2;

/**
 * The priced lines, grouped the way an invoice reads: one line per catalogue
 * code with a count beside it, rather than four hundred identical rows.
 *
 * Reports that matched no code are counted separately. They are left out of
 * the total because there is no honest figure to add — but they are named, so
 * the sheet says how much work it could not value instead of silently
 * understating the month.
 */
function summarisePricing(
  rows: ClientAnalysis["reportRows"],
  offers: Array<OfferRecord | undefined>,
  period: AnalysisPeriod
): AnalysisPricing {
  const byCode = new Map<string, AnalysisPricing["lines"][number]>();
  let unpriced = 0;

  for (const row of rows) {
    if (!row.code || row.unitPrice === undefined) {
      unpriced += 1;
      continue;
    }
    // Keyed on code and price together: the same test billed at an offer price
    // on one project and at list on another is two lines, not an average.
    const key = `${row.code}@${row.unitPrice}`;
    const line = byCode.get(key) ?? {
      code: row.code,
      name: row.testType,
      unit: "raport",
      reports: 0,
      unitPrice: row.unitPrice,
      value: 0,
      source: row.priceSource,
      caution: row.caution
    };
    line.reports += 1;
    line.value += row.unitPrice;
    byCode.set(key, line);
  }

  const lines = [...byCode.values()].sort((a, b) => b.value - a.value || a.code.localeCompare(b.code));
  const subtotal = lines.reduce((sum, line) => sum + line.value, 0);
  const inPlay = offers.filter((offer): offer is OfferRecord => Boolean(offer));
  const offerNumbers = [...new Set(inPlay.map((offer) => offer.offerNumber))].sort();

  // A framework offer is a monthly rate, so the bill is the rate and not the
  // sum of the work. Several such offers in one period would need a rate per
  // project rather than one for the client, which the register has never had:
  // every code carries one object. Summed, so two sites on two contracts read
  // as what the client owes in total.
  const frameworks = inPlay.filter((offer) => quantityMode(offer.values as OfferValues) === "monthly");
  const framework = frameworks.length
    ? (() => {
        const months = monthsInPeriod(period);
        const rate = [...new Set(frameworks.map((offer) => offer.id))]
          .map((id) => frameworks.find((offer) => offer.id === id)!)
          .reduce((sum, offer) => sum + labMonthly(offer.values as OfferValues).quotedMonthly, 0);
        return {
          rate,
          months,
          contracted: rate * months,
          offerNumbers: [...new Set(frameworks.map((offer) => offer.offerNumber))].sort()
        };
      })()
    : undefined;

  return {
    subtotal,
    vat: subtotal * VAT_RATE,
    total: subtotal * (1 + VAT_RATE),
    vatRate: VAT_RATE,
    lines,
    unpriced,
    offerNumbers,
    framework
  };
}

/**
 * Compressive strength across the period, by class.
 *
 * Deliberately no pass/fail column. Conformity is judged against the class by
 * rules in EN 206 that need the whole pour, not the cubes one lab happened to
 * receive, and a summary that printed "failed" next to a cube would be making a
 * declaration the lab has not made on any report.
 */
function summariseConcrete(
  concreteTests: ConcreteCompressiveTest[],
  periodTests: LabTest[],
  sampleById: Map<string, Sample>
): ConcreteSummary | undefined {
  const periodTestIds = new Set(periodTests.map((row) => row.id));
  const strengths: Array<{ value: number; strengthClass: string }> = [];

  for (const concrete of concreteTests) {
    if (!periodTestIds.has(concrete.testId)) continue;
    const test = periodTests.find((row) => row.id === concrete.testId);
    const sample = test ? sampleById.get(test.sampleId) : undefined;
    const strengthClass =
      concrete.strengthClass || sample?.notes?.match(/C\d+\/\d+/)?.[0] || "Pa klasë";
    const specimens = concrete.specimens?.length
      ? concrete.specimens.map((specimen) => specimen.compressiveStrengthMpa)
      : [concrete.compressiveStrengthMpa];
    for (const value of specimens) {
      if (typeof value === "number" && Number.isFinite(value) && value > 0) {
        strengths.push({ value, strengthClass });
      }
    }
  }

  if (!strengths.length) return undefined;

  const values = strengths.map((row) => row.value);
  const classes = new Map<string, number[]>();
  for (const row of strengths) {
    const list = classes.get(row.strengthClass) ?? [];
    list.push(row.value);
    classes.set(row.strengthClass, list);
  }

  return {
    specimens: values.length,
    averageStrengthMpa: round(values.reduce((sum, value) => sum + value, 0) / values.length, 2),
    minStrengthMpa: round(Math.min(...values), 2),
    maxStrengthMpa: round(Math.max(...values), 2),
    byClass: [...classes.entries()]
      .map(([strengthClass, list]) => ({
        strengthClass,
        specimens: list.length,
        averageStrengthMpa: round(list.reduce((sum, value) => sum + value, 0) / list.length, 2)
      }))
      .sort((a, b) => b.specimens - a.specimens || a.strengthClass.localeCompare(b.strengthClass))
  };
}

/**
 * Steel across the period, averaged over every bar that was pulled.
 *
 * Averaged across diameters on purpose: yield and tensile strength are
 * properties of the steel and not of the bar's size, so one figure for the
 * month is a figure about the material the client was supplied. Elongation and
 * the Rm/Re ratio are the same. What is NOT averaged here is conformity — the
 * grade and its limits are printed on each certificate, where the comparison
 * belongs.
 */
function summariseSteel(rows: SteelBarRow[]): SteelSummary | undefined {
  const bars = rows.flatMap((row) => row.bars);
  if (!bars.length) return undefined;
  return {
    specimens: bars.length,
    averageYieldMpa: mean(bars.map((bar) => bar.yieldStrengthMpa)),
    averageTensileMpa: mean(bars.map((bar) => bar.tensileStrengthMpa)),
    averageRatio: mean(bars.map((bar) => bar.ratio)),
    averageElongationPercent: mean(bars.map((bar) => bar.elongationPercent))
  };
}

/** First and last day of a month, for the default period. */
export function monthPeriod(today = new Date()): AnalysisPeriod {
  const pad = (value: number) => String(value).padStart(2, "0");
  const year = today.getFullYear();
  const month = today.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  return { from: `${year}-${pad(month + 1)}-01`, to: `${year}-${pad(month + 1)}-${pad(lastDay)}` };
}

/** "1 shtator 2026 – 30 shtator 2026", for the heading. */
export function formatPeriod(period: AnalysisPeriod) {
  const pretty = (value: string) => {
    const [year, month, day] = value.split("-");
    return `${Number(day)} ${(MONTHS_SQ[Number(month) - 1] ?? month).toLowerCase()} ${year}`;
  };
  return `${pretty(period.from)} – ${pretty(period.to)}`;
}
