import type { GeotechTest } from "./geotech/types";
export type Role =
  | "Admin / Managing Director"
  | "Chief of Lab"
  | "Quality Manager"
  | "Operations Manager"
  | "Document Controller"
  // Runs the whole cycle on a sample except the sign-off: registers it, points
  // it at its client, performs the test and prepares the report. Approval stays
  // with the Chief of Lab, so an engineer never passes their own work.
  | "Lab Engineer"
  | "Technician"
  | "Chief Technician";

export type SampleType = string;

// The single lifecycle every entity (sample, test, report) is shown against.
export type SampleStatus =
  | "Registered"
  | "Accepted"
  | "In Testing"
  | "Partially Tested"
  | "Tested"
  | "In Reporting"
  | "Report Issued"
  | "Delivered";

export type TestStatus =
  | "Pending"
  | "Scheduled"
  | "In Progress"
  | "Completed"
  | "Pending Technical Review"
  | "Delayed"
  | "Report Drafted"
  | "Pending Approval"
  | "Approved"
  | "Report Approved"
  | "Rejected"
  | "Issued"
  | "Sent to Client";

export type ReportStatus = "Draft" | "Report Drafted" | "Pending Approval" | "Approved" | "Rejected" | "Issued" | "Sent to Client";

export type Priority = "Normal" | "High" | "Urgent";

export type ProcedureRevisionStatus = "Current" | "Draft" | "In Review" | "Approved" | "Superseded" | "Rejected";

export interface LabUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  position?: string;
  phone?: string;
  workAreas?: string[];
  isActive?: boolean;
}

export interface Client {
  id: string;
  clientCode: string;
  clientName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  notes?: string;
}

export interface Project {
  id: string;
  clientId: string;
  projectName: string;
  location: string;
  description?: string;
}

/**
 * One accredited test asked for on a sample.
 *
 * Most materials arrive for a single determination, which is what
 * requestedTestType holds. An aggregate rarely does: the same sand is asked
 * for granulometry, sand equivalent and Los Angeles at once, and each of those
 * is its own worksheet, its own standard and its own certificate. Those extra
 * ones are listed on the sample, and accepting it creates a test for each.
 */
export interface RequestedTest {
  testName: string;
  standard: string;
}

export interface Sample {
  id: string;
  sampleCode: string;
  clientId: string;
  projectId: string;
  sampleType: SampleType;
  sampleDescription: string;
  /**
   * Sand and gravel only: where the material was won and which fraction it is.
   * Kept beside the description rather than only inside it, so a question like
   * "every river sand tested this year" can be answered from the register.
   *
   * Absent on everything registered before the two were asked for, and both
   * can still be filled in on those samples long afterwards - the fraction is
   * only knowable once the sieving is done, so it is never registration data.
   * See setAggregateNaming in lib/lab-store.tsx for who may, and when.
   *
   * The fraction is the two sizes the lab measured; aggregateFraction is the
   * label built from them for printing. On the three samples named from the
   * short list this replaced, the label is all there is and the sizes are
   * absent - lib/aggregate-subtypes.ts reads the pair back out of it.
   */
  aggregateOrigin?: string;
  aggregateFraction?: string;
  aggregateFractionMinMm?: number;
  aggregateFractionMaxMm?: number;
  quantity: number;
  dateReceived: string;
  timeReceived: string;
  collectionMethod: "Delivered by client" | "Collected by lab technician";
  deliveredBy?: string;
  collectedBy?: string;
  concretingDate?: string;
  requestedTestType: string;
  standard: string;
  /** Further tests asked for on the same material — see RequestedTest. Absent on everything registered before aggregates could carry more than one. */
  additionalTests?: RequestedTest[];
  requiredTestDate: string;
  reportDueDate: string;
  status: SampleStatus;
  assignedTechnician?: string;
  testSchedules?: Array<{
    cubeCount: number;
    ageDays: number;
    concretingDate?: string;
    requiredTestDate: string;
    reportDueDate: string;
  }>;
  notes?: string;
  /**
   * Links samples that were registered together from one intake form, back when
   * the form could take several materials at once. One delivery of sand and
   * gravel is now registered as one sample each, so nothing sets this any more —
   * the samples that carry it still show as linked.
   */
  sampleGroupId?: string;
  createdBy: string;
  createdAt: string;
}

export interface LabTest {
  id: string;
  testCode: string;
  sampleId: string;
  clientId: string;
  projectId: string;
  testType: string;
  standard: string;
  assignedTechnician: string;
  cubeCount: number;
  scheduledAgeDays: number;
  concretingDate?: string;
  requiredTestDate: string;
  dueDate: string;
  status: TestStatus;
  priority: Priority;
  completedAt?: string;
  completedBy?: string;
  notes?: string;
  createdAt: string;
}

export interface ConcreteCompressiveTest {
  id: string;
  testId: string;
  /** Who checked the result; signs the report as laboratory responsible. */
  checkedBy?: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  castingDate: string;
  testDate: string;
  ageDays: number;
  cubeLength: number;
  cubeWidth: number;
  cubeHeight: number;
  weight: number;
  maximumLoadKn: number;
  loadedAreaMm2: number;
  compressiveStrengthMpa: number;
  failureType: string;
  machineUsed: string;
  technicianName: string;
  notes?: string;
  element?: string;
  otherData?: string;
  strengthClass?: string;
  /**
   * Targat e kamionëve — the delivery vehicles this pour came from.
   *
   * A pour is rarely one truck, and when a cube fails the first question is
   * which load it came from. Held on the test rather than the sample because
   * that is where the technician has the delivery notes in front of them.
   * Uncapped: a large pour can run to two dozen loads or more, and a limit
   * here would mean a worksheet that cannot describe the pour in front of it.
   * Empty entries are dropped on save.
   */
  truckPlates?: string[];
  specimens?: ConcreteCubeSpecimen[];
  createdAt: string;
}

export interface ConcreteCubeSpecimen {
  specimenCode: string;
  ageDays: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  weightKg: number;
  maximumLoadKn: number;
  loadedAreaMm2: number;
  compressiveStrengthMpa: number;
  visualInspection: string;
  /** Which of the pour's trucks this cube was cast from. */
  truckPlate?: string;
  notes?: string;
}

export interface ConcreteWaterPenetrationTest {
  id: string;
  testId: string;
  castingDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  curingMethod?: string;
  pressureDirection?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: WaterPenetrationSpecimen[];
  averagePenetrationMm: number;
  createdAt: string;
}

export interface WaterPenetrationSpecimen {
  specimenCode: string;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  maxPenetrationMm: number;
}

export interface ConcreteFlexuralTest {
  id: string;
  testId: string;
  castingDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  apparatusType: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: FlexuralSpecimen[];
  averageFlexuralStrengthMpa: number;
  createdAt: string;
}

export interface ConcreteDensityTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  specimenCondition?: string;
  volumeMethod?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: ConcreteDensitySpecimen[];
  averageDensityKgM3: number;
  createdAt: string;
}

export interface ConcreteDensitySpecimen {
  specimenCode: string;
  massKg: number;
  volumeM3: number;
  waterMassKg?: number;
  airMassKg?: number;
  dryMassKg?: number;
  waterDensityKgM3?: number;
  densityKgM3: number;
}

export interface ConcreteIndirectTensileTest {
  id: string;
  testId: string;
  castingDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  curingMethod?: string;
  surfaceCondition?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: IndirectTensileSpecimen[];
  averageTensileStrengthMpa: number;
  createdAt: string;
}

export interface ConcreteCoreTest {
  id: string;
  testId: string;
  samplingDate?: string;
  castingDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  element?: string;
  maximumAggregateSize?: string;
  /**
   * The concrete age at testing — MATURIMI / CONCRETE AGE on the certificate.
   *
   * Free text, held once for the whole core batch (all cores from one
   * structure share it), because a core drilled from an old structure is often
   * reported as ">28 ditë" rather than an exact day count, and can be far more
   * than 28 days. When empty, the certificate falls back to the per-core
   * ageDays of older records, so certificates issued before this field existed
   * read exactly as they did.
   */
  maturity?: string;
  visualInspection?: string;
  reinforcement?: string;
  preparationMethod?: string;
  resistanceClass?: string;
  samplingOperator?: string;
  equipmentUsed?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: ConcreteCoreSpecimen[];
  averageDiameterCm: number;
  averageHeightCm: number;
  averageWeightKg: number;
  averageDensityKgM3: number;
  averageContactAreaCm2: number;
  averageLoadKn: number;
  averageCylindricalStrengthMpa: number;
  averageCubicStrengthMpa: number;
  reportRatioType: "1:1" | "1:2" | "Mixed";
  createdAt: string;
}

export interface ConcreteCoreSpecimen {
  specimenCode: string;
  ageDays: number;
  diameterMm: number;
  heightMm: number;
  weightKg: number;
  loadKn: number;
  diameterCm: number;
  heightCm: number;
  heightDiameterRatio: number;
  contactAreaCm2: number;
  densityKgM3: number;
  cylindricalStrengthMpa: number;
  conversionFactor: number;
  cubicStrengthMpa: number;
}

export type AsphaltMixtureKind = "Tapet" | "Binder" | "Tapet + Binder";
export type AsphaltReportKind = "bitumen-content" | "granulometry" | "marshall-density" | "marshall-stability" | "compaction" | "job-mix";

/**
 * Which grading envelope a mixture is judged against.
 *
 * Deliberately separate from AsphaltMixtureKind. The layer a sample was cut
 * from and the band its grading is compared to are different questions: a
 * worksheet covering "Tapet + Binder" is still judged against one envelope at
 * a time, and a recipe is designed against a band before any layer exists.
 */
export type AsphaltGradationTarget = "Konglomerat" | "Binder" | "Tapet";

export interface AsphaltGradationLimit {
  sieveSizeMm: number;
  minPercent: number;
  maxPercent: number;
}

export interface AsphaltTest {
  id: string;
  testId: string;
  mixtureKind: AsphaltMixtureKind;
  /**
   * Optional because worksheets saved before the envelope existed have no
   * target; the report falls back on the layer when it is absent.
   */
  gradationTarget?: AsphaltGradationTarget;
  /** A client's own envelope, which replaces the standard band where given. */
  projectGradationLimits?: AsphaltGradationLimit[];
  asphaltDate?: string;
  samplingLocation?: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  bitumen: AsphaltBitumenExtraction;
  granulometry: AsphaltGradationRow[];
  marshallDensity: AsphaltMarshallDensitySpecimen[];
  maximumDensity: AsphaltMaximumDensitySpecimen[];
  marshallStability: AsphaltMarshallStabilitySpecimen[];
  compaction: AsphaltCompactionLayer[];
  summaries: AsphaltSummaries;
  createdAt: string;
}

export interface AsphaltBitumenExtraction {
  basketFilterMassG: number;
  beforeExtractionMassG: number;
  afterExtractionMassG: number;
  fillerMassG: number;
  conglomerateMassG: number;
  aggregateMassG: number;
  bitumenMassG: number;
  bitumenContentPercent: number;
  bitumenOnAggregatePercent: number;
}

export interface AsphaltGradationRow {
  sieveSizeMm: number;
  retainedMassG: number;
  cumulativeRetainedMassG: number;
  cumulativeRetainedPercent: number;
  cumulativePassingPercent: number;
}

export interface AsphaltMarshallDensitySpecimen {
  specimenNo: string;
  airMassG: number;
  waterMassG: number;
  ssdMassG: number;
  waterTemperatureC: number;
  waterDensityGcm3: number;
  bulkDensityGcm3: number;
}

export interface AsphaltMaximumDensitySpecimen {
  specimenNo: string;
  conglomerateMassG: number;
  pycnometerMassG: number;
  pycnometerWaterMassG: number;
  pycnometerSampleWaterMassG: number;
  waterTemperatureC: number;
  maximumDensityGcm3: number;
}

export interface AsphaltMarshallStabilitySpecimen {
  specimenNo: string;
  heightMm: number;
  measuredStabilityKn: number;
  flowMm: number;
  correctionCoefficient: number;
  correctedStabilityKn: number;
  marshallQuotientKnMm: number;
}

export interface AsphaltCompactionLayer {
  layer: "Tapet" | "Binder" | "Bazë";
  heightCm: number;
  specimenAirMassG: number;
  specimenParaffinAirMassG: number;
  specimenParaffinWaterMassG: number;
  paraffinSpecificGravity: number;
  maximumDensityGcm3: number;
  bulkSpecificGravityGcm3: number;
  compactionPercent: number;
}

export interface AsphaltSummaries {
  sampleMassBeforeExtractionG: number;
  finalPassingPercent: number;
  averageBulkDensityGcm3: number;
  averageMaximumDensityGcm3: number;
  airVoidsPercent: number;
  averageCorrectedStabilityKn: number;
  averageFlowMm: number;
  averageMarshallQuotientKnMm: number;
}

/** One aggregate fraction of a recipe, as a share of the aggregate. */
export interface AsphaltJobMixFraction {
  name: string;
  proportionPercent: number;
}

/**
 * One bitumen dosage of a mix design, with the three determinations run on it.
 *
 * A recipe is designed by making the same mixture at several dosages and
 * measuring each, so every dosage carries its own specimens rather than the
 * design carrying one set — which is what the six-page master is: the same
 * page of determinations repeated once per dosage.
 */
export interface AsphaltJobMixDosage {
  bitumenPercent: number;
  bitumenMassG: number;
  aggregateMassG: number;
  fractionMassesG: number[];
  marshallDensity: AsphaltMarshallDensitySpecimen[];
  maximumDensity: AsphaltMaximumDensitySpecimen[];
  marshallStability: AsphaltMarshallStabilitySpecimen[];
  averageBulkDensityGcm3: number;
  averageMaximumDensityGcm3: number;
  airVoidsPercent: number;
  averageCorrectedStabilityKn: number;
  averageFlowMm: number;
  averageMarshallQuotientKnMm: number;
  vmaPercent: number;
}

export interface AsphaltJobMixTest {
  id: string;
  testId: string;
  gradationTarget: AsphaltGradationTarget;
  sampleName?: string;
  samplingDate?: string;
  receiptDate?: string;
  formulationDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  /** Batch mass per trial specimen; the master works to 1200 g. */
  specimenMassG: number;
  bitumenDensityGcm3: number;
  targetAirVoidsPercent: number;
  fractions: AsphaltJobMixFraction[];
  dosages: AsphaltJobMixDosage[];
  /**
   * The dosage actually adopted. Left unset until someone chooses it: maximum
   * stability, maximum density and the void target seldom agree, and which one
   * governs is a judgement rather than a calculation.
   */
  optimumBitumenPercent?: number;
  optimumBasis?: string;
  createdAt: string;
}

export interface IndirectTensileSpecimen {
  specimenCode: string;
  contactLengthMm: number;
  crossSectionMm: number;
  maximumLoadN: number;
  tensileStrengthMpa: number;
  failureType: string;
}

export interface ThermalInsulationTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  surfaceTreatment?: string;
  productType?: string;
  deliveredForm?: string;
  defects?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  /** The boards delivered: one row each, however many arrived. */
  specimens: ThermalInsulationSpecimen[];
  /**
   * The five sub-specimens absorption and compression are measured on.
   * Absent on the certificates written before the two were split off the
   * sample row — thermalSubSpecimens() in lib/thermal-insulation.ts reads
   * those records as they stand.
   */
  subSpecimens?: ThermalInsulationSubSpecimen[];
  averages: ThermalInsulationAverages;
  createdAt: string;
}

/** One delivered board: what it measures and what it weighs. */
export interface ThermalInsulationSpecimen {
  specimenCode: string;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  massKg: number;
  volumeM3: number;
  apparentDensityKgM3: number;
  /**
   * Absorption and compression used to sit here, one set per delivered
   * board. They are measured on sub-specimens now; these remain only
   * because three certificates were written before the split and are read
   * back as they were recorded.
   */
  absorptionLengthMm?: number;
  absorptionWidthMm?: number;
  massBeforeImmersionKg?: number;
  massAfterImmersionKg?: number;
  waterAbsorptionKgM2?: number;
  compressionLengthMm?: number;
  compressionWidthMm?: number;
  initialThicknessMm?: number;
  displacementMm?: number;
  deformationPercent?: number;
  maximumForceN?: number;
  forceAtTenPercentN?: number;
  compressiveStressKpa?: number;
  compressiveStressAtTenPercentKpa?: number;
}

/**
 * One of the five sub-specimens absorption and compression are run on.
 *
 * EN ISO 29767 and EN 826 each want five determinations, and five is what
 * the laboratory cuts from whatever arrived: one board can yield all five,
 * five boards one each. So a sub-specimen is not a sample and cannot be a
 * column of the sample table — it is a row of its own, and it records the
 * board it was cut from, because a result has to be traceable to the
 * material it describes.
 */
export interface ThermalInsulationSubSpecimen {
  subSpecimenCode: string;
  /** The specimenCode of the delivered board this was cut from. */
  fromSpecimenCode: string;
  absorptionLengthMm: number;
  absorptionWidthMm: number;
  massBeforeImmersionKg: number;
  massAfterImmersionKg: number;
  waterAbsorptionKgM2: number;
  compressionLengthMm: number;
  compressionWidthMm: number;
  initialThicknessMm: number;
  displacementMm: number;
  deformationPercent: number;
  maximumForceN: number;
  forceAtTenPercentN: number;
  compressiveStressKpa: number;
  compressiveStressAtTenPercentKpa: number;
}

export interface ThermalInsulationAverages {
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  apparentDensityKgM3: number;
  waterAbsorptionKgM2: number;
  compressiveStressKpa: number;
}

export interface CementConsistencyTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  consistency: CementConsistencyValues;
  setting: CementSettingValues;
  expansion: CementExpansionValues;
  createdAt: string;
}

export interface CementConsistencyValues {
  cementMassG: number;
  waterMassG: number;
  waterDemandPercent: number;
  pasteStartTime: string;
  probePenetrationMm: number;
}

export interface CementSettingValues {
  startTime: string;
  initialSettingTime: string;
  initialSettingMinutes: number;
  initialVicatReadingMm: number;
  finalSettingTime: string;
  finalSettingMinutes: number;
  finalVicatReadingMm: number;
}

export interface CementExpansionValues {
  readingAfter24hMm: number;
  readingAfterBoilingMm: number;
  readingAtAmbientMm: number;
  expansionMm: number;
}

export interface CementStrengthTest {
  id: string;
  testId: string;
  castingDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: CementStrengthSpecimen[];
  averages: CementStrengthAverages;
  createdAt: string;
}

export interface CementStrengthSpecimen {
  rowNo: number;
  ageDays: number;
  testType: "Flexural" | "Compressive";
  surfaceAreaMm2: number;
  testDate?: string;
  loadKn: number;
  strengthMpa: number;
}

export interface CementStrengthAverages {
  flexural2DayMpa: number;
  flexural7DayMpa: number;
  flexural28DayMpa: number;
  compressive2DayMpa: number;
  compressive7DayMpa: number;
  compressive28DayMpa: number;
}

// Concrete admixture test (physical-chemical characteristics). Combines the two
// worksheets (chemical properties + water reduction) into one test that produces
// the SL-RA-AD report. Each sub-determination runs in duplicate (Test 1 / Test 2);
// any part left blank simply shows blank on the report.
export interface AdmixtureDensityRun {
  sampleMassG?: number; // m1 — mass of admixture portion at 20°C
  waterMassG?: number; // m2 — mass of distilled water at 20°C
  waterDensity?: number; // ρ — water density at 20°C (default 0.9982)
  airDensity?: number; // ρa — air density (default 0.0012)
}
export interface AdmixtureDryMassRun {
  emptyCrucibleG?: number; // m0
  sampleMassG?: number; // m — portion taken (recorded)
  beforeG?: number; // m1 — crucible + sample before drying
  afterG?: number; // m2 — crucible + sample after drying
}
export interface AdmixtureWaterMixRun {
  cementG?: number;
  sandG?: number;
  waterMl?: number;
  admixturePercent?: number;
  admixtureMl?: number;
  tableFlowMm?: number;
}
export interface AdmixtureResults {
  dryMass?: number; // %
  waterReduction?: number; // %
  density?: number; // g/cm3
  ph?: number;
}
export interface AdmixtureTest {
  id: string;
  testId: string;
  productIdentity?: string;
  samplingDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  density1: AdmixtureDensityRun;
  density2: AdmixtureDensityRun;
  ph1?: number;
  ph2?: number;
  dryMass1: AdmixtureDryMassRun;
  dryMass2: AdmixtureDryMassRun;
  controlMix1: AdmixtureWaterMixRun;
  controlMix2: AdmixtureWaterMixRun;
  testMix1: AdmixtureWaterMixRun;
  testMix2: AdmixtureWaterMixRun;
  results: AdmixtureResults;
  createdAt: string;
}

export interface CementBlaineTest {
  id: string;
  testId: string;
  method: "BS EN" | "ASTM";
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  density?: CementBlaineDensityValues;
  bsEn?: CementBlaineBsEnValues;
  astm?: CementBlaineAstmValues;
  specificSurfaceCm2G: number;
  createdAt: string;
}

export type MortarTestKind =
  | "granulometry"
  | "adhesion"
  | "compression-flexural"
  | "compression"
  | "dry-density"
  | "fresh-density"
  | "chemical";

export interface MortarTest {
  id: string;
  testId: string;
  testKind: MortarTestKind;
  testStartDate?: string;
  testEndDate?: string;
  preparationDate?: string;
  curingConditions?: string;
  mortarType?: string;
  flowValue?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  equipmentUsed?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  granulometry?: {
    sampleMassG: number;
    rows: MortarGranulometryRow[];
  };
  adhesion?: MortarAdhesionSpecimen[];
  strength?: MortarStrengthSpecimen[];
  dryDensity?: MortarDryDensitySpecimen[];
  freshDensity?: MortarFreshDensitySpecimen[];
  chemical?: MortarChemicalValues;
  summary: string;
  createdAt: string;
}

export interface MortarGranulometryRow {
  sieveSizeMm: number;
  retainedMassG: number;
  retainedPercent: number;
  cumulativeRetainedPercent: number;
  passingPercent: number;
}

export interface MortarAdhesionSpecimen {
  specimenCode: string;
  diameterMm: number;
  ageDays: number;
  loadingRateNmm2s: number;
  areaMm2: number;
  failureForceN: number;
  adhesionStrengthMpa: number;
  failureMode?: string;
}

export interface MortarStrengthSpecimen {
  specimenCode: string;
  testType: "Compressive" | "Flexural";
  ageDays: number;
  preparationDate?: string;
  testDate?: string;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  spanMm: number;
  surfaceAreaMm2: number;
  loadKn: number;
  strengthMpa: number;
}

export interface MortarDryDensitySpecimen {
  specimenCode: string;
  dryMassG: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  volumeM3: number;
  densityKgM3: number;
}

export interface MortarFreshDensitySpecimen {
  specimenCode: string;
  emptyContainerMassG: number;
  filledContainerMassG: number;
  containerVolumeL: number;
  densityKgM3: number;
}

export interface MortarChemicalValues {
  sampleMassG: number;
  silicaCrucibleBeforeG: number;
  silicaCrucibleAfterG: number;
  silicaPercent: number;
  caoEdtaVolumeMl: number;
  caoEquivalent: number;
  calciumOxidePercent: number;
  mgoCombinedEdtaMl: number;
  magnesiumEquivalent: number;
  magnesiumOxidePercent: number;
  so3CrucibleBeforeG: number;
  so3CrucibleAfterG: number;
  sulfateSo3Percent: number;
  limeContentPercent: number;
}

export interface CementBlaineDensityValues {
  sampleMassG: number;
  initialReadingMl: number;
  finalReadingMl: number;
  displacedMassG: number;
  waterEquivalentMassG: number;
  waterTemperatureC: number;
  waterDensityGcm3: number;
  cementDensityGcm3: number;
}

export interface CementBlaineBsEnValues {
  internalCellHeightMm: number;
  plungerLengthMm: number;
  cellRadiusMm: number;
  bedVolumeCm3: number;
  porosity: number;
  sampleMassG: number;
  referenceSurfaceCm2G: number;
  referenceDensityGcm3: number;
  referenceTimeS: number;
  referenceAirViscosity: number;
  constantK: number;
  measuredTimeS: number;
  airViscosity: number;
}

export interface CementBlaineAstmValues {
  emptyCellMercuryMassG: number;
  fullCellMercuryMassG: number;
  mercuryDensityGcm3: number;
  bedVolumeCm3: number;
  referenceDensityGcm3: number;
  porosity: number;
  sampleMassG: number;
  referenceSurfaceCm2G: number;
  referenceTimeS: number;
  constantK: number;
  measuredTimeS: number;
}

export interface FlexuralSpecimen {
  specimenCode: string;
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
  weightKg: number;
  spanMm: number;
  maximumLoadKn: number;
  volumeM3: number;
  apparentDensityKgM3: number;
  flexuralStrengthMpa: number;
}

export interface SteelTensileTest {
  id: string;
  testId: string;
  supplyDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  equipmentUsed: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: SteelTensileSpecimen[];
  createdAt: string;
}

export interface SteelTensileSpecimen {
  specimenCode: string;
  nominalDiameterMm: number;
  actualDiameterMm: number;
  weightG: number;
  totalLengthMm: number;
  initialGaugeLengthMm: number;
  finalGaugeLengthMm: number;
  yieldLoadKn: number;
  ultimateLoadKn: number;
  postTestDiameterMm: number;
  fractureType: string;
  crossSectionalAreaMm2: number;
  yieldStrengthMpa: number;
  tensileStrengthMpa: number;
  elongationPercent: number;
  unitWeightKgPerM: number;
  finalCrossSectionalAreaMm2: number;
  reductionOfAreaPercent: number;
  notes?: string;
}

export interface AggregateGradationTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  testMethod: string;
  technicianName: string;
  checkedBy?: string;
  sampleMassG: number;
  notes?: string;
  rows: AggregateGradationRow[];
  createdAt: string;
}

export interface AggregateGradationRow {
  sieveSizeMm: number;
  retainedMassG: number;
  cumulativeRetainedMassG: number;
  cumulativeRetainedPercent: number;
  cumulativePassingPercent: number;
}

export interface AggregateChemicalTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  chlorideTest1: ChemicalChlorideRun;
  chlorideTest2: ChemicalChlorideRun;
  waterSulfateTest1: WaterSulfateRun;
  waterSulfateTest2: WaterSulfateRun;
  acidSulfateTest1: AcidSulfateRun;
  acidSulfateTest2: AcidSulfateRun;
  results: AggregateChemicalResults;
  createdAt: string;
}

export interface ChemicalChlorideRun {
  silverNitrateVolumeMl: number;
  waterAggregateRatio: number;
  chloridePercent: number;
}

export interface WaterSulfateRun {
  emptyCrucibleMassG: number;
  waterAggregateRatio: number;
  cruciblePlusCalcinedMassG: number;
  calcinedMaterialMassG: number;
  sulfateSo3Percent: number;
}

export interface AcidSulfateRun {
  sampleMassG: number;
  emptyCrucibleMassG: number;
  cruciblePlusCalcinedMassG: number;
  calcinedMaterialMassG: number;
  sulfateSo3Percent: number;
  sulfateSo4Percent: number;
}

export interface AggregateChemicalResults {
  chloridePercent: number;
  waterSolubleSulfateSo3Percent: number;
  acidSolubleSulfateSo3Percent: number;
  acidSolubleSulfateSo4Percent: number;
  totalSulfurPercent: number;
  lossOnIgnitionPercent: number;
}

export interface AggregateLosAngelesTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  rows: LosAngelesFractionRow[];
  retainedOnOnePointSixMmG: number;
  passingOnePointSixMmG: number;
  totalMassG: number;
  fragmentationLossPercent: number;
  createdAt: string;
}

export interface LosAngelesFractionRow {
  passingSieveMm: number;
  retainingSieveMm: number;
  sphereCount: number;
  fractionMassG: number;
}

export interface AggregateFreezeThawTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  totalCycles: number;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: FreezeThawSpecimen[];
  averageMassLossPercent: number;
  createdAt: string;
}

export interface AggregateAcvTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  test1: AcvRun;
  test2: AcvRun;
  averageAcvPercent: number;
  createdAt: string;
}

export interface AggregateDensityAbsorptionTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  testMethod: string;
  specimens: DensityAbsorptionSpecimen[];
  averageAbsorptionPercent: number;
  averageOvenDryBulkDensity: number;
  averageSsdBulkDensity: number;
  averageApparentDensity: number;
  createdAt: string;
}

export interface AggregateFillerDensityTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  testMethod: string;
  runs: FillerDensityRun[];
  averageParticleDensity: number;
  createdAt: string;
}

export interface AggregateShapeIndexTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  rows: ShapeIndexRow[];
  totalTestPortionMassG: number;
  totalNonCubicalMassG: number;
  shapeIndexPercent: number;
  createdAt: string;
}

export interface AggregateFlakinessIndexTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  initialSampleMassesG: number[];
  discardedMassesG: number[];
  rows: FlakinessIndexRow[];
  totals: FlakinessIndexTotals;
  createdAt: string;
}

export interface AggregateElongationIndexTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  rows: ElongationIndexRow[];
  totalRetainedMassG: number;
  totalElongatedMassG: number;
  elongationIndexPercent: number;
  createdAt: string;
}

export interface ElongationIndexRow {
  fractionLabel: string;
  retainedMassG: number;
  elongatedMassG: number;
  elongationPercent: number;
}

export interface AggregateBulkDensityTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specificDensityMgM3: number;
  runs: BulkDensityRun[];
  averageBulkDensityMgM3: number;
  averageVoidsPercent: number;
  createdAt: string;
}

export interface BulkDensityRun {
  containerCapacityM3: number;
  emptyContainerMassKg: number;
  containerSampleMassKg: number;
  bulkDensityMgM3: number;
  voidsPercent: number;
}

export interface AggregateSandEquivalentTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  moistureRuns: SandEquivalentMoistureRun[];
  finesRuns: SandEquivalentFinesRun[];
  sandRuns: SandEquivalentRun[];
  averageMoisturePercent: number;
  averageFinesPercent: number;
  materialForTestG: number;
  sandEquivalentValue: number;
  createdAt: string;
}

export interface AggregateSoundnessTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  cycles: number;
  runs: SoundnessRun[];
  averageSoundnessLossPercent: number;
  totalParticlesBefore: number;
  crackedParticles: number;
  brokenParticles: number;
  flakedParticles: number;
  totalParticlesAfter: number;
  createdAt: string;
}

export interface SoundnessRun {
  sampleNo: string;
  sieveSizeMm: string;
  initialMassG: number;
  finalRetainedMassG: number;
  cycles: number;
  soundnessLossPercent: number;
}

export interface SandEquivalentMoistureRun {
  emptyDishMassG: number;
  dishWetSampleMassG: number;
  dishDrySampleMassG: number;
  moisturePercent: number;
}

export interface SandEquivalentFinesRun {
  sampleMassG: number;
  retained0063MassG: number;
  finesPercent: number;
}

export interface SandEquivalentRun {
  materialMassG: number;
  clayReadingMm: number;
  sandReadingMm: number;
  sandEquivalent: number;
}

export interface FlakinessIndexRow {
  fractionLabel: string;
  sieveOpeningMm: number;
  barSieveMm: number;
  retainedMassesG: number[];
  passingBarSieveMassesG: number[];
  flakinessPercentages: number[];
}

export interface FlakinessIndexTotals {
  sampleMassBeforeBarSieveG: number[];
  totalRetainedMassesG: number[];
  totalPassingMassesG: number[];
  sampleFlakinessPercentages: number[];
  averageRetainedMassG: number;
  averagePassingMassG: number;
  averageFlakinessPercent: number;
  finalFlakinessIndexPercent: number;
}

export interface ShapeIndexRow {
  fractionLabel: string;
  testPortionMassG: number;
  nonCubicalMassG: number;
  shapeIndexPercent: number;
}

export interface FillerDensityRun {
  runLabel: string;
  temperatureC: number;
  liquidDensity: number;
  emptyPycnometerMassG: number;
  pycnometerSampleMassG: number;
  pycnometerSampleLiquidMassG: number;
  pycnometerVolumeMl: number;
  particleDensity: number;
}

export interface DensityAbsorptionSpecimen {
  specimenCode: string;
  waterTemperatureC: number;
  waterDensity: number;
  ovenDryMassG: number;
  ssdMassG: number;
  pycnometerWaterMassG: number;
  pycnometerWaterSampleMassG: number;
  absorptionPercent: number;
  ovenDryBulkDensity: number;
  ssdBulkDensity: number;
  apparentDensity: number;
}

export interface AcvRun {
  totalDrySampleMassG: number;
  passingTwoPointThirtySixMmMassG: number;
  acvPercent: number;
}

export interface FreezeThawSpecimen {
  specimenCode: string;
  maximumAggregateSizeMm: number;
  initialDryMassG: number;
  washingSieveSizeMm: number;
  finalDryMassG: number;
  massLossPercent: number;
  particlesBefore: number;
  splitParticles: number;
  crackedParticles: number;
  flakedParticles: number;
  particlesAfter: number;
}

export interface Report {
  id: string;
  reportNumber: string;
  testId: string;
  sampleId: string;
  clientId: string;
  projectId: string;
  specimenCodes: string[];
  reportSequence: number;
  totalReports: number;
  reportKind?: string;
  reportStatus: ReportStatus;
  draftedBy: string;
  checkedBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectionComments?: string;
  issuedBy?: string;
  /**
   * When the report FIRST reached the client, and never overwritten after.
   *
   * A report goes out more than once often enough — the message is lost in a
   * chat, the client changes hands, somebody asks for it again months later —
   * and every one of those is a real send worth recording. But the date the
   * report was issued is the first one: it is what the certificate prints, what
   * the client's summary is dated by, and what tells the lab whether it was
   * late. Letting a resend move it would make a report issued on time look late
   * by however long it took somebody to ask for a second copy.
   *
   * Each send is recorded in its own right in the audit log; lastIssuedAt below
   * is the most recent one.
   */
  issuedAt?: string;
  /** The most recent send, when there has been more than one. */
  lastIssuedAt?: string;
  clientEmail?: string;
  /**
   * How the report reached the client, and where it was sent.
   *
   * §7.8 asks what was issued, to whom and when; clientEmail answered that
   * while email was the only route. WhatsApp adds a second, and a phone number
   * written into an email field would make the record worse than no record.
   */
  issuedVia?: "email" | "whatsapp";
  issuedTo?: string;
  /**
   * The secret half of this report's short link, /r/5926-26-<token>.
   *
   * Set the first time the report is shared and kept thereafter, so a client
   * who was given the link yesterday can still open it after it is sent again.
   */
  shareToken?: string;
  pdfUrl?: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  relatedTestId?: string;
  relatedReportId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  createdAt: string;
}

export interface ProcedureDocument {
  id: string;
  category: string;
  code: string;
  title: string;
  testName: string;
  currentRevisionId: string;
  ownerRole: Role;
  createdAt: string;
}

export interface ProcedureRevision {
  id: string;
  procedureId: string;
  revision: string;
  status: ProcedureRevisionStatus;
  fileName: string;
  fileUrl: string;
  pdfUrl?: string;
  effectiveDate?: string;
  assignedTo?: string;
  preparedBy?: string;
  reviewedBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectionComments?: string;
  changeSummary?: string;
  createdAt: string;
}

// A field-sampling record — a sample taken/tested on site (Rregjistri i Terrenit),
// as opposed to a sample received into the lab. Initial shape; fields will be
// refined against the site register template.
export interface FieldRecord {
  id: string;
  recordCode: string;
  date: string;
  clientId?: string;
  projectId?: string;
  location: string;
  sampleType: string;
  quantity?: number;
  sampledBy?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

import type { Equipment } from "./equipment";
import type { EnvironmentReading } from "./environment";
import type { Complaint, Nonconformity } from "./nonconformity";
import type { AuditEntry } from "./internal-audit";
import type { ProficiencyTest } from "./proficiency";

export interface LabState {
  users: LabUser[];
  clients: Client[];
  projects: Project[];
  samples: Sample[];
  fieldRecords: FieldRecord[];
  tests: LabTest[];
  concreteTests: ConcreteCompressiveTest[];
  concreteWaterPenetrationTests: ConcreteWaterPenetrationTest[];
  concreteFlexuralTests: ConcreteFlexuralTest[];
  concreteDensityTests: ConcreteDensityTest[];
  concreteIndirectTensileTests: ConcreteIndirectTensileTest[];
  concreteCoreTests: ConcreteCoreTest[];
  asphaltTests: AsphaltTest[];
  asphaltJobMixTests: AsphaltJobMixTest[];
  thermalInsulationTests: ThermalInsulationTest[];
  cementConsistencyTests: CementConsistencyTest[];
  cementStrengthTests: CementStrengthTest[];
  cementBlaineTests: CementBlaineTest[];
  admixtureTests: AdmixtureTest[];
  masonryUnitTests: MasonryUnitTest[];
  /** Bordura dhe pllaka betoni — EN 1340 / EN 1339. */
  pavingElementTests: PavingElementTest[];
  waterAnalysisTests: WaterAnalysisTest[];
  sclerometerTests: SclerometerTest[];
  staticPlateTests: StaticPlateTest[];
  dynamicPlateTests: DynamicPlateTest[];
  /** Every soil test AT-050…AT-064 except the plates, one shape keyed by `kind`; see lib/geotech. */
  geotechTests: GeotechTest[];
  mortarTests: MortarTest[];
  steelTests: SteelTensileTest[];
  aggregateTests: AggregateGradationTest[];
  aggregateChemicalTests: AggregateChemicalTest[];
  aggregateLosAngelesTests: AggregateLosAngelesTest[];
  aggregateFreezeThawTests: AggregateFreezeThawTest[];
  aggregateAcvTests: AggregateAcvTest[];
  aggregateDensityAbsorptionTests: AggregateDensityAbsorptionTest[];
  aggregateFillerDensityTests: AggregateFillerDensityTest[];
  aggregateShapeIndexTests: AggregateShapeIndexTest[];
  aggregateFlakinessIndexTests: AggregateFlakinessIndexTest[];
  aggregateElongationIndexTests: AggregateElongationIndexTest[];
  aggregateBulkDensityTests: AggregateBulkDensityTest[];
  aggregateSandEquivalentTests: AggregateSandEquivalentTest[];
  aggregateSoundnessTests: AggregateSoundnessTest[];
  reports: Report[];
  procedures: ProcedureDocument[];
  procedureRevisions: ProcedureRevision[];
  notifications: Notification[];
  auditLog: AuditLog[];
  /** Pajisjet — ISO/IEC 17025 §6.4. See lib/equipment.ts. */
  equipment: Equipment[];
  /** Kushtet ambjentale — §6.3, SL-RB-6.3.1. See lib/environment.ts. */
  environmentReadings: EnvironmentReading[];
  /** Punët jokonforme — §7.10 / §8.7, SL-RP-7.10.2. */
  nonconformities: Nonconformity[];
  /** Ankesat — §7.9, SL-RP-7.9. */
  complaints: Complaint[];
  /** Testet e zotësisë — §7.7, SL-RP-7.7.1k. */
  proficiencyTests: ProficiencyTest[];
  /** Auditimet e brendshme — §8.8, SL-FM-8.8.3. */
  auditEntries: AuditEntry[];
  /** Përmbledhjet e dërguara klientëve — one per client per period. */
  clientAnalyses: ClientAnalysisRecord[];
  /** Regjistri i ofertave — see lib/offer-fields.ts. */
  offers: OfferRecord[];
}

/** Where an offer has got to. The register is ordered on it. */
export type OfferStatus = "Draft" | "Dërguar" | "Pranuar" | "Refuzuar" | "Skaduar";

export const OFFER_STATUSES: OfferStatus[] = ["Draft", "Dërguar", "Pranuar", "Refuzuar", "Skaduar"];

/**
 * One offer, as the register holds it.
 *
 * `values` is the whole form, kept so the same .docx can be produced again
 * without retyping it — a client who asks for a revision gets the offer back
 * as it was, with one figure changed. The summary fields beside it are what
 * the register lists and sorts on, so reading the list never means unpacking
 * every form.
 */
export interface OfferRecord {
  id: string;
  /** The number inside SL-OF-<nr>/2026, assigned in sequence. */
  offerNumber: string;
  kind: "lab" | "geotech";
  /** Absent for a client typed in rather than picked from the register. */
  clientId?: string;
  /**
   * The object this offer was accepted for.
   *
   * Set when the offer is accepted, not when it is written: a quotation that
   * never comes off should not leave a project behind in the register. Once
   * set, it is what lets a month of finished work be valued at the prices this
   * client actually agreed to.
   */
  projectId?: string;
  clientName: string;
  projectName: string;
  location?: string;
  /** YYYY-MM-DD. */
  offerDate: string;
  status: OfferStatus;
  /** Absent on a catalogue offer, which quotes unit prices and no total. */
  totalExVat?: number;
  totalIncVat?: number;
  values: Record<string, string>;
  createdBy: string;
  createdAt: string;
  statusChangedAt?: string;
  notes?: string;
}

/**
 * A client summary that was produced and, usually, sent.
 *
 * Kept because it accompanies an invoice: when a client asks which figures
 * their bill was based on, the answer has to be the sheet they were actually
 * sent, not a fresh one generated today over the same dates. Records change —
 * a late report, a rejected result — and a summary regenerated next month is a
 * different document.
 */
export interface ClientAnalysisRecord {
  id: string;
  clientId: string;
  /** The period covered, as YYYY-MM-DD. */
  from: string;
  to: string;
  /** The stored PDF; absent until one has been generated. */
  pdfUrl?: string;
  /** The secret half of /a/<clientCode>-<token>. Set once and kept. */
  shareToken: string;
  createdAt: string;
  createdBy?: string;
  sentAt?: string;
  sentBy?: string;
  sentTo?: string;
  sentVia?: "email" | "whatsapp";
}

/**
 * Masonry units — BS EN 772-16 (dimensions), BS EN 772-13 (density),
 * BS EN 772-21 (water absorption) and BS EN 772-1 (compressive strength).
 *
 * The four are accredited separately (AT-034 to AT-037) but are run on one set
 * of units and reported together, so they are modelled as a single test in the
 * same way as thermal insulation products.
 *
 * Every measured field is optional. A specimen that was not put through one of
 * the four determinations leaves those fields empty, and the empty value is
 * excluded from the mean rather than averaged in as a zero.
 */
export type MasonryUnitCategory =
  | "Tullë Qeramike"
  | "Tullë Silikate"
  | "Tullë Betoni"
  | "Bllok Betoni";

export interface MasonryUnitSpecimen {
  specimenCode: string;
  /** BS EN 772-16 — mean of the measurements taken on each face. */
  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;
  /** BS EN 772-16 — mean thickness of longitudinal shells and webs. */
  shellWebLongitudinalMm?: number;
  /** BS EN 772-16 — mean thickness of transverse shells and webs. */
  shellWebTransverseMm?: number;
  /** BS EN 772-16 — mean depth of each hole. */
  meanHoleDepthMm?: number;
  /** Sum of the longitudinal web+shell thicknesses (for combined thickness %). */
  sumLongitudinalMm?: number;
  /** Sum of the transverse web+shell thicknesses (for combined thickness %). */
  sumTransverseMm?: number;
  /** BS EN 772-13 — mass after drying to constant mass. */
  dryMassG?: number;
  /** BS EN 772-13 — mass after immersion (for moisture / water content). */
  saturatedMassG?: number;
  /** Measured void (holes) volume, used to derive the net volume. */
  voidVolumeMm3?: number;
  /**
   * Net volume by displacement, for perforated units. Optional alternative to
   * voidVolumeMm3; when given it is used directly.
   */
  netVolumeMm3?: number;
  /** BS EN 772-1 — measured loaded (bearing) area. */
  loadedAreaMm2?: number;
  /** BS EN 772-1 — maximum load at failure (kN entered; shown in N). */
  maximumLoadKn?: number;

  // Derived — never entered by hand.
  grossVolumeMm3?: number;
  grossDryDensityKgM3?: number;
  netDryDensityKgM3?: number;
  waterAbsorptionPercent?: number;
  combinedThicknessLongitudinalPercent?: number;
  combinedThicknessTransversePercent?: number;
  compressiveStrengthMpa?: number;
  /** delta x conditioning factor x compressive strength. */
  normalisedStrengthMpa?: number;
}

export interface MasonryUnitAverages {
  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;
  shellWebLongitudinalMm?: number;
  shellWebTransverseMm?: number;
  meanHoleDepthMm?: number;
  combinedThicknessLongitudinalPercent?: number;
  combinedThicknessTransversePercent?: number;
  grossDryDensityKgM3?: number;
  netDryDensityKgM3?: number;
  waterAbsorptionPercent?: number;
  compressiveStrengthMpa?: number;
  normalisedStrengthMpa?: number;
}

/** Load applied parallel or perpendicular to the holes. */
export type MasonryLoadingOrientation = "parallel" | "perpendicular";

export interface MasonryUnitTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  unitCategory?: MasonryUnitCategory;
  productDescription?: string;
  manufacturer?: string;
  /** Declared dimensions, for the deviation column on the report. */
  declaredLengthMm?: number;
  declaredWidthMm?: number;
  declaredHeightMm?: number;
  /**
   * BS EN 772-1 shape factor, read from Annex A against the unit's width and
   * height. Entered by the technician rather than looked up by the app: the
   * standard is a controlled document and the app must not become a second,
   * uncontrolled copy of it.
   */
  shapeFactorDelta?: number;
  /** BS EN 772-1 conditioning factor for the conditioning actually used. */
  conditioningFactor?: number;
  conditioningMethod?: string;
  /** Method of surface preparation, e.g. "Me bluarje / Grinding". */
  surfacePreparation?: string;
  /** Load applied parallel or perpendicular to the holes (default perpendicular). */
  loadingOrientation?: MasonryLoadingOrientation;
  dryingTemperatureC?: number;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: MasonryUnitSpecimen[];
  averages: MasonryUnitAverages;
  createdAt: string;
}

/**
 * Bordura betoni (BS EN 1340) dhe pllaka betoni (BS EN 1339).
 *
 * The two families are measured the same way and differ only in what the
 * report calls each dimension, so one record covers both and `kind` selects
 * the controlled forms it belongs to:
 *
 *   kerb — SL-FP-ET-BB-7.5.1.1 + SL-FP-ET-BB-7.5.1.2 -> SL-RA-ET-7.8/1.2
 *   flag — SL-FP-ET-PB-7.5.1.1 + SL-FP-ET-PB-7.5.1.2 -> SL-RA-ET-7.8/1.3
 *
 * Both worksheets are mirrored exactly: bending takes up to eight specimens,
 * dimensions and water absorption take three. Every measured field is
 * optional; a determination that was not run stays blank and is left out of
 * the mean rather than averaged in as a zero.
 */
export type PavingElementKind = "kerb" | "flag";

/** One specimen on the bending worksheet (…-7.5.1.1), up to eight. */
export interface PavingElementBendingSpecimen {
  specimenCode: string;
  /** L — distance between the two supports, mm. */
  spanMm?: number;
  /**
   * Kerbs: l, the second moment of area from the working dimensions (mm⁴ —
   * the template prints "mm", which is an error in the form).
   * Flags: b, the width of the tested surface, mm.
   */
  sectionMm?: number;
  /**
   * Kerbs: y, centre to the extreme fibre where the load acts — the kerb's
   * width, mm. Flags: t, the height (thickness) of the tested surface, mm.
   */
  extremeFibreMm?: number;
  /** P — breaking load, N. */
  breakingLoadN?: number;
  /**
   * T — bending strength, MPa, as the technician calculated it. Entered, not
   * derived: neither controlled form carries the formula, so the report shows
   * only this value. `crossCheckMpa` holds the app's own calculation for
   * comparison and never reaches the report.
   */
  bendingStrengthMpa?: number;
  /** Derived cross-check only — see bendingStrengthMpa. */
  crossCheckMpa?: number;
}

/** One specimen on the dimensions + absorption worksheet (…-7.5.1.2), three. */
export interface PavingElementDimensionSpecimen {
  specimenCode: string;
  /** a — length of the specimen, mm. */
  lengthMm?: number;
  /** b — kerbs: thickness; flags: width. mm. */
  widthMm?: number;
  /** Kerbs: h, height. Flags: thickness. mm. */
  heightMm?: number;
  /**
   * Flags only — length of the diagonals (d), which SL-RA-ET-7.8/1.3 reports
   * but SL-FP-ET-PB-7.5.1.2 has no cell for. Recorded here so the report can
   * carry it; see the note on the worksheet.
   */
  diagonalMm?: number;
  /** w — mass of the specimen, kg. */
  massKg?: number;
  /** M1 — mass after immersion at 20 ± 5 °C to constant mass, g. */
  saturatedMassG?: number;
  /** M2 — mass after drying at 105 ± 5 °C to constant mass, g. */
  dryMassG?: number;
  /** Derived: Wa = (M1 − M2) / M2 × 100. */
  waterAbsorptionPercent?: number;
}

/**
 * The three visual judgements the report carries per specimen — appearance,
 * surface texture and colour. They are observations, not measurements, so they
 * are free text and have no mean.
 */
export interface PavingElementAppearance {
  appearance?: string;
  texture?: string;
  colour?: string;
}

export interface PavingElementAverages {
  /** Kerbs: L. Flags: not reported (the report shows the diagonals instead). */
  lengthMm?: number;
  /** Kerbs: W. Flags: not reported. */
  widthMm?: number;
  /** Kerbs: H. Flags: t (thickness). */
  heightMm?: number;
  /** Flags: d. */
  diagonalMm?: number;
  waterAbsorptionPercent?: number;
  breakingLoadN?: number;
  bendingStrengthMpa?: number;
}

export interface PavingElementTest {
  id: string;
  testId: string;
  kind: PavingElementKind;
  productDescription?: string;
  manufacturer?: string;
  /** Bending worksheet dates (…-7.5.1.1). */
  testStartDate?: string;
  testEndDate?: string;
  /** Dimensions section of …-7.5.1.2, which runs on its own dates. */
  dimensionStartDate?: string;
  dimensionEndDate?: string;
  /** Absorption section of …-7.5.1.2 — a minimum of three days each way. */
  absorptionStartDate?: string;
  absorptionEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  /** One entry per reported specimen, in report order. */
  appearance: PavingElementAppearance[];
  bending: PavingElementBendingSpecimen[];
  dimensions: PavingElementDimensionSpecimen[];
  averages: PavingElementAverages;
  createdAt: string;
}

/**
 * Water for concrete — BS EN 1008:2002, with EN 196-2 for chlorides and
 * sulfates, EN ISO 10523 for pH and ISO 758 for density.
 *
 * Two worksheets feed one report (SL-RA-U-7.8/1): SL-FP-U-7.5.1.1 covers
 * density, pH and the colour/odour/H2S observation, SL-FP-U-7.5.1.2 covers
 * chlorides and sulfates. Both are run in duplicate, so every section holds
 * two runs and the report carries their mean.
 *
 * Every measured field is optional. A determination that was not run stays
 * empty and is left out of the mean rather than averaged in as a zero.
 */
export interface WaterDensityRun {
  /** m1 — mass of the sample at 20 °C. */
  sampleMassG?: number;
  /** m2 — mass of the same volume of distilled water at 20 °C. */
  distilledWaterMassG?: number;
  /** rho — density of water at 20 °C, defaulted from the worksheet. */
  waterDensityGMl?: number;
  /** rho-a — density of air, defaulted from the worksheet. */
  airDensityGMl?: number;
  // Derived.
  correctionFactorA?: number;
  densityGMl?: number;
  densityKgM3?: number;
}

export interface WaterChlorideRun {
  /** m — mass of the sample taken for the titration. */
  sampleMassG?: number;
  /** V0 — silver nitrate consumed by the blank. */
  blankAgNo3Ml?: number;
  /** V1 — silver nitrate consumed by the sample. */
  sampleAgNo3Ml?: number;
  // Derived.
  chloridePercent?: number;
  chlorideMgL?: number;
}

export interface WaterAnalysisSulfateRun {
  /** m0 — mass of the sample. */
  sampleMassG?: number;
  /** m1 — mass of the empty crucible. */
  emptyCrucibleG?: number;
  /** m2 — crucible plus residue after ignition at 950 +/- 50 °C. */
  crucibleAndResidueG?: number;
  // Derived.
  bariumSulfateMassG?: number;
  /** The worksheet's 34.3 factor yields SO3; both are kept so the report's
   *  sulfate figure can be traced back to what was actually weighed. */
  sulfurTrioxidePercent?: number;
  sulfatePercent?: number;
  sulfateMgL?: number;
}

export interface WaterAppearanceRun {
  /** Volume of sample taken for the colour / odour / H2S observation. */
  sampleVolumeMl?: number;
  /** Volume of hydrochloric acid added before smelling for H2S. */
  hydrochloricAcidMl?: number;
  observation?: string;
}

/** What reaches the report's six-row results table. */
export interface WaterAnalysisResults {
  colour?: string;
  odour?: string;
  densityKgM3?: number;
  ph?: number;
  chlorideMgL?: number;
  sulfateMgL?: number;
}

export interface WaterAnalysisTest {
  id: string;
  testId: string;
  testStartDate?: string;
  testEndDate?: string;
  /** Where the water came from, and how it arrived — both are report fields. */
  waterTypeAndSource?: string;
  samplingPlace?: string;
  packagingType?: string;
  samplingOperator?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  equipmentUsed?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;

  densityStartDate?: string;
  densityEndDate?: string;
  density1: WaterDensityRun;
  density2: WaterDensityRun;

  phStartDate?: string;
  phEndDate?: string;
  ph1?: number;
  ph2?: number;

  appearanceStartDate?: string;
  appearanceEndDate?: string;
  appearance1: WaterAppearanceRun;
  appearance2: WaterAppearanceRun;
  colour?: string;
  odour?: string;

  chlorideStartDate?: string;
  chlorideEndDate?: string;
  chloride1: WaterChlorideRun;
  chloride2: WaterChlorideRun;

  sulfateStartDate?: string;
  sulfateEndDate?: string;
  sulfate1: WaterAnalysisSulfateRun;
  sulfate2: WaterAnalysisSulfateRun;

  results: WaterAnalysisResults;
  createdAt: string;
}

/**
 * One tested element on a rebound-hammer job — one SL-RA-PJ-7.8/1.3 report.
 *
 * A rebound-hammer visit tests many elements of a structure (a column at one
 * level, a beam at another), and the laboratory issues one certificate per
 * element. Each certificate takes a single location: its own casting date, its
 * own column of hammer blows, its own Rck off the instrument's curve. So the
 * element, not the visit, is the unit that carries the readings and the result.
 */
export interface SclerometerElement {
  /** ELEMENT — the column, beam or location this certificate is for. */
  element?: string;
  /** KUOTA / QUOTE — the level the element sits at. */
  quote?: string;
  /** Row 1 — Data e betonimit / Casting date. */
  castingDate?: string;
  /** Row 3 — Koha e maturimit. Free text: the template carries ">28". */
  concreteAge?: string;
  /** Row 4 — Kendi i goditjes, the angle the hammer was held at. */
  impactAngle?: string;

  /** Row 5 counts these and row 6 averages them; they are not printed. */
  readings: Array<number | undefined>;

  /** Row 7 — Rck, read from the instrument's correlation curve. */
  cubeStrengthRck?: number;
  /** Row 8 — the mean error either side of Rck. */
  meanError?: number;

  // Derived — rows 5, 6, 9 and 10.
  reboundCount?: number;
  averageRebound?: number;
  strengthMax?: number;
  strengthMin?: number;
}

/**
 * Rebound hammer / sclerometer — the SL-RA-PJ-7.8/1.3 report(s).
 *
 * Modelled on the laboratory's own template rather than on the standard alone.
 * Each element records its hammer blows in a working column and prints only how
 * many blows were taken and their average — the individual readings sit outside
 * the printed area. One `element` yields one certificate, so a visit that tests
 * forty-nine elements produces forty-nine reports.
 *
 * It also departs from BS EN 12504-2 in two ways that are the laboratory's to
 * make, so they are reproduced rather than corrected: the reported index is the
 * plain average of the readings, not the median with outliers discarded; and
 * the strength is read off the instrument's curve and typed in as Rck with a
 * mean error, giving a maximum and a minimum rather than one figure.
 *
 * The fields below the elements are shared by the whole visit: the testing
 * window, the instrument, who tested and who checked, and the conditions on the
 * day — they print the same on every certificate the visit issues.
 */
export interface SclerometerTest {
  id: string;
  testId: string;

  /** Row 2 — Data e testimit, fillimi and mbarimi. Shared across the visit. */
  testStartDate?: string;
  testEndDate?: string;

  /** Report header fields the template carries above the results table. */
  orderDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  instrumentModel?: string;
  instrumentSerial?: string;

  technicianName: string;
  checkedBy?: string;
  notes?: string;

  /** One entry per tested element — one report each, in report order. */
  elements: SclerometerElement[];

  createdAt: string;
}

/**
 * Which filling layer the plate was seated on. The modulus is read over a fixed
 * 0.10 MN/m² pressure step whose position moves up the loading curve with the
 * layer, exactly as the laboratory's own CNR 146 template tabulates it:
 *
 *   - natural ground      Me from the 0.05 → 0.15 step,
 *   - subgrade / sub-base Me from the 0.15 → 0.25 step,
 *   - base                Me from the 0.25 → 0.35 step.
 */
export type StaticPlateLayerType = "natural" | "subbase" | "base";

/**
 * One loading step of a static plate test: the pressure applied and the three
 * dial-gauge readings taken under it. The settlement at a step is how far each
 * gauge moved since the step before, so the first step is the reference and
 * reads zero; everything else on the row is derived from the raw readings.
 */
export interface StaticPlatePressureRow {
  /** σ₀ — applied pressure, MN/m² (= MPa). Operator-entered. */
  pressureMpa?: number;
  /** The three comparators' raw readings under this pressure. */
  reading1?: number;
  reading2?: number;
  reading3?: number;

  // Derived.
  /** F = 1000·σ·πD²/4, kN. */
  forceKn?: number;
  /** Settlement of each gauge since the previous step (previous − current). */
  settlement1?: number;
  settlement2?: number;
  settlement3?: number;
  /** Mean of the three gauge settlements for this step, mm. */
  averageSettlement?: number;
  /** Running sum of the mean settlements up to and including this step, mm. */
  progressiveSettlement?: number;
}

/**
 * One static plate load test — one certificate. A sample holds as many of these
 * as were performed on site (one per point), and each yields its own report, the
 * same way a sclerometer visit yields one report per element.
 */
export interface StaticPlatePoint {
  /** The point / position this plate test was run at. */
  pointLabel?: string;
  /** SHTRESA — the layer tested, as named on site. */
  layer?: string;
  /** Which pressure step the modulus is read over. */
  layerType?: StaticPlateLayerType;

  /** One row per loading step, in loading order. */
  rows: StaticPlatePressureRow[];

  // Derived result.
  /** Progressive settlement at the low pressure of the modulus step, mm. */
  settlementLow?: number;
  /** Progressive settlement at the high pressure of the modulus step, mm. */
  settlementHigh?: number;
  /** Me = D / [10·(S_high − S_low)], with D in mm — the deformation modulus, MPa. */
  modulusMpa?: number;
  /** U — measurement uncertainty on the modulus, MPa. */
  uncertaintyMpa?: number;
}

/**
 * Static plate load test — the SL-RA-GJ-7.8/1.6 report(s), CNR B.U. 146.
 *
 * Replicates the laboratory's own "Load plate" template: a loading curve of
 * pressure steps, three comparators per step, and the deformation modulus Me
 * read over a 0.10 MN/m² step fixed by the layer. One `point` yields one
 * certificate, so a sample tested at five points produces five reports.
 *
 * The fields below the points are shared by the whole visit — the plate, the
 * standard, the testing window, who tested and who checked, and the conditions
 * on the day — and print the same on every certificate the sample issues.
 */
export interface StaticPlateTest {
  id: string;
  testId: string;

  /** Plate diameter, m. The template's plate is 0.300 m. */
  plateDiameterM?: number;
  standard?: string;

  orderDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  testingLocation?: string;
  temperature?: string;
  humidity?: string;
  /** Default SHTRESA for the sample, carried onto a point that names none. */
  layer?: string;
  instrumentModel?: string;
  instrumentSerial?: string;

  technicianName: string;
  checkedBy?: string;
  notes?: string;

  /** One entry per plate test — one report each, in report order. */
  points: StaticPlatePoint[];

  createdAt: string;
}

/**
 * One drop of a dynamic plate (light weight deflectometer) test. The device
 * measures the plate's settlement amplitude and the settlement velocity under a
 * single falling-weight impact; their ratio is a quality indicator printed
 * alongside. Three measuring drops are taken per point (after seating drops).
 */
export interface DynamicPlateDrop {
  /** Sc — settlement amplitude of this drop, mm. Device-read. */
  settlementMm?: number;
  /** v — settlement velocity of this drop, mm/s. Device-read. */
  velocityMmS?: number;

  // Derived.
  /** Sc/v for this drop, expressed in ms (= Sc/v × 1000). */
  ratioMs?: number;
}

/**
 * One dynamic plate test — one certificate. A sample holds as many of these as
 * were performed on site (one per point), each yielding its own report, exactly
 * as the static plate and sclerometer tests do.
 */
export interface DynamicPlatePoint {
  /** The point / position this plate test was run at. */
  pointLabel?: string;
  /** SHTRESA — the layer tested, as named on site. */
  layer?: string;

  /** The measuring drops, in order (the template takes three). */
  drops: DynamicPlateDrop[];

  // Derived means over the drops.
  /** Mean settlement amplitude, mm. */
  averageSettlement?: number;
  /** Mean settlement velocity, mm/s. */
  averageVelocity?: number;
  /** Mean of the per-drop Sc/v ratios, ms. */
  averageRatioMs?: number;

  /** Evd — the dynamic deformation modulus the device reports, MN/m². Device-read. */
  modulusEvd?: number;
}

/**
 * Dynamic plate load test — the SL-RA-GJ-7.8/1.7 report(s), TP BF-StB Part B 8.3.
 *
 * Replicates the laboratory's own "Dynamic plate" template: three measuring
 * drops per point, each giving a settlement amplitude and a settlement velocity,
 * with the dynamic deformation modulus Evd read from the instrument. One `point`
 * yields one certificate, so a sample tested at five points produces five
 * reports. The shared fields below the points print the same on every
 * certificate the sample issues.
 */
export interface DynamicPlateTest {
  id: string;
  testId: string;

  standard?: string;

  orderDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  testingLocation?: string;
  temperature?: string;
  humidity?: string;
  /** Default SHTRESA for the sample, carried onto a point that names none. */
  layer?: string;
  instrumentModel?: string;
  instrumentSerial?: string;

  technicianName: string;
  checkedBy?: string;
  notes?: string;

  /** One entry per plate test — one report each, in report order. */
  points: DynamicPlatePoint[];

  createdAt: string;
}
