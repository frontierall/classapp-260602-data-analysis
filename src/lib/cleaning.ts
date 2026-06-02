import {
  CleaningAction,
  ColumnStats,
  OutlierAction,
  OutlierInfo,
  OutlierMethod,
  ParsedData,
} from "@/types";
import { getColumnValues, isMissing } from "./analysis";

export function computeOutlierInfo(
  values: unknown[],
  method: OutlierMethod
): OutlierInfo | null {
  const nums = values
    .filter((v) => !isMissing(v))
    .map((v) => Number(String(v).replace(/,/g, "")))
    .filter((n) => !isNaN(n));

  if (nums.length < 4) return null;

  if (method === "iqr") {
    const sorted = [...nums].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    const lower = q1 - 1.5 * iqr;
    const upper = q3 + 1.5 * iqr;
    return {
      count: nums.filter((n) => n < lower || n > upper).length,
      lowerBound: lower,
      upperBound: upper,
    };
  }

  // Z-score
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  const std = Math.sqrt(
    nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length
  );
  if (std === 0) return { count: 0, lowerBound: mean, upperBound: mean };
  const lower = mean - 3 * std;
  const upper = mean + 3 * std;
  return {
    count: nums.filter((n) => Math.abs((n - mean) / std) > 3).length,
    lowerBound: lower,
    upperBound: upper,
  };
}

export function computeCleaningPreview(
  data: ParsedData,
  missingConfigs: Record<string, CleaningAction>,
  outlierConfigs: Record<string, { method: OutlierMethod; action: OutlierAction }>
): { rowCount: number; colCount: number; droppedRows: number; droppedCols: number } {
  const dropRows = new Set<number>();

  for (const [col, action] of Object.entries(missingConfigs)) {
    if (action.type !== "drop_rows") continue;
    data.rows.forEach((row, i) => {
      if (isMissing(row[col])) dropRows.add(i);
    });
  }

  for (const [col, cfg] of Object.entries(outlierConfigs)) {
    if (cfg.action !== "remove") continue;
    const info = computeOutlierInfo(getColumnValues(data.rows, col), cfg.method);
    if (!info) continue;
    data.rows.forEach((row, i) => {
      const v = Number(String(row[col]).replace(/,/g, ""));
      if (!isNaN(v) && (v < info.lowerBound || v > info.upperBound))
        dropRows.add(i);
    });
  }

  const droppedCols = Object.values(missingConfigs).filter(
    (a) => a.type === "drop_column"
  ).length;

  return {
    rowCount: data.rows.length - dropRows.size,
    colCount: data.columns.length - droppedCols,
    droppedRows: dropRows.size,
    droppedCols,
  };
}

export function applyCleanedData(
  data: ParsedData,
  missingConfigs: Record<string, CleaningAction>,
  outlierConfigs: Record<string, { method: OutlierMethod; action: OutlierAction }>,
  columnStats: ColumnStats[]
): ParsedData {
  const statsMap = new Map(columnStats.map((s) => [s.name, s]));

  // 1. Collect rows to drop
  const dropRows = new Set<number>();

  for (const [col, action] of Object.entries(missingConfigs)) {
    if (action.type !== "drop_rows") continue;
    data.rows.forEach((row, i) => {
      if (isMissing(row[col])) dropRows.add(i);
    });
  }

  for (const [col, cfg] of Object.entries(outlierConfigs)) {
    if (cfg.action !== "remove") continue;
    const info = computeOutlierInfo(getColumnValues(data.rows, col), cfg.method);
    if (!info) continue;
    data.rows.forEach((row, i) => {
      const v = Number(String(row[col]).replace(/,/g, ""));
      if (!isNaN(v) && (v < info.lowerBound || v > info.upperBound))
        dropRows.add(i);
    });
  }

  // 2. Columns to drop
  const dropCols = new Set<string>(
    Object.entries(missingConfigs)
      .filter(([, a]) => a.type === "drop_column")
      .map(([c]) => c)
  );

  // 3. Filter rows
  let newRows = data.rows
    .filter((_, i) => !dropRows.has(i))
    .map((row) => ({ ...row }));

  // 4. Fill missing values
  for (const [col, action] of Object.entries(missingConfigs)) {
    if (
      action.type === "none" ||
      action.type === "drop_rows" ||
      action.type === "drop_column"
    )
      continue;

    const nonNull = newRows.map((r) => r[col]).filter((v) => !isMissing(v));
    let fillValue: unknown = null;

    if (action.type === "fill_mean") {
      const nums = nonNull
        .map((v) => Number(String(v).replace(/,/g, "")))
        .filter((n) => !isNaN(n));
      if (nums.length) fillValue = nums.reduce((a, b) => a + b, 0) / nums.length;
    } else if (action.type === "fill_median") {
      const sorted = nonNull
        .map((v) => Number(String(v).replace(/,/g, "")))
        .filter((n) => !isNaN(n))
        .sort((a, b) => a - b);
      if (sorted.length) fillValue = sorted[Math.floor(sorted.length / 2)];
    } else if (action.type === "fill_mode") {
      const freq = new Map<string, number>();
      for (const v of nonNull) freq.set(String(v), (freq.get(String(v)) ?? 0) + 1);
      const top = [...freq.entries()].sort((a, b) => b[1] - a[1])[0];
      if (top) fillValue = top[0];
    } else if (action.type === "fill_value") {
      fillValue = action.value;
    }

    newRows = newRows.map((row) => ({
      ...row,
      [col]: isMissing(row[col]) ? fillValue : row[col],
    }));
  }

  // 5. Clip outliers
  for (const [col, cfg] of Object.entries(outlierConfigs)) {
    if (cfg.action !== "clip") continue;
    const info = computeOutlierInfo(getColumnValues(data.rows, col), cfg.method);
    if (!info) continue;
    newRows = newRows.map((row) => {
      const v = Number(String(row[col]).replace(/,/g, ""));
      if (isNaN(v)) return row;
      return {
        ...row,
        [col]: Math.max(info.lowerBound, Math.min(info.upperBound, v)),
      };
    });
  }

  // 6. Filter columns & return
  const newColumns = data.columns.filter((c) => !dropCols.has(c));
  const finalRows = newRows.map((row) => {
    const r: Record<string, unknown> = {};
    for (const col of newColumns) r[col] = row[col];
    return r;
  });

  void statsMap; // suppress unused warning

  return {
    columns: newColumns,
    rows: finalRows,
    fileName: data.fileName.replace(/\.(xlsx|xls|csv)$/i, "") + "_cleaned",
    fileSize: data.fileSize,
  };
}

export function downloadCSV(data: ParsedData): void {
  const header = data.columns.join(",");
  const body = data.rows.map((row) =>
    data.columns
      .map((col) => {
        const v = row[col];
        const s = v === null || v === undefined ? "" : String(v);
        return s.includes(",") || s.includes('"') || s.includes("\n")
          ? `"${s.replace(/"/g, '""')}"`
          : s;
      })
      .join(",")
  );
  const csv = [header, ...body].join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = data.fileName + ".csv";
  a.click();
  URL.revokeObjectURL(url);
}
