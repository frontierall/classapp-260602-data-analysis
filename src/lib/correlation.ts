import { CorrelationMethod, CorrelationResult } from "@/types";
import { isMissing } from "./analysis";

function mean(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function pearson(x: number[], y: number[]): number {
  if (x.length < 2) return NaN;
  const mx = mean(x);
  const my = mean(y);
  let num = 0, sx = 0, sy = 0;
  for (let i = 0; i < x.length; i++) {
    num += (x[i] - mx) * (y[i] - my);
    sx += (x[i] - mx) ** 2;
    sy += (y[i] - my) ** 2;
  }
  const denom = Math.sqrt(sx * sy);
  return denom === 0 ? NaN : num / denom;
}

function rankArray(arr: number[]): number[] {
  const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array(arr.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j < indexed.length && indexed[j].v === indexed[i].v) j++;
    const avg = (i + j - 1) / 2 + 1;
    for (let k = i; k < j; k++) ranks[indexed[k].i] = avg;
    i = j;
  }
  return ranks;
}

function spearman(x: number[], y: number[]): number {
  return pearson(rankArray(x), rankArray(y));
}

function toNum(v: unknown): number {
  return Number(String(v).replace(/,/g, ""));
}

export function computeCorrelationMatrix(
  rows: Record<string, unknown>[],
  columns: string[],
  method: CorrelationMethod
): CorrelationResult {
  const n = columns.length;
  const matrix: number[][] = Array.from({ length: n }, () =>
    new Array(n).fill(NaN)
  );
  const sampleCounts: number[][] = Array.from({ length: n }, () =>
    new Array(n).fill(0)
  );

  for (let i = 0; i < n; i++) {
    matrix[i][i] = 1;
    sampleCounts[i][i] = rows.filter(
      (r) => !isMissing(r[columns[i]])
    ).length;

    for (let j = i + 1; j < n; j++) {
      // Pairwise deletion
      const xs: number[] = [];
      const ys: number[] = [];
      for (const row of rows) {
        if (isMissing(row[columns[i]]) || isMissing(row[columns[j]])) continue;
        const xi = toNum(row[columns[i]]);
        const yj = toNum(row[columns[j]]);
        if (isNaN(xi) || isNaN(yj)) continue;
        xs.push(xi);
        ys.push(yj);
      }
      sampleCounts[i][j] = sampleCounts[j][i] = xs.length;
      const corr =
        xs.length < 2
          ? NaN
          : method === "pearson"
          ? pearson(xs, ys)
          : spearman(xs, ys);
      matrix[i][j] = matrix[j][i] = corr;
    }
  }

  return { columns, matrix, sampleCounts };
}

export function getPairData(
  rows: Record<string, unknown>[],
  colX: string,
  colY: string
): { x: number; y: number }[] {
  const result: { x: number; y: number }[] = [];
  for (const row of rows) {
    if (isMissing(row[colX]) || isMissing(row[colY])) continue;
    const x = toNum(row[colX]);
    const y = toNum(row[colY]);
    if (!isNaN(x) && !isNaN(y)) result.push({ x, y });
  }
  return result;
}
