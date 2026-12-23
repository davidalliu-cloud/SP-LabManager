import type { ComponentType } from "react";
import type { GeotechKind } from "@/lib/geotech/types";
import type { GeotechReportContext } from "../geotech-report";
import { SandConeReport } from "./sand-cone-report";
import { BulkDensityReport } from "./bulk-density-report";
import { MoistureReport } from "./moisture-report";
import { ProctorReport } from "./proctor-report";
import { CbrReport } from "./cbr-report";
import { HydrometerReport } from "./hydrometer-report";
import { DirectShearReport } from "./direct-shear-report";
import { AtterbergReport } from "./atterberg-report";
import { BrazilianReport } from "./brazilian-report";
import { DcpReport } from "./dcp-report";
import { OedometerReport } from "./oedometer-report";
import { VaneReport } from "./vane-report";
import { SieveReport } from "./sieve-report";

/** The certificate body for each soil test. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GEOTECH_REPORT_BODIES: Record<GeotechKind, ComponentType<{ ctx: GeotechReportContext<any, any> }>> = {
  sandCone: SandConeReport,
  bulkDensity: BulkDensityReport,
  moisture: MoistureReport,
  proctor: ProctorReport,
  cbr: CbrReport,
  hydrometer: HydrometerReport,
  directShear: DirectShearReport,
  atterberg: AtterbergReport,
  brazilian: BrazilianReport,
  dcp: DcpReport,
  oedometer: OedometerReport,
  vane: VaneReport,
  sieve: SieveReport
};
