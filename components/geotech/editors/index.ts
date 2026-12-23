import type { ComponentType } from "react";
import type { GeotechKind } from "@/lib/geotech/types";
import type { GeotechEditorProps } from "../ui";
import { SandConeEditor } from "./sand-cone-editor";
import { BulkDensityEditor } from "./bulk-density-editor";
import { MoistureEditor } from "./moisture-editor";
import { ProctorEditor } from "./proctor-editor";
import { CbrEditor } from "./cbr-editor";
import { HydrometerEditor } from "./hydrometer-editor";
import { DirectShearEditor } from "./direct-shear-editor";
import { AtterbergEditor } from "./atterberg-editor";
import { BrazilianEditor } from "./brazilian-editor";
import { DcpEditor } from "./dcp-editor";
import { OedometerEditor } from "./oedometer-editor";
import { VaneEditor } from "./vane-editor";
import { SieveEditor } from "./sieve-editor";

/** The worksheet body for each soil test. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GEOTECH_EDITORS: Record<GeotechKind, ComponentType<GeotechEditorProps<any, any>>> = {
  sandCone: SandConeEditor,
  bulkDensity: BulkDensityEditor,
  moisture: MoistureEditor,
  proctor: ProctorEditor,
  cbr: CbrEditor,
  hydrometer: HydrometerEditor,
  directShear: DirectShearEditor,
  atterberg: AtterbergEditor,
  brazilian: BrazilianEditor,
  dcp: DcpEditor,
  oedometer: OedometerEditor,
  vane: VaneEditor,
  sieve: SieveEditor
};
