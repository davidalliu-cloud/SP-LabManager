/**
 * Small numeric helpers shared by the soil tests. Every derive function treats
 * a missing reading as "not yet entered" and returns undefined for whatever
 * depends on it, so a half-filled worksheet shows dashes, never NaN.
 */

export type Num = number | undefined;

export function isNum(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function round(value: Num, digits = 2): Num {
  if (!isNum(value)) return undefined;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function mean(values: Num[], digits?: number): Num {
  const present = values.filter(isNum);
  if (!present.length) return undefined;
  const value = present.reduce((sum, item) => sum + item, 0) / present.length;
  return digits === undefined ? value : round(value, digits);
}

export function sum(values: Num[]): Num {
  const present = values.filter(isNum);
  return present.length ? present.reduce((total, item) => total + item, 0) : undefined;
}

/** a − b, or undefined when either is missing. */
export function sub(a: Num, b: Num): Num {
  return isNum(a) && isNum(b) ? a - b : undefined;
}

/** a ÷ b, or undefined when either is missing or b is zero. */
export function div(a: Num, b: Num): Num {
  return isNum(a) && isNum(b) && b !== 0 ? a / b : undefined;
}

/** a × b, or undefined when either is missing. */
export function mul(a: Num, b: Num): Num {
  return isNum(a) && isNum(b) ? a * b : undefined;
}

/**
 * Water content in % from the three standard weighings:
 * container, container + wet soil, container + dry soil.
 */
export function waterContent(container: Num, wet: Num, dry: Num): Num {
  const water = sub(wet, dry);
  const drySoil = sub(dry, container);
  const ratio = div(water, drySoil);
  return isNum(ratio) ? ratio * 100 : undefined;
}

/**
 * Least-squares polynomial of the given degree through the points, as the
 * laboratory's Excel sheets fit them (their "SQUARE PARABOLA" block solves the
 * same normal equations). Coefficients are returned highest power first:
 * degree 2 gives [A, B, C] for y = A·x² + B·x + C.
 */
export function polyfit(points: Array<{ x: number; y: number }>, degree: number): number[] | undefined {
  const n = degree + 1;
  if (points.length < n) return undefined;
  // Normal equations: M · c = v, with M[i][j] = Σ x^(i+j), v[i] = Σ y·x^i.
  const matrix = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => points.reduce((total, point) => total + point.x ** (i + j), 0))
  );
  const vector = Array.from({ length: n }, (_, i) => points.reduce((total, point) => total + point.y * point.x ** i, 0));
  const solution = solveLinear(matrix, vector);
  return solution ? solution.reverse() : undefined;
}

/** Gaussian elimination with partial pivoting. */
export function solveLinear(matrix: number[][], vector: number[]): number[] | undefined {
  const n = vector.length;
  const a = matrix.map((row, i) => [...row, vector[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    if (Math.abs(a[pivot][col]) < 1e-12) return undefined;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = a[row][col] / a[col][col];
      for (let k = col; k <= n; k++) a[row][k] -= factor * a[col][k];
    }
  }
  return a.map((row, i) => row[n] / row[i]);
}

/** Evaluate a polynomial given highest power first. */
export function polyval(coefficients: number[], x: number) {
  return coefficients.reduce((total, c) => total * x + c, 0);
}

/** Ordinary least-squares straight line y = slope·x + intercept, with r². */
export function linearFit(points: Array<{ x: number; y: number }>) {
  if (points.length < 2) return undefined;
  const n = points.length;
  const sx = points.reduce((t, p) => t + p.x, 0);
  const sy = points.reduce((t, p) => t + p.y, 0);
  const sxx = points.reduce((t, p) => t + p.x * p.x, 0);
  const sxy = points.reduce((t, p) => t + p.x * p.y, 0);
  const denominator = n * sxx - sx * sx;
  if (denominator === 0) return undefined;
  const slope = (n * sxy - sx * sy) / denominator;
  const intercept = (sy - slope * sx) / n;
  const meanY = sy / n;
  const ssTot = points.reduce((t, p) => t + (p.y - meanY) ** 2, 0);
  const ssRes = points.reduce((t, p) => t + (p.y - (slope * p.x + intercept)) ** 2, 0);
  const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;
  return { slope, intercept, r2 };
}

/**
 * The particle size at which a grading curve passes `percent` %, read by
 * interpolating linearly in log(size) between the two sieves that straddle
 * it — how D10, D30 and D60 are read off a semi-log grading chart.
 * `points` are { size (mm), passing (%) } in any order.
 */
export function sizeAtPassing(points: Array<{ size: number; passing: number }>, percent: number): Num {
  const sorted = points.filter((p) => p.size > 0 && isNum(p.passing)).sort((a, b) => a.size - b.size);
  for (let i = 0; i < sorted.length - 1; i++) {
    const low = sorted[i];
    const high = sorted[i + 1];
    if ((low.passing <= percent && high.passing >= percent) && high.passing !== low.passing) {
      const t = (percent - low.passing) / (high.passing - low.passing);
      return 10 ** (Math.log10(low.size) + t * (Math.log10(high.size) - Math.log10(low.size)));
    }
  }
  return undefined;
}

/** Number parsed from a text box: "" and junk are undefined, a comma decimal is accepted. */
export function parseNum(text: string): Num {
  const trimmed = text.trim().replace(",", ".");
  if (!trimmed) return undefined;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : undefined;
}

/** Fixed-decimals display with "-" for missing, as the certificates print. */
export function fmt(value: Num, digits = 2): string {
  return isNum(value) ? value.toFixed(digits) : "-";
}
