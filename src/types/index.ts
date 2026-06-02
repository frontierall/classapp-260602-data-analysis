export type DataType = "numeric" | "categorical" | "datetime" | "unknown";

export interface ParsedData {
  columns: string[];
  rows: Record<string, unknown>[];
  fileName: string;
  fileSize: number;
}

export interface ColumnStats {
  name: string;
  dataType: DataType;
  uniqueCount: number;
  missingCount: number;
  missingRatio: number;
  rangeOrSample: string;
}

export interface DatasetSummary {
  rowCount: number;
  columnCount: number;
  totalMissing: number;
  missingRatio: number;
}

export interface MenuItem {
  id: string;
  label: string;
  icon?: string;
  requiresData: boolean;
}

// ── Data Cleaning ──────────────────────────────────────────
export type CleaningAction =
  | { type: "none" }
  | { type: "drop_rows" }
  | { type: "fill_mean" }
  | { type: "fill_median" }
  | { type: "fill_mode" }
  | { type: "fill_value"; value: string }
  | { type: "drop_column" };

export type OutlierAction = "keep" | "remove" | "clip";
export type OutlierMethod = "iqr" | "zscore";

export interface OutlierInfo {
  count: number;
  lowerBound: number;
  upperBound: number;
}

// ── Correlation ────────────────────────────────────────────
export type CorrelationMethod = "pearson" | "spearman";

export interface CorrelationResult {
  columns: string[];
  matrix: number[][];
  sampleCounts: number[][];
}
