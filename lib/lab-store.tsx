"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  averageMeasured,
  averageNumbers,
  calculateAgeDays,
  calculateAcvPercent,
  calculateAggregateGradation,
  calculateAsphaltAirVoids,
  calculateAsphaltBitumen,
  calculateAsphaltCompaction,
  calculateAsphaltMarshallDensity,
  calculateAsphaltMaximumDensity,
  calculateAcidSolubleSulfateSo3Percent,
  calculateApparentDensityKgM3,
  calculateArea,
  calculateBlaineAstmBedVolumeCm3,
  calculateBlaineAstmConstant,
  calculateBlaineAstmSurface,
  calculateBlaineBedVolumeCm3,
  calculateBlaineBsEnConstant,
  calculateBlaineBsEnSurface,
  calculateBlaineDensity,
  calculateBlaineSampleMassG,
  calculateCementStrengthMpa,
  calculateChloridePercent,
  calculateCircularArea,
  calculateCompressiveStrength,
  calculateConcreteCoreResults,
  calculateBulkDensity,
  calculateConcreteDensityKgM3,
  calculateDensityAbsorption,
  calculateElongation,
  calculateFillerParticleDensity,
  calculateFinesPercent,
  calculateFlexuralStrengthMpa,
  calculateFlakinessPercent,
  calculateFreezeThawMassLoss,
  calculateIndirectTensileStrengthMpa,
  calculateInitialGaugeLength,
  calculateIrregularVolumeM3,
  calculateLosAngelesResults,
  calculateMortarAdhesionStrengthMpa,
  calculateMortarDryDensityKgM3,
  calculateMortarFlexuralStrengthMpa,
  calculateMortarFreshDensityKgM3,
  calculateMoisturePercent,
  calculateMarshallCorrectionCoefficient,
  calculateExpansionMm,
  calculateMinutesBetweenTimes,
  calculateReductionOfArea,
  round,
  calculateSandEquivalent,
  calculateShapeIndex,
  calculateSoundnessLossPercent,
  calculateSpecimenVolumeM3,
  calculateSteelStrength,
  calculateSulfateSo4FromSo3,
  calculateCompressionDeformationPercent,
  calculateCompressionStressKpa,
  calculateThermalAbsorptionKgM2,
  calculateThermalApparentDensityKgM3,
  calculateThermalVolumeM3,
  calculateVoidsPercent,
  calculateWaterSolubleSulfateSo3Percent,
  calculateWaterDemandPercent,
  calculateUnitWeightKgPerM,
  deriveMasonryUnitSpecimen,
  averageOptionalColumn,
  derivePavingBendingSpecimen,
  derivePavingDimensionSpecimen,
  deriveWaterDensityRun,
  deriveWaterChlorideRun,
  deriveWaterSulfateRun,
  averageWaterRuns,
  deriveSclerometerResults,
  deriveStaticPlateResults,
  deriveDynamicPlateResults,
  calculateJobMixDosageMasses,
  calculateJobMixFractionMasses,
  calculateJobMixVma
} from "./calculations";
import { useAuth } from "./auth";
import { maturityDays, reportDueFor } from "./maturity";
import { correctTestSchedules, movedScheduleFor, retargetedTestType } from "./test-schedule";
import { officialClientCodes2026 } from "./client-directory";
import { aggregateNamingStage, canAssignSampleClient, canDeleteSamples, canGenerateOffers, canEditSampleAfterRegistration, canEditTestData, canRejectReport, canReviewTests, canGenerateReportForTest, canAmendEnvironment, canCloseNonconformity, canManageClients, canManageEmployees, canManageEquipment, canNameAggregateSample, canRaiseNonconformity, canRecordEnvironment, canRewriteSample, isSampleLocked } from "./permissions";
import { AGGREGATE_ORIGINS, aggregateSampleDescription, aggregateSubtypeKind, formatAggregateFraction, isValidAggregateFraction } from "./aggregate-subtypes";
import { plateCase } from "./truck-plates";
import { thermalAverages } from "./thermal-insulation";
import { hasRegisteredResult } from "./test-result-summary";
import { isFieldSampleType } from "./field-register";
import { properName } from "./proper-case";
import { worksheetPerformerId } from "./worksheets";
import { FIELD_SERIES, LAB_SERIES, nextSampleCode } from "./sample-code";
import type { EnvironmentReading, EnvironmentReadingInput } from "./environment";
import type { AuditEntry, AuditEntryInput } from "./internal-audit";
import type { ProficiencyInput, ProficiencyTest } from "./proficiency";
import {
  nextComplaintNumber,
  nextNonconformityNumber,
  type Complaint,
  type ComplaintInput,
  type Nonconformity,
  type NonconformityInput
} from "./nonconformity";
import {
  equipmentForPersistence,
  isSupersededEquipmentShape,
  mergeEquipmentWithSeed,
  type Equipment,
  type EquipmentInput
} from "./equipment";
import { balancedGroups } from "./report-grouping";
import { nextReportNumber, reportNumberSortKey } from "./report-number";
import { initialState } from "./seed-data";
import { deriveSampleStage, SAMPLE_STAGES } from "./sample-stage";
import { mergeProceduresWithSeed, proceduresForPersistence } from "./procedures";
import { procedureSeed } from "./procedure-seed";
import { createSupabaseBrowserClient } from "./supabase/client";
import { geotechDerive, geotechKindDef, geotechReportGroups } from "./geotech/registry";
import type { GeotechSaveInput, GeotechTest } from "./geotech/types";
import { pushAuditEntries, pushNotifications } from "./activity-log";
import type { AdmixtureTest, AdmixtureDensityRun, AdmixtureDryMassRun, AdmixtureWaterMixRun, AggregateAcvTest, AggregateBulkDensityTest, AggregateChemicalTest, AggregateDensityAbsorptionTest, AggregateElongationIndexTest, AggregateFillerDensityTest, AggregateFlakinessIndexTest, AggregateFreezeThawTest, AggregateGradationTest, AggregateLosAngelesTest, AggregateSandEquivalentTest, AggregateShapeIndexTest, AggregateSoundnessTest, AsphaltGradationLimit, AsphaltGradationTarget, AsphaltJobMixTest, AsphaltMixtureKind, AsphaltReportKind, AsphaltTest, CementBlaineTest, CementConsistencyTest, CementStrengthTest, Client, ClientAnalysisRecord, ConcreteCompressiveTest, ConcreteCoreTest, ConcreteDensityTest, ConcreteFlexuralTest, ConcreteIndirectTensileTest, ConcreteWaterPenetrationTest, LabState, LabTest, LabUser, MasonryUnitTest, MortarTest, PavingElementKind, PavingElementTest, WaterAnalysisTest, SclerometerTest, StaticPlateTest, StaticPlateLayerType, DynamicPlateTest, MortarTestKind, Notification, OfferRecord, OfferStatus, Project, Report, RequestedTest, Role, Sample, SampleStatus, SteelTensileTest, ThermalInsulationTest } from "./types";

export interface NewSampleInput {
  clientId: string;
  projectId: string;
  sampleType: string;
  sampleDescription: string;
  /** Sand and gravel only — see Sample. */
  aggregateOrigin?: string;
  aggregateFraction?: string;
  quantity: number;
  dateReceived: string;
  timeReceived: string;
  collectionMethod: Sample["collectionMethod"];
  deliveredBy?: string;
  collectedBy?: string;
  concretingDate?: string;
  requestedTestType: string;
  standard: string;
  /** Further accredited tests on the same material; one test is created for each when the sample is accepted. */
  additionalTests?: RequestedTest[];
  requiredTestDate: string;
  reportDueDate: string;
  assignedTechnician?: string;
  schedules: Array<{
    cubeCount: number;
    ageDays: number;
    concretingDate?: string;
    requiredTestDate: string;
    reportDueDate: string;
  }>;
  notes?: string;
}

/**
 * A partial rename of a sand or gravel sample: omit a field to leave it alone.
 * `fraction` is the pair of sizes the lab measured, or null to take the size
 * back off the name.
 */
export interface AggregateNamingInput {
  origin?: string;
  fraction?: { minMm: number; maxMm: number } | null;
}

interface SampleCorrectionInput {
  clientId: string;
  projectId: string;
  sampleType: string;
  sampleDescription: string;
  quantity: number;
  dateReceived: string;
  timeReceived: string;
  collectionMethod: Sample["collectionMethod"];
  deliveredBy?: string;
  collectedBy?: string;
  concretingDate?: string;
  requestedTestType: string;
  standard: string;
  requiredTestDate: string;
  reportDueDate: string;
  assignedTechnician?: string;
  notes?: string;
}

interface ConcreteInput {
  checkedBy?: string;
  castingDate: string;
  testDate: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  cubeLength: number;
  cubeWidth: number;
  cubeHeight: number;
  weight: number;
  maximumLoadKn: number;
  failureType: string;
  machineUsed: string;
  technicianName: string;
  notes?: string;
  element?: string;
  otherData?: string;
  strengthClass?: string;
  truckPlates?: string[];
  specimens: Array<{
    specimenCode: string;
    truckPlate?: string;
    ageDays: number;
    lengthMm: number;
    widthMm: number;
    heightMm: number;
    weightKg: number;
    maximumLoadKn: number;
    visualInspection: string;
    notes?: string;
  }>;
}

interface ConcreteWaterPenetrationInput {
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
  specimens: Array<{
    specimenCode: string;
    lengthMm: number;
    widthMm: number;
    heightMm: number;
    maxPenetrationMm: number;
  }>;
}

interface ConcreteFlexuralInput {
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
  specimens: Array<{
    specimenCode: string;
    widthMm: number;
    lengthMm: number;
    thicknessMm: number;
    weightKg: number;
    spanMm: number;
    maximumLoadKn: number;
  }>;
}

interface ConcreteDensityInput {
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
  specimens: Array<{
    specimenCode: string;
    massKg: number;
    volumeM3: number;
    waterMassKg?: number;
    airMassKg?: number;
    dryMassKg?: number;
    waterDensityKgM3?: number;
  }>;
}

interface ConcreteIndirectTensileInput {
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
  specimens: Array<{
    specimenCode: string;
    contactLengthMm: number;
    crossSectionMm: number;
    maximumLoadN: number;
    failureType: string;
  }>;
}

interface ConcreteCoreInput {
  samplingDate?: string;
  castingDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  element?: string;
  maximumAggregateSize?: string;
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
  specimens: Array<{
    specimenCode: string;
    ageDays: number;
    diameterMm: number;
    heightMm: number;
    weightKg: number;
    loadKn: number;
  }>;
}

interface AsphaltJobMixInput {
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
  specimenMassG: number;
  bitumenDensityGcm3: number;
  targetAirVoidsPercent: number;
  optimumBitumenPercent?: number;
  optimumBasis?: string;
  fractions: Array<{ name: string; proportionPercent: number }>;
  dosages: Array<{
    bitumenPercent: number;
    marshallDensity: Array<{
      specimenNo: string;
      airMassG: number;
      waterMassG: number;
      ssdMassG: number;
      waterTemperatureC: number;
    }>;
    maximumDensity: Array<{
      specimenNo: string;
      conglomerateMassG: number;
      pycnometerMassG: number;
      pycnometerWaterMassG: number;
      pycnometerSampleWaterMassG: number;
      waterTemperatureC: number;
    }>;
    marshallStability: Array<{
      specimenNo: string;
      heightMm: number;
      measuredStabilityKn: number;
      flowMm: number;
    }>;
  }>;
}

interface AsphaltInput {
  mixtureKind: AsphaltMixtureKind;
  gradationTarget?: AsphaltGradationTarget;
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
  bitumen: {
    basketFilterMassG: number;
    beforeExtractionMassG: number;
    afterExtractionMassG: number;
    fillerMassG: number;
  };
  granulometry: Array<{ sieveSizeMm: number; retainedMassG: number }>;
  marshallDensity: Array<{
    specimenNo: string;
    airMassG: number;
    waterMassG: number;
    ssdMassG: number;
    waterTemperatureC: number;
  }>;
  maximumDensity: Array<{
    specimenNo: string;
    conglomerateMassG: number;
    pycnometerMassG: number;
    pycnometerWaterMassG: number;
    pycnometerSampleWaterMassG: number;
    waterTemperatureC: number;
  }>;
  marshallStability: Array<{
    specimenNo: string;
    heightMm: number;
    measuredStabilityKn: number;
    flowMm: number;
  }>;
  compaction: Array<{
    layer: "Tapet" | "Binder" | "Bazë";
    heightCm: number;
    specimenAirMassG: number;
    specimenParaffinAirMassG: number;
    specimenParaffinWaterMassG: number;
    paraffinSpecificGravity: number;
    maximumDensityGcm3: number;
  }>;
}

interface ThermalInsulationInput {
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
  /** The boards delivered. */
  specimens: Array<{
    specimenCode: string;
    lengthMm: number;
    widthMm: number;
    thicknessMm: number;
    massKg: number;
  }>;
  /** The sub-specimens absorption and compression are run on, each naming the board it came from. */
  subSpecimens: Array<{
    subSpecimenCode: string;
    fromSpecimenCode: string;
    absorptionLengthMm: number;
    absorptionWidthMm: number;
    massBeforeImmersionKg: number;
    massAfterImmersionKg: number;
    compressionLengthMm: number;
    compressionWidthMm: number;
    initialThicknessMm: number;
    displacementMm: number;
    maximumForceN: number;
    forceAtTenPercentN: number;
  }>;
}

interface CementConsistencyInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  consistency: {
    cementMassG: number;
    waterMassG: number;
    pasteStartTime: string;
    probePenetrationMm: number;
  };
  setting: {
    startTime: string;
    initialSettingTime: string;
    initialVicatReadingMm: number;
    finalSettingTime: string;
    finalVicatReadingMm: number;
  };
  expansion: {
    readingAfter24hMm: number;
    readingAfterBoilingMm: number;
    readingAtAmbientMm: number;
  };
}

interface CementStrengthInput {
  castingDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: Array<{
    rowNo: number;
    ageDays: number;
    testType: "Flexural" | "Compressive";
    surfaceAreaMm2: number;
    testDate?: string;
    loadKn: number;
  }>;
}

interface SclerometerElementInput {
  element?: string;
  quote?: string;
  castingDate?: string;
  concreteAge?: string;
  impactAngle?: string;
  readings: Array<number | undefined>;
  cubeStrengthRck?: number;
  meanError?: number;
}

interface SclerometerInput {
  testStartDate?: string;
  testEndDate?: string;
  orderDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  instrumentModel?: string;
  instrumentSerial?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  elements: SclerometerElementInput[];
}

interface StaticPlatePointInput {
  pointLabel?: string;
  layer?: string;
  layerType?: StaticPlateLayerType;
  rows: Array<{
    pressureMpa?: number;
    reading1?: number;
    reading2?: number;
    reading3?: number;
  }>;
  uncertaintyMpa?: number;
}

interface StaticPlateInput {
  plateDiameterM?: number;
  standard?: string;
  orderDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  testingLocation?: string;
  temperature?: string;
  humidity?: string;
  layer?: string;
  instrumentModel?: string;
  instrumentSerial?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  points: StaticPlatePointInput[];
}

interface DynamicPlatePointInput {
  pointLabel?: string;
  layer?: string;
  drops: Array<{
    settlementMm?: number;
    velocityMmS?: number;
  }>;
  modulusEvd?: number;
}

interface DynamicPlateInput {
  standard?: string;
  orderDate?: string;
  testStartDate?: string;
  testEndDate?: string;
  testingLocation?: string;
  temperature?: string;
  humidity?: string;
  layer?: string;
  instrumentModel?: string;
  instrumentSerial?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  points: DynamicPlatePointInput[];
}

interface WaterAnalysisInput {
  testStartDate?: string;
  testEndDate?: string;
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
  density1: { sampleMassG?: number; distilledWaterMassG?: number; waterDensityGMl?: number; airDensityGMl?: number };
  density2: { sampleMassG?: number; distilledWaterMassG?: number; waterDensityGMl?: number; airDensityGMl?: number };

  phStartDate?: string;
  phEndDate?: string;
  ph1?: number;
  ph2?: number;

  appearanceStartDate?: string;
  appearanceEndDate?: string;
  appearance1: { sampleVolumeMl?: number; hydrochloricAcidMl?: number; observation?: string };
  appearance2: { sampleVolumeMl?: number; hydrochloricAcidMl?: number; observation?: string };
  colour?: string;
  odour?: string;

  chlorideStartDate?: string;
  chlorideEndDate?: string;
  chloride1: { sampleMassG?: number; blankAgNo3Ml?: number; sampleAgNo3Ml?: number };
  chloride2: { sampleMassG?: number; blankAgNo3Ml?: number; sampleAgNo3Ml?: number };

  sulfateStartDate?: string;
  sulfateEndDate?: string;
  sulfate1: { sampleMassG?: number; emptyCrucibleG?: number; crucibleAndResidueG?: number };
  sulfate2: { sampleMassG?: number; emptyCrucibleG?: number; crucibleAndResidueG?: number };
}

interface PavingElementInput {
  kind: PavingElementKind;
  productDescription?: string;
  manufacturer?: string;
  testStartDate?: string;
  testEndDate?: string;
  dimensionStartDate?: string;
  dimensionEndDate?: string;
  absorptionStartDate?: string;
  absorptionEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  appearance: Array<{ appearance?: string; texture?: string; colour?: string }>;
  bending: Array<{
    specimenCode: string;
    spanMm?: number;
    sectionMm?: number;
    extremeFibreMm?: number;
    breakingLoadN?: number;
    bendingStrengthMpa?: number;
  }>;
  dimensions: Array<{
    specimenCode: string;
    lengthMm?: number;
    widthMm?: number;
    heightMm?: number;
    diagonalMm?: number;
    massKg?: number;
    saturatedMassG?: number;
    dryMassG?: number;
  }>;
}

interface MasonryUnitInput {
  testStartDate?: string;
  testEndDate?: string;
  unitCategory?: MasonryUnitTest["unitCategory"];
  productDescription?: string;
  manufacturer?: string;
  declaredLengthMm?: number;
  declaredWidthMm?: number;
  declaredHeightMm?: number;
  shapeFactorDelta?: number;
  conditioningFactor?: number;
  conditioningMethod?: string;
  surfacePreparation?: string;
  loadingOrientation?: MasonryUnitTest["loadingOrientation"];
  dryingTemperatureC?: number;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: Array<{
    specimenCode: string;
    lengthMm?: number;
    widthMm?: number;
    heightMm?: number;
    shellWebLongitudinalMm?: number;
    shellWebTransverseMm?: number;
    meanHoleDepthMm?: number;
    sumLongitudinalMm?: number;
    sumTransverseMm?: number;
    dryMassG?: number;
    saturatedMassG?: number;
    voidVolumeMm3?: number;
    netVolumeMm3?: number;
    loadedAreaMm2?: number;
    maximumLoadKn?: number;
  }>;
}

interface AdmixtureInput {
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
}

interface CementBlaineInput {
  method: "BS EN" | "ASTM";
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  density?: {
    sampleMassG: number;
    initialReadingMl: number;
    finalReadingMl: number;
    waterEquivalentMassG: number;
    waterTemperatureC: number;
    waterDensityGcm3: number;
  };
  bsEn?: {
    internalCellHeightMm: number;
    plungerLengthMm: number;
    cellRadiusMm: number;
    porosity: number;
    referenceSurfaceCm2G: number;
    referenceDensityGcm3: number;
    referenceTimeS: number;
    referenceAirViscosity: number;
    measuredTimeS: number;
    airViscosity: number;
  };
  astm?: {
    emptyCellMercuryMassG: number;
    fullCellMercuryMassG: number;
    mercuryDensityGcm3: number;
    referenceDensityGcm3: number;
    porosity: number;
    referenceSurfaceCm2G: number;
    referenceTimeS: number;
    measuredTimeS: number;
  };
}

interface SteelInput {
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
  specimens: Array<{
    specimenCode: string;
    nominalDiameterMm: number;
    actualDiameterMm: number;
    weightG: number;
    totalLengthMm: number;
    /** Lo is not sent: it is five diameters, and saveSteelTest works it out. */
    finalGaugeLengthMm: number;
    yieldLoadKn: number;
    ultimateLoadKn: number;
    postTestDiameterMm: number;
    fractureType: string;
    notes?: string;
  }>;
}

interface MortarInput {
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
    rows: Array<{ sieveSizeMm: number; retainedMassG: number }>;
  };
  adhesion?: Array<{
    specimenCode: string;
    diameterMm: number;
    ageDays: number;
    loadingRateNmm2s: number;
    failureForceN: number;
    failureMode?: string;
  }>;
  strength?: Array<{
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
  }>;
  dryDensity?: Array<{
    specimenCode: string;
    dryMassG: number;
    lengthMm: number;
    widthMm: number;
    heightMm: number;
  }>;
  freshDensity?: Array<{
    specimenCode: string;
    emptyContainerMassG: number;
    filledContainerMassG: number;
    containerVolumeL: number;
  }>;
  chemical?: {
    sampleMassG: number;
    silicaCrucibleBeforeG: number;
    silicaCrucibleAfterG: number;
    caoEdtaVolumeMl: number;
    caoEquivalent: number;
    mgoCombinedEdtaMl: number;
    magnesiumEquivalent: number;
    so3CrucibleBeforeG: number;
    so3CrucibleAfterG: number;
  };
}

interface AggregateInput {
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
  rows: Array<{
    sieveSizeMm: number;
    retainedMassG: number;
  }>;
}

interface AggregateChemicalInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  chlorideTest1: {
    silverNitrateVolumeMl: number;
    waterAggregateRatio: number;
  };
  chlorideTest2: {
    silverNitrateVolumeMl: number;
    waterAggregateRatio: number;
  };
  waterSulfateTest1: {
    emptyCrucibleMassG: number;
    waterAggregateRatio: number;
    cruciblePlusCalcinedMassG: number;
  };
  waterSulfateTest2: {
    emptyCrucibleMassG: number;
    waterAggregateRatio: number;
    cruciblePlusCalcinedMassG: number;
  };
  acidSulfateTest1: {
    sampleMassG: number;
    emptyCrucibleMassG: number;
    cruciblePlusCalcinedMassG: number;
  };
  acidSulfateTest2: {
    sampleMassG: number;
    emptyCrucibleMassG: number;
    cruciblePlusCalcinedMassG: number;
  };
  totalSulfurPercent: number;
  lossOnIgnitionPercent: number;
}

interface AggregateLosAngelesInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  retainedOnOnePointSixMmG: number;
  rows: Array<{
    passingSieveMm: number;
    retainingSieveMm: number;
    sphereCount: number;
    fractionMassG: number;
  }>;
}

interface AggregateFreezeThawInput {
  testStartDate?: string;
  testEndDate?: string;
  totalCycles: number;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specimens: Array<{
    specimenCode: string;
    maximumAggregateSizeMm: number;
    initialDryMassG: number;
    washingSieveSizeMm: number;
    finalDryMassG: number;
    particlesBefore: number;
    splitParticles: number;
    crackedParticles: number;
    flakedParticles: number;
    particlesAfter: number;
  }>;
}

interface AggregateAcvInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  test1: {
    totalDrySampleMassG: number;
    passingTwoPointThirtySixMmMassG: number;
  };
  test2: {
    totalDrySampleMassG: number;
    passingTwoPointThirtySixMmMassG: number;
  };
}

interface AggregateDensityAbsorptionInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  testMethod: string;
  specimens: Array<{
    specimenCode: string;
    waterTemperatureC: number;
    waterDensity: number;
    ovenDryMassG: number;
    ssdMassG: number;
    pycnometerWaterMassG: number;
    pycnometerWaterSampleMassG: number;
  }>;
}

interface AggregateFillerDensityInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  testMethod: string;
  runs: Array<{
    runLabel: string;
    temperatureC: number;
    liquidDensity: number;
    emptyPycnometerMassG: number;
    pycnometerSampleMassG: number;
    pycnometerSampleLiquidMassG: number;
    pycnometerVolumeMl: number;
  }>;
}

interface AggregateShapeIndexInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  rows: Array<{
    fractionLabel: string;
    testPortionMassG: number;
    nonCubicalMassG: number;
  }>;
}

interface AggregateFlakinessIndexInput {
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
  rows: Array<{
    fractionLabel: string;
    sieveOpeningMm: number;
    barSieveMm: number;
    retainedMassesG: number[];
    passingBarSieveMassesG: number[];
  }>;
}

interface AggregateElongationIndexInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  rows: Array<{
    fractionLabel: string;
    retainedMassG: number;
    elongatedMassG: number;
  }>;
}

interface AggregateBulkDensityInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  specificDensityMgM3: number;
  runs: Array<{
    containerCapacityM3: number;
    emptyContainerMassKg: number;
    containerSampleMassKg: number;
  }>;
}

interface AggregateSandEquivalentInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  moistureRuns: Array<{
    emptyDishMassG: number;
    dishWetSampleMassG: number;
    dishDrySampleMassG: number;
  }>;
  finesRuns: Array<{
    sampleMassG: number;
    retained0063MassG: number;
  }>;
  sandRuns: Array<{
    materialMassG: number;
    clayReadingMm: number;
    sandReadingMm: number;
  }>;
}

interface AggregateSoundnessInput {
  testStartDate?: string;
  testEndDate?: string;
  temperature?: string;
  humidity?: string;
  testingLocation?: string;
  technicianName: string;
  checkedBy?: string;
  notes?: string;
  cycles: number;
  totalParticlesBefore: number;
  crackedParticles: number;
  brokenParticles: number;
  flakedParticles: number;
  totalParticlesAfter: number;
  runs: Array<{
    sampleNo: string;
    sieveSizeMm: string;
    initialMassG: number;
    finalRetainedMassG: number;
    cycles: number;
  }>;
}

interface NewClientInput {
  clientCode?: string;
  clientName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  notes?: string;
  projectName: string;
  projectLocation: string;
  projectDescription?: string;
}

interface ClientInput extends NewClientInput {
  projectId?: string;
}

interface EmployeeInput {
  fullName: string;
  email: string;
  role: Role;
  position?: string;
  phone?: string;
  workAreas: string[];
  isActive: boolean;
}

interface ProcedureRevisionInput {
  procedureId: string;
  assignedTo: string;
  changeSummary: string;
  fileName?: string;
  fileUrl?: string;
}

interface LabStoreValue extends LabState {
  /**
   * The stored client and project records, with their names exactly as the
   * register holds them. `clients` and `projects` carry the same records with
   * the names tidied for display; these are for the places that must show what
   * is on file — the accredited test report, and the form that edits a name.
   */
  rawClients: Client[];
  rawProjects: Project[];
  currentUserId: string;
  /** Whether the most recent change actually reached the server. */
  saveState: SaveState;
  /**
   * Re-attempt the last save against the current in-memory state. Used by the
   * conflict/error banner so a save that lost a race can be retried without a
   * reload (which would discard the unsaved change).
   */
  retrySave: () => void;
  // False until local storage has been read AND (when Supabase is configured)
  // the shared online state has been fetched. Before that, `state.users` is
  // still the hardcoded seed/demo data, which doesn't contain real accounts —
  // any role check against currentUser during that window can resolve to the
  // wrong role. Consumers that redirect based on role (see AppShell) must
  // wait for this before deciding.
  isReady: boolean;
  createEmployee: (input: EmployeeInput) => string;
  updateEmployee: (id: string, input: EmployeeInput) => void;
  removeEmployee: (id: string) => void;
  /** The new client's id, or undefined when the role may not create one. */
  createClient: (input: NewClientInput) => string | undefined;
  updateClient: (id: string, input: ClientInput) => void;
  saveEquipment: (id: string, input: EquipmentInput) => void;
  recordEnvironmentReading: (input: EnvironmentReadingInput) => void;
  raiseNonconformity: (input: NonconformityInput) => string | undefined;
  saveNonconformity: (id: string, input: Partial<NonconformityInput>) => void;
  logComplaint: (input: ComplaintInput) => string | undefined;
  saveProficiencyTest: (id: string | undefined, input: ProficiencyInput) => void;
  saveAuditEntry: (input: AuditEntryInput) => void;
  deleteProficiencyTest: (id: string) => void;
  saveComplaint: (id: string, input: Partial<ComplaintInput>) => void;
  deleteEnvironmentReading: (id: string) => void;
  removeClient: (id: string) => { ok: boolean; message?: string };
  removeSample: (id: string) => void;
  assignSampleClient: (sampleId: string, clientId: string, projectId: string) => void;
  assignSampleTechnician: (sampleId: string, technicianId: string) => void;
  updateSample: (sampleId: string, input: SampleCorrectionInput) => void;
  /**
   * Correct the ages a concrete sample's cubes are booked for, after it has
   * been registered. One row per group, in the order they were registered;
   * the dates follow from the casting date and the age. Only the sample-edit
   * allow-list may call it, and only while a row's cubes are still waiting.
   */
  setTestSchedules: (
    sampleId: string,
    rows: Array<{ cubeCount: number; ageDays: number; concretingDate?: string }>
  ) => void;
  /** Name a sand or gravel sample once its grading is in: the fraction, and the
   *  origin where the sample was registered before that was asked for. Pass an
   *  empty string for either to take it back off the name. */
  setAggregateNaming: (sampleId: string, naming: AggregateNamingInput) => void;
  /** Void a signed-off sample's approvals and rewind its tests so the whole flow
   *  can be redone. Only the sample-edit allow-list may call it. */
  rewriteSample: (sampleId: string) => void;
  acceptSample: (sampleId: string) => void;
  createSample: (input: NewSampleInput) => string;
  saveConcreteTest: (testId: string, input: ConcreteInput) => void;
  saveConcreteWaterPenetrationTest: (testId: string, input: ConcreteWaterPenetrationInput) => void;
  saveConcreteFlexuralTest: (testId: string, input: ConcreteFlexuralInput) => void;
  saveConcreteDensityTest: (testId: string, input: ConcreteDensityInput) => void;
  saveConcreteIndirectTensileTest: (testId: string, input: ConcreteIndirectTensileInput) => void;
  saveConcreteCoreTest: (testId: string, input: ConcreteCoreInput) => void;
  saveAsphaltTest: (testId: string, input: AsphaltInput) => void;
  saveAsphaltJobMixTest: (testId: string, input: AsphaltJobMixInput) => void;
  saveThermalInsulationTest: (testId: string, input: ThermalInsulationInput) => void;
  saveCementConsistencyTest: (testId: string, input: CementConsistencyInput) => void;
  saveCementStrengthTest: (testId: string, input: CementStrengthInput) => void;
  saveCementBlaineTest: (testId: string, input: CementBlaineInput) => void;
  saveAdmixtureTest: (testId: string, input: AdmixtureInput) => void;
  saveMasonryUnitTest: (testId: string, input: MasonryUnitInput) => void;
  savePavingElementTest: (testId: string, input: PavingElementInput) => void;
  saveWaterAnalysisTest: (testId: string, input: WaterAnalysisInput) => void;
  saveSclerometerTest: (testId: string, input: SclerometerInput) => void;
  saveStaticPlateTest: (testId: string, input: StaticPlateInput) => void;
  saveDynamicPlateTest: (testId: string, input: DynamicPlateInput) => void;
  saveGeotechTest: (testId: string, input: GeotechSaveInput) => void;
  saveMortarTest: (testId: string, input: MortarInput) => void;
  saveSteelTest: (testId: string, input: SteelInput) => void;
  saveAggregateTest: (testId: string, input: AggregateInput) => void;
  saveAggregateChemicalTest: (testId: string, input: AggregateChemicalInput) => void;
  saveAggregateLosAngelesTest: (testId: string, input: AggregateLosAngelesInput) => void;
  saveAggregateFreezeThawTest: (testId: string, input: AggregateFreezeThawInput) => void;
  saveAggregateAcvTest: (testId: string, input: AggregateAcvInput) => void;
  saveAggregateDensityAbsorptionTest: (testId: string, input: AggregateDensityAbsorptionInput) => void;
  saveAggregateFillerDensityTest: (testId: string, input: AggregateFillerDensityInput) => void;
  saveAggregateShapeIndexTest: (testId: string, input: AggregateShapeIndexInput) => void;
  saveAggregateFlakinessIndexTest: (testId: string, input: AggregateFlakinessIndexInput) => void;
  saveAggregateElongationIndexTest: (testId: string, input: AggregateElongationIndexInput) => void;
  saveAggregateBulkDensityTest: (testId: string, input: AggregateBulkDensityInput) => void;
  saveAggregateSandEquivalentTest: (testId: string, input: AggregateSandEquivalentInput) => void;
  saveAggregateSoundnessTest: (testId: string, input: AggregateSoundnessInput) => void;
  markTestCompleted: (testId: string) => void;
  approveTestResult: (testId: string) => void;
  rejectTestResult: (testId: string, comments: string) => void;
  generateReport: (testId: string, reportKind?: AsphaltReportKind) => string | null;
  submitReport: (reportId: string) => void;
  approveReport: (reportId: string) => void;
  rejectReport: (reportId: string, comments: string) => void;
  issueReport: (reportId: string, destination: string, notes?: string, channel?: "email" | "whatsapp") => void;
  sendReportsToClient: (reportIds: string[], destination: string, notes?: string, channel?: "email" | "whatsapp") => void;
  setReportPdfUrl: (reportId: string, pdfUrl: string) => void;
  setReportShareToken: (reportId: string, token: string) => void;
  saveClientAnalysis: (input: { clientId: string; from: string; to: string; pdfUrl: string; shareToken: string }) => void;
  recordClientAnalysisSent: (clientId: string, from: string, to: string, destination: string, channel: "email" | "whatsapp") => void;
  createProcedureRevision: (input: ProcedureRevisionInput) => string;
  submitProcedureRevision: (revisionId: string) => void;
  approveProcedureRevision: (revisionId: string) => void;
  rejectProcedureRevision: (revisionId: string, comments: string) => void;
  /** The next free number in SL-OF-<nr>/2026, for the year given. */
  nextOfferNumber: (year?: number) => string;
  /** Files a generated offer in the register, or updates one already there. */
  saveOffer: (input: OfferInput) => string | undefined;
  setOfferStatus: (id: string, status: OfferStatus, notes?: string) => void;
  removeOffer: (id: string) => void;
}

export interface OfferInput {
  /** Set to overwrite an offer already in the register. */
  id?: string;
  offerNumber: string;
  kind: "lab" | "geotech";
  clientId?: string;
  projectId?: string;
  clientName: string;
  projectName: string;
  location?: string;
  offerDate: string;
  totalExVat?: number;
  totalIncVat?: number;
  values: Record<string, string>;
}

const LabStoreContext = createContext<LabStoreValue | null>(null);
const STORAGE_KEY = "sarp-lab-management-state-v2";
const ONLINE_STATE_ROW_ID = "shared-lab-state";
const CLEAN_SLATE_RESET_MARKER = "sarp-lab-clean-slate-2026-08-03";

/**
 * Point 1 cutover switch.
 *
 * The audit trail and notifications now live in their own tables
 * (app_audit_log, app_notifications) and are written there on every change.
 *
 *   true  - they are ALSO still kept inside app_state. Nothing is removed, the
 *           blob keeps a complete copy, and this is fully reversible.
 *   false - they are written only to their tables and drop out of app_state on
 *           the next save. Those two arrays are 61% of the payload, so this is
 *           the change that takes the blob back under the 1 MB Realtime limit.
 *
 * Flip to false only after confirming the tables hold everything - the counts
 * and a field-by-field comparison must both come back clean.
 *
 * Set to false on 2026-08-27. At that point app_audit_log held all 1,786
 * entries and app_notifications all 1,787, verified field by field with zero
 * mismatches and zero missing rows, and the whole blob was copied to
 * app_state_backups('pre-point-1-strip') first.
 */
const KEEP_ACTIVITY_IN_BLOB = false;

/**
 * How long typing settles before the register is written.
 *
 * Every save rewrites the whole row, so each one is a turn in a queue every
 * open tab is standing in. At 800 ms a single person filling a worksheet
 * generated a save every few keystrokes, and with three people working the
 * queue grew until saves were cancelled at the eight-second statement timeout
 * — which is how an afternoon came to have minutes where nothing saved at all.
 *
 * Two and a half seconds cuts the traffic by roughly three quarters and costs
 * at most a couple of seconds of unsaved typing, which the retry below covers
 * anyway. The real answer is to stop writing the whole register for a one-field
 * change, but that is a larger piece of work and this is not a substitute for
 * it.
 */
const SAVE_DEBOUNCE_MS = 2_500;

/**
 * How long to wait after a realtime ping before reading the register.
 * Somebody else's save arrives as a notification, not as the data, so a burst
 * of their saves should cost us one read rather than one read each.
 */
const REMOTE_REFRESH_DEBOUNCE_MS = 1_200;
/** Waits before the second and third attempt at reading the register. */
const READ_RETRY_DELAYS_MS = [1_500, 4_000];

/** First wait after a failed save; doubles each attempt, capped. */
const SAVE_RETRY_BASE_MS = 2_000;
const SAVE_RETRY_MAX_MS = 60_000;

/** What actually gets persisted, as opposed to what is held in memory. */
/**
 * The rejected reports a regeneration should take over, earliest number first.
 *
 * A rejection sends a report back to be corrected; it does not void the number
 * the register already spent on it. Regeneration used to draft a brand-new
 * report and take the next number in the series, so a test rejected twice
 * walked three numbers down the register and the client was quoted a different
 * number each round. These are the numbers to reuse, in the order they were
 * taken, so the report that finally goes out carries the number it was first
 * drafted under.
 */
function rejectedReportsToReuse(reports: Report[], testId: string, reportKind?: string) {
  const kind = reportKind ?? "";
  return reports
    .filter((row) => row.testId === testId && (row.reportKind ?? "") === kind && row.reportStatus === "Rejected")
    .sort((a, b) => reportNumberSortKey(a.reportNumber) - reportNumberSortKey(b.reportNumber));
}

function forPersistence(state: LabState): LabState {
  const trimmed = {
    ...state,
    // Only equipment somebody has actually changed; the rest is in the seed.
    equipment: equipmentForPersistence(state.equipment, initialState.equipment),
    // Same rule for the SOP register: only a procedure with a revision on file.
    procedures: proceduresForPersistence(state.procedures, procedureSeed)
  };
  if (KEEP_ACTIVITY_IN_BLOB) return trimmed;
  return { ...trimmed, auditLog: [], notifications: [] };
}

/**
 * Whether the last change actually reached the server.
 *
 * Every failure path used to end in console.warn, so a technician could type a
 * full set of results, watch them appear on screen, close the laptop and lose
 * them - with the interface showing nothing but success the whole time.
 *
 *   loading  - the register has not been read yet; nothing to report
 *   saved    - in sync with the server
 *   saving   - a write is in flight
 *   offline  - no connection; the change is held locally and will retry
 *   unread   - the register could not be read, so this page is showing the
 *              copy on this device and nothing will be saved until it can
 *   error    - the server rejected the write
 *   conflict - someone else saved first and we could not merge; nothing was
 *              written, because overwriting their work is not ours to decide
 */
export type SaveState =
  | { kind: "loading" }
  | { kind: "saved" }
  | { kind: "saving" }
  | { kind: "offline" }
  | { kind: "unread" }
  | { kind: "error"; message?: string }
  | { kind: "conflict" };

/**
 * True while the change is not safely on the server.
 *
 * Not while the register is still being read: there is nothing of the
 * user's to lose yet, and warning them before they have typed a character
 * teaches them to dismiss the warning that matters.
 */
export function isSavePending(state: SaveState) {
  return state.kind !== "saved" && state.kind !== "loading";
}

function hasSupabaseConfig() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * The client portal is served by the same root layout, so this provider mounts
 * for a portal visitor as well. It must not reach Supabase there. A portal
 * visitor holds no Supabase session — by design, since the register's policies
 * grant every authenticated role the whole row — so each call would fail and
 * print an error that, to the client, looks like something broken. Their page
 * is rendered on the server from their own slice and needs none of this.
 */
function isPortalPath() {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/portal");
}

function stableIdFromCode(prefix: string, code: string) {
  return `${prefix}-${code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function clientCodeNumber(code: string) {
  const match = /^K(\d+)$/i.exec(code.trim());
  return match ? Number(match[1]) : Number.NaN;
}

function sortClientsByCode(clients: Client[]) {
  return [...clients].sort((left, right) => {
    const leftNumber = clientCodeNumber(left.clientCode);
    const rightNumber = clientCodeNumber(right.clientCode);
    const leftHasNumber = Number.isFinite(leftNumber);
    const rightHasNumber = Number.isFinite(rightNumber);

    if (leftHasNumber && rightHasNumber && leftNumber !== rightNumber) {
      return leftNumber - rightNumber;
    }

    if (leftHasNumber !== rightHasNumber) {
      return leftHasNumber ? -1 : 1;
    }

    return left.clientCode.localeCompare(right.clientCode, undefined, { numeric: true, sensitivity: "base" });
  });
}

function mergeOfficialClientCodes2026(state: LabState): LabState {
  let clients = [...state.clients];
  let projects = [...state.projects];
  let changed = false;

  for (const directoryClient of officialClientCodes2026) {
    const existingClient = clients.find((client) => client.clientCode === directoryClient.clientCode);
    const notes = directoryClient.nipt ? `NIPT: ${directoryClient.nipt}` : undefined;

    if (!existingClient) {
      const clientId = stableIdFromCode("client-2026", directoryClient.clientCode);
      clients = [
        ...clients,
        {
          id: clientId,
          clientCode: directoryClient.clientCode,
          clientName: directoryClient.clientName,
          contactPerson: directoryClient.contactPerson,
          email: directoryClient.email,
          phone: directoryClient.phone,
          address: directoryClient.address,
          notes
        }
      ];

      if (directoryClient.projectName) {
        projects = [
          ...projects,
          {
            id: stableIdFromCode("project-2026", directoryClient.clientCode),
            clientId,
            projectName: directoryClient.projectName,
            location: directoryClient.address,
            description: notes
          }
        ];
      }
      changed = true;
      continue;
    }

    const hasProject = projects.some(
      (project) => project.clientId === existingClient.id && project.projectName.trim().toLowerCase() === directoryClient.projectName.trim().toLowerCase()
    );

    if (directoryClient.projectName && !hasProject) {
      projects = [
        ...projects,
        {
          id: stableIdFromCode(`project-2026-${existingClient.id}`, directoryClient.clientCode),
          clientId: existingClient.id,
          projectName: directoryClient.projectName,
          location: directoryClient.address,
          description: notes
        }
      ];
      changed = true;
    }
  }

  return changed ? { ...state, clients: sortClientsByCode(clients), projects } : { ...state, clients: sortClientsByCode(clients) };
}

type IdRecord = { id: string; [key: string]: unknown };

/**
 * Reconciles a remote state (freshly loaded from Supabase) with the local
 * in-memory state, using `base` (the state we last knew to be in sync with
 * remote) to work out which records the local session actually touched.
 * Untouched records fall back to remote so other users' saves aren't lost;
 * records the local session added/edited/deleted win over remote, so an
 * in-progress edit here isn't clobbered by someone else's concurrent save.
 * A true edit-the-same-record-at-the-same-instant collision still resolves
 * local-wins, but every other conflict pattern (the common case of two
 * people touching different samples/tests) now merges instead of one side
 * silently overwriting the other's work.
 */
function mergeCollectionsPreferLocal(remote: LabState, base: LabState, local: LabState): LabState {
  const result: Record<string, unknown> = {};
  const keys = Object.keys(remote) as (keyof LabState)[];

  for (const key of keys) {
    const remoteArr = (remote[key] as unknown as IdRecord[] | undefined) ?? [];
    const baseArr = (base[key] as unknown as IdRecord[] | undefined) ?? [];
    const localArr = (local[key] as unknown as IdRecord[] | undefined) ?? [];

    const baseById = new Map(baseArr.map((row) => [row.id, row]));
    const localById = new Map(localArr.map((row) => [row.id, row]));

    const merged = new Map(remoteArr.map((row) => [row.id, row]));

    for (const [id, row] of localById) {
      const baseRow = baseById.get(id);
      if (!baseRow || JSON.stringify(baseRow) !== JSON.stringify(row)) {
        merged.set(id, row);
      }
    }
    // Absent locally but present in base means this session deleted it.
    //
    // That reading is only safe while `local` is the session's FULL state. Pass
    // a trimmed one — the save payload drops every equipment record nobody has
    // edited — and this loop reads those absences as deletions and removes
    // other people's saved work. It did exactly that to a morning of
    // calibration records, so callers must hand over the whole state and let
    // the trimming happen at the point of writing.
    for (const id of baseById.keys()) {
      if (!localById.has(id)) merged.delete(id);
    }

    result[key] = Array.from(merged.values());
  }

  return result as unknown as LabState;
}

/** What a save actually has to write, instead of the whole register. */
type StateDelta = {
  /** Per collection, the rows this session added or changed. */
  upserts: Record<string, IdRecord[]>;
  /** Per collection, the ids this session deleted. */
  deletes: Record<string, string[]>;
  /** True when both sides hold the same records, so there is nothing to write. */
  isEmpty: boolean;
};

/**
 * The difference between the register as the server last handed it to us and
 * the register as this session now holds it, row by row.
 *
 * This is what makes a save small. The document is 4 MB and growing; one
 * approved report changes one row of it. Sending the whole thing for every edit
 * is what made three people working at once queue behind each other on a single
 * row until Postgres cut the write off at its 8 s statement timeout.
 *
 * Both sides must already be `forPersistence`-trimmed, and for exactly the
 * reason the merge insists on the opposite: the trim drops every equipment
 * record nobody has edited, so a trimmed state read against an untrimmed one
 * reports 850 deletions nobody asked for. Trimmed against trimmed, an untouched
 * record is absent from both sides and produces nothing.
 *
 * Records are compared by JSON.stringify — the same test the merge uses — so
 * the two agree about what "changed" means.
 */
function stateDelta(base: LabState, next: LabState): StateDelta {
  const upserts: Record<string, IdRecord[]> = {};
  const deletes: Record<string, string[]> = {};
  let isEmpty = true;

  for (const key of new Set([...Object.keys(base), ...Object.keys(next)])) {
    const baseArr = (base[key as keyof LabState] as unknown as IdRecord[] | undefined) ?? [];
    const nextArr = (next[key as keyof LabState] as unknown as IdRecord[] | undefined) ?? [];
    const baseById = new Map(baseArr.map((row) => [row.id, JSON.stringify(row)]));

    const changed: IdRecord[] = [];
    const seen = new Set<string>();
    for (const row of nextArr) {
      seen.add(row.id);
      const before = baseById.get(row.id);
      if (before === undefined || before !== JSON.stringify(row)) changed.push(row);
    }
    const removed = baseArr.map((row) => row.id).filter((id) => !seen.has(id));

    if (changed.length > 0) {
      upserts[key] = changed;
      isEmpty = false;
    }
    if (removed.length > 0) {
      deletes[key] = removed;
      isEmpty = false;
    }
  }

  return { upserts, deletes, isEmpty };
}

/**
 * Whether PostgREST is telling us the delta function is not in this database.
 * A deployment can be ahead of its schema, and a save must still land.
 */
function isMissingDeltaFunction(error: { code?: string; message?: string }) {
  if (error.code === "PGRST202") return true;
  const message = error.message ?? "";
  return /apply_shared_state_delta/.test(message) && /does not exist|not find|schema cache/i.test(message);
}

function mergeWithInitialState(saved: Partial<LabState>): LabState {
  const procedureRevisions = (saved.procedureRevisions ?? initialState.procedureRevisions).map((revision) => ({
    ...revision,
    pdfUrl: revision.pdfUrl ?? (revision.fileUrl.endsWith(".doc") ? revision.fileUrl.replace(/\.doc$/, ".pdf") : revision.fileUrl)
  }));
  const mergedState = {
    ...initialState,
    ...saved,
    users: saved.users ?? initialState.users,
    clients: saved.clients ?? initialState.clients,
    projects: saved.projects ?? initialState.projects,
    // Re-derive every sample's lifecycle stage from its tests + reports on load.
    // This both migrates the legacy status names (Pending Testing, In Progress,
    // Completed, ...) to the agreed stage set and self-heals any stored status
    // that drifted from the underlying test progress. Samples that have no tests
    // keep their explicit stage (legacy names are mapped; unknown → Registered).
    samples: (() => {
      const rawSamples = saved.samples ?? initialState.samples;
      const rawTests = saved.tests ?? initialState.tests;
      const rawReports = saved.reports ?? initialState.reports;
      const legacy: Record<string, SampleStatus> = {
        "Pending Acceptance": "Registered",
        "Pending Testing": "Accepted",
        "In Progress": "In Testing",
        Completed: "Tested",
        Delayed: "In Testing"
      };
      return rawSamples.map((sample) => {
        const hasTests = rawTests.some((test) => test.sampleId === sample.id);
        const nextStatus: SampleStatus = hasTests
          ? deriveSampleStage(sample, rawTests, rawReports)
          : legacy[sample.status as string] ?? (SAMPLE_STAGES.includes(sample.status) ? sample.status : "Registered");
        return sample.status === nextStatus ? sample : { ...sample, status: nextStatus };
      });
    })(),
    // Distinguish a report-approved test from a test whose data was just
    // approved: a test still marked "Approved" whose report is already approved
    // becomes "Report Approved" (shown as "Raporti i miratuar"). Idempotent.
    tests: (() => {
      const rawTests = saved.tests ?? initialState.tests;
      const rawReports = saved.reports ?? initialState.reports;
      return rawTests.map((test) =>
        test.status === "Approved" && rawReports.some((report) => report.testId === test.id && report.reportStatus === "Approved")
          ? { ...test, status: "Report Approved" as const }
          : test
      );
    })(),
    // A blob written before this test type existed has no key for it, so it
    // falls back to the empty array rather than arriving as undefined and
    // crashing the first .find() that touches it.
    masonryUnitTests: saved.masonryUnitTests ?? initialState.masonryUnitTests,
    pavingElementTests: saved.pavingElementTests ?? initialState.pavingElementTests,
    waterAnalysisTests: saved.waterAnalysisTests ?? initialState.waterAnalysisTests,
    sclerometerTests: saved.sclerometerTests ?? initialState.sclerometerTests,
    staticPlateTests: saved.staticPlateTests ?? initialState.staticPlateTests,
    dynamicPlateTests: saved.dynamicPlateTests ?? initialState.dynamicPlateTests,
    geotechTests: saved.geotechTests ?? initialState.geotechTests,
    concreteTests: saved.concreteTests ?? initialState.concreteTests,
    concreteWaterPenetrationTests: saved.concreteWaterPenetrationTests ?? initialState.concreteWaterPenetrationTests,
    concreteFlexuralTests: saved.concreteFlexuralTests ?? initialState.concreteFlexuralTests,
    concreteDensityTests: saved.concreteDensityTests ?? initialState.concreteDensityTests,
    concreteIndirectTensileTests: saved.concreteIndirectTensileTests ?? initialState.concreteIndirectTensileTests,
    concreteCoreTests: saved.concreteCoreTests ?? initialState.concreteCoreTests,
    asphaltTests: saved.asphaltTests ?? initialState.asphaltTests,
    asphaltJobMixTests: saved.asphaltJobMixTests ?? initialState.asphaltJobMixTests,
    thermalInsulationTests: saved.thermalInsulationTests ?? initialState.thermalInsulationTests,
    cementConsistencyTests: saved.cementConsistencyTests ?? initialState.cementConsistencyTests,
    cementStrengthTests: saved.cementStrengthTests ?? initialState.cementStrengthTests,
    cementBlaineTests: saved.cementBlaineTests ?? initialState.cementBlaineTests,
    mortarTests: saved.mortarTests ?? initialState.mortarTests,
    steelTests: saved.steelTests ?? initialState.steelTests,
    aggregateTests: saved.aggregateTests ?? initialState.aggregateTests,
    aggregateChemicalTests: saved.aggregateChemicalTests ?? initialState.aggregateChemicalTests,
    admixtureTests: saved.admixtureTests ?? initialState.admixtureTests,
    aggregateLosAngelesTests: saved.aggregateLosAngelesTests ?? initialState.aggregateLosAngelesTests,
    aggregateFreezeThawTests: saved.aggregateFreezeThawTests ?? initialState.aggregateFreezeThawTests,
    aggregateAcvTests: saved.aggregateAcvTests ?? initialState.aggregateAcvTests,
    aggregateDensityAbsorptionTests: saved.aggregateDensityAbsorptionTests ?? initialState.aggregateDensityAbsorptionTests,
    aggregateFillerDensityTests: saved.aggregateFillerDensityTests ?? initialState.aggregateFillerDensityTests,
    aggregateShapeIndexTests: saved.aggregateShapeIndexTests ?? initialState.aggregateShapeIndexTests,
    aggregateFlakinessIndexTests: saved.aggregateFlakinessIndexTests ?? initialState.aggregateFlakinessIndexTests,
    aggregateElongationIndexTests: saved.aggregateElongationIndexTests ?? initialState.aggregateElongationIndexTests,
    aggregateBulkDensityTests: saved.aggregateBulkDensityTests ?? initialState.aggregateBulkDensityTests,
    aggregateSandEquivalentTests: saved.aggregateSandEquivalentTests ?? initialState.aggregateSandEquivalentTests,
    aggregateSoundnessTests: saved.aggregateSoundnessTests ?? initialState.aggregateSoundnessTests,
    reports: saved.reports ?? initialState.reports,
    procedureRevisions,
    notifications: saved.notifications ?? initialState.notifications,
    auditLog: saved.auditLog ?? initialState.auditLog,
    // A blob written before the equipment register existed has no key for it,
    // so it takes the seeded list rather than arriving undefined. A blob holding
    // the register's first shape is replaced too: those rows carry none of the
    // fields the screen now reads, and keeping them would leave the register
    // looking empty with no way back short of editing the database.
    environmentReadings: saved.environmentReadings ?? initialState.environmentReadings,
    nonconformities: saved.nonconformities ?? initialState.nonconformities,
    complaints: saved.complaints ?? initialState.complaints,
    proficiencyTests: saved.proficiencyTests ?? initialState.proficiencyTests,
    auditEntries: saved.auditEntries ?? initialState.auditEntries,
    clientAnalyses: saved.clientAnalyses ?? initialState.clientAnalyses,
    offers: saved.offers ?? initialState.offers,
    equipment: isSupersededEquipmentShape(saved.equipment)
      ? initialState.equipment
      : mergeEquipmentWithSeed(saved.equipment, initialState.equipment),
    // The 87 SOPs ship with the code; only a procedure somebody has revised is
    // stored. Matched on code, so the eleven aggregate procedures that predate
    // the seed are not listed twice.
    procedures: mergeProceduresWithSeed(saved.procedures, procedureSeed)
  };

  return mergeOfficialClientCodes2026(mergedState);
}

export function LabStoreProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const [state, setState] = useState<LabState>(() => mergeOfficialClientCodes2026(initialState));
  const [isHydrated, setIsHydrated] = useState(false);
  const [isRemoteChecked, setIsRemoteChecked] = useState(false);
  // Who Supabase thinks we are. The register is readable only to a signed-in
  // account, so a visitor who arrives signed out reads nothing — and signing in
  // afterwards is a client-side navigation, which remounts nothing. Without
  // this, they would work on whatever their browser had cached and then save it
  // over the real register. Tracking the account means the load runs again the
  // moment one appears.
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  // Starts at "loading", not "saved". A green "U ruajt" before the register
  // has even been read is the lie that let a browser sit all afternoon on a
  // cached copy, saving nothing, while the corner of the screen said it was
  // all safely on the server.
  const [saveState, setSaveState] = useState<SaveState>({ kind: "loading" });
  // Bumped by retrySave() when it is the READ that failed, to run the load
  // effect again without a reload - a reload would discard the unsaved work
  // that the failed read is the reason nobody can save.
  const [loadNonce, setLoadNonce] = useState(0);
  // Bumped by retrySave() to re-run the save effect on demand (e.g. from the
  // conflict banner) without any state change — so a save that lost a race can
  // be retried against the current, already-merged in-memory state instead of
  // forcing a reload that would discard it.
  const [saveNonce, setSaveNonce] = useState(0);
  // A failed save used to wait for the next edit before trying again, so the
  // last change of a sitting — the one made just before someone put the tablet
  // down — could sit unsaved indefinitely with only a chip in the corner to say
  // so. These drive an automatic retry that keeps going until it lands.
  const retryAttemptRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const lastSavedOnlineJson = useRef<string | null>(null);
  const remoteUpdatedAtRef = useRef<string | null>(null);
  const lastSyncedStateRef = useRef<LabState | null>(null);
  // Whether we have actually read the register this session. The save is a
  // compare-and-swap against the timestamp we loaded, so a load that never
  // succeeded leaves nothing to compare and the write goes through blind —
  // pushing whatever this browser had cached over everyone's work. Refused
  // reads make that reachable, so nothing saves until a read has come back.
  const remoteLoadOkRef = useRef(false);
  // Display copies, rebuilt only when the stored records change. Everything
  // that reads `store.clients` / `store.projects` — every register, every
  // detail page, every summary — gets the tidied name without having to ask.
  const displayClients = useMemo(
    () => state.clients.map((client) => ({ ...client, clientName: properName(client.clientName) })),
    [state.clients]
  );
  const displayProjects = useMemo(
    () => state.projects.map((project) => ({ ...project, projectName: properName(project.projectName) })),
    [state.projects]
  );

  const currentUser =
    state.users.find((user) => user.email.toLowerCase() === auth.user?.email?.toLowerCase()) ??
    state.users.find((user) => user.role === "Technician") ??
    state.users[0];
  const currentUserId = currentUser?.id ?? "u-admin";
  const currentRole = currentUser?.role;
  // Offers are permitted by name rather than by role, so the store needs the
  // address and not just the role. Both are strings, which is how passing the
  // wrong one typechecks and then refuses every write in silence.
  const currentEmail = currentUser?.email;

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(CLEAN_SLATE_RESET_MARKER)) {
        window.localStorage.removeItem("sarp-lab-management-state-v1");
        window.localStorage.removeItem("sarp-lab-management-state-v2");
        window.localStorage.setItem(CLEAN_SLATE_RESET_MARKER, "applied");
      }
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setState(mergeWithInitialState(JSON.parse(saved) as Partial<LabState>));
      }
    } catch (error) {
      console.warn("Could not load saved SARP LAB data.", error);
    } finally {
      setIsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(forPersistence(state)));
    } catch (error) {
      console.warn("Could not save SARP LAB data.", error);
    }
  }, [isHydrated, state]);

  // Closing the tab with a change that never reached the server is the failure
  // that loses a technician's results, so make the browser ask first.
  useEffect(() => {
    if (!isSavePending(saveState)) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);

  // Coming back online should retry rather than sit in the offline state.
  useEffect(() => {
    function onOnline() {
      setSaveState((current) => (current.kind === "offline" ? { kind: "saving" } : current));
      setState((current) => ({ ...current }));
    }
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  // Every audit entry and notification is written to its own table as it is
  // created. Ids already sent are remembered for the session, so a re-render
  // never re-sends the same row.
  const flushedActivityRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!isHydrated || !hasSupabaseConfig() || isPortalPath()) return;
    const flushed = flushedActivityRef.current;
    const pendingAudit = state.auditLog.filter((entry) => !flushed.has(entry.id));
    const pendingNotifications = state.notifications.filter((item) => !flushed.has(item.id));
    if (pendingAudit.length === 0 && pendingNotifications.length === 0) return;

    let isCancelled = false;
    void (async () => {
      const auditOk = await pushAuditEntries(pendingAudit);
      const notificationsOk = await pushNotifications(pendingNotifications);
      if (isCancelled) return;
      // Only remember what actually landed, so a failed flush is retried.
      if (auditOk) pendingAudit.forEach((entry) => flushed.add(entry.id));
      if (notificationsOk) pendingNotifications.forEach((item) => flushed.add(item.id));
    })();

    return () => {
      isCancelled = true;
    };
  }, [isHydrated, state.auditLog, state.notifications]);

  useEffect(() => {
    if (!hasSupabaseConfig() || isPortalPath()) return;

    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data }) => setAuthUserId(data.user?.id ?? null));
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => setAuthUserId(session?.user?.id ?? null));

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isHydrated) return;

    if (!hasSupabaseConfig() || isPortalPath()) {
      setIsRemoteChecked(true);
      setSaveState({ kind: "saved" });
      return;
    }

    let isCancelled = false;

    /**
     * Read the register, and do not give up on the first refusal.
     *
     * On 17 November this read came back 500 while the database was busy
     * decoding the register's own size for Realtime. One failed read used to
     * be the end of it: the page kept the copy in local storage, carried on as
     * though it were the register, and refused every save for as long as the
     * tab stayed open - with a green "U ruajt" in the corner throughout. So
     * ask again before concluding anything.
     */
    async function readRegister() {
      const supabase = createSupabaseBrowserClient();
      for (let attempt = 0; ; attempt++) {
        const { data, error } = await supabase
          .from("app_state")
          .select("state, updated_at")
          .eq("id", ONLINE_STATE_ROW_ID)
          .maybeSingle();

        if (!error) return data;
        console.warn(`Could not load online SARP LAB data (attempt ${attempt + 1}).`, error.message);
        if (isCancelled || attempt >= READ_RETRY_DELAYS_MS.length) return null;
        await new Promise((resolve) => window.setTimeout(resolve, READ_RETRY_DELAYS_MS[attempt]));
        if (isCancelled) return null;
      }
    }

    async function loadOnlineState() {
      try {
        const data = await readRegister();

        // A read that comes back with no row is not a successful read of an
        // empty register — it is RLS declining to show it, which is what a
        // visitor who is not signed in gets. Treating that as "loaded" let the
        // save effect decide the row did not exist and upsert this browser's
        // seed data over everyone's work; only the write policy stopped it, and
        // the attempt repeated for as long as the tab stayed open.
        remoteLoadOkRef.current = Boolean(data?.state);
        if (isCancelled) return;

        if (data?.state) {
          const mergedState = mergeWithInitialState(data.state as Partial<LabState>);
          lastSavedOnlineJson.current = JSON.stringify(mergedState);
          remoteUpdatedAtRef.current = data.updated_at ?? null;
          lastSyncedStateRef.current = mergedState;
          setState(mergedState);
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedState));
          // Only lift the badge out of the two states this effect owns; a save
          // already in flight keeps its own.
          setSaveState((current) =>
            current.kind === "loading" || current.kind === "unread" ? { kind: "saved" } : current
          );
        } else {
          // Either the read never came, or it came back empty because this
          // browser is not signed in. Both mean the same thing to whoever is
          // looking at the screen: what they can see is not the register.
          setSaveState({ kind: "unread" });
        }
      } catch (error) {
        console.warn("Could not connect to Supabase online storage.", error);
        if (!isCancelled) setSaveState({ kind: "unread" });
      } finally {
        if (!isCancelled) setIsRemoteChecked(true);
      }
    }

    loadOnlineState();

    return () => {
      isCancelled = true;
    };
  }, [isHydrated, authUserId, loadNonce]);

  // Live updates: pick up other users' saves without waiting for a page refresh.
  useEffect(() => {
    if (!isHydrated || !isRemoteChecked || !hasSupabaseConfig() || isPortalPath()) return;

    const supabase = createSupabaseBrowserClient();
    let isCancelled = false;
    let refreshTimer: number | null = null;

    function applyIncoming(raw: Partial<LabState>, updatedAt: string) {
      const incomingState = mergeWithInitialState(raw);
      setState((current) => {
        const base = lastSyncedStateRef.current ?? incomingState;
        const merged = mergeCollectionsPreferLocal(incomingState, base, current);
        lastSyncedStateRef.current = incomingState;
        remoteUpdatedAtRef.current = updatedAt;
        // If merging the remote change on top of ours produced nothing
        // beyond the remote state itself, this client has no unsaved local
        // work — so record the remote as our saved baseline and do NOT let
        // the save effect echo it straight back. Without this, two live
        // clients bounce every update back and forth forever (each re-save
        // bumps updated_at), and that constant churn makes every genuine
        // save — like submitting a report — lose its compare-and-swap race.
        // When there ARE local changes, forPersistence(merged) differs from
        // the remote, so we leave the baseline alone and the effect pushes
        // our work as normal.
        if (JSON.stringify(forPersistence(merged)) === JSON.stringify(forPersistence(incomingState))) {
          lastSavedOnlineJson.current = JSON.stringify(merged);
        }
        return merged;
      });
    }

    /**
     * Realtime carries only `id` and `updated_at` now — the register itself is
     * megabytes, and pushing all of it to every open tab on every save had the
     * replication slot fighting to keep up, which is how clients stopped
     * hearing about each other at all. So the message is a ping: the register
     * moved, go and read it. One read per burst, not one per message.
     */
    function scheduleRefresh() {
      if (refreshTimer !== null) return;
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        void (async () => {
          const { data, error } = await supabase
            .from("app_state")
            .select("state, updated_at")
            .eq("id", ONLINE_STATE_ROW_ID)
            .maybeSingle();
          if (isCancelled || error || !data?.state || !data.updated_at) return;
          if (data.updated_at === remoteUpdatedAtRef.current) return;
          applyIncoming(data.state as Partial<LabState>, data.updated_at);
        })();
      }, REMOTE_REFRESH_DEBOUNCE_MS);
    }

    const channel = supabase
      .channel("app_state_sync")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "app_state", filter: `id=eq.${ONLINE_STATE_ROW_ID}` },
        (payload) => {
          const incoming = payload.new as { state?: Partial<LabState>; updated_at?: string } | null;
          if (!incoming?.updated_at) return;
          // Ignore the echo of our own save.
          if (incoming.updated_at === remoteUpdatedAtRef.current) return;
          // Older deployments published the whole row; use it when it is there
          // rather than fetching what we have already been given.
          if (incoming.state) {
            applyIncoming(incoming.state, incoming.updated_at);
            return;
          }
          scheduleRefresh();
        }
      )
      .subscribe();

    return () => {
      isCancelled = true;
      if (refreshTimer !== null) window.clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
    // Re-subscribed when the account changes or the register is read again.
    // The channel used to be opened once, at whatever moment the first read
    // finished - including a read that had failed, or one made before anybody
    // had signed in. A channel opened in that state never carries an account,
    // so the tab heard nothing anyone else did for as long as it stayed open,
    // which is the other half of "I could not see the latest work".
  }, [isHydrated, isRemoteChecked, authUserId, loadNonce]);

  useEffect(() => {
    if (!isHydrated || !isRemoteChecked || !hasSupabaseConfig() || isPortalPath()) return;
    if (!remoteLoadOkRef.current) return;

    const timer = window.setTimeout(async () => {
      const json = JSON.stringify(state);
      if (lastSavedOnlineJson.current === json) {
        setSaveState({ kind: "saved" });
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setSaveState({ kind: "offline" });
        return;
      }

      setSaveState({ kind: "saving" });
      const supabase = createSupabaseBrowserClient();

      // Conditional save: only write if remote hasn't moved since we last synced
      // (compare-and-swap on updated_at). If someone else saved in between, pull
      // their state, merge our actually-changed records on top of it (instead of
      // blindly overwriting), and retry — so two people saving around the same
      // time both keep their work instead of one silently clobbering the other.
      //
      // `stateToSave` is always the FULL in-memory state, never a trimmed one.
      // Trimming happens at the moment of writing, below, and nowhere else.
      // Handing a trimmed state to the merge cost the Quality Manager a morning
      // of calibration records: the trim drops the 850-odd equipment records
      // nobody has edited, the merge reads "in base, absent from local" as
      // "this session deleted it", and so a conflicting save deleted every
      // other session's equipment edits from the register on its way past.
      async function attemptSave(
        expectedUpdatedAt: string | null,
        baseState: LabState | null,
        stateToSave: LabState,
        attempt: number
      ): Promise<void> {
        const nowIso = new Date().toISOString();

        // What this save actually has to write.
        //
        // With a baseline — the register as the server last handed it to us,
        // which is the state `expectedUpdatedAt` names — that is the handful of
        // rows that changed, and they go to a function that re-checks the
        // timestamp under a row lock and edits those rows in place. An approved
        // report is a few kB instead of 4 MB, and three people working at once
        // no longer queue behind each other until Postgres cuts the write off.
        //
        // The whole-register write below is kept for the one case that has no
        // baseline: a browser that has never managed to read the register.
        const delta =
          expectedUpdatedAt && baseState
            ? stateDelta(forPersistence(baseState), forPersistence(stateToSave))
            : null;

        if (delta?.isEmpty) {
          // The two differ only in what the trim drops, so there is nothing for
          // the server to store. Record it as saved rather than writing to
          // change nothing — otherwise the effect re-runs on every render.
          lastSavedOnlineJson.current = JSON.stringify(stateToSave);
          setSaveState({ kind: "saved" });
          return;
        }

        let savedUpdatedAt: string | null = null;
        let lostTheRace = false;
        // True when this save must send the whole register: no baseline to
        // describe a change against, or a database without the function.
        let writeEverything = delta === null;

        if (delta) {
          const { data, error } = await supabase.rpc("apply_shared_state_delta", {
            p_expected_updated_at: expectedUpdatedAt,
            p_upserts: delta.upserts,
            p_deletes: delta.deletes
          });

          if (error) {
            if (isMissingDeltaFunction(error)) {
              // The deployment is ahead of its database — the function has not
              // been applied, or it has been rolled back. Saving is not
              // optional, so fall back to the old whole-register write.
              console.warn("apply_shared_state_delta is not installed; writing the whole register.", error.message);
              writeEverything = true;
            } else {
              console.warn("Could not save online SARP LAB data.", error.message);
              setSaveState({ kind: "error", message: error.message });
              return;
            }
          } else if (typeof data === "string" && data.length > 0) {
            // The function answers with the new timestamp, or NULL when the
            // register moved under us and it refused to write.
            savedUpdatedAt = data;
          } else {
            lostTheRace = true;
          }
        }

        if (writeEverything) {
          let query = supabase
            .from("app_state")
            .update({ state: forPersistence(stateToSave), updated_at: nowIso })
            .eq("id", ONLINE_STATE_ROW_ID);
          if (expectedUpdatedAt) {
            query = query.eq("updated_at", expectedUpdatedAt);
          }
          const { data, error } = await query.select("updated_at");

          if (error) {
            console.warn("Could not save online SARP LAB data.", error.message);
            setSaveState({ kind: "error", message: error.message });
            return;
          }

          if (!data || data.length === 0) lostTheRace = true;
          else savedUpdatedAt = (data[0] as { updated_at?: string | null }).updated_at ?? nowIso;
        }

        if (lostTheRace) {
          if (attempt >= 6) {
            // Previously this force-upserted, which silently overwrote whatever
            // the other person had just saved. Repeated failed compare-and-swaps
            // mean we cannot reconcile automatically, so we stop and say so
            // rather than deciding on the user's behalf whose work survives.
            // The change is NOT lost: it stays in memory (state was updated to
            // the merged result on each attempt), so the conflict banner's
            // "Retry" re-runs this save against that merged state.
            setSaveState({ kind: "conflict" });
            return;
          }

          // Space out retries with a short randomized backoff so two clients
          // saving at the same instant don't keep colliding on every attempt.
          await new Promise((resolve) => setTimeout(resolve, 150 * attempt + Math.random() * 200));

          const { data: fresh, error: fetchError } = await supabase
            .from("app_state")
            .select("state, updated_at")
            .eq("id", ONLINE_STATE_ROW_ID)
            .maybeSingle();

          if (fetchError) {
            console.warn("Could not reconcile online SARP LAB data.", fetchError.message);
            setSaveState({ kind: "error", message: fetchError.message });
            return;
          }

          if (!fresh) {
            // Row doesn't exist yet (fresh deployment) - bootstrap it.
            const { error: insertError } = await supabase.from("app_state").upsert({
              id: ONLINE_STATE_ROW_ID,
              state: forPersistence(stateToSave),
              updated_at: nowIso
            });
            if (insertError) {
              setSaveState({ kind: "error", message: insertError.message });
            } else {
              remoteUpdatedAtRef.current = nowIso;
              lastSyncedStateRef.current = stateToSave;
              lastSavedOnlineJson.current = JSON.stringify(stateToSave);
              setSaveState({ kind: "saved" });
            }
            return;
          }

          const freshState = mergeWithInitialState(fresh.state as Partial<LabState>);
          const base = lastSyncedStateRef.current ?? freshState;
          const merged = mergeCollectionsPreferLocal(freshState, base, stateToSave);
          setState(merged);
          lastSyncedStateRef.current = freshState;
          remoteUpdatedAtRef.current = fresh.updated_at ?? null;
          // `freshState` is both the baseline for the next delta and the state
          // the timestamp we just read names. They have to travel together or
          // the next save would describe its changes against the wrong register.
          await attemptSave(fresh.updated_at ?? null, freshState, merged, attempt + 1);
          return;
        }

        remoteUpdatedAtRef.current = savedUpdatedAt;
        lastSyncedStateRef.current = stateToSave;
        lastSavedOnlineJson.current = JSON.stringify(stateToSave);
        setSaveState({ kind: "saved" });
      }

      try {
        await attemptSave(remoteUpdatedAtRef.current, lastSyncedStateRef.current, state, 0);
      } catch (error) {
        console.warn("Could not save SARP LAB data to Supabase.", error);
        setSaveState({
          kind: navigator.onLine === false ? "offline" : "error",
          message: error instanceof Error ? error.message : String(error)
        });
      }
    }, SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [isHydrated, isRemoteChecked, state, saveNonce]);

  /**
   * Keeps trying after a failed save, instead of waiting for the next edit.
   *
   * Every save is the whole register written to one row, so when several people
   * work at once they queue behind each other and some are cancelled. That is
   * survivable if the client comes back; what was not survivable was the old
   * behaviour, where a failure sat there until the person happened to type
   * something else. Someone finishing a worksheet and putting the tablet down
   * did exactly the wrong thing.
   *
   * The backoff doubles so that a busy afternoon is not made busier by every
   * client retrying in step, and the attempt counter is only cleared by an
   * actual success — "saving" is an attempt in flight, not a result.
   */
  useEffect(() => {
    if (saveState.kind === "saved") {
      retryAttemptRef.current = 0;
      return;
    }
    if (saveState.kind === "saving") return;

    const attempt = retryAttemptRef.current;
    retryAttemptRef.current = attempt + 1;
    const delay = Math.min(SAVE_RETRY_BASE_MS * 2 ** attempt, SAVE_RETRY_MAX_MS);
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null;
      setSaveNonce((n) => n + 1);
    }, delay);

    return () => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [saveState]);

  const value = useMemo<LabStoreValue>(() => {
    function addAudit(draft: LabState, action: string, entityType: string, entityId: string, description: string) {
      draft.auditLog = [
        {
          id: crypto.randomUUID(),
          userId: currentUserId,
          action,
          entityType,
          entityId,
          description,
          createdAt: new Date().toISOString()
        },
        ...draft.auditLog
      ];
    }

    /**
     * Tells somebody their work has come back to them.
     *
     * Only that. A notification for every step of the flow — sample accepted,
     * test submitted, report approved — is a list nobody reads, and a list
     * nobody reads is one that hides the single message that actually needs
     * acting on: your test or your report was rejected and has to be redone.
     * Everything else is already visible on the register it belongs to.
     *
     * So this is called from four places and should stay that way: a rejected
     * test, a rejected report, a rejected SOP revision, and a re-written
     * sample, which reopens tests that were finished and is the same event by
     * another name. Anything that is merely progress belongs in the audit log.
     */
    function addNotification(
      draft: LabState,
      userId: string,
      title: string,
      message: string,
      relatedTestId?: string,
      relatedReportId?: string
    ) {
      const notification: Notification = {
        id: crypto.randomUUID(),
        userId,
        title,
        message,
        relatedTestId,
        relatedReportId,
        isRead: false,
        createdAt: new Date().toISOString()
      };
      draft.notifications = [notification, ...draft.notifications];
    }

    // Next sequential code for a prefix, based on the HIGHEST existing number + 1
    // (+ an optional offset when minting several in one batch) rather than the
    // count. Counting reused or skipped numbers whenever the set had a gap or a
    // duplicate - the same fault that duplicated a sample code - so tests and
    // reports are numbered the same robust way. `existingCodes` must come from
    // the live state inside the updater.
    function nextNumber(prefix: string, existingCodes: string[], offset = 0) {
      const pattern = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-2026-(\\d+)$`);
      const highest = existingCodes.reduce((max, code) => {
        const match = pattern.exec(code ?? "");
        return match ? Math.max(max, Number(match[1])) : max;
      }, 0);
      return `${prefix}-2026-${String(highest + 1 + offset).padStart(4, "0")}`;
    }

    function nextClientCode(clients: Client[]) {
      const numbers = clients
        .map((client) => /^K(\d+)$/i.exec(client.clientCode)?.[1])
        .filter(Boolean)
        .map((value) => Number(value));
      const next = numbers.length ? Math.max(...numbers) + 1 : clients.length + 1;
      return `K${String(next).padStart(2, "0")}`;
    }

    /**
     * Field work carries its own series, so a sample taken on site never
     * consumes a laboratory number and the two registers can be read
     * independently. See lib/sample-code.ts for the format.
     */
    function nextSampleCodeFor(sampleType: string, dateReceived: string, samples: Sample[]) {
      // The samples go in whole rather than as a list of codes: a field code
      // carries no year, so the numbering reads the year off each sample's own
      // date of receipt to know which register page it belongs to.
      return nextSampleCode(
        isFieldSampleType(sampleType) ? FIELD_SERIES : LAB_SERIES,
        dateReceived,
        samples
      );
    }

    function nextProcedureRevision(procedureId: string, revisions = state.procedureRevisions) {
      const numbers = revisions
        .filter((revision) => revision.procedureId === procedureId)
        .map((revision) => Number(revision.revision))
        .filter((revision) => Number.isFinite(revision));
      const latest = numbers.length ? Math.max(...numbers) : 0;
      return (latest + 1).toFixed(1);
    }

    function groupSteelSpecimensByDiameter(steel?: SteelTensileTest) {
      if (!steel?.specimens.length) return [];
      const groups = new Map<string, string[]>();
      steel.specimens.forEach((specimen) => {
        const key = String(specimen.nominalDiameterMm || specimen.actualDiameterMm || "unknown");
        groups.set(key, [...(groups.get(key) ?? []), specimen.specimenCode]);
      });
      return Array.from(groups.entries()).flatMap(([, codes]) => balancedGroups(codes, 3));
    }

    function canCurrentUserEditTest(previous: LabState, testId: string) {
      const test = previous.tests.find((row) => row.id === testId);
      return canEditTestData(currentRole, test?.status);
    }

    // Re-derive every sample's lifecycle stage from its (already-updated) tests,
    // so the stored status stays consistent with the tests as they move through
    // testing, reporting and delivery. Samples with no tests keep "Registered".
    function withDerivedSampleStatuses(draft: LabState): LabState {
      return {
        ...draft,
        samples: draft.samples.map((sample) => {
          const nextStatus = deriveSampleStage(sample, draft.tests, draft.reports);
          return sample.status === nextStatus ? sample : { ...sample, status: nextStatus };
        })
      };
    }

    return {
      ...state,
      // Names are title-cased for the screens only. The records in `state` — and
      // so everything forPersistence writes — keep whatever the client's own
      // paperwork says, because this is a presentation rule and not a
      // migration of 154 clients' legal names.
      clients: displayClients,
      projects: displayProjects,
      rawClients: state.clients,
      rawProjects: state.projects,
      currentUserId,
      saveState,
      retrySave() {
        // When the register was never read, there is nothing to retry a save
        // against - the save effect would refuse before it started. Read it
        // again instead, which is what the button in that state is offering.
        if (!remoteLoadOkRef.current) {
          setSaveState({ kind: "loading" });
          setLoadNonce((n) => n + 1);
          return;
        }
        // Show progress immediately, then bump the nonce to re-run the save
        // effect against the current (already-merged) in-memory state.
        setSaveState({ kind: "saving" });
        setSaveNonce((n) => n + 1);
      },
      isReady: isHydrated && (isRemoteChecked || !hasSupabaseConfig()),
      createEmployee(input) {
        const employeeId = crypto.randomUUID();
        setState((previous) => {
          if (!canManageEmployees(currentRole)) return previous;
          const employee: LabUser = {
            id: employeeId,
            fullName: input.fullName,
            email: input.email,
            role: input.role,
            position: input.position,
            phone: input.phone,
            workAreas: input.workAreas,
            isActive: input.isActive
          };
          const draft: LabState = {
            ...previous,
            users: [employee, ...previous.users],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "employee_created", "user", employeeId, `Employee ${employee.fullName} added.`);
          return draft;
        });
        return employeeId;
      },
      updateEmployee(id, input) {
        setState((previous) => {
          if (!canManageEmployees(currentRole)) return previous;
          const draft: LabState = {
            ...previous,
            users: previous.users.map((user) =>
              user.id === id
                ? {
                    ...user,
                    fullName: input.fullName,
                    email: input.email,
                    role: input.role,
                    position: input.position,
                    phone: input.phone,
                    workAreas: input.workAreas,
                    isActive: input.isActive
                  }
                : user
            ),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "employee_updated", "user", id, `Employee ${input.fullName} updated.`);
          return draft;
        });
      },
      removeEmployee(id) {
        setState((previous) => {
          if (!canManageEmployees(currentRole)) return previous;
          const employee = previous.users.find((user) => user.id === id);
          const assignedTestCount = previous.tests.filter((test) => test.assignedTechnician === id).length;
          const draft: LabState = {
            ...previous,
            users: previous.users.filter((user) => user.id !== id),
            tests: previous.tests.map((test) => (test.assignedTechnician === id ? { ...test, assignedTechnician: "" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "employee_removed",
            "user",
            id,
            `${employee?.fullName ?? "Employee"} removed${assignedTestCount ? ` and unassigned from ${assignedTestCount} test${assignedTestCount === 1 ? "" : "s"}` : ""}.`
          );
          return draft;
        });
      },
      createClient(input) {
        // Checked out here as well as inside the update, so a refusal can be
        // reported. This handed back an id whether or not anything was
        // written, which left the page unable to tell a save from a silent
        // refusal - and it showed neither.
        if (!canManageClients(currentRole)) return undefined;
        const clientId = crypto.randomUUID();
        const projectId = crypto.randomUUID();
        setState((previous) => {
          if (!canManageClients(currentRole)) return previous;
          const client: Client = {
            id: clientId,
            clientCode: input.clientCode || nextClientCode(previous.clients),
            clientName: input.clientName,
            contactPerson: input.contactPerson,
            email: input.email,
            phone: input.phone,
            address: input.address,
            notes: input.notes
          };
          const project: Project = {
            id: projectId,
            clientId,
            projectName: input.projectName,
            location: input.projectLocation,
            description: input.projectDescription
          };
          const draft: LabState = {
            ...previous,
            clients: sortClientsByCode([client, ...previous.clients]),
            projects: [project, ...previous.projects],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "client_created", "client", clientId, `Client ${client.clientCode} created with project ${project.projectName}.`);
          return draft;
        });
        return clientId;
      },
      /**
       * Raises a nonconformity, numbered on from the paper register.
       *
       * Returns its id so a complaint that raised it can record which one.
       */
      raiseNonconformity(input) {
        if (!canRaiseNonconformity(currentRole)) return undefined;
        const id = crypto.randomUUID();
        setState((previous) => {
          const item: Nonconformity = {
            ...input,
            id,
            number: nextNonconformityNumber(previous.nonconformities),
            createdAt: new Date().toISOString()
          };
          const draft: LabState = {
            ...previous,
            nonconformities: [item, ...previous.nonconformities],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "nonconformity_raised", "nonconformity", id, `JK nr. ${item.number}: ${item.description.slice(0, 120)}`);
          return draft;
        });
        return id;
      },
      saveNonconformity(id, input) {
        setState((previous) => {
          const item = previous.nonconformities.find((row) => row.id === id);
          if (!item) return previous;
          // Raising one is everyone's business; closing one is not. The root
          // cause, the action and the verification carry the Quality Manager's
          // signature on SL-FP-7.10.1, so they are gated together.
          const closing =
            input.rootCause !== undefined ||
            input.correctiveAction !== undefined ||
            input.effectivenessCheck !== undefined ||
            input.completedDate !== undefined;
          if (closing && !canCloseNonconformity(currentRole)) return previous;

          const updated: Nonconformity = { ...item, ...input, updatedAt: new Date().toISOString() };
          const draft: LabState = {
            ...previous,
            nonconformities: previous.nonconformities.map((row) => (row.id === id ? updated : row)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "nonconformity_updated", "nonconformity", id, `JK nr. ${updated.number} u përditësua.`);
          return draft;
        });
      },
      /**
       * Plans or records the audit of one clause area in one year.
       *
       * Keyed on year and clause rather than an id, because that pair is what
       * the plan is: one row per clause per year. Setting it twice edits the
       * same row instead of leaving the matrix with two answers for one cell.
       */
      saveAuditEntry(input) {
        setState((previous) => {
          if (!canCloseNonconformity(currentRole)) return previous;
          const existing = previous.auditEntries.find(
            (row) => row.year === input.year && row.clause === input.clause
          );
          const entry: AuditEntry = {
            ...input,
            id: existing?.id ?? crypto.randomUUID(),
            createdAt: existing?.createdAt ?? new Date().toISOString(),
            updatedAt: existing ? new Date().toISOString() : undefined
          };
          const draft: LabState = {
            ...previous,
            auditEntries: existing
              ? previous.auditEntries.map((row) => (row.id === existing.id ? entry : row))
              : [...previous.auditEntries, entry],
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            entry.completedDate ? "internal_audit_completed" : "internal_audit_planned",
            "internal_audit",
            entry.id,
            `Pika ${entry.clause}, viti ${entry.year}${entry.completedDate ? ` — kryer më ${entry.completedDate}` : ""}`
          );
          return draft;
        });
      },
      /**
       * Files a proficiency test or interlaboratory comparison round.
       *
       * The verdict is never stored: it is computed from the z-score wherever
       * it is shown, so the register cannot disagree with its own numbers.
       */
      saveProficiencyTest(id, input) {
        setState((previous) => {
          if (!canCloseNonconformity(currentRole)) return previous;
          const existing = id ? previous.proficiencyTests.find((row) => row.id === id) : undefined;
          const item: ProficiencyTest = {
            ...input,
            id: existing?.id ?? crypto.randomUUID(),
            createdAt: existing?.createdAt ?? new Date().toISOString(),
            updatedAt: existing ? new Date().toISOString() : undefined
          };
          const draft: LabState = {
            ...previous,
            proficiencyTests: existing
              ? previous.proficiencyTests.map((row) => (row.id === existing.id ? item : row))
              : [item, ...previous.proficiencyTests],
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            existing ? "proficiency_updated" : "proficiency_recorded",
            "proficiency",
            item.id,
            `${item.testName} (${item.matrix}) — ${item.organiser}, ${item.period}`
          );
          return draft;
        });
      },
      deleteProficiencyTest(id) {
        setState((previous) => {
          if (!canCloseNonconformity(currentRole)) return previous;
          const item = previous.proficiencyTests.find((row) => row.id === id);
          if (!item) return previous;
          const draft: LabState = {
            ...previous,
            proficiencyTests: previous.proficiencyTests.filter((row) => row.id !== id),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "proficiency_deleted", "proficiency", id, `${item.testName} u fshi.`);
          return draft;
        });
      },
      logComplaint(input) {
        if (!canRaiseNonconformity(currentRole)) return undefined;
        const id = crypto.randomUUID();
        setState((previous) => {
          const item: Complaint = {
            ...input,
            id,
            number: nextComplaintNumber(previous.complaints),
            createdAt: new Date().toISOString()
          };
          const draft: LabState = {
            ...previous,
            complaints: [item, ...previous.complaints],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "complaint_logged", "complaint", id, `Ankesa nr. ${item.number}: ${item.complainant}`);
          return draft;
        });
        return id;
      },
      saveComplaint(id, input) {
        setState((previous) => {
          const item = previous.complaints.find((row) => row.id === id);
          if (!item) return previous;
          if (!canCloseNonconformity(currentRole)) return previous;
          const updated: Complaint = { ...item, ...input, updatedAt: new Date().toISOString() };
          const draft: LabState = {
            ...previous,
            complaints: previous.complaints.map((row) => (row.id === id ? updated : row)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "complaint_updated", "complaint", id, `Ankesa nr. ${updated.number} u përditësua.`);
          return draft;
        });
      },
      /**
       * Files an ambient conditions reading for one area.
       *
       * One reading per area per day is what the procedure asks for, so a
       * second reading on the same date replaces the first rather than
       * stacking up — somebody correcting a mistyped figure should not leave
       * two contradictory rows in an accreditation record.
       */
      recordEnvironmentReading(input) {
        setState((previous) => {
          if (!canRecordEnvironment(currentRole)) return previous;
          const existing = previous.environmentReadings.find(
            (row) => row.areaCode === input.areaCode && row.date === input.date
          );
          const reading: EnvironmentReading = {
            id: existing?.id ?? crypto.randomUUID(),
            areaCode: input.areaCode,
            date: input.date,
            time: input.time,
            temperature: input.temperature,
            humidity: input.humidity,
            notes: input.notes,
            recordedBy: currentUserId,
            createdAt: existing?.createdAt ?? new Date().toISOString()
          };
          const draft: LabState = {
            ...previous,
            environmentReadings: existing
              ? previous.environmentReadings.map((row) => (row.id === existing.id ? reading : row))
              : [reading, ...previous.environmentReadings],
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            existing ? "environment_reading_amended" : "environment_reading_recorded",
            "environment",
            reading.id,
            `${input.areaCode} ${input.date}: ${input.temperature ?? "—"} °C, ${input.humidity ?? "—"} %`
          );
          return draft;
        });
      },
      deleteEnvironmentReading(id) {
        setState((previous) => {
          if (!canAmendEnvironment(currentRole)) return previous;
          const reading = previous.environmentReadings.find((row) => row.id === id);
          if (!reading) return previous;
          const draft: LabState = {
            ...previous,
            environmentReadings: previous.environmentReadings.filter((row) => row.id !== id),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "environment_reading_deleted", "environment", id, `${reading.areaCode} ${reading.date} u fshi.`);
          return draft;
        });
      },
      /**
       * Records a calibration, or corrects an instrument's details.
       *
       * When the calibration date changes, the entry being replaced is filed
       * in the instrument's history first. A register that only ever holds the
       * current date destroys its own evidence every time it is updated, and
       * ISO/IEC 17025 §6.4.13 asks for the records, not just the status.
       */
      saveEquipment(id, input) {
        setState((previous) => {
          // The register is the Quality Manager's and the Head of Laboratory's
          // to keep; everyone else reads it.
          if (!canManageEquipment(currentRole)) return previous;
          const item = previous.equipment.find((row) => row.id === id);
          if (!item) return previous;

          const recalibrated =
            Boolean(input.lastCalibration) && input.lastCalibration !== item.lastCalibration;
          // Only file an entry that says something: an instrument seeded
          // without a date has nothing worth keeping as history.
          const worthKeeping = Boolean(item.lastCalibration || item.certificateCode);
          const history =
            recalibrated && worthKeeping
              ? [
                  {
                    lastCalibration: item.lastCalibration,
                    nextCalibrationDate: item.nextCalibrationDate,
                    certificateCode: item.certificateCode,
                    calibrationBody: item.calibrationBody,
                    recordedAt: new Date().toISOString(),
                    recordedBy: currentUserId
                  },
                  ...(item.calibrationHistory ?? [])
                ]
              : item.calibrationHistory;

          const updated: Equipment = {
            ...item,
            ...input,
            calibrationHistory: history,
            updatedAt: new Date().toISOString()
          };

          const draft: LabState = {
            ...previous,
            equipment: previous.equipment.map((row) => (row.id === id ? updated : row)),
            auditLog: [...previous.auditLog]
          };

          addAudit(
            draft,
            recalibrated ? "equipment_calibrated" : "equipment_updated",
            "equipment",
            id,
            recalibrated
              ? `${updated.uniqueCode || updated.name}: kalibruar ${input.lastCalibration}, vlen deri ${input.nextCalibrationDate || "—"}${input.certificateCode ? `, çertifikata ${input.certificateCode}` : ""}.`
              : `${updated.uniqueCode || updated.name}: të dhënat u përditësuan.`
          );
          return draft;
        });
      },
      updateClient(id, input) {
        setState((previous) => {
          if (!canManageClients(currentRole)) return previous;
          const client = previous.clients.find((row) => row.id === id);
          const projectId = input.projectId ?? previous.projects.find((project) => project.clientId === id)?.id;
          const draft: LabState = {
            ...previous,
            clients: sortClientsByCode(
              previous.clients.map((row) =>
                row.id === id
                  ? {
                      ...row,
                      clientCode: input.clientCode || row.clientCode,
                      clientName: input.clientName,
                      contactPerson: input.contactPerson,
                      email: input.email,
                      phone: input.phone,
                      address: input.address,
                      notes: input.notes
                    }
                  : row
              )
            ),
            projects: projectId
              ? previous.projects.map((project) =>
                  project.id === projectId
                    ? {
                        ...project,
                        projectName: input.projectName,
                        location: input.projectLocation,
                        description: input.projectDescription
                      }
                    : project
                )
              : [
                  ...previous.projects,
                  {
                    id: crypto.randomUUID(),
                    clientId: id,
                    projectName: input.projectName,
                    location: input.projectLocation,
                    description: input.projectDescription
                  }
                ],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "client_updated", "client", id, `Client ${input.clientCode || client?.clientCode || id} updated.`);
          return draft;
        });
      },
      removeClient(id) {
        if (!canManageClients(currentRole)) {
          return { ok: false, message: "Only the Chief of Lab or Superadmin can delete clients." };
        }
        const client = state.clients.find((row) => row.id === id);
        const linkedSampleCount = state.samples.filter((sample) => sample.clientId === id).length;
        const linkedTestCount = state.tests.filter((test) => test.clientId === id).length;
        const linkedReportCount = state.reports.filter((report) => report.clientId === id).length;

        if (linkedSampleCount || linkedTestCount || linkedReportCount) {
          return {
            ok: false,
            message: `Cannot delete ${client?.clientCode ?? "client"} because it is linked to ${linkedSampleCount} sample(s), ${linkedTestCount} test(s), and ${linkedReportCount} report(s).`
          };
        }

        setState((previous) => {
          const removedClient = previous.clients.find((row) => row.id === id);
          const draft: LabState = {
            ...previous,
            clients: previous.clients.filter((row) => row.id !== id),
            projects: previous.projects.filter((project) => project.clientId !== id),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "client_removed", "client", id, `Client ${removedClient?.clientCode ?? id} removed.`);
          return draft;
        });

        return { ok: true };
      },
      removeSample(id) {
        setState((previous) => {
          if (!canDeleteSamples(currentRole)) return previous;
          const sample = previous.samples.find((row) => row.id === id);
          const linkedTestIds = new Set(previous.tests.filter((test) => test.sampleId === id).map((test) => test.id));
          const linkedReportIds = new Set(previous.reports.filter((report) => report.sampleId === id).map((report) => report.id));
          const draft: LabState = {
            ...previous,
            samples: previous.samples.filter((row) => row.id !== id),
            tests: previous.tests.filter((test) => test.sampleId !== id),
            concreteTests: previous.concreteTests.filter((row) => !linkedTestIds.has(row.testId)),
            concreteWaterPenetrationTests: previous.concreteWaterPenetrationTests.filter((row) => !linkedTestIds.has(row.testId)),
            concreteFlexuralTests: previous.concreteFlexuralTests.filter((row) => !linkedTestIds.has(row.testId)),
            concreteDensityTests: previous.concreteDensityTests.filter((row) => !linkedTestIds.has(row.testId)),
            concreteIndirectTensileTests: previous.concreteIndirectTensileTests.filter((row) => !linkedTestIds.has(row.testId)),
            concreteCoreTests: previous.concreteCoreTests.filter((row) => !linkedTestIds.has(row.testId)),
            // Asphalt was missing from this cascade, so deleting an asphalt
            // sample left its worksheet in the state for good — unreachable,
            // since the test it hangs off is gone, but still counted against
            // the technician on the performance page and still saved on every
            // write.
            asphaltTests: previous.asphaltTests.filter((row) => !linkedTestIds.has(row.testId)),
            asphaltJobMixTests: previous.asphaltJobMixTests.filter((row) => !linkedTestIds.has(row.testId)),
            thermalInsulationTests: previous.thermalInsulationTests.filter((row) => !linkedTestIds.has(row.testId)),
            cementConsistencyTests: previous.cementConsistencyTests.filter((row) => !linkedTestIds.has(row.testId)),
            cementStrengthTests: previous.cementStrengthTests.filter((row) => !linkedTestIds.has(row.testId)),
            cementBlaineTests: previous.cementBlaineTests.filter((row) => !linkedTestIds.has(row.testId)),
            mortarTests: previous.mortarTests.filter((row) => !linkedTestIds.has(row.testId)),
            steelTests: previous.steelTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateTests: previous.aggregateTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateChemicalTests: previous.aggregateChemicalTests.filter((row) => !linkedTestIds.has(row.testId)),
            admixtureTests: previous.admixtureTests.filter((row) => !linkedTestIds.has(row.testId)),
            masonryUnitTests: previous.masonryUnitTests.filter((row) => !linkedTestIds.has(row.testId)),
            pavingElementTests: previous.pavingElementTests.filter((row) => !linkedTestIds.has(row.testId)),
            waterAnalysisTests: previous.waterAnalysisTests.filter((row) => !linkedTestIds.has(row.testId)),
            sclerometerTests: previous.sclerometerTests.filter((row) => !linkedTestIds.has(row.testId)),
            staticPlateTests: previous.staticPlateTests.filter((row) => !linkedTestIds.has(row.testId)),
            dynamicPlateTests: previous.dynamicPlateTests.filter((row) => !linkedTestIds.has(row.testId)),
            geotechTests: previous.geotechTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateLosAngelesTests: previous.aggregateLosAngelesTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateFreezeThawTests: previous.aggregateFreezeThawTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateAcvTests: previous.aggregateAcvTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateDensityAbsorptionTests: previous.aggregateDensityAbsorptionTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateFillerDensityTests: previous.aggregateFillerDensityTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateShapeIndexTests: previous.aggregateShapeIndexTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateFlakinessIndexTests: previous.aggregateFlakinessIndexTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateElongationIndexTests: previous.aggregateElongationIndexTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateBulkDensityTests: previous.aggregateBulkDensityTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateSandEquivalentTests: previous.aggregateSandEquivalentTests.filter((row) => !linkedTestIds.has(row.testId)),
            aggregateSoundnessTests: previous.aggregateSoundnessTests.filter((row) => !linkedTestIds.has(row.testId)),
            reports: previous.reports.filter((report) => report.sampleId !== id),
            notifications: previous.notifications.filter((notification) => {
              const relatedTestRemoved = notification.relatedTestId ? linkedTestIds.has(notification.relatedTestId) : false;
              const relatedReportRemoved = notification.relatedReportId ? linkedReportIds.has(notification.relatedReportId) : false;
              return !relatedTestRemoved && !relatedReportRemoved;
            }),
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "sample_removed",
            "sample",
            id,
            `Sample ${sample?.sampleCode ?? id} removed with ${linkedTestIds.size} linked test${linkedTestIds.size === 1 ? "" : "s"} and ${linkedReportIds.size} linked report${linkedReportIds.size === 1 ? "" : "s"}.`
          );
          return draft;
        });
      },
      assignSampleClient(sampleId, clientId, projectId) {
        setState((previous) => {
          if (!canAssignSampleClient(currentRole)) return previous;
          // Same freeze as updateSample: don't re-point a signed-off sample.
          if (
            isSampleLocked(
              previous.tests.filter((row) => row.sampleId === sampleId).map((row) => row.status),
              previous.reports.some((row) => row.sampleId === sampleId)
            )
          ) {
            return previous;
          }
          const sample = previous.samples.find((row) => row.id === sampleId);
          const client = previous.clients.find((row) => row.id === clientId);
          const project = previous.projects.find((row) => row.id === projectId);
          const draft: LabState = {
            ...previous,
            samples: previous.samples.map((row) => (row.id === sampleId ? { ...row, clientId, projectId } : row)),
            tests: previous.tests.map((row) => (row.sampleId === sampleId ? { ...row, clientId, projectId } : row)),
            reports: previous.reports.map((row) => (row.sampleId === sampleId ? { ...row, clientId, projectId } : row)),
            auditLog: [...previous.auditLog],
            notifications: [...previous.notifications]
          };
          addAudit(
            draft,
            "sample_client_assigned",
            "sample",
            sampleId,
            `${sample?.sampleCode ?? "Sample"} assigned to ${client?.clientCode ?? "client code"}${project?.projectName ? ` / ${project.projectName}` : ""}.`
          );
          return draft;
        });
      },
      assignSampleTechnician(sampleId, technicianId) {
        setState((previous) => {
          if (!canReviewTests(currentRole)) return previous;
          const sample = previous.samples.find((row) => row.id === sampleId);
          const technician = previous.users.find((row) => row.id === technicianId);
          if (!sample || !technician) return previous;
          const draft: LabState = {
            ...previous,
            samples: previous.samples.map((row) => (row.id === sampleId ? { ...row, assignedTechnician: technicianId } : row)),
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "sample_technician_assigned",
            "sample",
            sampleId,
            `${sample.sampleCode} assigned to ${technician.fullName} to carry out testing.`
          );
          return draft;
        });
      },
      /**
       * Record what a sand or gravel sample is actually called.
       *
       * The fraction, because the particle size is read off the grading and so
       * cannot be asked at registration; and the origin, because everything in
       * the register from before that question existed has none, and a backlog
       * of sands reported as a bare "Rërë / Sand" is exactly what this is for.
       *
       * The gate is not the sample lock. Registration data is frozen once a
       * report exists, and rightly - but the name is the one part of a sand's
       * description the laboratory may still be learning, and the samples that
       * most need naming are the ones already reported. So the window follows
       * how far the certificate has travelled instead: open to whoever runs the
       * test until a report exists, to whoever signs it until one is sent, and
       * to the Managing Director alone after that, since by then the client
       * holds a copy of the old name and it has to be re-issued.
       *
       * Results first, always: the size is a conclusion, so there is nothing to
       * conclude it from until a worksheet has been saved.
       *
       * It rewrites sampleDescription, which is how all nine aggregate reports
       * print the sample. That description is machine-built for sand and gravel,
       * so there is nothing hand-typed to lose. The stored PDF of an existing
       * report is NOT rewritten - it is a file, taken at the time - so the card
       * that calls this says to regenerate it.
       */
      setAggregateNaming(sampleId, naming) {
        setState((previous) => {
          const sample = previous.samples.find((row) => row.id === sampleId);
          if (!sample) return previous;
          const kind = aggregateSubtypeKind(sample.sampleType);
          if (!kind) return previous;
          const linkedReports = previous.reports.filter((row) => row.sampleId === sampleId);
          const stage = aggregateNamingStage(linkedReports.map((row) => row.reportStatus));
          if (!canNameAggregateSample(currentRole, stage)) return previous;
          const linkedTestIds = previous.tests.filter((row) => row.sampleId === sampleId).map((row) => row.id);
          if (!hasRegisteredResult(previous, linkedTestIds)) return previous;

          const origin = naming.origin === undefined ? sample.aggregateOrigin ?? "" : naming.origin.trim();
          if (origin && !AGGREGATE_ORIGINS.includes(origin)) return previous;

          // Left alone, the sample keeps the sizes and the label it has - which,
          // for the three named off the old list, is a label and no sizes.
          let minMm = sample.aggregateFractionMinMm;
          let maxMm = sample.aggregateFractionMaxMm;
          let fraction = sample.aggregateFraction ?? "";
          if (naming.fraction === null) {
            minMm = undefined;
            maxMm = undefined;
            fraction = "";
          } else if (naming.fraction) {
            if (!isValidAggregateFraction(naming.fraction.minMm, naming.fraction.maxMm)) return previous;
            minMm = naming.fraction.minMm;
            maxMm = naming.fraction.maxMm;
            fraction = formatAggregateFraction(minMm, maxMm) ?? "";
          }
          if (
            (sample.aggregateOrigin ?? "") === origin &&
            (sample.aggregateFraction ?? "") === fraction &&
            sample.aggregateFractionMinMm === minMm &&
            sample.aggregateFractionMaxMm === maxMm
          ) {
            return previous;
          }

          const description = aggregateSampleDescription(sample.sampleType, origin || undefined, fraction || undefined);
          const draft: LabState = {
            ...previous,
            samples: previous.samples.map((row) =>
              row.id === sampleId
                ? {
                    ...row,
                    aggregateOrigin: origin || undefined,
                    aggregateFraction: fraction || undefined,
                    aggregateFractionMinMm: minMm,
                    aggregateFractionMaxMm: maxMm,
                    sampleDescription: description
                  }
                : row
            ),
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "sample_aggregate_named",
            "sample",
            sampleId,
            `${sample.sampleCode} named from its test results as ${description}` +
              (linkedReports.length
                ? `; ${linkedReports.length} report${linkedReports.length === 1 ? "" : "s"} already drafted on this sample now print the new name and their stored PDFs need regenerating.`
                : ".")
          );
          return draft;
        });
      },
      updateSample(sampleId, input) {
        setState((previous) => {
          if (!canEditSampleAfterRegistration(currentUser?.email)) return previous;
          const sample = previous.samples.find((row) => row.id === sampleId);
          if (!sample) return previous;
          // Once signed-off work depends on this sample, its data is frozen -
          // changing it requires an explicit re-write (rewriteSample) that first
          // voids the approvals. Defense in depth behind the UI lock.
          if (
            isSampleLocked(
              previous.tests.filter((row) => row.sampleId === sampleId).map((row) => row.status),
              previous.reports.some((row) => row.sampleId === sampleId)
            )
          ) {
            return previous;
          }
          const normalizedDeliveredBy = input.deliveredBy?.trim() || undefined;
          const normalizedCollectedBy = input.collectedBy?.trim() || undefined;
          const normalizedConcretingDate = input.concretingDate?.trim() || undefined;
          const normalizedAssignedTechnician = input.assignedTechnician?.trim() || undefined;
          const normalizedNotes = input.notes?.trim() || undefined;
          const linkedTests = previous.tests.filter((row) => row.sampleId === sampleId);

          // Moving the test date used to move only the sample's own copy of it.
          // The schedule kept the age and the date it was booked for, the
          // linked tests kept theirs, and the report stayed due a day after a
          // test that no longer happened then — which is how a cube cast on 12
          // September and received on 27 October ended up tested on the 28th
          // with its report due on the 11th, seventeen days before the test.
          //
          // The age is whatever the dates make it. A cube that waits six weeks
          // is tested at 46 days and the certificate should say 46, not 28.
          const existingSchedules = sample.testSchedules ?? [];
          // Only one schedule can be edited from the sample page; with several,
          // each test keeps the date of the group it belongs to.
          const syncsDates = existingSchedules.length <= 1 && Boolean(input.requiredTestDate);
          const nextMaturity = maturityDays(normalizedConcretingDate, input.requiredTestDate);
          const safeReportDueDate =
            input.reportDueDate && input.requiredTestDate && input.reportDueDate < input.requiredTestDate
              ? reportDueFor(input.requiredTestDate) || input.reportDueDate
              : input.reportDueDate;
          const nextSchedules =
            syncsDates && existingSchedules.length === 1
              ? [
                  {
                    ...existingSchedules[0],
                    concretingDate: normalizedConcretingDate ?? existingSchedules[0].concretingDate,
                    ageDays: nextMaturity ?? existingSchedules[0].ageDays,
                    requiredTestDate: input.requiredTestDate,
                    reportDueDate: safeReportDueDate
                  }
                ]
              : existingSchedules;

          const draft: LabState = {
            ...previous,
            samples: previous.samples.map((row) =>
              row.id === sampleId
                ? {
                    ...row,
                    clientId: input.clientId,
                    projectId: input.projectId,
                    sampleType: input.sampleType,
                    sampleDescription: input.sampleDescription,
                    quantity: input.quantity,
                    dateReceived: input.dateReceived,
                    timeReceived: input.timeReceived,
                    collectionMethod: input.collectionMethod,
                    deliveredBy: normalizedDeliveredBy,
                    collectedBy: normalizedCollectedBy,
                    concretingDate: normalizedConcretingDate,
                    requestedTestType: input.requestedTestType,
                    standard: input.standard,
                    requiredTestDate: input.requiredTestDate,
                    reportDueDate: safeReportDueDate,
                    testSchedules: nextSchedules,
                    assignedTechnician: normalizedAssignedTechnician,
                    notes: normalizedNotes
                  }
                : row
            ),
            // A test whose data entry hasn't started yet (Pending/Scheduled) is safe to
            // retarget at the corrected test type - nothing would be orphaned. A test
            // already In Progress or beyond keeps its original testType so any data
            // already entered under the old assumption stays reachable.
            tests: previous.tests.map((row) =>
              row.sampleId === sampleId
                ? {
                    ...row,
                    clientId: input.clientId,
                    projectId: input.projectId,
                    standard: sample.additionalTests?.length ? row.standard : input.standard,
                    // Retargeting only makes sense while the sample asks for one
                    // test. With several on the same material, every untouched
                    // test would be rewritten to the first one — which would
                    // quietly turn a sand's Los Angeles and sand equivalent into
                    // two more granulometries.
                    testType:
                      !sample.additionalTests?.length && ["Pending", "Scheduled"].includes(row.status)
                        ? input.requestedTestType
                        : row.testType,
                    // The date is a booking, not a result: a test already under
                    // way still needs to be done on the day the sample now says.
                    requiredTestDate: syncsDates ? input.requiredTestDate : row.requiredTestDate,
                    dueDate: syncsDates && safeReportDueDate ? safeReportDueDate : row.dueDate,
                    scheduledAgeDays: syncsDates && nextMaturity !== undefined ? nextMaturity : row.scheduledAgeDays,
                    concretingDate: syncsDates ? normalizedConcretingDate ?? row.concretingDate : row.concretingDate,
                    assignedTechnician: normalizedAssignedTechnician || row.assignedTechnician
                  }
                : row
            ),
            reports: previous.reports.map((row) =>
              row.sampleId === sampleId ? { ...row, clientId: input.clientId, projectId: input.projectId } : row
            ),
            auditLog: [...previous.auditLog]
          };
          const retargeted = linkedTests.filter((row) => ["Pending", "Scheduled"].includes(row.status));
          const heldBack = linkedTests.filter((row) => !["Pending", "Scheduled"].includes(row.status));
          addAudit(
            draft,
            "sample_updated",
            "sample",
            sampleId,
            `Sample ${sample.sampleCode} details updated after registration.` +
              (retargeted.length ? ` ${retargeted.length} linked test${retargeted.length === 1 ? "" : "s"} retargeted to "${input.requestedTestType}".` : "") +
              (heldBack.length ? ` ${heldBack.length} linked test${heldBack.length === 1 ? "" : "s"} already in progress kept its original test type - review manually.` : "")
          );
          return draft;
        });
      },
      /**
       * The booked ages, corrected.
       *
       * A technician registering a delivery types the ages its cubes are to be
       * crushed at, and types 7 where the client asked for 14. Nothing after
       * that notices: the test is created for the wrong day, it comes up on the
       * wrong day's work list, and the certificate would carry the wrong age.
       * The sample edit form could not fix it either - with more than one group
       * it leaves every date alone, because one date cannot stand for three.
       *
       * So the groups are edited as groups. Each row keeps its own casting date
       * and age, and the test date and the report deadline are recomputed from
       * the two rather than typed, which is what kept them consistent at
       * registration.
       */
      setTestSchedules(sampleId, rows) {
        setState((previous) => {
          if (!canEditSampleAfterRegistration(currentUser?.email)) return previous;
          const sample = previous.samples.find((row) => row.id === sampleId);
          const existing = sample?.testSchedules ?? [];
          if (!sample || !existing.length || rows.length !== existing.length) return previous;
          const linkedTests = previous.tests.filter((row) => row.sampleId === sampleId);
          if (
            isSampleLocked(
              linkedTests.map((row) => row.status),
              previous.reports.some((row) => row.sampleId === sampleId)
            )
          ) {
            return previous;
          }

          // Cubes already crushed, or being crushed, are not a booking any more.
          const started = (ageDays: number) =>
            linkedTests.some(
              (row) => row.scheduledAgeDays === ageDays && !["Pending", "Scheduled"].includes(row.status)
            );

          // The arithmetic, and the two edits it refuses, are in lib/test-schedule.
          const nextSchedules = correctTestSchedules(existing, rows, started);
          if (!nextSchedules) return previous;

          const draft: LabState = {
            ...previous,
            samples: previous.samples.map((row) =>
              row.id === sampleId
                ? {
                    ...row,
                    testSchedules: nextSchedules,
                    // The sample's own two dates are the first group's, which is
                    // how registration writes them.
                    requiredTestDate: nextSchedules[0]?.requiredTestDate || row.requiredTestDate,
                    reportDueDate: nextSchedules[0]?.reportDueDate || row.reportDueDate
                  }
                : row
            ),
            tests: previous.tests.map((test) => {
              if (test.sampleId !== sampleId || !["Pending", "Scheduled"].includes(test.status)) return test;
              const moved = movedScheduleFor(existing, nextSchedules, test.scheduledAgeDays);
              if (!moved) return test;
              return {
                ...test,
                // "... - 7 ditë" is written into the test's name at acceptance
                // and read from there by the worksheet and the certificate.
                testType: retargetedTestType(test.testType, moved.ageDays),
                cubeCount: moved.cubeCount,
                scheduledAgeDays: moved.ageDays,
                concretingDate: moved.concretingDate || test.concretingDate,
                requiredTestDate: moved.requiredTestDate,
                dueDate: moved.reportDueDate,
                notes: `${moved.cubeCount} mostra të planifikuara në ${moved.ageDays} ditë${
                  moved.concretingDate ? ` nga betonimi i datës ${moved.concretingDate}` : ""
                }.`
              };
            }),
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "sample_updated",
            "sample",
            sampleId,
            `Sample ${sample.sampleCode} testing plan corrected: ` +
              nextSchedules
                .map((row, index) =>
                  row === existing[index]
                    ? undefined
                    : `${existing[index].cubeCount} cubes at ${existing[index].ageDays} days (${existing[index].requiredTestDate}) ` +
                      `-> ${row.cubeCount} at ${row.ageDays} days (${row.requiredTestDate})`
                )
                .filter(Boolean)
                .join("; ")
          );
          return draft;
        });
      },
      rewriteSample(sampleId) {
        setState((previous) => {
          if (!canRewriteSample(currentUser?.email)) return previous;
          const sample = previous.samples.find((row) => row.id === sampleId);
          if (!sample) return previous;
          const linkedTests = previous.tests.filter((row) => row.sampleId === sampleId);
          const linkedReports = previous.reports.filter((row) => row.sampleId === sampleId);
          // Nothing signed off yet - the sample is still freely editable, so there
          // is nothing to rewind.
          if (!isSampleLocked(linkedTests.map((row) => row.status), linkedReports.length > 0)) return previous;
          const linkedReportIds = new Set(linkedReports.map((row) => row.id));
          const draft: LabState = {
            ...previous,
            // Rewind every linked test to the start so the worksheet reopens and a
            // subsequent sample edit can retarget test types again.
            tests: previous.tests.map((row) =>
              row.sampleId === sampleId
                ? { ...row, status: "Pending", completedAt: undefined, completedBy: undefined }
                : row
            ),
            // Void the sample's reports. The PDFs stay in storage and the report
            // numbers are preserved in the audit entry below for traceability.
            reports: previous.reports.filter((row) => row.sampleId !== sampleId),
            notifications: previous.notifications.filter((notification) =>
              notification.relatedReportId ? !linkedReportIds.has(notification.relatedReportId) : true
            ),
            auditLog: [...previous.auditLog]
          };
          const voided = linkedReports.map((row) => row.reportNumber).filter(Boolean).join(", ");
          addAudit(
            draft,
            "sample_rewritten",
            "sample",
            sampleId,
            `Sample ${sample.sampleCode} re-written by ${currentUser?.fullName ?? "user"}: ` +
              `${linkedTests.length} linked test${linkedTests.length === 1 ? "" : "s"} reopened for redo` +
              (voided ? `; voided report${linkedReports.length === 1 ? "" : "s"} ${voided}` : "") +
              ". All approvals cleared - the full flow must be repeated."
          );
          // Tell each assigned technician their test is back in their queue.
          Array.from(new Set(linkedTests.map((row) => row.assignedTechnician).filter((id): id is string => Boolean(id)))).forEach((technicianId) => {
            addNotification(
              draft,
              technicianId,
              "Kampioni u rishkrua / Sample re-written",
              `Kampioni ${sample.sampleCode} u rishkrua. Testet duhet të përsëriten. / Sample ${sample.sampleCode} was re-written; its tests must be redone.`,
              linkedTests.find((row) => row.assignedTechnician === technicianId)?.id
            );
          });
          return draft;
        });
      },
      acceptSample(sampleId) {
        setState((previous) => {
          if (!canReviewTests(currentRole)) return previous;
          const sample = previous.samples.find((row) => row.id === sampleId);
          if (!sample || !sample.clientId || !sample.projectId || !sample.assignedTechnician) return previous;
          const existingTests = previous.tests.filter((test) => test.sampleId === sampleId);
          if (existingTests.length) {
            return withDerivedSampleStatuses(previous);
          }
          const schedules =
            sample.testSchedules && sample.testSchedules.length > 0
              ? sample.testSchedules
              : [
                  {
                    cubeCount: sample.quantity,
                    ageDays: 0,
                    concretingDate: sample.concretingDate,
                    requiredTestDate: sample.requiredTestDate,
                    reportDueDate: sample.reportDueDate
                  }
                ];
          // Everything asked for on this material: the test it was registered
          // under, then any others added beside it. A cube sample has one and
          // several schedules; a sand sample has several and one schedule.
          const requestedTests: RequestedTest[] = [
            { testName: sample.requestedTestType, standard: sample.standard },
            ...(sample.additionalTests ?? [])
          ];
          const bookings = requestedTests.flatMap((requested) => schedules.map((schedule) => ({ requested, schedule })));
          const tests: LabTest[] = bookings.map(({ requested, schedule }, index) => ({
            id: crypto.randomUUID(),
            testCode: nextNumber("TEST", previous.tests.map((row) => row.testCode), index),
            sampleId,
            clientId: sample.clientId,
            projectId: sample.projectId,
            testType: schedules.length > 1 && schedule.ageDays ? `${requested.testName} - ${schedule.ageDays} ditë` : requested.testName,
            standard: requested.standard,
            assignedTechnician: sample.assignedTechnician || sample.createdBy || currentUserId,
            cubeCount: schedule.cubeCount,
            scheduledAgeDays: schedule.ageDays,
            concretingDate: schedule.concretingDate || sample.concretingDate,
            requiredTestDate: schedule.requiredTestDate,
            dueDate: schedule.reportDueDate,
            status: "Pending",
            priority: "Normal",
            notes: schedule.ageDays
              ? `${schedule.cubeCount} mostra të planifikuara në ${schedule.ageDays} ditë${schedule.concretingDate ? ` nga betonimi i datës ${schedule.concretingDate}` : ""}.`
              : `${schedule.cubeCount} mostra të planifikuara${schedule.concretingDate ? ` nga betonimi i datës ${schedule.concretingDate}` : ""}.`,
            createdAt: new Date().toISOString()
          }));
          const draft: LabState = {
            ...previous,
            samples: previous.samples,
            tests: [...tests, ...previous.tests],
            auditLog: [...previous.auditLog],
            notifications: [...previous.notifications]
          };
          addAudit(draft, "sample_accepted", "sample", sampleId, `Sample ${sample.sampleCode} accepted and ${tests.length} test batch${tests.length === 1 ? "" : "es"} created.`);
          return withDerivedSampleStatuses(draft);
        });
      },
      createSample(input) {
        const sampleId = crypto.randomUUID();
        const schedules =
          input.schedules.length > 0
            ? input.schedules
            : [
                {
                  cubeCount: input.quantity,
                  ageDays: 0,
                  concretingDate: input.concretingDate,
                  requiredTestDate: input.requiredTestDate,
                  reportDueDate: input.reportDueDate
                }
              ];
        setState((previous) => {
          // Compute the code from the LIVE state inside the updater, not from a
          // render-time snapshot - otherwise several quick registrations (or one
          // made just after another device's sample merged in) all read the same
          // stale list and collide, which is what duplicated 09-028.
          const sampleCode = nextSampleCodeFor(input.sampleType, input.dateReceived, previous.samples);
          const sample: Sample = {
            id: sampleId,
            sampleCode,
            clientId: input.clientId,
            projectId: input.projectId,
            sampleType: input.sampleType,
            sampleDescription: input.sampleDescription,
            aggregateOrigin: input.aggregateOrigin,
            aggregateFraction: input.aggregateFraction,
            quantity: input.quantity,
            dateReceived: input.dateReceived,
            timeReceived: input.timeReceived,
            collectionMethod: input.collectionMethod,
            deliveredBy: input.deliveredBy,
            collectedBy: input.collectedBy,
            concretingDate: input.concretingDate,
            requestedTestType: input.requestedTestType,
            standard: input.standard,
            additionalTests: input.additionalTests?.length ? input.additionalTests : undefined,
            requiredTestDate: input.requiredTestDate,
            reportDueDate: input.reportDueDate,
            status: "Registered",
            assignedTechnician: input.assignedTechnician,
            testSchedules: schedules,
            notes: input.notes,
            createdBy: currentUserId,
            createdAt: new Date().toISOString()
          };
          const draft: LabState = {
            ...previous,
            samples: [sample, ...previous.samples],
            auditLog: [...previous.auditLog],
            notifications: [...previous.notifications]
          };
          addAudit(draft, "sample_created", "sample", sampleId, `Sample ${sampleCode} registered and waiting for Chief of Lab acceptance.`);
          return draft;
        });
        return sampleId;
      },
      saveConcreteTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens
            .filter((row) => row.maximumLoadKn || row.weightKg)
            .map((row) => {
              const loadedAreaMm2 = calculateArea(row.lengthMm, row.widthMm);
              return {
                ...row,
                // The cube's link to its lorry is the plate text itself, so it is
                // raised with the list - otherwise the two stop matching.
                truckPlate: row.truckPlate ? plateCase(row.truckPlate) : row.truckPlate,
                loadedAreaMm2,
                compressiveStrengthMpa: calculateCompressiveStrength(row.maximumLoadKn, loadedAreaMm2)
              };
            });
          const firstSpecimen = specimens[0];
          const loadedAreaMm2 = firstSpecimen?.loadedAreaMm2 ?? calculateArea(input.cubeLength, input.cubeWidth);
          // Three boxes are offered before anyone types; empty ones are not
          // trucks and must not become blank rows in the record. Raised to
          // capitals here as well as in the box, so a plate that arrives from
          // anywhere else is stored the way the certificate prints it.
          const truckPlates = (input.truckPlates ?? []).map((plate) => plateCase(plate.trim())).filter(Boolean);
          const concreteTest: ConcreteCompressiveTest = {
            id: previous.concreteTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            cubeLength: firstSpecimen?.lengthMm ?? input.cubeLength,
            cubeWidth: firstSpecimen?.widthMm ?? input.cubeWidth,
            cubeHeight: firstSpecimen?.heightMm ?? input.cubeHeight,
            weight: firstSpecimen?.weightKg ?? input.weight,
            maximumLoadKn: firstSpecimen?.maximumLoadKn ?? input.maximumLoadKn,
            failureType: firstSpecimen?.visualInspection ?? input.failureType,
            ageDays: calculateAgeDays(input.castingDate, input.testDate),
            loadedAreaMm2,
            compressiveStrengthMpa: firstSpecimen?.compressiveStrengthMpa ?? calculateCompressiveStrength(input.maximumLoadKn, loadedAreaMm2),
            truckPlates,
            specimens,
            createdAt: new Date().toISOString()
          };
          const existing = previous.concreteTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            concreteTests: existing
              ? previous.concreteTests.map((row) => (row.testId === testId ? concreteTest : row))
              : [concreteTest, ...previous.concreteTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Concrete compressive strength data saved.");
          return draft;
        });
      },
      saveConcreteWaterPenetrationTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens.filter((row) => row.specimenCode || row.maxPenetrationMm || row.lengthMm || row.widthMm || row.heightMm);
          const waterTest: ConcreteWaterPenetrationTest = {
            id: previous.concreteWaterPenetrationTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            specimens,
            averagePenetrationMm: averageNumbers(specimens.map((row) => row.maxPenetrationMm), 1),
            createdAt: new Date().toISOString()
          };
          const existing = previous.concreteWaterPenetrationTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            concreteWaterPenetrationTests: existing
              ? previous.concreteWaterPenetrationTests.map((row) => (row.testId === testId ? waterTest : row))
              : [waterTest, ...previous.concreteWaterPenetrationTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Concrete water penetration data saved.");
          return draft;
        });
      },
      saveConcreteFlexuralTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens
            .filter((row) => row.specimenCode || row.maximumLoadKn || row.weightKg)
            .map((row) => {
              const volumeM3 = calculateSpecimenVolumeM3(row.lengthMm, row.widthMm, row.thicknessMm);
              return {
                ...row,
                volumeM3,
                apparentDensityKgM3: calculateApparentDensityKgM3(row.weightKg, volumeM3),
                flexuralStrengthMpa: calculateFlexuralStrengthMpa(row.maximumLoadKn, row.spanMm, row.widthMm, row.thicknessMm)
              };
            });
          const flexuralTest: ConcreteFlexuralTest = {
            id: previous.concreteFlexuralTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            specimens,
            averageFlexuralStrengthMpa: averageNumbers(specimens.map((row) => row.flexuralStrengthMpa), 2),
            createdAt: new Date().toISOString()
          };
          const existing = previous.concreteFlexuralTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            concreteFlexuralTests: existing
              ? previous.concreteFlexuralTests.map((row) => (row.testId === testId ? flexuralTest : row))
              : [flexuralTest, ...previous.concreteFlexuralTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Concrete flexural strength data saved.");
          return draft;
        });
      },
      saveConcreteDensityTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens
            .filter((row) => row.specimenCode || row.massKg || row.volumeM3 || row.airMassKg || row.waterMassKg || row.dryMassKg)
            .map((row) => {
              const calculatedVolume = row.volumeM3 || calculateIrregularVolumeM3(row.airMassKg ?? 0, row.waterMassKg ?? 0, row.waterDensityKgM3 ?? 998);
              const mass = row.dryMassKg || row.massKg;
              return {
                ...row,
                volumeM3: calculatedVolume,
                densityKgM3: calculateConcreteDensityKgM3(mass, calculatedVolume)
              };
            });
          const densityTest: ConcreteDensityTest = {
            id: previous.concreteDensityTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            specimens,
            averageDensityKgM3: averageNumbers(specimens.map((row) => row.densityKgM3), 0),
            createdAt: new Date().toISOString()
          };
          const existing = previous.concreteDensityTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            concreteDensityTests: existing
              ? previous.concreteDensityTests.map((row) => (row.testId === testId ? densityTest : row))
              : [densityTest, ...previous.concreteDensityTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Concrete density data saved.");
          return draft;
        });
      },
      saveConcreteIndirectTensileTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens
            .filter((row) => row.specimenCode || row.maximumLoadN || row.contactLengthMm || row.crossSectionMm)
            .map((row) => ({
              ...row,
              tensileStrengthMpa: calculateIndirectTensileStrengthMpa(row.maximumLoadN, row.contactLengthMm, row.crossSectionMm)
            }));
          const tensileTest: ConcreteIndirectTensileTest = {
            id: previous.concreteIndirectTensileTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            specimens,
            averageTensileStrengthMpa: averageNumbers(specimens.map((row) => row.tensileStrengthMpa), 2),
            createdAt: new Date().toISOString()
          };
          const existing = previous.concreteIndirectTensileTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            concreteIndirectTensileTests: existing
              ? previous.concreteIndirectTensileTests.map((row) => (row.testId === testId ? tensileTest : row))
              : [tensileTest, ...previous.concreteIndirectTensileTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Concrete indirect tensile data saved.");
          return draft;
        });
      },
      saveConcreteCoreTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens
            .filter((row) => row.specimenCode || row.diameterMm || row.heightMm || row.weightKg || row.loadKn)
            .map((row) => ({
              ...row,
              ...calculateConcreteCoreResults(row)
            }));
          const ratioTypes = new Set(specimens.map((row) => row.ratioType));
          const coreTest: ConcreteCoreTest = {
            id: previous.concreteCoreTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            specimens,
            averageDiameterCm: averageNumbers(specimens.map((row) => row.diameterCm), 1),
            averageHeightCm: averageNumbers(specimens.map((row) => row.heightCm), 1),
            averageWeightKg: averageNumbers(specimens.map((row) => row.weightKg), 3),
            averageDensityKgM3: averageNumbers(specimens.map((row) => row.densityKgM3), 0),
            averageContactAreaCm2: averageNumbers(specimens.map((row) => row.contactAreaCm2), 1),
            averageLoadKn: averageNumbers(specimens.map((row) => row.loadKn), 1),
            averageCylindricalStrengthMpa: averageNumbers(specimens.map((row) => row.cylindricalStrengthMpa), 1),
            averageCubicStrengthMpa: averageNumbers(specimens.map((row) => row.cubicStrengthMpa), 1),
            reportRatioType: ratioTypes.size > 1 ? "Mixed" : specimens[0]?.ratioType ?? "1:1",
            createdAt: new Date().toISOString()
          };
          const existing = previous.concreteCoreTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            concreteCoreTests: existing
              ? previous.concreteCoreTests.map((row) => (row.testId === testId ? coreTest : row))
              : [coreTest, ...previous.concreteCoreTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Concrete core compressive strength data saved.");
          return draft;
        });
      },
      saveAsphaltTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const bitumen = calculateAsphaltBitumen(input.bitumen);
          const granulometry = calculateAggregateGradation(
            input.granulometry.filter((row) => row.sieveSizeMm || row.retainedMassG),
            bitumen.aggregateMassG || input.granulometry.reduce((sum, row) => sum + (row.retainedMassG || 0), 0)
          );
          const marshallDensity = input.marshallDensity
            .filter((row) => row.specimenNo || row.airMassG || row.waterMassG || row.ssdMassG)
            .map((row) => ({ ...row, ...calculateAsphaltMarshallDensity(row) }));
          const maximumDensity = input.maximumDensity
            .filter((row) => row.specimenNo || row.conglomerateMassG || row.pycnometerMassG || row.pycnometerWaterMassG || row.pycnometerSampleWaterMassG)
            .map((row) => ({ ...row, maximumDensityGcm3: calculateAsphaltMaximumDensity(row) }));
          const marshallStability = input.marshallStability
            .filter((row) => row.specimenNo || row.heightMm || row.measuredStabilityKn || row.flowMm)
            .map((row) => {
              const correctionCoefficient = calculateMarshallCorrectionCoefficient(row.heightMm);
              const correctedStabilityKn = round(row.measuredStabilityKn * correctionCoefficient, 2);
              return {
                ...row,
                correctionCoefficient,
                correctedStabilityKn,
                marshallQuotientKnMm: row.flowMm ? round(correctedStabilityKn / row.flowMm, 2) : 0
              };
            });
          const compaction = input.compaction
            .filter((row) => row.specimenAirMassG || row.specimenParaffinAirMassG || row.specimenParaffinWaterMassG)
            .map((row) => ({ ...row, ...calculateAsphaltCompaction(row) }));
          const averageBulkDensityGcm3 = averageNumbers(marshallDensity.map((row) => row.bulkDensityGcm3), 3);
          const averageMaximumDensityGcm3 = averageNumbers(maximumDensity.map((row) => row.maximumDensityGcm3), 3);
          const asphaltTest: AsphaltTest = {
            id: previous.asphaltTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            bitumen,
            granulometry,
            marshallDensity,
            maximumDensity,
            marshallStability,
            compaction,
            summaries: {
              sampleMassBeforeExtractionG: bitumen.conglomerateMassG,
              finalPassingPercent: granulometry.at(-1)?.cumulativePassingPercent ?? 0,
              averageBulkDensityGcm3,
              averageMaximumDensityGcm3,
              airVoidsPercent: calculateAsphaltAirVoids(averageMaximumDensityGcm3, averageBulkDensityGcm3),
              averageCorrectedStabilityKn: averageNumbers(marshallStability.map((row) => row.correctedStabilityKn), 2),
              averageFlowMm: averageNumbers(marshallStability.map((row) => row.flowMm), 2),
              averageMarshallQuotientKnMm: averageNumbers(marshallStability.map((row) => row.marshallQuotientKnMm), 2)
            },
            createdAt: new Date().toISOString()
          };
          const existing = previous.asphaltTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            asphaltTests: existing
              ? previous.asphaltTests.map((row) => (row.testId === testId ? asphaltTest : row))
              : [asphaltTest, ...previous.asphaltTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Asphalt physical-mechanical worksheet data saved.");
          return draft;
        });
      },
      saveAsphaltJobMixTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const fractions = input.fractions.filter((row) => row.name.trim() || row.proportionPercent);
          const dosages = input.dosages
            .filter((dosage) => dosage.bitumenPercent > 0)
            .map((dosage) => {
              const { bitumenMassG, aggregateMassG } = calculateJobMixDosageMasses(input.specimenMassG, dosage.bitumenPercent);
              const marshallDensity = dosage.marshallDensity
                .filter((row) => row.airMassG || row.waterMassG || row.ssdMassG)
                .map((row) => ({ ...row, ...calculateAsphaltMarshallDensity(row) }));
              const maximumDensity = dosage.maximumDensity
                .filter((row) => row.conglomerateMassG || row.pycnometerMassG || row.pycnometerWaterMassG || row.pycnometerSampleWaterMassG)
                .map((row) => ({ ...row, maximumDensityGcm3: calculateAsphaltMaximumDensity(row) }));
              const marshallStability = dosage.marshallStability
                .filter((row) => row.heightMm || row.measuredStabilityKn || row.flowMm)
                .map((row) => {
                  const correctionCoefficient = calculateMarshallCorrectionCoefficient(row.heightMm);
                  const correctedStabilityKn = round(row.measuredStabilityKn * correctionCoefficient, 2);
                  return {
                    ...row,
                    correctionCoefficient,
                    correctedStabilityKn,
                    marshallQuotientKnMm: row.flowMm ? round(correctedStabilityKn / row.flowMm, 2) : 0
                  };
                });
              const averageBulkDensityGcm3 = averageNumbers(marshallDensity.map((row) => row.bulkDensityGcm3), 3);
              const averageMaximumDensityGcm3 = averageNumbers(maximumDensity.map((row) => row.maximumDensityGcm3), 3);
              const airVoidsPercent = calculateAsphaltAirVoids(averageMaximumDensityGcm3, averageBulkDensityGcm3);
              return {
                bitumenPercent: dosage.bitumenPercent,
                bitumenMassG,
                aggregateMassG,
                fractionMassesG: calculateJobMixFractionMasses(aggregateMassG, fractions),
                marshallDensity,
                maximumDensity,
                marshallStability,
                averageBulkDensityGcm3,
                averageMaximumDensityGcm3,
                airVoidsPercent,
                averageCorrectedStabilityKn: averageNumbers(marshallStability.map((row) => row.correctedStabilityKn), 2),
                averageFlowMm: averageNumbers(marshallStability.map((row) => row.flowMm), 2),
                averageMarshallQuotientKnMm: averageNumbers(marshallStability.map((row) => row.marshallQuotientKnMm), 2),
                vmaPercent: calculateJobMixVma(airVoidsPercent, dosage.bitumenPercent, averageBulkDensityGcm3, input.bitumenDensityGcm3)
              };
            });
          const jobMix: AsphaltJobMixTest = {
            id: previous.asphaltJobMixTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            fractions,
            dosages,
            createdAt: new Date().toISOString()
          };
          const existing = previous.asphaltJobMixTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            asphaltJobMixTests: existing
              ? previous.asphaltJobMixTests.map((row) => (row.testId === testId ? jobMix : row))
              : [jobMix, ...previous.asphaltJobMixTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Asphalt job mix formulation data saved.");
          return draft;
        });
      },
      saveThermalInsulationTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          // A board is kept when something was measured on it; its code alone
          // is a default the form fills in and not evidence of a delivery.
          const specimens = input.specimens
            .filter((row) => row.lengthMm || row.widthMm || row.thicknessMm || row.massKg)
            .map((row) => {
              const volumeM3 = calculateThermalVolumeM3(row.lengthMm, row.widthMm, row.thicknessMm);
              return {
                ...row,
                volumeM3,
                apparentDensityKgM3: calculateThermalApparentDensityKgM3(row.massKg, volumeM3)
              };
            });
          const subSpecimens = input.subSpecimens
            .filter((row) => row.massAfterImmersionKg || row.maximumForceN || row.forceAtTenPercentN)
            .map((row) => ({
              ...row,
              waterAbsorptionKgM2: calculateThermalAbsorptionKgM2(row.massBeforeImmersionKg, row.massAfterImmersionKg, row.absorptionLengthMm, row.absorptionWidthMm),
              deformationPercent: calculateCompressionDeformationPercent(row.displacementMm, row.initialThicknessMm),
              compressiveStressKpa: calculateCompressionStressKpa(row.maximumForceN, row.compressionLengthMm, row.compressionWidthMm),
              compressiveStressAtTenPercentKpa: calculateCompressionStressKpa(row.forceAtTenPercentN, row.compressionLengthMm, row.compressionWidthMm)
            }));
          const thermalTest: ThermalInsulationTest = {
            id: previous.thermalInsulationTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            surfaceTreatment: input.surfaceTreatment,
            productType: input.productType,
            deliveredForm: input.deliveredForm,
            defects: input.defects,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            specimens,
            subSpecimens,
            // Stored so the record describes itself, but nothing displays this
            // copy: every screen works the averages out from the readings, so a
            // certificate saved under an older rule is not left printing it.
            // See thermalAverages in lib/thermal-insulation.ts.
            averages: thermalAverages({ specimens, subSpecimens }),
            createdAt: new Date().toISOString()
          };
          const existing = previous.thermalInsulationTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            thermalInsulationTests: existing
              ? previous.thermalInsulationTests.map((row) => (row.testId === testId ? thermalTest : row))
              : [thermalTest, ...previous.thermalInsulationTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Thermal insulation physical-mechanical data saved.");
          return draft;
        });
      },
      saveCementConsistencyTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const cementTest: CementConsistencyTest = {
            id: previous.cementConsistencyTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            consistency: {
              ...input.consistency,
              waterDemandPercent: calculateWaterDemandPercent(input.consistency.waterMassG, input.consistency.cementMassG)
            },
            setting: {
              ...input.setting,
              initialSettingMinutes: calculateMinutesBetweenTimes(input.setting.startTime, input.setting.initialSettingTime),
              finalSettingMinutes: calculateMinutesBetweenTimes(input.setting.startTime, input.setting.finalSettingTime)
            },
            expansion: {
              ...input.expansion,
              expansionMm: calculateExpansionMm(input.expansion.readingAfter24hMm, input.expansion.readingAtAmbientMm)
            },
            createdAt: new Date().toISOString()
          };
          const existing = previous.cementConsistencyTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            cementConsistencyTests: existing
              ? previous.cementConsistencyTests.map((row) => (row.testId === testId ? cementTest : row))
              : [cementTest, ...previous.cementConsistencyTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Cement consistency, setting time, and expansion data saved.");
          return draft;
        });
      },
      saveCementStrengthTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens
            .filter((row) => row.loadKn || row.testDate)
            .map((row) => ({
              ...row,
              strengthMpa: calculateCementStrengthMpa(row.loadKn, row.surfaceAreaMm2)
            }));
          const averageFor = (testType: "Flexural" | "Compressive", ageDays: number, decimals: number) =>
            averageNumbers(specimens.filter((row) => row.testType === testType && row.ageDays === ageDays).map((row) => row.strengthMpa), decimals);
          const cementTest: CementStrengthTest = {
            id: previous.cementStrengthTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            castingDate: input.castingDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            specimens,
            averages: {
              flexural2DayMpa: averageFor("Flexural", 2, 2),
              flexural7DayMpa: averageFor("Flexural", 7, 2),
              flexural28DayMpa: averageFor("Flexural", 28, 2),
              compressive2DayMpa: averageFor("Compressive", 2, 1),
              compressive7DayMpa: averageFor("Compressive", 7, 1),
              compressive28DayMpa: averageFor("Compressive", 28, 1)
            },
            createdAt: new Date().toISOString()
          };
          const existing = previous.cementStrengthTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            cementStrengthTests: existing
              ? previous.cementStrengthTests.map((row) => (row.testId === testId ? cementTest : row))
              : [cementTest, ...previous.cementStrengthTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Cement flexural and compressive strength data saved.");
          return draft;
        });
      },
      saveCementBlaineTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const displacedMassG = input.density ? input.density.initialReadingMl - input.density.finalReadingMl : 0;
          const density = input.density
            ? {
                ...input.density,
                displacedMassG,
                cementDensityGcm3: calculateBlaineDensity(input.density.sampleMassG, input.density.waterEquivalentMassG || displacedMassG, input.density.waterDensityGcm3)
              }
            : undefined;
          const bsEnBedVolume = input.bsEn ? calculateBlaineBedVolumeCm3(input.bsEn.internalCellHeightMm, input.bsEn.plungerLengthMm, input.bsEn.cellRadiusMm) : 0;
          const bsEnDensity = density?.cementDensityGcm3 || input.bsEn?.referenceDensityGcm3 || 0;
          const bsEnConstant = input.bsEn ? calculateBlaineBsEnConstant(input.bsEn.referenceSurfaceCm2G, input.bsEn.referenceDensityGcm3, input.bsEn.porosity, input.bsEn.referenceTimeS, input.bsEn.referenceAirViscosity) : 0;
          const bsEn = input.bsEn
            ? {
                ...input.bsEn,
                bedVolumeCm3: bsEnBedVolume,
                sampleMassG: calculateBlaineSampleMassG(input.bsEn.porosity, bsEnDensity, bsEnBedVolume),
                constantK: bsEnConstant
              }
            : undefined;
          const astmBedVolume = input.astm ? calculateBlaineAstmBedVolumeCm3(input.astm.fullCellMercuryMassG, input.astm.emptyCellMercuryMassG, input.astm.mercuryDensityGcm3) : 0;
          const astmConstant = input.astm ? calculateBlaineAstmConstant(input.astm.referenceSurfaceCm2G, input.astm.referenceTimeS) : 0;
          const astm = input.astm
            ? {
                ...input.astm,
                bedVolumeCm3: astmBedVolume,
                sampleMassG: calculateBlaineSampleMassG(input.astm.porosity, input.astm.referenceDensityGcm3, astmBedVolume),
                constantK: astmConstant
              }
            : undefined;
          const cementTest: CementBlaineTest = {
            id: previous.cementBlaineTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            method: input.method,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            density,
            bsEn,
            astm,
            specificSurfaceCm2G: input.method === "ASTM"
              ? calculateBlaineAstmSurface(astmConstant, input.astm?.measuredTimeS ?? 0)
              : calculateBlaineBsEnSurface(bsEnConstant, bsEnDensity, input.bsEn?.porosity ?? 0, input.bsEn?.measuredTimeS ?? 0, input.bsEn?.airViscosity ?? 0),
            createdAt: new Date().toISOString()
          };
          const existing = previous.cementBlaineTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            cementBlaineTests: existing
              ? previous.cementBlaineTests.map((row) => (row.testId === testId ? cementTest : row))
              : [cementTest, ...previous.cementBlaineTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, `Cement Blaine ${input.method} data saved.`);
          return draft;
        });
      },
      // Physical-chemical characteristics of a concrete admixture (SL-RA-AD):
      // dry mass (EN 480-8), water reduction (EN 480-1), density (ISO 758), pH
      // (ISO 4316). Results are computed here from the duplicate runs; any run
      // left blank yields a blank result.
      saveSclerometerTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const existingRow = previous.sclerometerTests.find((row) => row.testId === testId);
          const { elements, ...shared } = input;
          const sclerometerTest: SclerometerTest = {
            id: existingRow?.id ?? crypto.randomUUID(),
            testId,
            ...shared,
            // Each element is counted and averaged on its own — one element is
            // one certificate, so its readings must not bleed into another's.
            elements: elements.map((element) => ({
              ...element,
              ...deriveSclerometerResults(element)
            })),
            createdAt: existingRow?.createdAt ?? new Date().toISOString()
          };
          const draft: LabState = {
            ...previous,
            sclerometerTests: existingRow
              ? previous.sclerometerTests.map((row) => (row.testId === testId ? sclerometerTest : row))
              : [sclerometerTest, ...previous.sclerometerTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Sclerometer (SL-RA-PJ-7.8/1.3) data saved.");
          return draft;
        });
      },
      saveStaticPlateTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const existingRow = previous.staticPlateTests.find((row) => row.testId === testId);
          const { points, ...shared } = input;
          const plateDiameterM = shared.plateDiameterM ?? 0.3;
          const staticPlateTest: StaticPlateTest = {
            id: existingRow?.id ?? crypto.randomUUID(),
            testId,
            ...shared,
            plateDiameterM,
            // Each point is its own certificate, so its loading curve and modulus
            // are derived on their own and never mix with another point's.
            points: points.map((point) => {
              const { rows, settlementLow, settlementHigh, modulusMpa } = deriveStaticPlateResults(
                { rows: point.rows, layerType: point.layerType },
                plateDiameterM
              );
              return {
                ...point,
                layer: point.layer ?? shared.layer,
                rows,
                settlementLow,
                settlementHigh,
                modulusMpa,
                uncertaintyMpa: point.uncertaintyMpa
              };
            }),
            createdAt: existingRow?.createdAt ?? new Date().toISOString()
          };
          const draft: LabState = {
            ...previous,
            staticPlateTests: existingRow
              ? previous.staticPlateTests.map((row) => (row.testId === testId ? staticPlateTest : row))
              : [staticPlateTest, ...previous.staticPlateTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Static plate (SL-RA-GJ-7.8/1.6) data saved.");
          return draft;
        });
      },
      saveDynamicPlateTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const existingRow = previous.dynamicPlateTests.find((row) => row.testId === testId);
          const { points, ...shared } = input;
          const dynamicPlateTest: DynamicPlateTest = {
            id: existingRow?.id ?? crypto.randomUUID(),
            testId,
            ...shared,
            // Each point is its own certificate, so its drops and averages are
            // derived on their own and never mix with another point's.
            points: points.map((point) => {
              const { drops, averageSettlement, averageVelocity, averageRatioMs } = deriveDynamicPlateResults({
                drops: point.drops
              });
              return {
                ...point,
                layer: point.layer ?? shared.layer,
                drops,
                averageSettlement,
                averageVelocity,
                averageRatioMs,
                modulusEvd: point.modulusEvd
              };
            }),
            createdAt: existingRow?.createdAt ?? new Date().toISOString()
          };
          const draft: LabState = {
            ...previous,
            dynamicPlateTests: existingRow
              ? previous.dynamicPlateTests.map((row) => (row.testId === testId ? dynamicPlateTest : row))
              : [dynamicPlateTest, ...previous.dynamicPlateTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Dynamic plate (SL-RA-GJ-7.8/1.7) data saved.");
          return draft;
        });
      },
      saveGeotechTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const existingRow = previous.geotechTests.find((row) => row.testId === testId);
          const { kind, data, ...common } = input;
          const now = new Date().toISOString();
          const record: GeotechTest = {
            id: existingRow?.id ?? crypto.randomUUID(),
            testId,
            kind,
            ...common,
            data,
            // Stored for the registers and the portal, which read results
            // without loading the test's calculation code; the certificate
            // derives again from data.
            results: geotechDerive({ kind, data }) as Record<string, unknown>,
            createdAt: existingRow?.createdAt ?? now,
            updatedAt: now
          };
          const draft: LabState = {
            ...previous,
            geotechTests: existingRow
              ? previous.geotechTests.map((row) => (row.testId === testId ? record : row))
              : [record, ...previous.geotechTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          const def = geotechKindDef(kind);
          addAudit(draft, "test_data_saved", "test", testId, `${def.shortName} (${def.reportCode}) data saved.`);
          return draft;
        });
      },
      saveWaterAnalysisTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;

          const density1 = { ...input.density1, ...deriveWaterDensityRun(input.density1) };
          const density2 = { ...input.density2, ...deriveWaterDensityRun(input.density2) };
          const chloride1 = { ...input.chloride1, ...deriveWaterChlorideRun(input.chloride1) };
          const chloride2 = { ...input.chloride2, ...deriveWaterChlorideRun(input.chloride2) };
          const sulfate1 = { ...input.sulfate1, ...deriveWaterSulfateRun(input.sulfate1) };
          const sulfate2 = { ...input.sulfate2, ...deriveWaterSulfateRun(input.sulfate2) };

          // Each reported figure is the mean of the runs that were actually
          // carried out. A section nobody ran reports nothing rather than zero.
          const results = {
            colour: input.colour || undefined,
            odour: input.odour || undefined,
            densityKgM3: averageWaterRuns([density1.densityKgM3, density2.densityKgM3], 1),
            ph: averageWaterRuns([input.ph1, input.ph2], 2),
            chlorideMgL: averageWaterRuns([chloride1.chlorideMgL, chloride2.chlorideMgL], 1),
            sulfateMgL: averageWaterRuns([sulfate1.sulfateMgL, sulfate2.sulfateMgL], 1)
          };

          const existingRow = previous.waterAnalysisTests.find((row) => row.testId === testId);
          const waterTest: WaterAnalysisTest = {
            id: existingRow?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            waterTypeAndSource: input.waterTypeAndSource,
            samplingPlace: input.samplingPlace,
            packagingType: input.packagingType,
            samplingOperator: input.samplingOperator,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            equipmentUsed: input.equipmentUsed,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            densityStartDate: input.densityStartDate,
            densityEndDate: input.densityEndDate,
            density1,
            density2,
            phStartDate: input.phStartDate,
            phEndDate: input.phEndDate,
            ph1: input.ph1,
            ph2: input.ph2,
            appearanceStartDate: input.appearanceStartDate,
            appearanceEndDate: input.appearanceEndDate,
            appearance1: input.appearance1,
            appearance2: input.appearance2,
            colour: input.colour,
            odour: input.odour,
            chlorideStartDate: input.chlorideStartDate,
            chlorideEndDate: input.chlorideEndDate,
            chloride1,
            chloride2,
            sulfateStartDate: input.sulfateStartDate,
            sulfateEndDate: input.sulfateEndDate,
            sulfate1,
            sulfate2,
            results,
            createdAt: existingRow?.createdAt ?? new Date().toISOString()
          };

          const draft: LabState = {
            ...previous,
            waterAnalysisTests: existingRow
              ? previous.waterAnalysisTests.map((row) => (row.testId === testId ? waterTest : row))
              : [waterTest, ...previous.waterAnalysisTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Water analysis (EN 1008) data saved.");
          return draft;
        });
      },
      saveMasonryUnitTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const factors = { shapeFactorDelta: input.shapeFactorDelta, conditioningFactor: input.conditioningFactor };
          const specimens = input.specimens.map((row) => ({
            ...row,
            ...deriveMasonryUnitSpecimen(row, factors)
          }));
          // Every mean covers only the units that carry a reading for that
          // column, so units measured but not crushed do not drag the strength
          // down, and a column nobody ran stays blank instead of reading zero.
          const masonryTest: MasonryUnitTest = {
            id: previous.masonryUnitTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            unitCategory: input.unitCategory,
            productDescription: input.productDescription,
            manufacturer: input.manufacturer,
            declaredLengthMm: input.declaredLengthMm,
            declaredWidthMm: input.declaredWidthMm,
            declaredHeightMm: input.declaredHeightMm,
            shapeFactorDelta: input.shapeFactorDelta,
            conditioningFactor: input.conditioningFactor,
            conditioningMethod: input.conditioningMethod,
            surfacePreparation: input.surfacePreparation,
            loadingOrientation: input.loadingOrientation,
            dryingTemperatureC: input.dryingTemperatureC,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            specimens,
            averages: {
              lengthMm: averageOptionalColumn(specimens.map((row) => row.lengthMm), 1),
              widthMm: averageOptionalColumn(specimens.map((row) => row.widthMm), 1),
              heightMm: averageOptionalColumn(specimens.map((row) => row.heightMm), 1),
              shellWebLongitudinalMm: averageOptionalColumn(specimens.map((row) => row.shellWebLongitudinalMm), 2),
              shellWebTransverseMm: averageOptionalColumn(specimens.map((row) => row.shellWebTransverseMm), 2),
              meanHoleDepthMm: averageOptionalColumn(specimens.map((row) => row.meanHoleDepthMm), 1),
              combinedThicknessLongitudinalPercent: averageOptionalColumn(specimens.map((row) => row.combinedThicknessLongitudinalPercent), 2),
              combinedThicknessTransversePercent: averageOptionalColumn(specimens.map((row) => row.combinedThicknessTransversePercent), 2),
              grossDryDensityKgM3: averageOptionalColumn(specimens.map((row) => row.grossDryDensityKgM3), 0),
              netDryDensityKgM3: averageOptionalColumn(specimens.map((row) => row.netDryDensityKgM3), 0),
              waterAbsorptionPercent: averageOptionalColumn(specimens.map((row) => row.waterAbsorptionPercent), 2),
              compressiveStrengthMpa: averageOptionalColumn(specimens.map((row) => row.compressiveStrengthMpa), 2),
              normalisedStrengthMpa: averageOptionalColumn(specimens.map((row) => row.normalisedStrengthMpa), 2)
            },
            createdAt: previous.masonryUnitTests.find((row) => row.testId === testId)?.createdAt ?? new Date().toISOString()
          };
          const existing = previous.masonryUnitTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            masonryUnitTests: existing
              ? previous.masonryUnitTests.map((row) => (row.testId === testId ? masonryTest : row))
              : [masonryTest, ...previous.masonryUnitTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Masonry unit (EN 772) data saved.");
          return draft;
        });
      },
      savePavingElementTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const bending = input.bending.map((row) => ({
            ...row,
            ...derivePavingBendingSpecimen(row, input.kind)
          }));
          const dimensions = input.dimensions.map((row) => ({
            ...row,
            ...derivePavingDimensionSpecimen(row)
          }));
          const existingRow = previous.pavingElementTests.find((row) => row.testId === testId);
          // Dimensions and absorption are measured on three elements, bending
          // on up to eight, so every mean covers only the rows that carry a
          // reading for that column — exactly as the AVERAGE() cells on the
          // controlled report behave over blank cells.
          const pavingTest: PavingElementTest = {
            id: existingRow?.id ?? crypto.randomUUID(),
            testId,
            kind: input.kind,
            productDescription: input.productDescription,
            manufacturer: input.manufacturer,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            dimensionStartDate: input.dimensionStartDate,
            dimensionEndDate: input.dimensionEndDate,
            absorptionStartDate: input.absorptionStartDate,
            absorptionEndDate: input.absorptionEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            appearance: input.appearance,
            bending,
            dimensions,
            averages: {
              lengthMm: averageOptionalColumn(dimensions.map((row) => row.lengthMm), 1),
              widthMm: averageOptionalColumn(dimensions.map((row) => row.widthMm), 1),
              heightMm: averageOptionalColumn(dimensions.map((row) => row.heightMm), 1),
              diagonalMm: averageOptionalColumn(dimensions.map((row) => row.diagonalMm), 1),
              waterAbsorptionPercent: averageOptionalColumn(dimensions.map((row) => row.waterAbsorptionPercent), 2),
              breakingLoadN: averageOptionalColumn(bending.map((row) => row.breakingLoadN), 0),
              bendingStrengthMpa: averageOptionalColumn(bending.map((row) => row.bendingStrengthMpa), 2)
            },
            createdAt: existingRow?.createdAt ?? new Date().toISOString()
          };
          const draft: LabState = {
            ...previous,
            pavingElementTests: existingRow
              ? previous.pavingElementTests.map((row) => (row.testId === testId ? pavingTest : row))
              : [pavingTest, ...previous.pavingElementTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "test_data_saved",
            "test",
            testId,
            input.kind === "kerb" ? "Concrete kerb (EN 1340) data saved." : "Concrete paving flag (EN 1339) data saved."
          );
          return draft;
        });
      },
      saveAdmixtureTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const num = (v?: number) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
          const avg = (values: Array<number | undefined>) => {
            const valid = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
            return valid.length ? valid.reduce((sum, v) => sum + v, 0) / valid.length : undefined;
          };
          const densityOf = (run: AdmixtureDensityRun) => {
            const m1 = num(run.sampleMassG);
            const m2 = num(run.waterMassG);
            const rho = num(run.waterDensity);
            if (m1 === undefined || m2 === undefined || rho === undefined) return undefined;
            const a = (num(run.airDensity) ?? 0) * m2;
            const denom = m2 + a;
            return denom ? ((m1 + a) / denom) * rho : undefined;
          };
          const dryOf = (run: AdmixtureDryMassRun) => {
            const m0 = num(run.emptyCrucibleG);
            const m1 = num(run.beforeG);
            const m2 = num(run.afterG);
            if (m0 === undefined || m1 === undefined || m2 === undefined) return undefined;
            const denom = m1 - m0;
            return denom ? ((m2 - m0) / denom) * 100 : undefined;
          };
          const controlWater = avg([num(input.controlMix1.waterMl), num(input.controlMix2.waterMl)]);
          const testWater = avg([num(input.testMix1.waterMl), num(input.testMix2.waterMl)]);
          const waterReduction =
            controlWater !== undefined && testWater !== undefined && controlWater ? ((controlWater - testWater) / controlWater) * 100 : undefined;
          const admixtureTest: AdmixtureTest = {
            id: previous.admixtureTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            productIdentity: input.productIdentity,
            samplingDate: input.samplingDate,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            density1: input.density1,
            density2: input.density2,
            ph1: input.ph1,
            ph2: input.ph2,
            dryMass1: input.dryMass1,
            dryMass2: input.dryMass2,
            controlMix1: input.controlMix1,
            controlMix2: input.controlMix2,
            testMix1: input.testMix1,
            testMix2: input.testMix2,
            results: {
              density: avg([densityOf(input.density1), densityOf(input.density2)]),
              ph: avg([num(input.ph1), num(input.ph2)]),
              dryMass: avg([dryOf(input.dryMass1), dryOf(input.dryMass2)]),
              waterReduction
            },
            createdAt: new Date().toISOString()
          };
          const exists = previous.admixtureTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            admixtureTests: exists
              ? previous.admixtureTests.map((row) => (row.testId === testId ? admixtureTest : row))
              : [admixtureTest, ...previous.admixtureTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Admixture physical-chemical data saved.");
          return draft;
        });
      },
      saveMortarTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const granulometry = input.granulometry
            ? {
                sampleMassG: input.granulometry.sampleMassG,
                rows: calculateAggregateGradation(
                  input.granulometry.rows.filter((row) => row.sieveSizeMm || row.retainedMassG),
                  input.granulometry.sampleMassG
                ).map((row) => ({
                  sieveSizeMm: row.sieveSizeMm,
                  retainedMassG: row.retainedMassG,
                  retainedPercent: input.granulometry?.sampleMassG ? Math.round((row.retainedMassG / input.granulometry.sampleMassG) * 10000) / 100 : 0,
                  cumulativeRetainedPercent: row.cumulativeRetainedPercent,
                  passingPercent: row.cumulativePassingPercent
                }))
              }
            : undefined;
          const adhesion = input.adhesion
            ?.filter((row) => row.diameterMm || row.failureForceN)
            .map((row) => {
              const areaMm2 = calculateCircularArea(row.diameterMm);
              return {
                ...row,
                areaMm2,
                adhesionStrengthMpa: calculateMortarAdhesionStrengthMpa(row.failureForceN, areaMm2)
              };
            });
          const strength = input.strength
            ?.filter((row) => row.loadKn || row.lengthMm || row.widthMm || row.heightMm)
            .map((row) => {
              const surfaceAreaMm2 = row.surfaceAreaMm2 || calculateArea(row.lengthMm, row.widthMm);
              return {
                ...row,
                surfaceAreaMm2,
                strengthMpa:
                  row.testType === "Flexural"
                    ? calculateMortarFlexuralStrengthMpa(row.loadKn, row.spanMm || 100, row.widthMm, row.heightMm)
                    : calculateCompressiveStrength(row.loadKn, surfaceAreaMm2)
              };
            });
          const dryDensity = input.dryDensity
            ?.filter((row) => row.dryMassG || row.lengthMm || row.widthMm || row.heightMm)
            .map((row) => ({
              ...row,
              volumeM3: calculateSpecimenVolumeM3(row.lengthMm, row.widthMm, row.heightMm),
              densityKgM3: calculateMortarDryDensityKgM3(row.dryMassG, row.lengthMm, row.widthMm, row.heightMm)
            }));
          const freshDensity = input.freshDensity
            ?.filter((row) => row.filledContainerMassG || row.containerVolumeL)
            .map((row) => ({
              ...row,
              densityKgM3: calculateMortarFreshDensityKgM3(row.emptyContainerMassG, row.filledContainerMassG, row.containerVolumeL)
            }));
          const chemical = input.chemical
            ? {
                ...input.chemical,
                silicaPercent: input.chemical.sampleMassG ? ((input.chemical.silicaCrucibleAfterG - input.chemical.silicaCrucibleBeforeG) / input.chemical.sampleMassG) * 100 : 0,
                calciumOxidePercent: input.chemical.sampleMassG ? (input.chemical.caoEdtaVolumeMl * input.chemical.caoEquivalent * 10) / input.chemical.sampleMassG : 0,
                magnesiumOxidePercent: input.chemical.sampleMassG ? ((input.chemical.mgoCombinedEdtaMl - input.chemical.caoEdtaVolumeMl) * input.chemical.magnesiumEquivalent) / input.chemical.sampleMassG : 0,
                sulfateSo3Percent: input.chemical.sampleMassG ? ((input.chemical.so3CrucibleAfterG - input.chemical.so3CrucibleBeforeG) * 34.3 * 5) / input.chemical.sampleMassG : 0,
                limeContentPercent: input.chemical.sampleMassG ? input.chemical.caoEquivalent * (74.1 / 56.08) * ((5 * input.chemical.caoEdtaVolumeMl) / input.chemical.sampleMassG) : 0
              }
            : undefined;
          if (chemical) {
            chemical.silicaPercent = Math.round(chemical.silicaPercent * 1000) / 1000;
            chemical.calciumOxidePercent = Math.round(chemical.calciumOxidePercent * 1000) / 1000;
            chemical.magnesiumOxidePercent = Math.round(chemical.magnesiumOxidePercent * 1000) / 1000;
            chemical.sulfateSo3Percent = Math.round(chemical.sulfateSo3Percent * 1000) / 1000;
            chemical.limeContentPercent = Math.round(chemical.limeContentPercent * 1000) / 1000;
          }
          const summary =
            input.testKind === "granulometry"
              ? `Kalimi final: ${granulometry?.rows.at(-1)?.passingPercent ?? 0}%`
              : input.testKind === "adhesion"
                ? `Rezistenca mesatare në ngjitje: ${averageNumbers((adhesion ?? []).map((row) => row.adhesionStrengthMpa), 2)} MPa`
                : input.testKind === "dry-density"
                  ? `Densiteti mesatar në të thatë: ${averageNumbers((dryDensity ?? []).map((row) => row.densityKgM3), 0)} kg/m3`
                  : input.testKind === "fresh-density"
                    ? `Densiteti mesatar i freskët: ${averageNumbers((freshDensity ?? []).map((row) => row.densityKgM3), 0)} kg/m3`
                    : input.testKind === "chemical"
                      ? `CaO: ${chemical?.calciumOxidePercent ?? 0}%; MgO: ${chemical?.magnesiumOxidePercent ?? 0}%; SO3: ${chemical?.sulfateSo3Percent ?? 0}%`
                      : `Rezistenca mesatare: ${averageNumbers((strength ?? []).map((row) => row.strengthMpa), 2)} MPa`;
          const mortarTest: MortarTest = {
            id: previous.mortarTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testKind: input.testKind,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            preparationDate: input.preparationDate,
            curingConditions: input.curingConditions,
            mortarType: input.mortarType,
            flowValue: input.flowValue,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            equipmentUsed: input.equipmentUsed,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            granulometry,
            adhesion,
            strength,
            dryDensity,
            freshDensity,
            chemical,
            summary,
            createdAt: new Date().toISOString()
          };
          const existing = previous.mortarTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            mortarTests: existing ? previous.mortarTests.map((row) => (row.testId === testId ? mortarTest : row)) : [mortarTest, ...previous.mortarTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Mortar/Llaç test data saved.");
          return draft;
        });
      },
      saveSteelTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens
            .filter((row) => row.actualDiameterMm || row.yieldLoadKn || row.ultimateLoadKn || row.weightG)
            .map((row) => {
              const crossSectionalAreaMm2 = calculateCircularArea(row.actualDiameterMm || row.nominalDiameterMm);
              const finalCrossSectionalAreaMm2 = calculateCircularArea(row.postTestDiameterMm);
              // Five diameters, not whatever was typed in the Lo box - the box is
              // gone. A worksheet saved again therefore re-marks its specimens,
              // which is the point: the six in the register that were not 5d were
              // arithmetic slips, and their elongation was computed from them.
              const initialGaugeLengthMm = calculateInitialGaugeLength(row.actualDiameterMm, row.nominalDiameterMm);
              return {
                ...row,
                initialGaugeLengthMm,
                crossSectionalAreaMm2,
                yieldStrengthMpa: calculateSteelStrength(row.yieldLoadKn, crossSectionalAreaMm2),
                tensileStrengthMpa: calculateSteelStrength(row.ultimateLoadKn, crossSectionalAreaMm2),
                elongationPercent: calculateElongation(initialGaugeLengthMm, row.finalGaugeLengthMm),
                unitWeightKgPerM: calculateUnitWeightKgPerM(row.weightG, row.totalLengthMm),
                finalCrossSectionalAreaMm2,
                reductionOfAreaPercent: calculateReductionOfArea(crossSectionalAreaMm2, finalCrossSectionalAreaMm2)
              };
            });
          const steelTest: SteelTensileTest = {
            id: previous.steelTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            specimens,
            createdAt: new Date().toISOString()
          };
          const existing = previous.steelTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            steelTests: existing
              ? previous.steelTests.map((row) => (row.testId === testId ? steelTest : row))
              : [steelTest, ...previous.steelTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Steel tensile strength data saved.");
          return draft;
        });
      },
      saveAggregateTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const calculatedRows = calculateAggregateGradation(
            input.rows.filter((row) => row.sieveSizeMm || row.retainedMassG),
            input.sampleMassG
          );
          const aggregateTest: AggregateGradationTest = {
            id: previous.aggregateTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            ...input,
            rows: calculatedRows,
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateTests: existing
              ? previous.aggregateTests.map((row) => (row.testId === testId ? aggregateTest : row))
              : [aggregateTest, ...previous.aggregateTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate granulometry data saved.");
          return draft;
        });
      },
      saveAggregateChemicalTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const chlorideRun = (run: AggregateChemicalInput["chlorideTest1"]) => ({
            ...run,
            chloridePercent: calculateChloridePercent(run.silverNitrateVolumeMl, run.waterAggregateRatio)
          });
          const waterSulfateRun = (run: AggregateChemicalInput["waterSulfateTest1"]) => {
            const calcinedMaterialMassG = run.cruciblePlusCalcinedMassG - run.emptyCrucibleMassG;
            return {
              ...run,
              calcinedMaterialMassG,
              sulfateSo3Percent: calculateWaterSolubleSulfateSo3Percent(run.waterAggregateRatio, calcinedMaterialMassG)
            };
          };
          const acidSulfateRun = (run: AggregateChemicalInput["acidSulfateTest1"]) => {
            const calcinedMaterialMassG = run.cruciblePlusCalcinedMassG - run.emptyCrucibleMassG;
            const sulfateSo3Percent = calculateAcidSolubleSulfateSo3Percent(run.sampleMassG, calcinedMaterialMassG);
            return {
              ...run,
              calcinedMaterialMassG,
              sulfateSo3Percent,
              sulfateSo4Percent: calculateSulfateSo4FromSo3(sulfateSo3Percent)
            };
          };
          const chlorideTest1 = chlorideRun(input.chlorideTest1);
          const chlorideTest2 = chlorideRun(input.chlorideTest2);
          const waterSulfateTest1 = waterSulfateRun(input.waterSulfateTest1);
          const waterSulfateTest2 = waterSulfateRun(input.waterSulfateTest2);
          const acidSulfateTest1 = acidSulfateRun(input.acidSulfateTest1);
          const acidSulfateTest2 = acidSulfateRun(input.acidSulfateTest2);
          const chlorideValues = [chlorideTest1, chlorideTest2]
            .filter((run) => run.silverNitrateVolumeMl || run.waterAggregateRatio)
            .map((run) => run.chloridePercent);
          const waterSulfateValues = [waterSulfateTest1, waterSulfateTest2]
            .filter((run) => run.emptyCrucibleMassG || run.waterAggregateRatio || run.cruciblePlusCalcinedMassG)
            .map((run) => run.sulfateSo3Percent);
          const acidSulfateSo3Values = [acidSulfateTest1, acidSulfateTest2]
            .filter((run) => run.sampleMassG || run.emptyCrucibleMassG || run.cruciblePlusCalcinedMassG)
            .map((run) => run.sulfateSo3Percent);
          const acidSulfateSo4Values = [acidSulfateTest1, acidSulfateTest2]
            .filter((run) => run.sampleMassG || run.emptyCrucibleMassG || run.cruciblePlusCalcinedMassG)
            .map((run) => run.sulfateSo4Percent);
          const aggregateChemicalTest: AggregateChemicalTest = {
            id: previous.aggregateChemicalTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            chlorideTest1,
            chlorideTest2,
            waterSulfateTest1,
            waterSulfateTest2,
            acidSulfateTest1,
            acidSulfateTest2,
            results: {
              chloridePercent: averageNumbers(chlorideValues),
              waterSolubleSulfateSo3Percent: averageNumbers(waterSulfateValues),
              acidSolubleSulfateSo3Percent: averageNumbers(acidSulfateSo3Values),
              acidSolubleSulfateSo4Percent: averageNumbers(acidSulfateSo4Values),
              totalSulfurPercent: input.totalSulfurPercent,
              lossOnIgnitionPercent: input.lossOnIgnitionPercent
            },
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateChemicalTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateChemicalTests: existing
              ? previous.aggregateChemicalTests.map((row) => (row.testId === testId ? aggregateChemicalTest : row))
              : [aggregateChemicalTest, ...previous.aggregateChemicalTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate chloride and sulfate data saved.");
          return draft;
        });
      },
      saveAggregateLosAngelesTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const rows = input.rows.filter((row) => row.passingSieveMm || row.retainingSieveMm || row.fractionMassG || row.sphereCount);
          const results = calculateLosAngelesResults(rows, input.retainedOnOnePointSixMmG);
          const losAngelesTest: AggregateLosAngelesTest = {
            id: previous.aggregateLosAngelesTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            rows,
            retainedOnOnePointSixMmG: input.retainedOnOnePointSixMmG,
            ...results,
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateLosAngelesTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateLosAngelesTests: existing
              ? previous.aggregateLosAngelesTests.map((row) => (row.testId === testId ? losAngelesTest : row))
              : [losAngelesTest, ...previous.aggregateLosAngelesTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Los Angeles fragmentation data saved.");
          return draft;
        });
      },
      saveAggregateFreezeThawTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens
            .filter((row) => row.specimenCode || row.initialDryMassG || row.finalDryMassG)
            .map((row) => ({
              ...row,
              massLossPercent: calculateFreezeThawMassLoss(row.initialDryMassG, row.finalDryMassG)
            }));
          const massLossValues = specimens.map((row) => row.massLossPercent);
          const freezeThawTest: AggregateFreezeThawTest = {
            id: previous.aggregateFreezeThawTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            totalCycles: input.totalCycles,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            specimens,
            averageMassLossPercent: averageNumbers(massLossValues, 2),
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateFreezeThawTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateFreezeThawTests: existing
              ? previous.aggregateFreezeThawTests.map((row) => (row.testId === testId ? freezeThawTest : row))
              : [freezeThawTest, ...previous.aggregateFreezeThawTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Freeze-thaw aggregate data saved.");
          return draft;
        });
      },
      saveAggregateAcvTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const acvRun = (run: AggregateAcvInput["test1"]) => ({
            ...run,
            acvPercent: calculateAcvPercent(run.totalDrySampleMassG, run.passingTwoPointThirtySixMmMassG)
          });
          const test1 = acvRun(input.test1);
          const test2 = acvRun(input.test2);
          const acvValues = [test1, test2]
            .filter((run) => run.totalDrySampleMassG || run.passingTwoPointThirtySixMmMassG)
            .map((run) => run.acvPercent);
          const acvTest: AggregateAcvTest = {
            id: previous.aggregateAcvTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            test1,
            test2,
            averageAcvPercent: averageNumbers(acvValues, 2),
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateAcvTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateAcvTests: existing
              ? previous.aggregateAcvTests.map((row) => (row.testId === testId ? acvTest : row))
              : [acvTest, ...previous.aggregateAcvTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate crushing value data saved.");
          return draft;
        });
      },
      saveAggregateDensityAbsorptionTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const specimens = input.specimens
            .filter((row) => row.specimenCode || row.ovenDryMassG || row.ssdMassG || row.pycnometerWaterMassG || row.pycnometerWaterSampleMassG)
            .map((row) => ({
              ...row,
              ...calculateDensityAbsorption(row)
            }));
          const densityTest: AggregateDensityAbsorptionTest = {
            id: previous.aggregateDensityAbsorptionTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            testMethod: input.testMethod,
            specimens,
            averageAbsorptionPercent: averageNumbers(specimens.map((row) => row.absorptionPercent), 2),
            averageOvenDryBulkDensity: averageNumbers(specimens.map((row) => row.ovenDryBulkDensity), 3),
            averageSsdBulkDensity: averageNumbers(specimens.map((row) => row.ssdBulkDensity), 3),
            averageApparentDensity: averageNumbers(specimens.map((row) => row.apparentDensity), 3),
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateDensityAbsorptionTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateDensityAbsorptionTests: existing
              ? previous.aggregateDensityAbsorptionTests.map((row) => (row.testId === testId ? densityTest : row))
              : [densityTest, ...previous.aggregateDensityAbsorptionTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate particle density and absorption data saved.");
          return draft;
        });
      },
      saveAggregateFillerDensityTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const runs = input.runs
            .filter((row) => row.emptyPycnometerMassG || row.pycnometerSampleMassG || row.pycnometerSampleLiquidMassG || row.pycnometerVolumeMl)
            .map((row) => ({
              ...row,
              particleDensity: calculateFillerParticleDensity(row)
            }));
          const fillerDensityTest: AggregateFillerDensityTest = {
            id: previous.aggregateFillerDensityTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            testMethod: input.testMethod,
            runs,
            averageParticleDensity: averageNumbers(runs.map((row) => row.particleDensity), 3),
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateFillerDensityTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateFillerDensityTests: existing
              ? previous.aggregateFillerDensityTests.map((row) => (row.testId === testId ? fillerDensityTest : row))
              : [fillerDensityTest, ...previous.aggregateFillerDensityTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Filler specific density data saved.");
          return draft;
        });
      },
      saveAggregateShapeIndexTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const rows = input.rows
            .filter((row) => row.fractionLabel || row.testPortionMassG || row.nonCubicalMassG)
            .map((row) => ({
              ...row,
              shapeIndexPercent: calculateShapeIndex(row.testPortionMassG, row.nonCubicalMassG)
            }));
          const totalTestPortionMassG = rows.reduce((sum, row) => sum + row.testPortionMassG, 0);
          const totalNonCubicalMassG = rows.reduce((sum, row) => sum + row.nonCubicalMassG, 0);
          const shapeIndexTest: AggregateShapeIndexTest = {
            id: previous.aggregateShapeIndexTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            rows,
            totalTestPortionMassG,
            totalNonCubicalMassG,
            shapeIndexPercent: calculateShapeIndex(totalTestPortionMassG, totalNonCubicalMassG),
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateShapeIndexTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateShapeIndexTests: existing
              ? previous.aggregateShapeIndexTests.map((row) => (row.testId === testId ? shapeIndexTest : row))
              : [shapeIndexTest, ...previous.aggregateShapeIndexTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate shape index data saved.");
          return draft;
        });
      },
      saveAggregateFlakinessIndexTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const rows = input.rows
            .filter((row) => row.fractionLabel || row.retainedMassesG.some(Boolean) || row.passingBarSieveMassesG.some(Boolean))
            .map((row) => ({
              ...row,
              flakinessPercentages: [0, 1, 2].map((index) =>
                calculateFlakinessPercent(row.retainedMassesG[index] ?? 0, row.passingBarSieveMassesG[index] ?? 0)
              )
            }));
          const totalRetainedMassesG = [0, 1, 2].map((index) => rows.reduce((sum, row) => sum + (row.retainedMassesG[index] ?? 0), 0));
          const totalPassingMassesG = [0, 1, 2].map((index) => rows.reduce((sum, row) => sum + (row.passingBarSieveMassesG[index] ?? 0), 0));
          const sampleFlakinessPercentages = [0, 1, 2].map((index) => calculateFlakinessPercent(totalRetainedMassesG[index], totalPassingMassesG[index]));
          const averageRetainedMassG = averageNumbers(totalRetainedMassesG, 1);
          const averagePassingMassG = averageNumbers(totalPassingMassesG, 1);
          const flakinessTest: AggregateFlakinessIndexTest = {
            id: previous.aggregateFlakinessIndexTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            initialSampleMassesG: input.initialSampleMassesG,
            discardedMassesG: input.discardedMassesG,
            rows,
            totals: {
              sampleMassBeforeBarSieveG: [0, 1, 2].map((index) => (input.initialSampleMassesG[index] ?? 0) - (input.discardedMassesG[index] ?? 0)),
              totalRetainedMassesG,
              totalPassingMassesG,
              sampleFlakinessPercentages,
              averageRetainedMassG,
              averagePassingMassG,
              averageFlakinessPercent: averageNumbers(sampleFlakinessPercentages, 1),
              finalFlakinessIndexPercent: calculateFlakinessPercent(averageRetainedMassG, averagePassingMassG)
            },
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateFlakinessIndexTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateFlakinessIndexTests: existing
              ? previous.aggregateFlakinessIndexTests.map((row) => (row.testId === testId ? flakinessTest : row))
              : [flakinessTest, ...previous.aggregateFlakinessIndexTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate flakiness index data saved.");
          return draft;
        });
      },
      saveAggregateElongationIndexTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const rows = input.rows
            .filter((row) => row.fractionLabel || row.retainedMassG || row.elongatedMassG)
            .map((row) => ({
              ...row,
              elongationPercent: calculateShapeIndex(row.retainedMassG, row.elongatedMassG)
            }));
          const totalRetainedMassG = rows.reduce((sum, row) => sum + row.retainedMassG, 0);
          const totalElongatedMassG = rows.reduce((sum, row) => sum + row.elongatedMassG, 0);
          const elongationTest: AggregateElongationIndexTest = {
            id: previous.aggregateElongationIndexTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            rows,
            totalRetainedMassG,
            totalElongatedMassG,
            elongationIndexPercent: calculateShapeIndex(totalRetainedMassG, totalElongatedMassG),
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateElongationIndexTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateElongationIndexTests: existing
              ? previous.aggregateElongationIndexTests.map((row) => (row.testId === testId ? elongationTest : row))
              : [elongationTest, ...previous.aggregateElongationIndexTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate elongation index data saved.");
          return draft;
        });
      },
      saveAggregateBulkDensityTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const runs = input.runs
            .filter((row) => row.containerCapacityM3 || row.emptyContainerMassKg || row.containerSampleMassKg)
            .map((row) => {
              const bulkDensityMgM3 = calculateBulkDensity(row.containerSampleMassKg, row.emptyContainerMassKg, row.containerCapacityM3);
              return {
                ...row,
                bulkDensityMgM3,
                voidsPercent: calculateVoidsPercent(input.specificDensityMgM3, bulkDensityMgM3)
              };
            });
          const bulkDensityTest: AggregateBulkDensityTest = {
            id: previous.aggregateBulkDensityTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            specificDensityMgM3: input.specificDensityMgM3,
            runs,
            averageBulkDensityMgM3: averageNumbers(runs.map((row) => row.bulkDensityMgM3), 3),
            averageVoidsPercent: averageNumbers(runs.map((row) => row.voidsPercent), 1),
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateBulkDensityTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateBulkDensityTests: existing
              ? previous.aggregateBulkDensityTests.map((row) => (row.testId === testId ? bulkDensityTest : row))
              : [bulkDensityTest, ...previous.aggregateBulkDensityTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate bulk density data saved.");
          return draft;
        });
      },
      saveAggregateSandEquivalentTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const moistureRuns = input.moistureRuns
            .filter((row) => row.emptyDishMassG || row.dishWetSampleMassG || row.dishDrySampleMassG)
            .map((row) => ({
              ...row,
              moisturePercent: calculateMoisturePercent(row.emptyDishMassG, row.dishWetSampleMassG, row.dishDrySampleMassG)
            }));
          const finesRuns = input.finesRuns
            .filter((row) => row.sampleMassG || row.retained0063MassG)
            .map((row) => ({
              ...row,
              finesPercent: calculateFinesPercent(row.sampleMassG, row.retained0063MassG)
            }));
          const sandRuns = input.sandRuns
            .filter((row) => row.materialMassG || row.clayReadingMm || row.sandReadingMm)
            .map((row) => ({
              ...row,
              sandEquivalent: calculateSandEquivalent(row.clayReadingMm, row.sandReadingMm)
            }));
          const averageMoisturePercent = averageNumbers(moistureRuns.map((row) => row.moisturePercent), 1);
          const averageFinesPercent = averageNumbers(finesRuns.map((row) => row.finesPercent), 1);
          const materialForTestG = averageFinesPercent > 10
            ? Math.round((1200 / averageFinesPercent) * (1 + averageMoisturePercent / 100) * 10) / 10
            : Math.round(((120 * (100 + averageMoisturePercent)) / 100) * 10) / 10;
          const sandEquivalentTest: AggregateSandEquivalentTest = {
            id: previous.aggregateSandEquivalentTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            moistureRuns,
            finesRuns,
            sandRuns,
            averageMoisturePercent,
            averageFinesPercent,
            materialForTestG,
            sandEquivalentValue: averageNumbers(sandRuns.map((row) => row.sandEquivalent), 0),
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateSandEquivalentTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateSandEquivalentTests: existing
              ? previous.aggregateSandEquivalentTests.map((row) => (row.testId === testId ? sandEquivalentTest : row))
              : [sandEquivalentTest, ...previous.aggregateSandEquivalentTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate sand equivalent data saved.");
          return draft;
        });
      },
      saveAggregateSoundnessTest(testId, input) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const runs = input.runs
            .filter((row) => row.sampleNo || row.initialMassG || row.finalRetainedMassG)
            .map((row) => ({
              ...row,
              cycles: row.cycles || input.cycles,
              soundnessLossPercent: calculateSoundnessLossPercent(row.initialMassG, row.finalRetainedMassG)
            }));
          const soundnessTest: AggregateSoundnessTest = {
            id: previous.aggregateSoundnessTests.find((row) => row.testId === testId)?.id ?? crypto.randomUUID(),
            testId,
            testStartDate: input.testStartDate,
            testEndDate: input.testEndDate,
            temperature: input.temperature,
            humidity: input.humidity,
            testingLocation: input.testingLocation,
            technicianName: input.technicianName,
            checkedBy: input.checkedBy,
            notes: input.notes,
            cycles: input.cycles,
            runs,
            averageSoundnessLossPercent: averageNumbers(runs.map((row) => row.soundnessLossPercent), 2),
            totalParticlesBefore: input.totalParticlesBefore,
            crackedParticles: input.crackedParticles,
            brokenParticles: input.brokenParticles,
            flakedParticles: input.flakedParticles,
            totalParticlesAfter: input.totalParticlesAfter,
            createdAt: new Date().toISOString()
          };
          const existing = previous.aggregateSoundnessTests.some((row) => row.testId === testId);
          const draft: LabState = {
            ...previous,
            aggregateSoundnessTests: existing
              ? previous.aggregateSoundnessTests.map((row) => (row.testId === testId ? soundnessTest : row))
              : [soundnessTest, ...previous.aggregateSoundnessTests],
            tests: previous.tests.map((test) => (test.id === testId ? { ...test, status: "In Progress" } : test)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_data_saved", "test", testId, "Aggregate soundness data saved.");
          return draft;
        });
      },
      markTestCompleted(testId) {
        setState((previous) => {
          if (!canCurrentUserEditTest(previous, testId)) return previous;
          const test = previous.tests.find((row) => row.id === testId);
          if (!test) return previous;
          const draft: LabState = {
            ...previous,
            tests: previous.tests.map((row) =>
              row.id === testId
                ? { ...row, status: "Pending Technical Review", completedAt: new Date().toISOString(), completedBy: currentUserId }
                : row
            ),
            samples: previous.samples,
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_submitted_for_review", "test", testId, `${test.testCode} submitted for Chief of Lab technical review.`);
          return withDerivedSampleStatuses(draft);
        });
      },
      approveTestResult(testId) {
        setState((previous) => {
          if (!canReviewTests(currentRole)) return previous;
          const test = previous.tests.find((row) => row.id === testId);
          if (!test || !["Pending Technical Review", "Completed"].includes(test.status)) return previous;
          const draft: LabState = {
            ...previous,
            tests: previous.tests.map((row) => (row.id === testId ? { ...row, status: "Approved" } : row)),
            samples: previous.samples,
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "test_result_approved", "test", testId, `${test.testCode} approved after technical review.`);
          return withDerivedSampleStatuses(draft);
        });
      },
      rejectTestResult(testId, comments) {
        setState((previous) => {
          if (!canReviewTests(currentRole)) return previous;
          const test = previous.tests.find((row) => row.id === testId);
          if (!test || !["Pending Technical Review", "Completed"].includes(test.status)) return previous;
          const rejectionNote = comments || "Testi duhet të përsëritet pas verifikimit teknik.";
          const draft: LabState = {
            ...previous,
            tests: previous.tests.map((row) =>
              row.id === testId ? { ...row, status: "Rejected", notes: rejectionNote, completedAt: undefined, completedBy: undefined } : row
            ),
            samples: previous.samples,
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          // Tell both the person the work was booked to and the person who
          // actually signed the worksheet. They are usually different here —
          // nearly every test is booked to one technician — and a rejection
          // that reaches only the booking is a rejection nobody acts on.
          const performerId = worksheetPerformerId(previous, testId, previous.users);
          const toNotify = new Set([test.assignedTechnician, performerId].filter(Boolean) as string[]);
          for (const userId of toNotify) {
            addNotification(draft, userId, `${test.testCode}: testi u refuzua`, rejectionNote, testId);
          }
          addAudit(draft, "test_result_rejected", "test", testId, `${test.testCode} rejected after technical review: ${rejectionNote}`);
          return withDerivedSampleStatuses(draft);
        });
      },
      /**
       * Drafts the report (or reports) for a finished test and returns the id
       * of the one the caller should open: the first of the new ones, or the
       * live one that already existed, or null when nothing was drafted.
       *
       * The id is settled here, against the same snapshot the caller rendered
       * from, rather than minted and hoped for. It used to return a fresh UUID
       * unconditionally, so every bail-out below still handed back an id that
       * named nothing — and both call sites push straight to that address, so
       * the register answered "Raporti nuk u gjet" for a report it had never
       * been asked to keep. Double-clicking "Gjenero raportin" was enough: the
       * first click drafts the report, the second finds it already there, bails
       * out, and navigates to the orphan.
       *
       * The guards inside the updater are kept as well. They are the ones that
       * actually decide what is written, and a realtime merge can land between
       * this render and the click.
       */
      generateReport(testId, reportKind) {
        const kind = reportKind ?? "";
        const liveReport = state.reports.find(
          (row) => row.testId === testId && (row.reportKind ?? "") === kind && row.reportStatus !== "Rejected"
        );
        if (liveReport) return liveReport.id;
        const pendingTest = state.tests.find((row) => row.id === testId);
        if (!pendingTest) return null;
        const pendingWasRejected = state.reports.some(
          (row) => row.testId === testId && (row.reportKind ?? "") === kind && row.reportStatus === "Rejected"
        );
        if (!canGenerateReportForTest(currentRole, pendingTest.status, pendingWasRejected)) return null;
        const reportId = rejectedReportsToReuse(state.reports, testId, reportKind)[0]?.id ?? crypto.randomUUID();
        setState((previous) => {
          const test = previous.tests.find((row) => row.id === testId);
          if (!test) return previous;
          // A rejected report is not a report that exists — it is one that was
          // sent back to be done again. Counting it here made the generate
          // button a silent no-op: the reviewer rejects, presses generate, and
          // nothing happens, with no way to tell whether the click registered.
          //
          // Rejected reports are kept rather than deleted. They were never
          // issued, but they hold numbers in the register, and removing them
          // would leave gaps in a sequence whose continuity is the point.
          const existing = previous.reports.find(
            (row) =>
              row.testId === testId &&
              (row.reportKind ?? "") === (reportKind ?? "") &&
              row.reportStatus !== "Rejected"
          );
          if (existing) return previous;
          // Rejecting a report sets the test back to Rejected, so the plain
          // "status must be Approved" rule would refuse the very regeneration
          // the rejection asked for. A rejected report of this kind is proof
          // the test was approved once, and is what re-opens the door.
          const wasRejected = previous.reports.some(
            (row) =>
              row.testId === testId &&
              (row.reportKind ?? "") === (reportKind ?? "") &&
              row.reportStatus === "Rejected"
          );
          if (!canGenerateReportForTest(currentRole, test.status, wasRejected)) return previous;
          const concrete = previous.concreteTests.find((row) => row.testId === testId);
          const concreteWater = previous.concreteWaterPenetrationTests.find((row) => row.testId === testId);
          const concreteFlexural = previous.concreteFlexuralTests.find((row) => row.testId === testId);
          const concreteDensity = previous.concreteDensityTests.find((row) => row.testId === testId);
          const concreteIndirectTensile = previous.concreteIndirectTensileTests.find((row) => row.testId === testId);
          const concreteCore = previous.concreteCoreTests.find((row) => row.testId === testId);
          const asphalt = previous.asphaltTests.find((row) => row.testId === testId);
          const thermalInsulation = previous.thermalInsulationTests.find((row) => row.testId === testId);
          const cementConsistency = previous.cementConsistencyTests.find((row) => row.testId === testId);
          const cementStrength = previous.cementStrengthTests.find((row) => row.testId === testId);
          const cementBlaine = previous.cementBlaineTests.find((row) => row.testId === testId);
          const mortar = previous.mortarTests.find((row) => row.testId === testId);
          const steel = previous.steelTests.find((row) => row.testId === testId);
          const aggregate = previous.aggregateTests.find((row) => row.testId === testId);
          const aggregateChemical = previous.aggregateChemicalTests.find((row) => row.testId === testId);
          const admixture = previous.admixtureTests.find((row) => row.testId === testId);
          const waterAnalysis = previous.waterAnalysisTests.find((row) => row.testId === testId);
          const sclerometer = previous.sclerometerTests.find((row) => row.testId === testId);
          const staticPlate = previous.staticPlateTests.find((row) => row.testId === testId);
          const dynamicPlate = previous.dynamicPlateTests.find((row) => row.testId === testId);
          const geotech = previous.geotechTests.find((row) => row.testId === testId);
          const aggregateLosAngeles = previous.aggregateLosAngelesTests.find((row) => row.testId === testId);
          const aggregateFreezeThaw = previous.aggregateFreezeThawTests.find((row) => row.testId === testId);
          const aggregateAcv = previous.aggregateAcvTests.find((row) => row.testId === testId);
          const aggregateDensity = previous.aggregateDensityAbsorptionTests.find((row) => row.testId === testId);
          const aggregateFillerDensity = previous.aggregateFillerDensityTests.find((row) => row.testId === testId);
          const aggregateShapeIndex = previous.aggregateShapeIndexTests.find((row) => row.testId === testId);
          const aggregateFlakiness = previous.aggregateFlakinessIndexTests.find((row) => row.testId === testId);
          const aggregateElongation = previous.aggregateElongationIndexTests.find((row) => row.testId === testId);
          const aggregateBulkDensity = previous.aggregateBulkDensityTests.find((row) => row.testId === testId);
          const aggregateSandEquivalent = previous.aggregateSandEquivalentTests.find((row) => row.testId === testId);
          const aggregateSoundness = previous.aggregateSoundnessTests.find((row) => row.testId === testId);
          const coreReportGroups = concreteCore?.specimens.length
            ? Array.from(
                concreteCore.specimens.reduce((groups, specimen) => {
                  const key = specimen.heightDiameterRatio >= 1.5 ? "1:2" : "1:1";
                  groups.set(key, [...(groups.get(key) ?? []), specimen.specimenCode]);
                  return groups;
                }, new Map<string, string[]>()).values()
              ).flatMap((codes) => balancedGroups(codes, 2))
            : undefined;
          // A rebound-hammer visit issues one certificate per tested element, so
          // each element becomes its own report group. The group carries the
          // element's label for the register; the report preview reads the
          // element itself by the report's sequence number.
          const sclerometerGroups = sclerometer?.elements?.length
            ? sclerometer.elements.map((element, index) => [element.element?.trim() || `Elementi ${index + 1}`])
            : undefined;
          // A static plate sample issues one certificate per tested point, the
          // same way: each point becomes its own report group carrying its label,
          // and the preview reads the point back by the report's sequence number.
          const staticPlateGroups = staticPlate?.points?.length
            ? staticPlate.points.map((point, index) => [point.pointLabel?.trim() || `Pika ${index + 1}`])
            : undefined;
          // A dynamic plate sample issues one certificate per tested point too.
          const dynamicPlateGroups = dynamicPlate?.points?.length
            ? dynamicPlate.points.map((point, index) => [point.pointLabel?.trim() || `Pika ${index + 1}`])
            : undefined;
          const reportGroups = steel?.specimens.length
            ? groupSteelSpecimensByDiameter(steel)
            : coreReportGroups?.length
              ? coreReportGroups
            : sclerometerGroups?.length
              ? sclerometerGroups
            : staticPlateGroups?.length
              ? staticPlateGroups
            : dynamicPlateGroups?.length
              ? dynamicPlateGroups
            : geotech && geotechReportGroups(geotech)
              ? geotechReportGroups(geotech)!
            : concreteWater || concreteFlexural || concreteDensity || concreteIndirectTensile || concreteCore || asphalt || thermalInsulation || cementConsistency || cementStrength || cementBlaine || mortar || aggregate || aggregateChemical || aggregateLosAngeles || aggregateFreezeThaw || aggregateAcv || aggregateDensity || aggregateFillerDensity || aggregateShapeIndex || aggregateFlakiness || aggregateElongation || aggregateBulkDensity || aggregateSandEquivalent || aggregateSoundness || admixture || geotech
              ? [[previous.samples.find((sample) => sample.id === test.sampleId)?.sampleCode ?? test.testCode]]
              : concrete?.specimens?.length
                ? balancedGroups(concrete.specimens.map((specimen) => specimen.specimenCode), 3)
                : [[previous.samples.find((sample) => sample.id === test.sampleId)?.sampleCode ?? test.testCode]];
          const specimenCount = reportGroups.reduce((sum, group) => sum + group.length, 0);
          // One number per report, however many rounds of correction it takes.
          // The rejected rows are taken over rather than left beside the new
          // ones: a rejected report was never issued, so nothing outside the
          // lab has ever seen it, and leaving it behind would put the same
          // number in the register twice.
          const reusable = rejectedReportsToReuse(previous.reports, testId, reportKind).slice(0, reportGroups.length);
          const reusedIds = new Set(reusable.map((row) => row.id));
          const reports: Report[] = reportGroups.map((codes, index) => ({
            id: reusable[index]?.id ?? (index === 0 ? reportId : crypto.randomUUID()),
            reportNumber:
              reusable[index]?.reportNumber ??
              nextReportNumber(
                previous.reports.map((row) => row.reportNumber),
                new Date().getFullYear(),
                index - reusable.length
              ),
            testId,
            sampleId: test.sampleId,
            clientId: test.clientId,
            projectId: test.projectId,
            specimenCodes: codes,
            reportSequence: index + 1,
            totalReports: reportGroups.length,
            reportKind,
            reportStatus: "Report Drafted",
            draftedBy: currentUserId,
            // The number is the one the report was first drafted under, so the
            // date it was first drafted belongs with it. Rejection fields are
            // simply not carried over: the row is a draft again, and the
            // rejection itself stays in the audit log.
            createdAt: reusable[index]?.createdAt ?? new Date().toISOString()
          }));
          const draft: LabState = {
            ...previous,
            reports: [...reports, ...previous.reports.filter((row) => !reusedIds.has(row.id))],
            tests: previous.tests.map((row) => (row.id === testId ? { ...row, status: "Report Drafted" } : row)),
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "report_generated",
            "test",
            testId,
            [
              `${reports.length} draft report${reports.length === 1 ? "" : "s"} generated for ${specimenCount} specimen${specimenCount === 1 ? "" : "s"}.`,
              reusable.length
                ? `Kept after rejection: ${reusable.map((row) => row.reportNumber).join(", ")}.`
                : ""
            ]
              .filter(Boolean)
              .join(" ")
          );
          return draft;
        });
        return reportId;
      },
      submitReport(reportId) {
        setState((previous) => {
          const report = previous.reports.find((row) => row.id === reportId);
          if (!report) return previous;
          if (!canGenerateReportForTest(currentRole, undefined, true)) return previous;
          if (!["Report Drafted", "Rejected"].includes(report.reportStatus)) return previous;
          const draft: LabState = {
            ...previous,
            reports: previous.reports.map((row) =>
              row.id === reportId ? { ...row, reportStatus: "Pending Approval", checkedBy: currentUserId } : row
            ),
            tests: previous.tests.map((row) => (row.id === report.testId ? { ...row, status: "Pending Approval" } : row)),
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "report_submitted", "report", reportId, `${report.reportNumber} submitted for approval.`);
          return draft;
        });
      },
      approveReport(reportId) {
        setState((previous) => {
          if (!canReviewTests(currentRole)) return previous;
          const report = previous.reports.find((row) => row.id === reportId);
          if (!report) return previous;
          const draft: LabState = {
            ...previous,
            reports: previous.reports.map((row) =>
              row.id === reportId
                ? { ...row, reportStatus: "Approved", approvedBy: currentUserId, approvedAt: new Date().toISOString() }
                : row
            ),
            tests: previous.tests.map((row) => (row.id === report.testId ? { ...row, status: "Report Approved" } : row)),
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "report_approved", "report", reportId, `${report.reportNumber} approved.`);
          return withDerivedSampleStatuses(draft);
        });
      },
      rejectReport(reportId, comments) {
        setState((previous) => {
          const report = previous.reports.find((row) => row.id === reportId);
          if (!report) return previous;
          // The same rule the button is disabled by. It no longer depends on
          // the report's state — a reviewer may reject it in any of them — but
          // it stays the one place the question is answered, so the guard and
          // the button cannot drift apart again.
          if (!canRejectReport(currentRole)) return previous;
          const draft: LabState = {
            ...previous,
            reports: previous.reports.map((row) =>
              row.id === reportId
                ? { ...row, reportStatus: "Rejected", rejectedBy: currentUserId, rejectionComments: comments }
                : row
            ),
            tests: previous.tests.map((row) => (row.id === report.testId ? { ...row, status: "Rejected" } : row)),
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          const rejectionMessage = comments || `Raporti ${report.reportNumber} duhet korrigjuar.`;
          // Whoever drafted it, plus the technician whose result it carries.
          // draftedBy is almost always the Chief of Lab, who is the one doing
          // the rejecting, so on its own this notified nobody who had to act.
          // Rejecting a report sends the test back to Rejected as well, so the
          // person who ran it is the one with work to redo.
          const reportPerformerId = report.testId
            ? worksheetPerformerId(previous, report.testId, previous.users)
            : undefined;
          const reportRecipients = new Set([report.draftedBy, reportPerformerId].filter(Boolean) as string[]);
          for (const userId of reportRecipients) {
            addNotification(draft, userId, `${report.reportNumber}: raporti u refuzua`, rejectionMessage, report.testId, reportId);
          }
          addAudit(draft, "report_rejected", "report", reportId, `${report.reportNumber} rejected.`);
          return withDerivedSampleStatuses(draft);
        });
      },
      issueReport(reportId, destination, notes, channel = "email") {
        setState((previous) => {
          // A report already with the client can be sent again — the message is
          // lost in a chat, the client changes hands, a number was wrong. Each
          // send is recorded in its own right, so the register shows how many
          // times a report went out and to where, rather than pretending the
          // first one was the only one.
          const report = previous.reports.find(
            (row) => row.id === reportId && (row.reportStatus === "Approved" || row.reportStatus === "Sent to Client")
          );
          if (!report) return previous;
          const sentAt = new Date().toISOString();
          const draft: LabState = {
            ...previous,
            reports: previous.reports.map((row) =>
              row.id === reportId
                ? {
                    ...row,
                    reportStatus: "Sent to Client",
                    issuedBy: currentUserId,
                    // The first send is the issue date and stays put; see Report.
                    issuedAt: row.issuedAt ?? sentAt,
                    lastIssuedAt: sentAt,
                    issuedVia: channel,
                    issuedTo: destination,
                    // Left alone for a WhatsApp issue: a phone number filed
                    // under clientEmail would quietly spoil the one field the
                    // older records are searchable by.
                    ...(channel === "email" ? { clientEmail: destination } : {})
                  }
                : row
            ),
            tests: previous.tests.map((row) => (row.id === report.testId ? { ...row, status: "Sent to Client", notes } : row)),
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          const isResend = report.reportStatus === "Sent to Client";
          addAudit(
            draft,
            isResend ? "report_resent_to_client" : "report_sent_to_client",
            "report",
            reportId,
            `${report.reportNumber} ${isResend ? "sent again" : "sent"} to ${destination}${
              channel === "whatsapp" ? " by WhatsApp" : ""
            }.`
          );
          return withDerivedSampleStatuses(draft);
        });
      },
      /**
       * Fixes this report's share token the first time it is sent.
       *
       * Never replaces one that already exists: a client given the link last
       * month must still be able to open it, and re-issuing the report is
       * precisely when a new token would break that.
       */
      /**
       * Files the summary produced for one client and period.
       *
       * Keyed on client and period rather than an id, because that triple is
       * what the document is. Regenerating the same month replaces the PDF and
       * keeps the token, so a client who was given the link last week still
       * opens the current sheet rather than a dead one.
       */
      saveClientAnalysis(input) {
        setState((previous) => {
          const existing = previous.clientAnalyses.find(
            (row) => row.clientId === input.clientId && row.from === input.from && row.to === input.to
          );
          const record: ClientAnalysisRecord = {
            id: existing?.id ?? crypto.randomUUID(),
            clientId: input.clientId,
            from: input.from,
            to: input.to,
            pdfUrl: input.pdfUrl,
            shareToken: existing?.shareToken ?? input.shareToken,
            createdAt: existing?.createdAt ?? new Date().toISOString(),
            createdBy: existing?.createdBy ?? currentUserId,
            sentAt: existing?.sentAt,
            sentBy: existing?.sentBy,
            sentTo: existing?.sentTo,
            sentVia: existing?.sentVia
          };
          const draft: LabState = {
            ...previous,
            clientAnalyses: existing
              ? previous.clientAnalyses.map((row) => (row.id === existing.id ? record : row))
              : [...previous.clientAnalyses, record],
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "client_analysis_generated",
            "client",
            input.clientId,
            `Përmbledhje ${input.from} – ${input.to} u gjenerua.`
          );
          return draft;
        });
      },
      /** Records that a summary actually went out, and to where. */
      recordClientAnalysisSent(clientId, from, to, destination, channel) {
        setState((previous) => {
          const existing = previous.clientAnalyses.find(
            (row) => row.clientId === clientId && row.from === from && row.to === to
          );
          if (!existing) return previous;
          const sentAt = new Date().toISOString();
          const draft: LabState = {
            ...previous,
            clientAnalyses: previous.clientAnalyses.map((row) =>
              row.id === existing.id
                ? { ...row, sentAt, sentBy: currentUserId, sentTo: destination, sentVia: channel }
                : row
            ),
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "client_analysis_sent",
            "client",
            clientId,
            `Përmbledhje ${from} – ${to} u dërgua te ${destination}${channel === "whatsapp" ? " me WhatsApp" : " me email"}.`
          );
          return draft;
        });
      },
      setReportShareToken(reportId, token) {
        setState((previous) => {
          const report = previous.reports.find((row) => row.id === reportId);
          if (!report || report.shareToken) return previous;
          return {
            ...previous,
            reports: previous.reports.map((row) => (row.id === reportId ? { ...row, shareToken: token } : row))
          };
        });
      },
      setReportPdfUrl(reportId, pdfUrl) {
        setState((previous) => {
          const report = previous.reports.find((row) => row.id === reportId);
          if (!report) return previous;
          const draft: LabState = {
            ...previous,
            reports: previous.reports.map((row) => (row.id === reportId ? { ...row, pdfUrl } : row)),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "report_pdf_generated", "report", reportId, `PDF u gjenerua për ${report.reportNumber}.`);
          return draft;
        });
      },
      sendReportsToClient(reportIds, destination, notes, channel = "email") {
        setState((previous) => {
          // Approved, or already sent and going out again — the same rule the
          // single report has always had. A client who lost the email asks for
          // all five reports back, not one.
          const sendableReports = previous.reports.filter(
            (row) => reportIds.includes(row.id) && (row.reportStatus === "Approved" || row.reportStatus === "Sent to Client")
          );
          if (!sendableReports.length) return previous;
          const sentAt = new Date().toISOString();
          const sentReportIds = new Set(sendableReports.map((report) => report.id));
          const sentTestIds = new Set(sendableReports.map((report) => report.testId));
          const draft: LabState = {
            ...previous,
            reports: previous.reports.map((row) =>
              sentReportIds.has(row.id)
                ? {
                    ...row,
                    reportStatus: "Sent to Client",
                    issuedBy: currentUserId,
                    issuedAt: row.issuedAt ?? sentAt,
                    lastIssuedAt: sentAt,
                    issuedVia: channel,
                    issuedTo: destination,
                    // Same rule as a single issue: a phone number filed under
                    // clientEmail would quietly spoil the one field the older
                    // records are searchable by.
                    ...(channel === "email" ? { clientEmail: destination } : {})
                  }
                : row
            ),
            tests: previous.tests.map((row) => (sentTestIds.has(row.id) ? { ...row, status: "Sent to Client", notes } : row)),
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          for (const report of sendableReports) {
            addAudit(
              draft,
              // Told apart in the log the way a single send is, so the history
              // shows how many times a report went out rather than pretending
              // the first one was the only one.
              report.reportStatus === "Sent to Client" ? "report_resent_to_client" : "report_sent_to_client",
              "report",
              report.id,
              `${report.reportNumber} sent to ${destination}${channel === "whatsapp" ? " by WhatsApp" : ""}.`
            );
          }
          return withDerivedSampleStatuses(draft);
        });
      },
      createProcedureRevision(input) {
        const revisionId = crypto.randomUUID();
        setState((previous) => {
          const procedure = previous.procedures.find((row) => row.id === input.procedureId);
          if (!procedure) return previous;
          const currentRevision = previous.procedureRevisions.find((row) => row.id === procedure.currentRevisionId);
          const fileUrl = input.fileUrl || currentRevision?.fileUrl || "";
          const revision = {
            id: revisionId,
            procedureId: input.procedureId,
            revision: nextProcedureRevision(input.procedureId, previous.procedureRevisions),
            status: "Draft" as const,
            fileName: input.fileName || `${procedure.code} revision ${nextProcedureRevision(input.procedureId, previous.procedureRevisions)}.doc`,
            fileUrl,
            pdfUrl: fileUrl.endsWith(".doc") ? fileUrl.replace(/\.doc$/, ".pdf") : currentRevision?.pdfUrl,
            assignedTo: input.assignedTo,
            preparedBy: currentUserId,
            changeSummary: input.changeSummary,
            createdAt: new Date().toISOString()
          };
          const draft: LabState = {
            ...previous,
            procedureRevisions: [revision, ...previous.procedureRevisions],
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "procedure_revision_created", "procedure", procedure.id, `Revision ${revision.revision} created for ${procedure.code}.`);
          return draft;
        });
        return revisionId;
      },
      submitProcedureRevision(revisionId) {
        setState((previous) => {
          const revision = previous.procedureRevisions.find((row) => row.id === revisionId);
          const procedure = revision ? previous.procedures.find((row) => row.id === revision.procedureId) : undefined;
          if (!revision || !procedure) return previous;
          const draft: LabState = {
            ...previous,
            procedureRevisions: previous.procedureRevisions.map((row) =>
              row.id === revisionId ? { ...row, status: "In Review" as const } : row
            ),
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "procedure_revision_submitted", "procedure_revision", revisionId, `${procedure.code} revision ${revision.revision} submitted for review.`);
          return draft;
        });
      },
      approveProcedureRevision(revisionId) {
        setState((previous) => {
          const revision = previous.procedureRevisions.find((row) => row.id === revisionId);
          const procedure = revision ? previous.procedures.find((row) => row.id === revision.procedureId) : undefined;
          if (!revision || !procedure) return previous;
          const draft: LabState = {
            ...previous,
            procedures: previous.procedures.map((row) =>
              row.id === procedure.id ? { ...row, currentRevisionId: revisionId } : row
            ),
            procedureRevisions: previous.procedureRevisions.map((row) => {
              if (row.procedureId !== procedure.id) return row;
              if (row.id === revisionId) {
                return { ...row, status: "Current" as const, approvedBy: currentUserId, approvedAt: new Date().toISOString(), reviewedBy: currentUserId };
              }
              return row.status === "Current" ? { ...row, status: "Superseded" as const } : row;
            }),
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "procedure_revision_approved", "procedure_revision", revisionId, `${procedure.code} revision ${revision.revision} approved and made current.`);
          return draft;
        });
      },
      rejectProcedureRevision(revisionId, comments) {
        setState((previous) => {
          const revision = previous.procedureRevisions.find((row) => row.id === revisionId);
          const procedure = revision ? previous.procedures.find((row) => row.id === revision.procedureId) : undefined;
          if (!revision || !procedure) return previous;
          const draft: LabState = {
            ...previous,
            procedureRevisions: previous.procedureRevisions.map((row) =>
              row.id === revisionId ? { ...row, status: "Rejected" as const, rejectedBy: currentUserId, rejectionComments: comments } : row
            ),
            notifications: [...previous.notifications],
            auditLog: [...previous.auditLog]
          };
          if (revision.assignedTo) addNotification(draft, revision.assignedTo, "SOP revision rejected", comments || `${procedure.code} revision ${revision.revision} requires correction.`, undefined);
          addAudit(draft, "procedure_revision_rejected", "procedure_revision", revisionId, `${procedure.code} revision ${revision.revision} rejected.`);
          return draft;
        });
      },

      /**
       * The next offer number, counted within its year.
       *
       * Offers are numbered SL-OF-0142/2026 and the year is part of the
       * reference, so the count restarts rather than running on from the last
       * year's total. Gaps are left alone: the highest number issued decides
       * the next one, because reusing a number would put two different offers
       * under one reference.
       */
      nextOfferNumber(year = new Date().getFullYear()) {
        const highest = state.offers
          .filter((offer) => offer.offerDate.startsWith(String(year)))
          .map((offer) => Number(offer.offerNumber.replace(/\D/g, "")))
          .filter((value) => Number.isFinite(value))
          .reduce((top, value) => Math.max(top, value), 0);
        return String(highest + 1).padStart(4, "0");
      },

      saveOffer(input) {
        if (!canGenerateOffers(currentEmail)) return undefined;
        const id = input.id ?? crypto.randomUUID();
        setState((previous) => {
          const existing = previous.offers.find((offer) => offer.id === id);
          const record: OfferRecord = {
            ...input,
            id,
            status: existing?.status ?? "Draft",
            createdBy: existing?.createdBy ?? currentUserId,
            createdAt: existing?.createdAt ?? new Date().toISOString(),
            statusChangedAt: existing?.statusChangedAt,
            notes: existing?.notes
          };
          const draft: LabState = {
            ...previous,
            offers: existing
              ? previous.offers.map((offer) => (offer.id === id ? record : offer))
              : [record, ...previous.offers],
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            existing ? "offer_regenerated" : "offer_created",
            "offer",
            id,
            `Offer SL-OF-${record.offerNumber}/${record.offerDate.slice(0, 4)} for ${record.clientName} (${record.projectName}).`
          );
          return draft;
        });
        return id;
      },

      /**
       * Moves an offer along, and on acceptance puts its client and object on
       * the books.
       *
       * Accepting is the moment a quotation becomes work, so it is the moment
       * the client and the project are worth having: filing them when the
       * offer was merely written would fill the register with prospects who
       * never said yes. From here the offer carries its project id, which is
       * what lets a month of finished work be valued at the prices this client
       * agreed to rather than at list.
       */
      setOfferStatus(id, status, notes) {
        if (!canGenerateOffers(currentEmail)) return;
        setState((previous) => {
          const offer = previous.offers.find((row) => row.id === id);
          if (!offer || (offer.status === status && notes === undefined)) return previous;

          let clients = previous.clients;
          let projects = previous.projects;
          let clientId = offer.clientId;
          let projectId = offer.projectId;
          const filed: string[] = [];

          if (status === "Pranuar" && canManageClients(currentRole)) {
            const name = offer.clientName.trim();
            const objectName = offer.projectName.trim();
            const same = (left: string, right: string) =>
              left.trim().toLocaleLowerCase("sq-AL") === right.trim().toLocaleLowerCase("sq-AL");

            // A client code is a company and an object together, not a company:
            // DESLA holds five codes and KOTARJA four, one per site. So an
            // existing code is reused only when it is already against this
            // object; a new object for the same company gets a code of its own,
            // which is what keeps a monthly summary specific to one job.
            const existing = clients.find((row) => {
              if (!same(row.clientName, name)) return false;
              if (row.id === clientId && !objectName) return true;
              return projects.some((project) => project.clientId === row.id && same(project.projectName, objectName));
            });

            let client = existing;
            if (!client && name) {
              client = {
                id: crypto.randomUUID(),
                clientCode: nextClientCode(clients),
                clientName: name,
                contactPerson: offer.values.contactPerson ?? "",
                email: /[\w.+-]+@[\w-]+\.[\w.]+/.exec(offer.values.clientContact ?? "")?.[0] ?? "",
                phone: /(\+?\d[\d\s]{6,})/.exec(offer.values.clientContact ?? "")?.[1]?.trim() ?? "",
                address: offer.values.clientAddress ?? ""
              };
              clients = sortClientsByCode([client, ...clients]);
              filed.push(`code ${client.clientCode} for ${objectName || name}`);
            }
            clientId = client?.id ?? clientId;

            if (client && objectName) {
              let project = projects.find(
                (row) => row.clientId === client!.id && same(row.projectName, objectName)
              );
              if (!project) {
                project = {
                  id: crypto.randomUUID(),
                  clientId: client.id,
                  projectName: objectName,
                  location: offer.location ?? ""
                };
                projects = [project, ...projects];
              }
              projectId = project.id;
            }
          }

          const draft: LabState = {
            ...previous,
            clients,
            projects,
            offers: previous.offers.map((row) =>
              row.id === id
                ? {
                    ...row,
                    status,
                    clientId,
                    projectId,
                    statusChangedAt: new Date().toISOString(),
                    notes: notes ?? row.notes
                  }
                : row
            ),
            auditLog: [...previous.auditLog]
          };
          addAudit(
            draft,
            "offer_status_changed",
            "offer",
            id,
            `Offer SL-OF-${offer.offerNumber} moved to ${status}${filed.length ? `; filed ${filed.join(" and ")}` : ""}.`
          );
          return draft;
        });
      },

      removeOffer(id) {
        if (!canGenerateOffers(currentEmail)) return;
        setState((previous) => {
          const offer = previous.offers.find((row) => row.id === id);
          if (!offer) return previous;
          const draft: LabState = {
            ...previous,
            offers: previous.offers.filter((row) => row.id !== id),
            auditLog: [...previous.auditLog]
          };
          addAudit(draft, "offer_removed", "offer", id, `Offer SL-OF-${offer.offerNumber} removed from the register.`);
          return draft;
        });
      },

    };
  }, [state, currentUserId, currentRole, currentEmail, saveState]);

  return <LabStoreContext.Provider value={value}>{children}</LabStoreContext.Provider>;
}

export function useLabStore() {
  const context = useContext(LabStoreContext);
  if (!context) throw new Error("useLabStore must be used inside LabStoreProvider");
  return context;
}
