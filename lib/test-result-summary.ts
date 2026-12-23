import { thermalAverages } from "./thermal-insulation";
import type { LabState, LabTest } from "./types";
import { geotechSummary } from "./geotech/registry";

/**
 * The per-family result tables this summary reads.
 *
 * Named rather than taking the whole register, so a caller that holds only one
 * client's slice of it — the client portal — can satisfy the same function
 * without being handed the laboratory's other arrays. A full `LabState` still
 * satisfies it, so every existing caller is unchanged.
 */
export const TEST_DETAIL_KEYS = [
  "sclerometerTests",
  "staticPlateTests",
  "dynamicPlateTests",
  "geotechTests",
  "waterAnalysisTests",
  "masonryUnitTests",
  "pavingElementTests",
  "admixtureTests",
  "concreteTests",
  "concreteWaterPenetrationTests",
  "concreteFlexuralTests",
  "concreteDensityTests",
  "concreteIndirectTensileTests",
  "concreteCoreTests",
  "thermalInsulationTests",
  "cementConsistencyTests",
  "cementStrengthTests",
  "cementBlaineTests",
  "mortarTests",
  "steelTests",
  "aggregateTests",
  "aggregateChemicalTests",
  "aggregateLosAngelesTests",
  "aggregateFreezeThawTests",
  "aggregateAcvTests",
  "aggregateDensityAbsorptionTests",
  "aggregateFillerDensityTests",
  "aggregateShapeIndexTests",
  "aggregateFlakinessIndexTests",
  "aggregateElongationIndexTests",
  "aggregateBulkDensityTests",
  "aggregateSandEquivalentTests",
  "aggregateSoundnessTests"
] as const satisfies readonly (keyof LabState)[];

export type TestDetailTables = Pick<LabState, (typeof TEST_DETAIL_KEYS)[number]>;

export interface TestResultSummary {
  testStartDate?: string;
  testEndDate?: string;
  technicianName?: string;
  checkedBy?: string;
  result: string;
}

function formatNumber(value?: number, digits = 2) {
  if (value === undefined || value === null || Number.isNaN(value)) return "-";
  return Number(value).toFixed(digits).replace(/\.?0+$/, "");
}

export function getTestResultSummary(store: TestDetailTables, test: LabTest): TestResultSummary {
  const sclerometer = store.sclerometerTests.find((item) => item.testId === test.id);
  if (sclerometer) {
    const elements = sclerometer.elements ?? [];
    // One line for the whole visit: how many elements, and the spread of the
    // strengths across them. Each element still has its own certificate.
    const rcks = elements
      .map((element) => element.cubeStrengthRck)
      .filter((value): value is number => typeof value === "number");
    const parts: string[] = [];
    parts.push(`${elements.length} element${elements.length === 1 ? "" : "e"}`);
    if (rcks.length) {
      const min = Math.min(...rcks);
      const max = Math.max(...rcks);
      parts.push(
        min === max
          ? `Rck: ${formatNumber(min)} MPa`
          : `Rck: ${formatNumber(min)}–${formatNumber(max)} MPa`
      );
    }
    return {
      testStartDate: sclerometer.testStartDate,
      testEndDate: sclerometer.testEndDate,
      technicianName: sclerometer.technicianName,
      checkedBy: sclerometer.checkedBy,
      result: elements.length ? parts.join("; ") : "Sklerometër: pa elemente të regjistruar"
    };
  }

  const staticPlate = store.staticPlateTests.find((item) => item.testId === test.id);
  if (staticPlate) {
    const points = staticPlate.points ?? [];
    // One line for the sample: how many points, and the spread of the
    // deformation moduli across them. Each point still has its own certificate.
    const moduli = points
      .map((point) => point.modulusMpa)
      .filter((value): value is number => typeof value === "number");
    const parts: string[] = [`${points.length} pikë`];
    if (moduli.length) {
      const min = Math.min(...moduli);
      const max = Math.max(...moduli);
      parts.push(
        min === max ? `Me: ${formatNumber(min)} MPa` : `Me: ${formatNumber(min)}–${formatNumber(max)} MPa`
      );
    }
    return {
      testStartDate: staticPlate.testStartDate,
      testEndDate: staticPlate.testEndDate,
      technicianName: staticPlate.technicianName,
      checkedBy: staticPlate.checkedBy,
      result: points.length ? parts.join("; ") : "Pjastra statike: pa pika të regjistruara"
    };
  }

  const geotech = store.geotechTests.find((item) => item.testId === test.id);
  if (geotech) {
    return {
      testStartDate: geotech.testStartDate,
      testEndDate: geotech.testEndDate,
      technicianName: geotech.technicianName,
      checkedBy: geotech.checkedBy,
      result: geotechSummary(geotech)
    };
  }

  const dynamicPlate = store.dynamicPlateTests.find((item) => item.testId === test.id);
  if (dynamicPlate) {
    const points = dynamicPlate.points ?? [];
    // One line for the sample: how many points, and the spread of the dynamic
    // deformation moduli across them. Each point still has its own certificate.
    const moduli = points
      .map((point) => point.modulusEvd)
      .filter((value): value is number => typeof value === "number");
    const parts: string[] = [`${points.length} pikë`];
    if (moduli.length) {
      const min = Math.min(...moduli);
      const max = Math.max(...moduli);
      parts.push(
        min === max ? `Evd: ${formatNumber(min)} MN/m²` : `Evd: ${formatNumber(min)}–${formatNumber(max)} MN/m²`
      );
    }
    return {
      testStartDate: dynamicPlate.testStartDate,
      testEndDate: dynamicPlate.testEndDate,
      technicianName: dynamicPlate.technicianName,
      checkedBy: dynamicPlate.checkedBy,
      result: points.length ? parts.join("; ") : "Pjastra dinamike: pa pika të regjistruara"
    };
  }

  const water = store.waterAnalysisTests.find((item) => item.testId === test.id);
  if (water) {
    const r = water.results;
    const parts: string[] = [];
    // Only what was actually determined appears, so a part-finished analysis
    // cannot read like a complete one.
    if (r.colour) parts.push(`Ngjyra: ${r.colour}`);
    if (r.odour) parts.push(`Aroma: ${r.odour}`);
    if (r.densityKgM3 !== undefined) parts.push(`Densiteti: ${formatNumber(r.densityKgM3, 1)} kg/m³`);
    if (r.ph !== undefined) parts.push(`pH: ${formatNumber(r.ph)}`);
    if (r.chlorideMgL !== undefined) parts.push(`Klorure: ${formatNumber(r.chlorideMgL, 1)} mg/l`);
    if (r.sulfateMgL !== undefined) parts.push(`Sulfate: ${formatNumber(r.sulfateMgL, 1)} mg/l`);
    return {
      testStartDate: water.testStartDate,
      testEndDate: water.testEndDate,
      technicianName: water.technicianName,
      checkedBy: water.checkedBy,
      result: parts.length ? parts.join("; ") : "Analizë uji: pa matje të plotësuara"
    };
  }

  const masonry = store.masonryUnitTests.find((item) => item.testId === test.id);
  if (masonry) {
    const crushed = masonry.specimens.filter((row) => typeof row.compressiveStrengthMpa === "number").length;
    const strength = masonry.averages.normalisedStrengthMpa ?? masonry.averages.compressiveStrengthMpa;
    const parts: string[] = [];
    // Only the determinations that were actually run appear in the summary, so
    // a unit set that was measured but never crushed does not read as 0 MPa.
    if (masonry.averages.grossDryDensityKgM3 !== undefined) {
      parts.push(`Densiteti: ${formatNumber(masonry.averages.grossDryDensityKgM3, 0)} kg/m³`);
    }
    if (masonry.averages.waterAbsorptionPercent !== undefined) {
      parts.push(`Ujëthithja: ${formatNumber(masonry.averages.waterAbsorptionPercent)} %`);
    }
    if (strength !== undefined) {
      const normalised = masonry.averages.normalisedStrengthMpa !== undefined ? " e normalizuar" : "";
      parts.push(`Rezistenca${normalised}: ${formatNumber(strength)} MPa (${crushed} njësi)`);
    }
    return {
      testStartDate: masonry.testStartDate,
      testEndDate: masonry.testEndDate,
      technicianName: masonry.technicianName,
      checkedBy: masonry.checkedBy,
      result: parts.length ? parts.join("; ") : "Element muraturë: pa matje të plotësuara"
    };
  }

  const paving = store.pavingElementTests.find((item) => item.testId === test.id);
  if (paving) {
    const parts: string[] = [];
    const bent = paving.bending.filter((row) => typeof row.bendingStrengthMpa === "number").length;
    // Only the determinations that were actually run appear, so a set that was
    // measured but not broken does not read as 0 MPa.
    if (paving.kind === "kerb" && paving.averages.lengthMm !== undefined) {
      parts.push(
        `Përmasat: ${formatNumber(paving.averages.lengthMm, 1)} × ${formatNumber(paving.averages.widthMm, 1)} × ${formatNumber(paving.averages.heightMm, 1)} mm`
      );
    }
    if (paving.kind === "flag" && (paving.averages.diagonalMm !== undefined || paving.averages.heightMm !== undefined)) {
      parts.push(`Diagonalet: ${formatNumber(paving.averages.diagonalMm, 1)} mm; trashësia: ${formatNumber(paving.averages.heightMm, 1)} mm`);
    }
    if (paving.averages.waterAbsorptionPercent !== undefined) {
      parts.push(`Absorbimi: ${formatNumber(paving.averages.waterAbsorptionPercent)} %`);
    }
    if (paving.averages.bendingStrengthMpa !== undefined) {
      parts.push(`Rezistenca në përkulje: ${formatNumber(paving.averages.bendingStrengthMpa)} MPa (${bent} elementë)`);
    }
    return {
      testStartDate: paving.testStartDate,
      testEndDate: paving.testEndDate,
      technicianName: paving.technicianName,
      checkedBy: paving.checkedBy,
      result: parts.length
        ? parts.join("; ")
        : paving.kind === "kerb"
          ? "Bordurë betoni: pa matje të plotësuara"
          : "Pllakë betoni: pa matje të plotësuara"
    };
  }

  const admixture = store.admixtureTests.find((item) => item.testId === test.id);
  if (admixture) {
    return {
      testStartDate: admixture.testStartDate,
      testEndDate: admixture.testEndDate,
      technicianName: admixture.technicianName,
      checkedBy: admixture.checkedBy,
      result: `Lënda e thatë: ${formatNumber(admixture.results.dryMass)}%; reduktim uji: ${formatNumber(admixture.results.waterReduction)}%; densiteti: ${formatNumber(admixture.results.density, 3)} g/cm³; pH: ${formatNumber(admixture.results.ph)}`
    };
  }

  const concrete = store.concreteTests.find((item) => item.testId === test.id);
  if (concrete) {
    const specimens = concrete.specimens ?? [];
    const specimenCount = specimens.length;
    const average = specimenCount
      ? specimens.reduce((sum, specimen) => sum + specimen.compressiveStrengthMpa, 0) / specimenCount
      : concrete.compressiveStrengthMpa;
    return {
      testStartDate: concrete.testStartDate || concrete.testDate,
      testEndDate: concrete.testEndDate || concrete.testDate,
      technicianName: concrete.technicianName,
      result: `Rezistenca mesatare në shtypje: ${formatNumber(average)} MPa (${specimenCount || 1} kube)`
    };
  }

  const concreteWater = store.concreteWaterPenetrationTests.find((item) => item.testId === test.id);
  if (concreteWater) return {
    testStartDate: concreteWater.testStartDate,
    testEndDate: concreteWater.testEndDate,
    technicianName: concreteWater.technicianName,
    checkedBy: concreteWater.checkedBy,
    result: `Depërtimi mesatar i ujit: ${formatNumber(concreteWater.averagePenetrationMm)} mm`
  };

  const concreteFlexural = store.concreteFlexuralTests.find((item) => item.testId === test.id);
  if (concreteFlexural) return {
    testStartDate: concreteFlexural.testStartDate,
    testEndDate: concreteFlexural.testEndDate,
    technicianName: concreteFlexural.technicianName,
    checkedBy: concreteFlexural.checkedBy,
    result: `Rezistenca mesatare në përkulje: ${formatNumber(concreteFlexural.averageFlexuralStrengthMpa)} MPa`
  };

  const concreteDensity = store.concreteDensityTests.find((item) => item.testId === test.id);
  if (concreteDensity) return {
    testStartDate: concreteDensity.testStartDate,
    testEndDate: concreteDensity.testEndDate,
    technicianName: concreteDensity.technicianName,
    checkedBy: concreteDensity.checkedBy,
    result: `Densiteti mesatar: ${formatNumber(concreteDensity.averageDensityKgM3, 0)} kg/m3`
  };

  const concreteIndirect = store.concreteIndirectTensileTests.find((item) => item.testId === test.id);
  if (concreteIndirect) return {
    testStartDate: concreteIndirect.testStartDate,
    testEndDate: concreteIndirect.testEndDate,
    technicianName: concreteIndirect.technicianName,
    checkedBy: concreteIndirect.checkedBy,
    result: `Rezistenca mesatare në tërheqje indirekte: ${formatNumber(concreteIndirect.averageTensileStrengthMpa)} MPa`
  };

  const concreteCore = store.concreteCoreTests.find((item) => item.testId === test.id);
  if (concreteCore) return {
    testStartDate: concreteCore.testStartDate,
    testEndDate: concreteCore.testEndDate,
    technicianName: concreteCore.technicianName,
    checkedBy: concreteCore.checkedBy,
    result: `Karrota betoni: ${formatNumber(concreteCore.averageCylindricalStrengthMpa, 1)} MPa cilindrike; ${formatNumber(concreteCore.averageCubicStrengthMpa, 1)} MPa kubike (${concreteCore.reportRatioType})`
  };

  const thermal = store.thermalInsulationTests.find((item) => item.testId === test.id);
  if (thermal) return {
    testStartDate: thermal.testStartDate,
    testEndDate: thermal.testEndDate,
    technicianName: thermal.technicianName,
    checkedBy: thermal.checkedBy,
    result: (() => {
      const means = thermalAverages(thermal);
      return `Densiteti: ${formatNumber(means.apparentDensityKgM3, 0)} kg/m3; absorbimi: ${formatNumber(means.waterAbsorptionKgM2, 3)} kg/m2; shtypja: ${formatNumber(means.compressiveStressKpa, 0)} kPa`;
    })()
  };

  const cementConsistency = store.cementConsistencyTests.find((item) => item.testId === test.id);
  if (cementConsistency) return {
    testStartDate: cementConsistency.testStartDate,
    testEndDate: cementConsistency.testEndDate,
    technicianName: cementConsistency.technicianName,
    checkedBy: cementConsistency.checkedBy,
    result: `Konsistenca: ${formatNumber(cementConsistency.consistency.waterDemandPercent)}%; fillimi: ${formatNumber(cementConsistency.setting.initialSettingMinutes, 0)} min; expansion: ${formatNumber(cementConsistency.expansion.expansionMm)} mm`
  };

  const cementStrength = store.cementStrengthTests.find((item) => item.testId === test.id);
  if (cementStrength) return {
    testStartDate: cementStrength.testStartDate,
    testEndDate: cementStrength.testEndDate,
    technicianName: cementStrength.technicianName,
    checkedBy: cementStrength.checkedBy,
    result: `Shtypje 28 ditë: ${formatNumber(cementStrength.averages.compressive28DayMpa)} MPa; përkulje 28 ditë: ${formatNumber(cementStrength.averages.flexural28DayMpa)} MPa`
  };

  const cementBlaine = store.cementBlaineTests.find((item) => item.testId === test.id);
  if (cementBlaine) return {
    testStartDate: cementBlaine.testStartDate,
    testEndDate: cementBlaine.testEndDate,
    technicianName: cementBlaine.technicianName,
    checkedBy: cementBlaine.checkedBy,
    result: `Sipërfaqja specifike ${cementBlaine.method}: ${formatNumber(cementBlaine.specificSurfaceCm2G, 0)} cm2/g`
  };

  const mortar = store.mortarTests.find((item) => item.testId === test.id);
  if (mortar) return {
    testStartDate: mortar.testStartDate,
    testEndDate: mortar.testEndDate,
    technicianName: mortar.technicianName,
    checkedBy: mortar.checkedBy,
    result: mortar.summary
  };

  const steel = store.steelTests.find((item) => item.testId === test.id);
  if (steel) {
    const count = steel.specimens.length || 1;
    const avgYield = steel.specimens.reduce((sum, specimen) => sum + specimen.yieldStrengthMpa, 0) / count;
    const avgTensile = steel.specimens.reduce((sum, specimen) => sum + specimen.tensileStrengthMpa, 0) / count;
    return {
      testStartDate: steel.testStartDate,
      testEndDate: steel.testEndDate,
      technicianName: steel.technicianName,
      checkedBy: steel.checkedBy,
      result: `ReH mesatare: ${formatNumber(avgYield)} MPa; Rm mesatare: ${formatNumber(avgTensile)} MPa (${steel.specimens.length} mostra)`
    };
  }

  const aggregate = store.aggregateTests.find((item) => item.testId === test.id);
  if (aggregate) return {
    testStartDate: aggregate.testStartDate,
    testEndDate: aggregate.testEndDate,
    technicianName: aggregate.technicianName,
    checkedBy: aggregate.checkedBy,
    result: `Granulometri: ${aggregate.rows.length} sita; kalimi final ${formatNumber(aggregate.rows.at(-1)?.cumulativePassingPercent)}%`
  };

  const aggregateChemical = store.aggregateChemicalTests.find((item) => item.testId === test.id);
  if (aggregateChemical) return {
    testStartDate: aggregateChemical.testStartDate,
    testEndDate: aggregateChemical.testEndDate,
    technicianName: aggregateChemical.technicianName,
    checkedBy: aggregateChemical.checkedBy,
    result: `Klorure: ${formatNumber(aggregateChemical.results.chloridePercent)}%; sulfate SO3: ${formatNumber(aggregateChemical.results.waterSolubleSulfateSo3Percent)}%`
  };

  const aggregateLosAngeles = store.aggregateLosAngelesTests.find((item) => item.testId === test.id);
  if (aggregateLosAngeles) return {
    testStartDate: aggregateLosAngeles.testStartDate,
    testEndDate: aggregateLosAngeles.testEndDate,
    technicianName: aggregateLosAngeles.technicianName,
    checkedBy: aggregateLosAngeles.checkedBy,
    result: `Koeficienti Los Angeles: ${formatNumber(aggregateLosAngeles.fragmentationLossPercent)}%`
  };

  const aggregateFreezeThaw = store.aggregateFreezeThawTests.find((item) => item.testId === test.id);
  if (aggregateFreezeThaw) return {
    testStartDate: aggregateFreezeThaw.testStartDate,
    testEndDate: aggregateFreezeThaw.testEndDate,
    technicianName: aggregateFreezeThaw.technicianName,
    checkedBy: aggregateFreezeThaw.checkedBy,
    result: `Humbja mesatare në masë: ${formatNumber(aggregateFreezeThaw.averageMassLossPercent)}% (${aggregateFreezeThaw.totalCycles} cikle)`
  };

  const aggregateAcv = store.aggregateAcvTests.find((item) => item.testId === test.id);
  if (aggregateAcv) return {
    testStartDate: aggregateAcv.testStartDate,
    testEndDate: aggregateAcv.testEndDate,
    technicianName: aggregateAcv.technicianName,
    checkedBy: aggregateAcv.checkedBy,
    result: `ACV mesatare: ${formatNumber(aggregateAcv.averageAcvPercent)}%`
  };

  const aggregateDensity = store.aggregateDensityAbsorptionTests.find((item) => item.testId === test.id);
  if (aggregateDensity) return {
    testStartDate: aggregateDensity.testStartDate,
    testEndDate: aggregateDensity.testEndDate,
    technicianName: aggregateDensity.technicianName,
    checkedBy: aggregateDensity.checkedBy,
    result: `Absorbimi: ${formatNumber(aggregateDensity.averageAbsorptionPercent)}%; densiteti SSD: ${formatNumber(aggregateDensity.averageSsdBulkDensity)} Mg/m3`
  };

  const aggregateFillerDensity = store.aggregateFillerDensityTests.find((item) => item.testId === test.id);
  if (aggregateFillerDensity) return {
    testStartDate: aggregateFillerDensity.testStartDate,
    testEndDate: aggregateFillerDensity.testEndDate,
    technicianName: aggregateFillerDensity.technicianName,
    checkedBy: aggregateFillerDensity.checkedBy,
    result: `Densiteti i grimcave të filer-it: ${formatNumber(aggregateFillerDensity.averageParticleDensity)} Mg/m3`
  };

  const aggregateShape = store.aggregateShapeIndexTests.find((item) => item.testId === test.id);
  if (aggregateShape) return {
    testStartDate: aggregateShape.testStartDate,
    testEndDate: aggregateShape.testEndDate,
    technicianName: aggregateShape.technicianName,
    checkedBy: aggregateShape.checkedBy,
    result: `Indeksi i formës: ${formatNumber(aggregateShape.shapeIndexPercent)}%`
  };

  const aggregateFlakiness = store.aggregateFlakinessIndexTests.find((item) => item.testId === test.id);
  if (aggregateFlakiness) return {
    testStartDate: aggregateFlakiness.testStartDate,
    testEndDate: aggregateFlakiness.testEndDate,
    technicianName: aggregateFlakiness.technicianName,
    checkedBy: aggregateFlakiness.checkedBy,
    result: `Indeksi i ciflosjes: ${formatNumber(aggregateFlakiness.totals.finalFlakinessIndexPercent)}%`
  };

  const aggregateElongation = store.aggregateElongationIndexTests.find((item) => item.testId === test.id);
  if (aggregateElongation) return {
    testStartDate: aggregateElongation.testStartDate,
    testEndDate: aggregateElongation.testEndDate,
    technicianName: aggregateElongation.technicianName,
    checkedBy: aggregateElongation.checkedBy,
    result: `Indeksi i zgjatimit: ${formatNumber(aggregateElongation.elongationIndexPercent)}%`
  };

  const aggregateBulkDensity = store.aggregateBulkDensityTests.find((item) => item.testId === test.id);
  if (aggregateBulkDensity) return {
    testStartDate: aggregateBulkDensity.testStartDate,
    testEndDate: aggregateBulkDensity.testEndDate,
    technicianName: aggregateBulkDensity.technicianName,
    checkedBy: aggregateBulkDensity.checkedBy,
    result: `Pesha volumore: ${formatNumber(aggregateBulkDensity.averageBulkDensityMgM3)} Mg/m3; boshllëqet: ${formatNumber(aggregateBulkDensity.averageVoidsPercent)}%`
  };

  const aggregateSandEquivalent = store.aggregateSandEquivalentTests.find((item) => item.testId === test.id);
  if (aggregateSandEquivalent) return {
    testStartDate: aggregateSandEquivalent.testStartDate,
    testEndDate: aggregateSandEquivalent.testEndDate,
    technicianName: aggregateSandEquivalent.technicianName,
    checkedBy: aggregateSandEquivalent.checkedBy,
    result: `Ekuivalenti i rërës: ${formatNumber(aggregateSandEquivalent.sandEquivalentValue, 0)}; imtësitë: ${formatNumber(aggregateSandEquivalent.averageFinesPercent)}%`
  };

  const aggregateSoundness = store.aggregateSoundnessTests.find((item) => item.testId === test.id);
  if (aggregateSoundness) return {
    testStartDate: aggregateSoundness.testStartDate,
    testEndDate: aggregateSoundness.testEndDate,
    technicianName: aggregateSoundness.technicianName,
    checkedBy: aggregateSoundness.checkedBy,
    result: `Soundness: ${formatNumber(aggregateSoundness.averageSoundnessLossPercent)}% humbje`
  };

  return {
    testStartDate: test.requiredTestDate,
    testEndDate: test.completedAt?.slice(0, 10) || test.requiredTestDate,
    result: test.completedAt ? "Test i përfunduar, por të dhënat e rezultatit nuk janë ruajtur ende." : "Në pritje të përfundimit të testit."
  };
}

/**
 * Whether a result has been registered against any of these tests.
 *
 * Asked by the particle-size panel on a sand or gravel sample: the fraction is
 * a conclusion of the grading, so it cannot be offered before a worksheet has
 * been saved. It reads the same tables getTestResultSummary reads, so "there is
 * a result" means the same thing in both places — a saved worksheet, whatever
 * the test's status says.
 */
export function hasRegisteredResult(store: TestDetailTables, testIds: Iterable<string>) {
  const ids = new Set(testIds);
  if (!ids.size) return false;
  return TEST_DETAIL_KEYS.some((key) => store[key].some((row) => ids.has(row.testId)));
}
