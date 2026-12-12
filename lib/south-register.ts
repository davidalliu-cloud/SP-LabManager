/**
 * The southern-coast satellite laboratory — Vlorë, Palasë, Dhërmi and Himarë.
 *
 * On-site that operation only crushes concrete cubes and cores; every other
 * test still travels to the main Durrës lab. So this register is scoped two
 * ways at once: to this fixed set of coastal clients, and to cube + core tests
 * only. The clients are pinned by code because their stored location/address
 * fields are unreliable — several hold a Tirana or Prishtinë head office, and
 * the area lives only in the client name or project title.
 *
 * Note: there are two "ORION SHPK" clients; only K153 (Rocamaris, Dhërmi)
 * belongs here — K163 is a Tiranë project. XHULIO (K32) is an aggregates plant
 * with no cubes and is intentionally excluded.
 */
export const SOUTH_LAB_CLIENT_CODES = [
  "K22", // FUNDWAY L.L.C — Vlora Marina, Blloku 5, Objekti B2
  "K21", // BALFIN (VLORA MARINE) — Vlora Marine Resort & Hotel
  "K105", // PAJTONI SHPK — Vlora Marina Resort, Objekti C4
  "K57", // ARKON STUDIO — Vlorë
  "K117", // FENIX CONSTRUCTION — Vlorë, Pallat
  "K30", // HANXHARI — Vlorë, impiant betoni
  "K02", // BALFIN (PALASE) — G11–G14
  "K31", // BOLV OIL SHPK (PALASE) — Green Coast Resort 2
  "K03", // DELTA CONSTRUCTION (PALASE) — Delta Falaise Resort
  "K137", // MABETEX — Palasë, Resort
  "K153", // ORION SHPK — Rocamaris, Dhërmi
  "K54" // (ALFA BETON) BEGA 07 — Himarë, impiant betoni
] as const;
