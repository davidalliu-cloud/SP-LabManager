import { formatEuropeanDate } from "./date-format";

/**
 * The portal register, drawn to a PDF exactly as the client filtered it.
 *
 * The summary (lib/summary-pdf) answers "how much work, over this period"; this
 * answers "which tests, these ones" — the table on screen, with whatever
 * project / plant / object / status / search the client had applied, taken down
 * row for row so they can keep or forward it. Rows are drawn one at a time and a
 * row is only placed if the whole of it fits the open page, so nothing is cut
 * across a page break. A4 landscape, 10mm margins, header and footer repeated.
 */
const PAGE_WIDTH_MM = 297;
const PAGE_HEIGHT_MM = 210;
const MARGIN_MM = 10;
const CONTENT_WIDTH_MM = PAGE_WIDTH_MM - MARGIN_MM * 2;
const HEADER_HEIGHT_MM = 24;
const FOOTER_HEIGHT_MM = 8;
const CONTENT_TOP_MM = MARGIN_MM + HEADER_HEIGHT_MM;
const CONTENT_BOTTOM_MM = PAGE_HEIGHT_MM - MARGIN_MM - FOOTER_HEIGHT_MM;

const INK = { r: 23, g: 23, b: 23 };
const BAND = { r: 242, g: 240, b: 238 };

export type RegisterPdfRow = {
  date: string;
  casting: string;
  project: string;
  sample: string;
  element: string;
  plant: string;
  test: string;
  result: string;
  reports: string;
  status: string;
};

export type RegisterPdfInput = {
  clientName: string;
  clientCode?: string;
  periodLabel: string;
  /** The filters the client had applied, one line, or "" when none. */
  filterSummary: string;
  columns: { project: boolean; plant: boolean };
  rows: RegisterPdfRow[];
  issuedBy: string;
};

type Column = {
  header: string;
  width: number;
  align?: "left" | "right";
  value: (row: RegisterPdfRow) => string;
};

function fit(pdf: any, text: string, widthMm: number) {
  const available = widthMm - 2;
  if (pdf.getTextWidth(text) <= available) return text;
  let cut = text;
  while (cut.length > 1 && pdf.getTextWidth(`${cut}…`) > available) cut = cut.slice(0, -1);
  return `${cut}…`;
}

/** The columns to draw, with the element column taking whatever width is left. */
function columnsFor(show: { project: boolean; plant: boolean }): Column[] {
  const cols: Column[] = [];
  cols.push({ header: "Data testimit", width: 20, value: (r) => r.date });
  cols.push({ header: "Data betonimit", width: 20, value: (r) => r.casting });
  if (show.project) cols.push({ header: "Projekti", width: 28, value: (r) => r.project });
  cols.push({ header: "Kampioni", width: 28, value: (r) => r.sample });
  cols.push({ header: "Elementi", width: 0, value: (r) => r.element });
  if (show.plant) cols.push({ header: "Impianti", width: 24, value: (r) => r.plant });
  cols.push({ header: "Testi", width: 40, value: (r) => r.test });
  cols.push({ header: "Rezultati", width: 30, value: (r) => r.result });
  cols.push({ header: "Raporti", width: 30, value: (r) => r.reports });
  cols.push({ header: "Statusi", width: 22, value: (r) => r.status });

  const fixed = cols.reduce((sum, col) => sum + col.width, 0);
  const element = cols.find((col) => col.header === "Elementi");
  if (element) element.width = Math.max(32, CONTENT_WIDTH_MM - fixed);
  return cols;
}

export async function buildRegisterPdf(input: RegisterPdfInput): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  const columns = columnsFor(input.columns);

  let y = CONTENT_TOP_MM;
  let page = 1;

  function header() {
    pdf.setTextColor(INK.r, INK.g, INK.b);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13);
    pdf.text("REGJISTËR I PUNËS LABORATORIKE", PAGE_WIDTH_MM / 2, MARGIN_MM + 4, { align: "center" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text("Laboratory test register", PAGE_WIDTH_MM / 2, MARGIN_MM + 8.5, { align: "center" });

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text(input.clientName || "—", PAGE_WIDTH_MM / 2, MARGIN_MM + 13.5, { align: "center" });

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    const line = [
      input.clientCode,
      input.periodLabel,
      input.filterSummary,
      `${input.rows.length} teste`,
      `Lëshuar: ${formatEuropeanDate(new Date().toISOString())}`
    ]
      .filter(Boolean)
      .join("   ·   ");
    pdf.text(fit(pdf, line, CONTENT_WIDTH_MM), PAGE_WIDTH_MM / 2, MARGIN_MM + 18, { align: "center" });

    pdf.setDrawColor(INK.r, INK.g, INK.b);
    pdf.setLineWidth(0.4);
    pdf.line(MARGIN_MM, CONTENT_TOP_MM - 3, PAGE_WIDTH_MM - MARGIN_MM, CONTENT_TOP_MM - 3);
  }

  function footer() {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    pdf.setTextColor(120, 120, 120);
    pdf.text("SARP & LAB sh.p.k. · Durrës · ISO/IEC 17025", MARGIN_MM, PAGE_HEIGHT_MM - MARGIN_MM + 2);
    pdf.text(`Faqe ${page}`, PAGE_WIDTH_MM - MARGIN_MM, PAGE_HEIGHT_MM - MARGIN_MM + 2, { align: "right" });
    pdf.setTextColor(INK.r, INK.g, INK.b);
  }

  const headHeight = 7;
  const rowHeightMm = 5.4;

  function head() {
    pdf.setFillColor(BAND.r, BAND.g, BAND.b);
    pdf.rect(MARGIN_MM, y, CONTENT_WIDTH_MM, headHeight, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.5);
    let x = MARGIN_MM;
    for (const column of columns) {
      pdf.text(fit(pdf, column.header, column.width), column.align === "right" ? x + column.width - 1 : x + 1, y + 4.8, {
        align: column.align === "right" ? "right" : "left"
      });
      x += column.width;
    }
    y += headHeight;
  }

  function newPage() {
    footer();
    pdf.addPage();
    page += 1;
    header();
    y = CONTENT_TOP_MM;
    head();
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
  }

  header();
  head();

  if (!input.rows.length) {
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(9);
    pdf.setTextColor(110, 110, 110);
    pdf.text("Asnjë test nuk përputhet me filtrat e zgjedhur.", MARGIN_MM, y + 7);
    pdf.setTextColor(INK.r, INK.g, INK.b);
    footer();
    return pdf.output("blob");
  }

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  for (const row of input.rows) {
    if (y + rowHeightMm > CONTENT_BOTTOM_MM) newPage();
    let x = MARGIN_MM;
    for (const column of columns) {
      const text = fit(pdf, column.value(row), column.width);
      pdf.text(text, column.align === "right" ? x + column.width - 1 : x + 1, y + 3.8, {
        align: column.align === "right" ? "right" : "left"
      });
      x += column.width;
    }
    pdf.setDrawColor(222, 222, 222);
    pdf.setLineWidth(0.1);
    pdf.line(MARGIN_MM, y + rowHeightMm, PAGE_WIDTH_MM - MARGIN_MM, y + rowHeightMm);
    y += rowHeightMm;
  }

  footer();
  return pdf.output("blob");
}
