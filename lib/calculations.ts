import type { StaticPlateLayerType } from "./types";

export function calculateArea(lengthMm: number, widthMm: number) {
  return round(lengthMm * widthMm, 2);
}

export function calculateCompressiveStrength(maximumLoadKn: number, areaMm2: number) {
  if (!areaMm2) return 0;
  return round((maximumLoadKn * 1000) / areaMm2, 2);
}

/**
 * Pi as the SL-RA-B-7.8/1.9.x templates write it.
 *
 * Their area formula is literally =D*D*3.14/4, not PI(). For a 19cm core that
 * is 283.39 cm2 where pi gives 283.53, and the template prints 283.39. Every
 * strength on the report divides by this area, so using the more accurate
 * constant would stop the app's figures tying out against the laboratory's own
 * sheet — which is the thing being replicated.
 */
const TEMPLATE_PI = 3.14;

export function calculateConcreteCoreResults(input: { diameterMm: number; heightMm: number; weightKg: number; loadKn: number }) {
  const diameterCm = round(input.diameterMm / 10, 2);
  const heightCm = round(input.heightMm / 10, 2);
  // Carried at full precision and rounded only for display, as the spreadsheet
  // does: rounding the area first would walk the strength off by a hair.
  const exactAreaCm2 = diameterCm ? (TEMPLATE_PI * diameterCm ** 2) / 4 : 0;
  const contactAreaCm2 = round(exactAreaCm2, 2);
  const heightDiameterRatio = diameterCm ? round(heightCm / diameterCm, 2) : 0;
  const densityKgM3 = exactAreaCm2 && heightCm ? round((input.weightKg / (exactAreaCm2 * heightCm)) * 1_000_000, 0) : 0;
  // The stress at failure, load over area. Which strength it *is* depends on
  // the core's shape, decided below — not on the label.
  const measuredStrengthMpa = exactAreaCm2 ? round((input.loadKn / exactAreaCm2) * 10, 2) : 0;
  const conversionFactor = measuredStrengthMpa < 25 ? 0.8 : 0.83;
  const ratioType: "1:1" | "1:2" = Math.abs(heightDiameterRatio - 2) < Math.abs(heightDiameterRatio - 1) ? "1:2" : "1:1";
  // A 1:2 core (height ≈ 2× diameter) behaves as a cylinder: the measured
  // stress is the cylindrical strength, and the equivalent cube strength is the
  // higher figure (cube = cyl / factor). A 1:1 core behaves as a cube: the
  // measured stress is the cubic strength, and the cylindrical equivalent is
  // the lower figure (cyl = cube × factor). Either way the cube strength is the
  // larger of the two — a cube crushes harder than the cylinder it represents.
  const cylindricalStrengthMpa =
    ratioType === "1:2" ? measuredStrengthMpa : round(measuredStrengthMpa * conversionFactor, 2);
  const cubicStrengthMpa =
    ratioType === "1:2" ? round(measuredStrengthMpa / conversionFactor, 2) : measuredStrengthMpa;
  return {
    diameterCm,
    heightCm,
    heightDiameterRatio,
    contactAreaCm2,
    densityKgM3,
    cylindricalStrengthMpa,
    conversionFactor,
    cubicStrengthMpa,
    ratioType
  };
}

export function calculateAgeDays(castingDate: string, testDate: string) {
  const cast = new Date(castingDate);
  const test = new Date(testDate);
  if (Number.isNaN(cast.getTime()) || Number.isNaN(test.getTime())) return 0;
  return Math.max(0, Math.round((test.getTime() - cast.getTime()) / 86_400_000));
}

export function calculateCircularArea(diameterMm: number) {
  if (!diameterMm) return 0;
  return round((Math.PI * diameterMm ** 2) / 4, 2);
}

export function calculateSteelStrength(loadKn: number, areaMm2: number) {
  if (!areaMm2) return 0;
  return round((loadKn * 1000) / areaMm2, 2);
}

/**
 * The gauge length a rebar's elongation is measured over: five diameters.
 *
 * EN ISO 6892-1 marks a proportional specimen at Lo = 5.65 * sqrt(So), and for
 * a round bar So = pi*d^2/4, so that whole expression collapses to 5.007 * d —
 * which is why every standard for reinforcing steel simply writes 5d, and why
 * the elongation it produces is called A5.
 *
 * It was typed by hand into the worksheet, next to the diameter it is five
 * times. 175 of the 181 specimens in the register are within rounding of 5d
 * and the six that are not all come from one worksheet, so it was never a
 * measurement — it was arithmetic somebody did at the bench, and occasionally
 * got wrong. The bar is measured; the marks follow from it.
 *
 * Takes the nominal diameter as a fallback for the same reason the area does:
 * a specimen whose actual diameter was not recorded is still a bar of its
 * nominal size.
 */
export const GAUGE_LENGTH_DIAMETERS = 5;

export function calculateInitialGaugeLength(actualDiameterMm: number, nominalDiameterMm = 0) {
  const diameterMm = actualDiameterMm || nominalDiameterMm;
  if (!diameterMm) return 0;
  return round(GAUGE_LENGTH_DIAMETERS * diameterMm, 2);
}

export function calculateElongation(initialLengthMm: number, finalLengthMm: number) {
  if (!initialLengthMm) return 0;
  return round(((finalLengthMm - initialLengthMm) / initialLengthMm) * 100, 2);
}

export function calculateUnitWeightKgPerM(weightG: number, totalLengthMm: number) {
  if (!totalLengthMm) return 0;
  return round(weightG / totalLengthMm, 3);
}

export function calculateReductionOfArea(originalAreaMm2: number, finalAreaMm2: number) {
  if (!originalAreaMm2) return 0;
  return round(((originalAreaMm2 - finalAreaMm2) / originalAreaMm2) * 100, 2);
}

export function calculateAggregateGradation(rows: Array<{ sieveSizeMm: number; retainedMassG: number }>, sampleMassG: number) {
  let cumulativeRetainedMassG = 0;
  return rows.map((row) => {
    cumulativeRetainedMassG += row.retainedMassG || 0;
    const cumulativeRetainedPercent = sampleMassG ? round((cumulativeRetainedMassG / sampleMassG) * 100, 2) : 0;
    return {
      ...row,
      cumulativeRetainedMassG: round(cumulativeRetainedMassG, 2),
      cumulativeRetainedPercent,
      cumulativePassingPercent: round(Math.max(0, 100 - cumulativeRetainedPercent), 2)
    };
  });
}

export function calculateAsphaltBitumen(input: {
  basketFilterMassG: number;
  beforeExtractionMassG: number;
  afterExtractionMassG: number;
  fillerMassG: number;
}) {
  const conglomerateMassG = round(input.beforeExtractionMassG - input.basketFilterMassG, 1);
  const aggregateMassG = round(input.afterExtractionMassG - input.basketFilterMassG + input.fillerMassG, 1);
  const bitumenMassG = round(conglomerateMassG - aggregateMassG, 1);
  return {
    ...input,
    conglomerateMassG,
    aggregateMassG,
    bitumenMassG,
    bitumenContentPercent: conglomerateMassG ? round((bitumenMassG / conglomerateMassG) * 100, 2) : 0,
    bitumenOnAggregatePercent: aggregateMassG ? round((bitumenMassG / aggregateMassG) * 100, 2) : 0
  };
}

export function calculateAsphaltMarshallDensity(input: {
  airMassG: number;
  waterMassG: number;
  ssdMassG: number;
  waterTemperatureC: number;
}) {
  const waterDensityGcm3 = round(1.00025205 + (7.59 * input.waterTemperatureC - 5.32 * input.waterTemperatureC ** 2) / 1_000_000, 5);
  const bulkDensityGcm3 = input.ssdMassG - input.waterMassG ? round((input.airMassG / (input.ssdMassG - input.waterMassG)) * waterDensityGcm3, 3) : 0;
  return { waterDensityGcm3, bulkDensityGcm3 };
}

export function calculateAsphaltMaximumDensity(input: {
  conglomerateMassG: number;
  pycnometerMassG: number;
  pycnometerWaterMassG: number;
  pycnometerSampleWaterMassG: number;
}) {
  const denominator = input.pycnometerWaterMassG + input.conglomerateMassG - input.pycnometerSampleWaterMassG;
  return denominator ? round(input.conglomerateMassG / denominator, 3) : 0;
}

export function calculateAsphaltAirVoids(maximumDensityGcm3: number, bulkDensityGcm3: number) {
  if (!maximumDensityGcm3) return 0;
  return round(((maximumDensityGcm3 - bulkDensityGcm3) / maximumDensityGcm3) * 100, 1);
}

/**
 * Marshall height correction, as the lab's own SL-RA-AS-7.8/1.4 master tabulates
 * it: the ratio that brings a specimen of some other height onto the 63.5 mm
 * reference, where the factor is exactly 1.
 */
export const MARSHALL_HEIGHT_CORRECTION: Array<[heightMm: number, coefficient: number]> = [
  [60.5, 1.084],
  [61, 1.068],
  [61.5, 1.053],
  [62, 1.038],
  [62.5, 1.025],
  [63, 1.013],
  [63.5, 1.0],
  [64, 0.988],
  [64.5, 0.975],
  [65, 0.963],
  [65.5, 0.953],
  [66, 0.943],
  [66.5, 0.934]
];

export const MARSHALL_HEIGHT_MIN_MM = MARSHALL_HEIGHT_CORRECTION[0][0];
export const MARSHALL_HEIGHT_MAX_MM = MARSHALL_HEIGHT_CORRECTION[MARSHALL_HEIGHT_CORRECTION.length - 1][0];

/** Whether a measured height is one the table above actually covers. */
export function isMarshallHeightInRange(heightMm: number) {
  return heightMm >= MARSHALL_HEIGHT_MIN_MM && heightMm <= MARSHALL_HEIGHT_MAX_MM;
}

/**
 * The factor a measured stability is multiplied by.
 *
 * This used to be the curve the spreadsheet fits in place of the table —
 * `5.2 * e^(-3.2e-6 * V)` on the specimen volume. Inside the tabulated range it
 * tracks the table to within about a percent, so it looked harmless. Two things
 * were wrong with it.
 *
 * The table is the lab's stated method and the fit is not, so every corrected
 * stability on an accredited report was computed by an undocumented curve that
 * disagrees with the document it was printed under.
 *
 * Worse, the curve has no idea where it stops being meaningful. A specimen
 * height left blank makes the volume zero, and the factor is then `5.2 * e^0`,
 * i.e. 5.2 — a sixteen kilonewton stability printed as eighty-three. That is
 * not a hypothetical: the one asphalt test in the register carries
 * `correctionCoefficient: 5.2` on all three specimens, which is this function
 * being asked for the correction at height zero.
 *
 * So: interpolate the table, and where there is no height to go on, correct by
 * nothing at all. A missing height now leaves the measured value alone instead
 * of multiplying it by five.
 */
export function calculateMarshallCorrectionCoefficient(heightMm: number) {
  if (!heightMm || heightMm <= 0) return 1;
  const table = MARSHALL_HEIGHT_CORRECTION;
  if (heightMm <= table[0][0]) return table[0][1];
  const last = table[table.length - 1];
  if (heightMm >= last[0]) return last[1];
  for (let index = 1; index < table.length; index += 1) {
    const [upperHeight, upperCoefficient] = table[index];
    if (heightMm <= upperHeight) {
      const [lowerHeight, lowerCoefficient] = table[index - 1];
      const span = upperHeight - lowerHeight;
      const ratio = span ? (heightMm - lowerHeight) / span : 0;
      return round(lowerCoefficient + ratio * (upperCoefficient - lowerCoefficient), 3);
    }
  }
  return 1;
}

export function calculateAsphaltCompaction(input: {
  specimenAirMassG: number;
  specimenParaffinAirMassG: number;
  specimenParaffinWaterMassG: number;
  paraffinSpecificGravity: number;
  maximumDensityGcm3: number;
}) {
  const paraffinMassG = input.specimenParaffinAirMassG - input.specimenAirMassG;
  const apparentDisplacedVolume = input.specimenParaffinAirMassG - input.specimenParaffinWaterMassG;
  const paraffinVolume = input.paraffinSpecificGravity ? paraffinMassG / input.paraffinSpecificGravity : 0;
  const specimenVolume = apparentDisplacedVolume - paraffinVolume;
  const bulkSpecificGravityGcm3 = specimenVolume ? round(input.specimenAirMassG / specimenVolume, 3) : 0;
  return {
    bulkSpecificGravityGcm3,
    compactionPercent: input.maximumDensityGcm3 ? round((bulkSpecificGravityGcm3 / input.maximumDensityGcm3) * 100, 1) : 0
  };
}

/** Density of the bitumen the recipe is dosed with, where none is measured. */
export const DEFAULT_BITUMEN_DENSITY_GCM3 = 1.025;

/**
 * How one trial batch of a recipe divides up.
 *
 * The dosage is a percentage of the whole batch, not of the aggregate, so the
 * aggregate is what is left after the bitumen is taken out. The master does the
 * same thing but spreads it over a row of columns whose references drift —
 * three of the five dosage columns reach for the fraction percentage with a
 * relative reference, one with an absolute, and adding a sixth dosage would
 * silently read the wrong row. One dosage, one function.
 */
export function calculateJobMixDosageMasses(specimenMassG: number, bitumenPercent: number) {
  const bitumenMassG = round((specimenMassG * bitumenPercent) / 100, 1);
  return { bitumenMassG, aggregateMassG: round(specimenMassG - bitumenMassG, 1) };
}

/** The weigh-out for each aggregate fraction of one trial batch. */
export function calculateJobMixFractionMasses(
  aggregateMassG: number,
  fractions: Array<{ proportionPercent: number }>
) {
  return fractions.map((fraction) => round((aggregateMassG * fraction.proportionPercent) / 100, 2));
}

/**
 * Voids in the mineral aggregate, as the lab's density master computes it:
 * the air voids plus the volume the binder occupies.
 */
export function calculateJobMixVma(
  airVoidsPercent: number,
  bitumenPercent: number,
  bulkDensityGcm3: number,
  bitumenDensityGcm3 = DEFAULT_BITUMEN_DENSITY_GCM3
) {
  if (!bitumenDensityGcm3) return 0;
  return round(airVoidsPercent + (bitumenPercent * bulkDensityGcm3) / bitumenDensityGcm3, 1);
}

export interface JobMixOptimumCandidate {
  basis: "max-stability" | "max-density" | "target-air-voids";
  bitumenPercent: number;
  value: number;
}

/**
 * The dosages a Marshall mix design points at, and deliberately not a verdict.
 *
 * Maximum stability, maximum density and the target air-void content rarely
 * land on the same dosage, and which one governs is a judgement about the job —
 * traffic, layer, the client's specification. So this reports the three
 * candidates and leaves the choice to be recorded by the person making it,
 * rather than averaging them into a number that looks derived.
 */
export function jobMixOptimumCandidates(
  dosages: Array<{
    bitumenPercent: number;
    averageCorrectedStabilityKn: number;
    averageBulkDensityGcm3: number;
    airVoidsPercent: number;
  }>,
  targetAirVoidsPercent = 4
): JobMixOptimumCandidate[] {
  const usable = dosages.filter((dosage) => dosage.bitumenPercent > 0);
  if (!usable.length) return [];
  const candidates: JobMixOptimumCandidate[] = [];
  const byStability = usable.filter((dosage) => dosage.averageCorrectedStabilityKn > 0);
  if (byStability.length) {
    const best = byStability.reduce((a, b) => (b.averageCorrectedStabilityKn > a.averageCorrectedStabilityKn ? b : a));
    candidates.push({ basis: "max-stability", bitumenPercent: best.bitumenPercent, value: best.averageCorrectedStabilityKn });
  }
  const byDensity = usable.filter((dosage) => dosage.averageBulkDensityGcm3 > 0);
  if (byDensity.length) {
    const best = byDensity.reduce((a, b) => (b.averageBulkDensityGcm3 > a.averageBulkDensityGcm3 ? b : a));
    candidates.push({ basis: "max-density", bitumenPercent: best.bitumenPercent, value: best.averageBulkDensityGcm3 });
  }
  const byVoids = usable.filter((dosage) => dosage.airVoidsPercent > 0);
  if (byVoids.length) {
    const best = byVoids.reduce((a, b) =>
      Math.abs(b.airVoidsPercent - targetAirVoidsPercent) < Math.abs(a.airVoidsPercent - targetAirVoidsPercent) ? b : a
    );
    candidates.push({ basis: "target-air-voids", bitumenPercent: best.bitumenPercent, value: best.airVoidsPercent });
  }
  return candidates;
}

export function calculateLosAngelesResults(rows: Array<{ fractionMassG: number }>, retainedOnOnePointSixMmG: number) {
  const totalMassG = round(rows.reduce((sum, row) => sum + (row.fractionMassG || 0), 0), 1);
  const passingOnePointSixMmG = round(Math.max(0, totalMassG - retainedOnOnePointSixMmG), 1);
  const fragmentationLossPercent = totalMassG ? round((passingOnePointSixMmG / totalMassG) * 100, 1) : 0;
  return { totalMassG, passingOnePointSixMmG, fragmentationLossPercent };
}

export function calculateFreezeThawMassLoss(initialDryMassG: number, finalDryMassG: number) {
  if (!initialDryMassG) return 0;
  return round(((initialDryMassG - finalDryMassG) / initialDryMassG) * 100, 2);
}

export function calculateAcvPercent(totalDrySampleMassG: number, passingTwoPointThirtySixMmMassG: number) {
  if (!totalDrySampleMassG) return 0;
  return round((passingTwoPointThirtySixMmMassG / totalDrySampleMassG) * 100, 2);
}

export function calculateDensityAbsorption(input: {
  ovenDryMassG: number;
  ssdMassG: number;
  pycnometerWaterMassG: number;
  pycnometerWaterSampleMassG: number;
}) {
  const volumeSsd = input.pycnometerWaterMassG + input.ssdMassG - input.pycnometerWaterSampleMassG;
  const volumeOvenDry = input.pycnometerWaterMassG + input.ovenDryMassG - input.pycnometerWaterSampleMassG;
  return {
    absorptionPercent: input.ovenDryMassG ? round(((input.ssdMassG - input.ovenDryMassG) / input.ovenDryMassG) * 100, 2) : 0,
    ovenDryBulkDensity: volumeSsd ? round(input.ovenDryMassG / volumeSsd, 3) : 0,
    ssdBulkDensity: volumeSsd ? round(input.ssdMassG / volumeSsd, 3) : 0,
    apparentDensity: volumeOvenDry ? round(input.ovenDryMassG / volumeOvenDry, 3) : 0
  };
}

export function calculateFillerParticleDensity(input: {
  liquidDensity: number;
  emptyPycnometerMassG: number;
  pycnometerSampleMassG: number;
  pycnometerSampleLiquidMassG: number;
  pycnometerVolumeMl: number;
}) {
  if (!input.liquidDensity) return 0;
  const fillerMass = input.pycnometerSampleMassG - input.emptyPycnometerMassG;
  const displacedVolume = input.pycnometerVolumeMl - (input.pycnometerSampleLiquidMassG - input.pycnometerSampleMassG) / input.liquidDensity;
  return displacedVolume ? round(fillerMass / displacedVolume, 3) : 0;
}

export function calculateShapeIndex(testPortionMassG: number, nonCubicalMassG: number) {
  if (!testPortionMassG) return 0;
  return round((nonCubicalMassG / testPortionMassG) * 100, 1);
}

export function calculateFlakinessPercent(retainedMassG: number, passingBarSieveMassG: number) {
  if (!retainedMassG) return 0;
  return round((passingBarSieveMassG / retainedMassG) * 100, 1);
}

export function calculateBulkDensity(containerSampleMassKg: number, emptyContainerMassKg: number, containerCapacityM3: number) {
  if (!containerCapacityM3) return 0;
  return round(((containerSampleMassKg - emptyContainerMassKg) / containerCapacityM3) / 1000, 3);
}

export function calculateVoidsPercent(specificDensityMgM3: number, bulkDensityMgM3: number) {
  if (!specificDensityMgM3) return 0;
  return round(((specificDensityMgM3 - bulkDensityMgM3) / specificDensityMgM3) * 100, 1);
}

export function calculateMoisturePercent(emptyDishMassG: number, dishWetSampleMassG: number, dishDrySampleMassG: number) {
  const drySampleMass = dishDrySampleMassG - emptyDishMassG;
  if (!drySampleMass) return 0;
  return round(((dishWetSampleMassG - dishDrySampleMassG) / drySampleMass) * 100, 1);
}

export function calculateFinesPercent(sampleMassG: number, retained0063MassG: number) {
  if (!sampleMassG) return 0;
  return round(((sampleMassG - retained0063MassG) / sampleMassG) * 100, 1);
}

export function calculateSandEquivalent(clayReadingMm: number, sandReadingMm: number) {
  if (!clayReadingMm) return 0;
  return round((sandReadingMm / clayReadingMm) * 100, 0);
}

export function calculateSoundnessLossPercent(initialMassG: number, finalRetainedMassG: number) {
  if (!initialMassG) return 0;
  return round(((initialMassG - finalRetainedMassG) / initialMassG) * 100, 2);
}

export function calculateFlexuralStrengthMpa(maximumLoadKn: number, spanMm: number, widthMm: number, thicknessMm: number) {
  if (!spanMm || !widthMm || !thicknessMm) return 0;
  return round((maximumLoadKn * 1000 * spanMm) / (widthMm * thicknessMm ** 2), 2);
}

export function calculateSpecimenVolumeM3(lengthMm: number, widthMm: number, thicknessMm: number) {
  return round((lengthMm * widthMm * thicknessMm) / 1_000_000_000, 6);
}

export function calculateApparentDensityKgM3(weightKg: number, volumeM3: number) {
  if (!volumeM3) return 0;
  return round(weightKg / volumeM3, 0);
}

export function calculateConcreteDensityKgM3(massKg: number, volumeM3: number) {
  if (!volumeM3) return 0;
  return round(massKg / volumeM3, 0);
}

export function calculateIrregularVolumeM3(airMassKg: number, waterMassKg: number, waterDensityKgM3: number) {
  if (!waterDensityKgM3) return 0;
  return round((airMassKg - waterMassKg) / waterDensityKgM3, 6);
}

export function calculateIndirectTensileStrengthMpa(maximumLoadN: number, contactLengthMm: number, crossSectionMm: number) {
  if (!contactLengthMm || !crossSectionMm) return 0;
  return round((2 * maximumLoadN) / (Math.PI * contactLengthMm * crossSectionMm), 2);
}

export function calculateThermalVolumeM3(lengthMm: number, widthMm: number, thicknessMm: number) {
  return round((lengthMm * widthMm * thicknessMm) / 1_000_000_000, 6);
}

/**
 * Decimal places on a thermal insulation result are the controlled form's,
 * not a programmer's taste.
 *
 * SL-RA-PT-7.8/1 prints each row to a fixed width - density to two places,
 * short-term water absorption to three - and those widths carry information.
 * An EPS board absorbs about 0.049 kg/m2, so rounding that to two places
 * reports 0.05 for every specimen and an average of 0.05, which is not a
 * measurement, it is the nearest round number. Density at one place turns
 * 20.57, 20.98, 20.61, 20.74, 20.26 into 20.6, 21.0, 20.6, 20.7, 20.3.
 */
export function calculateThermalApparentDensityKgM3(massKg: number, volumeM3: number) {
  if (!volumeM3) return 0;
  return round(massKg / volumeM3, 2);
}

export function calculateThermalAbsorptionKgM2(massBeforeKg: number, massAfterKg: number, lengthMm: number, widthMm: number) {
  const areaM2 = (lengthMm * widthMm) / 1_000_000;
  if (!areaM2) return 0;
  return round((massAfterKg - massBeforeKg) / areaM2, 3);
}

export function calculateCompressionStressKpa(forceN: number, lengthMm: number, widthMm: number) {
  const areaMm2 = lengthMm * widthMm;
  if (!areaMm2) return 0;
  return round((forceN / areaMm2) * 1000, 1);
}

export function calculateCompressionDeformationPercent(displacementMm: number, initialThicknessMm: number) {
  if (!initialThicknessMm) return 0;
  return round((displacementMm / initialThicknessMm) * 100, 1);
}

export function calculateWaterDemandPercent(waterMassG: number, cementMassG: number) {
  if (!cementMassG) return 0;
  return round((waterMassG / cementMassG) * 100, 1);
}

export function calculateMinutesBetweenTimes(startTime: string, endTime: string) {
  const parse = (value: string) => {
    const [hours = "0", minutes = "0", seconds = "0"] = value.split(":");
    return Number(hours) * 60 + Number(minutes) + Number(seconds) / 60;
  };
  if (!startTime || !endTime) return 0;
  const start = parse(startTime);
  const end = parse(endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return round(end >= start ? end - start : end + 1440 - start, 0);
}

export function calculateExpansionMm(readingAtStartMm: number, readingAtAmbientMm: number) {
  return round(readingAtAmbientMm - readingAtStartMm, 1);
}

export function calculateCementStrengthMpa(loadKn: number, areaMm2: number) {
  if (!areaMm2) return 0;
  return round((loadKn / areaMm2) * 1000, 2);
}

export function calculateBlaineDensity(sampleMassG: number, displacedWaterMassG: number, waterDensityGcm3: number) {
  if (!displacedWaterMassG) return 0;
  return round((sampleMassG / displacedWaterMassG) * waterDensityGcm3, 3);
}

export function calculateBlaineBedVolumeCm3(internalCellHeightMm: number, plungerLengthMm: number, cellRadiusMm: number) {
  const bedHeightMm = internalCellHeightMm - plungerLengthMm;
  if (!bedHeightMm || !cellRadiusMm) return 0;
  return round((bedHeightMm * cellRadiusMm ** 2 * Math.PI) / 1000, 3);
}

export function calculateBlaineSampleMassG(porosity: number, densityGcm3: number, bedVolumeCm3: number) {
  return round(porosity * densityGcm3 * bedVolumeCm3, 3);
}

export function calculateBlaineBsEnConstant(referenceSurfaceCm2G: number, referenceDensityGcm3: number, porosity: number, referenceTimeS: number, airViscosity: number) {
  if (!porosity || !referenceTimeS) return 0;
  return round((referenceSurfaceCm2G * referenceDensityGcm3 * (1 - porosity) * Math.sqrt(10 * airViscosity)) / (Math.sqrt(porosity ** 3) * Math.sqrt(referenceTimeS)), 3);
}

export function calculateBlaineBsEnSurface(constantK: number, densityGcm3: number, porosity: number, measuredTimeS: number, airViscosity: number) {
  if (!densityGcm3 || !porosity || porosity === 1 || !airViscosity) return 0;
  return round((constantK / densityGcm3) * (Math.sqrt(porosity ** 3) / (1 - porosity)) * (Math.sqrt(measuredTimeS) / Math.sqrt(10 * airViscosity)), 0);
}

export function calculateBlaineAstmBedVolumeCm3(fullMercuryMassG: number, emptyMercuryMassG: number, mercuryDensityGcm3: number) {
  if (!mercuryDensityGcm3) return 0;
  return round((fullMercuryMassG - emptyMercuryMassG) / mercuryDensityGcm3, 3);
}

export function calculateBlaineAstmConstant(referenceSurfaceCm2G: number, referenceTimeS: number) {
  if (!referenceTimeS) return 0;
  return round(referenceSurfaceCm2G / Math.sqrt(referenceTimeS), 3);
}

export function calculateBlaineAstmSurface(constantK: number, measuredTimeS: number) {
  if (!measuredTimeS) return 0;
  return round(constantK * Math.sqrt(measuredTimeS), 0);
}

export function calculateChloridePercent(silverNitrateVolumeMl: number, waterAggregateRatio: number) {
  return round(0.01 * 0.03545 * silverNitrateVolumeMl * waterAggregateRatio * 4, 3);
}

export function calculateWaterSolubleSulfateSo3Percent(waterAggregateRatio: number, calcinedMaterialMassG: number) {
  return round(2 * waterAggregateRatio * 0.343 * calcinedMaterialMassG, 3);
}

export function calculateAcidSolubleSulfateSo3Percent(sampleMassG: number, calcinedMaterialMassG: number) {
  if (!sampleMassG) return 0;
  return round((calcinedMaterialMassG / sampleMassG) * 34.3, 3);
}

export function calculateSulfateSo4FromSo3(so3Percent: number) {
  return round(so3Percent * 1.2, 3);
}

export function calculateMortarFlexuralStrengthMpa(loadKn: number, spanMm: number, widthMm: number, heightMm: number) {
  if (!spanMm || !widthMm || !heightMm) return 0;
  return round((1.5 * loadKn * 1000 * spanMm) / (widthMm * heightMm ** 2), 2);
}

export function calculateMortarFreshDensityKgM3(emptyContainerMassG: number, filledContainerMassG: number, containerVolumeL: number) {
  if (!containerVolumeL) return 0;
  return round((filledContainerMassG - emptyContainerMassG) / containerVolumeL, 0);
}

export function calculateMortarDryDensityKgM3(dryMassG: number, lengthMm: number, widthMm: number, heightMm: number) {
  const volumeM3 = (lengthMm * widthMm * heightMm) / 1_000_000_000;
  if (!volumeM3) return 0;
  return round((dryMassG / 1000) / volumeM3, 0);
}

export function calculateMortarAdhesionStrengthMpa(forceN: number, areaMm2: number) {
  if (!areaMm2) return 0;
  return round(forceN / areaMm2, 2);
}

export function averageNumbers(values: number[], decimals = 3) {
  const valid = values.filter((value) => Number.isFinite(value));
  if (!valid.length) return 0;
  return round(valid.reduce((sum, value) => sum + value, 0) / valid.length, decimals);
}

/**
 * The average of what was actually measured, over a fixed row of cells.
 *
 * A report row with five sample columns holds a zero wherever nothing was
 * measured, and a zero is not a reading: averaging it in divides a real
 * total by a made-up count. Three boards 1000 mm long came out as 600 mm on
 * the thermal insulation certificate for exactly that reason, and the
 * densities of three samples averaged to 10.60 kg/m3 against a true 17.70.
 *
 * None of these quantities can legitimately be zero - a board has a length,
 * a density and a compressive strength, and an insulation product absorbs
 * some water - so a zero can be read as an empty cell without ambiguity.
 */
export function averageMeasured(values: number[], decimals = 3) {
  return averageNumbers(values.filter((value) => value), decimals);
}

export function averageDays(rows: Array<{ start?: string; end?: string }>) {
  const durations = rows
    .map((row) => {
      if (!row.start || !row.end) return undefined;
      const start = new Date(row.start).getTime();
      const end = new Date(row.end).getTime();
      if (Number.isNaN(start) || Number.isNaN(end)) return undefined;
      return Math.max(0, (end - start) / 86_400_000);
    })
    .filter((value): value is number => typeof value === "number");
  if (!durations.length) return 0;
  return round(durations.reduce((sum, value) => sum + value, 0) / durations.length, 1);
}

export function round(value: number, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * BS EN 480-8 — conventional dry material content of a concrete admixture.
 *
 * The technician types three weighings per determination; everything else is
 * derived here rather than in the form, so the arithmetic is in one place and
 * can be checked.
 *
 * A determination only counts toward the mean when it has a real sample mass
 * and a dried mass. A blank weighing reads as `undefined`, not zero — a cube
 * test once reported 7.92 MPa instead of 31.69 because empty inputs became
 * genuine zeros and were averaged in.
 */
export function deriveAdmixtureDetermination(input: {
  dishMassG?: number;
  dishPlusSampleMassG?: number;
  dishPlusDriedMassG?: number;
}) {
  const { dishMassG, dishPlusSampleMassG, dishPlusDriedMassG } = input;
  const hasDish = typeof dishMassG === "number" && Number.isFinite(dishMassG);

  const sampleMassG =
    hasDish && typeof dishPlusSampleMassG === "number" && Number.isFinite(dishPlusSampleMassG)
      ? round(dishPlusSampleMassG - dishMassG, 4)
      : undefined;

  const driedMassG =
    hasDish && typeof dishPlusDriedMassG === "number" && Number.isFinite(dishPlusDriedMassG)
      ? round(dishPlusDriedMassG - dishMassG, 4)
      : undefined;

  const dryMaterialPercent =
    typeof sampleMassG === "number" && sampleMassG > 0 && typeof driedMassG === "number" && driedMassG >= 0
      ? round((driedMassG / sampleMassG) * 100, 2)
      : undefined;

  return { sampleMassG, driedMassG, dryMaterialPercent };
}

/** Mean of the determinations that were actually completed. Returns undefined
 *  rather than 0 when none were, so a partial test cannot report a number. */
export function averageAdmixtureDryMaterial(values: Array<number | undefined>) {
  const usable = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value) && value > 0);
  if (!usable.length) return undefined;
  return round(usable.reduce((sum, value) => sum + value, 0) / usable.length, 2);
}

/**
 * BS EN 480-8 asks for the determinations to agree. Flags a spread the
 * technician should look at before the result is reported, rather than
 * silently averaging two numbers that disagree.
 */
export function admixtureDeterminationsDisagree(values: Array<number | undefined>, allowedSpreadPercent = 1) {
  const usable = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value) && value > 0);
  if (usable.length < 2) return false;
  return Math.max(...usable) - Math.min(...usable) > allowedSpreadPercent;
}

// --- Masonry units, BS EN 772-1 / -13 / -16 / -21 -------------------------

const finiteNumber = (value?: number): value is number => typeof value === "number" && Number.isFinite(value);

/**
 * Mean of the specimens that carry a value for this column.
 *
 * Zeros are kept, because zero is a legitimate reading (an absorption of
 * 0.0 %) whereas a missing reading is not. Returns undefined
 * when nothing was measured, so a half-finished test reports a blank rather
 * than a number.
 */
export function averageOptionalColumn(values: Array<number | undefined>, decimals = 2) {
  const usable = values.filter(finiteNumber);
  if (!usable.length) return undefined;
  return round(usable.reduce((sum, value) => sum + value, 0) / usable.length, decimals);
}

/**
 * Everything derivable from one masonry unit's measurements.
 *
 * Each result appears only when the readings it needs are present, so a unit
 * that was weighed but not crushed reports a density and no strength.
 */
export function deriveMasonryUnitSpecimen(
  input: {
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
  },
  factors: { shapeFactorDelta?: number; conditioningFactor?: number } = {}
) {
  const {
    lengthMm,
    widthMm,
    heightMm,
    sumLongitudinalMm,
    sumTransverseMm,
    dryMassG,
    saturatedMassG,
    voidVolumeMm3,
    maximumLoadKn
  } = input;

  // BS EN 772-16 — gross (total) volume from the measured dimensions.
  const grossVolumeMm3 =
    finiteNumber(lengthMm) && finiteNumber(widthMm) && finiteNumber(heightMm) && lengthMm > 0 && widthMm > 0 && heightMm > 0
      ? round(lengthMm * widthMm * heightMm, 0)
      : undefined;

  // Net volume: use the directly-measured net volume when given, otherwise
  // derive it as gross volume minus the measured void volume (perforated units).
  const netVolumeMm3 =
    finiteNumber(input.netVolumeMm3) && input.netVolumeMm3 > 0
      ? input.netVolumeMm3
      : finiteNumber(grossVolumeMm3) && finiteNumber(voidVolumeMm3) && grossVolumeMm3 - voidVolumeMm3 > 0
        ? round(grossVolumeMm3 - voidVolumeMm3, 0)
        : undefined;

  // BS EN 772-13 — g / mm3 to kg/m3 is a factor of 1e6.
  const grossDryDensityKgM3 =
    finiteNumber(dryMassG) && finiteNumber(grossVolumeMm3) && grossVolumeMm3 > 0
      ? round((dryMassG * 1_000_000) / grossVolumeMm3, 0)
      : undefined;

  const netDryDensityKgM3 =
    finiteNumber(dryMassG) && finiteNumber(netVolumeMm3) && netVolumeMm3 > 0
      ? round((dryMassG * 1_000_000) / netVolumeMm3, 0)
      : undefined;

  // BS EN 772-13 — moisture / water content against the dry mass.
  const waterAbsorptionPercent =
    finiteNumber(dryMassG) && dryMassG > 0 && finiteNumber(saturatedMassG)
      ? round(((saturatedMassG - dryMassG) / dryMassG) * 100, 2)
      : undefined;

  // BS EN 772-16 — combined thickness of webs+shells as a % of the overall
  // dimension: longitudinal against the length, transverse against the width.
  const combinedThicknessLongitudinalPercent =
    finiteNumber(sumLongitudinalMm) && finiteNumber(lengthMm) && lengthMm > 0
      ? round((sumLongitudinalMm / lengthMm) * 100, 2)
      : undefined;
  const combinedThicknessTransversePercent =
    finiteNumber(sumTransverseMm) && finiteNumber(widthMm) && widthMm > 0
      ? round((sumTransverseMm / widthMm) * 100, 2)
      : undefined;

  // BS EN 772-1 — strength is failure load over the measured loaded (bearing)
  // area. The area is measured; fall back to length x width only if it was not
  // entered.
  const loadedAreaMm2 =
    finiteNumber(input.loadedAreaMm2) && input.loadedAreaMm2 > 0
      ? round(input.loadedAreaMm2, 0)
      : finiteNumber(lengthMm) && finiteNumber(widthMm) && lengthMm > 0 && widthMm > 0
        ? round(lengthMm * widthMm, 0)
        : undefined;

  const compressiveStrengthMpa =
    finiteNumber(maximumLoadKn) && finiteNumber(loadedAreaMm2) && loadedAreaMm2 > 0
      ? round((maximumLoadKn * 1000) / loadedAreaMm2, 2)
      : undefined;

  // Normalised strength needs both factors from the standard. Absent either,
  // the strength stands unnormalised rather than being silently multiplied by 1.
  const { shapeFactorDelta, conditioningFactor } = factors;
  const normalisedStrengthMpa =
    finiteNumber(compressiveStrengthMpa) && finiteNumber(shapeFactorDelta) && finiteNumber(conditioningFactor)
      ? round(compressiveStrengthMpa * shapeFactorDelta * conditioningFactor, 2)
      : undefined;

  return {
    grossVolumeMm3,
    netVolumeMm3,
    grossDryDensityKgM3,
    netDryDensityKgM3,
    waterAbsorptionPercent,
    combinedThicknessLongitudinalPercent,
    combinedThicknessTransversePercent,
    loadedAreaMm2,
    compressiveStrengthMpa,
    normalisedStrengthMpa
  };
}

/**
 * Deviation of a measured mean dimension from the declared one, in mm.
 * BS EN 772-16 reports the unit against what the manufacturer declared.
 */
export function masonryDimensionDeviation(measured?: number, declared?: number) {
  if (!finiteNumber(measured) || !finiteNumber(declared)) return undefined;
  return round(measured - declared, 1);
}

// --- Water for concrete, BS EN 1008 / EN 196-2 / EN ISO 10523 / ISO 758 ----

/** Density of distilled water at 20 °C, g/ml — the worksheet's default. */
export const WATER_DENSITY_20C_G_ML = 0.9982;
/** Density of air, g/ml — the worksheet's default. */
export const AIR_DENSITY_G_ML = 0.0012;

/**
 * Mass percent to mg/l, taking one litre of water as 1000 g.
 * 0.1 % lands on BS EN 1008's 1000 mg/l chloride limit, which is the check
 * that this is the intended reading of the worksheet.
 */
export const PERCENT_TO_MG_PER_L = 10_000;

/**
 * The sulfate worksheet's gravimetric factor of 34.3 is SO3/BaSO4
 * (80.06 / 233.39), so it yields sulfur trioxide, not sulfate. The report
 * column, and BS EN 1008's 2000 mg/l limit, are both SO4-2, so the SO3 result
 * is converted by the mass ratio below. The worksheet still shows SO3; only
 * the reported figure is converted.
 */
const SO3_MOLAR_MASS = 80.06;
const SO4_MOLAR_MASS = 96.06;
export const SO4_PER_SO3 = SO4_MOLAR_MASS / SO3_MOLAR_MASS;

const finiteWater = (value?: number): value is number => typeof value === "number" && Number.isFinite(value);

/**
 * ISO 758 — density of the water, by weighing the sample against the same
 * volume of distilled water and correcting for the buoyancy of air.
 * A = air density x m2; density = (m1 + A) / (m2 + A) x water density.
 */
export function deriveWaterDensityRun(input: {
  sampleMassG?: number;
  distilledWaterMassG?: number;
  waterDensityGMl?: number;
  airDensityGMl?: number;
}) {
  const m1 = input.sampleMassG;
  const m2 = input.distilledWaterMassG;
  const rho = input.waterDensityGMl ?? WATER_DENSITY_20C_G_ML;
  const rhoAir = input.airDensityGMl ?? AIR_DENSITY_G_ML;

  const correctionFactorA = finiteWater(m2) && finiteWater(rhoAir) ? round(rhoAir * m2, 5) : undefined;

  const densityGMl =
    finiteWater(m1) && finiteWater(m2) && finiteWater(correctionFactorA) && finiteWater(rho) && m2 + correctionFactorA !== 0
      ? round(((m1 + correctionFactorA) / (m2 + correctionFactorA)) * rho, 4)
      : undefined;

  // The worksheet works in g/ml; the report column is kg/m3.
  const densityKgM3 = finiteWater(densityGMl) ? round(densityGMl * 1000, 1) : undefined;

  return { correctionFactorA, densityGMl, densityKgM3 };
}

/**
 * EN 196-2 — chlorides by silver nitrate titration against a blank.
 * The worksheet's formula, verbatim: 0.8865 x ((V0 - V1) / (V0 x m)).
 */
export function deriveWaterChlorideRun(input: {
  sampleMassG?: number;
  blankAgNo3Ml?: number;
  sampleAgNo3Ml?: number;
}) {
  const { sampleMassG: m, blankAgNo3Ml: v0, sampleAgNo3Ml: v1 } = input;

  const chloridePercent =
    finiteWater(m) && m > 0 && finiteWater(v0) && v0 > 0 && finiteWater(v1)
      ? round(0.8865 * ((v0 - v1) / (v0 * m)), 4)
      : undefined;

  const chlorideMgL = finiteWater(chloridePercent) ? round(chloridePercent * PERCENT_TO_MG_PER_L, 1) : undefined;

  return { chloridePercent, chlorideMgL };
}

/**
 * EN 196-2 — sulfates gravimetrically as barium sulfate.
 * m3 = m2 - m1; SO3 % = 34.3 x (m3 / m0); sulfate follows by mass ratio.
 */
export function deriveWaterSulfateRun(input: {
  sampleMassG?: number;
  emptyCrucibleG?: number;
  crucibleAndResidueG?: number;
}) {
  const { sampleMassG: m0, emptyCrucibleG: m1, crucibleAndResidueG: m2 } = input;

  const bariumSulfateMassG = finiteWater(m1) && finiteWater(m2) ? round(m2 - m1, 5) : undefined;

  const sulfurTrioxidePercent =
    finiteWater(m0) && m0 > 0 && finiteWater(bariumSulfateMassG)
      ? round(34.3 * (bariumSulfateMassG / m0), 4)
      : undefined;

  const sulfatePercent = finiteWater(sulfurTrioxidePercent) ? round(sulfurTrioxidePercent * SO4_PER_SO3, 4) : undefined;
  const sulfateMgL = finiteWater(sulfatePercent) ? round(sulfatePercent * PERCENT_TO_MG_PER_L, 1) : undefined;

  return { bariumSulfateMassG, sulfurTrioxidePercent, sulfatePercent, sulfateMgL };
}

/**
 * Mean of the runs that were actually completed, so a single-run test reports
 * that run rather than half of it, and an empty section reports nothing.
 */
export function averageWaterRuns(values: Array<number | undefined>, decimals = 2) {
  const usable = values.filter(finiteWater);
  if (!usable.length) return undefined;
  return round(usable.reduce((sum, value) => sum + value, 0) / usable.length, decimals);
}

// --- Rebound hammer (sclerometer), SL-RA-PJ-7.8/1.3 ----------------------

const finiteReading = (value?: number): value is number => typeof value === "number" && Number.isFinite(value);

/**
 * What the laboratory's template does with a set of hammer readings.
 *
 * The template's own formula is AVERAGE over the working column, and the
 * strength comes from Rck typed off the instrument's curve with a mean error
 * either side. That is reproduced here rather than the median-and-discard rule
 * in BS EN 12504-2 — which figure the laboratory reports is its call, not the
 * app's, and the app should not quietly report something different from the
 * sheet the technician fills in.
 *
 * A blow that was not struck is left out of both the count and the average, so
 * a part-finished location cannot read as a low rebound number.
 */
export function deriveSclerometerResults(input: {
  readings: Array<number | undefined>;
  cubeStrengthRck?: number;
  meanError?: number;
}) {
  const taken = input.readings.filter(finiteReading);

  const reboundCount = taken.length || undefined;
  const averageRebound = taken.length
    ? round(taken.reduce((sum, value) => sum + value, 0) / taken.length, 1)
    : undefined;

  const { cubeStrengthRck: rck, meanError: delta } = input;
  const strengthMax = finiteReading(rck) && finiteReading(delta) ? round(rck + delta, 2) : undefined;
  const strengthMin = finiteReading(rck) && finiteReading(delta) ? round(rck - delta, 2) : undefined;

  return { reboundCount, averageRebound, strengthMax, strengthMin };
}

/**
 * Static plate load test (CNR B.U. 146), one point.
 *
 * Every figure the template prints is derived here from the raw gauge readings,
 * so the report ties out against the laboratory's "Load plate" sheet:
 *
 *   - Force      F  = 1000·σ·πD²/4 (kN), with σ in MN/m² and D in m.
 *   - Settlement each gauge moves (previous reading − current), per step; the
 *     first step is the reference and reads zero.
 *   - Average   the mean of the three gauge settlements at that step.
 *   - Progressive the running sum of those means — the settlement curve.
 *   - Modulus   Me = D / [10·(S_high − S_low)], D in mm, read over the fixed
 *     0.10 MN/m² step the layer selects (0.05→0.15 natural, 0.15→0.25 sub-base,
 *     0.25→0.35 base). The 10 is 1/0.10, so it is the same for every layer.
 */
const STATIC_PLATE_MODULUS_STEP: Record<StaticPlateLayerType, { low: number; high: number }> = {
  natural: { low: 0.05, high: 0.15 },
  subbase: { low: 0.15, high: 0.25 },
  base: { low: 0.25, high: 0.35 }
};

export function deriveStaticPlateResults(
  input: {
    rows: Array<{ pressureMpa?: number; reading1?: number; reading2?: number; reading3?: number }>;
    layerType?: StaticPlateLayerType;
  },
  plateDiameterM = 0.3
) {
  const area = (Math.PI * plateDiameterM * plateDiameterM) / 4;

  let progressive = 0;
  const rows = input.rows.map((row, index) => {
    const forceKn = finiteNumber(row.pressureMpa) ? round(1000 * row.pressureMpa * area, 2) : undefined;

    // The first step is the datum: its settlement is zero by definition, and
    // every later step is measured as how far each gauge has moved since the one
    // before it (the gauge winds down as the plate sinks, so previous − current).
    const prev = input.rows[index - 1];
    const step = (current?: number, before?: number) =>
      index === 0 ? 0 : finiteNumber(current) && finiteNumber(before) ? round(before - current, 2) : undefined;
    const settlement1 = step(row.reading1, prev?.reading1);
    const settlement2 = step(row.reading2, prev?.reading2);
    const settlement3 = step(row.reading3, prev?.reading3);

    const settlements = [settlement1, settlement2, settlement3].filter(finiteNumber);
    const averageSettlement = settlements.length
      ? round(settlements.reduce((sum, value) => sum + value, 0) / settlements.length, 2)
      : undefined;

    if (finiteNumber(averageSettlement)) progressive = round(progressive + averageSettlement, 2);
    const progressiveSettlement = finiteNumber(averageSettlement) ? progressive : undefined;

    return {
      ...row,
      forceKn,
      settlement1,
      settlement2,
      settlement3,
      averageSettlement,
      progressiveSettlement
    };
  });

  // The modulus is read between two pressures fixed by the layer. The settlement
  // at each is the progressive settlement on the row carrying that pressure.
  const { low, high } = STATIC_PLATE_MODULUS_STEP[input.layerType ?? "subbase"];
  const settlementAt = (pressure: number) =>
    rows.find((row) => finiteNumber(row.pressureMpa) && Math.abs(row.pressureMpa - pressure) < 1e-9)
      ?.progressiveSettlement;
  const settlementLow = settlementAt(low);
  const settlementHigh = settlementAt(high);

  const diameterMm = plateDiameterM * 1000;
  const modulusMpa =
    finiteNumber(settlementLow) && finiteNumber(settlementHigh) && settlementHigh - settlementLow > 0
      ? round(diameterMm / (10 * (settlementHigh - settlementLow)), 2)
      : undefined;

  return { rows, settlementLow, settlementHigh, modulusMpa };
}

/**
 * Dynamic plate (light weight deflectometer, TP BF-StB Part B 8.3).
 *
 * Each measuring drop records the settlement amplitude Sc (mm) and the
 * settlement velocity v (mm/s) the instrument reports. Derived here:
 *   - Ratio    Sc/v per drop, expressed in ms (× 1000) as the template prints it.
 *   - Averages the means of Sc, v and Sc/v across the drops.
 * The dynamic deformation modulus Evd is read directly off the instrument and
 * passed through unchanged — it is not recomputed here.
 */
export function deriveDynamicPlateResults(input: {
  drops: Array<{ settlementMm?: number; velocityMmS?: number }>;
}) {
  const drops = input.drops.map((drop) => {
    const ratioMs =
      finiteNumber(drop.settlementMm) && finiteNumber(drop.velocityMmS) && drop.velocityMmS !== 0
        ? round((drop.settlementMm / drop.velocityMmS) * 1000, 4)
        : undefined;
    return { ...drop, ratioMs };
  });

  const mean = (values: Array<number | undefined>, digits: number) => {
    const present = values.filter(finiteNumber);
    return present.length ? round(present.reduce((sum, value) => sum + value, 0) / present.length, digits) : undefined;
  };

  const averageSettlement = mean(drops.map((drop) => drop.settlementMm), 4);
  const averageVelocity = mean(drops.map((drop) => drop.velocityMmS), 2);
  const averageRatioMs = mean(drops.map((drop) => drop.ratioMs), 4);

  return { drops, averageSettlement, averageVelocity, averageRatioMs };
}

/**
 * Bordura betoni (BS EN 1340) dhe pllaka betoni (BS EN 1339).
 *
 * Water absorption is the formula the controlled worksheet itself carries:
 * Wa = (M1 − M2) / M2 × 100.
 *
 * The bending strength is a cross-check only. Neither SL-FP-ET-BB-7.5.1.1 nor
 * SL-FP-ET-PB-7.5.1.1 carries a formula, so the technician calculates T
 * outside the sheet and types it in; the report prints what they typed. What
 * is returned here is the value implied by the parameters the two forms do
 * collect — for kerbs T = P·L·y / l from the second moment of area and the
 * distance to the extreme fibre, and for flags the three-point bending
 * expression T = 1.5·P·L / (b·t²). It is shown beside the entered value so a
 * slip is caught before the report is drawn, and it never reaches the report.
 */
export function derivePavingBendingSpecimen(
  input: { spanMm?: number; sectionMm?: number; extremeFibreMm?: number; breakingLoadN?: number },
  kind: "kerb" | "flag"
) {
  const { spanMm, sectionMm, extremeFibreMm, breakingLoadN } = input;
  if (!finiteNumber(spanMm) || !finiteNumber(sectionMm) || !finiteNumber(extremeFibreMm) || !finiteNumber(breakingLoadN)) {
    return { crossCheckMpa: undefined };
  }
  if (spanMm <= 0 || sectionMm <= 0 || extremeFibreMm <= 0 || breakingLoadN <= 0) {
    return { crossCheckMpa: undefined };
  }
  const crossCheckMpa =
    kind === "kerb"
      ? round((breakingLoadN * spanMm * extremeFibreMm) / sectionMm, 2)
      : round((1.5 * breakingLoadN * spanMm) / (sectionMm * extremeFibreMm * extremeFibreMm), 2);
  return { crossCheckMpa };
}

/** Wa = (M1 − M2) / M2 × 100, exactly as the worksheet computes it. */
export function derivePavingDimensionSpecimen(input: { saturatedMassG?: number; dryMassG?: number }) {
  const { saturatedMassG, dryMassG } = input;
  const waterAbsorptionPercent =
    finiteNumber(saturatedMassG) && finiteNumber(dryMassG) && dryMassG > 0
      ? round(((saturatedMassG - dryMassG) / dryMassG) * 100, 2)
      : undefined;
  return { waterAbsorptionPercent };
}
