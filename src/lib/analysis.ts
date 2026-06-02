import { DataType, ColumnStats, DatasetSummary, ParsedData } from "@/types";

const MISSING_TOKENS = new Set([
  "",
  "null",
  "undefined",
  "n/a",
  "na",
  "nan",
  "none",
  "-",
]);

export function isMissing(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  return MISSING_TOKENS.has(String(value).trim().toLowerCase());
}

export function getColumnValues(
  rows: Record<string, unknown>[],
  column: string
): unknown[] {
  return rows.map((row) => row[column] ?? null);
}

export function detectDataType(values: unknown[]): DataType {
  const nonNull = values.filter((v) => !isMissing(v));
  if (nonNull.length === 0) return "unknown";

  const numericCount = nonNull.filter((v) => {
    const cleaned = String(v).replace(/,/g, "").trim();
    return cleaned !== "" && !isNaN(Number(cleaned));
  }).length;

  if (numericCount / nonNull.length >= 0.8) return "numeric";

  // Date detection: must not be pure numbers, must parse as valid date in sane range
  const dateCount = nonNull.filter((v) => {
    const str = String(v).trim();
    if (!isNaN(Number(str.replace(/,/g, "")))) return false;
    const d = new Date(str);
    return (
      !isNaN(d.getTime()) &&
      d.getFullYear() > 1900 &&
      d.getFullYear() < 2100
    );
  }).length;

  if (dateCount / nonNull.length >= 0.8) return "datetime";

  return "categorical";
}

export function calculateColumnStats(
  name: string,
  values: unknown[],
  totalRows: number
): ColumnStats {
  const missingCount = values.filter((v) => isMissing(v)).length;
  const missingRatio = totalRows > 0 ? missingCount / totalRows : 0;
  const nonNull = values.filter((v) => !isMissing(v));
  const uniqueCount = new Set(nonNull.map((v) => String(v))).size;
  const dataType = detectDataType(values);

  let rangeOrSample = "";

  if (dataType === "numeric") {
    const nums = nonNull
      .map((v) => Number(String(v).replace(/,/g, "")))
      .filter((n) => !isNaN(n));
    if (nums.length > 0) {
      const min = Math.min(...nums);
      const max = Math.max(...nums);
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      rangeOrSample = `${min.toLocaleString()} ~ ${max.toLocaleString()} (평균: ${avg.toLocaleString("ko-KR", { maximumFractionDigits: 2 })})`;
    }
  } else if (dataType === "datetime") {
    const dates = nonNull
      .map((v) => new Date(String(v)))
      .filter((d) => !isNaN(d.getTime()))
      .sort((a, b) => a.getTime() - b.getTime());
    if (dates.length > 0) {
      const fmt = (d: Date) => d.toISOString().slice(0, 10);
      rangeOrSample = `${fmt(dates[0])} ~ ${fmt(dates[dates.length - 1])}`;
    }
  } else {
    // categorical: top-5 by frequency
    const freq = new Map<string, number>();
    for (const v of nonNull) {
      const k = String(v);
      freq.set(k, (freq.get(k) ?? 0) + 1);
    }
    const top = [...freq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([k]) => k);
    rangeOrSample = top.join(", ") + (uniqueCount > 5 ? " ..." : "");
  }

  return { name, dataType, uniqueCount, missingCount, missingRatio, rangeOrSample };
}

export function calculateDatasetSummary(data: ParsedData): DatasetSummary {
  const totalCells = data.rows.length * data.columns.length;
  let totalMissing = 0;
  for (const col of data.columns) {
    const values = getColumnValues(data.rows, col);
    totalMissing += values.filter((v) => isMissing(v)).length;
  }
  return {
    rowCount: data.rows.length,
    columnCount: data.columns.length,
    totalMissing,
    missingRatio: totalCells > 0 ? totalMissing / totalCells : 0,
  };
}

export function getColumnStatsAll(data: ParsedData): ColumnStats[] {
  return data.columns.map((col) => {
    const values = getColumnValues(data.rows, col);
    return calculateColumnStats(col, values, data.rows.length);
  });
}
