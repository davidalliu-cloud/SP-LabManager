"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Dispatch, FormEvent, SetStateAction, useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { StageCell } from "@/components/ui/stage-cell";
import { AggregateFractionCard } from "@/components/samples/aggregate-fraction-card";
import { testLifecycle } from "@/lib/sample-stage";
import { normalizeSampleType, getMortarTestKind, isAggregateAcvAccreditedTest, isAggregateBulkDensityAccreditedTest, isAggregateChemicalAccreditedTest, isAggregateDensityAbsorptionAccreditedTest, isAggregateElongationIndexAccreditedTest, isAggregateFillerDensityAccreditedTest, isAggregateFlakinessIndexAccreditedTest, isAggregateFreezeThawAccreditedTest, isAggregateGranulometrySampleType, isAggregateLosAngelesAccreditedTest, isAggregateSandEquivalentAccreditedTest, isAggregateShapeIndexAccreditedTest, isAggregateSoundnessAccreditedTest, isAsphaltAccreditedTest, isAsphaltJobMixAccreditedTest, isAdmixtureAccreditedTest, isMasonryUnitAccreditedTest, isWaterAnalysisAccreditedTest, isSclerometerAccreditedTest, isStaticPlateAccreditedTest, isDynamicPlateAccreditedTest, isCementBlaineAstmAccreditedTest, isCementBlaineBsEnAccreditedTest, isCementConsistencyAccreditedTest, isCementStrengthAccreditedTest, isConcreteCoreAccreditedTest, isConcreteDensityAccreditedTest, isConcreteFlexuralAccreditedTest, isConcreteIndirectTensileAccreditedTest, isConcreteWaterPenetrationAccreditedTest, isMortarAccreditedTest, isSteelSampleType, isThermalInsulationAccreditedTest, isMasonryUnitSampleType, isPavingElementAccreditedTest, isPavingElementSampleType, pavingElementKind } from "@/lib/accredited-tests";
import { admixtureDeterminationsDisagree } from "@/lib/calculations";
import { formatEuropeanDate } from "@/lib/date-format";
import { useLabStore } from "@/lib/lab-store";
import { GeotechWorksheet } from "@/components/geotech/geotech-worksheet";
import { geotechKindForTest, geotechReportGroups } from "@/lib/geotech/registry";
import { canEditTestData, canGenerateReportForTest, canReviewTests, canViewClientIdentity } from "@/lib/permissions";
import type { AsphaltGradationTarget, AsphaltReportKind, LabTest, LabUser, MasonryUnitCategory, MortarTest, MortarTestKind, Sample, StaticPlateLayerType } from "@/lib/types";
import { ASPHALT_GRADATION_TARGETS, assessGradation, defaultGradationTarget, formatLimit, gradationVerdict, limitAtSieve } from "@/lib/asphalt-gradation-limits";
import { plateCase } from "@/lib/truck-plates";
import { THERMAL_SUB_SPECIMEN_COUNT, thermalAverages, thermalSubSpecimens } from "@/lib/thermal-insulation";
import { DEFAULT_BITUMEN_DENSITY_GCM3, calculateInitialGaugeLength, calculateJobMixDosageMasses, calculateJobMixFractionMasses, isMarshallHeightInRange, jobMixOptimumCandidates, round } from "@/lib/calculations";

/** The fractions and dosages the lab's own Job Mix master starts from. */
const JOB_MIX_DEFAULT_FRACTIONS = [
  { name: "Agregat i imët 1 — Rërë mali 00/04 mm", proportionPercent: 25 },
  { name: "Agregat i imët 2 — Rërë lumi 00/04 mm", proportionPercent: 30 },
  { name: "Agregat i trashë 1 — Granil 10/25 mm", proportionPercent: 0 },
  { name: "Agregat i trashë 2 — Granil 08/16 mm", proportionPercent: 0 },
  { name: "Agregat i trashë 3 — Granil 04/08 mm", proportionPercent: 45 },
  { name: "Filer", proportionPercent: 0 }
];
const JOB_MIX_DEFAULT_DOSAGES = [4.6, 4.9, 5.2, 5.5, 5.8];

const aggregateSieveSizes = [125, 80, 63, 37.5, 31.5, 25, 20, 16, 12.5, 8, 4, 2, 1, 0.5, 0.25, 0.125, 0.063, 0];
const mortarSieveSizes = [8, 4, 2, 1, 0.5, 0.25, 0.125, 0.063, 0.0001];
const asphaltSieveSizes = [31.5, 25, 20, 16, 12.5, 8, 4, 2, 0.5, 0.25, 0.063, 0];
// BS EN 772-1 and 772-16 both test six units.
const MASONRY_SPECIMEN_ROWS = [1, 2, 3, 4, 5, 6];
// Kerbs and paving flags: eight elements on the bending worksheet, three on
// the dimensions-and-absorption worksheet, as both controlled forms are ruled.
const PAVING_BENDING_ROWS = [1, 2, 3, 4, 5, 6, 7, 8];
const PAVING_DIMENSION_ROWS = [1, 2, 3];

/**
 * Whether an entered bending strength is more than 2 % away from the value the
 * worksheet's own parameters imply. The entered value is what the report
 * carries; this only decides whether to flag it for a second look.
 */
function pavingStrengthDisagrees(entered?: number, crossCheck?: number) {
  if (typeof entered !== "number" || typeof crossCheck !== "number" || crossCheck <= 0) return false;
  return Math.abs(entered - crossCheck) / crossCheck > 0.02;
}
// The template records sixteen hammer blows in its working column.
const SCLEROMETER_READING_SLOTS = Array.from({ length: 16 }, (_, index) => index + 1);
const SCLEROMETER_ANGLES = ["0°", "+90°", "-90°", "+45°", "-45°"];
const MASONRY_UNIT_CATEGORIES: MasonryUnitCategory[] = ["Tullë Qeramike", "Tullë Silikate", "Tullë Betoni", "Bllok Betoni"];
// The loading curve the plate test records, step by step — the lab's own CNR
// B.U. 146 sequence: a 0.02 MN/m² seating load, then 0.05 up to 0.25 and a final
// 0.35 (no 0.30). These steps carry the three layer-type modulus intervals —
// natural 0.05→0.15, subbase 0.15→0.25, base 0.25→0.35 — so every reported Me is
// read between two rows that exist.
const STATIC_PLATE_PRESSURES = [0.02, 0.05, 0.1, 0.15, 0.2, 0.25, 0.35];
const STATIC_PLATE_LAYER_OPTIONS: Array<{ value: StaticPlateLayerType; label: string }> = [
  { value: "natural", label: "Shtresë natyrore (0.05 → 0.15 MN/m²)" },
  { value: "subbase", label: "Nënbazament (0.15 → 0.25 MN/m²)" },
  { value: "base", label: "Bazament (0.25 → 0.35 MN/m²)" }
];
/** The dynamic plate template takes three measuring drops per point. */
const DYNAMIC_PLATE_DROPS = 3;

/**
 * Who took the sample, and the only two answers there are: the laboratory went
 * and took it, or the client brought it in. It was a free-text box, which on a
 * field that prints verbatim on an accredited report invites a third spelling
 * of the same two facts. Both strings are kept exactly as the reports already
 * print them, so nothing on file is restated and the records stay comparable.
 */
const SAMPLING_OPERATORS = ["LABORATORI / LABORATORY", "KLIENTI / CLIENT"];

export default function TestDetailPage() {
  const params = useParams<{ id: string }>();
  const store = useLabStore();
  const test = store.tests.find((item) => item.id === params.id);
  // Opened at its own address, the first render runs before the register has
  // arrived from Supabase and this lookup finds nothing. Everything below needs
  // a test to exist, and some forty hooks hang off what it points at, so the
  // page is in two parts: the lookup here, and the work in a component that
  // only mounts once there is something to show.
  //
  // Keeping them in one function put those hooks after this return, so they ran
  // on the second render and not the first. React refuses a component whose
  // hook count changes — "Rendered more hooks than during the previous render"
  // — which is the same fault that took out the report page, and it was waiting
  // here on every /tests/<id> loaded or refreshed directly.
  if (!test) return <PageHeader title="Test not found" />;
  return <TestDetailView test={test} />;
}

function TestDetailView({ test }: { test: LabTest }) {
  const router = useRouter();
  const store = useLabStore();
  const activeTest = test;
  const sample = store.samples.find((item) => item.id === activeTest.sampleId);
  const currentUser = store.users.find((user) => user.id === store.currentUserId);
  const showClientIdentity = canViewClientIdentity(currentUser?.role);
  const canEditWorksheet = canEditTestData(currentUser?.role, activeTest.status);
  const canReviewTest = canReviewTests(currentUser?.role);
  const isAwaitingTechnicalReview = ["Pending Technical Review", "Completed"].includes(activeTest.status);
  const client = showClientIdentity ? store.clients.find((item) => item.id === activeTest.clientId) : undefined;
  const project = showClientIdentity ? store.projects.find((item) => item.id === activeTest.projectId) : undefined;
  const concrete = store.concreteTests.find((item) => item.testId === activeTest.id);
  const concreteWater = store.concreteWaterPenetrationTests.find((item) => item.testId === activeTest.id);
  const concreteFlexural = store.concreteFlexuralTests.find((item) => item.testId === activeTest.id);
  const concreteDensity = store.concreteDensityTests.find((item) => item.testId === activeTest.id);
  const concreteIndirectTensile = store.concreteIndirectTensileTests.find((item) => item.testId === activeTest.id);
  const concreteCore = store.concreteCoreTests.find((item) => item.testId === activeTest.id);
  const asphalt = store.asphaltTests.find((item) => item.testId === activeTest.id);
  const jobMix = store.asphaltJobMixTests.find((item) => item.testId === activeTest.id);
  const thermalInsulation = store.thermalInsulationTests.find((item) => item.testId === activeTest.id);
  const cementConsistency = store.cementConsistencyTests.find((item) => item.testId === activeTest.id);
  const admixture = store.admixtureTests.find((item) => item.testId === activeTest.id);
  const waterAnalysis = store.waterAnalysisTests.find((item) => item.testId === activeTest.id);
  const sclerometer = store.sclerometerTests.find((item) => item.testId === activeTest.id);
  const staticPlate = store.staticPlateTests.find((item) => item.testId === activeTest.id);
  const dynamicPlate = store.dynamicPlateTests.find((item) => item.testId === activeTest.id);
  const masonryUnit = store.masonryUnitTests.find((item) => item.testId === activeTest.id);
  const pavingElement = store.pavingElementTests.find((item) => item.testId === activeTest.id);
  const cementStrength = store.cementStrengthTests.find((item) => item.testId === activeTest.id);
  const cementBlaine = store.cementBlaineTests.find((item) => item.testId === activeTest.id);
  const mortar = store.mortarTests.find((item) => item.testId === activeTest.id);
  const steel = store.steelTests.find((item) => item.testId === activeTest.id);
  const aggregate = store.aggregateTests.find((item) => item.testId === activeTest.id);
  const aggregateChemical = store.aggregateChemicalTests.find((item) => item.testId === activeTest.id);
  const aggregateLosAngeles = store.aggregateLosAngelesTests.find((item) => item.testId === activeTest.id);
  const aggregateFreezeThaw = store.aggregateFreezeThawTests.find((item) => item.testId === activeTest.id);
  const aggregateAcv = store.aggregateAcvTests.find((item) => item.testId === activeTest.id);
  const aggregateDensity = store.aggregateDensityAbsorptionTests.find((item) => item.testId === activeTest.id);
  const aggregateFillerDensity = store.aggregateFillerDensityTests.find((item) => item.testId === activeTest.id);
  const aggregateShapeIndex = store.aggregateShapeIndexTests.find((item) => item.testId === activeTest.id);
  const aggregateFlakiness = store.aggregateFlakinessIndexTests.find((item) => item.testId === activeTest.id);
  const aggregateElongation = store.aggregateElongationIndexTests.find((item) => item.testId === activeTest.id);
  const aggregateBulkDensity = store.aggregateBulkDensityTests.find((item) => item.testId === activeTest.id);
  const aggregateSandEquivalent = store.aggregateSandEquivalentTests.find((item) => item.testId === activeTest.id);
  const aggregateSoundness = store.aggregateSoundnessTests.find((item) => item.testId === activeTest.id);
  // Prefer a live report over a rejected one: after a rejection and a
  // regeneration the test has both, and the link should go to the new one.
  const testReports = store.reports.filter((item) => item.testId === activeTest.id);
  const report = testReports.find((item) => item.reportStatus !== "Rejected") ?? testReports[0];
  const nonAsphaltReport = testReports.find((item) => !item.reportKind && item.reportStatus !== "Rejected");
  // The permission check counts rejected reports, unlike the lookup above.
  // Rejecting a report puts the test back to Rejected, which is not Approved,
  // so a hasReport of false would leave the reviewer looking at a disabled
  // button on the very test they have just sent back to be redone.
  const canGenerateReport = canGenerateReportForTest(
    currentUser?.role,
    activeTest.status,
    testReports.some((item) => !item.reportKind)
  );
  const canGenerateAsphaltReport = (kind: AsphaltReportKind) => canGenerateReportForTest(currentUser?.role, activeTest.status, Boolean(store.reports.some((item) => item.testId === activeTest.id && item.reportKind === kind)));
  const activeEmployees = store.users.filter((user) => user.isActive !== false);
  const existingSpecimens =
    concrete?.specimens && concrete.specimens.length
      ? concrete.specimens
      : concrete
        ? [
            {
              specimenCode: `${sample?.sampleCode ?? "Sample"}/1`,
              ageDays: concrete.ageDays,
              lengthMm: concrete.cubeLength,
              widthMm: concrete.cubeWidth,
              heightMm: concrete.cubeHeight,
              weightKg: concrete.weight,
              maximumLoadKn: concrete.maximumLoadKn,
              loadedAreaMm2: concrete.loadedAreaMm2,
              compressiveStrengthMpa: concrete.compressiveStrengthMpa,
              visualInspection: concrete.failureType,
              notes: concrete.notes
            }
          ]
        : [];
  const [rowCount, setRowCount] = useState(Math.max(activeTest.cubeCount || 10, existingSpecimens.length));
  const [steelRowCount, setSteelRowCount] = useState(Math.max(sample?.quantity ?? 3, steel?.specimens.length ?? 0, 3));
  // A rebound-hammer visit tests many elements, one certificate each. Seed the
  // list from what is already saved, else from the quantity the sample was
  // booked under (e.g. 49), else one.
  const [sclerometerElementCount, setSclerometerElementCount] = useState(
    Math.max(sclerometer?.elements?.length ?? 0, sample?.quantity ?? activeTest.cubeCount ?? 1, 1)
  );
  // A static plate sample is tested at a number of points, one certificate each.
  // Seed the list the same way: saved points, else the booked quantity, else one.
  const [staticPlatePointCount, setStaticPlatePointCount] = useState(
    Math.max(staticPlate?.points?.length ?? 0, sample?.quantity ?? activeTest.cubeCount ?? 1, 1)
  );
  const [dynamicPlatePointCount, setDynamicPlatePointCount] = useState(
    Math.max(dynamicPlate?.points?.length ?? 0, sample?.quantity ?? activeTest.cubeCount ?? 1, 1)
  );
  // Lo is five diameters, so the column follows the diameter box as it is
  // typed rather than waiting for a save. Only the diameters the technician has
  // touched live here; every other row reads its own saved value.
  const [steelDiameters, setSteelDiameters] = useState<Record<number, number>>({});
  const [aggregateRowCount, setAggregateRowCount] = useState(Math.max(aggregate?.rows.length ?? aggregateSieveSizes.length, aggregateSieveSizes.length));
  const [losAngelesRowCount, setLosAngelesRowCount] = useState(Math.max(aggregateLosAngeles?.rows.length ?? 2, 2));
  const [freezeThawRowCount, setFreezeThawRowCount] = useState(Math.max(aggregateFreezeThaw?.specimens.length ?? 3, 3));
  const [shapeRowCount, setShapeRowCount] = useState(Math.max(aggregateShapeIndex?.rows.length ?? 4, 4));
  const [flakinessRowCount, setFlakinessRowCount] = useState(Math.max(aggregateFlakiness?.rows.length ?? 14, 14));
  const [elongationRowCount, setElongationRowCount] = useState(Math.max(aggregateElongation?.rows.length ?? 4, 4));
  const [mortarRowCount, setMortarRowCount] = useState(Math.max(mortar?.strength?.length ?? mortar?.adhesion?.length ?? 3, 3));
  const [coreRowCount, setCoreRowCount] = useState(Math.max(sample?.quantity ?? concreteCore?.specimens.length ?? 2, 2));
  const [asphaltDensityRows, setAsphaltDensityRows] = useState(Math.max(asphalt?.marshallDensity.length ?? 3, 3));
  const [asphaltMaxDensityRows, setAsphaltMaxDensityRows] = useState(Math.max(asphalt?.maximumDensity.length ?? 2, 2));
  const [asphaltStabilityRows, setAsphaltStabilityRows] = useState(Math.max(asphalt?.marshallStability.length ?? 3, 3));
  // Held in state rather than read off the form on submit, because the band
  // shown beside each sieve has to change the moment the target does.
  const [gradationTarget, setGradationTarget] = useState<AsphaltGradationTarget>(
    asphalt?.gradationTarget ?? defaultGradationTarget(asphalt?.mixtureKind ?? sample?.sampleType)
  );
  const [jobMixDosageCount, setJobMixDosageCount] = useState(Math.max(jobMix?.dosages.length ?? 5, 1));
  const [jobMixFractionCount, setJobMixFractionCount] = useState(Math.max(jobMix?.fractions.length ?? JOB_MIX_DEFAULT_FRACTIONS.length, 1));
  const [jobMixSpecimenMassG, setJobMixSpecimenMassG] = useState(jobMix?.specimenMassG ?? 1200);
  // The percentages are live so the control row can be checked while typing —
  // the master leaves that to a cell nobody looks at until the batch is wrong.
  const [jobMixProportions, setJobMixProportions] = useState<number[]>(() =>
    Array.from({ length: Math.max(jobMix?.fractions.length ?? JOB_MIX_DEFAULT_FRACTIONS.length, 1) }, (_, index) =>
      jobMix?.fractions[index]?.proportionPercent ?? JOB_MIX_DEFAULT_FRACTIONS[index]?.proportionPercent ?? 0
    )
  );
  const jobMixProportionTotal = round(jobMixProportions.slice(0, jobMixFractionCount).reduce((sum, value) => sum + (value || 0), 0), 2);
  const [jobMixTarget, setJobMixTarget] = useState<AsphaltGradationTarget>(
    jobMix?.gradationTarget ?? defaultGradationTarget(sample?.sampleType)
  );
  const gradationAssessment = asphalt
    ? assessGradation(asphalt.granulometry, gradationTarget, asphalt.projectGradationLimits)
    : undefined;
  // Which of the five sample rows a board was actually delivered against, and
  // the code it carries. Held in state rather than read off the inputs because
  // the sub-specimen table below offers these as the boards a sub-specimen can
  // have been cut from, and it has to offer them while they are being typed —
  // not only once the sheet has been saved.
  const [thermalBoardRows, setThermalBoardRows] = useState(() =>
    [1, 2, 3, 4, 5].map((index) => {
      const saved = thermalInsulation?.specimens[index - 1];
      return {
        code: saved?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${index}`,
        delivered: Boolean(saved && (saved.lengthMm || saved.widthMm || saved.thicknessMm || saved.massKg))
      };
    })
  );
  function setThermalBoardRow(index: number, change: { code?: string; delivered?: boolean }) {
    setThermalBoardRows((rows) => rows.map((row, position) => (position === index - 1 ? { ...row, ...change } : row)));
  }

  // Three boxes to start with, as asked; more are added one at a time. Plates
  // saved before they were raised to capitals come up raised, so the drop-down
  // each cube is linked through reads in one case, and the same lorry typed two
  // ways stops appearing twice in it.
  const [truckPlates, setTruckPlates] = useState<string[]>(() => {
    const saved = (concrete?.truckPlates ?? []).map(plateCase);
    return saved.length >= 3 ? saved : [...saved, ...Array(3 - saved.length).fill("")];
  });
  const filledPlates = Array.from(new Set(truckPlates.map((plate) => plateCase(plate.trim())).filter(Boolean)));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const specimens = Array.from({ length: rowCount }, (_, index) => ({
      specimenCode: String(form.get(`specimenCode-${index}`) ?? ""),
      ageDays: Number(form.get(`ageDays-${index}`) || 0),
      lengthMm: Number(form.get(`lengthMm-${index}`) || 0),
      widthMm: Number(form.get(`widthMm-${index}`) || 0),
      heightMm: Number(form.get(`heightMm-${index}`) || 0),
      weightKg: Number(form.get(`weightKg-${index}`) || 0),
      maximumLoadKn: Number(form.get(`maximumLoadKn-${index}`) || 0),
      visualInspection: String(form.get(`visualInspection-${index}`) ?? ""),
      truckPlate: String(form.get(`truckPlate-${index}`) ?? ""),
      notes: String(form.get(`specimenNotes-${index}`) ?? "")
    }));
    const first = specimens.find((row) => row.specimenCode || row.maximumLoadKn || row.weightKg) ?? specimens[0];
    store.saveConcreteTest(activeTest.id, {
      castingDate: String(form.get("castingDate")),
      testDate: String(form.get("testDate")),
      testStartDate: String(form.get("testStartDate")),
      testEndDate: String(form.get("testEndDate")),
      temperature: String(form.get("temperature")),
      humidity: String(form.get("humidity")),
      testingLocation: String(form.get("testingLocation")),
      cubeLength: first.lengthMm,
      cubeWidth: first.widthMm,
      cubeHeight: first.heightMm,
      weight: first.weightKg,
      maximumLoadKn: first.maximumLoadKn,
      failureType: first.visualInspection,
      machineUsed: String(form.get("machineUsed")),
      technicianName: String(form.get("technicianName")),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes")),
      element: String(form.get("element") ?? ""),
      otherData: String(form.get("otherData") ?? ""),
      strengthClass: String(form.get("strengthClass") ?? ""),
      truckPlates,
      specimens
    });
  }

  function complete() {
    if (!canEditWorksheet) return;
    store.markTestCompleted(activeTest.id);
  }

  function approveTechnicalResult() {
    store.approveTestResult(activeTest.id);
  }

  function rejectTechnicalResult() {
    const comments = window.prompt("Shkruani arsyen e refuzimit ose udhëzimin për përsëritje të testit.");
    store.rejectTestResult(activeTest.id, comments || "Testi duhet të përsëritet pas verifikimit teknik.");
  }

  function submitSteel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveSteelTest(activeTest.id, {
      supplyDate: String(form.get("supplyDate") ?? ""),
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      equipmentUsed: String(form.get("equipmentUsed") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: Array.from({ length: steelRowCount }, (_, index) => ({
        specimenCode: String(form.get(`specimenCode-${index}`) ?? ""),
        nominalDiameterMm: Number(form.get(`nominalDiameterMm-${index}`) || 0),
        actualDiameterMm: Number(form.get(`actualDiameterMm-${index}`) || 0),
        weightG: Number(form.get(`weightG-${index}`) || 0),
        totalLengthMm: Number(form.get(`totalLengthMm-${index}`) || 0),
        finalGaugeLengthMm: Number(form.get(`finalGaugeLengthMm-${index}`) || 0),
        yieldLoadKn: Number(form.get(`yieldLoadKn-${index}`) || 0),
        ultimateLoadKn: Number(form.get(`ultimateLoadKn-${index}`) || 0),
        postTestDiameterMm: Number(form.get(`postTestDiameterMm-${index}`) || 0),
        fractureType: String(form.get(`fractureType-${index}`) ?? ""),
        notes: String(form.get(`specimenNotes-${index}`) ?? "")
      }))
    });
  }

  function submitMortar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const testKind = getMortarTestKind(activeTest.testType);
    store.saveMortarTest(activeTest.id, {
      testKind,
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      preparationDate: String(form.get("preparationDate") ?? ""),
      curingConditions: String(form.get("curingConditions") ?? ""),
      mortarType: String(form.get("mortarType") ?? ""),
      flowValue: String(form.get("flowValue") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      equipmentUsed: String(form.get("equipmentUsed") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      granulometry: testKind === "granulometry" ? {
        sampleMassG: Number(form.get("sampleMassG") || 0),
        rows: mortarSieveSizes.map((sieveSizeMm, index) => ({
          sieveSizeMm,
          retainedMassG: Number(form.get(`mortarRetained-${index}`) || 0)
        }))
      } : undefined,
      adhesion: testKind === "adhesion" ? Array.from({ length: mortarRowCount }, (_, index) => ({
        specimenCode: String(form.get(`adhSpecimenCode-${index}`) ?? `${sample?.sampleCode ?? "Sample"}/${index + 1}`),
        diameterMm: Number(form.get(`adhDiameter-${index}`) || 50),
        ageDays: Number(form.get(`adhAge-${index}`) || 0),
        loadingRateNmm2s: Number(form.get(`adhRate-${index}`) || 0),
        failureForceN: Number(form.get(`adhForce-${index}`) || 0),
        failureMode: String(form.get(`adhFailure-${index}`) ?? "")
      })) : undefined,
      strength: testKind === "compression" || testKind === "compression-flexural" ? Array.from({ length: mortarRowCount }, (_, index) => {
        const isFlexuralDefault = testKind === "compression-flexural" && [2, 5, 8].includes(index);
        return {
          specimenCode: String(form.get(`strengthSpecimenCode-${index}`) ?? `${sample?.sampleCode ?? "Sample"}/${index + 1}`),
          testType: String(form.get(`strengthType-${index}`) || (isFlexuralDefault ? "Flexural" : "Compressive")) as "Compressive" | "Flexural",
          ageDays: Number(form.get(`strengthAge-${index}`) || 0),
          preparationDate: String(form.get(`strengthPreparationDate-${index}`) ?? ""),
          testDate: String(form.get(`strengthTestDate-${index}`) ?? ""),
          lengthMm: Number(form.get(`strengthLength-${index}`) || 40),
          widthMm: Number(form.get(`strengthWidth-${index}`) || 40),
          heightMm: Number(form.get(`strengthHeight-${index}`) || 40),
          spanMm: Number(form.get(`strengthSpan-${index}`) || 100),
          surfaceAreaMm2: Number(form.get(`strengthArea-${index}`) || (isFlexuralDefault ? 426.7 : 1600)),
          loadKn: Number(form.get(`strengthLoad-${index}`) || 0)
        };
      }) : undefined,
      dryDensity: testKind === "dry-density" ? Array.from({ length: 3 }, (_, index) => ({
        specimenCode: String(form.get(`drySpecimenCode-${index}`) ?? `${sample?.sampleCode ?? "Sample"}/${index + 1}`),
        dryMassG: Number(form.get(`dryMass-${index}`) || 0),
        lengthMm: Number(form.get(`dryLength-${index}`) || 40),
        widthMm: Number(form.get(`dryWidth-${index}`) || 40),
        heightMm: Number(form.get(`dryHeight-${index}`) || 160)
      })) : undefined,
      freshDensity: testKind === "fresh-density" ? Array.from({ length: 3 }, (_, index) => ({
        specimenCode: `Prova ${index + 1}`,
        emptyContainerMassG: Number(form.get(`freshEmpty-${index}`) || 0),
        filledContainerMassG: Number(form.get(`freshFilled-${index}`) || 0),
        containerVolumeL: Number(form.get(`freshVolume-${index}`) || 1.15)
      })) : undefined,
      chemical: testKind === "chemical" ? {
        sampleMassG: Number(form.get("chemSampleMass") || 1),
        silicaCrucibleBeforeG: Number(form.get("silicaBefore") || 0),
        silicaCrucibleAfterG: Number(form.get("silicaAfter") || 0),
        caoEdtaVolumeMl: Number(form.get("caoEdta") || 0),
        caoEquivalent: Number(form.get("caoEquivalent") || 1.0001),
        mgoCombinedEdtaMl: Number(form.get("mgoCombinedEdta") || 0),
        magnesiumEquivalent: Number(form.get("magnesiumEquivalent") || 1.0001),
        so3CrucibleBeforeG: Number(form.get("so3Before") || 0),
        so3CrucibleAfterG: Number(form.get("so3After") || 0)
      } : undefined
    });
  }

  function submitConcreteWaterPenetration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveConcreteWaterPenetrationTest(activeTest.id, {
      castingDate: String(form.get("castingDate") ?? ""),
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      curingMethod: String(form.get("curingMethod") ?? ""),
      pressureDirection: String(form.get("pressureDirection") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: [1, 2, 3].map((index) => ({
        specimenCode: String(form.get(`waterSpecimenCode-${index}`) ?? ""),
        lengthMm: Number(form.get(`waterLength-${index}`) || 0),
        widthMm: Number(form.get(`waterWidth-${index}`) || 0),
        heightMm: Number(form.get(`waterHeight-${index}`) || 0),
        maxPenetrationMm: Number(form.get(`waterPenetration-${index}`) || 0)
      }))
    });
  }

  /** A blank weighing is not zero. `Number("") === 0`, which is how a cube test
   *  once reported 7.92 MPa instead of 31.69 — empty fields averaged in as real
   *  readings. Blank stays undefined here and is excluded from the mean. */
  function submitSclerometer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const elements = Array.from({ length: sclerometerElementCount }, (_, index) => ({
      element: text(`sclEl-${index}-element`),
      quote: text(`sclEl-${index}-quote`),
      castingDate: text(`sclEl-${index}-castingDate`),
      concreteAge: text(`sclEl-${index}-concreteAge`),
      impactAngle: text(`sclEl-${index}-impactAngle`),
      // A blank slot is a blow not struck, not a rebound of zero.
      readings: SCLEROMETER_READING_SLOTS.map((slot) => optionalNumber(form.get(`sclEl-${index}-R-${slot}`))),
      cubeStrengthRck: optionalNumber(form.get(`sclEl-${index}-rck`)),
      meanError: optionalNumber(form.get(`sclEl-${index}-meanError`))
    }));
    // An angle select always has a value, so it does not count as content. A row
    // the technician never touched is dropped rather than becoming a blank
    // certificate; one with a name, a reading or an Rck is kept, even part-done.
    const nonEmpty = elements.filter(
      (element) =>
        element.element.trim() ||
        element.quote.trim() ||
        element.castingDate ||
        element.concreteAge.trim() ||
        element.readings.some((reading) => reading !== undefined) ||
        element.cubeStrengthRck !== undefined ||
        element.meanError !== undefined
    );
    store.saveSclerometerTest(activeTest.id, {
      testStartDate: text("testStartDate"),
      testEndDate: text("testEndDate"),
      orderDate: text("orderDate"),
      temperature: text("temperature"),
      humidity: text("humidity"),
      testingLocation: text("testingLocation"),
      instrumentModel: text("instrumentModel"),
      instrumentSerial: text("instrumentSerial"),
      technicianName: text("technicianName"),
      checkedBy: text("checkedBy"),
      notes: text("notes"),
      elements: nonEmpty
    });
  }

  /** One sample, several tested points — each point is its own SL-RA-GJ-7.8/1.6
   *  report. A blank reading is a comparator not read, so it stays undefined and
   *  never settles as a false zero; a point with no readings at all is dropped. */
  function submitStaticPlate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const points = Array.from({ length: staticPlatePointCount }, (_, index) => ({
      pointLabel: text(`sp-${index}-label`),
      layer: text(`sp-${index}-layer`),
      layerType: (text(`sp-${index}-layerType`) || "subbase") as StaticPlateLayerType,
      uncertaintyMpa: optionalNumber(form.get(`sp-${index}-u`)),
      rows: STATIC_PLATE_PRESSURES.map((_, rowIndex) => ({
        pressureMpa: optionalNumber(form.get(`sp-${index}-p-${rowIndex}`)),
        reading1: optionalNumber(form.get(`sp-${index}-r1-${rowIndex}`)),
        reading2: optionalNumber(form.get(`sp-${index}-r2-${rowIndex}`)),
        reading3: optionalNumber(form.get(`sp-${index}-r3-${rowIndex}`))
      }))
    }));
    // A point is real only if the technician gave it a label, a layer, or at
    // least one reading. The uncertainty field is pre-filled with 1.5, so it must
    // not count as content — otherwise every seeded-but-untouched point would be
    // saved and later generate a blank certificate.
    const nonEmpty = points.filter(
      (point) =>
        point.pointLabel.trim() ||
        point.layer.trim() ||
        point.rows.some(
          (row) =>
            row.reading1 !== undefined || row.reading2 !== undefined || row.reading3 !== undefined
        )
    );
    store.saveStaticPlateTest(activeTest.id, {
      standard: text("standard") || "CNR B.U. 146",
      orderDate: text("orderDate"),
      testStartDate: text("testStartDate"),
      testEndDate: text("testEndDate"),
      testingLocation: text("testingLocation"),
      temperature: text("temperature"),
      humidity: text("humidity"),
      layer: text("layer"),
      instrumentModel: text("instrumentModel"),
      instrumentSerial: text("instrumentSerial"),
      technicianName: text("technicianName"),
      checkedBy: text("checkedBy"),
      notes: text("notes"),
      points: nonEmpty
    });
  }

  function submitDynamicPlate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const points = Array.from({ length: dynamicPlatePointCount }, (_, index) => ({
      pointLabel: text(`dp-${index}-label`),
      layer: text(`dp-${index}-layer`),
      modulusEvd: optionalNumber(form.get(`dp-${index}-evd`)),
      drops: Array.from({ length: DYNAMIC_PLATE_DROPS }, (_, dropIndex) => ({
        settlementMm: optionalNumber(form.get(`dp-${index}-s-${dropIndex}`)),
        velocityMmS: optionalNumber(form.get(`dp-${index}-v-${dropIndex}`))
      }))
    }));
    // A point is real only if the technician gave it a label, a layer, a reading
    // or the modulus. Seeded-but-untouched points must not be saved, or they
    // would later generate blank certificates.
    const nonEmpty = points.filter(
      (point) =>
        point.pointLabel.trim() ||
        point.layer.trim() ||
        point.modulusEvd !== undefined ||
        point.drops.some((drop) => drop.settlementMm !== undefined || drop.velocityMmS !== undefined)
    );
    store.saveDynamicPlateTest(activeTest.id, {
      standard: text("standard") || "TP BF-StB Pjesa B 8.3",
      orderDate: text("orderDate"),
      testStartDate: text("testStartDate"),
      testEndDate: text("testEndDate"),
      testingLocation: text("testingLocation"),
      temperature: text("temperature"),
      humidity: text("humidity"),
      layer: text("layer"),
      instrumentModel: text("instrumentModel"),
      instrumentSerial: text("instrumentSerial"),
      technicianName: text("technicianName"),
      checkedBy: text("checkedBy"),
      notes: text("notes"),
      points: nonEmpty
    });
  }

  function submitWaterAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const num = (name: string) => optionalNumber(form.get(name));
    // Suffix 1 and 2 are the worksheet's "Rezultati 1" and "Rezultati 2".
    const densityRun = (n: 1 | 2) => ({
      sampleMassG: num(`wDensM1-${n}`),
      distilledWaterMassG: num(`wDensM2-${n}`),
      waterDensityGMl: num(`wDensRho-${n}`),
      airDensityGMl: num(`wDensRhoA-${n}`)
    });
    const appearanceRun = (n: 1 | 2) => ({
      sampleVolumeMl: num(`wAppVol-${n}`),
      hydrochloricAcidMl: num(`wAppHcl-${n}`),
      observation: text(`wAppObs-${n}`)
    });
    const chlorideRun = (n: 1 | 2) => ({
      sampleMassG: num(`wClM-${n}`),
      blankAgNo3Ml: num(`wClV0-${n}`),
      sampleAgNo3Ml: num(`wClV1-${n}`)
    });
    const sulfateRun = (n: 1 | 2) => ({
      sampleMassG: num(`wSoM0-${n}`),
      emptyCrucibleG: num(`wSoM1-${n}`),
      crucibleAndResidueG: num(`wSoM2-${n}`)
    });

    store.saveWaterAnalysisTest(activeTest.id, {
      testStartDate: text("testStartDate"),
      testEndDate: text("testEndDate"),
      waterTypeAndSource: text("waterTypeAndSource"),
      samplingPlace: text("samplingPlace"),
      packagingType: text("packagingType"),
      samplingOperator: text("samplingOperator"),
      temperature: text("temperature"),
      humidity: text("humidity"),
      testingLocation: text("testingLocation"),
      equipmentUsed: text("equipmentUsed"),
      technicianName: text("technicianName"),
      checkedBy: text("checkedBy"),
      notes: text("notes"),
      densityStartDate: text("densityStartDate"),
      densityEndDate: text("densityEndDate"),
      density1: densityRun(1),
      density2: densityRun(2),
      phStartDate: text("phStartDate"),
      phEndDate: text("phEndDate"),
      ph1: num("wPh-1"),
      ph2: num("wPh-2"),
      appearanceStartDate: text("appearanceStartDate"),
      appearanceEndDate: text("appearanceEndDate"),
      appearance1: appearanceRun(1),
      appearance2: appearanceRun(2),
      colour: text("colour"),
      odour: text("odour"),
      chlorideStartDate: text("chlorideStartDate"),
      chlorideEndDate: text("chlorideEndDate"),
      chloride1: chlorideRun(1),
      chloride2: chlorideRun(2),
      sulfateStartDate: text("sulfateStartDate"),
      sulfateEndDate: text("sulfateEndDate"),
      sulfate1: sulfateRun(1),
      sulfate2: sulfateRun(2)
    });
  }

  function optionalNumber(value: FormDataEntryValue | null) {
    const text = String(value ?? "").trim();
    if (!text) return undefined;
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  function submitAdmixture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const densityRun = (i: number) => ({
      sampleMassG: optionalNumber(form.get(`density-m1-${i}`)),
      waterMassG: optionalNumber(form.get(`density-m2-${i}`)),
      waterDensity: optionalNumber(form.get(`density-rho-${i}`)),
      airDensity: optionalNumber(form.get(`density-rhoa-${i}`))
    });
    const dryRun = (i: number) => ({
      emptyCrucibleG: optionalNumber(form.get(`dry-m0-${i}`)),
      sampleMassG: optionalNumber(form.get(`dry-m-${i}`)),
      beforeG: optionalNumber(form.get(`dry-before-${i}`)),
      afterG: optionalNumber(form.get(`dry-after-${i}`))
    });
    const mix = (prefix: string, i: number) => ({
      cementG: optionalNumber(form.get(`${prefix}-cement-${i}`)),
      sandG: optionalNumber(form.get(`${prefix}-sand-${i}`)),
      waterMl: optionalNumber(form.get(`${prefix}-water-${i}`)),
      admixturePercent: optionalNumber(form.get(`${prefix}-adpct-${i}`)),
      admixtureMl: optionalNumber(form.get(`${prefix}-adml-${i}`)),
      tableFlowMm: optionalNumber(form.get(`${prefix}-flow-${i}`))
    });
    store.saveAdmixtureTest(activeTest.id, {
      productIdentity: String(form.get("productIdentity") ?? ""),
      samplingDate: String(form.get("samplingDate") ?? ""),
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      density1: densityRun(1),
      density2: densityRun(2),
      ph1: optionalNumber(form.get("ph-1")),
      ph2: optionalNumber(form.get("ph-2")),
      dryMass1: dryRun(1),
      dryMass2: dryRun(2),
      controlMix1: mix("control", 1),
      controlMix2: mix("control", 2),
      testMix1: mix("test", 1),
      testMix2: mix("test", 2)
    });
  }

  function submitMasonryUnit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveMasonryUnitTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      unitCategory: (String(form.get("unitCategory") ?? "") || undefined) as MasonryUnitCategory | undefined,
      productDescription: String(form.get("productDescription") ?? ""),
      manufacturer: String(form.get("manufacturer") ?? ""),
      declaredLengthMm: optionalNumber(form.get("declaredLengthMm")),
      declaredWidthMm: optionalNumber(form.get("declaredWidthMm")),
      declaredHeightMm: optionalNumber(form.get("declaredHeightMm")),
      shapeFactorDelta: optionalNumber(form.get("shapeFactorDelta")),
      conditioningFactor: optionalNumber(form.get("conditioningFactor")),
      conditioningMethod: String(form.get("conditioningMethod") ?? ""),
      surfacePreparation: String(form.get("surfacePreparation") ?? ""),
      loadingOrientation: (String(form.get("loadingOrientation") ?? "perpendicular") || "perpendicular") as "parallel" | "perpendicular",
      dryingTemperatureC: optionalNumber(form.get("dryingTemperatureC")),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: MASONRY_SPECIMEN_ROWS.map((index) => ({
        specimenCode: String(form.get(`masonryCode-${index}`) ?? "") || String(index),
        lengthMm: optionalNumber(form.get(`masonryLength-${index}`)),
        widthMm: optionalNumber(form.get(`masonryWidth-${index}`)),
        heightMm: optionalNumber(form.get(`masonryHeight-${index}`)),
        shellWebLongitudinalMm: optionalNumber(form.get(`masonryShellLong-${index}`)),
        shellWebTransverseMm: optionalNumber(form.get(`masonryShellTrans-${index}`)),
        meanHoleDepthMm: optionalNumber(form.get(`masonryHoleDepth-${index}`)),
        sumLongitudinalMm: optionalNumber(form.get(`masonrySumLong-${index}`)),
        sumTransverseMm: optionalNumber(form.get(`masonrySumTrans-${index}`)),
        dryMassG: optionalNumber(form.get(`masonryDryMass-${index}`)),
        saturatedMassG: optionalNumber(form.get(`masonrySaturatedMass-${index}`)),
        voidVolumeMm3: optionalNumber(form.get(`masonryVoidVolume-${index}`)),
        netVolumeMm3: optionalNumber(form.get(`masonryNetVolume-${index}`)),
        loadedAreaMm2: optionalNumber(form.get(`masonryLoadedArea-${index}`)),
        maximumLoadKn: optionalNumber(form.get(`masonryLoad-${index}`))
      }))
    });
  }

  function submitPavingElement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    // The three visual judgements are nearly always the same for every element,
    // so one shared value fills all eight rows and a per-row entry overrides it.
    const sharedLook = { appearance: text("appearanceAll"), texture: text("textureAll"), colour: text("colourAll") };
    store.savePavingElementTest(activeTest.id, {
      kind: pavingKind ?? "kerb",
      productDescription: text("productDescription"),
      manufacturer: text("manufacturer"),
      testStartDate: text("testStartDate"),
      testEndDate: text("testEndDate"),
      dimensionStartDate: text("dimensionStartDate"),
      dimensionEndDate: text("dimensionEndDate"),
      absorptionStartDate: text("absorptionStartDate"),
      absorptionEndDate: text("absorptionEndDate"),
      temperature: text("temperature"),
      humidity: text("humidity"),
      testingLocation: text("testingLocation"),
      technicianName: text("technicianName"),
      checkedBy: text("checkedBy"),
      notes: text("notes"),
      appearance: PAVING_BENDING_ROWS.map((index) => ({
        appearance: text(`pavLook-${index}`) || sharedLook.appearance || undefined,
        texture: text(`pavTexture-${index}`) || sharedLook.texture || undefined,
        colour: text(`pavColour-${index}`) || sharedLook.colour || undefined
      })),
      bending: PAVING_BENDING_ROWS.map((index) => ({
        specimenCode: text(`pavBendCode-${index}`) || String(index),
        spanMm: optionalNumber(form.get(`pavBendSpan-${index}`)),
        sectionMm: optionalNumber(form.get(`pavBendSection-${index}`)),
        extremeFibreMm: optionalNumber(form.get(`pavBendFibre-${index}`)),
        breakingLoadN: optionalNumber(form.get(`pavBendLoad-${index}`)),
        bendingStrengthMpa: optionalNumber(form.get(`pavBendStrength-${index}`))
      })),
      dimensions: PAVING_DIMENSION_ROWS.map((index) => ({
        specimenCode: text(`pavDimCode-${index}`) || String(index),
        lengthMm: optionalNumber(form.get(`pavDimLength-${index}`)),
        widthMm: optionalNumber(form.get(`pavDimWidth-${index}`)),
        heightMm: optionalNumber(form.get(`pavDimHeight-${index}`)),
        diagonalMm: optionalNumber(form.get(`pavDimDiagonal-${index}`)),
        massKg: optionalNumber(form.get(`pavDimMass-${index}`)),
        saturatedMassG: optionalNumber(form.get(`pavDimM1-${index}`)),
        dryMassG: optionalNumber(form.get(`pavDimM2-${index}`))
      }))
    });
  }

  function submitConcreteFlexural(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveConcreteFlexuralTest(activeTest.id, {
      castingDate: String(form.get("castingDate") ?? ""),
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      apparatusType: String(form.get("apparatusType") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: [1, 2, 3].map((index) => ({
        specimenCode: String(form.get(`flexSpecimenCode-${index}`) ?? ""),
        widthMm: Number(form.get(`flexWidth-${index}`) || 0),
        lengthMm: Number(form.get(`flexLength-${index}`) || 0),
        thicknessMm: Number(form.get(`flexThickness-${index}`) || 0),
        weightKg: Number(form.get(`flexWeight-${index}`) || 0),
        spanMm: Number(form.get(`flexSpan-${index}`) || 450),
        maximumLoadKn: Number(form.get(`flexLoad-${index}`) || 0)
      }))
    });
  }

  function submitConcreteDensity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveConcreteDensityTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      specimenCondition: String(form.get("specimenCondition") ?? ""),
      volumeMethod: String(form.get("volumeMethod") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: [1, 2, 3].map((index) => ({
        specimenCode: String(form.get(`densityCode-${index}`) ?? ""),
        massKg: Number(form.get(`densityMass-${index}`) || 0),
        volumeM3: Number(form.get(`densityVolume-${index}`) || 0),
        waterMassKg: Number(form.get(`densityWaterMass-${index}`) || 0),
        airMassKg: Number(form.get(`densityAirMass-${index}`) || 0),
        dryMassKg: Number(form.get(`densityDryMass-${index}`) || 0),
        waterDensityKgM3: Number(form.get(`densityWaterDensity-${index}`) || 998)
      }))
    });
  }

  function submitConcreteIndirectTensile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveConcreteIndirectTensileTest(activeTest.id, {
      castingDate: String(form.get("castingDate") ?? ""),
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      curingMethod: String(form.get("curingMethod") ?? ""),
      surfaceCondition: String(form.get("surfaceCondition") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: [1, 2, 3].map((index) => ({
        specimenCode: String(form.get(`splitCode-${index}`) ?? ""),
        contactLengthMm: Number(form.get(`splitLength-${index}`) || 0),
        crossSectionMm: Number(form.get(`splitCross-${index}`) || 0),
        maximumLoadN: Number(form.get(`splitLoad-${index}`) || 0),
        failureType: String(form.get(`splitFailure-${index}`) ?? "")
      }))
    });
  }

  function submitConcreteCore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveConcreteCoreTest(activeTest.id, {
      samplingDate: String(form.get("samplingDate") ?? ""),
      castingDate: String(form.get("castingDate") ?? ""),
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      element: String(form.get("element") ?? ""),
      maturity: String(form.get("coreMaturity") ?? ""),
      maximumAggregateSize: String(form.get("maximumAggregateSize") ?? ""),
      visualInspection: String(form.get("visualInspection") ?? ""),
      reinforcement: String(form.get("reinforcement") ?? ""),
      preparationMethod: String(form.get("preparationMethod") ?? ""),
      resistanceClass: String(form.get("resistanceClass") ?? ""),
      samplingOperator: String(form.get("samplingOperator") ?? ""),
      equipmentUsed: String(form.get("equipmentUsed") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: Array.from({ length: coreRowCount }, (_, index) => ({
        specimenCode: String(form.get(`coreCode-${index}`) ?? ""),
        // Maturity is one value for the whole batch now (coreMaturity above), so
        // it is no longer carried per core; kept at 0 to satisfy the shape.
        ageDays: 0,
        diameterMm: Number(form.get(`coreDiameter-${index}`) || 0),
        heightMm: Number(form.get(`coreHeight-${index}`) || 0),
        weightKg: Number(form.get(`coreWeight-${index}`) || 0),
        loadKn: Number(form.get(`coreLoad-${index}`) || 0)
      }))
    });
  }

  function submitThermalInsulation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveThermalInsulationTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      surfaceTreatment: String(form.get("surfaceTreatment") ?? ""),
      productType: String(form.get("productType") ?? ""),
      deliveredForm: String(form.get("deliveredForm") ?? ""),
      defects: String(form.get("defects") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: [1, 2, 3, 4, 5].map((index) => ({
        specimenCode: String(form.get(`thermalCode-${index}`) ?? ""),
        lengthMm: Number(form.get(`thermalLength-${index}`) || 0),
        widthMm: Number(form.get(`thermalWidth-${index}`) || 0),
        thicknessMm: Number(form.get(`thermalThickness-${index}`) || 0),
        massKg: Number(form.get(`thermalMass-${index}`) || 0)
      })),
      subSpecimens: [1, 2, 3, 4, 5].map((index) => ({
        subSpecimenCode: String(form.get(`thermalSubCode-${index}`) ?? ""),
        fromSpecimenCode: String(form.get(`thermalSubFrom-${index}`) ?? ""),
        absorptionLengthMm: Number(form.get(`thermalAbsLength-${index}`) || 0),
        absorptionWidthMm: Number(form.get(`thermalAbsWidth-${index}`) || 0),
        massBeforeImmersionKg: Number(form.get(`thermalM0-${index}`) || 0),
        massAfterImmersionKg: Number(form.get(`thermalM24-${index}`) || 0),
        compressionLengthMm: Number(form.get(`thermalCompLength-${index}`) || 0),
        compressionWidthMm: Number(form.get(`thermalCompWidth-${index}`) || 0),
        initialThicknessMm: Number(form.get(`thermalInitialThickness-${index}`) || 0),
        displacementMm: Number(form.get(`thermalDisplacement-${index}`) || 0),
        maximumForceN: Number(form.get(`thermalMaxForce-${index}`) || 0),
        forceAtTenPercentN: Number(form.get(`thermalForce10-${index}`) || 0)
      }))
    });
  }

  function submitCementConsistency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveCementConsistencyTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      consistency: {
        cementMassG: Number(form.get("cementMassG") || 0),
        waterMassG: Number(form.get("waterMassG") || 0),
        pasteStartTime: String(form.get("pasteStartTime") ?? ""),
        probePenetrationMm: Number(form.get("probePenetrationMm") || 0)
      },
      setting: {
        startTime: String(form.get("settingStartTime") ?? ""),
        initialSettingTime: String(form.get("initialSettingTime") ?? ""),
        initialVicatReadingMm: Number(form.get("initialVicatReadingMm") || 0),
        finalSettingTime: String(form.get("finalSettingTime") ?? ""),
        finalVicatReadingMm: Number(form.get("finalVicatReadingMm") || 0)
      },
      expansion: {
        readingAfter24hMm: Number(form.get("readingAfter24hMm") || 0),
        readingAfterBoilingMm: Number(form.get("readingAfterBoilingMm") || 0),
        readingAtAmbientMm: Number(form.get("readingAtAmbientMm") || 0)
      }
    });
  }

  function submitCementStrength(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const cementRows = [
      { rowNo: 1, ageDays: 2, testType: "Flexural" as const, surfaceAreaMm2: 426.7 },
      { rowNo: 2, ageDays: 2, testType: "Compressive" as const, surfaceAreaMm2: 1600 },
      { rowNo: 3, ageDays: 2, testType: "Compressive" as const, surfaceAreaMm2: 1600 },
      { rowNo: 4, ageDays: 7, testType: "Flexural" as const, surfaceAreaMm2: 426.7 },
      { rowNo: 5, ageDays: 7, testType: "Compressive" as const, surfaceAreaMm2: 1600 },
      { rowNo: 6, ageDays: 7, testType: "Compressive" as const, surfaceAreaMm2: 1600 },
      { rowNo: 7, ageDays: 28, testType: "Flexural" as const, surfaceAreaMm2: 426.7 },
      { rowNo: 8, ageDays: 28, testType: "Compressive" as const, surfaceAreaMm2: 1600 },
      { rowNo: 9, ageDays: 28, testType: "Compressive" as const, surfaceAreaMm2: 1600 }
    ];
    store.saveCementStrengthTest(activeTest.id, {
      castingDate: String(form.get("castingDate") ?? ""),
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: cementRows.map((row, index) => ({
        ...row,
        testDate: String(form.get(`cementStrengthDate-${index}`) ?? ""),
        loadKn: Number(form.get(`cementStrengthLoad-${index}`) || 0)
      }))
    });
  }

  function submitCementBlaine(event: FormEvent<HTMLFormElement>, method: "BS EN" | "ASTM") {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveCementBlaineTest(activeTest.id, {
      method,
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      density: method === "BS EN"
        ? {
            sampleMassG: Number(form.get("densitySampleMassG") || 0),
            initialReadingMl: Number(form.get("initialReadingMl") || 0),
            finalReadingMl: Number(form.get("finalReadingMl") || 0),
            waterEquivalentMassG: Number(form.get("waterEquivalentMassG") || 0),
            waterTemperatureC: Number(form.get("waterTemperatureC") || 0),
            waterDensityGcm3: Number(form.get("waterDensityGcm3") || 0)
          }
        : undefined,
      bsEn: method === "BS EN"
        ? {
            internalCellHeightMm: Number(form.get("internalCellHeightMm") || 0),
            plungerLengthMm: Number(form.get("plungerLengthMm") || 0),
            cellRadiusMm: Number(form.get("cellRadiusMm") || 0),
            porosity: Number(form.get("porosity") || 0),
            referenceSurfaceCm2G: Number(form.get("referenceSurfaceCm2G") || 0),
            referenceDensityGcm3: Number(form.get("referenceDensityGcm3") || 0),
            referenceTimeS: Number(form.get("referenceTimeS") || 0),
            referenceAirViscosity: Number(form.get("referenceAirViscosity") || 0),
            measuredTimeS: Number(form.get("measuredTimeS") || 0),
            airViscosity: Number(form.get("airViscosity") || 0)
          }
        : undefined,
      astm: method === "ASTM"
        ? {
            emptyCellMercuryMassG: Number(form.get("emptyCellMercuryMassG") || 0),
            fullCellMercuryMassG: Number(form.get("fullCellMercuryMassG") || 0),
            mercuryDensityGcm3: Number(form.get("mercuryDensityGcm3") || 0),
            referenceDensityGcm3: Number(form.get("referenceDensityGcm3") || 0),
            porosity: Number(form.get("porosity") || 0),
            referenceSurfaceCm2G: Number(form.get("referenceSurfaceCm2G") || 0),
            referenceTimeS: Number(form.get("referenceTimeS") || 0),
            measuredTimeS: Number(form.get("measuredTimeS") || 0)
          }
        : undefined
    });
  }

  function submitAggregate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      testMethod: String(form.get("testMethod") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      sampleMassG: Number(form.get("sampleMassG") || 0),
      notes: String(form.get("notes") ?? ""),
      rows: Array.from({ length: aggregateRowCount }, (_, index) => ({
        sieveSizeMm: Number(form.get(`sieveSizeMm-${index}`) || 0),
        retainedMassG: Number(form.get(`retainedMassG-${index}`) || 0)
      }))
    });
  }

  function submitAggregateChemical(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const chlorideRun = (index: number) => ({
      silverNitrateVolumeMl: Number(form.get(`chlorideV8-${index}`) || 0),
      waterAggregateRatio: Number(form.get(`chlorideW-${index}`) || 0)
    });
    const waterSulfateRun = (index: number) => ({
      emptyCrucibleMassG: Number(form.get(`waterSulfateM0-${index}`) || 0),
      waterAggregateRatio: Number(form.get(`waterSulfateW-${index}`) || 0),
      cruciblePlusCalcinedMassG: Number(form.get(`waterSulfateM1-${index}`) || 0)
    });
    const acidSulfateRun = (index: number) => ({
      sampleMassG: Number(form.get(`acidSulfateM6-${index}`) || 0),
      emptyCrucibleMassG: Number(form.get(`acidSulfateM0-${index}`) || 0),
      cruciblePlusCalcinedMassG: Number(form.get(`acidSulfateM1-${index}`) || 0)
    });
    store.saveAggregateChemicalTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      chlorideTest1: chlorideRun(1),
      chlorideTest2: chlorideRun(2),
      waterSulfateTest1: waterSulfateRun(1),
      waterSulfateTest2: waterSulfateRun(2),
      acidSulfateTest1: acidSulfateRun(1),
      acidSulfateTest2: acidSulfateRun(2),
      totalSulfurPercent: Number(form.get("totalSulfurPercent") || 0),
      lossOnIgnitionPercent: Number(form.get("lossOnIgnitionPercent") || 0)
    });
  }

  function submitLosAngeles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateLosAngelesTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      retainedOnOnePointSixMmG: Number(form.get("retainedOnOnePointSixMmG") || 0),
      rows: Array.from({ length: losAngelesRowCount }, (_, index) => ({
        passingSieveMm: Number(form.get(`passingSieveMm-${index}`) || 0),
        retainingSieveMm: Number(form.get(`retainingSieveMm-${index}`) || 0),
        sphereCount: Number(form.get(`sphereCount-${index}`) || 0),
        fractionMassG: Number(form.get(`fractionMassG-${index}`) || 0)
      }))
    });
  }

  function submitFreezeThaw(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateFreezeThawTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      totalCycles: Number(form.get("totalCycles") || 0),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specimens: Array.from({ length: freezeThawRowCount }, (_, index) => ({
        specimenCode: String(form.get(`freezeSpecimenCode-${index}`) ?? ""),
        maximumAggregateSizeMm: Number(form.get(`maximumAggregateSizeMm-${index}`) || 0),
        initialDryMassG: Number(form.get(`initialDryMassG-${index}`) || 0),
        washingSieveSizeMm: Number(form.get(`washingSieveSizeMm-${index}`) || 0),
        finalDryMassG: Number(form.get(`finalDryMassG-${index}`) || 0),
        particlesBefore: Number(form.get(`particlesBefore-${index}`) || 0),
        splitParticles: Number(form.get(`splitParticles-${index}`) || 0),
        crackedParticles: Number(form.get(`crackedParticles-${index}`) || 0),
        flakedParticles: Number(form.get(`flakedParticles-${index}`) || 0),
        particlesAfter: Number(form.get(`particlesAfter-${index}`) || 0)
      }))
    });
  }

  function submitAcv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const acvRun = (index: number) => ({
      totalDrySampleMassG: Number(form.get(`acvW1-${index}`) || 0),
      passingTwoPointThirtySixMmMassG: Number(form.get(`acvW2-${index}`) || 0)
    });
    store.saveAggregateAcvTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      test1: acvRun(1),
      test2: acvRun(2)
    });
  }

  function submitDensityAbsorption(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateDensityAbsorptionTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      testMethod: String(form.get("testMethod") ?? ""),
      specimens: [1, 2].map((index) => ({
        specimenCode: String(form.get(`densitySpecimenCode-${index}`) ?? ""),
        waterTemperatureC: Number(form.get(`waterTemperatureC-${index}`) || 0),
        waterDensity: Number(form.get(`waterDensity-${index}`) || 0),
        ovenDryMassG: Number(form.get(`ovenDryMassG-${index}`) || 0),
        ssdMassG: Number(form.get(`ssdMassG-${index}`) || 0),
        pycnometerWaterMassG: Number(form.get(`pycnometerWaterMassG-${index}`) || 0),
        pycnometerWaterSampleMassG: Number(form.get(`pycnometerWaterSampleMassG-${index}`) || 0)
      }))
    });
  }

  function submitFillerDensity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateFillerDensityTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      testMethod: String(form.get("testMethod") ?? ""),
      runs: [1, 2].map((index) => ({
        runLabel: `Test Result ${index}`,
        temperatureC: Number(form.get(`fillerTemperatureC-${index}`) || 0),
        liquidDensity: Number(form.get(`fillerLiquidDensity-${index}`) || 0),
        emptyPycnometerMassG: Number(form.get(`fillerM0-${index}`) || 0),
        pycnometerSampleMassG: Number(form.get(`fillerM1-${index}`) || 0),
        pycnometerSampleLiquidMassG: Number(form.get(`fillerM2-${index}`) || 0),
        pycnometerVolumeMl: Number(form.get(`fillerVolume-${index}`) || 0)
      }))
    });
  }

  function submitShapeIndex(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateShapeIndexTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      rows: Array.from({ length: shapeRowCount }, (_, index) => ({
        fractionLabel: String(form.get(`shapeFraction-${index}`) ?? ""),
        testPortionMassG: Number(form.get(`shapeMass-${index}`) || 0),
        nonCubicalMassG: Number(form.get(`shapeNonCubicalMass-${index}`) || 0)
      }))
    });
  }

  function submitFlakinessIndex(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateFlakinessIndexTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      initialSampleMassesG: [1, 2, 3].map((sampleIndex) => Number(form.get(`flakeInitialMass-${sampleIndex}`) || 0)),
      discardedMassesG: [1, 2, 3].map((sampleIndex) => Number(form.get(`flakeDiscardedMass-${sampleIndex}`) || 0)),
      rows: Array.from({ length: flakinessRowCount }, (_, index) => ({
        fractionLabel: String(form.get(`flakeFraction-${index}`) ?? ""),
        sieveOpeningMm: Number(form.get(`flakeSieveOpening-${index}`) || 0),
        barSieveMm: Number(form.get(`flakeBarSieve-${index}`) || 0),
        retainedMassesG: [1, 2, 3].map((sampleIndex) => Number(form.get(`flakeRetained-${index}-${sampleIndex}`) || 0)),
        passingBarSieveMassesG: [1, 2, 3].map((sampleIndex) => Number(form.get(`flakePassing-${index}-${sampleIndex}`) || 0))
      }))
    });
  }

  function submitElongationIndex(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateElongationIndexTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      rows: Array.from({ length: elongationRowCount }, (_, index) => ({
        fractionLabel: String(form.get(`elongationFraction-${index}`) ?? ""),
        retainedMassG: Number(form.get(`elongationRetainedMass-${index}`) || 0),
        elongatedMassG: Number(form.get(`elongationLongMass-${index}`) || 0)
      }))
    });
  }

  function submitBulkDensity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateBulkDensityTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      specificDensityMgM3: Number(form.get("specificDensityMgM3") || 0),
      runs: [1, 2, 3].map((index) => ({
        containerCapacityM3: Number(form.get(`bulkVolume-${index}`) || 0),
        emptyContainerMassKg: Number(form.get(`bulkM1-${index}`) || 0),
        containerSampleMassKg: Number(form.get(`bulkM2-${index}`) || 0)
      }))
    });
  }

  function submitSandEquivalent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    store.saveAggregateSandEquivalentTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      moistureRuns: [1, 2].map((index) => ({
        emptyDishMassG: Number(form.get(`sandM0-${index}`) || 0),
        dishWetSampleMassG: Number(form.get(`sandM1-${index}`) || 0),
        dishDrySampleMassG: Number(form.get(`sandM2-${index}`) || 0)
      })),
      finesRuns: [1, 2].map((index) => ({
        sampleMassG: Number(form.get(`finesM1-${index}`) || 0),
        retained0063MassG: Number(form.get(`finesM2-${index}`) || 0)
      })),
      sandRuns: [1, 2].map((index) => ({
        materialMassG: Number(form.get(`sandMaterial-${index}`) || 0),
        clayReadingMm: Number(form.get(`sandH1-${index}`) || 0),
        sandReadingMm: Number(form.get(`sandH2-${index}`) || 0)
      }))
    });
  }

  function submitSoundness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const cycles = Number(form.get("cycles") || 0);
    store.saveAggregateSoundnessTest(activeTest.id, {
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      cycles,
      totalParticlesBefore: Number(form.get("totalParticlesBefore") || 0),
      crackedParticles: Number(form.get("crackedParticles") || 0),
      brokenParticles: Number(form.get("brokenParticles") || 0),
      flakedParticles: Number(form.get("flakedParticles") || 0),
      totalParticlesAfter: Number(form.get("totalParticlesAfter") || 0),
      runs: [1, 2].map((index) => ({
        sampleNo: String(form.get(`soundnessSampleNo-${index}`) ?? String(index)),
        sieveSizeMm: String(form.get(`soundnessSieve-${index}`) ?? "10.00 - 14.00"),
        initialMassG: Number(form.get(`soundnessM1-${index}`) || 0),
        finalRetainedMassG: Number(form.get(`soundnessM2-${index}`) || 0),
        cycles: Number(form.get(`soundnessCycles-${index}`) || cycles)
      }))
    });
  }

  function submitJobMix(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const number = (key: string, fallback = 0) => {
      const raw = form.get(key);
      if (raw === null || String(raw).trim() === "") return fallback;
      return Number(raw);
    };
    store.saveAsphaltJobMixTest(activeTest.id, {
      gradationTarget: String(form.get("jobMixTarget") || jobMixTarget) as AsphaltGradationTarget,
      sampleName: String(form.get("jobMixSampleName") ?? ""),
      samplingDate: String(form.get("jobMixSamplingDate") ?? ""),
      receiptDate: String(form.get("jobMixReceiptDate") ?? ""),
      formulationDate: String(form.get("jobMixFormulationDate") ?? ""),
      temperature: String(form.get("jobMixTemperature") ?? ""),
      humidity: String(form.get("jobMixHumidity") ?? ""),
      testingLocation: String(form.get("jobMixTestingLocation") ?? ""),
      technicianName: String(form.get("jobMixTechnician") ?? ""),
      checkedBy: String(form.get("jobMixCheckedBy") ?? ""),
      notes: String(form.get("jobMixNotes") ?? ""),
      specimenMassG: number("jobMixSpecimenMass", 1200),
      bitumenDensityGcm3: number("jobMixBitumenDensity", DEFAULT_BITUMEN_DENSITY_GCM3),
      targetAirVoidsPercent: number("jobMixTargetVoids", 4),
      optimumBitumenPercent: form.get("jobMixOptimum") && String(form.get("jobMixOptimum")).trim() !== ""
        ? number("jobMixOptimum")
        : undefined,
      optimumBasis: String(form.get("jobMixOptimumBasis") ?? ""),
      fractions: Array.from({ length: jobMixFractionCount }, (_, index) => ({
        name: String(form.get(`jobMixFractionName-${index}`) ?? ""),
        proportionPercent: number(`jobMixFractionPercent-${index}`)
      })),
      dosages: Array.from({ length: jobMixDosageCount }, (_, dosage) => ({
        bitumenPercent: number(`jobMixBitumen-${dosage}`),
        marshallDensity: Array.from({ length: 3 }, (_, specimen) => ({
          specimenNo: `${specimen + 1}`,
          airMassG: number(`jmDensityAir-${dosage}-${specimen}`),
          waterMassG: number(`jmDensityWater-${dosage}-${specimen}`),
          ssdMassG: number(`jmDensitySsd-${dosage}-${specimen}`),
          waterTemperatureC: number(`jmDensityTemp-${dosage}-${specimen}`, 20)
        })),
        maximumDensity: Array.from({ length: 3 }, (_, specimen) => ({
          specimenNo: `${specimen + 1}`,
          conglomerateMassG: number(`jmMaxConglomerate-${dosage}-${specimen}`),
          pycnometerMassG: number(`jmMaxPyc-${dosage}-${specimen}`),
          pycnometerWaterMassG: number(`jmMaxPycWater-${dosage}-${specimen}`),
          pycnometerSampleWaterMassG: number(`jmMaxPycSampleWater-${dosage}-${specimen}`),
          waterTemperatureC: number(`jmMaxTemp-${dosage}-${specimen}`, 20)
        })),
        marshallStability: Array.from({ length: 3 }, (_, specimen) => ({
          specimenNo: `${specimen + 1}`,
          heightMm: number(`jmStabilityHeight-${dosage}-${specimen}`),
          measuredStabilityKn: number(`jmStabilityMeasured-${dosage}-${specimen}`),
          flowMm: number(`jmStabilityFlow-${dosage}-${specimen}`)
        }))
      }))
    });
  }

  function submitAsphalt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    // A project band counts only when both ends are given. Half a band cannot
    // be judged against, and quietly filling the other end from the standard
    // envelope would mix two acceptance criteria in one row — which is the
    // trap the master's half-wired CHOOSE() switch set.
    const projectGradationLimits = asphaltSieveSizes
      .map((sieve, index) => {
        const minPercent = form.get(`gradationLimitMin-${index}`);
        const maxPercent = form.get(`gradationLimitMax-${index}`);
        if (minPercent === null || maxPercent === null) return null;
        if (String(minPercent).trim() === "" || String(maxPercent).trim() === "") return null;
        return { sieveSizeMm: sieve, minPercent: Number(minPercent), maxPercent: Number(maxPercent) };
      })
      .filter((limit): limit is { sieveSizeMm: number; minPercent: number; maxPercent: number } => limit !== null);
    store.saveAsphaltTest(activeTest.id, {
      mixtureKind: String(form.get("mixtureKind") || "Tapet") as "Tapet" | "Binder" | "Tapet + Binder",
      gradationTarget: String(form.get("gradationTarget") || gradationTarget) as AsphaltGradationTarget,
      projectGradationLimits,
      asphaltDate: String(form.get("asphaltDate") ?? ""),
      samplingLocation: String(form.get("samplingLocation") ?? ""),
      testStartDate: String(form.get("testStartDate") ?? ""),
      testEndDate: String(form.get("testEndDate") ?? ""),
      temperature: String(form.get("temperature") ?? ""),
      humidity: String(form.get("humidity") ?? ""),
      testingLocation: String(form.get("testingLocation") ?? ""),
      technicianName: String(form.get("technicianName") ?? ""),
      checkedBy: String(form.get("checkedBy") ?? ""),
      notes: String(form.get("notes") ?? ""),
      bitumen: {
        basketFilterMassG: Number(form.get("bitumenBasketFilter") || 0),
        beforeExtractionMassG: Number(form.get("bitumenBefore") || 0),
        afterExtractionMassG: Number(form.get("bitumenAfter") || 0),
        fillerMassG: Number(form.get("bitumenFiller") || 0)
      },
      granulometry: asphaltSieveSizes.map((sieve, index) => ({
        sieveSizeMm: sieve,
        retainedMassG: Number(form.get(`asphaltRetained-${index}`) || 0)
      })),
      marshallDensity: Array.from({ length: asphaltDensityRows }, (_, index) => ({
        specimenNo: String(form.get(`densityNo-${index}`) || `${index + 1}`),
        airMassG: Number(form.get(`densityAir-${index}`) || 0),
        waterMassG: Number(form.get(`densityWater-${index}`) || 0),
        ssdMassG: Number(form.get(`densitySsd-${index}`) || 0),
        waterTemperatureC: Number(form.get(`densityTemp-${index}`) || 20)
      })),
      maximumDensity: Array.from({ length: asphaltMaxDensityRows }, (_, index) => ({
        specimenNo: String(form.get(`maxNo-${index}`) || `${index + 1}`),
        conglomerateMassG: Number(form.get(`maxConglomerate-${index}`) || 0),
        pycnometerMassG: Number(form.get(`maxPyc-${index}`) || 0),
        pycnometerWaterMassG: Number(form.get(`maxPycWater-${index}`) || 0),
        pycnometerSampleWaterMassG: Number(form.get(`maxPycSampleWater-${index}`) || 0),
        waterTemperatureC: Number(form.get(`maxTemp-${index}`) || 20)
      })),
      marshallStability: Array.from({ length: asphaltStabilityRows }, (_, index) => ({
        specimenNo: String(form.get(`stabilityNo-${index}`) || `${index + 1}`),
        heightMm: Number(form.get(`stabilityHeight-${index}`) || 0),
        measuredStabilityKn: Number(form.get(`stabilityMeasured-${index}`) || 0),
        flowMm: Number(form.get(`stabilityFlow-${index}`) || 0)
      })),
      compaction: (["Bazë", "Binder", "Tapet"] as const).map((layer) => ({
        layer,
        heightCm: Number(form.get(`compactionHeight-${layer}`) || 0),
        specimenAirMassG: Number(form.get(`compactionAir-${layer}`) || 0),
        specimenParaffinAirMassG: Number(form.get(`compactionParaffinAir-${layer}`) || 0),
        specimenParaffinWaterMassG: Number(form.get(`compactionParaffinWater-${layer}`) || 0),
        paraffinSpecificGravity: Number(form.get(`compactionParaffinSg-${layer}`) || 0.9),
        maximumDensityGcm3: Number(form.get(`compactionMaxDensity-${layer}`) || 0)
      }))
    });
  }

  // Reuse a live report; never a rejected one. `report` falls back to the
  // rejected row so the page still has something to show after a rejection,
  // and reusing it here made the button open the very report that was sent
  // back — the old split, unchanged — instead of drafting its replacement.
  function generateReport() {
    if (!canGenerateReport) return;
    const reportId = nonAsphaltReport?.id ?? store.generateReport(activeTest.id);
    // Only ever navigate to a report that exists. A refused draft returns null
    // now, and pushing anyway is what put "Raporti nuk u gjet" on the screen.
    if (!reportId) return;
    window.setTimeout(() => router.push(`/reports/${reportId}`), 0);
  }

  function generateAsphaltReport(kind: AsphaltReportKind) {
    if (!canGenerateAsphaltReport(kind)) return;
    const existing = store.reports.find(
      (item) => item.testId === activeTest.id && item.reportKind === kind && item.reportStatus !== "Rejected"
    );
    const reportId = existing?.id ?? store.generateReport(activeTest.id, kind);
    if (!reportId) return;
    window.setTimeout(() => router.push(`/reports/${reportId}`), 0);
  }

  const specimenCount = concrete?.specimens?.length ?? 0;
  const expectedReportCount = Math.max(1, Math.ceil(specimenCount / 3));
  const isSteelTest = Boolean(sample && isSteelSampleType(sample.sampleType));
  const isWaterPenetrationTest = isConcreteWaterPenetrationAccreditedTest(activeTest.testType);
  const isFlexuralTest = isConcreteFlexuralAccreditedTest(activeTest.testType);
  const isConcreteDensityTest = isConcreteDensityAccreditedTest(activeTest.testType);
  const isIndirectTensileTest = isConcreteIndirectTensileAccreditedTest(activeTest.testType);
  const isConcreteCoreTest = isConcreteCoreAccreditedTest(activeTest.testType);
  const isAsphaltTest = isAsphaltAccreditedTest(activeTest.testType);
  const isJobMixTest = isAsphaltJobMixAccreditedTest(activeTest.testType);
  const isThermalInsulationTest = isThermalInsulationAccreditedTest(activeTest.testType);
  const isCementConsistencyTest = isCementConsistencyAccreditedTest(activeTest.testType);
  const isAdmixtureTest = isAdmixtureAccreditedTest(activeTest.testType);
  const isWaterAnalysisTest = isWaterAnalysisAccreditedTest(activeTest.testType);
  const isSclerometerTest = isSclerometerAccreditedTest(activeTest.testType);
  const isStaticPlateTest = isStaticPlateAccreditedTest(activeTest.testType);
  const isDynamicPlateTest = isDynamicPlateAccreditedTest(activeTest.testType);
  const isMasonryUnitTest = isMasonryUnitAccreditedTest(activeTest.testType) || isMasonryUnitSampleType(sample?.sampleType ?? "");
  const isPavingElementTest = isPavingElementAccreditedTest(activeTest.testType) || isPavingElementSampleType(sample?.sampleType ?? "");
  const pavingKind = pavingElementKind(sample?.sampleType, activeTest.testType);
  const isCementStrengthTest = isCementStrengthAccreditedTest(activeTest.testType);
  const isCementBlaineBsEnTest = isCementBlaineBsEnAccreditedTest(activeTest.testType);
  const isCementBlaineAstmTest = isCementBlaineAstmAccreditedTest(activeTest.testType);
  const isMortarTest = isMortarAccreditedTest(activeTest.testType);
  const mortarKind = getMortarTestKind(activeTest.testType);
  const isAggregateChemicalTest = isAggregateChemicalAccreditedTest(activeTest.testType);
  const isLosAngelesTest = isAggregateLosAngelesAccreditedTest(activeTest.testType);
  const isFreezeThawTest = isAggregateFreezeThawAccreditedTest(activeTest.testType);
  const isAcvTest = isAggregateAcvAccreditedTest(activeTest.testType);
  const isDensityAbsorptionTest = isAggregateDensityAbsorptionAccreditedTest(activeTest.testType);
  const isFillerDensityTest = isAggregateFillerDensityAccreditedTest(activeTest.testType);
  const isShapeIndexTest = isAggregateShapeIndexAccreditedTest(activeTest.testType);
  const isFlakinessIndexTest = isAggregateFlakinessIndexAccreditedTest(activeTest.testType);
  const isElongationIndexTest = isAggregateElongationIndexAccreditedTest(activeTest.testType);
  const isBulkDensityTest = isAggregateBulkDensityAccreditedTest(activeTest.testType);
  const isSandEquivalentTest = isAggregateSandEquivalentAccreditedTest(activeTest.testType);
  const isSoundnessTest = isAggregateSoundnessAccreditedTest(activeTest.testType);
  const isAggregateTest = Boolean(sample && isAggregateGranulometrySampleType(sample.sampleType) && activeTest.testType.includes("Granulometri"));
  const steelReportCount = steel?.specimens.length
    ? Array.from(
        steel.specimens.reduce((groups, specimen) => {
          const key = String(specimen.nominalDiameterMm || specimen.actualDiameterMm || "unknown");
          groups.set(key, (groups.get(key) ?? 0) + 1);
          return groups;
        }, new Map<string, number>()).values()
      ).reduce((sum, count) => sum + Math.ceil(count / 3), 0)
    : 1;

  const geotechDef = geotechKindForTest(activeTest.testType, sample ? normalizeSampleType(sample.sampleType) : undefined);
  if (geotechDef) {
    const geotech = store.geotechTests.find((item) => item.testId === activeTest.id);
    const geotechReady = geotech ? geotechDef.isReady(geotech.data as never, geotechDef.derive(geotech.data as never) as never) : false;
    const geotechReportCount = geotech ? geotechReportGroups(geotech)?.length ?? 1 : 0;
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${geotechDef.shortName}`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <GeotechWorksheet
            key={activeTest.id}
            def={geotechDef}
            test={activeTest}
            sample={sample}
            record={geotech}
            employees={activeEmployees}
            canEdit={canEditWorksheet}
            onSave={(input) => store.saveGeotechTest(activeTest.id, input)}
          />
          <TestActionsSidebar
            ready={geotechReady}
            activeTest={activeTest}
            reportId={report?.id}
            complete={complete}
            generateReport={generateReport}
            message={
              geotechReady
                ? geotechReportCount > 1
                  ? `Të dhënat janë ruajtur — gjenerimi do të nxjerrë ${geotechReportCount} raporte.`
                  : "Të dhënat janë ruajtur. Testi mund të dërgohet për verifikim."
                : "Plotësoni dhe ruani leximet për të dërguar testin për verifikim."
            }
            canEdit={canEditWorksheet}
            canGenerateReport={canGenerateReport}
            canReview={canReviewTest}
            reviewPending={isAwaitingTechnicalReview}
            approveTest={approveTechnicalResult}
            rejectTest={rejectTechnicalResult}
            technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName}
          />
        </div>
      </>
    );
  }

  if (isThermalInsulationTest) {
    // The sub-specimen rows as recorded, reading a pre-split certificate as
    // the sub-specimens it effectively held; and the board codes those rows
    // may be linked to, which is what the sheet has typed above them.
    const savedSubSpecimens = thermalInsulation ? thermalSubSpecimens(thermalInsulation) : [];
    const thermalMeans = thermalInsulation ? thermalAverages(thermalInsulation) : undefined;
    // Only the rows a board was actually delivered against: a sub-specimen
    // cannot have been cut from a sample that never arrived, and the old sheet
    // saying it was is what put "Nga mostra 4" on a certificate with three.
    const sampleCodes = thermalBoardRows
      .map((row, position) => ({ ...row, number: position + 1 }))
      .filter((row) => row.delivered && row.code.trim())
      .filter((row, index, rows) => rows.findIndex((other) => other.code === row.code) === index);
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Thermal insulation`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitThermalInsulation} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Karakteristikat fiziko-mekanike të produkteve termoizoluese</h2>
              <p className="mt-1 text-sm text-muted">Dimensions, apparent density, short-term water absorption by partial immersion, and compression behaviour.</p>
            </div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input name="productType" defaultValue={thermalInsulation?.productType ?? sample?.sampleType ?? ""} className="input" /></Field>
              <Field label="Date received"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={thermalInsulation?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={thermalInsulation?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Surface treatment"><input name="surfaceTreatment" defaultValue={thermalInsulation?.surfaceTreatment ?? ""} className="input" /></Field>
              <Field label="Delivered form"><input name="deliveredForm" defaultValue={thermalInsulation?.deliveredForm ?? ""} className="input" /></Field>
              <Field label="Defects"><input name="defects" defaultValue={thermalInsulation?.defects ?? "None observed"} className="input" /></Field>
              <Field label="Applied standards"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={thermalInsulation?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={thermalInsulation?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={thermalInsulation?.testingLocation ?? "01/A Lab. Fiziko-Mekanik / Physical-Mechanical laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={thermalInsulation?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={thermalInsulation?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="space-y-6 p-5">
              {/* Two things are measured here, and they are not the same thing.
                  A board that was delivered has a size and a density; short-term
                  water absorption and compression behaviour want five
                  determinations each, run on five sub-specimens cut from
                  whatever arrived. One board can yield all five, so they cannot
                  share the board's row. */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Mostrat e dorëzuara / Samples delivered</h3>
                <p className="mt-1 text-sm text-muted">Dimensions and apparent density, one row per board. Leave a row empty where fewer arrived.</p>
                <div className="mt-3 overflow-x-auto rounded-md border border-line">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Sample</th><th className="px-3 py-2">l [mm]</th><th className="px-3 py-2">b [mm]</th><th className="px-3 py-2">d [mm]</th><th className="px-3 py-2">m [kg]</th><th className="px-3 py-2">V [m3]</th><th className="px-3 py-2">Density [kg/m3]</th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {[1, 2, 3, 4, 5].map((index) => {
                        const row = thermalInsulation?.specimens[index - 1];
                        return (
                          <tr key={index}>
                            <td className="px-3 py-2"><input name={`thermalCode-${index}`} defaultValue={row?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${index}`} onChange={(event) => setThermalBoardRow(index, { code: event.target.value })} className="input min-w-32" /></td>
                            <td className="px-3 py-2"><input name={`thermalLength-${index}`} type="number" step="0.1" defaultValue={row?.lengthMm ?? ""} onChange={(event) => setThermalBoardRow(index, { delivered: boardRowDelivered(event.currentTarget.form, index) })} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`thermalWidth-${index}`} type="number" step="0.1" defaultValue={row?.widthMm ?? ""} onChange={(event) => setThermalBoardRow(index, { delivered: boardRowDelivered(event.currentTarget.form, index) })} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`thermalThickness-${index}`} type="number" step="0.1" defaultValue={row?.thicknessMm ?? ""} onChange={(event) => setThermalBoardRow(index, { delivered: boardRowDelivered(event.currentTarget.form, index) })} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`thermalMass-${index}`} type="number" step="0.0001" defaultValue={row?.massKg ?? ""} onChange={(event) => setThermalBoardRow(index, { delivered: boardRowDelivered(event.currentTarget.form, index) })} className="input min-w-24" /></td>
                            <td className="px-3 py-2 font-semibold text-ink">{row ? row.volumeM3 : "Save"}</td>
                            <td className="px-3 py-2 font-semibold text-ink">{row ? row.apparentDensityKgM3 : "Save"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Nën-mostrat / Sub-specimens</h3>
                <p className="mt-1 text-sm text-muted">
                  Five determinations of water absorption (BS EN ISO 29767) and compression behaviour (BS EN 826), whatever
                  the number of boards. Each row records the board it was cut from, so every result stays traceable to its material.
                  {sampleCodes.length ? "" : " Fill the sample table above first — a sub-specimen is cut from a board that arrived."}
                </p>
                <div className="mt-3 overflow-x-auto rounded-md border border-line">
                  <table className="w-full min-w-[1500px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Sub-specimen</th><th className="px-3 py-2">Nga mostra / From sample</th><th className="px-3 py-2">Abs l [mm]</th><th className="px-3 py-2">Abs b [mm]</th><th className="px-3 py-2">m0 [kg]</th><th className="px-3 py-2">m24 [kg]</th><th className="px-3 py-2">Wp [kg/m2]</th><th className="px-3 py-2">Comp l [mm]</th><th className="px-3 py-2">Comp b [mm]</th><th className="px-3 py-2">d0 [mm]</th><th className="px-3 py-2">Xm [mm]</th><th className="px-3 py-2">εm [%]</th><th className="px-3 py-2">Fm [N]</th><th className="px-3 py-2">F10 [N]</th><th className="px-3 py-2">s10/sm [kPa]</th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {Array.from({ length: THERMAL_SUB_SPECIMEN_COUNT }, (_, position) => {
                        const index = position + 1;
                        const row = savedSubSpecimens[position];
                        return (
                          <tr key={index}>
                            <td className="px-3 py-2"><input name={`thermalSubCode-${index}`} defaultValue={row?.subSpecimenCode ?? `${sample?.sampleCode ?? "Sample"}/N${index}`} className="input min-w-32" /></td>
                            <td className="px-3 py-2">
                              {/* The link is chosen from the boards above rather than
                                  typed, so it can only ever point at one of them. */}
                              <select name={`thermalSubFrom-${index}`} defaultValue={row?.fromSpecimenCode ?? ""} key={`from-${index}-${sampleCodes.map((option) => option.code).join("|")}`} className="input min-w-36">
                                <option value="">—</option>
                                {sampleCodes.map((option) => (
                                  <option key={option.code} value={option.code}>{`${option.number} · ${option.code}`}</option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2"><input name={`thermalAbsLength-${index}`} type="number" step="0.1" defaultValue={row?.absorptionLengthMm ?? ""} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`thermalAbsWidth-${index}`} type="number" step="0.1" defaultValue={row?.absorptionWidthMm ?? ""} className="input min-w-24" /></td>
                            {/* 0.01 g, not 0.1 g. Absorption is the difference of these
                                two over the immersed face, and SL-RA-PT-7.8/1 prints it to
                                three places: on a 200 x 200 specimen a 0.1 g step is worth
                                0.0025 kg/m2, so the form's 0.048 and 0.049 are a value the
                                worksheet could not have expressed. */}
                            <td className="px-3 py-2"><input name={`thermalM0-${index}`} type="number" step="0.00001" defaultValue={row?.massBeforeImmersionKg ?? ""} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`thermalM24-${index}`} type="number" step="0.00001" defaultValue={row?.massAfterImmersionKg ?? ""} className="input min-w-24" /></td>
                            <td className="px-3 py-2 font-semibold text-ink">{row ? row.waterAbsorptionKgM2 : "Save"}</td>
                            <td className="px-3 py-2"><input name={`thermalCompLength-${index}`} type="number" step="0.1" defaultValue={row?.compressionLengthMm ?? ""} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`thermalCompWidth-${index}`} type="number" step="0.1" defaultValue={row?.compressionWidthMm ?? ""} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`thermalInitialThickness-${index}`} type="number" step="0.1" defaultValue={row?.initialThicknessMm ?? ""} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`thermalDisplacement-${index}`} type="number" step="0.01" defaultValue={row?.displacementMm ?? ""} className="input min-w-24" /></td>
                            <td className="px-3 py-2 font-semibold text-ink">{row ? row.deformationPercent : "Save"}</td>
                            <td className="px-3 py-2"><input name={`thermalMaxForce-${index}`} type="number" step="0.1" defaultValue={row?.maximumForceN ?? ""} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`thermalForce10-${index}`} type="number" step="0.1" defaultValue={row?.forceAtTenPercentN ?? ""} className="input min-w-24" /></td>
                            <td className="px-3 py-2 font-semibold text-ink">{row ? row.compressiveStressAtTenPercentKpa || row.compressiveStressKpa : "Save"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-3 text-sm md:grid-cols-3">
                <InfoInline label="Average length" value={thermalMeans ? `${thermalMeans.lengthMm} mm` : "Save"} />
                <InfoInline label="Average density" value={thermalMeans ? `${thermalMeans.apparentDensityKgM3} kg/m3` : "Save"} />
                <InfoInline label="Average compression" value={thermalMeans ? `${thermalMeans.compressiveStressKpa} kPa` : "Save"} />
              </div>
              <div><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={thermalInsulation?.notes} className="input mt-1" /></div>
              <div className="flex justify-end"><button className="btn-secondary">Save thermal insulation data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(thermalInsulation)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={thermalMeans ? `Thermal report data saved with density ${thermalMeans.apparentDensityKgM3} kg/m3.` : "Save worksheet data first to calculate the report values."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isMasonryUnitTest) {
    const specimens = masonryUnit?.specimens ?? [];
    const averages = masonryUnit?.averages;
    const crushed = specimens.filter((row) => typeof row.compressiveStrengthMpa === "number").length;
    // Normalisation needs both factors from BS EN 772-1. Without them the raw
    // strength still stands; it is simply not normalised, and the technician is
    // told so rather than being handed a number that silently skipped a step.
    const missingFactors =
      Boolean(masonryUnit) && (masonryUnit?.shapeFactorDelta === undefined || masonryUnit?.conditioningFactor === undefined);
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Element muraturë`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitMasonryUnit} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Element muraturë / <span className="italic font-normal">Masonry units</span></h2>
              <p className="mt-1 text-sm text-muted">
                BS EN 772-16 (përmasat), BS EN 772-13 (densiteti), BS EN 772-21 (ujëthithja) dhe BS EN 772-1 (shtypja).
                Përmasat, masa e thatë, masa e ngopur dhe forca shtypëse jepen nga ju; densiteti, ujëthithja dhe rezistenca llogariten vetë.
              </p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard || "BS EN 772-1 / -13 / -16 / -21"} readOnly /></Field>
              <Field label="Lloji i njësisë / Unit type">
                <select name="unitCategory" defaultValue={masonryUnit?.unitCategory ?? ""} className="input">
                  <option value="">—</option>
                  {MASONRY_UNIT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </Field>
              <Field label="Produkti / Product"><input name="productDescription" defaultValue={masonryUnit?.productDescription ?? sample?.sampleDescription ?? ""} className="input" /></Field>
              <Field label="Prodhuesi / Manufacturer"><input name="manufacturer" defaultValue={masonryUnit?.manufacturer ?? ""} className="input" /></Field>
              <Field label="Gjatësia e deklaruar [mm]"><input name="declaredLengthMm" type="number" step="0.1" min="0" max="1000" defaultValue={masonryUnit?.declaredLengthMm ?? ""} className="input" /></Field>
              <Field label="Gjerësia e deklaruar [mm]"><input name="declaredWidthMm" type="number" step="0.1" min="0" max="1000" defaultValue={masonryUnit?.declaredWidthMm ?? ""} className="input" /></Field>
              <Field label="Lartësia e deklaruar [mm]"><input name="declaredHeightMm" type="number" step="0.1" min="0" max="1000" defaultValue={masonryUnit?.declaredHeightMm ?? ""} className="input" /></Field>
              <Field label="Kondicionimi / Conditioning"><input name="conditioningMethod" defaultValue={masonryUnit?.conditioningMethod ?? "Mbajtur në ajër të thatë, metoda B / Air dry, method B"} className="input" placeholder="p.sh. i thatë në ajër" /></Field>
              <Field label="Përgatitja e sipërfaqes / Surface preparation"><input name="surfacePreparation" defaultValue={masonryUnit?.surfacePreparation ?? "Me bluarje / Grinding"} className="input" /></Field>
              <Field label="Orientimi i ngarkesës / Load orientation">
                <select name="loadingOrientation" defaultValue={masonryUnit?.loadingOrientation ?? "perpendicular"} className="input">
                  <option value="perpendicular">Ʇ me vrimat / ⊥ to holes</option>
                  <option value="parallel">∥ me vrimat / ∥ to holes</option>
                </select>
              </Field>
              <Field label="Temperatura e tharjes [°C]"><input name="dryingTemperatureC" type="number" step="1" min="0" max="300" defaultValue={masonryUnit?.dryingTemperatureC ?? 105} className="input" /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={masonryUnit?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={masonryUnit?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={masonryUnit?.testingLocation ?? "01/A Lab. Fiziko-Mekanik / Physical-Mechanical laboratory"} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={masonryUnit?.technicianName ?? ""} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={masonryUnit?.checkedBy ?? ""} /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={masonryUnit?.temperature ?? ""} className="input" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={masonryUnit?.humidity ?? ""} className="input" /></Field>
            </div>

            <div className="border-b border-line p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Faktorët sipas BS EN 772-1 / <span className="italic font-normal normal-case">Factors from the standard</span></h3>
              <p className="mt-1 text-xs text-muted">
                Lexoni faktorin e formës δ nga Aneksi A i BS EN 772-1 sipas gjerësisë dhe lartësisë së njësisë, dhe faktorin e kondicionimit
                sipas mënyrës së kondicionimit. Aplikacioni nuk i mban vetë këto tabela — standardi është dokument i kontrolluar.
              </p>
              <div className="mt-3 grid gap-4 md:grid-cols-3">
                <Field label="Faktori i formës δ / Shape factor"><input name="shapeFactorDelta" type="number" step="0.01" min="0.1" max="2" defaultValue={masonryUnit?.shapeFactorDelta ?? ""} className="input" /></Field>
                <Field label="Faktori i kondicionimit / Conditioning factor"><input name="conditioningFactor" type="number" step="0.01" min="0.1" max="2" defaultValue={masonryUnit?.conditioningFactor ?? ""} className="input" /></Field>
                <InfoInline
                  label="Gjerësia × lartësia mesatare"
                  value={
                    averages?.widthMm !== undefined && averages?.heightMm !== undefined
                      ? `${averages.widthMm} × ${averages.heightMm} mm`
                      : "Ruaj përmasat për ta parë"
                  }
                />
              </div>
            </div>

            <div className="p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Njësitë / <span className="italic font-normal normal-case">Units</span></h3>
              <p className="mt-1 text-xs text-muted">
                Lini bosh çdo kolonë që nuk është matur për një njësi — nuk llogaritet në mesatare. Jepni vëllimin e boshllëqeve (ose vëllimin neto), sipërfaqen e ngarkesës dhe forcën; densiteti, ujëthithja, trashësia e kombinuar dhe rezistenca llogariten vetë.
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[1900px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-2 py-2">Nr.</th>
                      <th className="px-2 py-2">L [mm]</th>
                      <th className="px-2 py-2">W [mm]</th>
                      <th className="px-2 py-2">H [mm]</th>
                      <th className="px-2 py-2">Tr. gjat. [mm]</th>
                      <th className="px-2 py-2">Tr. tërth. [mm]</th>
                      <th className="px-2 py-2">Thellësia vrimës [mm]</th>
                      <th className="px-2 py-2">Σ gjat. [mm]</th>
                      <th className="px-2 py-2">Σ tërth. [mm]</th>
                      <th className="px-2 py-2">Masa e thatë [g]</th>
                      <th className="px-2 py-2">Masa e ngopur [g]</th>
                      <th className="px-2 py-2">Vëllimi i boshllëqeve [mm³]</th>
                      <th className="px-2 py-2">Vëllimi neto [mm³]</th>
                      <th className="px-2 py-2">Sipërfaqja e ngarkesës [mm²]</th>
                      <th className="px-2 py-2">Forca [kN]</th>
                      <th className="px-2 py-2">ρ neto [kg/m³]</th>
                      <th className="px-2 py-2">ρ bruto [kg/m³]</th>
                      <th className="px-2 py-2">Ujëthithja [%]</th>
                      <th className="px-2 py-2">Komb. gjat. [%]</th>
                      <th className="px-2 py-2">Komb. tërth. [%]</th>
                      <th className="px-2 py-2">f [MPa]</th>
                      <th className="px-2 py-2">f norm. [MPa]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {MASONRY_SPECIMEN_ROWS.map((index) => {
                      const row = specimens[index - 1];
                      return (
                        <tr key={index}>
                          <td className="px-2 py-2"><input name={`masonryCode-${index}`} defaultValue={row?.specimenCode ?? String(index)} className="input w-14" /></td>
                          <td className="px-2 py-2"><input name={`masonryLength-${index}`} type="number" step="0.1" min="0" max="1000" defaultValue={row?.lengthMm ?? ""} className="input w-24" /></td>
                          <td className="px-2 py-2"><input name={`masonryWidth-${index}`} type="number" step="0.1" min="0" max="1000" defaultValue={row?.widthMm ?? ""} className="input w-24" /></td>
                          <td className="px-2 py-2"><input name={`masonryHeight-${index}`} type="number" step="0.1" min="0" max="1000" defaultValue={row?.heightMm ?? ""} className="input w-24" /></td>
                          <td className="px-2 py-2"><input name={`masonryShellLong-${index}`} type="number" step="0.1" min="0" max="1000" defaultValue={row?.shellWebLongitudinalMm ?? ""} className="input w-24" /></td>
                          <td className="px-2 py-2"><input name={`masonryShellTrans-${index}`} type="number" step="0.1" min="0" max="1000" defaultValue={row?.shellWebTransverseMm ?? ""} className="input w-24" /></td>
                          <td className="px-2 py-2"><input name={`masonryHoleDepth-${index}`} type="number" step="0.1" min="0" max="1000" defaultValue={row?.meanHoleDepthMm ?? ""} className="input w-24" /></td>
                          <td className="px-2 py-2"><input name={`masonrySumLong-${index}`} type="number" step="0.1" min="0" max="1000" defaultValue={row?.sumLongitudinalMm ?? ""} className="input w-24" /></td>
                          <td className="px-2 py-2"><input name={`masonrySumTrans-${index}`} type="number" step="0.1" min="0" max="1000" defaultValue={row?.sumTransverseMm ?? ""} className="input w-24" /></td>
                          <td className="px-2 py-2"><input name={`masonryDryMass-${index}`} type="number" step="0.1" min="0" max="100000" defaultValue={row?.dryMassG ?? ""} className="input w-28" /></td>
                          <td className="px-2 py-2"><input name={`masonrySaturatedMass-${index}`} type="number" step="0.1" min="0" max="100000" defaultValue={row?.saturatedMassG ?? ""} className="input w-28" /></td>
                          <td className="px-2 py-2"><input name={`masonryVoidVolume-${index}`} type="number" step="1" min="0" defaultValue={row?.voidVolumeMm3 ?? ""} className="input w-32" /></td>
                          <td className="px-2 py-2"><input name={`masonryNetVolume-${index}`} type="number" step="1" min="0" defaultValue={row?.netVolumeMm3 ?? ""} className="input w-32" placeholder="opsionale" /></td>
                          <td className="px-2 py-2"><input name={`masonryLoadedArea-${index}`} type="number" step="1" min="0" defaultValue={row?.loadedAreaMm2 ?? ""} className="input w-28" /></td>
                          <td className="px-2 py-2"><input name={`masonryLoad-${index}`} type="number" step="0.01" min="0" max="5000" defaultValue={row?.maximumLoadKn ?? ""} className="input w-24" /></td>
                          <td className="px-2 py-2 text-muted">{row?.netDryDensityKgM3 ?? "-"}</td>
                          <td className="px-2 py-2 text-muted">{row?.grossDryDensityKgM3 ?? "-"}</td>
                          <td className="px-2 py-2 text-muted">{row?.waterAbsorptionPercent ?? "-"}</td>
                          <td className="px-2 py-2 text-muted">{row?.combinedThicknessLongitudinalPercent ?? "-"}</td>
                          <td className="px-2 py-2 text-muted">{row?.combinedThicknessTransversePercent ?? "-"}</td>
                          <td className="px-2 py-2 text-muted">{row?.compressiveStrengthMpa ?? "-"}</td>
                          <td className="px-2 py-2 font-semibold text-ink">{row?.normalisedStrengthMpa ?? "-"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {missingFactors ? (
                <div className="mt-3 rounded-md border border-[#f0a93a] bg-brand-risk p-3 text-xs font-semibold text-ink">
                  Rezistenca e normalizuar nuk llogaritet pa faktorin e formës δ dhe faktorin e kondicionimit. Rezistenca e matur mbetet e vlefshme.
                </div>
              ) : null}

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <InfoInline
                  label="Përmasat mesatare / Mean dimensions"
                  value={
                    averages?.lengthMm !== undefined
                      ? `${averages.lengthMm} × ${averages.widthMm ?? "-"} × ${averages.heightMm ?? "-"} mm`
                      : "Ruaj për ta llogaritur"
                  }
                />
                <InfoInline
                  label="Densiteti bruto mesatar / Mean gross density"
                  value={averages?.grossDryDensityKgM3 !== undefined ? `${averages.grossDryDensityKgM3} kg/m³` : "Ruaj për ta llogaritur"}
                />
                <InfoInline
                  label="Ujëthithja mesatare / Mean absorption"
                  value={averages?.waterAbsorptionPercent !== undefined ? `${averages.waterAbsorptionPercent} %` : "Ruaj për ta llogaritur"}
                />
                <InfoInline
                  label="Rezistenca mesatare / Mean strength"
                  value={
                    averages?.compressiveStrengthMpa !== undefined
                      ? `${averages.compressiveStrengthMpa} MPa (${crushed} njësi)`
                      : "Ruaj për ta llogaritur"
                  }
                />
                <Field label="Notes"><input name="notes" defaultValue={masonryUnit?.notes ?? ""} className="input" /></Field>
              </div>
            </div>

            <div className="flex justify-end border-t border-line p-5">
              <button type="submit" className="btn-primary">Ruaj rezultatet</button>
            </div>
          </fieldset></form>
          <TestActionsSidebar
            sampleId={sample?.id}
            ready={Boolean(masonryUnit)}
            activeTest={activeTest}
            reportId={report?.id}
            complete={complete}
            generateReport={generateReport}
            message={
              averages?.normalisedStrengthMpa !== undefined
                ? `Rezistenca e normalizuar ${averages.normalisedStrengthMpa} MPa nga ${crushed} njësi.`
                : averages?.compressiveStrengthMpa !== undefined
                  ? `Rezistenca ${averages.compressiveStrengthMpa} MPa nga ${crushed} njësi, pa normalizim.`
                  : "Ruani matjet për të llogaritur rezultatet."
            }
            canEdit={canEditWorksheet}
            canGenerateReport={canGenerateReport}
            canReview={canReviewTest}
            reviewPending={isAwaitingTechnicalReview}
            approveTest={approveTechnicalResult}
            rejectTest={rejectTechnicalResult}
            technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName}
          />
        </div>
      </>
    );
  }

  if (isPavingElementTest && pavingKind) {
    const isKerb = pavingKind === "kerb";
    const averages = pavingElement?.averages;
    const bentCount = (pavingElement?.bending ?? []).filter((row) => typeof row.bendingStrengthMpa === "number").length;
    // The cross-check is the app's own calculation from the parameters the
    // worksheet collects. It never reaches the report; it is here so a slip in
    // the hand calculation is caught before the report is drawn.
    const disagreeing = (pavingElement?.bending ?? []).filter((row) => pavingStrengthDisagrees(row.bendingStrengthMpa, row.crossCheckMpa)).length;
    const sharedLook = pavingElement?.appearance?.[0];
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${isKerb ? "Bordurë betoni" : "Pllakë betoni"}`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitPavingElement} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Fletë pune</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">
                {isKerb ? "Bordurë betoni" : "Pllakë betoni"} / <span className="italic font-normal">{isKerb ? "Concrete kerb units" : "Concrete paving flags"}</span>
              </h2>
              <p className="mt-1 text-sm text-muted">
                {isKerb
                  ? "SL-FP-ET-BB-7.5.1.1 (rezistenca në përkulje) dhe SL-FP-ET-BB-7.5.1.2 (dimensionet dhe absorbimi), sipas BS EN 1340:2003."
                  : "SL-FP-ET-PB-7.5.1.1 (rezistenca në përkulje) dhe SL-FP-ET-PB-7.5.1.2 (dimensionet dhe absorbimi), sipas BS EN 1339:2003."}
                {" "}Të dyja fletët plotësohen këtu dhe nxjerrin një raport të vetëm.
              </p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard || (isKerb ? "BS EN 1340:2003" : "BS EN 1339:2003")} readOnly /></Field>
              <Field label="Produkti / Product"><input name="productDescription" defaultValue={pavingElement?.productDescription ?? sample?.sampleDescription ?? ""} className="input" /></Field>
              <Field label="Prodhuesi / Manufacturer"><input name="manufacturer" defaultValue={pavingElement?.manufacturer ?? ""} className="input" /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={pavingElement?.testingLocation ?? "01/A (Lab. Fiziko-Mekanik / Physical-Mechanical laboratory)"} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={pavingElement?.technicianName ?? ""} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={pavingElement?.checkedBy ?? ""} /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={pavingElement?.temperature ?? ""} className="input" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={pavingElement?.humidity ?? ""} className="input" /></Field>
            </div>

            {/* --- Worksheet 1: bending strength, up to eight specimens --- */}
            <div className="border-b border-line p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">
                Rezistenca në përkulje / <span className="italic font-normal normal-case">Bending strength</span>
                <span className="ml-2 font-normal normal-case text-muted">{isKerb ? "SL-FP-ET-BB-7.5.1.1" : "SL-FP-ET-PB-7.5.1.1"}</span>
              </h3>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <Field label="Data e fillimit të testimit"><input name="testStartDate" type="date" defaultValue={pavingElement?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
                <Field label="Data e mbarimit të testimit"><input name="testEndDate" type="date" defaultValue={pavingElement?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              </div>
              <p className="mt-3 text-xs text-muted">
                Rezistenca në përkulje (T) shkruhet nga ju, pikërisht si në fletën e kontrolluar — formula nuk është në fletë.
                Kolona e fundit është vetëm kontroll i llogaritur nga aplikacioni{" "}
                {isKerb ? "(T = P·L·y / l)" : "(T = 1.5·P·L / (b·t²))"} dhe nuk shkon në raport.
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[1100px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-2 py-2">Nr.</th>
                      <th className="px-2 py-2">Kodi i kampionit</th>
                      <th className="px-2 py-2">L — distanca midis suporteve [mm]</th>
                      <th className="px-2 py-2">{isKerb ? "l — momenti i dytë i sipërfaqes [mm⁴]" : "b — gjerësia e sipërfaqes që testohet [mm]"}</th>
                      <th className="px-2 py-2">{isKerb ? "y — qendra deri në ekstrem (gjerësia) [mm]" : "t — lartësia e sipërfaqes që testohet [mm]"}</th>
                      <th className="px-2 py-2">P — ngarkesa në thyerje [N]</th>
                      <th className="px-2 py-2">T — rezistenca [MPa]</th>
                      <th className="px-2 py-2">Kontroll [MPa]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {PAVING_BENDING_ROWS.map((index) => {
                      const row = pavingElement?.bending[index - 1];
                      const mismatch = pavingStrengthDisagrees(row?.bendingStrengthMpa, row?.crossCheckMpa);
                      return (
                        <tr key={index}>
                          <td className="px-2 py-2 font-semibold text-ink">{index}</td>
                          <td className="px-2 py-2"><input name={`pavBendCode-${index}`} defaultValue={row?.specimenCode ?? `${sample?.sampleCode ?? "Kampioni"}/${index}`} className="input min-w-32" /></td>
                          <td className="px-2 py-2"><input name={`pavBendSpan-${index}`} type="number" step="0.1" min="0" defaultValue={row?.spanMm ?? ""} className="input min-w-24" /></td>
                          <td className="px-2 py-2"><input name={`pavBendSection-${index}`} type="number" step="0.01" min="0" defaultValue={row?.sectionMm ?? ""} className="input min-w-28" /></td>
                          <td className="px-2 py-2"><input name={`pavBendFibre-${index}`} type="number" step="0.1" min="0" defaultValue={row?.extremeFibreMm ?? ""} className="input min-w-24" /></td>
                          <td className="px-2 py-2"><input name={`pavBendLoad-${index}`} type="number" step="1" min="0" defaultValue={row?.breakingLoadN ?? ""} className="input min-w-28" /></td>
                          <td className="px-2 py-2"><input name={`pavBendStrength-${index}`} type="number" step="0.01" min="0" defaultValue={row?.bendingStrengthMpa ?? ""} className="input min-w-24" /></td>
                          <td className={`px-2 py-2 font-semibold ${mismatch ? "text-brand-late" : "text-muted"}`}>
                            {row?.crossCheckMpa ?? "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {disagreeing ? (
                <div className="mt-3 rounded-md border border-[#f0a93a] bg-brand-risk p-3 text-xs font-semibold text-ink">
                  {disagreeing === 1 ? "Një kampion ka" : `${disagreeing} kampione kanë`} rezistencë të shkruar që ndryshon më shumë
                  se 2 % nga kontrolli i llogaritur. Kontrolloni llogaritjen ose parametrat përpara se të nxirrni raportin.
                </div>
              ) : null}
            </div>

            {/* --- Worksheet 2: dimensions and water absorption, three specimens --- */}
            <div className="border-b border-line p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">
                Dimensionet dhe absorbimi i ujit / <span className="italic font-normal normal-case">Dimensions and water absorption</span>
                <span className="ml-2 font-normal normal-case text-muted">{isKerb ? "SL-FP-ET-BB-7.5.1.2" : "SL-FP-ET-PB-7.5.1.2"}</span>
              </h3>
              <div className="mt-3 grid gap-4 md:grid-cols-4">
                <Field label="Dimensionet — fillimi"><input name="dimensionStartDate" type="date" defaultValue={pavingElement?.dimensionStartDate ?? ""} className="input" /></Field>
                <Field label="Dimensionet — mbarimi"><input name="dimensionEndDate" type="date" defaultValue={pavingElement?.dimensionEndDate ?? ""} className="input" /></Field>
                <Field label="Absorbimi — fillimi"><input name="absorptionStartDate" type="date" defaultValue={pavingElement?.absorptionStartDate ?? ""} className="input" /></Field>
                <Field label="Absorbimi — mbarimi"><input name="absorptionEndDate" type="date" defaultValue={pavingElement?.absorptionEndDate ?? ""} className="input" /></Field>
              </div>
              <p className="mt-3 text-xs text-muted">
                M1 është pesha pas zhytjes në ujë 20 ± 5 °C deri në masë konstante, M2 pesha pas tharjes në 105 ± 5 °C. Absorbimi
                Wa = (M1 − M2) / M2 × 100 llogaritet vetë.
                {isKerb
                  ? ""
                  : " Gjatësia e diagonaleve (d) raportohet në SL-RA-ET-7.8/1.3 por fleta e kontrolluar nuk ka rresht për të — regjistrohet këtu."}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[1100px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-2 py-2">Nr.</th>
                      <th className="px-2 py-2">Kodi i kampionit</th>
                      <th className="px-2 py-2">a — gjatësia [mm]</th>
                      <th className="px-2 py-2">{isKerb ? "b — trashësia (W në raport) [mm]" : "b — gjerësia [mm]"}</th>
                      <th className="px-2 py-2">{isKerb ? "h — lartësia [mm]" : "t — trashësia [mm]"}</th>
                      {isKerb ? null : <th className="px-2 py-2">d — diagonalet [mm]</th>}
                      <th className="px-2 py-2">w — pesha [kg]</th>
                      <th className="px-2 py-2">M1 [g]</th>
                      <th className="px-2 py-2">M2 [g]</th>
                      <th className="px-2 py-2">Wa [%]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {PAVING_DIMENSION_ROWS.map((index) => {
                      const row = pavingElement?.dimensions[index - 1];
                      return (
                        <tr key={index}>
                          <td className="px-2 py-2 font-semibold text-ink">{index}</td>
                          <td className="px-2 py-2"><input name={`pavDimCode-${index}`} defaultValue={row?.specimenCode ?? `${sample?.sampleCode ?? "Kampioni"}/${index}`} className="input min-w-32" /></td>
                          <td className="px-2 py-2"><input name={`pavDimLength-${index}`} type="number" step="0.1" min="0" defaultValue={row?.lengthMm ?? ""} className="input min-w-24" /></td>
                          <td className="px-2 py-2"><input name={`pavDimWidth-${index}`} type="number" step="0.1" min="0" defaultValue={row?.widthMm ?? ""} className="input min-w-24" /></td>
                          <td className="px-2 py-2"><input name={`pavDimHeight-${index}`} type="number" step="0.1" min="0" defaultValue={row?.heightMm ?? ""} className="input min-w-24" /></td>
                          {isKerb ? null : (
                            <td className="px-2 py-2"><input name={`pavDimDiagonal-${index}`} type="number" step="0.1" min="0" defaultValue={row?.diagonalMm ?? ""} className="input min-w-24" /></td>
                          )}
                          <td className="px-2 py-2"><input name={`pavDimMass-${index}`} type="number" step="0.001" min="0" defaultValue={row?.massKg ?? ""} className="input min-w-24" /></td>
                          <td className="px-2 py-2"><input name={`pavDimM1-${index}`} type="number" step="0.1" min="0" defaultValue={row?.saturatedMassG ?? ""} className="input min-w-24" /></td>
                          <td className="px-2 py-2"><input name={`pavDimM2-${index}`} type="number" step="0.1" min="0" defaultValue={row?.dryMassG ?? ""} className="input min-w-24" /></td>
                          <td className="px-2 py-2 font-semibold text-ink">{row?.waterAbsorptionPercent ?? "Ruaj"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* --- The visual judgements the report carries for all eight elements --- */}
            <div className="border-b border-line p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">
                Vlerësimi pamor / <span className="italic font-normal normal-case">Visual assessment</span>
              </h3>
              <p className="mt-1 text-xs text-muted">
                Raporti mban aparencën, uniformitetin e sipërfaqes dhe ngjyrën për secilin element. Zakonisht janë të njëjta për të
                gjithë, ndaj shkruani vlerat e përbashkëta këtu; hapni listën vetëm kur një element ndryshon.
              </p>
              <div className="mt-3 grid gap-4 md:grid-cols-3">
                <Field label="Aparenca / Aparence"><input name="appearanceAll" defaultValue={sharedLook?.appearance ?? ""} className="input" placeholder="p.sh. E rregullt / Regular" /></Field>
                <Field label="Uniformiteti i sipërfaqes / Texture"><input name="textureAll" defaultValue={sharedLook?.texture ?? ""} className="input" placeholder="p.sh. Uniform / Uniform" /></Field>
                <Field label="Ngjyra / Colour"><input name="colourAll" defaultValue={sharedLook?.colour ?? ""} className="input" placeholder="p.sh. Gri / Grey" /></Field>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium text-lab-burgundy">Vlera të veçanta për element</summary>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="table-head">
                      <tr>
                        <th className="px-2 py-2">Nr.</th>
                        <th className="px-2 py-2">Aparenca</th>
                        <th className="px-2 py-2">Uniformiteti</th>
                        <th className="px-2 py-2">Ngjyra</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {PAVING_BENDING_ROWS.map((index) => {
                        const row = pavingElement?.appearance[index - 1];
                        return (
                          <tr key={index}>
                            <td className="px-2 py-2 font-semibold text-ink">{index}</td>
                            <td className="px-2 py-2"><input name={`pavLook-${index}`} defaultValue={row?.appearance ?? ""} className="input min-w-32" placeholder="si të përbashkëta" /></td>
                            <td className="px-2 py-2"><input name={`pavTexture-${index}`} defaultValue={row?.texture ?? ""} className="input min-w-32" placeholder="si të përbashkëta" /></td>
                            <td className="px-2 py-2"><input name={`pavColour-${index}`} defaultValue={row?.colour ?? ""} className="input min-w-32" placeholder="si të përbashkëta" /></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>

            <div className="p-5">
              <div className="grid gap-4 md:grid-cols-2">
                <InfoInline
                  label={isKerb ? "Përmasat mesatare / Mean dimensions" : "Diagonalet / trashësia mesatare"}
                  value={
                    isKerb
                      ? averages?.lengthMm !== undefined
                        ? `${averages.lengthMm} × ${averages.widthMm ?? "-"} × ${averages.heightMm ?? "-"} mm`
                        : "Ruaj për ta llogaritur"
                      : averages?.diagonalMm !== undefined || averages?.heightMm !== undefined
                        ? `d ${averages?.diagonalMm ?? "-"} mm · t ${averages?.heightMm ?? "-"} mm`
                        : "Ruaj për ta llogaritur"
                  }
                />
                <InfoInline
                  label="Absorbimi mesatar / Mean absorption"
                  value={averages?.waterAbsorptionPercent !== undefined ? `${averages.waterAbsorptionPercent} %` : "Ruaj për ta llogaritur"}
                />
                <InfoInline
                  label="Ngarkesa mesatare / Mean load"
                  value={averages?.breakingLoadN !== undefined ? `${averages.breakingLoadN} N` : "Ruaj për ta llogaritur"}
                />
                <InfoInline
                  label="Rezistenca mesatare / Mean strength"
                  value={averages?.bendingStrengthMpa !== undefined ? `${averages.bendingStrengthMpa} MPa (${bentCount} elementë)` : "Ruaj për ta llogaritur"}
                />
              </div>
              <div className="mt-4"><label className="text-sm font-medium text-ink">Shënime / Notes</label><textarea name="notes" rows={3} defaultValue={pavingElement?.notes ?? ""} className="input mt-1" /></div>
            </div>

            <div className="flex justify-end border-t border-line p-5">
              <button type="submit" className="btn-primary">Ruaj rezultatet</button>
            </div>
          </fieldset></form>
          <TestActionsSidebar
            sampleId={sample?.id}
            ready={Boolean(pavingElement)}
            activeTest={activeTest}
            reportId={report?.id}
            complete={complete}
            generateReport={generateReport}
            message={
              averages?.bendingStrengthMpa !== undefined
                ? `Rezistenca mesatare ${averages.bendingStrengthMpa} MPa nga ${bentCount} elementë.`
                : "Ruani matjet e dy fletëve për të llogaritur rezultatet."
            }
            canEdit={canEditWorksheet}
            canGenerateReport={canGenerateReport}
            canReview={canReviewTest}
            reviewPending={isAwaitingTechnicalReview}
            approveTest={approveTechnicalResult}
            rejectTest={rejectTechnicalResult}
            technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName}
          />
        </div>
      </>
    );
  }

  if (isSclerometerTest) {
    const scl = sclerometer;
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Sklerometër`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitSclerometer} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Fletë pune</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Sklerometër / <span className="italic font-normal">Rebound hammer</span></h2>
              <p className="mt-1 text-sm text-muted">
                SL-RA-PJ-7.8/1.3. Goditjet regjistrohen këtu dhe raporti jep numrin e tyre dhe leximin mesatar.
                Rezistenca Rck lexohet nga kurba e çekiçit dhe shkruhet bashkë me gabimin mesatar; Rmax dhe Rmin llogariten.
              </p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Numri i regjistrit"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Standardi i aplikuar"><input className="input bg-lab-porcelain" value={activeTest.standard || "BS EN 12504-2:2021"} readOnly /></Field>
              <Field label="Vendi i testimit"><input name="testingLocation" defaultValue={scl?.testingLocation ?? "Në terren / In-situ"} className="input" /></Field>
              <Field label="Data e marrjes së porosisë"><input name="orderDate" type="date" defaultValue={scl?.orderDate ?? ""} className="input" /></Field>
              <Field label="2. Data e testimit — fillimi"><input name="testStartDate" type="date" defaultValue={scl?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="2. Data e testimit — mbarimi"><input name="testEndDate" type="date" defaultValue={scl?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Çekiçi / Instrument"><input name="instrumentModel" defaultValue={scl?.instrumentModel ?? ""} className="input" /></Field>
              <Field label="Seria / Serial"><input name="instrumentSerial" defaultValue={scl?.instrumentSerial ?? ""} className="input" /></Field>
              <Field label="Tekniku"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={scl?.technicianName ?? ""} /></Field>
              <Field label="Kontrolluar nga"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={scl?.checkedBy ?? ""} /></Field>
              <Field label="Temperatura"><input name="temperature" defaultValue={scl?.temperature ?? ""} className="input" /></Field>
              <Field label="Lagështia"><input name="humidity" defaultValue={scl?.humidity ?? ""} className="input" /></Field>
            </div>

            <div className="border-b border-line p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Elementet / <span className="italic font-normal normal-case">Elements</span></h3>
                  <p className="mt-1 text-xs text-muted">
                    Çdo element merr një raport më vete (SL-RA-PJ-7.8/1.3). Kur gjenerohen, do të dalin {sclerometerElementCount} raporte.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary px-3"
                    onClick={() => setSclerometerElementCount((count) => Math.max(1, count - 1))}
                    disabled={!canEditWorksheet || sclerometerElementCount <= 1}
                  >
                    Hiq të fundit
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-3"
                    onClick={() => setSclerometerElementCount((count) => count + 1)}
                    disabled={!canEditWorksheet}
                  >
                    Shto element
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-4">
                {Array.from({ length: sclerometerElementCount }, (_, index) => {
                  const el = scl?.elements?.[index];
                  return (
                    <div key={index} className="rounded-lg border border-line p-4">
                      <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-lab-burgundy">
                        Elementi {index + 1} / Element {index + 1}
                      </div>
                      <div className="grid gap-3 md:grid-cols-5">
                        <Field label="Elementi / Element"><input name={`sclEl-${index}-element`} defaultValue={el?.element ?? ""} className="input" placeholder="p.sh. K9 AKSI E, OBJEKTI B3/1" /></Field>
                        <Field label="Kuota / Quote"><input name={`sclEl-${index}-quote`} defaultValue={el?.quote ?? ""} className="input" placeholder="p.sh. +21.94" /></Field>
                        <Field label="1. Data e betonimit"><input name={`sclEl-${index}-castingDate`} type="date" defaultValue={el?.castingDate ?? ""} className="input" /></Field>
                        <Field label="3. Koha e maturimit [ditë]"><input name={`sclEl-${index}-concreteAge`} defaultValue={el?.concreteAge ?? ""} className="input" placeholder="p.sh. >28" /></Field>
                        <Field label="4. Kendi i goditjes (α)">
                          <select name={`sclEl-${index}-impactAngle`} defaultValue={el?.impactAngle ?? "0°"} className="input">
                            {SCLEROMETER_ANGLES.map((angle) => (
                              <option key={angle} value={angle}>{angle}</option>
                            ))}
                          </select>
                        </Field>
                      </div>

                      <div className="mt-3">
                        <div className="text-xs font-medium text-muted">
                          Goditjet e sklerometrit / <span className="italic">Hammer rebound</span> — lini bosh çdo goditje që nuk është kryer.
                        </div>
                        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8 md:grid-cols-16">
                          {SCLEROMETER_READING_SLOTS.map((slot) => (
                            <input
                              key={slot}
                              name={`sclEl-${index}-R-${slot}`}
                              type="number"
                              step="0.1"
                              min="0"
                              max="100"
                              defaultValue={el?.readings?.[slot - 1] ?? ""}
                              className="input px-1 text-center"
                              aria-label={`Elementi ${index + 1} goditja ${slot}`}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="mt-3 grid gap-3 md:grid-cols-6">
                        <Field label="7. Rck [MPa]"><input name={`sclEl-${index}-rck`} type="number" step="0.1" min="0" max="150" defaultValue={el?.cubeStrengthRck ?? ""} className="input" /></Field>
                        <Field label="8. Gabimi ∆ [MPa]"><input name={`sclEl-${index}-meanError`} type="number" step="0.01" min="0" max="50" defaultValue={el?.meanError ?? ""} className="input" /></Field>
                        <InfoInline label="5. Goditjet" value={el?.reboundCount !== undefined ? String(el.reboundCount) : "—"} />
                        <InfoInline label="6. Mesatar (R)" value={el?.averageRebound !== undefined ? String(el.averageRebound) : "—"} />
                        <InfoInline label="9. Rmax" value={el?.strengthMax !== undefined ? `${el.strengthMax} MPa` : "—"} />
                        <InfoInline label="10. Rmin" value={el?.strengthMin !== undefined ? `${el.strengthMin} MPa` : "—"} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-5">
              <Field label="Shënime"><input name="notes" defaultValue={scl?.notes ?? ""} className="input" /></Field>
            </div>

            <div className="flex justify-end border-t border-line p-5">
              <button type="submit" className="btn-primary">Ruaj rezultatet</button>
            </div>
          </fieldset></form>
          <TestActionsSidebar
            sampleId={sample?.id}
            ready={Boolean(scl?.elements?.length)}
            activeTest={activeTest}
            reportId={report?.id}
            complete={complete}
            generateReport={generateReport}
            message={
              scl?.elements?.length
                ? `${scl.elements.length} element të ruajtur — gjenerimi do të nxjerrë ${scl.elements.length} raporte.`
                : "Shtoni dhe ruani elementet për të gjeneruar raportet."
            }
            canEdit={canEditWorksheet}
            canGenerateReport={canGenerateReport}
            canReview={canReviewTest}
            reviewPending={isAwaitingTechnicalReview}
            approveTest={approveTechnicalResult}
            rejectTest={rejectTechnicalResult}
            technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName}
          />
        </div>
      </>
    );
  }

  if (isStaticPlateTest) {
    const sp = staticPlate;
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Pjastra statike`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitStaticPlate} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Fletë pune</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Moduli i deformimit — Pjastra statike / <span className="italic font-normal">Static plate</span></h2>
              <p className="mt-1 text-sm text-muted">
                SL-RA-GJ-7.8/1.6, CNR B.U. 146 (pjastra Ø300 mm). Çdo pikë testimi merr një raport më vete me 3 lexime
                për hap ngarkimi. Forca, ulja mesatare dhe moduli Me llogariten automatikisht; intervali i Me varet nga lloji i shtresës.
              </p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Numri i regjistrit"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Standardi i aplikuar"><input name="standard" defaultValue={sp?.standard ?? activeTest.standard ?? "CNR B.U. 146"} className="input" /></Field>
              <Field label="Vendi i testimit"><input name="testingLocation" defaultValue={sp?.testingLocation ?? "Në terren / In Field"} className="input" /></Field>
              <Field label="Data e marrjes së porosisë"><input name="orderDate" type="date" defaultValue={sp?.orderDate ?? ""} className="input" /></Field>
              <Field label="Data e testimit — fillimi"><input name="testStartDate" type="date" defaultValue={sp?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Data e testimit — mbarimi"><input name="testEndDate" type="date" defaultValue={sp?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Shtresa (e përgjithshme)"><input name="layer" defaultValue={sp?.layer ?? ""} className="input" placeholder="p.sh. Nënbazament" /></Field>
              <Field label="Pajisja / Instrument"><input name="instrumentModel" defaultValue={sp?.instrumentModel ?? ""} className="input" /></Field>
              <Field label="Seria / Serial"><input name="instrumentSerial" defaultValue={sp?.instrumentSerial ?? ""} className="input" /></Field>
              <Field label="Tekniku"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={sp?.technicianName ?? ""} /></Field>
              <Field label="Kontrolluar nga"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={sp?.checkedBy ?? ""} /></Field>
              <Field label="Temperatura"><input name="temperature" defaultValue={sp?.temperature ?? ""} className="input" /></Field>
              <Field label="Lagështia"><input name="humidity" defaultValue={sp?.humidity ?? ""} className="input" /></Field>
            </div>

            <div className="border-b border-line p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Pikat e testimit / <span className="italic font-normal normal-case">Test points</span></h3>
                  <p className="mt-1 text-xs text-muted">
                    Çdo pikë merr një raport më vete (SL-RA-GJ-7.8/1.6). Kur gjenerohen, do të dalin {staticPlatePointCount} raporte.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary px-3"
                    onClick={() => setStaticPlatePointCount((count) => Math.max(1, count - 1))}
                    disabled={!canEditWorksheet || staticPlatePointCount <= 1}
                  >
                    Hiq të fundit
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-3"
                    onClick={() => setStaticPlatePointCount((count) => count + 1)}
                    disabled={!canEditWorksheet}
                  >
                    Shto pikë
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-5">
                {Array.from({ length: staticPlatePointCount }, (_, index) => {
                  const point = sp?.points?.[index];
                  return (
                    <div key={index} className="rounded-lg border border-line p-4">
                      <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-lab-burgundy">
                        Pika {index + 1} / Point {index + 1}
                      </div>
                      <div className="grid gap-3 md:grid-cols-3">
                        <Field label="Emërtimi i pikës / Point"><input name={`sp-${index}-label`} defaultValue={point?.pointLabel ?? ""} className="input" placeholder={`p.sh. Pika ${index + 1}`} /></Field>
                        <Field label="Shtresa / Layer"><input name={`sp-${index}-layer`} defaultValue={point?.layer ?? ""} className="input" placeholder="p.sh. Nënbazament" /></Field>
                        <Field label="Lloji i shtresës (intervali i Me)">
                          <select name={`sp-${index}-layerType`} defaultValue={point?.layerType ?? "subbase"} className="input">
                            {STATIC_PLATE_LAYER_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </Field>
                      </div>

                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="text-muted">
                              <th className="border-b border-line px-2 py-1 text-left font-medium">Presioni σ [MN/m²]</th>
                              <th className="border-b border-line px-2 py-1 text-center font-medium">Lexim 1</th>
                              <th className="border-b border-line px-2 py-1 text-center font-medium">Lexim 2</th>
                              <th className="border-b border-line px-2 py-1 text-center font-medium">Lexim 3</th>
                              <th className="border-b border-line px-2 py-1 text-center font-medium">Forca F [kN]</th>
                              <th className="border-b border-line px-2 py-1 text-center font-medium">Ulja mes. [mm]</th>
                              <th className="border-b border-line px-2 py-1 text-center font-medium">Sc progr. [mm]</th>
                            </tr>
                          </thead>
                          <tbody>
                            {STATIC_PLATE_PRESSURES.map((pressure, rowIndex) => {
                              const row = point?.rows?.[rowIndex];
                              return (
                                <tr key={rowIndex}>
                                  <td className="border-b border-line px-1 py-1">
                                    <input
                                      name={`sp-${index}-p-${rowIndex}`}
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      defaultValue={row?.pressureMpa ?? pressure}
                                      className="input h-8 px-1 text-center"
                                      aria-label={`Pika ${index + 1} presioni ${rowIndex + 1}`}
                                    />
                                  </td>
                                  <td className="border-b border-line px-1 py-1">
                                    <input name={`sp-${index}-r1-${rowIndex}`} type="number" step="0.01" defaultValue={row?.reading1 ?? ""} className="input h-8 px-1 text-center" aria-label={`Pika ${index + 1} lexim 1 hapi ${rowIndex + 1}`} />
                                  </td>
                                  <td className="border-b border-line px-1 py-1">
                                    <input name={`sp-${index}-r2-${rowIndex}`} type="number" step="0.01" defaultValue={row?.reading2 ?? ""} className="input h-8 px-1 text-center" aria-label={`Pika ${index + 1} lexim 2 hapi ${rowIndex + 1}`} />
                                  </td>
                                  <td className="border-b border-line px-1 py-1">
                                    <input name={`sp-${index}-r3-${rowIndex}`} type="number" step="0.01" defaultValue={row?.reading3 ?? ""} className="input h-8 px-1 text-center" aria-label={`Pika ${index + 1} lexim 3 hapi ${rowIndex + 1}`} />
                                  </td>
                                  <td className="border-b border-line px-2 py-1 text-center text-muted">{row?.forceKn ?? "—"}</td>
                                  <td className="border-b border-line px-2 py-1 text-center text-muted">{row?.averageSettlement ?? "—"}</td>
                                  <td className="border-b border-line px-2 py-1 text-center font-semibold text-ink">{row?.progressiveSettlement ?? "—"}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="mt-3 grid gap-3 md:grid-cols-4">
                        <Field label="Pasiguria U [MPa]"><input name={`sp-${index}-u`} type="number" step="0.01" min="0" defaultValue={point?.uncertaintyMpa ?? 1.5} className="input" /></Field>
                        <InfoInline label="S (poshtë)" value={point?.settlementLow !== undefined ? `${point.settlementLow} mm` : "—"} />
                        <InfoInline label="S (lart)" value={point?.settlementHigh !== undefined ? `${point.settlementHigh} mm` : "—"} />
                        <InfoInline label="Me" value={point?.modulusMpa !== undefined ? `${point.modulusMpa} MPa` : "—"} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-5">
              <Field label="Shënime"><input name="notes" defaultValue={sp?.notes ?? ""} className="input" /></Field>
            </div>

            <div className="flex justify-end border-t border-line p-5">
              <button type="submit" className="btn-primary">Ruaj rezultatet</button>
            </div>
          </fieldset></form>
          <TestActionsSidebar
            sampleId={sample?.id}
            ready={Boolean(sp?.points?.length)}
            activeTest={activeTest}
            reportId={report?.id}
            complete={complete}
            generateReport={generateReport}
            message={
              sp?.points?.length
                ? `${sp.points.length} pikë të ruajtura — gjenerimi do të nxjerrë ${sp.points.length} raporte.`
                : "Shtoni dhe ruani pikat për të gjeneruar raportet."
            }
            canEdit={canEditWorksheet}
            canGenerateReport={canGenerateReport}
            canReview={canReviewTest}
            reviewPending={isAwaitingTechnicalReview}
            approveTest={approveTechnicalResult}
            rejectTest={rejectTechnicalResult}
            technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName}
          />
        </div>
      </>
    );
  }

  if (isDynamicPlateTest) {
    const dp = dynamicPlate;
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Pjastra dinamike`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitDynamicPlate} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Fletë pune</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Moduli i deformimit — Pjastra dinamike / <span className="italic font-normal">Dynamic plate</span></h2>
              <p className="mt-1 text-sm text-muted">
                SL-RA-GJ-7.8/1.7, TP BF-StB Pjesa B 8.3 (pjastra Ø300 mm). Çdo pikë testimi merr një raport më vete me 3 rënie
                matëse. Uljat, shpejtësitë dhe raporti Sc/v mesataren e llogaritin automatikisht; moduli Evd lexohet nga pajisja.
              </p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Numri i regjistrit"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Standardi i aplikuar"><input name="standard" defaultValue={dp?.standard ?? activeTest.standard ?? "TP BF-StB Pjesa B 8.3"} className="input" /></Field>
              <Field label="Vendi i testimit"><input name="testingLocation" defaultValue={dp?.testingLocation ?? "Në terren / In Field"} className="input" /></Field>
              <Field label="Data e marrjes së porosisë"><input name="orderDate" type="date" defaultValue={dp?.orderDate ?? ""} className="input" /></Field>
              <Field label="Data e testimit — fillimi"><input name="testStartDate" type="date" defaultValue={dp?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Data e testimit — mbarimi"><input name="testEndDate" type="date" defaultValue={dp?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Shtresa (e përgjithshme)"><input name="layer" defaultValue={dp?.layer ?? ""} className="input" placeholder="p.sh. Çakull" /></Field>
              <Field label="Pajisja / Instrument"><input name="instrumentModel" defaultValue={dp?.instrumentModel ?? ""} className="input" /></Field>
              <Field label="Seria / Serial"><input name="instrumentSerial" defaultValue={dp?.instrumentSerial ?? ""} className="input" /></Field>
              <Field label="Tekniku"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={dp?.technicianName ?? ""} /></Field>
              <Field label="Kontrolluar nga"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={dp?.checkedBy ?? ""} /></Field>
              <Field label="Temperatura"><input name="temperature" defaultValue={dp?.temperature ?? ""} className="input" /></Field>
              <Field label="Lagështia"><input name="humidity" defaultValue={dp?.humidity ?? ""} className="input" /></Field>
            </div>

            <div className="border-b border-line p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Pikat e testimit / <span className="italic font-normal normal-case">Test points</span></h3>
                  <p className="mt-1 text-xs text-muted">
                    Çdo pikë merr një raport më vete (SL-RA-GJ-7.8/1.7). Kur gjenerohen, do të dalin {dynamicPlatePointCount} raporte.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary px-3"
                    onClick={() => setDynamicPlatePointCount((count) => Math.max(1, count - 1))}
                    disabled={!canEditWorksheet || dynamicPlatePointCount <= 1}
                  >
                    Hiq të fundit
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-3"
                    onClick={() => setDynamicPlatePointCount((count) => count + 1)}
                    disabled={!canEditWorksheet}
                  >
                    Shto pikë
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-5">
                {Array.from({ length: dynamicPlatePointCount }, (_, index) => {
                  const point = dp?.points?.[index];
                  return (
                    <div key={index} className="rounded-lg border border-line p-4">
                      <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-lab-burgundy">
                        Pika {index + 1} / Point {index + 1}
                      </div>
                      <div className="grid gap-3 md:grid-cols-3">
                        <Field label="Emërtimi i pikës / Point"><input name={`dp-${index}-label`} defaultValue={point?.pointLabel ?? ""} className="input" placeholder={`p.sh. Pika ${index + 1}`} /></Field>
                        <Field label="Shtresa / Layer"><input name={`dp-${index}-layer`} defaultValue={point?.layer ?? ""} className="input" placeholder="p.sh. Çakull" /></Field>
                        <Field label="Moduli Evd [MN/m²] (nga pajisja)"><input name={`dp-${index}-evd`} type="number" step="0.1" min="0" defaultValue={point?.modulusEvd ?? ""} className="input" /></Field>
                      </div>

                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="text-muted">
                              <th className="border-b border-line px-2 py-1 text-left font-medium">Rënia / Drop</th>
                              <th className="border-b border-line px-2 py-1 text-center font-medium">Ulja Sc [mm]</th>
                              <th className="border-b border-line px-2 py-1 text-center font-medium">Shpejtësia v [mm/s]</th>
                              <th className="border-b border-line px-2 py-1 text-center font-medium">Sc/v [ms]</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Array.from({ length: DYNAMIC_PLATE_DROPS }, (_, dropIndex) => {
                              const drop = point?.drops?.[dropIndex];
                              return (
                                <tr key={dropIndex}>
                                  <td className="border-b border-line px-2 py-1 text-muted">{dropIndex + 1}</td>
                                  <td className="border-b border-line px-1 py-1">
                                    <input name={`dp-${index}-s-${dropIndex}`} type="number" step="0.001" min="0" defaultValue={drop?.settlementMm ?? ""} className="input h-8 px-1 text-center" aria-label={`Pika ${index + 1} ulja rënia ${dropIndex + 1}`} />
                                  </td>
                                  <td className="border-b border-line px-1 py-1">
                                    <input name={`dp-${index}-v-${dropIndex}`} type="number" step="0.1" min="0" defaultValue={drop?.velocityMmS ?? ""} className="input h-8 px-1 text-center" aria-label={`Pika ${index + 1} shpejtësia rënia ${dropIndex + 1}`} />
                                  </td>
                                  <td className="border-b border-line px-2 py-1 text-center text-muted">{drop?.ratioMs ?? "—"}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="mt-3 grid gap-3 md:grid-cols-4">
                        <InfoInline label="Ulja mes." value={point?.averageSettlement !== undefined ? `${point.averageSettlement} mm` : "—"} />
                        <InfoInline label="Shpejtësia mes." value={point?.averageVelocity !== undefined ? `${point.averageVelocity} mm/s` : "—"} />
                        <InfoInline label="Sc/v mes." value={point?.averageRatioMs !== undefined ? `${point.averageRatioMs} ms` : "—"} />
                        <InfoInline label="Evd" value={point?.modulusEvd !== undefined ? `${point.modulusEvd} MN/m²` : "—"} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-5">
              <Field label="Shënime"><input name="notes" defaultValue={dp?.notes ?? ""} className="input" /></Field>
            </div>

            <div className="flex justify-end border-t border-line p-5">
              <button type="submit" className="btn-primary">Ruaj rezultatet</button>
            </div>
          </fieldset></form>
          <TestActionsSidebar
            sampleId={sample?.id}
            ready={Boolean(dp?.points?.length)}
            activeTest={activeTest}
            reportId={report?.id}
            complete={complete}
            generateReport={generateReport}
            message={
              dp?.points?.length
                ? `${dp.points.length} pikë të ruajtura — gjenerimi do të nxjerrë ${dp.points.length} raporte.`
                : "Shtoni dhe ruani pikat për të gjeneruar raportet."
            }
            canEdit={canEditWorksheet}
            canGenerateReport={canGenerateReport}
            canReview={canReviewTest}
            reviewPending={isAwaitingTechnicalReview}
            approveTest={approveTechnicalResult}
            rejectTest={rejectTechnicalResult}
            technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName}
          />
        </div>
      </>
    );
  }

  if (isWaterAnalysisTest) {
    const w = waterAnalysis;
    const res = w?.results;
    // BS EN 1008 sets no density limit, but concrete mixing water is ~1000
    // kg/m3. Anything far off that is a weighing or a units slip, not a result.
    const densityLooksWrong = [w?.density1.densityKgM3, w?.density2.densityKgM3].some(
      (value) => typeof value === "number" && (value < 950 || value > 1050)
    );

    const runHeader = (
      <div className="contents">
        <div />
        <div className="text-center text-xs font-semibold text-lab-burgundy">Rezultati 1</div>
        <div className="text-center text-xs font-semibold text-lab-burgundy">Rezultati 2</div>
      </div>
    );

    const inputRow = (
      label: string,
      base: string,
      unit: string,
      defaults: [number | string | undefined, number | string | undefined],
      step = "any"
    ) => (
      <div key={base} className="contents">
        <div className="py-1 pr-2 text-[13px] leading-tight text-ink">
          {label} <span className="text-muted">[{unit}]</span>
        </div>
        <input name={`${base}-1`} type="number" step={step} min="0" defaultValue={defaults[0] ?? ""} className="input h-9" />
        <input name={`${base}-2`} type="number" step={step} min="0" defaultValue={defaults[1] ?? ""} className="input h-9" />
      </div>
    );

    const derivedRow = (label: string, unit: string, v1?: number, v2?: number) => (
      <div key={label} className="contents">
        <div className="py-1 pr-2 text-[13px] leading-tight text-muted">
          {label} <span className="text-muted">[{unit}]</span>
        </div>
        <div className="flex h-9 items-center justify-center rounded-md bg-lab-porcelain text-sm font-semibold text-ink">{v1 ?? "-"}</div>
        <div className="flex h-9 items-center justify-center rounded-md bg-lab-porcelain text-sm font-semibold text-ink">{v2 ?? "-"}</div>
      </div>
    );

    const sectionDates = (base: string, start?: string, end?: string) => (
      <div className="mt-2 grid gap-3 md:grid-cols-2">
        <Field label="Data e fillimit të testimit">
          <input name={`${base}StartDate`} type="date" defaultValue={start ?? activeTest.requiredTestDate} className="input" />
        </Field>
        <Field label="Data e mbarimit të testimit">
          <input name={`${base}EndDate`} type="date" defaultValue={end ?? activeTest.requiredTestDate} className="input" />
        </Field>
      </div>
    );

    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Analizë uji`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitWaterAnalysis} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Fletë pune</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Karakteristikat fiziko-kimike të ujit / <span className="italic font-normal">Physical-chemical characteristics of water</span></h2>
              <p className="mt-1 text-sm text-muted">
                SL-FP-U-7.5.1.1 (densiteti, pH, ngjyra/aroma/H2S) dhe SL-FP-U-7.5.1.2 (klorure, sulfate) — të dyja mbushen këtu dhe
                raportohen bashkë në SL-RA-U-7.8/1. Çdo përcaktim kryhet dy herë; lini bosh atë që nuk është kryer.
              </p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Numri i regjistrit"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Tipi i kampionit"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Standardi i aplikuar"><input className="input bg-lab-porcelain" value={activeTest.standard || "BS EN 1008:2002; BS EN 196-2:2013; BS EN ISO 10523:2012"} readOnly /></Field>
              <Field label="Tipi dhe burimi i ujit"><input name="waterTypeAndSource" defaultValue={w?.waterTypeAndSource ?? ""} className="input" placeholder="p.sh. ujë rrjeti / pus" /></Field>
              <Field label="Vendi i marrjes së kampionit"><input name="samplingPlace" defaultValue={w?.samplingPlace ?? ""} className="input" /></Field>
              <Field label="Tipi i ambalazhit"><input name="packagingType" defaultValue={w?.packagingType ?? "SHISHE PLASTIKE / PLASTIC BOTTLE"} className="input" /></Field>
              <Field label="Operatori i marrjes së kampionit">
                <select name="samplingOperator" defaultValue={w?.samplingOperator ?? "KLIENTI / CLIENT"} className="input">
                  {SAMPLING_OPERATORS.map((operator) => (
                    <option key={operator} value={operator}>{operator}</option>
                  ))}
                </select>
              </Field>
              <Field label="Pajisjet që përdoren"><input name="equipmentUsed" defaultValue={w?.equipmentUsed ?? "Enë kimike, kroxhol platini, Furrë Muffle, Furnelë, Peshore OHAUS, pH meter HANNA INSTRUMENTS"} className="input" /></Field>
              <Field label="Vendi ku kryhet testi"><input name="testingLocation" defaultValue={w?.testingLocation ?? "01/B Laboratori Kimik / Chemical laboratory"} className="input" /></Field>
              <Field label="Data e fillimit të testimit"><input name="testStartDate" type="date" defaultValue={w?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Data e mbarimit të testimit"><input name="testEndDate" type="date" defaultValue={w?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Tekniku"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={w?.technicianName ?? ""} /></Field>
              <Field label="Kontrolluar nga"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={w?.checkedBy ?? ""} /></Field>
              <Field label="Temperatura"><input name="temperature" defaultValue={w?.temperature ?? ""} className="input" /></Field>
              <Field label="Lagështia"><input name="humidity" defaultValue={w?.humidity ?? ""} className="input" /></Field>
            </div>

            <div className="border-b border-line p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">1. Përcaktimi i densitetit të ujit <span className="font-normal normal-case text-muted">— ISO 758</span></h3>
              {sectionDates("density", w?.densityStartDate, w?.densityEndDate)}
              <div className="mt-3 grid grid-cols-[1fr_120px_120px] items-center gap-x-3 gap-y-1">
                {runHeader}
                {inputRow("Pesha e mostrës në 20 °C (m1)", "wDensM1", "g", [w?.density1.sampleMassG, w?.density2.sampleMassG])}
                {inputRow("Pesha e ujit të distiluar në 20 °C (m2)", "wDensM2", "g", [w?.density1.distilledWaterMassG, w?.density2.distilledWaterMassG])}
                {inputRow("Densiteti i ujit në 20 °C (ρ)", "wDensRho", "g/ml", [w?.density1.waterDensityGMl ?? 0.9982, w?.density2.waterDensityGMl ?? 0.9982])}
                {inputRow("Densiteti i ajrit (ρa)", "wDensRhoA", "g/ml", [w?.density1.airDensityGMl ?? 0.0012, w?.density2.airDensityGMl ?? 0.0012])}
                {derivedRow("Faktori i korrektimit (A) = ρa × m2", "_", w?.density1.correctionFactorA, w?.density2.correctionFactorA)}
                {derivedRow("Densiteti = (m1+A)/(m2+A) × ρ", "g/ml", w?.density1.densityGMl, w?.density2.densityGMl)}
                {derivedRow("Densiteti i raportuar", "kg/m³", w?.density1.densityKgM3, w?.density2.densityKgM3)}
              </div>
              {densityLooksWrong ? (
                <div className="mt-3 rounded-md border border-[#f0a93a] bg-brand-risk p-3 text-xs font-semibold text-ink">
                  Densiteti del jashtë intervalit të pritur për ujin (950–1050 kg/m³). Kontrolloni peshimet m1 dhe m2 përpara se rezultati të raportohet.
                </div>
              ) : null}
            </div>

            <div className="border-b border-line p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">2. Përcaktimi i pH të ujit <span className="font-normal normal-case text-muted">— BS EN ISO 10523</span></h3>
              {sectionDates("ph", w?.phStartDate, w?.phEndDate)}
              <div className="mt-3 grid grid-cols-[1fr_120px_120px] items-center gap-x-3 gap-y-1">
                {runHeader}
                <div className="contents">
                  <div className="py-1 pr-2 text-[13px] leading-tight text-ink">pH i mostrës së marrë për testim</div>
                  <input name="wPh-1" type="number" step="0.01" min="0" max="14" defaultValue={w?.ph1 ?? ""} className="input h-9" />
                  <input name="wPh-2" type="number" step="0.01" min="0" max="14" defaultValue={w?.ph2 ?? ""} className="input h-9" />
                </div>
              </div>
            </div>

            <div className="border-b border-line p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">3. Ngjyra, aroma dhe prania e H2S</h3>
              {sectionDates("appearance", w?.appearanceStartDate, w?.appearanceEndDate)}
              <div className="mt-3 grid grid-cols-[1fr_120px_120px] items-center gap-x-3 gap-y-1">
                {runHeader}
                {inputRow("Vëllimi i mostrës së marrë për testim", "wAppVol", "ml", [w?.appearance1.sampleVolumeMl, w?.appearance2.sampleVolumeMl])}
                {inputRow("Vëllimi i HCl", "wAppHcl", "ml", [w?.appearance1.hydrochloricAcidMl, w?.appearance2.hydrochloricAcidMl])}
                <div className="contents">
                  <div className="py-1 pr-2 text-[13px] leading-tight text-ink">Vëzhgime</div>
                  <input name="wAppObs-1" defaultValue={w?.appearance1.observation ?? ""} className="input h-9" />
                  <input name="wAppObs-2" defaultValue={w?.appearance2.observation ?? ""} className="input h-9" />
                </div>
              </div>
              <p className="mt-3 text-xs text-muted">Këto dy fusha shkojnë drejtpërdrejt në rreshtat 1 dhe 2 të raportit.</p>
              <div className="mt-2 grid gap-4 md:grid-cols-2">
                <Field label="Ngjyra e ujit / Colour">
                  <input name="colour" defaultValue={w?.colour ?? ""} className="input" placeholder="E verdhë e zbehtë ose më e zbehtë / Pale yellow or paler" list="water-colour-options" />
                </Field>
                <Field label="Aroma e ujit / Odour">
                  <input name="odour" defaultValue={w?.odour ?? ""} className="input" placeholder="Pa aromë / Odourless" list="water-odour-options" />
                </Field>
              </div>
              <datalist id="water-colour-options">
                <option value="E pangjyrë / Colourless" />
                <option value="E verdhë e zbehtë ose më e zbehtë / Pale yellow or paler" />
                <option value="E verdhë / Yellow" />
              </datalist>
              <datalist id="water-odour-options">
                <option value="Pa aromë / Odourless" />
                <option value="Aromë e lehtë e H2S / Slight smell of hydrogen sulphide" />
                <option value="Aromë e fortë e H2S / Strong smell of hydrogen sulphide" />
              </datalist>
            </div>

            <div className="border-b border-line p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">4. Përcaktimi i klorureve të tretshme <span className="font-normal normal-case text-muted">— BS EN 196-2</span></h3>
              {sectionDates("chloride", w?.chlorideStartDate, w?.chlorideEndDate)}
              <div className="mt-3 grid grid-cols-[1fr_120px_120px] items-center gap-x-3 gap-y-1">
                {runHeader}
                {inputRow("Masa e mostrës së marrë për testim (m)", "wClM", "g", [w?.chloride1.sampleMassG, w?.chloride2.sampleMassG])}
                {inputRow("Vëllimi i AgNO3 për provën e bardhë (V0)", "wClV0", "ml", [w?.chloride1.blankAgNo3Ml, w?.chloride2.blankAgNo3Ml])}
                {inputRow("Vëllimi i AgNO3 të harxhuar (V1)", "wClV1", "ml", [w?.chloride1.sampleAgNo3Ml, w?.chloride2.sampleAgNo3Ml])}
                {derivedRow("Klorure = 0.8865 × ((V0−V1)/(V0×m))", "%", w?.chloride1.chloridePercent, w?.chloride2.chloridePercent)}
                {derivedRow("Klorure të raportuara", "mg/l", w?.chloride1.chlorideMgL, w?.chloride2.chlorideMgL)}
              </div>
            </div>

            <div className="border-b border-line p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">5. Përcaktimi i sulfateve të tretshme <span className="font-normal normal-case text-muted">— BS EN 196-2</span></h3>
              {sectionDates("sulfate", w?.sulfateStartDate, w?.sulfateEndDate)}
              <div className="mt-3 grid grid-cols-[1fr_120px_120px] items-center gap-x-3 gap-y-1">
                {runHeader}
                {inputRow("Masa e mostrës së marrë për testim (m0)", "wSoM0", "g", [w?.sulfate1.sampleMassG, w?.sulfate2.sampleMassG])}
                {inputRow("Masa e kroxholit bosh (m1)", "wSoM1", "g", [w?.sulfate1.emptyCrucibleG, w?.sulfate2.emptyCrucibleG])}
                {inputRow("Masa e kroxholit + mostër pas 950 ± 50 °C (m2)", "wSoM2", "g", [w?.sulfate1.crucibleAndResidueG, w?.sulfate2.crucibleAndResidueG])}
                {derivedRow("Masa e sulfatit të bariumit (m3) = m2 − m1", "g", w?.sulfate1.bariumSulfateMassG, w?.sulfate2.bariumSulfateMassG)}
                {derivedRow("SO3 = 34.3 × (m3/m0)", "%", w?.sulfate1.sulfurTrioxidePercent, w?.sulfate2.sulfurTrioxidePercent)}
                {derivedRow("Sulfate (SO4) = SO3 × 96.06/80.06", "%", w?.sulfate1.sulfatePercent, w?.sulfate2.sulfatePercent)}
                {derivedRow("Sulfate të raportuara", "mg/l", w?.sulfate1.sulfateMgL, w?.sulfate2.sulfateMgL)}
              </div>
              <p className="mt-3 text-xs text-muted">
                Faktori 34.3 i fletës së punës është raporti SO3/BaSO4, prandaj jep SO3. Raporti kërkon SO4, ndaj shumëzohet me 96.06/80.06.
              </p>
            </div>

            <div className="p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Rezultatet për raportin / <span className="italic font-normal normal-case">Reported results</span></h3>
              <div className="mt-3 grid gap-4 md:grid-cols-3">
                <InfoInline label="Ngjyra" value={res?.colour ?? "Ruaj për ta parë"} />
                <InfoInline label="Aroma" value={res?.odour ?? "Ruaj për ta parë"} />
                <InfoInline label="Densiteti" value={res?.densityKgM3 !== undefined ? `${res.densityKgM3} kg/m³` : "Ruaj për ta llogaritur"} />
                <InfoInline label="pH (≥ 4)" value={res?.ph !== undefined ? String(res.ph) : "Ruaj për ta llogaritur"} />
                <InfoInline label="Klorure (≤ 1000 mg/l)" value={res?.chlorideMgL !== undefined ? `${res.chlorideMgL} mg/l` : "Ruaj për ta llogaritur"} />
                <InfoInline label="Sulfate (≤ 2000 mg/l)" value={res?.sulfateMgL !== undefined ? `${res.sulfateMgL} mg/l` : "Ruaj për ta llogaritur"} />
              </div>
              <div className="mt-4">
                <Field label="Shënime"><input name="notes" defaultValue={w?.notes ?? ""} className="input" /></Field>
              </div>
            </div>

            <div className="flex justify-end border-t border-line p-5">
              <button type="submit" className="btn-primary">Ruaj rezultatet</button>
            </div>
          </fieldset></form>
          <TestActionsSidebar
            sampleId={sample?.id}
            ready={Boolean(waterAnalysis)}
            activeTest={activeTest}
            reportId={report?.id}
            complete={complete}
            generateReport={generateReport}
            message={
              res?.chlorideMgL !== undefined || res?.sulfateMgL !== undefined || res?.densityKgM3 !== undefined
                ? "Rezultatet e llogaritura janë gati për raportin e ujit."
                : "Ruani matjet për të llogaritur rezultatet."
            }
            canEdit={canEditWorksheet}
            canGenerateReport={canGenerateReport}
            canReview={canReviewTest}
            reviewPending={isAwaitingTechnicalReview}
            approveTest={approveTechnicalResult}
            rejectTest={rejectTechnicalResult}
            technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName}
          />
        </div>
      </>
    );
  }

  if (isAdmixtureTest) {
    const adx = admixture;
    const dv: Record<string, number | undefined> = {
      "density-m1-1": adx?.density1.sampleMassG, "density-m2-1": adx?.density1.waterMassG, "density-rho-1": adx?.density1.waterDensity, "density-rhoa-1": adx?.density1.airDensity,
      "density-m1-2": adx?.density2.sampleMassG, "density-m2-2": adx?.density2.waterMassG, "density-rho-2": adx?.density2.waterDensity, "density-rhoa-2": adx?.density2.airDensity,
      "ph-1": adx?.ph1, "ph-2": adx?.ph2,
      "dry-m0-1": adx?.dryMass1.emptyCrucibleG, "dry-m-1": adx?.dryMass1.sampleMassG, "dry-before-1": adx?.dryMass1.beforeG, "dry-after-1": adx?.dryMass1.afterG,
      "dry-m0-2": adx?.dryMass2.emptyCrucibleG, "dry-m-2": adx?.dryMass2.sampleMassG, "dry-before-2": adx?.dryMass2.beforeG, "dry-after-2": adx?.dryMass2.afterG,
      "control-cement-1": adx?.controlMix1.cementG, "control-sand-1": adx?.controlMix1.sandG, "control-water-1": adx?.controlMix1.waterMl, "control-adpct-1": adx?.controlMix1.admixturePercent, "control-adml-1": adx?.controlMix1.admixtureMl, "control-flow-1": adx?.controlMix1.tableFlowMm,
      "control-cement-2": adx?.controlMix2.cementG, "control-sand-2": adx?.controlMix2.sandG, "control-water-2": adx?.controlMix2.waterMl, "control-adpct-2": adx?.controlMix2.admixturePercent, "control-adml-2": adx?.controlMix2.admixtureMl, "control-flow-2": adx?.controlMix2.tableFlowMm,
      "test-cement-1": adx?.testMix1.cementG, "test-sand-1": adx?.testMix1.sandG, "test-water-1": adx?.testMix1.waterMl, "test-adpct-1": adx?.testMix1.admixturePercent, "test-adml-1": adx?.testMix1.admixtureMl, "test-flow-1": adx?.testMix1.tableFlowMm,
      "test-cement-2": adx?.testMix2.cementG, "test-sand-2": adx?.testMix2.sandG, "test-water-2": adx?.testMix2.waterMl, "test-adpct-2": adx?.testMix2.admixturePercent, "test-adml-2": adx?.testMix2.admixtureMl, "test-flow-2": adx?.testMix2.tableFlowMm
    };
    const resultText = (value?: number, digits = 1) => (typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "");
    const renderDuo = (title: string, subtitle: string, rows: Array<[string, string, number?]>) => (
      <div className="border-b border-line p-5">
        <div className="text-sm font-semibold text-ink">{title}</div>
        {subtitle ? <div className="mt-0.5 text-xs text-muted">{subtitle}</div> : null}
        <div className="mt-3 grid grid-cols-[1fr_110px_110px] items-center gap-x-3 gap-y-1">
          <div />
          <div className="text-center text-xs font-semibold text-lab-burgundy">Testi 1 / Test 1</div>
          <div className="text-center text-xs font-semibold text-lab-burgundy">Testi 2 / Test 2</div>
          {rows.map(([label, base, def]) => (
            <div key={base} className="contents">
              <div className="py-1 pr-2 text-[13px] leading-tight text-ink">{label}</div>
              <input name={`${base}-1`} type="number" step="any" defaultValue={dv[`${base}-1`] ?? def} className="input h-9" />
              <input name={`${base}-2`} type="number" step="any" defaultValue={dv[`${base}-2`] ?? def} className="input h-9" />
            </div>
          ))}
        </div>
      </div>
    );
    const mixRows = (prefix: string): Array<[string, string]> => [
      ["Sasia e çimentos (g) / Cement", `${prefix}-cement`],
      ["Sasia e rërës standarte (g) / Standard sand", `${prefix}-sand`],
      ["Sasia e ujit (ml) / Water", `${prefix}-water`],
      ["Sasia e aditivit (%) / Admixture", `${prefix}-adpct`],
      ["Sasia e aditivit (ml) / Admixture", `${prefix}-adml`],
      ["Rrjedhshmëria / Table flow (mm)", `${prefix}-flow`]
    ];
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Karakteristikat fiziko-kimike të aditivëve`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitAdmixture} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Karakteristikat fiziko-kimike të aditivëve për beton</h2>
              <p className="mt-1 text-sm text-muted">Dry mass (BS EN 480-8), water reduction (BS EN 480-1), density (ISO 758), pH (ISO 4316). Any part left blank shows blank on the report.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Product identity / Emërtimi i produktit"><input name="productIdentity" defaultValue={admixture?.productIdentity ?? sample?.sampleDescription ?? ""} className="input" /></Field>
              <Field label="Sampling date / Data e marrjes"><input name="samplingDate" type="date" defaultValue={admixture?.samplingDate ?? sample?.dateReceived ?? ""} className="input" /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={admixture?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={admixture?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={admixture?.technicianName ?? ""} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={admixture?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={admixture?.testingLocation ?? "01/B Laboratori kimik / Chemical laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={admixture?.temperature ?? ""} className="input" placeholder="e.g. 21.7 C" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={admixture?.humidity ?? ""} className="input" placeholder="e.g. 54%" /></Field>
            </div>

            {renderDuo("Densiteti në 20ºC / Density (ISO 758:2011)", "Densiteti = (m1+A)/(m2+A)·ρ, ku A = ρa·m2.", [
              ["Pesha e mostrës m1 (g)", "density-m1"],
              ["Pesha e ujit të distiluar m2 (g)", "density-m2"],
              ["Densiteti i ujit ρ (g/ml)", "density-rho", 0.9982],
              ["Densiteti i ajrit ρa (g/ml)", "density-rhoa", 0.0012]
            ])}

            {renderDuo("Vlera e pH / pH (ISO 4316:2018)", "", [["pH i mostrës / pH of sample", "ph"]])}

            {renderDuo("Lënda e thatë / Dry mass (BS EN 480-8:2012)", "Lënda e thatë = (m2−m0)/(m1−m0)·100.", [
              ["Pesha e kroxholit bosh m0 (g)", "dry-m0"],
              ["Pesha e mostrës m (g)", "dry-m"],
              ["Kroxhol + mostër para tharjes m1 (g)", "dry-before"],
              ["Kroxhol + mostër pas tharjes m2 (g)", "dry-after"]
            ])}

            {renderDuo("Reduktimi i ujit — mostra e kontrollit / Water reduction — control mix (BS EN 480-1:2023)", "", mixRows("control"))}
            {renderDuo("Reduktimi i ujit — mostra e testuar / Water reduction — test mix", "Reduktimi = (uji_kontroll − uji_test)/uji_kontroll·100.", mixRows("test"))}

            <div className="grid gap-3 border-b border-line p-5 md:grid-cols-4">
              <Field label="Lënda e thatë / Dry mass (%)"><input readOnly className="input bg-lab-porcelain" value={resultText(adx?.results.dryMass, 1)} /></Field>
              <Field label="Reduktimi i ujit / Water reduction (%)"><input readOnly className="input bg-lab-porcelain" value={resultText(adx?.results.waterReduction, 1)} /></Field>
              <Field label="Densiteti / Density (g/cm³)"><input readOnly className="input bg-lab-porcelain" value={resultText(adx?.results.density, 3)} /></Field>
              <Field label="pH"><input readOnly className="input bg-lab-porcelain" value={resultText(adx?.results.ph, 2)} /></Field>
            </div>

            <div className="grid gap-4 p-5">
              <div>
                <label className="text-sm font-medium text-ink">Notes</label>
                <textarea name="notes" rows={3} defaultValue={admixture?.notes} className="input mt-1" />
              </div>
              <div className="flex justify-end">
                <button className="btn-primary">Ruaj të dhënat / Save data</button>
              </div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(admixture)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={admixture ? "Rezultatet e llogaritura janë gati për raportin e aditivit." : "Ruani të dhënat e fletës së punës për të llogaritur rezultatet."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isCementConsistencyTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Cement consistency, setting, expansion`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitCementConsistency} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Konsistenca, koha e prezës dhe ekspansioni</h2>
              <p className="mt-1 text-sm text-muted">Translated from SL-FP-Ç-7.5.1.1. Water demand, setting time, and volume stability are calculated for the report.</p>
            </div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={cementConsistency?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={cementConsistency?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={cementConsistency?.testingLocation ?? "01/A Lab. Fiziko-Mekanik / Physical-Mechanical laboratory"} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={cementConsistency?.technicianName ?? ""} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={cementConsistency?.checkedBy ?? ""} /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={cementConsistency?.temperature ?? ""} className="input" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={cementConsistency?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="grid gap-5 p-5 lg:grid-cols-3">
              <div className="rounded-md border border-line p-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Consistency</h3>
                <div className="mt-4 space-y-3">
                  <Field label="Cement mass [g]"><input name="cementMassG" type="number" step="0.1" defaultValue={cementConsistency?.consistency.cementMassG ?? ""} className="input" /></Field>
                  <Field label="Water mass [g]"><input name="waterMassG" type="number" step="0.1" defaultValue={cementConsistency?.consistency.waterMassG ?? ""} className="input" /></Field>
                  <Field label="Paste start time"><input name="pasteStartTime" type="time" step="1" defaultValue={cementConsistency?.consistency.pasteStartTime ?? ""} className="input" /></Field>
                  <Field label="Probe penetration [mm]"><input name="probePenetrationMm" type="number" step="0.1" defaultValue={cementConsistency?.consistency.probePenetrationMm ?? ""} className="input" /></Field>
                  <InfoInline label="Water demand" value={cementConsistency ? `${cementConsistency.consistency.waterDemandPercent}%` : "Save"} />
                </div>
              </div>
              <div className="rounded-md border border-line p-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Setting Time</h3>
                <div className="mt-4 space-y-3">
                  <Field label="Start time t1"><input name="settingStartTime" type="time" step="1" defaultValue={cementConsistency?.setting.startTime ?? ""} className="input" /></Field>
                  <Field label="Initial setting time"><input name="initialSettingTime" type="time" step="1" defaultValue={cementConsistency?.setting.initialSettingTime ?? ""} className="input" /></Field>
                  <Field label="Initial Vicat reading [mm]"><input name="initialVicatReadingMm" type="number" step="0.1" defaultValue={cementConsistency?.setting.initialVicatReadingMm ?? ""} className="input" /></Field>
                  <Field label="Final setting time"><input name="finalSettingTime" type="time" step="1" defaultValue={cementConsistency?.setting.finalSettingTime ?? ""} className="input" /></Field>
                  <Field label="Final Vicat reading [mm]"><input name="finalVicatReadingMm" type="number" step="0.1" defaultValue={cementConsistency?.setting.finalVicatReadingMm ?? ""} className="input" /></Field>
                  <InfoInline label="Initial / final" value={cementConsistency ? `${cementConsistency.setting.initialSettingMinutes} / ${cementConsistency.setting.finalSettingMinutes} min` : "Save"} />
                </div>
              </div>
              <div className="rounded-md border border-line p-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Expansion</h3>
                <div className="mt-4 space-y-3">
                  <Field label="Opening after 24h A [mm]"><input name="readingAfter24hMm" type="number" step="0.1" defaultValue={cementConsistency?.expansion.readingAfter24hMm ?? ""} className="input" /></Field>
                  <Field label="Opening after boiling B [mm]"><input name="readingAfterBoilingMm" type="number" step="0.1" defaultValue={cementConsistency?.expansion.readingAfterBoilingMm ?? ""} className="input" /></Field>
                  <Field label="Opening at ambient C [mm]"><input name="readingAtAmbientMm" type="number" step="0.1" defaultValue={cementConsistency?.expansion.readingAtAmbientMm ?? ""} className="input" /></Field>
                  <InfoInline label="Expansion C - A" value={cementConsistency ? `${cementConsistency.expansion.expansionMm} mm` : "Save"} />
                </div>
              </div>
              <div className="lg:col-span-3">
                <label className="text-sm font-medium text-ink">Notes</label>
                <textarea name="notes" rows={4} defaultValue={cementConsistency?.notes} className="input mt-1" />
              </div>
              <div className="lg:col-span-3 flex justify-end"><button className="btn-secondary">Save cement data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(cementConsistency)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={cementConsistency ? `Water demand ${cementConsistency.consistency.waterDemandPercent}%, initial setting ${cementConsistency.setting.initialSettingMinutes} min.` : "Save worksheet data first to calculate cement consistency results."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isCementStrengthTest) {
    const rows = [
      { label: "2 days flexural", age: 2, type: "Flexural", area: 426.7 },
      { label: "2 days compression 1", age: 2, type: "Compressive", area: 1600 },
      { label: "2 days compression 2", age: 2, type: "Compressive", area: 1600 },
      { label: "7 days flexural", age: 7, type: "Flexural", area: 426.7 },
      { label: "7 days compression 1", age: 7, type: "Compressive", area: 1600 },
      { label: "7 days compression 2", age: 7, type: "Compressive", area: 1600 },
      { label: "28 days flexural", age: 28, type: "Flexural", area: 426.7 },
      { label: "28 days compression 1", age: 28, type: "Compressive", area: 1600 },
      { label: "28 days compression 2", age: 28, type: "Compressive", area: 1600 }
    ];
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Cement strength`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitCementStrength} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Rezistenca në shtypje dhe përkulje e çimentos</h2>
              <p className="mt-1 text-sm text-muted">Translated from SL-FP-Ç-7.5.1.2. Strength is calculated as load divided by surface area.</p>
            </div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Casting date"><input name="castingDate" type="date" defaultValue={cementStrength?.castingDate ?? sample?.dateReceived} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={cementStrength?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={cementStrength?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={cementStrength?.testingLocation ?? "01/A Lab. Fiziko-Mekanik / Physical-Mechanical laboratory"} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={cementStrength?.technicianName ?? ""} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={cementStrength?.checkedBy ?? ""} /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={cementStrength?.temperature ?? ""} className="input" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={cementStrength?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="p-5">
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[980px] text-left text-sm">
                  <thead className="table-head"><tr><th className="px-3 py-2">Test</th><th className="px-3 py-2">Age [days]</th><th className="px-3 py-2">Area [mm2]</th><th className="px-3 py-2">Test date</th><th className="px-3 py-2">Load [kN]</th><th className="px-3 py-2">Strength [MPa]</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row, index) => {
                      const saved = cementStrength?.specimens[index];
                      return (
                        <tr key={row.label}>
                          <td className="px-3 py-2 font-semibold text-ink">{row.label}</td>
                          <td className="px-3 py-2">{row.age}</td>
                          <td className="px-3 py-2">{row.area}</td>
                          <td className="px-3 py-2"><input name={`cementStrengthDate-${index}`} type="date" defaultValue={saved?.testDate ?? activeTest.requiredTestDate} className="input min-w-36" /></td>
                          <td className="px-3 py-2"><input name={`cementStrengthLoad-${index}`} type="number" step="0.01" defaultValue={saved?.loadKn ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2 font-semibold text-ink">{saved ? saved.strengthMpa : "Save"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-5 grid gap-3 text-sm md:grid-cols-3">
                <InfoInline label="2 day average" value={cementStrength ? `${cementStrength.averages.flexural2DayMpa} / ${cementStrength.averages.compressive2DayMpa} MPa` : "Save"} />
                <InfoInline label="7 day average" value={cementStrength ? `${cementStrength.averages.flexural7DayMpa} / ${cementStrength.averages.compressive7DayMpa} MPa` : "Save"} />
                <InfoInline label="28 day average" value={cementStrength ? `${cementStrength.averages.flexural28DayMpa} / ${cementStrength.averages.compressive28DayMpa} MPa` : "Save"} />
              </div>
              <div className="mt-5"><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={cementStrength?.notes} className="input mt-1" /></div>
              <div className="mt-5 flex justify-end"><button className="btn-secondary">Save cement strength data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(cementStrength)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={cementStrength ? `28-day compression average ${cementStrength.averages.compressive28DayMpa} MPa.` : "Save worksheet data first to calculate cement strength."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isCementBlaineBsEnTest || isCementBlaineAstmTest) {
    const method = isCementBlaineAstmTest ? "ASTM" : "BS EN";
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Blaine ${method}`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={(event) => submitCementBlaine(event, method)} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Sipërfaqja specifike Blaine sipas {method}</h2>
              <p className="mt-1 text-sm text-muted">Translated from the cement Blaine worksheet. The report uses the calculated specific surface area.</p>
            </div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={cementBlaine?.testingLocation ?? "01/A Lab. Fiziko-Mekanik / Physical-Mechanical laboratory"} className="input" /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={cementBlaine?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={cementBlaine?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={cementBlaine?.technicianName ?? ""} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={cementBlaine?.checkedBy ?? ""} /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={cementBlaine?.temperature ?? ""} className="input" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={cementBlaine?.humidity ?? ""} className="input" /></Field>
            </div>
            {method === "BS EN" ? (
              <div className="grid gap-5 p-5 lg:grid-cols-3">
                <div className="rounded-md border border-line p-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Density</h3>
                  <div className="mt-4 space-y-3">
                    <Field label="Sample mass P [g]"><input name="densitySampleMassG" type="number" step="0.001" defaultValue={cementBlaine?.density?.sampleMassG ?? ""} className="input" /></Field>
                    <Field label="Initial reading v1 [ml]"><input name="initialReadingMl" type="number" step="0.001" defaultValue={cementBlaine?.density?.initialReadingMl ?? ""} className="input" /></Field>
                    <Field label="Final reading v2 [ml]"><input name="finalReadingMl" type="number" step="0.001" defaultValue={cementBlaine?.density?.finalReadingMl ?? ""} className="input" /></Field>
                    <Field label="Water equivalent mass Pu [g]"><input name="waterEquivalentMassG" type="number" step="0.001" defaultValue={cementBlaine?.density?.waterEquivalentMassG ?? ""} className="input" /></Field>
                    <Field label="Water temperature [C]"><input name="waterTemperatureC" type="number" step="0.1" defaultValue={cementBlaine?.density?.waterTemperatureC ?? ""} className="input" /></Field>
                    <Field label="Water density [g/cm3]"><input name="waterDensityGcm3" type="number" step="0.0001" defaultValue={cementBlaine?.density?.waterDensityGcm3 ?? 0.998} className="input" /></Field>
                    <InfoInline label="Cement density" value={cementBlaine?.density ? `${cementBlaine.density.cementDensityGcm3} g/cm3` : "Save"} />
                  </div>
                </div>
                <div className="rounded-md border border-line p-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Cell and K Constant</h3>
                  <div className="mt-4 space-y-3">
                    <Field label="Internal cell height J [mm]"><input name="internalCellHeightMm" type="number" step="0.001" defaultValue={cementBlaine?.bsEn?.internalCellHeightMm ?? ""} className="input" /></Field>
                    <Field label="Plunger length F [mm]"><input name="plungerLengthMm" type="number" step="0.001" defaultValue={cementBlaine?.bsEn?.plungerLengthMm ?? ""} className="input" /></Field>
                    <Field label="Cell radius r [mm]"><input name="cellRadiusMm" type="number" step="0.001" defaultValue={cementBlaine?.bsEn?.cellRadiusMm ?? ""} className="input" /></Field>
                    <Field label="Porosity e"><input name="porosity" type="number" step="0.001" defaultValue={cementBlaine?.bsEn?.porosity ?? 0.5} className="input" /></Field>
                    <Field label="Reference surface S0 [cm2/g]"><input name="referenceSurfaceCm2G" type="number" step="1" defaultValue={cementBlaine?.bsEn?.referenceSurfaceCm2G ?? ""} className="input" /></Field>
                    <Field label="Reference density [g/cm3]"><input name="referenceDensityGcm3" type="number" step="0.001" defaultValue={cementBlaine?.bsEn?.referenceDensityGcm3 ?? ""} className="input" /></Field>
                    <Field label="Reference time t0 [s]"><input name="referenceTimeS" type="number" step="0.1" defaultValue={cementBlaine?.bsEn?.referenceTimeS ?? ""} className="input" /></Field>
                    <Field label="Reference air viscosity"><input name="referenceAirViscosity" type="number" step="0.000001" defaultValue={cementBlaine?.bsEn?.referenceAirViscosity ?? ""} className="input" /></Field>
                  </div>
                </div>
                <div className="rounded-md border border-line p-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Specific Surface</h3>
                  <div className="mt-4 space-y-3">
                    <Field label="Measured time t [s]"><input name="measuredTimeS" type="number" step="0.1" defaultValue={cementBlaine?.bsEn?.measuredTimeS ?? ""} className="input" /></Field>
                    <Field label="Air viscosity"><input name="airViscosity" type="number" step="0.000001" defaultValue={cementBlaine?.bsEn?.airViscosity ?? ""} className="input" /></Field>
                    <InfoInline label="Bed volume" value={cementBlaine?.bsEn ? `${cementBlaine.bsEn.bedVolumeCm3} cm3` : "Save"} />
                    <InfoInline label="Sample mass m1" value={cementBlaine?.bsEn ? `${cementBlaine.bsEn.sampleMassG} g` : "Save"} />
                    <InfoInline label="Constant K" value={cementBlaine?.bsEn ? `${cementBlaine.bsEn.constantK}` : "Save"} />
                    <InfoInline label="Specific surface" value={cementBlaine ? `${cementBlaine.specificSurfaceCm2G} cm2/g` : "Save"} />
                  </div>
                </div>
                <div className="lg:col-span-3"><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={cementBlaine?.notes} className="input mt-1" /></div>
                <div className="lg:col-span-3 flex justify-end"><button className="btn-secondary">Save Blaine BS EN data</button></div>
              </div>
            ) : (
              <div className="grid gap-5 p-5 lg:grid-cols-3">
                <Field label="Empty cell mercury mass WB [g]"><input name="emptyCellMercuryMassG" type="number" step="0.001" defaultValue={cementBlaine?.astm?.emptyCellMercuryMassG ?? ""} className="input" /></Field>
                <Field label="Full cell mercury mass WA [g]"><input name="fullCellMercuryMassG" type="number" step="0.001" defaultValue={cementBlaine?.astm?.fullCellMercuryMassG ?? ""} className="input" /></Field>
                <Field label="Mercury density D [g/cm3]"><input name="mercuryDensityGcm3" type="number" step="0.001" defaultValue={cementBlaine?.astm?.mercuryDensityGcm3 ?? 13.55} className="input" /></Field>
                <Field label="Reference density [g/cm3]"><input name="referenceDensityGcm3" type="number" step="0.001" defaultValue={cementBlaine?.astm?.referenceDensityGcm3 ?? ""} className="input" /></Field>
                <Field label="Porosity e"><input name="porosity" type="number" step="0.001" defaultValue={cementBlaine?.astm?.porosity ?? 0.5} className="input" /></Field>
                <Field label="Reference surface S0 [cm2/g]"><input name="referenceSurfaceCm2G" type="number" step="1" defaultValue={cementBlaine?.astm?.referenceSurfaceCm2G ?? ""} className="input" /></Field>
                <Field label="Reference time t0 [s]"><input name="referenceTimeS" type="number" step="0.1" defaultValue={cementBlaine?.astm?.referenceTimeS ?? ""} className="input" /></Field>
                <Field label="Measured time t [s]"><input name="measuredTimeS" type="number" step="0.1" defaultValue={cementBlaine?.astm?.measuredTimeS ?? ""} className="input" /></Field>
                <InfoInline label="Bed volume" value={cementBlaine?.astm ? `${cementBlaine.astm.bedVolumeCm3} cm3` : "Save"} />
                <InfoInline label="Sample mass W" value={cementBlaine?.astm ? `${cementBlaine.astm.sampleMassG} g` : "Save"} />
                <InfoInline label="Constant K" value={cementBlaine?.astm ? `${cementBlaine.astm.constantK}` : "Save"} />
                <InfoInline label="Specific surface" value={cementBlaine ? `${cementBlaine.specificSurfaceCm2G} cm2/g` : "Save"} />
                <div className="lg:col-span-3"><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={cementBlaine?.notes} className="input mt-1" /></div>
                <div className="lg:col-span-3 flex justify-end"><button className="btn-secondary">Save Blaine ASTM data</button></div>
              </div>
            )}
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(cementBlaine)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={cementBlaine ? `Specific surface ${cementBlaine.specificSurfaceCm2G} cm2/g.` : "Save worksheet data first to calculate Blaine specific surface."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isMortarTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${activeTest.testType}`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitMortar} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Fletë pune / Worksheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Llaç / Mortar</h2>
              <p className="mt-1 text-sm text-muted">Fleta përshtatet sipas testit të zgjedhur dhe ruan të dhënat në format të strukturuar.</p>
            </div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Kodi i kampionit"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Kampioni"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? "Llaç / Mortar"} readOnly /></Field>
              <Field label="Data e pranimit"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Data e fillimit"><input name="testStartDate" type="date" defaultValue={mortar?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Data e mbarimit"><input name="testEndDate" type="date" defaultValue={mortar?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Data e përgatitjes"><input name="preparationDate" type="date" defaultValue={mortar?.preparationDate ?? ""} className="input" /></Field>
              <Field label="Tipi i llaçit"><input name="mortarType" defaultValue={mortar?.mortarType ?? ""} className="input" /></Field>
              <Field label="Kushtet e maturimit"><input name="curingConditions" defaultValue={mortar?.curingConditions ?? ""} className="input" /></Field>
              <Field label="Rrjedhshmëria"><input name="flowValue" defaultValue={mortar?.flowValue ?? ""} className="input" /></Field>
              <Field label="Standardi"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Testuesi"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={mortar?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Kontrolluar nga"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={mortar?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Vendi i testimit"><input name="testingLocation" defaultValue={mortar?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperatura"><input name="temperature" defaultValue={mortar?.temperature ?? ""} className="input" /></Field>
              <Field label="Lagështia"><input name="humidity" defaultValue={mortar?.humidity ?? ""} className="input" /></Field>
            </div>
            <MortarWorksheetSection mortarKind={mortarKind} mortar={mortar} sample={sample} activeTest={activeTest} rowCount={mortarRowCount} setRowCount={setMortarRowCount} />
            <div className="border-t border-line p-5">
              <label className="text-sm font-medium text-ink">Shënime</label>
              <textarea name="notes" rows={4} defaultValue={mortar?.notes} className="input mt-1" />
              <div className="mt-5 flex justify-end"><button className="btn-secondary">Ruaj të dhënat e llaçit</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(mortar)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={mortar ? mortar.summary : "Ruani fillimisht të dhënat e fletës së punës."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isConcreteDensityTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Hardened concrete density`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitConcreteDensity} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4"><div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div><h2 className="mt-1 text-lg font-semibold text-ink">Pesha volumore e betonit të ngurtësuar</h2><p className="mt-1 text-sm text-muted">BS EN 12390-7:2019. For regular specimens use D = m / V; for irregular specimens the volume can be calculated from air and water mass.</p></div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Date received"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={concreteDensity?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={concreteDensity?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Specimen condition"><input name="specimenCondition" defaultValue={concreteDensity?.specimenCondition ?? "Treated / oven dried regular shape"} className="input" /></Field>
              <Field label="Volume method"><input name="volumeMethod" defaultValue={concreteDensity?.volumeMethod ?? "Regular shape: measured volume"} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={concreteDensity?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={concreteDensity?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={concreteDensity?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={concreteDensity?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={concreteDensity?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="p-5">
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[1320px] text-left text-sm">
                  <thead className="table-head"><tr><th className="px-3 py-2">Sample</th><th className="px-3 py-2">Mass m [kg]</th><th className="px-3 py-2">Volume V [m3]</th><th className="px-3 py-2">Water mass mw [kg]</th><th className="px-3 py-2">Air mass ma [kg]</th><th className="px-3 py-2">Dry mass [kg]</th><th className="px-3 py-2">Water density [kg/m3]</th><th className="px-3 py-2">Density [kg/m3]</th></tr></thead>
                  <tbody className="divide-y divide-line">{[1, 2, 3].map((index) => { const row = concreteDensity?.specimens[index - 1]; return <tr key={index}><td className="px-3 py-2"><input name={`densityCode-${index}`} defaultValue={row?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${index}`} className="input min-w-32" /></td><td className="px-3 py-2"><input name={`densityMass-${index}`} type="number" step="0.001" defaultValue={row?.massKg ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`densityVolume-${index}`} type="number" step="0.000001" defaultValue={row?.volumeM3 ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`densityWaterMass-${index}`} type="number" step="0.001" defaultValue={row?.waterMassKg ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`densityAirMass-${index}`} type="number" step="0.001" defaultValue={row?.airMassKg ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`densityDryMass-${index}`} type="number" step="0.001" defaultValue={row?.dryMassKg ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`densityWaterDensity-${index}`} type="number" step="0.1" defaultValue={row?.waterDensityKgM3 ?? 998} className="input min-w-24" /></td><td className="px-3 py-2 font-semibold text-ink">{row ? row.densityKgM3 : "Save"}</td></tr>; })}</tbody>
                </table>
              </div>
              <div className="mt-4 text-sm font-semibold text-ink">Average density: {concreteDensity ? `${concreteDensity.averageDensityKgM3} kg/m3` : "Save"}</div>
              <div className="mt-5"><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={concreteDensity?.notes} className="input mt-1" /></div>
              <div className="mt-5 flex justify-end"><button className="btn-secondary">Save density data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(concreteDensity)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={concreteDensity ? `Average density is ${concreteDensity.averageDensityKgM3} kg/m3.` : "Save worksheet data first to calculate density."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isConcreteCoreTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Karrota betoni`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitConcreteCore} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Fletë Pune</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Përcaktimi i qëndrueshmërisë në shtypje të karrotave të betonit</h2>
              <p className="mt-1 text-sm text-muted">BS EN 12504-1:2019. Raporti zgjidhet automatikisht sipas raportit L/D të dimensioneve të futura.</p>
            </div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Nr. regjistrimi"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Kampioni"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Data e pranimit"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Elementi"><input name="element" defaultValue={concreteCore?.element ?? sample?.sampleDescription ?? ""} className="input" /></Field>
              <Field label="Data e marrjes në objekt"><input name="samplingDate" type="date" defaultValue={concreteCore?.samplingDate ?? sample?.dateReceived ?? ""} className="input" /></Field>
              <Field label="Data e betonimit"><input name="castingDate" type="date" defaultValue={concreteCore?.castingDate ?? sample?.concretingDate ?? ""} className="input" /></Field>
              <Field label="Fillimi i testimit"><input name="testStartDate" type="date" defaultValue={concreteCore?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Mbarimi i testimit"><input name="testEndDate" type="date" defaultValue={concreteCore?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Maturimi (ditë)"><input name="coreMaturity" type="number" defaultValue={concreteCore?.maturity ?? (concreteCore?.specimens?.[0]?.ageDays ? String(concreteCore.specimens[0].ageDays) : "")} className="input" placeholder="p.sh. 28; mbi 28 shfaqet >28" /></Field>
              <Field label="Madhësia max e grimcës"><input name="maximumAggregateSize" defaultValue={concreteCore?.maximumAggregateSize ?? ""} className="input" placeholder="p.sh. > 20 mm" /></Field>
              <Field label="Inspektimi vizual"><input name="visualInspection" defaultValue={concreteCore?.visualInspection ?? "OK"} className="input" /></Field>
              <Field label="Prani hekuri"><input name="reinforcement" defaultValue={concreteCore?.reinforcement ?? "PO - NË QENDËR / YES - IN THE MIDDLE"} className="input" /></Field>
              <Field label="Përgatitja e kampionit"><input name="preparationMethod" defaultValue={concreteCore?.preparationMethod ?? "ME PRERJE / CUTTING"} className="input" /></Field>
              <Field label="Klasa e rezistencës"><input name="resistanceClass" defaultValue={concreteCore?.resistanceClass ?? "-"} className="input" /></Field>
              <Field label="Operatori i marrjes së kampionit">
                <select name="samplingOperator" defaultValue={concreteCore?.samplingOperator ?? "LABORATORI / LABORATORY"} className="input">
                  {SAMPLING_OPERATORS.map((operator) => (
                    <option key={operator} value={operator}>{operator}</option>
                  ))}
                </select>
              </Field>
              <Field label="Standardi"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Tekniku"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={concreteCore?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Kontrolluar nga"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={concreteCore?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Vendi i testimit"><input name="testingLocation" defaultValue={concreteCore?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperatura"><input name="temperature" defaultValue={concreteCore?.temperature ?? ""} className="input" /></Field>
              <Field label="Lagështia"><input name="humidity" defaultValue={concreteCore?.humidity ?? ""} className="input" /></Field>
              <div className="md:col-span-3">
                <label className="text-sm font-medium text-ink">Pajisjet e përdorura</label>
                <input name="equipmentUsed" defaultValue={concreteCore?.equipmentUsed ?? "Peshore elektronike; Vizore metalike; Presë betoni Controls 2000 kN"} className="input mt-1" />
              </div>
            </div>
            <div className="p-5">
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Të dhënat e karrotave</h3>
                  <p className="mt-1 text-sm text-muted">Forca cilindrike llogaritet nga ngarkesa dhe sipërfaqja rrethore. Forca kubike konvertohet me koeficient 0.80 ose 0.83 sipas rezultatit.</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setCoreRowCount((count) => count + 1)} className="btn-secondary px-3">Shto karrotë</button>
                  <button type="button" onClick={() => setCoreRowCount((count) => Math.max(1, count - 1))} className="btn-secondary px-3">Hiq rresht</button>
                </div>
              </div>
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[1160px] text-left text-sm">
                  <thead className="table-head">
                    <tr><th className="px-3 py-2">Nr.</th><th className="px-3 py-2">Kodi</th><th className="px-3 py-2">Diametri [mm]</th><th className="px-3 py-2">Lartësia [mm]</th><th className="px-3 py-2">Pesha [kg]</th><th className="px-3 py-2">Ngarkesa [kN]</th><th className="px-3 py-2">L/D</th><th className="px-3 py-2">Densiteti [kg/m3]</th><th className="px-3 py-2">Shtypje cilindrike [MPa]</th><th className="px-3 py-2">Shtypje kubike [MPa]</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {Array.from({ length: coreRowCount }, (_, index) => {
                      const row = concreteCore?.specimens[index];
                      return (
                        <tr key={index}>
                          <td className="px-3 py-2 font-semibold text-ink">{index + 1}</td>
                          <td className="px-3 py-2"><input name={`coreCode-${index}`} defaultValue={row?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${index + 1}`} className="input min-w-32" /></td>
                          <td className="px-3 py-2"><input name={`coreDiameter-${index}`} type="number" step="0.1" defaultValue={row?.diameterMm ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`coreHeight-${index}`} type="number" step="0.1" defaultValue={row?.heightMm ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`coreWeight-${index}`} type="number" step="0.0001" defaultValue={row?.weightKg ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`coreLoad-${index}`} type="number" step="0.1" defaultValue={row?.loadKn ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2 font-semibold text-ink">{row?.heightDiameterRatio ?? "Ruaj"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{row?.densityKgM3 ?? "Ruaj"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{row?.cylindricalStrengthMpa ?? "Ruaj"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{row?.cubicStrengthMpa ?? "Ruaj"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
                <Info label="Lloji i raportit" value={concreteCore ? `Raporti ${concreteCore.reportRatioType}` : "Ruaj dimensionet"} />
                <Info label="Mesatarja cilindrike" value={concreteCore ? `${concreteCore.averageCylindricalStrengthMpa} MPa` : "Ruaj"} />
                <Info label="Mesatarja kubike" value={concreteCore ? `${concreteCore.averageCubicStrengthMpa} MPa` : "Ruaj"} />
              </div>
              <div className="mt-5"><label className="text-sm font-medium text-ink">Shënime</label><textarea name="notes" rows={4} defaultValue={concreteCore?.notes} className="input mt-1" /></div>
              <div className="mt-5 flex justify-end"><button className="btn-secondary">Ruaj të dhënat e karrotave</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(concreteCore)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={concreteCore ? `Raporti do të përdorë formatin ${concreteCore.reportRatioType === "1:2" ? "1 me 2" : concreteCore.reportRatioType === "1:1" ? "1 me 1" : "të përzier"}.` : "Ruaj të dhënat për të zgjedhur automatikisht raportin."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isJobMixTest) {
    const jobMixReport = store.reports.find((item) => item.testId === activeTest.id && item.reportKind === "job-mix");
    const candidates = jobMix ? jobMixOptimumCandidates(jobMix.dosages, jobMix.targetAirVoidsPercent) : [];
    return (
      <>
        <PageHeader title={`Receta e përzierjes — ${sample?.sampleCode ?? ""}`} description="Formulimi i recetës sipas BS EN 13108-1/-4/-20: përbërja, dozimet e bitumit dhe përcaktimet për secilin dozim." />
        <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
          <form onSubmit={submitJobMix} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Kodi i kampionit"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Emërtimi i kampionit"><input name="jobMixSampleName" defaultValue={jobMix?.sampleName ?? sample?.sampleType ?? ""} className="input" /></Field>
              <Field label="Brezi granulometrik i synuar">
                <select name="jobMixTarget" value={jobMixTarget} onChange={(event) => setJobMixTarget(event.target.value as AsphaltGradationTarget)} className="input">
                  {ASPHALT_GRADATION_TARGETS.map((target) => <option key={target} value={target}>{target}</option>)}
                </select>
              </Field>
              <Field label="Data e marrjes"><input name="jobMixSamplingDate" type="date" defaultValue={jobMix?.samplingDate ?? ""} className="input" /></Field>
              <Field label="Data e pranimit në lab."><input name="jobMixReceiptDate" type="date" defaultValue={jobMix?.receiptDate ?? sample?.dateReceived ?? ""} className="input" /></Field>
              <Field label="Data e hartimit të recetës"><input name="jobMixFormulationDate" type="date" defaultValue={jobMix?.formulationDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Tekniku"><EmployeeSelect name="jobMixTechnician" employees={activeEmployees} required value={jobMix?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Kontrolluar nga"><EmployeeSelect name="jobMixCheckedBy" employees={activeEmployees} value={jobMix?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Vendi i testimit"><input name="jobMixTestingLocation" defaultValue={jobMix?.testingLocation ?? "05/A Lab. i testimit të asfaltobetoneve / Asphalt testing laboratory"} className="input" /></Field>
              <Field label="Temperatura"><input name="jobMixTemperature" defaultValue={jobMix?.temperature ?? ""} className="input" /></Field>
              <Field label="Lagështia"><input name="jobMixHumidity" defaultValue={jobMix?.humidity ?? ""} className="input" /></Field>
            </div>

            <div className="space-y-5 p-5">
              <section className="rounded-md border border-line p-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">1. Përbërja e përzierjes</h3>
                <div className="mt-3 grid gap-4 md:grid-cols-3">
                  <Field label="Pesha e kampionit provë [g]">
                    <input name="jobMixSpecimenMass" type="number" step="1" value={jobMixSpecimenMassG} onChange={(event) => setJobMixSpecimenMassG(Number(event.target.value) || 0)} className="input" />
                  </Field>
                  <Field label="Densiteti i bitumit [g/cm³]"><input name="jobMixBitumenDensity" type="number" step="0.001" defaultValue={jobMix?.bitumenDensityGcm3 ?? DEFAULT_BITUMEN_DENSITY_GCM3} className="input" /></Field>
                  <Field label="Boshllëqet e synuara [%]"><input name="jobMixTargetVoids" type="number" step="0.1" defaultValue={jobMix?.targetAirVoidsPercent ?? 4} className="input" /></Field>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-sm font-medium text-ink">Fraksionet e agregatit</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setJobMixFractionCount((count) => Math.max(1, count - 1)); }} className="btn-secondary px-3 py-1 text-xs">−</button>
                    <button type="button" onClick={() => { setJobMixFractionCount((count) => count + 1); setJobMixProportions((values) => [...values, 0]); }} className="btn-secondary px-3 py-1 text-xs">+ fraksion</button>
                  </div>
                </div>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Fraksioni</th><th className="px-3 py-2">Pjesa [%]</th></tr></thead>
                    <tbody className="divide-y divide-line">{Array.from({ length: jobMixFractionCount }, (_, index) => (
                      <tr key={index}>
                        <td className="px-3 py-2"><input name={`jobMixFractionName-${index}`} defaultValue={jobMix?.fractions[index]?.name ?? JOB_MIX_DEFAULT_FRACTIONS[index]?.name ?? ""} className="input min-w-72" /></td>
                        <td className="px-3 py-2"><input name={`jobMixFractionPercent-${index}`} type="number" step="0.1" value={jobMixProportions[index] ?? 0} onChange={(event) => setJobMixProportions((values) => values.map((value, position) => (position === index ? Number(event.target.value) || 0 : value)))} className="input min-w-24" /></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <p className={`mt-3 text-sm font-semibold ${jobMixProportionTotal === 100 ? "text-lab-green" : "text-lab-red"}`}>
                  Kontrolli: {jobMixProportionTotal}% {jobMixProportionTotal === 100 ? "— në rregull" : "— fraksionet duhet të shumojnë 100%"}
                </p>
              </section>

              <section className="rounded-md border border-line p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">2. Dozimet e bitumit</h3>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setJobMixDosageCount((count) => Math.max(1, count - 1))} className="btn-secondary px-3 py-1 text-xs">−</button>
                    <button type="button" onClick={() => setJobMixDosageCount((count) => count + 1)} className="btn-secondary px-3 py-1 text-xs">+ dozim</button>
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted">Pesha e bitumit dhe e agregatit llogaritet nga pesha e kampionit provë; peshat e fraksioneve janë individuale, jo kumulative.</p>
                <div className="mt-3 space-y-5">{Array.from({ length: jobMixDosageCount }, (_, dosage) => {
                  const saved = jobMix?.dosages[dosage];
                  const bitumenPercent = saved?.bitumenPercent ?? JOB_MIX_DEFAULT_DOSAGES[dosage] ?? 0;
                  const preview = calculateJobMixDosageMasses(jobMixSpecimenMassG, bitumenPercent);
                  const previewFractions = calculateJobMixFractionMasses(preview.aggregateMassG, jobMixProportions.slice(0, jobMixFractionCount).map((proportionPercent) => ({ proportionPercent })));
                  return (
                    <div key={dosage} className="rounded-md border border-line bg-lab-steelwash p-3">
                      <div className="grid gap-3 md:grid-cols-4">
                        <Field label={`Dozimi ${dosage + 1} — bitumi [%]`}><input name={`jobMixBitumen-${dosage}`} type="number" step="0.1" defaultValue={bitumenPercent || ""} className="input" /></Field>
                        <Info label="Bitumi" value={`${preview.bitumenMassG} g`} />
                        <Info label="Agregati" value={`${preview.aggregateMassG} g`} />
                        <Info label="Kontrolli" value={`${round(preview.bitumenMassG + previewFractions.reduce((sum, value) => sum + value, 0), 1)} g`} />
                      </div>
                      {previewFractions.length ? (
                        <p className="mt-2 text-xs text-muted">Peshat e fraksioneve: {previewFractions.map((mass, index) => `${jobMix?.fractions[index]?.name ?? JOB_MIX_DEFAULT_FRACTIONS[index]?.name ?? `F${index + 1}`} ${mass} g`).join(" · ")}</p>
                      ) : null}

                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[760px] text-left text-xs">
                          <thead className="table-head"><tr><th className="px-2 py-1">Densiteti Marshall — mostra</th><th className="px-2 py-1">Ajër [g]</th><th className="px-2 py-1">Ujë [g]</th><th className="px-2 py-1">SSD [g]</th><th className="px-2 py-1">T [°C]</th><th className="px-2 py-1">Gmb [g/cm³]</th></tr></thead>
                          <tbody className="divide-y divide-line">{Array.from({ length: 3 }, (_, specimen) => { const row = saved?.marshallDensity[specimen]; return (
                            <tr key={specimen}>
                              <td className="px-2 py-1 font-semibold">{specimen + 1}</td>
                              <td className="px-2 py-1"><input name={`jmDensityAir-${dosage}-${specimen}`} type="number" step="0.1" defaultValue={row?.airMassG ?? ""} className="input min-w-24" /></td>
                              <td className="px-2 py-1"><input name={`jmDensityWater-${dosage}-${specimen}`} type="number" step="0.1" defaultValue={row?.waterMassG ?? ""} className="input min-w-24" /></td>
                              <td className="px-2 py-1"><input name={`jmDensitySsd-${dosage}-${specimen}`} type="number" step="0.1" defaultValue={row?.ssdMassG ?? ""} className="input min-w-24" /></td>
                              <td className="px-2 py-1"><input name={`jmDensityTemp-${dosage}-${specimen}`} type="number" step="0.1" defaultValue={row?.waterTemperatureC ?? 20} className="input min-w-20" /></td>
                              <td className="px-2 py-1 font-semibold">{row?.bulkDensityGcm3 ?? "Ruaj"}</td>
                            </tr>
                          ); })}</tbody>
                        </table>
                      </div>

                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[760px] text-left text-xs">
                          <thead className="table-head"><tr><th className="px-2 py-1">Densiteti maksimal — mostra</th><th className="px-2 py-1">Konglomerati [g]</th><th className="px-2 py-1">Piknometri [g]</th><th className="px-2 py-1">Pik. + ujë [g]</th><th className="px-2 py-1">Pik. + mostër + ujë [g]</th><th className="px-2 py-1">Dmax [g/cm³]</th></tr></thead>
                          <tbody className="divide-y divide-line">{Array.from({ length: 3 }, (_, specimen) => { const row = saved?.maximumDensity[specimen]; return (
                            <tr key={specimen}>
                              <td className="px-2 py-1 font-semibold">{specimen + 1}</td>
                              <td className="px-2 py-1"><input name={`jmMaxConglomerate-${dosage}-${specimen}`} type="number" step="0.1" defaultValue={row?.conglomerateMassG ?? ""} className="input min-w-24" /></td>
                              <td className="px-2 py-1"><input name={`jmMaxPyc-${dosage}-${specimen}`} type="number" step="0.1" defaultValue={row?.pycnometerMassG ?? ""} className="input min-w-24" /></td>
                              <td className="px-2 py-1"><input name={`jmMaxPycWater-${dosage}-${specimen}`} type="number" step="0.1" defaultValue={row?.pycnometerWaterMassG ?? ""} className="input min-w-24" /></td>
                              <td className="px-2 py-1"><input name={`jmMaxPycSampleWater-${dosage}-${specimen}`} type="number" step="0.1" defaultValue={row?.pycnometerSampleWaterMassG ?? ""} className="input min-w-24" /></td>
                              <td className="px-2 py-1 font-semibold">{row?.maximumDensityGcm3 ?? "Ruaj"}<input type="hidden" name={`jmMaxTemp-${dosage}-${specimen}`} value={row?.waterTemperatureC ?? 20} /></td>
                            </tr>
                          ); })}</tbody>
                        </table>
                      </div>

                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[760px] text-left text-xs">
                          <thead className="table-head"><tr><th className="px-2 py-1">Stabiliteti — mostra</th><th className="px-2 py-1">Lartësia [mm]</th><th className="px-2 py-1">Stab. i matur [kN]</th><th className="px-2 py-1">Rrjedhshmëria [mm]</th><th className="px-2 py-1">Koef.</th><th className="px-2 py-1">Stab. korr. [kN]</th></tr></thead>
                          <tbody className="divide-y divide-line">{Array.from({ length: 3 }, (_, specimen) => { const row = saved?.marshallStability[specimen]; const outOfRange = row && row.heightMm > 0 && !isMarshallHeightInRange(row.heightMm); return (
                            <tr key={specimen}>
                              <td className="px-2 py-1 font-semibold">{specimen + 1}</td>
                              <td className="px-2 py-1"><input name={`jmStabilityHeight-${dosage}-${specimen}`} type="number" step="0.1" defaultValue={row?.heightMm ?? ""} className="input min-w-24" /></td>
                              <td className="px-2 py-1"><input name={`jmStabilityMeasured-${dosage}-${specimen}`} type="number" step="0.01" defaultValue={row?.measuredStabilityKn ?? ""} className="input min-w-24" /></td>
                              <td className="px-2 py-1"><input name={`jmStabilityFlow-${dosage}-${specimen}`} type="number" step="0.01" defaultValue={row?.flowMm ?? ""} className="input min-w-24" /></td>
                              <td className={`px-2 py-1 ${outOfRange ? "text-lab-red" : ""}`}>{row?.correctionCoefficient ?? "Ruaj"}{outOfRange ? " ⚠" : ""}</td>
                              <td className="px-2 py-1 font-semibold">{row?.correctedStabilityKn ?? "Ruaj"}</td>
                            </tr>
                          ); })}</tbody>
                        </table>
                      </div>

                      {saved ? (
                        <div className="mt-3 grid gap-2 text-xs md:grid-cols-5">
                          <InfoInline label="Gmb mes." value={`${saved.averageBulkDensityGcm3} g/cm³`} />
                          <InfoInline label="Dmax mes." value={`${saved.averageMaximumDensityGcm3} g/cm³`} />
                          <InfoInline label="Boshllëqe" value={`${saved.airVoidsPercent}%`} />
                          <InfoInline label="Stab. korr." value={`${saved.averageCorrectedStabilityKn} kN`} />
                          <InfoInline label="VMA" value={`${saved.vmaPercent}%`} />
                        </div>
                      ) : null}
                    </div>
                  );
                })}</div>
              </section>

              <section className="rounded-md border border-line p-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">3. Dozimi i adoptuar</h3>
                {candidates.length ? (
                  <ul className="mt-2 space-y-1 text-sm text-ink">
                    {candidates.map((candidate) => (
                      <li key={candidate.basis}>
                        {candidate.basis === "max-stability" ? "Stabiliteti maksimal" : candidate.basis === "max-density" ? "Densiteti maksimal" : `Boshllëqet pranë ${jobMix?.targetAirVoidsPercent ?? 4}%`}
                        : <strong>{candidate.bitumenPercent}%</strong> <span className="text-muted">({candidate.value})</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted">Ruani përcaktimet për të parë dozimet kandidate.</p>
                )}
                <p className="mt-2 text-xs leading-snug text-muted">
                  Kandidatët rrallë përputhen dhe zgjedhja është gjykim inxhinierik, jo rezultat i llogaritjes — shënojeni dozimin e adoptuar dhe bazën e tij.
                </p>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <Field label="Dozimi i adoptuar [%]"><input name="jobMixOptimum" type="number" step="0.1" defaultValue={jobMix?.optimumBitumenPercent ?? ""} className="input" /></Field>
                  <Field label="Baza e zgjedhjes"><input name="jobMixOptimumBasis" defaultValue={jobMix?.optimumBasis ?? ""} placeholder="p.sh. boshllëqet 4% dhe stabiliteti" className="input" /></Field>
                </div>
              </section>

              <div>
                <label className="text-sm font-medium text-ink">Shënime</label>
                <textarea name="jobMixNotes" rows={4} defaultValue={jobMix?.notes} className="input mt-1" />
                <div className="mt-5 flex justify-end"><button className="btn-secondary">Ruaj recetën</button></div>
              </div>
            </div>
          </fieldset></form>
          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <TestActionsSidebar sampleId={sample?.id} ready={Boolean(jobMix)} activeTest={activeTest} reportId={undefined} complete={complete} generateReport={() => generateAsphaltReport("job-mix")} message={jobMix ? `${jobMix.dosages.length} dozime të regjistruara${jobMix.optimumBitumenPercent ? `, adoptuar ${jobMix.optimumBitumenPercent}%` : ""}.` : "Ruani fillimisht përbërjen dhe dozimet."} canEdit={canEditWorksheet} canGenerateReport={canGenerateAsphaltReport("job-mix")} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Raporti</h2>
              <div className="mt-4 grid gap-2">
                <AsphaltReportButton label="Receta e përzierjes" report={jobMixReport} canGenerate={canGenerateAsphaltReport("job-mix")} onClick={() => generateAsphaltReport("job-mix")} />
              </div>
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isAsphaltTest) {
    const asphaltReports = {
      "bitumen-content": store.reports.find((item) => item.testId === activeTest.id && item.reportKind === "bitumen-content"),
      granulometry: store.reports.find((item) => item.testId === activeTest.id && item.reportKind === "granulometry"),
      "marshall-density": store.reports.find((item) => item.testId === activeTest.id && item.reportKind === "marshall-density"),
      "marshall-stability": store.reports.find((item) => item.testId === activeTest.id && item.reportKind === "marshall-stability"),
      compaction: store.reports.find((item) => item.testId === activeTest.id && item.reportKind === "compaction")
    };
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Asfaltobeton`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitAsphalt} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Fletë Pune / Worksheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Vetitë fiziko-mekanike të asfaltobetonit</h2>
              <p className="mt-1 text-sm text-muted">Një fletë pune ruan të dhënat për % bitumi, granulometri, densitet Marshall, stabilitet Marshall dhe kompaktesim.</p>
            </div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Kodi i kampionit"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Kampioni"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Lloji i asfaltit">
                <select name="mixtureKind" defaultValue={asphalt?.mixtureKind ?? (sample?.sampleType.includes("Binder") && sample.sampleType.includes("Tapet") ? "Tapet + Binder" : sample?.sampleType.includes("Binder") ? "Binder" : "Tapet")} className="input">
                  <option value="Tapet">Tapet</option>
                  <option value="Binder">Binder</option>
                  <option value="Tapet + Binder">Tapet + Binder</option>
                </select>
              </Field>
              <Field label="Brezi granulometrik (EN 13108-1)">
                <select
                  name="gradationTarget"
                  value={gradationTarget}
                  onChange={(event) => setGradationTarget(event.target.value as AsphaltGradationTarget)}
                  className="input"
                >
                  {ASPHALT_GRADATION_TARGETS.map((target) => <option key={target} value={target}>{target}</option>)}
                </select>
              </Field>
              <Field label="Vendi i marrjes"><input name="samplingLocation" defaultValue={asphalt?.samplingLocation ?? project?.location ?? ""} className="input" /></Field>
              <Field label="Datë asfaltimi"><input name="asphaltDate" type="date" defaultValue={asphalt?.asphaltDate ?? sample?.dateReceived ?? ""} className="input" /></Field>
              <Field label="Data e pranimit"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Fillimi i testimit"><input name="testStartDate" type="date" defaultValue={asphalt?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Mbarimi i testimit"><input name="testEndDate" type="date" defaultValue={asphalt?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Standardet"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Tekniku"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={asphalt?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Kontrolluar nga"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={asphalt?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Vendi i testimit"><input name="testingLocation" defaultValue={asphalt?.testingLocation ?? "05/A Lab. i testimit të asfaltobetoneve / Asphalt testing laboratory"} className="input" /></Field>
              <Field label="Temperatura"><input name="temperature" defaultValue={asphalt?.temperature ?? ""} className="input" /></Field>
              <Field label="Lagështia"><input name="humidity" defaultValue={asphalt?.humidity ?? ""} className="input" /></Field>
            </div>

            <div className="grid gap-5 p-5">
              <section className="rounded-md border border-line p-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">1. Përmbajtja e bitumit</h3>
                <div className="mt-3 grid gap-3 md:grid-cols-4">
                  <Field label="Koshi + filter [g]"><input name="bitumenBasketFilter" type="number" step="0.1" defaultValue={asphalt?.bitumen.basketFilterMassG ?? ""} className="input" /></Field>
                  <Field label="Para ekstraktimit [g]"><input name="bitumenBefore" type="number" step="0.1" defaultValue={asphalt?.bitumen.beforeExtractionMassG ?? ""} className="input" /></Field>
                  <Field label="Pas ekstraktimit [g]"><input name="bitumenAfter" type="number" step="0.1" defaultValue={asphalt?.bitumen.afterExtractionMassG ?? ""} className="input" /></Field>
                  <Field label="Filer [g]"><input name="bitumenFiller" type="number" step="0.1" defaultValue={asphalt?.bitumen.fillerMassG ?? ""} className="input" /></Field>
                </div>
                <div className="mt-3 grid gap-3 text-sm md:grid-cols-4">
                  <Info label="Masa e bitumit" value={asphalt ? `${asphalt.bitumen.bitumenMassG} g` : "Ruaj"} />
                  <Info label="% bitumi në konglomerat" value={asphalt ? `${asphalt.bitumen.bitumenContentPercent}%` : "Ruaj"} />
                  <Info label="% bitumi në agregat" value={asphalt ? `${asphalt.bitumen.bitumenOnAggregatePercent}%` : "Ruaj"} />
                </div>
              </section>

              <section className="rounded-md border border-line p-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">2. Granulometria pas ekstraktimit</h3>
                <p className="mt-1 text-xs leading-snug text-muted">
                  Brezi i pranimit zgjidhet i plotë nga kurba e caktuar — jo sitë pas site. Kolona &ldquo;Limiti i projektit&rdquo; e zëvendëson brezin standard
                  vetëm atje ku plotësohet; sitat pa brez shënohen &ldquo;—&rdquo; dhe nuk vlerësohen.
                </p>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[1100px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Sita [mm]</th><th className="px-3 py-2">Mbetja [g]</th><th className="px-3 py-2">Mbetja progresive [g]</th><th className="px-3 py-2">Mbetja progresive [%]</th><th className="px-3 py-2">Kalimi [%]</th><th className="px-3 py-2">Brezi {gradationTarget}</th><th className="px-3 py-2">Limiti i projektit min</th><th className="px-3 py-2">maks</th><th className="px-3 py-2">Vlerësimi</th></tr></thead>
                    <tbody className="divide-y divide-line">{asphaltSieveSizes.map((sieve, index) => {
                      const row = asphalt?.granulometry[index];
                      const standardLimit = limitAtSieve(sieve, gradationTarget);
                      const savedProjectLimit = asphalt?.projectGradationLimits?.find((limit) => limit.sieveSizeMm === sieve);
                      const effectiveLimit = savedProjectLimit ?? standardLimit;
                      const verdict = gradationVerdict(row?.cumulativePassingPercent, effectiveLimit);
                      return <tr key={sieve}><td className="px-3 py-2 font-semibold">{sieve}</td><td className="px-3 py-2"><input name={`asphaltRetained-${index}`} type="number" step="0.1" defaultValue={row?.retainedMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2">{row?.cumulativeRetainedMassG ?? "Ruaj"}</td><td className="px-3 py-2">{row?.cumulativeRetainedPercent ?? "Ruaj"}</td><td className="px-3 py-2 font-semibold">{row?.cumulativePassingPercent ?? "Ruaj"}</td><td className="px-3 py-2 text-muted">{formatLimit(standardLimit)}</td><td className="px-3 py-2"><input name={`gradationLimitMin-${index}`} type="number" step="0.1" defaultValue={savedProjectLimit?.minPercent ?? ""} placeholder={standardLimit ? String(standardLimit.minPercent) : "—"} className="input min-w-20" /></td><td className="px-3 py-2"><input name={`gradationLimitMax-${index}`} type="number" step="0.1" defaultValue={savedProjectLimit?.maxPercent ?? ""} placeholder={standardLimit ? String(standardLimit.maxPercent) : "—"} className="input min-w-20" /></td><td className={`px-3 py-2 font-semibold ${verdict === "outside" ? "text-lab-red" : verdict === "within" ? "text-lab-green" : "text-muted"}`}>{verdict === "outside" ? "Jashtë brezit" : verdict === "within" ? "Brenda" : "—"}</td></tr>;
                    })}</tbody>
                  </table>
                </div>
                {gradationAssessment ? (
                  <p className={`mt-3 text-sm font-semibold ${gradationAssessment.conforms === false ? "text-lab-red" : gradationAssessment.conforms ? "text-lab-green" : "text-muted"}`}>
                    {gradationAssessment.conforms === false
                      ? `Jashtë brezit në ${gradationAssessment.outside} nga ${gradationAssessment.judged} sita të vlerësuara.`
                      : gradationAssessment.conforms
                        ? `Brenda brezit në të ${gradationAssessment.judged} sitat e vlerësuara.`
                        : "Asnjë sitë e vlerësuar — brezi nuk mbulon sitat e matura."}
                  </p>
                ) : null}
              </section>

              <section className="rounded-md border border-line p-4">
                <RowsToolbar title="3. Densiteti Marshall" rowCount={asphaltDensityRows} setRowCount={setAsphaltDensityRows} />
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Mostra</th><th className="px-3 py-2">Pesha në ajër [g]</th><th className="px-3 py-2">Pesha në ujë [g]</th><th className="px-3 py-2">Pesha SSD [g]</th><th className="px-3 py-2">Temp. ujit [°C]</th><th className="px-3 py-2">Densiteti [g/cm3]</th></tr></thead>
                    <tbody className="divide-y divide-line">{Array.from({ length: asphaltDensityRows }, (_, index) => { const row = asphalt?.marshallDensity[index]; return <tr key={index}><td className="px-3 py-2"><input name={`densityNo-${index}`} defaultValue={row?.specimenNo ?? `${index + 1}`} className="input min-w-20" /></td><td className="px-3 py-2"><input name={`densityAir-${index}`} type="number" step="0.1" defaultValue={row?.airMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`densityWater-${index}`} type="number" step="0.1" defaultValue={row?.waterMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`densitySsd-${index}`} type="number" step="0.1" defaultValue={row?.ssdMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`densityTemp-${index}`} type="number" step="0.1" defaultValue={row?.waterTemperatureC ?? 20} className="input min-w-24" /></td><td className="px-3 py-2 font-semibold">{row?.bulkDensityGcm3 ?? "Ruaj"}</td></tr>; })}</tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-md border border-line p-4">
                <RowsToolbar title="4. Densiteti specifik maksimal" rowCount={asphaltMaxDensityRows} setRowCount={setAsphaltMaxDensityRows} />
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[980px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Mostra</th><th className="px-3 py-2">Konglomerati [g]</th><th className="px-3 py-2">Piknometri [g]</th><th className="px-3 py-2">Piknometri + ujë [g]</th><th className="px-3 py-2">Piknometri + kongl. + ujë [g]</th><th className="px-3 py-2">Dmax [g/cm3]</th></tr></thead>
                    <tbody className="divide-y divide-line">{Array.from({ length: asphaltMaxDensityRows }, (_, index) => { const row = asphalt?.maximumDensity[index]; return <tr key={index}><td className="px-3 py-2"><input name={`maxNo-${index}`} defaultValue={row?.specimenNo ?? `${index + 1}`} className="input min-w-20" /></td><td className="px-3 py-2"><input name={`maxConglomerate-${index}`} type="number" step="0.1" defaultValue={row?.conglomerateMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`maxPyc-${index}`} type="number" step="0.1" defaultValue={row?.pycnometerMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`maxPycWater-${index}`} type="number" step="0.1" defaultValue={row?.pycnometerWaterMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`maxPycSampleWater-${index}`} type="number" step="0.1" defaultValue={row?.pycnometerSampleWaterMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2 font-semibold">{row?.maximumDensityGcm3 ?? "Ruaj"}<input type="hidden" name={`maxTemp-${index}`} value={row?.waterTemperatureC ?? 20} /></td></tr>; })}</tbody>
                  </table>
                </div>
                <div className="mt-3 text-sm font-semibold text-ink">Boshllëqet në ajër: {asphalt ? `${asphalt.summaries.airVoidsPercent}%` : "Ruaj"}</div>
              </section>

              <section className="rounded-md border border-line p-4">
                <RowsToolbar title="5. Stabiliteti Marshall" rowCount={asphaltStabilityRows} setRowCount={setAsphaltStabilityRows} />
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Mostra</th><th className="px-3 py-2">Lartësia [mm]</th><th className="px-3 py-2">Stabiliteti i matur [kN]</th><th className="px-3 py-2">Rrjedhshmëria [mm]</th><th className="px-3 py-2">Koef.</th><th className="px-3 py-2">Stabiliteti korr. [kN]</th><th className="px-3 py-2">MQ [kN/mm]</th></tr></thead>
                    <tbody className="divide-y divide-line">{Array.from({ length: asphaltStabilityRows }, (_, index) => { const row = asphalt?.marshallStability[index]; return <tr key={index}><td className="px-3 py-2"><input name={`stabilityNo-${index}`} defaultValue={row?.specimenNo ?? `${index + 1}`} className="input min-w-20" /></td><td className="px-3 py-2"><input name={`stabilityHeight-${index}`} type="number" step="0.1" defaultValue={row?.heightMm ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`stabilityMeasured-${index}`} type="number" step="0.01" defaultValue={row?.measuredStabilityKn ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`stabilityFlow-${index}`} type="number" step="0.01" defaultValue={row?.flowMm ?? ""} className="input min-w-24" /></td><td className="px-3 py-2">{row?.correctionCoefficient ?? "Ruaj"}</td><td className="px-3 py-2 font-semibold">{row?.correctedStabilityKn ?? "Ruaj"}</td><td className="px-3 py-2 font-semibold">{row?.marshallQuotientKnMm ?? "Ruaj"}</td></tr>; })}</tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-md border border-line p-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">6. Kompaktesimi me parafinë</h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[1050px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Shtresa</th><th className="px-3 py-2">Lartësia [cm]</th><th className="px-3 py-2">Pesha në ajër [g]</th><th className="px-3 py-2">Mostra + parafinë në ajër [g]</th><th className="px-3 py-2">Mostra + parafinë në ujë [g]</th><th className="px-3 py-2">G parafinës</th><th className="px-3 py-2">Dmax [g/cm3]</th><th className="px-3 py-2">Gmb [g/cm3]</th><th className="px-3 py-2">Kompaktesimi [%]</th></tr></thead>
                    <tbody className="divide-y divide-line">{(["Bazë", "Binder", "Tapet"] as const).map((layer) => { const row = asphalt?.compaction.find((item) => item.layer === layer); return <tr key={layer}><td className="px-3 py-2 font-semibold">{layer}</td><td className="px-3 py-2"><input name={`compactionHeight-${layer}`} type="number" step="0.1" defaultValue={row?.heightCm ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`compactionAir-${layer}`} type="number" step="0.1" defaultValue={row?.specimenAirMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`compactionParaffinAir-${layer}`} type="number" step="0.1" defaultValue={row?.specimenParaffinAirMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`compactionParaffinWater-${layer}`} type="number" step="0.1" defaultValue={row?.specimenParaffinWaterMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`compactionParaffinSg-${layer}`} type="number" step="0.01" defaultValue={row?.paraffinSpecificGravity ?? 0.9} className="input min-w-20" /></td><td className="px-3 py-2"><input name={`compactionMaxDensity-${layer}`} type="number" step="0.001" defaultValue={row?.maximumDensityGcm3 ?? asphalt?.summaries.averageMaximumDensityGcm3 ?? ""} className="input min-w-24" /></td><td className="px-3 py-2 font-semibold">{row?.bulkSpecificGravityGcm3 ?? "Ruaj"}</td><td className="px-3 py-2 font-semibold">{row?.compactionPercent ?? "Ruaj"}</td></tr>; })}</tbody>
                  </table>
                </div>
              </section>

              <div>
                <label className="text-sm font-medium text-ink">Shënime</label>
                <textarea name="notes" rows={4} defaultValue={asphalt?.notes} className="input mt-1" />
                <div className="mt-5 flex justify-end"><button className="btn-secondary">Ruaj fletën e asfaltit</button></div>
              </div>
            </div>
          </fieldset></form>
          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <TestActionsSidebar sampleId={sample?.id} ready={Boolean(asphalt)} activeTest={activeTest} reportId={undefined} complete={complete} generateReport={() => generateAsphaltReport("bitumen-content")} message={asphalt ? `Bitum ${asphalt.bitumen.bitumenContentPercent}%, dendësi mesatare ${asphalt.summaries.averageBulkDensityGcm3} g/cm3.` : "Ruani fillimisht të dhënat e fletës së asfaltit."} canEdit={canEditWorksheet} canGenerateReport={canGenerateAsphaltReport("bitumen-content")} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Raportet nga e njëjta fletë pune</h2>
              <div className="mt-4 grid gap-2">
                <AsphaltReportButton label="% Bitumi" report={asphaltReports["bitumen-content"]} canGenerate={canGenerateAsphaltReport("bitumen-content")} onClick={() => generateAsphaltReport("bitumen-content")} />
                <AsphaltReportButton label="Granulometri" report={asphaltReports.granulometry} canGenerate={canGenerateAsphaltReport("granulometry")} onClick={() => generateAsphaltReport("granulometry")} />
                <AsphaltReportButton label="Densiteti Marshall" report={asphaltReports["marshall-density"]} canGenerate={canGenerateAsphaltReport("marshall-density")} onClick={() => generateAsphaltReport("marshall-density")} />
                <AsphaltReportButton label="Stabiliteti Marshall" report={asphaltReports["marshall-stability"]} canGenerate={canGenerateAsphaltReport("marshall-stability")} onClick={() => generateAsphaltReport("marshall-stability")} />
                <AsphaltReportButton label="Kompaktesimi" report={asphaltReports.compaction} canGenerate={canGenerateAsphaltReport("compaction")} onClick={() => generateAsphaltReport("compaction")} />
              </div>
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isIndirectTensileTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Indirect tensile`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitConcreteIndirectTensile} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4"><div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div><h2 className="mt-1 text-lg font-semibold text-ink">Rezistenca në tërheqje indirekte</h2><p className="mt-1 text-sm text-muted">BS EN 12390-6:2009. fct = 2F / (π x L x d), with F in N.</p></div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Date received"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Casting date"><input name="castingDate" type="date" defaultValue={concreteIndirectTensile?.castingDate ?? ""} className="input" /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={concreteIndirectTensile?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={concreteIndirectTensile?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Curing / age"><input name="curingMethod" defaultValue={concreteIndirectTensile?.curingMethod ?? ""} className="input" /></Field>
              <Field label="Surface moisture condition"><input name="surfaceCondition" defaultValue={concreteIndirectTensile?.surfaceCondition ?? ""} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={concreteIndirectTensile?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={concreteIndirectTensile?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={concreteIndirectTensile?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={concreteIndirectTensile?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={concreteIndirectTensile?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="p-5">
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[1120px] text-left text-sm">
                  <thead className="table-head"><tr><th className="px-3 py-2">Sample</th><th className="px-3 py-2">Contact length L [mm]</th><th className="px-3 py-2">Cross-section d [mm]</th><th className="px-3 py-2">Maximum load F [N]</th><th className="px-3 py-2">Failure type</th><th className="px-3 py-2">fct [MPa]</th></tr></thead>
                  <tbody className="divide-y divide-line">{[1, 2, 3].map((index) => { const row = concreteIndirectTensile?.specimens[index - 1]; return <tr key={index}><td className="px-3 py-2"><input name={`splitCode-${index}`} defaultValue={row?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${index}`} className="input min-w-32" /></td><td className="px-3 py-2"><input name={`splitLength-${index}`} type="number" step="0.1" defaultValue={row?.contactLengthMm ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`splitCross-${index}`} type="number" step="0.1" defaultValue={row?.crossSectionMm ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`splitLoad-${index}`} type="number" step="1" defaultValue={row?.maximumLoadN ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`splitFailure-${index}`} defaultValue={row?.failureType ?? ""} className="input min-w-36" /></td><td className="px-3 py-2 font-semibold text-ink">{row ? row.tensileStrengthMpa : "Save"}</td></tr>; })}</tbody>
                </table>
              </div>
              <div className="mt-4 text-sm font-semibold text-ink">Average indirect tensile strength: {concreteIndirectTensile ? `${concreteIndirectTensile.averageTensileStrengthMpa} MPa` : "Save"}</div>
              <div className="mt-5"><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={concreteIndirectTensile?.notes} className="input mt-1" /></div>
              <div className="mt-5 flex justify-end"><button className="btn-secondary">Save indirect tensile data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(concreteIndirectTensile)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={concreteIndirectTensile ? `Average indirect tensile strength is ${concreteIndirectTensile.averageTensileStrengthMpa} MPa.` : "Save worksheet data first to calculate indirect tensile strength."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isWaterPenetrationTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Water penetration`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitConcreteWaterPenetration} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4"><div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div><h2 className="mt-1 text-lg font-semibold text-ink">Depërtimi i ujit në betonin e ngurtësuar</h2><p className="mt-1 text-sm text-muted">BS EN 12390-8:2019. Record the maximum depth of water penetration for up to three specimens.</p></div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Date received"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Casting date"><input name="castingDate" type="date" defaultValue={concreteWater?.castingDate ?? ""} className="input" /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={concreteWater?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={concreteWater?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Curing period"><input name="curingMethod" defaultValue={concreteWater?.curingMethod ?? ""} className="input" /></Field>
              {/* The direction is an arrow on the certificate, not a sentence —
                  water is driven up into the moulded face. Offering it as a
                  choice is what stops one worksheet reading "lart", the next
                  "nga poshte lart" and a third nothing at all. Anything typed
                  into the free-text box this replaces stays selectable, so no
                  worksheet loses what it already recorded. */}
              <Field label="Water pressure direction">
                <select name="pressureDirection" defaultValue={concreteWater?.pressureDirection ?? ""} className="input">
                  <option value="">—</option>
                  <option value="↑">↑ &nbsp;Lart / Upwards</option>
                  {concreteWater?.pressureDirection && concreteWater.pressureDirection !== "↑" ? (
                    <option value={concreteWater.pressureDirection}>{concreteWater.pressureDirection}</option>
                  ) : null}
                </select>
              </Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={concreteWater?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={concreteWater?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={concreteWater?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={concreteWater?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={concreteWater?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="p-5">
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[980px] text-left text-sm">
                  <thead className="table-head"><tr><th className="px-3 py-2">Parameter</th><th className="px-3 py-2">Unit</th>{[1, 2, 3].map((index) => <th key={index} className="px-3 py-2">Sample {index}</th>)}<th className="px-3 py-2">Average</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    <ConcreteWaterRow label="Code" names={[1, 2, 3].map((i) => `waterSpecimenCode-${i}`)} values={[1, 2, 3].map((i) => concreteWater?.specimens[i - 1]?.specimenCode)} />
                    <ConcreteWaterRow label="Length" unit="mm" type="number" names={[1, 2, 3].map((i) => `waterLength-${i}`)} values={[1, 2, 3].map((i) => concreteWater?.specimens[i - 1]?.lengthMm)} />
                    <ConcreteWaterRow label="Width" unit="mm" type="number" names={[1, 2, 3].map((i) => `waterWidth-${i}`)} values={[1, 2, 3].map((i) => concreteWater?.specimens[i - 1]?.widthMm)} />
                    <ConcreteWaterRow label="Height" unit="mm" type="number" names={[1, 2, 3].map((i) => `waterHeight-${i}`)} values={[1, 2, 3].map((i) => concreteWater?.specimens[i - 1]?.heightMm)} />
                    <ConcreteWaterRow label="Maximum water penetration" unit="mm" type="number" names={[1, 2, 3].map((i) => `waterPenetration-${i}`)} values={[1, 2, 3].map((i) => concreteWater?.specimens[i - 1]?.maxPenetrationMm)} average={concreteWater?.averagePenetrationMm} />
                  </tbody>
                </table>
              </div>
              <div className="mt-5"><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={concreteWater?.notes} className="input mt-1" /></div>
              <div className="mt-5 flex justify-end"><button className="btn-secondary">Save water penetration data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(concreteWater)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={concreteWater ? `Average water penetration is ${concreteWater.averagePenetrationMm} mm.` : "Save worksheet data first to calculate average penetration."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isFlexuralTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Flexural strength`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitConcreteFlexural} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4"><div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div><h2 className="mt-1 text-lg font-semibold text-ink">Rezistenca në përkulje / Flexural Strength</h2><p className="mt-1 text-sm text-muted">BS EN 12390-5:2019. Two-point apparatus formula: f = F x l / (d1 x d2²).</p></div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Date received"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Casting date"><input name="castingDate" type="date" defaultValue={concreteFlexural?.castingDate ?? ""} className="input" /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={concreteFlexural?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={concreteFlexural?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Apparatus type"><input name="apparatusType" defaultValue={concreteFlexural?.apparatusType ?? "Aparat dy-pikësor / Two point apparatus"} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={concreteFlexural?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={concreteFlexural?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={concreteFlexural?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={concreteFlexural?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={concreteFlexural?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="p-5">
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[1280px] text-left text-sm">
                  <thead className="table-head"><tr><th className="px-3 py-2">Sample</th><th className="px-3 py-2">Width [mm]</th><th className="px-3 py-2">Length [mm]</th><th className="px-3 py-2">Thickness [mm]</th><th className="px-3 py-2">Weight [kg]</th><th className="px-3 py-2">Span [mm]</th><th className="px-3 py-2">Max load [kN]</th><th className="px-3 py-2">Volume [m3]</th><th className="px-3 py-2">Density [kg/m3]</th><th className="px-3 py-2">Flexural strength [MPa]</th></tr></thead>
                  <tbody className="divide-y divide-line">{[1, 2, 3].map((index) => { const row = concreteFlexural?.specimens[index - 1]; return <tr key={index}><td className="px-3 py-2"><input name={`flexSpecimenCode-${index}`} defaultValue={row?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${index}`} className="input min-w-32" /></td><td className="px-3 py-2"><input name={`flexWidth-${index}`} type="number" step="0.1" defaultValue={row?.widthMm ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`flexLength-${index}`} type="number" step="0.1" defaultValue={row?.lengthMm ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`flexThickness-${index}`} type="number" step="0.1" defaultValue={row?.thicknessMm ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`flexWeight-${index}`} type="number" step="0.01" defaultValue={row?.weightKg ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`flexSpan-${index}`} type="number" step="1" defaultValue={row?.spanMm ?? 450} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`flexLoad-${index}`} type="number" step="0.01" defaultValue={row?.maximumLoadKn ?? ""} className="input min-w-24" /></td><td className="px-3 py-2 font-semibold text-ink">{row ? row.volumeM3 : "Save"}</td><td className="px-3 py-2 font-semibold text-ink">{row ? row.apparentDensityKgM3 : "Save"}</td><td className="px-3 py-2 font-semibold text-ink">{row ? row.flexuralStrengthMpa : "Save"}</td></tr>; })}</tbody>
                </table>
              </div>
              <div className="mt-4 text-sm font-semibold text-ink">Average flexural strength: {concreteFlexural ? `${concreteFlexural.averageFlexuralStrengthMpa} MPa` : "Save"}</div>
              <div className="mt-5"><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={concreteFlexural?.notes} className="input mt-1" /></div>
              <div className="mt-5 flex justify-end"><button className="btn-secondary">Save flexural data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(concreteFlexural)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={concreteFlexural ? `Average flexural strength is ${concreteFlexural.averageFlexuralStrengthMpa} MPa.` : "Save worksheet data first to calculate flexural strength."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isSoundnessTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Soundness`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitSoundness} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Humbja në peshë me sulfat magnezi / Soundness</h2>
              <p className="mt-1 text-sm text-muted">BS EN 1367-2:2009. MS = 100 x ((M1 - M2) / M1), using the two-run worksheet format.</p>
            </div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateSoundness?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateSoundness?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Number of cycles"><input name="cycles" type="number" step="1" defaultValue={aggregateSoundness?.cycles ?? 5} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateSoundness?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateSoundness?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateSoundness?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateSoundness?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={aggregateSoundness?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="space-y-6 p-5">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Magnesium sulfate loss</h3>
                <div className="mt-3 overflow-x-auto rounded-md border border-line">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Sample no.</th><th className="px-3 py-2">Sieve size [mm]</th><th className="px-3 py-2">M1 before [g]</th><th className="px-3 py-2">M2 after retained 10 mm [g]</th><th className="px-3 py-2">Cycles</th><th className="px-3 py-2">MS [%]</th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {[1, 2].map((index) => {
                        const row = aggregateSoundness?.runs[index - 1];
                        return (
                          <tr key={index}>
                            <td className="px-3 py-2"><input name={`soundnessSampleNo-${index}`} defaultValue={row?.sampleNo ?? String(index)} className="input min-w-24" /></td>
                            <td className="px-3 py-2"><input name={`soundnessSieve-${index}`} defaultValue={row?.sieveSizeMm ?? "10.00 - 14.00"} className="input min-w-32" /></td>
                            <td className="px-3 py-2"><input name={`soundnessM1-${index}`} type="number" step="0.01" defaultValue={row?.initialMassG ?? ""} className="input min-w-28" /></td>
                            <td className="px-3 py-2"><input name={`soundnessM2-${index}`} type="number" step="0.01" defaultValue={row?.finalRetainedMassG ?? ""} className="input min-w-28" /></td>
                            <td className="px-3 py-2"><input name={`soundnessCycles-${index}`} type="number" step="1" defaultValue={row?.cycles ?? aggregateSoundness?.cycles ?? 5} className="input min-w-24" /></td>
                            <td className="px-3 py-2 font-semibold text-ink">{row ? `${row.soundnessLossPercent}%` : "Save"}</td>
                          </tr>
                        );
                      })}
                      <tr className="bg-lab-porcelain"><td className="px-3 py-2 font-semibold text-ink" colSpan={5}>Average value</td><td className="px-3 py-2 font-semibold text-ink">{aggregateSoundness ? `${aggregateSoundness.averageSoundnessLossPercent}%` : "Save"}</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Qualitative examination</h3>
                <div className="mt-3 grid gap-4 md:grid-cols-5">
                  <Field label="Particles before"><input name="totalParticlesBefore" type="number" step="1" defaultValue={aggregateSoundness?.totalParticlesBefore ?? ""} className="input" /></Field>
                  <Field label="Cracked after"><input name="crackedParticles" type="number" step="1" defaultValue={aggregateSoundness?.crackedParticles ?? ""} className="input" /></Field>
                  <Field label="Broken after"><input name="brokenParticles" type="number" step="1" defaultValue={aggregateSoundness?.brokenParticles ?? ""} className="input" /></Field>
                  <Field label="Flaked after"><input name="flakedParticles" type="number" step="1" defaultValue={aggregateSoundness?.flakedParticles ?? ""} className="input" /></Field>
                  <Field label="Particles after"><input name="totalParticlesAfter" type="number" step="1" defaultValue={aggregateSoundness?.totalParticlesAfter ?? ""} className="input" /></Field>
                </div>
              </div>
              <div><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={aggregateSoundness?.notes} className="input mt-1" /></div>
              <div className="flex justify-end"><button className="btn-secondary">Save soundness data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(aggregateSoundness)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={aggregateSoundness ? `Soundness loss calculated as ${aggregateSoundness.averageSoundnessLossPercent}%.` : "Save worksheet data first to calculate soundness."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isSandEquivalentTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Sand equivalent`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitSandEquivalent} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Ekuivalenti i rërës / Sand Equivalent</h2>
              <p className="mt-1 text-sm text-muted">BS EN 933-8:2012+A1:2015. SE = h2 / h1 x 100, with moisture and fines checks from the worksheet.</p>
            </div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateSandEquivalent?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateSandEquivalent?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateSandEquivalent?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateSandEquivalent?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateSandEquivalent?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateSandEquivalent?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={aggregateSandEquivalent?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="space-y-6 p-5">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Moisture content</h3>
                <div className="mt-3 overflow-x-auto rounded-md border border-line">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Run</th><th className="px-3 py-2">m0 dish [g]</th><th className="px-3 py-2">m1 dish + wet [g]</th><th className="px-3 py-2">m2 dish + dry [g]</th><th className="px-3 py-2">w [%]</th></tr></thead>
                    <tbody className="divide-y divide-line">{[1, 2].map((index) => { const row = aggregateSandEquivalent?.moistureRuns[index - 1]; return <tr key={index}><td className="px-3 py-2 font-semibold text-ink">{index}</td><td className="px-3 py-2"><input name={`sandM0-${index}`} type="number" step="0.01" defaultValue={row?.emptyDishMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`sandM1-${index}`} type="number" step="0.01" defaultValue={row?.dishWetSampleMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`sandM2-${index}`} type="number" step="0.01" defaultValue={row?.dishDrySampleMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2 font-semibold text-ink">{row ? `${row.moisturePercent}%` : "Save"}</td></tr>; })}</tbody>
                  </table>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Fines and sand equivalent</h3>
                <div className="mt-3 overflow-x-auto rounded-md border border-line">
                  <table className="w-full min-w-[980px] text-left text-sm">
                    <thead className="table-head"><tr><th className="px-3 py-2">Run</th><th className="px-3 py-2">Sample M1 [g]</th><th className="px-3 py-2">Retained 0.063 M2 [g]</th><th className="px-3 py-2">Fines [%]</th><th className="px-3 py-2">Material [g]</th><th className="px-3 py-2">h1 [mm]</th><th className="px-3 py-2">h2 [mm]</th><th className="px-3 py-2">SE</th></tr></thead>
                    <tbody className="divide-y divide-line">{[1, 2].map((index) => { const fines = aggregateSandEquivalent?.finesRuns[index - 1]; const sand = aggregateSandEquivalent?.sandRuns[index - 1]; return <tr key={index}><td className="px-3 py-2 font-semibold text-ink">{index}</td><td className="px-3 py-2"><input name={`finesM1-${index}`} type="number" step="0.01" defaultValue={fines?.sampleMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`finesM2-${index}`} type="number" step="0.01" defaultValue={fines?.retained0063MassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2 font-semibold text-ink">{fines ? `${fines.finesPercent}%` : "Save"}</td><td className="px-3 py-2"><input name={`sandMaterial-${index}`} type="number" step="0.01" defaultValue={sand?.materialMassG ?? aggregateSandEquivalent?.materialForTestG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`sandH1-${index}`} type="number" step="0.01" defaultValue={sand?.clayReadingMm ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`sandH2-${index}`} type="number" step="0.01" defaultValue={sand?.sandReadingMm ?? ""} className="input min-w-28" /></td><td className="px-3 py-2 font-semibold text-ink">{sand ? sand.sandEquivalent : "Save"}</td></tr>; })}</tbody>
                  </table>
                </div>
                <div className="mt-4 grid gap-3 text-sm md:grid-cols-4">
                  <Info label="Average moisture" value={aggregateSandEquivalent ? `${aggregateSandEquivalent.averageMoisturePercent}%` : "Save"} />
                  <Info label="Average fines" value={aggregateSandEquivalent ? `${aggregateSandEquivalent.averageFinesPercent}%` : "Save"} />
                  <Info label="Material for test" value={aggregateSandEquivalent ? `${aggregateSandEquivalent.materialForTestG} g` : "Save"} />
                  <Info label="Sand equivalent" value={aggregateSandEquivalent ? `${aggregateSandEquivalent.sandEquivalentValue}` : "Save"} />
                </div>
              </div>
              <div><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={aggregateSandEquivalent?.notes} className="input mt-1" /></div>
              <div className="flex justify-end"><button className="btn-secondary">Save sand equivalent data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(aggregateSandEquivalent)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={aggregateSandEquivalent ? `Sand equivalent calculated as ${aggregateSandEquivalent.sandEquivalentValue}.` : "Save worksheet data first to calculate sand equivalent."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isBulkDensityTest) {
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Bulk density`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitBulkDensity} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4"><div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div><h2 className="mt-1 text-lg font-semibold text-ink">Pesha volumore e agregateve / Bulk Density</h2><p className="mt-1 text-sm text-muted">BS EN 1097-3:1998. Bulk density = (m2 - m1) / V, reported in Mg/m3.</p></div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateBulkDensity?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateBulkDensity?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Specific density [Mg/m3]"><input name="specificDensityMgM3" type="number" step="0.001" defaultValue={aggregateBulkDensity?.specificDensityMgM3 ?? ""} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateBulkDensity?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateBulkDensity?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateBulkDensity?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateBulkDensity?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={aggregateBulkDensity?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="p-5">
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead className="table-head"><tr><th className="px-3 py-2">Run</th><th className="px-3 py-2">Container V [m3]</th><th className="px-3 py-2">m1 empty [kg]</th><th className="px-3 py-2">m2 full [kg]</th><th className="px-3 py-2">Bulk density [Mg/m3]</th><th className="px-3 py-2">Voids [%]</th></tr></thead>
                  <tbody className="divide-y divide-line">{[1, 2, 3].map((index) => { const row = aggregateBulkDensity?.runs[index - 1]; return <tr key={index}><td className="px-3 py-2 font-semibold text-ink">{index}</td><td className="px-3 py-2"><input name={`bulkVolume-${index}`} type="number" step="0.000001" defaultValue={row?.containerCapacityM3 ?? 0.005} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`bulkM1-${index}`} type="number" step="0.001" defaultValue={row?.emptyContainerMassKg ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`bulkM2-${index}`} type="number" step="0.001" defaultValue={row?.containerSampleMassKg ?? ""} className="input min-w-28" /></td><td className="px-3 py-2 font-semibold text-ink">{row ? row.bulkDensityMgM3 : "Save"}</td><td className="px-3 py-2 font-semibold text-ink">{row ? row.voidsPercent : "Save"}</td></tr>; })}<tr className="bg-lab-porcelain"><td className="px-3 py-2 font-semibold text-ink" colSpan={4}>Average</td><td className="px-3 py-2 font-semibold text-ink">{aggregateBulkDensity?.averageBulkDensityMgM3 ?? "Save"}</td><td className="px-3 py-2 font-semibold text-ink">{aggregateBulkDensity?.averageVoidsPercent ?? "Save"}</td></tr></tbody>
                </table>
              </div>
              <div className="mt-5"><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={aggregateBulkDensity?.notes} className="input mt-1" /></div>
              <div className="mt-5 flex justify-end"><button className="btn-secondary">Save bulk density data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(aggregateBulkDensity)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={aggregateBulkDensity ? `Bulk density calculated as ${aggregateBulkDensity.averageBulkDensityMgM3} Mg/m3.` : "Save worksheet data first to calculate bulk density."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isElongationIndexTest) {
    const defaults = ["4/8 mm", "8/16 mm", "16/31.5 mm", "31.5/63 mm"];
    return (
      <>
        <PageHeader title={activeTest.testCode} description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Elongation index`} action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />} />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitElongationIndex} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4"><div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div><h2 className="mt-1 text-lg font-semibold text-ink">Indeksi i zgjatimit / Elongation Index</h2><p className="mt-1 text-sm text-muted">BS 812-105.2:1980. EI = elongated particle mass / retained mass x 100.</p></div>
            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateElongation?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateElongation?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateElongation?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateElongation?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateElongation?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateElongation?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={aggregateElongation?.humidity ?? ""} className="input" /></Field>
            </div>
            <div className="p-5">
              <div className="mb-4 flex justify-end"><button type="button" onClick={() => setElongationRowCount((count) => count + 1)} className="btn-secondary px-3">Add fraction</button></div>
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="table-head"><tr><th className="px-3 py-2">Fraction</th><th className="px-3 py-2">Retained mass [g]</th><th className="px-3 py-2">Elongated mass [g]</th><th className="px-3 py-2">EI [%]</th></tr></thead>
                  <tbody className="divide-y divide-line">{Array.from({ length: elongationRowCount }, (_, index) => { const row = aggregateElongation?.rows[index]; return <tr key={index}><td className="px-3 py-2"><input name={`elongationFraction-${index}`} defaultValue={row?.fractionLabel ?? defaults[index] ?? ""} className="input min-w-32" /></td><td className="px-3 py-2"><input name={`elongationRetainedMass-${index}`} type="number" step="0.01" defaultValue={row?.retainedMassG ?? ""} className="input min-w-32" /></td><td className="px-3 py-2"><input name={`elongationLongMass-${index}`} type="number" step="0.01" defaultValue={row?.elongatedMassG ?? ""} className="input min-w-32" /></td><td className="px-3 py-2 font-semibold text-ink">{row ? `${row.elongationPercent}%` : "Save"}</td></tr>; })}<tr className="bg-lab-porcelain"><td className="px-3 py-2 font-semibold text-ink">Total / EI</td><td className="px-3 py-2 font-semibold text-ink">{aggregateElongation?.totalRetainedMassG ?? "Save"}</td><td className="px-3 py-2 font-semibold text-ink">{aggregateElongation?.totalElongatedMassG ?? "Save"}</td><td className="px-3 py-2 font-semibold text-ink">{aggregateElongation ? `${aggregateElongation.elongationIndexPercent}%` : "Save"}</td></tr></tbody>
                </table>
              </div>
              <div className="mt-5"><label className="text-sm font-medium text-ink">Notes</label><textarea name="notes" rows={4} defaultValue={aggregateElongation?.notes} className="input mt-1" /></div>
              <div className="mt-5 flex justify-end"><button className="btn-secondary">Save elongation index data</button></div>
            </div>
          </fieldset></form>
          <TestActionsSidebar sampleId={sample?.id} ready={Boolean(aggregateElongation)} activeTest={activeTest} reportId={report?.id} complete={complete} generateReport={generateReport} message={aggregateElongation ? `Elongation index calculated as ${aggregateElongation.elongationIndexPercent}%.` : "Save worksheet data first to calculate elongation index."} canEdit={canEditWorksheet} canGenerateReport={canGenerateReport} canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} technicianName={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
        </div>
      </>
    );
  }

  if (isFlakinessIndexTest) {
    const fractionDefaults = [
      ["100", 100, 0],
      ["80/100", 80, 50],
      ["63/80", 63, 40],
      ["50/63", 50, 31.5],
      ["40/50", 40, 25],
      ["31.5/40", 31.5, 20],
      ["25/31.5", 25, 16],
      ["20/25", 20, 12.5],
      ["16/20", 16, 10],
      ["12.5/16", 12.5, 8],
      ["10/12.5", 10, 6.3],
      ["8/10", 8, 5],
      ["6.3/8", 6.3, 4],
      ["5/6.3", 5, 3.15],
      ["4/5", 4, 2.5]
    ] as const;
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Flakiness index`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitFlakinessIndex} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Indeksi i ciflosjes / Flakiness Index</h2>
              <p className="mt-1 text-sm text-muted">Based on BS EN 933-3:2012. FIi = mi / Ri x 100; final FI = M2 / M1 x 100.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateFlakiness?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateFlakiness?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateFlakiness?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateFlakiness?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateFlakiness?.testingLocation ?? "Laboratori Fiziko-Mekanik / Physical-mechanical laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateFlakiness?.temperature ?? ""} className="input" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={aggregateFlakiness?.humidity ?? ""} className="input" /></Field>
            </div>

            <div className="p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Sample Masses</h3>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {[1, 2, 3].map((sampleIndex) => (
                  <div key={sampleIndex} className="rounded-md border border-line p-3">
                    <div className="mb-2 text-sm font-semibold text-ink">Sample {sampleIndex}</div>
                    <Field label="M0 before testing [g]"><input name={`flakeInitialMass-${sampleIndex}`} type="number" step="0.01" defaultValue={aggregateFlakiness?.initialSampleMassesG[sampleIndex - 1] ?? ""} className="input" /></Field>
                    <Field label="Discarded mass [g]"><input name={`flakeDiscardedMass-${sampleIndex}`} type="number" step="0.01" defaultValue={aggregateFlakiness?.discardedMassesG[sampleIndex - 1] ?? ""} className="input" /></Field>
                    <div className="mt-2 text-xs text-muted">M1 para sitës me shufra: {aggregateFlakiness ? `${aggregateFlakiness.totals.sampleMassBeforeBarSieveG[sampleIndex - 1]} g` : "Ruaj për të llogaritur"}</div>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex justify-end">
                <button type="button" onClick={() => setFlakinessRowCount((count) => count + 1)} className="btn-secondary px-3">Add fraction</button>
              </div>
              <div className="mt-3 overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[1500px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-3 py-2">Fraction</th>
                      <th className="px-3 py-2">Sieve [mm]</th>
                      <th className="px-3 py-2">Bar sieve [mm]</th>
                      {[1, 2, 3].map((sampleIndex) => <th key={`r${sampleIndex}`} className="px-3 py-2">Ri sample {sampleIndex} [g]</th>)}
                      {[1, 2, 3].map((sampleIndex) => <th key={`m${sampleIndex}`} className="px-3 py-2">mi sample {sampleIndex} [g]</th>)}
                      {[1, 2, 3].map((sampleIndex) => <th key={`fi${sampleIndex}`} className="px-3 py-2">FIi sample {sampleIndex}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {Array.from({ length: flakinessRowCount }, (_, index) => {
                      const row = aggregateFlakiness?.rows[index];
                      const defaults = fractionDefaults[index] ?? ["", 0, 0];
                      return (
                        <tr key={index}>
                          <td className="px-3 py-2"><input name={`flakeFraction-${index}`} defaultValue={row?.fractionLabel ?? defaults[0]} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`flakeSieveOpening-${index}`} type="number" step="0.01" defaultValue={(row?.sieveOpeningMm ?? defaults[1]) || ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`flakeBarSieve-${index}`} type="number" step="0.01" defaultValue={(row?.barSieveMm ?? defaults[2]) || ""} className="input min-w-24" /></td>
                          {[1, 2, 3].map((sampleIndex) => <td key={`r${sampleIndex}`} className="px-3 py-2"><input name={`flakeRetained-${index}-${sampleIndex}`} type="number" step="0.01" defaultValue={row?.retainedMassesG[sampleIndex - 1] ?? ""} className="input min-w-28" /></td>)}
                          {[1, 2, 3].map((sampleIndex) => <td key={`m${sampleIndex}`} className="px-3 py-2"><input name={`flakePassing-${index}-${sampleIndex}`} type="number" step="0.01" defaultValue={row?.passingBarSieveMassesG[sampleIndex - 1] ?? ""} className="input min-w-28" /></td>)}
                          {[1, 2, 3].map((sampleIndex) => <td key={`fi${sampleIndex}`} className="px-3 py-2 font-semibold text-ink">{row ? `${row.flakinessPercentages[sampleIndex - 1]}%` : "Save"}</td>)}
                        </tr>
                      );
                    })}
                    <tr className="bg-lab-porcelain">
                      <td className="px-3 py-2 font-semibold text-ink" colSpan={3}>Totals / FI</td>
                      {[0, 1, 2].map((index) => <td key={`tr${index}`} className="px-3 py-2 font-semibold text-ink">{aggregateFlakiness?.totals.totalRetainedMassesG[index] ?? "Save"}</td>)}
                      {[0, 1, 2].map((index) => <td key={`tm${index}`} className="px-3 py-2 font-semibold text-ink">{aggregateFlakiness?.totals.totalPassingMassesG[index] ?? "Save"}</td>)}
                      {[0, 1, 2].map((index) => <td key={`tf${index}`} className="px-3 py-2 font-semibold text-ink">{aggregateFlakiness ? `${aggregateFlakiness.totals.sampleFlakinessPercentages[index]}%` : "Save"}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="mt-5">
                <label className="text-sm font-medium text-ink">Notes</label>
                <textarea name="notes" rows={4} defaultValue={aggregateFlakiness?.notes} className="input mt-1" />
              </div>
              <div className="mt-5 flex justify-end">
                <button className="btn-secondary">Save flakiness data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button onClick={complete} disabled={!aggregateFlakiness || !canEditWorksheet} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Shëno testin si të përfunduar</button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
                <div className="soft-panel p-3 text-xs text-muted">
                  {aggregateFlakiness ? `Flakiness index calculated as ${aggregateFlakiness.totals.finalFlakinessIndexPercent}%.` : "Save worksheet data first to calculate flakiness index."}
                </div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isShapeIndexTest) {
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Shape index`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitShapeIndex} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Përcaktimi i indeksit të formës</h2>
              <p className="mt-1 text-sm text-muted">Shape index according to BS EN 933-4:2008. SI = non-cubical particle mass / test portion mass x 100.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateShapeIndex?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateShapeIndex?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateShapeIndex?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateShapeIndex?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateShapeIndex?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateShapeIndex?.temperature ?? ""} className="input" placeholder="e.g. 22 C" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={aggregateShapeIndex?.humidity ?? ""} className="input" placeholder="e.g. 50%" /></Field>
            </div>

            <div className="p-5">
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Shape Index Fractions</h3>
                  <p className="mt-1 text-sm text-muted">Enter each size fraction and the mass classified as non-cubical.</p>
                </div>
                <button type="button" onClick={() => setShapeRowCount((count) => count + 1)} className="btn-secondary px-3">Add fraction</button>
              </div>
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-3 py-2">Fraction</th>
                      <th className="px-3 py-2">Test portion mass M1 [g]</th>
                      <th className="px-3 py-2">Non-cubical mass M2 [g]</th>
                      <th className="px-3 py-2">Shape index [%]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {Array.from({ length: shapeRowCount }, (_, index) => {
                      const row = aggregateShapeIndex?.rows[index];
                      const defaults = ["4/8 mm", "8/16 mm", "16/31.5 mm", "31.5/63 mm"];
                      return (
                        <tr key={index}>
                          <td className="px-3 py-2"><input name={`shapeFraction-${index}`} defaultValue={row?.fractionLabel ?? defaults[index] ?? ""} className="input min-w-32" /></td>
                          <td className="px-3 py-2"><input name={`shapeMass-${index}`} type="number" step="0.01" defaultValue={row?.testPortionMassG ?? ""} className="input min-w-32" /></td>
                          <td className="px-3 py-2"><input name={`shapeNonCubicalMass-${index}`} type="number" step="0.01" defaultValue={row?.nonCubicalMassG ?? ""} className="input min-w-32" /></td>
                          <td className="px-3 py-2 font-semibold text-ink">{row ? `${row.shapeIndexPercent}%` : "Ruaj për të llogaritur"}</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-lab-porcelain">
                      <td className="px-3 py-2 font-semibold text-ink">Total / Shape Index</td>
                      <td className="px-3 py-2 font-semibold text-ink">{aggregateShapeIndex?.totalTestPortionMassG ?? "Save"}</td>
                      <td className="px-3 py-2 font-semibold text-ink">{aggregateShapeIndex?.totalNonCubicalMassG ?? "Save"}</td>
                      <td className="px-3 py-2 font-semibold text-ink">{aggregateShapeIndex ? `${aggregateShapeIndex.shapeIndexPercent}%` : "Save"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="mt-5">
                <label className="text-sm font-medium text-ink">Notes</label>
                <textarea name="notes" rows={4} defaultValue={aggregateShapeIndex?.notes} className="input mt-1" />
              </div>
              <div className="mt-5 flex justify-end">
                <button className="btn-secondary">Save shape index data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button onClick={complete} disabled={!aggregateShapeIndex || !canEditWorksheet} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Shëno testin si të përfunduar</button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
                <div className="soft-panel p-3 text-xs text-muted">
                  {aggregateShapeIndex ? `Shape index calculated as ${aggregateShapeIndex.shapeIndexPercent}%.` : "Save worksheet data first to calculate shape index."}
                </div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isFillerDensityTest) {
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / Filler specific density`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitFillerDensity} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Densiteti specifik i filerit</h2>
              <p className="mt-1 text-sm text-muted">Filler-only pycnometer method based on SL-FP-AG-7.5.1.2f and BS EN 1097-7:2022.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateFillerDensity?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateFillerDensity?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Test method"><input name="testMethod" defaultValue={aggregateFillerDensity?.testMethod ?? "Metoda me piknometer / Pycnometer method"} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateFillerDensity?.technicianName ?? "Ing. Alban Kurti"} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateFillerDensity?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateFillerDensity?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateFillerDensity?.temperature ?? ""} className="input" placeholder="e.g. 25 C" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={aggregateFillerDensity?.humidity ?? ""} className="input" placeholder="e.g. 50%" /></Field>
            </div>

            <div className="p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Particle Density of Filler</h3>
              <p className="mt-1 text-sm text-muted">Formula: rho f = (m1 - m0) / (V - ((m2 - m1) / rho l)).</p>
              <div className="mt-4 overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[1080px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-3 py-2">Run</th>
                      <th className="px-3 py-2">T [C]</th>
                      <th className="px-3 py-2">Liquid density rho l</th>
                      <th className="px-3 py-2">m0 empty pycnometer [g]</th>
                      <th className="px-3 py-2">m1 pycnometer + filler [g]</th>
                      <th className="px-3 py-2">m2 pycnometer + filler + liquid [g]</th>
                      <th className="px-3 py-2">V [ml]</th>
                      <th className="px-3 py-2">rho f [Mg/m3]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {[0, 1].map((index) => {
                      const run = aggregateFillerDensity?.runs[index];
                      const runIndex = index + 1;
                      return (
                        <tr key={runIndex}>
                          <td className="px-3 py-2 font-semibold text-ink">Test Result {runIndex}</td>
                          <td className="px-3 py-2"><input name={`fillerTemperatureC-${runIndex}`} type="number" step="0.1" defaultValue={run?.temperatureC ?? 25} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`fillerLiquidDensity-${runIndex}`} type="number" step="0.00001" defaultValue={run?.liquidDensity ?? 0.99707} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`fillerM0-${runIndex}`} type="number" step="0.01" defaultValue={run?.emptyPycnometerMassG ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`fillerM1-${runIndex}`} type="number" step="0.01" defaultValue={run?.pycnometerSampleMassG ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`fillerM2-${runIndex}`} type="number" step="0.01" defaultValue={run?.pycnometerSampleLiquidMassG ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`fillerVolume-${runIndex}`} type="number" step="0.01" defaultValue={run?.pycnometerVolumeMl ?? 50} className="input min-w-24" /></td>
                          <td className="px-3 py-2 font-semibold text-ink">{run ? run.particleDensity : "Save"}</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-lab-porcelain">
                      <td className="px-3 py-2 font-semibold text-ink" colSpan={7}>Average particle density of filler at 25 C</td>
                      <td className="px-3 py-2 font-semibold text-ink">{aggregateFillerDensity?.averageParticleDensity ?? "Save"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="mt-5">
                <label className="text-sm font-medium text-ink">Notes</label>
                <textarea name="notes" rows={4} defaultValue={aggregateFillerDensity?.notes} className="input mt-1" />
              </div>
              <div className="mt-5 flex justify-end">
                <button className="btn-secondary">Save filler density data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button onClick={complete} disabled={!aggregateFillerDensity || !canEditWorksheet} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Shëno testin si të përfunduar</button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
                <div className="soft-panel p-3 text-xs text-muted">
                  {aggregateFillerDensity ? `Average filler density ${aggregateFillerDensity.averageParticleDensity} Mg/m3.` : "Save worksheet data first to calculate filler density."}
                </div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isDensityAbsorptionTest) {
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${sample?.sampleType ?? ""} / Density and absorption`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitDensityAbsorption} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Densiteti specifik dhe absorbimi i agregateve</h2>
              <p className="mt-1 text-sm text-muted">Pycnometer method based on SL-FP-AG-7.5.1.2 and BS EN 1097-6:2022.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateDensity?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateDensity?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Test method"><input name="testMethod" defaultValue={aggregateDensity?.testMethod ?? "Metoda me piknometer / Pycnometer method"} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateDensity?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateDensity?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateDensity?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateDensity?.temperature ?? ""} className="input" placeholder="e.g. 20.1 C" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={aggregateDensity?.humidity ?? ""} className="input" placeholder="e.g. 49.6%" /></Field>
            </div>

            <div className="p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Specific Density and Absorption</h3>
              <p className="mt-1 text-sm text-muted">Enter two pycnometer determinations. Absorption and density values are calculated after saving.</p>
              <div className="mt-4 overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[1280px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-3 py-2">Sample</th>
                      <th className="px-3 py-2">Water temp [C]</th>
                      <th className="px-3 py-2">Water density</th>
                      <th className="px-3 py-2">A oven dry mass [g]</th>
                      <th className="px-3 py-2">S SSD mass [g]</th>
                      <th className="px-3 py-2">B pycnometer + water [g]</th>
                      <th className="px-3 py-2">C pycnometer + water + aggregate [g]</th>
                      <th className="px-3 py-2">Absorption [%]</th>
                      <th className="px-3 py-2">OD bulk density</th>
                      <th className="px-3 py-2">SSD bulk density</th>
                      <th className="px-3 py-2">Apparent density</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {[0, 1].map((index) => {
                      const specimen = aggregateDensity?.specimens[index];
                      const sampleIndex = index + 1;
                      return (
                        <tr key={sampleIndex}>
                          <td className="px-3 py-2"><input name={`densitySpecimenCode-${sampleIndex}`} defaultValue={specimen?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/D-${sampleIndex}`} className="input min-w-36" /></td>
                          <td className="px-3 py-2"><input name={`waterTemperatureC-${sampleIndex}`} type="number" step="0.1" defaultValue={specimen?.waterTemperatureC ?? 20} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`waterDensity-${sampleIndex}`} type="number" step="0.001" defaultValue={specimen?.waterDensity ?? 0.998} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`ovenDryMassG-${sampleIndex}`} type="number" step="0.01" defaultValue={specimen?.ovenDryMassG ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`ssdMassG-${sampleIndex}`} type="number" step="0.01" defaultValue={specimen?.ssdMassG ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`pycnometerWaterMassG-${sampleIndex}`} type="number" step="0.01" defaultValue={specimen?.pycnometerWaterMassG ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`pycnometerWaterSampleMassG-${sampleIndex}`} type="number" step="0.01" defaultValue={specimen?.pycnometerWaterSampleMassG ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2 font-semibold text-ink">{specimen ? `${specimen.absorptionPercent}%` : "Save"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{specimen ? specimen.ovenDryBulkDensity : "Save"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{specimen ? specimen.ssdBulkDensity : "Save"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{specimen ? specimen.apparentDensity : "Save"}</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-lab-porcelain">
                      <td className="px-3 py-2 font-semibold text-ink" colSpan={7}>Average values</td>
                      <td className="px-3 py-2 font-semibold text-ink">{aggregateDensity ? `${aggregateDensity.averageAbsorptionPercent}%` : "Save"}</td>
                      <td className="px-3 py-2 font-semibold text-ink">{aggregateDensity?.averageOvenDryBulkDensity ?? "Save"}</td>
                      <td className="px-3 py-2 font-semibold text-ink">{aggregateDensity?.averageSsdBulkDensity ?? "Save"}</td>
                      <td className="px-3 py-2 font-semibold text-ink">{aggregateDensity?.averageApparentDensity ?? "Save"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="mt-5">
                <label className="text-sm font-medium text-ink">Notes</label>
                <textarea name="notes" rows={4} defaultValue={aggregateDensity?.notes} className="input mt-1" />
              </div>
              <div className="mt-5 flex justify-end">
                <button className="btn-secondary">Save density and absorption data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button onClick={complete} disabled={!aggregateDensity || !canEditWorksheet} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Shëno testin si të përfunduar</button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
                <div className="soft-panel p-3 text-xs text-muted">
                  {aggregateDensity ? `Average absorption ${aggregateDensity.averageAbsorptionPercent}%, apparent density ${aggregateDensity.averageApparentDensity}.` : "Save the worksheet data first to calculate density and absorption."}
                </div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isAcvTest) {
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${sample?.sampleType ?? ""} / ACV`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitAcv} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Përcaktimi i rezistencës në thërrmim (ACV)</h2>
              <p className="mt-1 text-sm text-muted">Aggregate Crushing Value based on SL-FP-AG-7.5.1.14 and BS EN 1097-2:2020. ACV is calculated as W2 / W1 x 100.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateAcv?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateAcv?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateAcv?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateAcv?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateAcv?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateAcv?.temperature ?? ""} className="input" placeholder="e.g. 22 C" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={aggregateAcv?.humidity ?? ""} className="input" placeholder="e.g. 50%" /></Field>
            </div>

            <div className="p-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Measured Parameters</h3>
              <p className="mt-1 text-sm text-muted">Enter two ACV determinations. The mean value is calculated after saving.</p>
              <div className="mt-4 overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-3 py-2">Run</th>
                      <th className="px-3 py-2">W1 total dry sample mass [g]</th>
                      <th className="px-3 py-2">W2 passing 2.36 mm sieve mass [g]</th>
                      <th className="px-3 py-2">ACV [%]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {[
                      { label: "Test Result 1", run: aggregateAcv?.test1, index: 1 },
                      { label: "Test Result 2", run: aggregateAcv?.test2, index: 2 }
                    ].map(({ label, run, index }) => (
                      <tr key={index}>
                        <td className="px-3 py-2 font-semibold text-ink">{label}</td>
                        <td className="px-3 py-2"><input name={`acvW1-${index}`} type="number" step="0.01" defaultValue={run?.totalDrySampleMassG ?? ""} className="input min-w-36" /></td>
                        <td className="px-3 py-2"><input name={`acvW2-${index}`} type="number" step="0.01" defaultValue={run?.passingTwoPointThirtySixMmMassG ?? ""} className="input min-w-36" /></td>
                        <td className="px-3 py-2 font-semibold text-ink">{run ? `${run.acvPercent}%` : "Ruaj për të llogaritur"}</td>
                      </tr>
                    ))}
                    <tr className="bg-lab-porcelain">
                      <td className="px-3 py-2 font-semibold text-ink" colSpan={3}>Mean aggregate crushing value</td>
                      <td className="px-3 py-2 font-semibold text-ink">{aggregateAcv ? `${aggregateAcv.averageAcvPercent}%` : "Ruaj për të llogaritur"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="mt-5">
                <label className="text-sm font-medium text-ink">Notes</label>
                <textarea name="notes" rows={4} defaultValue={aggregateAcv?.notes} className="input mt-1" />
              </div>
              <div className="mt-5 flex justify-end">
                <button className="btn-secondary">Save ACV data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button onClick={complete} disabled={!aggregateAcv || !canEditWorksheet} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Shëno testin si të përfunduar</button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
                <div className="soft-panel p-3 text-xs text-muted">
                  {aggregateAcv ? `Mean ACV calculated as ${aggregateAcv.averageAcvPercent}%.` : "Save the worksheet data first to calculate ACV."}
                </div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isFreezeThawTest) {
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${sample?.sampleType ?? ""} / Freeze-thaw cycles`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitFreezeThaw} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Përcaktimi i rezistencës ndaj cikleve ngrirje-shkrirje</h2>
              <p className="mt-1 text-sm text-muted">Based on SL-FP-AG-7.5.1.13 and BS EN 1367-1:2007. Mass loss is calculated as F = (M1 - M2) / M1 x 100.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateFreezeThaw?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateFreezeThaw?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Total freeze-thaw cycles"><input name="totalCycles" type="number" defaultValue={aggregateFreezeThaw?.totalCycles ?? ""} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateFreezeThaw?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateFreezeThaw?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateFreezeThaw?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-mechanical laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateFreezeThaw?.temperature ?? ""} className="input" placeholder="e.g. 22 C" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={aggregateFreezeThaw?.humidity ?? ""} className="input" placeholder="e.g. 50%" /></Field>
            </div>

            <div className="p-5">
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Measured Parameters</h3>
                  <p className="mt-1 text-sm text-muted">The report expects three specimens, but extra rows can be added if needed.</p>
                </div>
                <button type="button" onClick={() => setFreezeThawRowCount((count) => count + 1)} className="btn-secondary px-3">Add specimen</button>
              </div>
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[1400px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-3 py-2">Specimen</th>
                      <th className="px-3 py-2">Dmax [mm]</th>
                      <th className="px-3 py-2">M1 initial dry mass [g]</th>
                      <th className="px-3 py-2">Washing sieve [mm]</th>
                      <th className="px-3 py-2">M2 final dry mass [g]</th>
                      <th className="px-3 py-2">F mass loss [%]</th>
                      <th className="px-3 py-2">Particles before</th>
                      <th className="px-3 py-2">Split particles</th>
                      <th className="px-3 py-2">Cracked particles</th>
                      <th className="px-3 py-2">Flaked particles</th>
                      <th className="px-3 py-2">Particles after</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {Array.from({ length: freezeThawRowCount }, (_, index) => {
                      const specimen = aggregateFreezeThaw?.specimens[index];
                      return (
                        <tr key={index}>
                          <td className="px-3 py-2"><input name={`freezeSpecimenCode-${index}`} defaultValue={specimen?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/FT-${index + 1}`} className="input min-w-36" /></td>
                          <td className="px-3 py-2"><input name={`maximumAggregateSizeMm-${index}`} type="number" step="0.01" defaultValue={specimen?.maximumAggregateSizeMm ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`initialDryMassG-${index}`} type="number" step="0.01" defaultValue={specimen?.initialDryMassG ?? ""} className="input min-w-32" /></td>
                          <td className="px-3 py-2"><input name={`washingSieveSizeMm-${index}`} type="number" step="0.01" defaultValue={specimen?.washingSieveSizeMm ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`finalDryMassG-${index}`} type="number" step="0.01" defaultValue={specimen?.finalDryMassG ?? ""} className="input min-w-32" /></td>
                          <td className="px-3 py-2 font-semibold text-ink">{specimen ? `${specimen.massLossPercent}%` : "Ruaj për të llogaritur"}</td>
                          <td className="px-3 py-2"><input name={`particlesBefore-${index}`} type="number" defaultValue={specimen?.particlesBefore ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`splitParticles-${index}`} type="number" defaultValue={specimen?.splitParticles ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`crackedParticles-${index}`} type="number" defaultValue={specimen?.crackedParticles ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`flakedParticles-${index}`} type="number" defaultValue={specimen?.flakedParticles ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`particlesAfter-${index}`} type="number" defaultValue={specimen?.particlesAfter ?? ""} className="input min-w-28" /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-[1fr_280px]">
                <div>
                  <label className="text-sm font-medium text-ink">Notes</label>
                  <textarea name="notes" rows={4} defaultValue={aggregateFreezeThaw?.notes} className="input mt-1" />
                </div>
                <div className="soft-panel p-4 text-sm">
                  <InfoInline label="Humbja mesatare e masës" value={aggregateFreezeThaw ? `${aggregateFreezeThaw.averageMassLossPercent}%` : "Ruaj për të llogaritur"} />
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button className="btn-secondary">Save freeze-thaw data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button onClick={complete} disabled={!aggregateFreezeThaw || !canEditWorksheet} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Shëno testin si të përfunduar</button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
                <div className="soft-panel p-3 text-xs text-muted">
                  {aggregateFreezeThaw ? `Average freeze-thaw mass loss calculated as ${aggregateFreezeThaw.averageMassLossPercent}%.` : "Save the worksheet data first to calculate freeze-thaw mass loss."}
                </div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isLosAngelesTest) {
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${sample?.sampleType ?? ""} / Los Angeles`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitLosAngeles} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Përcaktimi i humbjes në fragmentim (Los Angeles test)</h2>
              <p className="mt-1 text-sm text-muted">Translated from SL-FP-AG-7.5.1.12. Fragmentation loss is calculated from the total test mass and retained mass on the 1.6 mm sieve.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateLosAngeles?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateLosAngeles?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateLosAngeles?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateLosAngeles?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateLosAngeles?.testingLocation ?? "01/A Laboratori Fiziko-Mekanik / Physical-Mechanical Laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateLosAngeles?.temperature ?? ""} className="input" placeholder="e.g. 22 C" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={aggregateLosAngeles?.humidity ?? ""} className="input" placeholder="e.g. 50%" /></Field>
            </div>

            <div className="p-5">
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Test Fractions</h3>
                  <p className="mt-1 text-sm text-muted">Enter the passing and retaining sieve fractions used for the Los Angeles drum test.</p>
                </div>
                <button type="button" onClick={() => setLosAngelesRowCount((count) => count + 1)} className="btn-secondary px-3">Add fraction</button>
              </div>
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-3 py-2">Passing sieve [mm]</th>
                      <th className="px-3 py-2">Retaining sieve [mm]</th>
                      <th className="px-3 py-2">No. of spheres used</th>
                      <th className="px-3 py-2">Fraction mass [g]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {Array.from({ length: losAngelesRowCount }, (_, index) => {
                      const row = aggregateLosAngeles?.rows[index];
                      const defaultPassing = row?.passingSieveMm ?? [14, 12.5][index] ?? "";
                      const defaultRetaining = row?.retainingSieveMm ?? [12.5, 10][index] ?? "";
                      return (
                        <tr key={index}>
                          <td className="px-3 py-2"><input name={`passingSieveMm-${index}`} type="number" step="0.001" defaultValue={defaultPassing} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`retainingSieveMm-${index}`} type="number" step="0.001" defaultValue={defaultRetaining} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`sphereCount-${index}`} type="number" step="1" defaultValue={row?.sphereCount ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`fractionMassG-${index}`} type="number" step="0.1" defaultValue={row?.fractionMassG ?? ""} className="input min-w-32" /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <Field label="Mass retained on 1.6 mm sieve, m [g]"><input name="retainedOnOnePointSixMmG" type="number" step="0.1" defaultValue={aggregateLosAngeles?.retainedOnOnePointSixMmG ?? ""} className="input" /></Field>
                <div className="soft-panel p-4 text-sm">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <InfoInline label="Total m0" value={aggregateLosAngeles ? `${aggregateLosAngeles.totalMassG} g` : "Ruaj për të llogaritur"} />
                    <InfoInline label="Kalimi m1" value={aggregateLosAngeles ? `${aggregateLosAngeles.passingOnePointSixMmG} g` : "Ruaj për të llogaritur"} />
                    <InfoInline label="Humbja LA" value={aggregateLosAngeles ? `${aggregateLosAngeles.fragmentationLossPercent}%` : "Ruaj për të llogaritur"} />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-medium text-ink">Notes</label>
                  <textarea name="notes" rows={4} defaultValue={aggregateLosAngeles?.notes} className="input mt-1" />
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button className="btn-secondary">Save Los Angeles data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button onClick={complete} disabled={!aggregateLosAngeles || !canEditWorksheet} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Shëno testin si të përfunduar</button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
                <div className="soft-panel p-3 text-xs text-muted">
                  {aggregateLosAngeles ? `Fragmentation loss calculated as ${aggregateLosAngeles.fragmentationLossPercent}%.` : "Save the worksheet data first to calculate Los Angeles fragmentation loss."}
                </div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isAggregateChemicalTest) {
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${sample?.sampleType ?? ""} / Klorure dhe sulfate në agregate`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitAggregateChemical} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Përcaktimi i klorureve dhe sulfateve në agregate</h2>
              <p className="mt-1 text-sm text-muted">Chemical analysis based on SL-FP-AG-7.5.1.10 and BS EN 1744-1:2009+A1:2012.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregateChemical?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregateChemical?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregateChemical?.technicianName ?? "Ing./Eng. Anxhela KANTO"} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregateChemical?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregateChemical?.testingLocation ?? "01/B Laboratori Kimik / Chemical laboratory"} className="input" /></Field>
              <Field label="Temperature"><input name="temperature" defaultValue={aggregateChemical?.temperature ?? ""} className="input" placeholder="e.g. 22 C" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={aggregateChemical?.humidity ?? ""} className="input" placeholder="e.g. 50%" /></Field>
            </div>

            <ChemicalSection
              title="Water soluble chlorides"
              subtitle="Mohr worksheet calculation: Cl- = 0.01 x 0.03545 x V8 x W x 4"
              headers={["AgNO3 volume V8 [ml]", "Water / aggregate ratio W [g/g]", "Cl- [%]"]}
              rows={[aggregateChemical?.chlorideTest1, aggregateChemical?.chlorideTest2]}
              names={(index) => [`chlorideV8-${index}`, `chlorideW-${index}`]}
              values={(row) => [row?.silverNitrateVolumeMl, row?.waterAggregateRatio, row?.chloridePercent]}
            />

            <ChemicalSection
              title="Water soluble sulfates SO3"
              subtitle="Worksheet calculation: m3 = m1 - m0, SO3 = 2 x W x 0.343 x m3"
              headers={["Empty crucible m0 [g]", "Water / aggregate ratio W", "Crucible + calcined m1 [g]", "Material m3 [g]", "SO3 [%]"]}
              rows={[aggregateChemical?.waterSulfateTest1, aggregateChemical?.waterSulfateTest2]}
              names={(index) => [`waterSulfateM0-${index}`, `waterSulfateW-${index}`, `waterSulfateM1-${index}`]}
              values={(row) => [row?.emptyCrucibleMassG, row?.waterAggregateRatio, row?.cruciblePlusCalcinedMassG, row?.calcinedMaterialMassG, row?.sulfateSo3Percent]}
            />

            <ChemicalSection
              title="Acid soluble sulfates SO3 / SO4"
              subtitle="Worksheet calculation: m3 = m1 - m0, SO3 = m3 / m6 x 34.3; SO4 is calculated from SO3."
              headers={["Sample mass m6 [g]", "Empty crucible m0 [g]", "Crucible + calcined m1 [g]", "Material m3 [g]", "SO3 [%]", "SO4 [%]"]}
              rows={[aggregateChemical?.acidSulfateTest1, aggregateChemical?.acidSulfateTest2]}
              names={(index) => [`acidSulfateM6-${index}`, `acidSulfateM0-${index}`, `acidSulfateM1-${index}`]}
              values={(row) => [row?.sampleMassG, row?.emptyCrucibleMassG, row?.cruciblePlusCalcinedMassG, row?.calcinedMaterialMassG, row?.sulfateSo3Percent, row?.sulfateSo4Percent]}
            />

            <div className="grid gap-4 border-t border-line p-5 md:grid-cols-2">
              <Field label="Total sulfur content [%]"><input name="totalSulfurPercent" type="number" step="0.001" defaultValue={aggregateChemical?.results.totalSulfurPercent ?? ""} className="input" /></Field>
              <Field label="Loss on ignition [%]"><input name="lossOnIgnitionPercent" type="number" step="0.001" defaultValue={aggregateChemical?.results.lossOnIgnitionPercent ?? ""} className="input" /></Field>
              <div className="md:col-span-2">
                <label className="text-sm font-medium text-ink">Notes</label>
                <textarea name="notes" rows={4} defaultValue={aggregateChemical?.notes} className="input mt-1" />
              </div>
              <div className="md:col-span-2 flex justify-end">
                <button className="btn-secondary">Save chloride and sulfate data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button onClick={complete} disabled={!aggregateChemical || !canEditWorksheet} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Shëno testin si të përfunduar</button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
                <div className="soft-panel p-3 text-xs text-muted">
                  {aggregateChemical ? "Calculated chloride and sulfate results are ready for the chemical report." : "Save the worksheet data first to calculate report results."}
                </div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isAggregateTest) {
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${sample?.sampleType ?? ""} / Granulometri sipas BS EN`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitAggregate} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Granulometri sipas BS EN</h2>
              <p className="mt-1 text-sm text-muted">Aggregate particle size distribution by washing and sieving, based on SL-FP-AG-7.5.1.1a.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample type"><input className="input bg-lab-porcelain" value={sample?.sampleType ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={aggregate?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={aggregate?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Sample mass before testing [g]"><input name="sampleMassG" type="number" step="0.01" required defaultValue={aggregate?.sampleMassG ?? ""} className="input" /></Field>
              <Field label="Test"><input className="input bg-lab-porcelain" value="Determination of particle size distribution. Sieving method" readOnly /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Test method"><input name="testMethod" defaultValue={aggregate?.testMethod ?? "Larje dhe sitosje / Washing and sieving"} className="input" /></Field>
              <Field label="Technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={aggregate?.technicianName ?? "Ing./Eng."} /></Field>
              <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={aggregate?.checkedBy ?? "Ing./Eng. Besiana ALLIU"} /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={aggregate?.testingLocation ?? "01/A Lab. Fiziko-Mekanik / Physical-mechanical laboratory"} className="input" /></Field>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-2">
              <Field label="Temperature"><input name="temperature" defaultValue={aggregate?.temperature ?? ""} className="input" placeholder="e.g. 21.9 C" /></Field>
              <Field label="Relative humidity"><input name="humidity" defaultValue={aggregate?.humidity ?? ""} className="input" placeholder="e.g. 49.8%" /></Field>
            </div>

            <div className="p-5">
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Sieve Analysis</h3>
                  <p className="mt-1 text-sm text-muted">Enter mass retained on each sieve. Progressive retained mass, retained percent, and cumulative passing are calculated after saving.</p>
                </div>
                <button type="button" onClick={() => setAggregateRowCount((count) => count + 1)} className="btn-secondary px-3">Add sieve</button>
              </div>
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-3 py-2">Sieve [mm]</th>
                      <th className="px-3 py-2">Retained mass [g]</th>
                      <th className="px-3 py-2">Progressive retained mass [g]</th>
                      <th className="px-3 py-2">Progressive retained [%]</th>
                      <th className="px-3 py-2">Cumulative passing [%]</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {Array.from({ length: aggregateRowCount }, (_, index) => {
                      const row = aggregate?.rows[index];
                      return (
                        <tr key={index}>
                          <td className="px-3 py-2"><input name={`sieveSizeMm-${index}`} type="number" step="0.001" defaultValue={row?.sieveSizeMm ?? aggregateSieveSizes[index] ?? ""} className="input min-w-28" /></td>
                          <td className="px-3 py-2"><input name={`retainedMassG-${index}`} type="number" step="0.01" defaultValue={row?.retainedMassG ?? ""} className="input min-w-32" /></td>
                          <td className="px-3 py-2 font-semibold text-ink">{row ? row.cumulativeRetainedMassG : "Ruaj për të llogaritur"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{row ? `${row.cumulativeRetainedPercent}%` : "Ruaj për të llogaritur"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{row ? `${row.cumulativePassingPercent}%` : "Ruaj për të llogaritur"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-5">
                <label className="text-sm font-medium text-ink">Notes</label>
                <textarea name="notes" rows={4} defaultValue={aggregate?.notes} className="input mt-1" />
              </div>
              <div className="mt-5 flex justify-end">
                <button className="btn-secondary">Save granulometry data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button onClick={complete} disabled={!aggregate || !canEditWorksheet} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Shëno testin si të përfunduar</button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
                <div className="soft-panel p-3 text-xs text-muted">{aggregate?.rows.length ?? 0} sieve row{(aggregate?.rows.length ?? 0) === 1 ? "" : "s"} saved. The report uses BS EN cumulative passing calculations.</div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  if (isSteelTest) {
    return (
      <>
        <PageHeader
          title={activeTest.testCode}
          description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${sample?.quantity ?? activeTest.cubeCount} rebar specimen${(sample?.quantity ?? activeTest.cubeCount) === 1 ? "" : "s"}`}
          action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
        />
        <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
          <form onSubmit={submitSteel} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
            <div className="border-b border-line bg-lab-porcelain px-5 py-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
              <h2 className="mt-1 text-lg font-semibold text-ink">Determination of Physical-Mechanical Characteristics of Steel Rebar</h2>
              <p className="mt-1 text-sm text-muted">Translated from SL-FP-H-7.5.1.1 Rez. ne terheqje. One test sitting can include many specimens with different diameters.</p>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
              <Field label="Sample name"><input className="input bg-lab-porcelain" value={sample?.sampleDescription ?? ""} readOnly /></Field>
              <Field label="Sample received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
              {/* Prints on the report as DATA E FURNIZIMIT, so it is left empty rather
                  than pre-filled with the receipt date: a date nobody entered would
                  otherwise go out as the day the steel was supplied. */}
              <Field label="Data e furnizimit / Supply date"><input name="supplyDate" type="date" defaultValue={steel?.supplyDate ?? ""} className="input" /></Field>
              <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={steel?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={steel?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
              <Field label="Test"><input className="input bg-lab-porcelain" value="Physical-mechanical tensile characteristics of steel rebar" readOnly /></Field>
              <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
              <Field label="Assigned technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={steel?.technicianName ?? "Astrit Prethi"} /></Field>
              <div className="md:col-span-3">
                <label className="text-sm font-medium text-ink">Equipment used</label>
                <input
                  name="equipmentUsed"
                  required
                  defaultValue={steel?.equipmentUsed ?? "Steel tensile testing press, electronic balance, caliper"}
                  className="input mt-1"
                />
              </div>
            </div>

            <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
              <div className="md:col-span-3">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Laboratory Environmental Conditions</h3>
              </div>
              <Field label="Temperature"><input name="temperature" defaultValue={steel?.temperature ?? ""} className="input" placeholder="e.g. 22 C" /></Field>
              <Field label="Humidity"><input name="humidity" defaultValue={steel?.humidity ?? ""} className="input" placeholder="e.g. 55%" /></Field>
              <Field label="Testing location"><input name="testingLocation" defaultValue={steel?.testingLocation ?? ""} className="input" placeholder="Steel tensile area" /></Field>
            </div>

            <div className="p-5">
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Physical Characteristics of the Specimens</h3>
                  <p className="mt-1 text-sm text-muted">Enter at least three specimens for each diameter where applicable. Strength and elongation are calculated after saving.</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSteelRowCount((count) => count + 1)} className="btn-secondary px-3">Add specimen</button>
                  <button type="button" onClick={() => setSteelRowCount((count) => Math.max(1, count - 1))} className="btn-secondary px-3">Remove row</button>
                </div>
              </div>
              <div className="overflow-x-auto rounded-md border border-line">
                <table className="w-full min-w-[1500px] text-left text-sm">
                  <thead className="table-head">
                    <tr>
                      <th className="px-3 py-2">Specimen code</th>
                      <th className="px-3 py-2">Nominal Ø [mm]</th>
                      <th className="px-3 py-2">Actual Ø [mm]</th>
                      <th className="px-3 py-2">Weight [g]</th>
                      <th className="px-3 py-2">Total length Lt [mm]</th>
                      <th className="px-3 py-2">Initial Lo [mm] = 5 x &Oslash;</th>
                      <th className="px-3 py-2">Final Lu [mm]</th>
                      <th className="px-3 py-2">Yield load Fe [kN]</th>
                      <th className="px-3 py-2">Ultimate load Fm [kN]</th>
                      <th className="px-3 py-2">Post-test Ø [mm]</th>
                      <th className="px-3 py-2">Yield strength [MPa]</th>
                      <th className="px-3 py-2">Tensile strength [MPa]</th>
                      <th className="px-3 py-2">Elongation [%]</th>
                      <th className="px-3 py-2">Fracture type</th>
                      <th className="px-3 py-2">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {Array.from({ length: steelRowCount }, (_, index) => {
                      const specimen = steel?.specimens[index];
                      const diameterDefaults = [8, 8, 8, 12, 12, 12, 16, 16, 16];
                      const nominalDiameter = specimen?.nominalDiameterMm ?? diameterDefaults[index] ?? "";
                      const defaultCode = specimen?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/RB-${index + 1}`;
                      // Whatever is in the diameter box right now: what was typed
                      // this sitting, else what was saved, else the nominal size the
                      // box itself defaults to.
                      const diameterMm = steelDiameters[index] ?? specimen?.actualDiameterMm ?? (Number(nominalDiameter) || 0);
                      const initialGaugeLengthMm = calculateInitialGaugeLength(diameterMm, Number(nominalDiameter) || 0);
                      return (
                        <tr key={index}>
                          <td className="px-3 py-2"><input name={`specimenCode-${index}`} defaultValue={defaultCode} className="input min-w-36" /></td>
                          <td className="px-3 py-2"><input name={`nominalDiameterMm-${index}`} type="number" step="0.01" defaultValue={nominalDiameter} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`actualDiameterMm-${index}`} type="number" step="0.01" defaultValue={specimen?.actualDiameterMm ?? nominalDiameter} onChange={(event) => setSteelDiameters((current) => ({ ...current, [index]: Number(event.target.value) }))} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`weightG-${index}`} type="number" step="0.01" defaultValue={specimen?.weightG ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`totalLengthMm-${index}`} type="number" step="0.01" defaultValue={specimen?.totalLengthMm ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2 font-semibold text-ink">{initialGaugeLengthMm ? `${initialGaugeLengthMm} mm` : "—"}</td>
                          <td className="px-3 py-2"><input name={`finalGaugeLengthMm-${index}`} type="number" step="0.01" defaultValue={specimen?.finalGaugeLengthMm ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`yieldLoadKn-${index}`} type="number" step="0.01" defaultValue={specimen?.yieldLoadKn ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`ultimateLoadKn-${index}`} type="number" step="0.01" defaultValue={specimen?.ultimateLoadKn ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2"><input name={`postTestDiameterMm-${index}`} type="number" step="0.01" defaultValue={specimen?.postTestDiameterMm ?? ""} className="input min-w-24" /></td>
                          <td className="px-3 py-2 font-semibold text-ink">{specimen ? `${specimen.yieldStrengthMpa} MPa` : "Ruaj për të llogaritur"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{specimen ? `${specimen.tensileStrengthMpa} MPa` : "Ruaj për të llogaritur"}</td>
                          <td className="px-3 py-2 font-semibold text-ink">{specimen ? `${specimen.elongationPercent}%` : "Ruaj për të llogaritur"}</td>
                          <td className="px-3 py-2"><input name={`fractureType-${index}`} defaultValue={specimen?.fractureType ?? ""} className="input min-w-40" /></td>
                          <td className="px-3 py-2"><input name={`specimenNotes-${index}`} defaultValue={specimen?.notes ?? ""} className="input min-w-40" /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium text-ink">General notes</label>
                  <textarea name="notes" rows={4} defaultValue={steel?.notes} className="input mt-1" />
                </div>
                <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={steel?.checkedBy ?? ""} /></Field>
              </div>

              <div className="mt-5 flex justify-end">
                <button className="btn-secondary">Save steel tensile data</button>
              </div>
            </div>
          </fieldset></form>

          <aside className="space-y-4">
            {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
            <div className="surface-card p-4">
              <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
              <div className="mt-4 space-y-3">
                <button
                  onClick={complete}
                  disabled={!steel || !canEditWorksheet}
                  className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  Shëno testin si të përfunduar
                </button>
                <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
                <button
                  onClick={generateReport}
                  disabled={!canGenerateReport}
                  className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  Gjenero {steelReportCount} raport{steelReportCount === 1 ? "" : "e"}
                </button>
                <div className="soft-panel p-3 text-xs text-muted">
                  {steel?.specimens.length ?? 0} mostra të ruajtura. Raportet ndahen sipas diametrit me maksimum 3 mostra për raport.
                </div>
                {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
              </div>
            </div>
            <div className="surface-card p-4 text-sm">
              <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
              <Info label="Standard" value={activeTest.standard} />
              <Info label="Required test date" value={activeTest.requiredTestDate} />
              <Info label="Report due date" value={activeTest.dueDate} />
              <Info label="Priority" value={activeTest.priority} />
              <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
            </div>
          </aside>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={activeTest.testCode}
        description={`${client?.clientName ?? ""} / ${project?.projectName ?? ""} / ${sample?.sampleCode ?? ""} / ${activeTest.cubeCount} cube${activeTest.cubeCount === 1 ? "" : "s"} at ${activeTest.scheduledAgeDays} days`}
        action={<StageCell lifecycle={testLifecycle(activeTest, store.reports)} />}
      />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <form onSubmit={submit} className="surface-card"><fieldset disabled={!canEditWorksheet} className="m-0 min-w-0 border-0 p-0 disabled:opacity-70">
          <div className="border-b border-line bg-lab-porcelain px-5 py-4">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-lab-burgundy">Work Sheet</div>
            <h2 className="mt-1 text-lg font-semibold text-ink">Determination of Physical-Mechanical Characteristics of Concrete Cubes</h2>
            <p className="mt-1 text-sm text-muted">Translated from SL-FP-B-7.5.1.6 Rez. ne shtypje. One test can contain many cube specimens for the same client and project.</p>
          </div>

          <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
            <Field label="Register number"><input className="input bg-lab-porcelain" value={sample?.sampleCode ?? ""} readOnly /></Field>
            <Field label="Samples received in lab"><input className="input bg-lab-porcelain" value={formatEuropeanDate(sample?.dateReceived)} readOnly /></Field>
            <Field label="Casting date"><input name="castingDate" type="date" required defaultValue={concrete?.castingDate ?? activeTest.concretingDate ?? sample?.concretingDate ?? sample?.dateReceived ?? ""} className="input" /></Field>
            <Field label="Testing start date"><input name="testStartDate" type="date" defaultValue={concrete?.testStartDate ?? activeTest.requiredTestDate} className="input" /></Field>
            <Field label="Testing end date"><input name="testEndDate" type="date" defaultValue={concrete?.testEndDate ?? activeTest.requiredTestDate} className="input" /></Field>
            <Field label="Test date for report"><input name="testDate" type="date" required defaultValue={concrete?.testDate ?? activeTest.requiredTestDate} className="input" /></Field>
            <Field label="Test"><input className="input bg-lab-porcelain" value="Compressive strength of concrete cubes" readOnly /></Field>
            <Field label="Applied standard"><input className="input bg-lab-porcelain" value={activeTest.standard} readOnly /></Field>
            <Field label="Assigned technician"><EmployeeSelect name="technicianName" employees={activeEmployees} required value={concrete?.technicianName ?? "Youssef Khalil"} /></Field>
            <Field label="Checked by"><EmployeeSelect name="checkedBy" employees={activeEmployees} value={concrete?.checkedBy ?? ""} /></Field>
            <Field label="Element"><input name="element" defaultValue={concrete?.element ?? sample?.sampleDescription ?? ""} className="input" placeholder="e.g. Foundation slab, Column C12" /></Field>
            <Field label="Strength class"><input name="strengthClass" defaultValue={concrete?.strengthClass ?? ""} className="input" placeholder="e.g. C25/30" /></Field>
            <Field label="Other data"><input name="otherData" defaultValue={concrete?.otherData ?? ""} className="input" /></Field>
            <div className="md:col-span-3">
              <TruckPlates plates={truckPlates} setPlates={setTruckPlates} />
            </div>
            <div className="md:col-span-3">
              <label className="text-sm font-medium text-ink">Equipment used</label>
              <input
                name="machineUsed"
                required
                defaultValue={concrete?.machineUsed ?? "Electronic balance max. 30000 g; metal ruler/caliper; Controls 2000 kN concrete press"}
                className="input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 border-b border-line p-5 md:grid-cols-3">
            <div className="md:col-span-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Laboratory Environmental Conditions</h3>
            </div>
            <Field label="Temperature"><input name="temperature" defaultValue={concrete?.temperature ?? ""} className="input" placeholder="e.g. 22 C" /></Field>
            <Field label="Humidity"><input name="humidity" defaultValue={concrete?.humidity ?? ""} className="input" placeholder="e.g. 55%" /></Field>
            <Field label="Testing location"><input name="testingLocation" defaultValue={concrete?.testingLocation ?? ""} className="input" placeholder="Laboratory room / press area" /></Field>
          </div>

          <div className="p-5">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">Physical Characteristics of the Specimens</h3>
                <p className="mt-1 text-sm text-muted">Strength is calculated as load divided by loaded area for each cube.</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setRowCount((count) => count + 1)} className="btn-secondary px-3">Add cube</button>
                <button type="button" onClick={() => setRowCount((count) => Math.max(1, count - 1))} className="btn-secondary px-3">Remove row</button>
              </div>
            </div>
            <div className="overflow-x-auto rounded-md border border-line">
              <table className="w-full min-w-[1200px] text-left text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-3 py-2">No.</th>
                    <th className="px-3 py-2">Specimen code</th>
                    <th className="px-3 py-2">Age (days)</th>
                    <th className="px-3 py-2">Length (mm)</th>
                    <th className="px-3 py-2">Width (mm)</th>
                    <th className="px-3 py-2">Height (mm)</th>
                    <th className="px-3 py-2">Weight (kg)</th>
                    <th className="px-3 py-2">Load (kN)</th>
                    <th className="px-3 py-2">Strength (MPa)</th>
                    <th className="px-3 py-2">Targa e kamionit</th>
                    <th className="px-3 py-2">Visual inspection</th>
                    <th className="px-3 py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {Array.from({ length: rowCount }, (_, index) => {
                    const specimen = existingSpecimens[index];
                    const savedPlate = specimen?.truckPlate ? plateCase(specimen.truckPlate) : "";
                    const defaultCode = specimen?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${activeTest.scheduledAgeDays}d-${index + 1}`;
                    return (
                      <tr key={index}>
                        <td className="px-3 py-2 font-semibold text-ink">{index + 1}</td>
                        <td className="px-3 py-2"><input name={`specimenCode-${index}`} defaultValue={defaultCode} className="input min-w-36" /></td>
                        <td className="px-3 py-2"><input name={`ageDays-${index}`} type="number" defaultValue={specimen?.ageDays ?? 28} className="input min-w-24" /></td>
                        <td className="px-3 py-2"><input name={`lengthMm-${index}`} type="number" defaultValue={specimen?.lengthMm ?? 150} className="input min-w-24" /></td>
                        <td className="px-3 py-2"><input name={`widthMm-${index}`} type="number" defaultValue={specimen?.widthMm ?? 150} className="input min-w-24" /></td>
                        <td className="px-3 py-2"><input name={`heightMm-${index}`} type="number" defaultValue={specimen?.heightMm ?? 150} className="input min-w-24" /></td>
                        <td className="px-3 py-2"><input name={`weightKg-${index}`} type="number" step="0.01" defaultValue={specimen?.weightKg ?? ""} className="input min-w-24" /></td>
                        <td className="px-3 py-2"><input name={`maximumLoadKn-${index}`} type="number" step="0.01" defaultValue={specimen?.maximumLoadKn ?? ""} className="input min-w-24" /></td>
                        <td className="px-3 py-2 font-semibold text-ink">{specimen ? `${specimen.compressiveStrengthMpa} MPa` : "Ruaj për të llogaritur"}</td>
                        <td className="px-3 py-2">
                          <select
                            name={`truckPlate-${index}`}
                            defaultValue={savedPlate}
                            key={`plate-${index}-${filledPlates.join("|")}`}
                            className="input min-w-32"
                          >
                            <option value="">—</option>
                            {/* A plate saved earlier but since removed from the
                                list above still has to be selectable, or saving
                                the sheet would silently clear it. Both sides are
                                raised to capitals, so a plate saved in lower case
                                still matches an option and keeps its cube. */}
                            {(savedPlate && !filledPlates.includes(savedPlate)
                              ? [savedPlate, ...filledPlates]
                              : filledPlates
                            ).map((plate) => (
                              <option key={plate} value={plate}>{plate}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2"><input name={`visualInspection-${index}`} defaultValue={specimen?.visualInspection ?? ""} className="input min-w-44" /></td>
                        <td className="px-3 py-2"><input name={`specimenNotes-${index}`} defaultValue={specimen?.notes ?? ""} className="input min-w-40" /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-5">
              <label className="text-sm font-medium text-ink">General notes</label>
              <textarea name="notes" rows={4} defaultValue={concrete?.notes} className="input mt-1" />
            </div>

            <div className="mt-5 flex justify-end">
              <button className="btn-secondary">Save data</button>
            </div>
          </div>
        </fieldset></form>

        <aside className="space-y-4">
          {sample ? <AggregateFractionCard sampleId={sample.id} /> : null}
          <div className="surface-card p-4">
            <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
            <div className="mt-4 space-y-3">
              <button
                onClick={complete}
                disabled={!concrete || !canEditWorksheet}
                className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Shëno testin si të përfunduar
              </button>
              <TechnicalReviewControls canReview={canReviewTest} reviewPending={isAwaitingTechnicalReview} approveTest={approveTechnicalResult} rejectTest={rejectTechnicalResult} />
              <button
                onClick={generateReport}
                disabled={!canGenerateReport}
                className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Gjenero {expectedReportCount} raport{expectedReportCount === 1 ? "" : "e"}
              </button>
              {concrete ? (
                <div className="soft-panel p-3 text-xs text-muted">
                  {specimenCount || 1} kub{(specimenCount || 1) === 1 ? "" : "e"} do të ndahen në raporte me maksimum 3 kube për secilin raport.
                </div>
              ) : null}
              {report ? <Link className="btn-secondary block text-center" href={`/reports/${report.id}`}>Hap raportin</Link> : null}
            </div>
          </div>
          <div className="surface-card p-4 text-sm">
            <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
            <Info label="Standard" value={activeTest.standard} />
            <Info label="Required test date" value={activeTest.requiredTestDate} />
            <Info label="Report due date" value={activeTest.dueDate} />
            <Info label="Priority" value={activeTest.priority} />
            <Info label="Assigned technician" value={store.users.find((user) => user.id === activeTest.assignedTechnician)?.fullName} />
          </div>
        </aside>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-ink">
      {testUiLabel(label)}
      <div className="mt-1">{children}</div>
    </label>
  );
}

function EmployeeSelect({
  name,
  employees,
  value,
  required = false
}: {
  name: string;
  employees: LabUser[];
  value?: string;
  required?: boolean;
}) {
  const selectedValue = employees.some((employee) => employee.fullName === value) ? value : "";
  return (
    <select name={name} required={required} defaultValue={selectedValue} className="input">
      <option value="" disabled={required}>
        Zgjidh punonjësin
      </option>
      {employees.map((employee) => (
        <option key={employee.id} value={employee.fullName}>
          {employee.fullName}{employee.position ? ` - ${employee.position}` : ""}
        </option>
      ))}
    </select>
  );
}

function MortarWorksheetSection({
  mortarKind,
  mortar,
  sample,
  activeTest,
  rowCount,
  setRowCount
}: {
  mortarKind: MortarTestKind;
  mortar?: MortarTest;
  sample?: Sample;
  activeTest: LabTest;
  rowCount: number;
  setRowCount: Dispatch<SetStateAction<number>>;
}) {
  if (mortarKind === "granulometry") {
    return (
      <div className="p-5">
        <Field label="Pesha e mostrës për testim [g]"><input name="sampleMassG" type="number" step="0.01" defaultValue={mortar?.granulometry?.sampleMassG ?? ""} className="input max-w-xs" /></Field>
        <div className="mt-4 overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="table-head"><tr><th className="px-3 py-2">Sita [mm]</th><th className="px-3 py-2">Pesha e mbetur [g]</th><th className="px-3 py-2">% mbetur</th><th className="px-3 py-2">% kumulative</th><th className="px-3 py-2">% kalon</th></tr></thead>
            <tbody className="divide-y divide-line">
              {mortarSieveSizes.map((sieve, index) => {
                const row = mortar?.granulometry?.rows[index];
                return <tr key={sieve}><td className="px-3 py-2 font-semibold text-ink">{sieve}</td><td className="px-3 py-2"><input name={`mortarRetained-${index}`} type="number" step="0.01" defaultValue={row?.retainedMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2">{row?.retainedPercent ?? "Ruaj"}</td><td className="px-3 py-2">{row?.cumulativeRetainedPercent ?? "Ruaj"}</td><td className="px-3 py-2 font-semibold text-ink">{row?.passingPercent ?? "Ruaj"}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mortarKind === "adhesion") {
    return (
      <div className="p-5">
        <MortarRowsToolbar title="Rezistenca në ngjitje" rowCount={rowCount} setRowCount={setRowCount} />
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="table-head"><tr><th className="px-3 py-2">Prova</th><th className="px-3 py-2">Kodi</th><th className="px-3 py-2">Diametri [mm]</th><th className="px-3 py-2">Maturimi [ditë]</th><th className="px-3 py-2">Gradienti</th><th className="px-3 py-2">Forca [N]</th><th className="px-3 py-2">Rezistenca [MPa]</th><th className="px-3 py-2">Tipi i thyerjes</th></tr></thead>
            <tbody className="divide-y divide-line">
              {Array.from({ length: rowCount }, (_, index) => {
                const row = mortar?.adhesion?.[index];
                return <tr key={index}><td className="px-3 py-2 font-semibold">{index + 1}</td><td className="px-3 py-2"><input name={`adhSpecimenCode-${index}`} defaultValue={row?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${index + 1}`} className="input min-w-32" /></td><td className="px-3 py-2"><input name={`adhDiameter-${index}`} type="number" step="0.1" defaultValue={row?.diameterMm ?? 50} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`adhAge-${index}`} type="number" defaultValue={row?.ageDays ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`adhRate-${index}`} type="number" step="0.001" defaultValue={row?.loadingRateNmm2s ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`adhForce-${index}`} type="number" step="1" defaultValue={row?.failureForceN ?? ""} className="input min-w-28" /></td><td className="px-3 py-2 font-semibold text-ink">{row?.adhesionStrengthMpa ?? "Ruaj"}</td><td className="px-3 py-2"><input name={`adhFailure-${index}`} defaultValue={row?.failureMode ?? ""} className="input min-w-36" /></td></tr>;
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mortarKind === "dry-density" || mortarKind === "fresh-density") {
    return (
      <div className="p-5">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink">{mortarKind === "dry-density" ? "Densiteti në të thatë" : "Densiteti i llaçit të freskët"}</h3>
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="table-head"><tr>{mortarKind === "dry-density" ? ["Mostra", "Masa e thatë [g]", "Gjatësia [mm]", "Gjerësia [mm]", "Lartësia [mm]", "Densiteti [kg/m3]"].map((head) => <th key={head} className="px-3 py-2">{head}</th>) : ["Prova", "Masa enës bosh [g]", "Masa enës me llaç [g]", "Vëllimi [L]", "Densiteti [kg/m3]"].map((head) => <th key={head} className="px-3 py-2">{head}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {[0, 1, 2].map((index) => {
                const dry = mortar?.dryDensity?.[index];
                const fresh = mortar?.freshDensity?.[index];
                return mortarKind === "dry-density"
                  ? <tr key={index}><td className="px-3 py-2"><input name={`drySpecimenCode-${index}`} defaultValue={dry?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${index + 1}`} className="input min-w-32" /></td><td className="px-3 py-2"><input name={`dryMass-${index}`} type="number" step="0.01" defaultValue={dry?.dryMassG ?? ""} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`dryLength-${index}`} type="number" step="0.1" defaultValue={dry?.lengthMm ?? 40} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`dryWidth-${index}`} type="number" step="0.1" defaultValue={dry?.widthMm ?? 40} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`dryHeight-${index}`} type="number" step="0.1" defaultValue={dry?.heightMm ?? 160} className="input min-w-24" /></td><td className="px-3 py-2 font-semibold text-ink">{dry?.densityKgM3 ?? "Ruaj"}</td></tr>
                  : <tr key={index}><td className="px-3 py-2 font-semibold">{index + 1}</td><td className="px-3 py-2"><input name={`freshEmpty-${index}`} type="number" step="0.01" defaultValue={fresh?.emptyContainerMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`freshFilled-${index}`} type="number" step="0.01" defaultValue={fresh?.filledContainerMassG ?? ""} className="input min-w-28" /></td><td className="px-3 py-2"><input name={`freshVolume-${index}`} type="number" step="0.01" defaultValue={fresh?.containerVolumeL ?? 1.15} className="input min-w-24" /></td><td className="px-3 py-2 font-semibold text-ink">{fresh?.densityKgM3 ?? "Ruaj"}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mortarKind === "chemical") {
    return (
      <div className="grid gap-4 p-5 md:grid-cols-3">
        <Field label="Masa e kampionit [g]"><input name="chemSampleMass" type="number" step="0.001" defaultValue={mortar?.chemical?.sampleMassG ?? 1} className="input" /></Field>
        <Field label="SiO2: kroxholi para [g]"><input name="silicaBefore" type="number" step="0.0001" defaultValue={mortar?.chemical?.silicaCrucibleBeforeG ?? ""} className="input" /></Field>
        <Field label="SiO2: pas kalcinimit [g]"><input name="silicaAfter" type="number" step="0.0001" defaultValue={mortar?.chemical?.silicaCrucibleAfterG ?? ""} className="input" /></Field>
        <Field label="CaO: EDTA [ml]"><input name="caoEdta" type="number" step="0.001" defaultValue={mortar?.chemical?.caoEdtaVolumeMl ?? ""} className="input" /></Field>
        <Field label="Ekuivalenti CaO"><input name="caoEquivalent" type="number" step="0.0001" defaultValue={mortar?.chemical?.caoEquivalent ?? 1.0001} className="input" /></Field>
        <Field label="MgO: EDTA total [ml]"><input name="mgoCombinedEdta" type="number" step="0.001" defaultValue={mortar?.chemical?.mgoCombinedEdtaMl ?? ""} className="input" /></Field>
        <Field label="Ekuivalenti MgO"><input name="magnesiumEquivalent" type="number" step="0.0001" defaultValue={mortar?.chemical?.magnesiumEquivalent ?? 1.0001} className="input" /></Field>
        <Field label="SO3: kroxholi para [g]"><input name="so3Before" type="number" step="0.0001" defaultValue={mortar?.chemical?.so3CrucibleBeforeG ?? ""} className="input" /></Field>
        <Field label="SO3: pas kalcinimit [g]"><input name="so3After" type="number" step="0.0001" defaultValue={mortar?.chemical?.so3CrucibleAfterG ?? ""} className="input" /></Field>
        <InfoInline label="SiO2" value={mortar?.chemical ? `${mortar.chemical.silicaPercent}%` : "Ruaj"} />
        <InfoInline label="CaO" value={mortar?.chemical ? `${mortar.chemical.calciumOxidePercent}%` : "Ruaj"} />
        <InfoInline label="MgO / SO3" value={mortar?.chemical ? `${mortar.chemical.magnesiumOxidePercent}% / ${mortar.chemical.sulfateSo3Percent}%` : "Ruaj"} />
      </div>
    );
  }

  return (
    <div className="p-5">
      <MortarRowsToolbar title={mortarKind === "compression-flexural" ? "Rezistenca në shtypje dhe përkulje" : "Rezistenca në shtypje"} rowCount={rowCount} setRowCount={setRowCount} />
      <div className="overflow-x-auto rounded-md border border-line">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead className="table-head"><tr><th className="px-3 py-2">Nr.</th><th className="px-3 py-2">Kodi</th><th className="px-3 py-2">Testi</th><th className="px-3 py-2">Maturimi</th><th className="px-3 py-2">Përgatitja</th><th className="px-3 py-2">Testimi</th><th className="px-3 py-2">Gjatësia</th><th className="px-3 py-2">Gjerësia</th><th className="px-3 py-2">Lartësia</th><th className="px-3 py-2">Sipërfaqja</th><th className="px-3 py-2">Ngarkesa [kN]</th><th className="px-3 py-2">Rezistenca [MPa]</th></tr></thead>
          <tbody className="divide-y divide-line">
            {Array.from({ length: rowCount }, (_, index) => {
              const row = mortar?.strength?.[index];
              const isFlexuralDefault = mortarKind === "compression-flexural" && [2, 5, 8].includes(index);
              return <tr key={index}><td className="px-3 py-2 font-semibold">{index + 1}</td><td className="px-3 py-2"><input name={`strengthSpecimenCode-${index}`} defaultValue={row?.specimenCode ?? `${sample?.sampleCode ?? "Sample"}/${index + 1}`} className="input min-w-32" /></td><td className="px-3 py-2"><select name={`strengthType-${index}`} defaultValue={row?.testType ?? (isFlexuralDefault ? "Flexural" : "Compressive")} className="input min-w-36"><option value="Compressive">Shtypje</option><option value="Flexural">Përkulje</option></select></td><td className="px-3 py-2"><input name={`strengthAge-${index}`} type="number" defaultValue={row?.ageDays ?? activeTest.scheduledAgeDays ?? ""} className="input min-w-20" /></td><td className="px-3 py-2"><input name={`strengthPreparationDate-${index}`} type="date" defaultValue={row?.preparationDate ?? ""} className="input min-w-36" /></td><td className="px-3 py-2"><input name={`strengthTestDate-${index}`} type="date" defaultValue={row?.testDate ?? activeTest.requiredTestDate} className="input min-w-36" /></td><td className="px-3 py-2"><input name={`strengthLength-${index}`} type="number" step="0.1" defaultValue={row?.lengthMm ?? 40} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`strengthWidth-${index}`} type="number" step="0.1" defaultValue={row?.widthMm ?? 40} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`strengthHeight-${index}`} type="number" step="0.1" defaultValue={row?.heightMm ?? 40} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`strengthArea-${index}`} type="number" step="0.1" defaultValue={row?.surfaceAreaMm2 ?? (isFlexuralDefault ? 426.7 : 1600)} className="input min-w-24" /></td><td className="px-3 py-2"><input name={`strengthLoad-${index}`} type="number" step="0.01" defaultValue={row?.loadKn ?? ""} className="input min-w-24" /></td><td className="px-3 py-2 font-semibold text-ink">{row?.strengthMpa ?? "Ruaj"}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MortarRowsToolbar({ title, rowCount, setRowCount }: { title: string; rowCount: number; setRowCount: Dispatch<SetStateAction<number>> }) {
  return <RowsToolbar title={title} rowCount={rowCount} setRowCount={setRowCount} />;
}

function RowsToolbar({ title, rowCount, setRowCount }: { title: string; rowCount: number; setRowCount: Dispatch<SetStateAction<number>> }) {
  return (
    <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">{title}</h3>
      <div className="flex gap-2">
        <button type="button" onClick={() => setRowCount((count) => count + 1)} className="btn-secondary px-3">Shto rresht</button>
        <button type="button" onClick={() => setRowCount((count) => Math.max(1, count - 1))} className="btn-secondary px-3">Hiq rresht</button>
      </div>
    </div>
  );
}

function AsphaltReportButton({ label, report, canGenerate, onClick }: { label: string; report?: { id: string; reportNumber: string }; canGenerate: boolean; onClick: () => void }) {
  return report ? (
    <Link href={`/reports/${report.id}`} className="btn-secondary text-center">{label}: {report.reportNumber}</Link>
  ) : (
    <button type="button" onClick={onClick} disabled={!canGenerate} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">{label}</button>
  );
}

function ConcreteWaterRow({
  label,
  unit = "",
  names,
  values,
  average,
  type = "text"
}: {
  label: string;
  unit?: string;
  names: string[];
  values: Array<string | number | undefined>;
  average?: number;
  type?: "text" | "number";
}) {
  return (
    <tr>
      <td className="px-3 py-2 font-semibold text-ink">{label}</td>
      <td className="px-3 py-2">{unit}</td>
      {names.map((name, index) => (
        <td key={name} className="px-3 py-2">
          <input name={name} type={type} step={type === "number" ? "0.1" : undefined} defaultValue={values[index] ?? ""} className="input min-w-28" />
        </td>
      ))}
      <td className="px-3 py-2 font-semibold text-ink">{average ?? ""}</td>
    </tr>
  );
}

function TestActionsSidebar({
  ready,
  activeTest,
  sampleId,
  reportId,
  complete,
  generateReport,
  message,
  canEdit,
  canGenerateReport,
  canReview,
  reviewPending,
  approveTest,
  rejectTest,
  technicianName
}: {
  ready: boolean;
  activeTest: { status: string; standard: string; requiredTestDate: string; dueDate: string };
  /**
   * The sample under test, so a sand or gravel one can be given its particle
   * size here. The card shows itself only where that applies, so every other
   * worksheet in the building passes this and sees nothing.
   */
  sampleId?: string;
  reportId?: string;
  complete: () => void;
  generateReport: () => void;
  message: string;
  canEdit: boolean;
  canGenerateReport: boolean;
  canReview: boolean;
  reviewPending: boolean;
  approveTest: () => void;
  rejectTest: () => void;
  technicianName?: string;
}) {
  return (
    <aside className="space-y-4">
      <div className="surface-card p-4">
        <h2 className="text-base font-semibold text-ink">Veprimet e procesit</h2>
        <div className="mt-4 space-y-3">
          <button onClick={complete} disabled={!ready || !canEdit} className="btn-success w-full disabled:cursor-not-allowed disabled:bg-slate-300">Dërgo testin për verifikim</button>
          {reviewPending && canReview ? (
            <div className="rounded-md border border-purple-200 bg-purple-50 p-3 text-sm">
              <p className="font-semibold text-ink">Verifikimi teknik nga Kryelaboranti</p>
              <div className="mt-3 grid gap-2">
                <button onClick={approveTest} className="btn-success w-full">Mirato rezultatet</button>
                <button onClick={rejectTest} className="w-full rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-lab-red transition hover:bg-red-50">Refuzo / përsërit testin</button>
              </div>
            </div>
          ) : null}
          <button onClick={generateReport} disabled={!canGenerateReport} className="btn-primary w-full disabled:cursor-not-allowed disabled:bg-slate-300">Gjenero raportin</button>
          {!canEdit ? <div className="soft-panel p-3 text-xs text-muted">Të dhënat e testit janë të kyçura pasi rezultati është miratuar. Për t&apos;i ndryshuar, raporti duhet të refuzohet (kthen testin për përsëritje) ose kampioni të rishkruhet. / The test data is locked once the result is approved. To change it, the report must be rejected (which reopens the test) or the sample re-written.</div> : null}
          <div className="soft-panel p-3 text-xs text-muted">{message}</div>
          {reportId ? <Link className="btn-secondary block text-center" href={`/reports/${reportId}`}>Hap raportin</Link> : null}
        </div>
      </div>
      {/* An aggregate arrives for several tests at once and the fraction
          belongs to the sample, not to any one of them — a sand booked in for
          grading, density and sand equivalent is three worksheets and one
          particle size. Whichever of them is open, it can be recorded from
          here, instead of only from the grading sheet it happens to be read
          off. */}
      {sampleId ? <AggregateFractionCard sampleId={sampleId} /> : null}
      <div className="surface-card p-4 text-sm">
        <h2 className="text-base font-semibold text-ink">Të dhënat e testit</h2>
        <Info label="Standard" value={activeTest.standard} />
        <Info label="Required test date" value={activeTest.requiredTestDate} />
        <Info label="Report due date" value={activeTest.dueDate} />
        <Info label="Assigned technician" value={technicianName} />
      </div>
    </aside>
  );
}

function TechnicalReviewControls({
  canReview,
  reviewPending,
  approveTest,
  rejectTest
}: {
  canReview: boolean;
  reviewPending: boolean;
  approveTest: () => void;
  rejectTest: () => void;
}) {
  if (!canReview || !reviewPending) return null;

  return (
    <div className="rounded-md border border-purple-200 bg-purple-50 p-3 text-sm">
      <p className="font-semibold text-ink">Verifikimi teknik nga Kryelaboranti</p>
      <div className="mt-3 grid gap-2">
        <button onClick={approveTest} className="btn-success w-full">Mirato rezultatet</button>
        <button onClick={rejectTest} className="w-full rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-lab-red transition hover:bg-red-50">Refuzo / përsërit testin</button>
      </div>
    </div>
  );
}

function ChemicalSection<T>({
  title,
  subtitle,
  headers,
  rows,
  names,
  values
}: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: Array<T | undefined>;
  names: (index: number) => string[];
  values: (row: T | undefined) => Array<number | undefined>;
}) {
  return (
    <div className="border-b border-line p-5">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-ink">{title}</h3>
      <p className="mt-1 text-sm text-muted">{subtitle}</p>
      <div className="mt-4 overflow-x-auto rounded-md border border-line">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="table-head">
            <tr>
                    <th className="px-3 py-2">Prova</th>
              {headers.map((header) => (
                <th key={header} className="px-3 py-2">{header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row, rowIndex) => {
              const rowNames = names(rowIndex + 1);
              const rowValues = values(row);
              return (
                <tr key={rowIndex}>
                  <td className="px-3 py-2 font-semibold text-ink">Testi {rowIndex + 1}</td>
                  {headers.map((header, cellIndex) => (
                    <td key={header} className="px-3 py-2">
                      {cellIndex < rowNames.length ? (
                        <input
                          name={rowNames[cellIndex]}
                          type="number"
                          step="0.001"
                          defaultValue={rowValues[cellIndex] ?? ""}
                          className="input min-w-32"
                        />
                      ) : (
                        <span className="font-semibold text-ink">{rowValues[cellIndex] ?? "Ruaj për të llogaritur"}</span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function InfoInline({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{testUiLabel(label)}</div>
      <div className="mt-1 font-semibold text-ink">{formatEuropeanDate(value)}</div>
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string }) {
  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{testUiLabel(label)}</div>
      <div className="mt-1 font-semibold text-ink">{formatEuropeanDate(value)}</div>
    </div>
  );
}

const testUiLabels: Record<string, string> = {
  "Sample type": "Tipi i kampionit",
  "Testing start date": "Data e fillimit të testimit",
  "Testing end date": "Data e përfundimit të testimit",
  "Testing location": "Vendi i testimit",
  Technician: "Tekniku",
  "Checked by": "Kontrolluar nga",
  Standard: "Standardi",
  "Required test date": "Data e kërkuar e testimit",
  "Report due date": "Afati i raportit",
  Priority: "Prioriteti",
  "Assigned technician": "Tekniku i caktuar",
  "Test Metadata": "Të dhënat e testit",
  "Register number": "Numri i regjistrit",
  "Samples received in lab": "Kampionët e pranuar në laborator",
  "Casting date": "Data e betonimit",
  "Test date for report": "Data e testimit për raport",
  Test: "Testi",
  "Applied standard": "Standardi i aplikuar",
  "Equipment used": "Pajisjet e përdorura",
  Temperature: "Temperatura",
  Humidity: "Lagështia",
  "General notes": "Shënime të përgjithshme"
};

/**
 * Whether a sample row of the thermal sheet has a board in it, read off the
 * form as it stands.
 *
 * The four inputs are uncontrolled, so the one being typed into is not yet in
 * state when its onChange runs; asking the form is simpler than threading
 * four values through and always agrees with what is on screen.
 */
function boardRowDelivered(form: HTMLFormElement | null, index: number) {
  if (!form) return false;
  return ["thermalLength", "thermalWidth", "thermalThickness", "thermalMass"].some((field) => {
    const input = form.elements.namedItem(`${field}-${index}`);
    return input instanceof HTMLInputElement && Number(input.value) > 0;
  });
}

function testUiLabel(label: string) {
  return testUiLabels[label] ?? label;
}

/**
 * Targat e kamionëve — the delivery vehicles a pour came from.
 *
 * Three boxes are shown before anyone types, because three is the common case
 * and an empty list invites the field to be skipped. More are added as needed,
 * rather than showing a wall of boxes that mostly stay blank and make the sheet
 * look unfinished. There is no upper limit: a large pour can arrive on two
 * dozen loads, and a worksheet that cannot record them all is worse than an
 * untidy one.
 */
function TruckPlates({ plates, setPlates }: { plates: string[]; setPlates: (plates: string[]) => void }) {
  const filled = plates.filter((plate) => plate.trim()).length;

  return (
    <div className="rounded-md border border-line bg-lab-porcelain p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label className="text-sm font-medium text-ink">
          Targat e kamionëve <span className="font-normal text-muted">/ Truck plate numbers</span>
        </label>
        <span className="text-xs text-muted">
          {filled} {filled === 1 ? "targë e plotësuar" : "targa të plotësuara"} · secili kub i lidhet njërës prej tyre më poshtë
        </span>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {plates.map((plate, index) => (
          <div key={index} className="relative">
            <input
              value={plate}
              // The box was styled `uppercase`, which moves pixels and not the
              // value, so the register kept whatever case was typed. Raised here
              // instead, where it becomes the text everything else reads.
              onChange={(event) => setPlates(plates.map((row, i) => (i === index ? plateCase(event.target.value) : row)))}
              placeholder={`Targa ${index + 1}`}
              className="input pr-8 uppercase"
            />
            {/* Removing a plate is only offered beyond the first three, so the
                sheet cannot be left with nowhere to record a delivery. */}
            {plates.length > 3 ? (
              <button
                type="button"
                onClick={() => setPlates(plates.filter((_, i) => i !== index))}
                aria-label={`Hiq targën ${index + 1}`}
                className="absolute inset-y-0 right-2 text-muted transition hover:text-lab-burgundy"
              >
                ×
              </button>
            ) : null}
          </div>
        ))}
      </div>

      {/* No ceiling: a large pour can arrive on two dozen loads, and the
          worksheet has to be able to describe the pour in front of it. The
          five-at-a-time button is there because adding twenty-four boxes one
          press at a time is its own kind of limit. */}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPlates([...plates, ""])}
          className="rounded-md border border-line bg-white px-3 py-1.5 text-sm font-semibold text-lab-burgundy transition hover:border-lab-burgundy hover:bg-lab-burgundy hover:text-white"
        >
          + Shto targë
        </button>
        <button
          type="button"
          onClick={() => setPlates([...plates, "", "", "", "", ""])}
          className="rounded-md border border-line bg-white px-3 py-1.5 text-sm font-semibold text-muted transition hover:border-lab-burgundy hover:text-lab-burgundy"
        >
          + Shto 5
        </button>
      </div>
    </div>
  );
}
