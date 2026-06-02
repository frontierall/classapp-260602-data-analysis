"use client";

import { useEffect, useMemo, useState } from "react";
import { useDataStore } from "@/store/dataStore";
import { getColumnStatsAll, getColumnValues } from "@/lib/analysis";
import {
  applyCleanedData,
  computeCleaningPreview,
  computeOutlierInfo,
  downloadCSV,
} from "@/lib/cleaning";
import {
  CleaningAction,
  ColumnStats,
  OutlierAction,
  OutlierMethod,
} from "@/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Download, Wand2 } from "lucide-react";

type Dataset = "original" | "cleaned";

const MISSING_ACTIONS: { value: CleaningAction["type"]; label: string; numericOnly?: boolean }[] = [
  { value: "none", label: "처리 안함" },
  { value: "drop_rows", label: "행 삭제" },
  { value: "fill_mean", label: "평균 대체", numericOnly: true },
  { value: "fill_median", label: "중앙값 대체", numericOnly: true },
  { value: "fill_mode", label: "최빈값 대체" },
  { value: "fill_value", label: "직접 입력" },
  { value: "drop_column", label: "컬럼 삭제" },
];

const TYPE_COLOR: Record<string, string> = {
  numeric: "bg-blue-100 text-blue-700 border-blue-200",
  categorical: "bg-purple-100 text-purple-700 border-purple-200",
  datetime: "bg-green-100 text-green-700 border-green-200",
  unknown: "bg-gray-100 text-gray-600",
};
const TYPE_KO: Record<string, string> = {
  numeric: "연속형", categorical: "범주형", datetime: "날짜형", unknown: "알수없음",
};

function missingBadge(ratio: number) {
  if (ratio >= 0.2) return "bg-red-100 text-red-700";
  if (ratio >= 0.05) return "bg-orange-100 text-orange-700";
  return "bg-yellow-100 text-yellow-700";
}

// ── main component ──────────────────────────────────────────

export function CleaningView() {
  const data = useDataStore((s) => s.data);
  const cleanedData = useDataStore((s) => s.cleanedData);
  const setCleanedData = useDataStore((s) => s.setCleanedData);

  const [dataset, setDataset] = useState<Dataset>("original");
  const [missingConfigs, setMissingConfigs] = useState<Record<string, CleaningAction>>({});
  const [outlierConfigs, setOutlierConfigs] = useState<Record<string, { method: OutlierMethod; action: OutlierAction }>>({});
  const [applied, setApplied] = useState(false);
  const [fillInputs, setFillInputs] = useState<Record<string, string>>({});

  const activeData = dataset === "cleaned" && cleanedData ? cleanedData : data;

  const columnStats = useMemo(
    () => (activeData ? getColumnStatsAll(activeData) : []),
    [activeData]
  );

  // Reset configs when dataset changes
  useEffect(() => {
    if (!columnStats.length) return;
    setApplied(false);
    setMissingConfigs(
      Object.fromEntries(
        columnStats.filter((s) => s.missingCount > 0).map((s) => [s.name, { type: "none" } as CleaningAction])
      )
    );
    setOutlierConfigs(
      Object.fromEntries(
        columnStats.filter((s) => s.dataType === "numeric").map((s) => [
          s.name,
          { method: "iqr" as OutlierMethod, action: "keep" as OutlierAction },
        ])
      )
    );
    setFillInputs({});
  }, [activeData]);

  // Outlier info cache
  const outlierInfoMap = useMemo(() => {
    if (!activeData) return {};
    const m: Record<string, { iqr: ReturnType<typeof computeOutlierInfo>; zscore: ReturnType<typeof computeOutlierInfo> }> = {};
    for (const s of columnStats) {
      if (s.dataType !== "numeric") continue;
      const vals = getColumnValues(activeData.rows, s.name);
      m[s.name] = { iqr: computeOutlierInfo(vals, "iqr"), zscore: computeOutlierInfo(vals, "zscore") };
    }
    return m;
  }, [activeData, columnStats]);

  const preview = useMemo(
    () =>
      activeData
        ? computeCleaningPreview(activeData, missingConfigs, outlierConfigs)
        : null,
    [activeData, missingConfigs, outlierConfigs]
  );

  const missingCols = columnStats.filter((s) => s.missingCount > 0);
  const numericCols = columnStats.filter((s) => s.dataType === "numeric");

  function updateMissing(col: string, type: CleaningAction["type"]) {
    const action: CleaningAction =
      type === "fill_value"
        ? { type: "fill_value", value: fillInputs[col] ?? "" }
        : ({ type } as CleaningAction);
    setMissingConfigs((prev) => ({ ...prev, [col]: action }));
    setApplied(false);
  }

  function updateFillValue(col: string, value: string) {
    setFillInputs((prev) => ({ ...prev, [col]: value }));
    setMissingConfigs((prev) => ({ ...prev, [col]: { type: "fill_value", value } }));
    setApplied(false);
  }

  function updateOutlierMethod(col: string, method: OutlierMethod) {
    setOutlierConfigs((prev) => ({ ...prev, [col]: { ...prev[col], method } }));
    setApplied(false);
  }

  function updateOutlierAction(col: string, action: OutlierAction) {
    setOutlierConfigs((prev) => ({ ...prev, [col]: { ...prev[col], action } }));
    setApplied(false);
  }

  function handleApply() {
    if (!activeData) return;
    const result = applyCleanedData(activeData, missingConfigs, outlierConfigs, columnStats);
    setCleanedData(result);
    setApplied(true);
  }

  if (!activeData) return null;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-semibold text-gray-800">데이터 클리닝</h2>
        {cleanedData && (
          <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden text-xs">
            {(["original", "cleaned"] as Dataset[]).map((d) => (
              <button
                key={d}
                onClick={() => setDataset(d)}
                className={cn("px-3 py-1.5 font-medium", dataset === d ? "bg-blue-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50")}
              >
                {d === "original" ? "원본 데이터" : "클리닝됨"}
              </button>
            ))}
          </div>
        )}
      </div>

      {applied && (
        <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">클리닝 완료!</p>
            <p className="text-xs text-green-600 mt-0.5">
              결과가 전역 상태에 저장됐습니다. 시각화·상관관계 메뉴에서 "클리닝됨" 데이터셋을 선택하세요.
            </p>
          </div>
        </div>
      )}

      {/* Section 1: Missing values */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          결측치 처리{" "}
          <span className="text-gray-400 font-normal">({missingCols.length}개 컬럼)</span>
        </h3>

        {missingCols.length === 0 ? (
          <p className="text-sm text-gray-400 bg-gray-50 rounded-xl px-4 py-3">결측치가 없습니다.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {missingCols.map((s) => {
              const cfg = missingConfigs[s.name] ?? { type: "none" };
              const isNumeric = s.dataType === "numeric";
              return (
                <div key={s.name} className="border border-gray-200 rounded-xl p-4 bg-white">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="font-medium text-gray-800">{s.name}</span>
                    <Badge variant="outline" className={cn("text-xs", TYPE_COLOR[s.dataType])}>
                      {TYPE_KO[s.dataType]}
                    </Badge>
                    <span className={cn("ml-auto px-2 py-0.5 rounded text-xs font-medium", missingBadge(s.missingRatio))}>
                      결측 {s.missingCount.toLocaleString()}개 ({(s.missingRatio * 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {MISSING_ACTIONS.filter((a) => !a.numericOnly || isNumeric).map((a) => (
                      <button
                        key={a.value}
                        onClick={() => updateMissing(s.name, a.value)}
                        className={cn(
                          "px-3 py-1.5 text-xs rounded-lg border font-medium transition-colors",
                          cfg.type === a.value
                            ? "bg-blue-500 text-white border-blue-500"
                            : "bg-white text-gray-600 border-gray-200 hover:border-blue-300"
                        )}
                      >
                        {a.label}
                      </button>
                    ))}
                    {cfg.type === "fill_value" && (
                      <input
                        type="text"
                        value={fillInputs[s.name] ?? ""}
                        onChange={(e) => updateFillValue(s.name, e.target.value)}
                        placeholder="대체할 값 입력"
                        className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs w-36 focus:outline-none focus:ring-2 focus:ring-blue-300"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Outliers */}
      <section>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          이상치 탐지{" "}
          <span className="text-gray-400 font-normal">({numericCols.length}개 연속형 컬럼)</span>
        </h3>

        {numericCols.length === 0 ? (
          <p className="text-sm text-gray-400 bg-gray-50 rounded-xl px-4 py-3">연속형 컬럼이 없습니다.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {numericCols.map((s) => {
              const cfg = outlierConfigs[s.name] ?? { method: "iqr", action: "keep" };
              const info = outlierInfoMap[s.name]?.[cfg.method];
              return (
                <div key={s.name} className="border border-gray-200 rounded-xl p-4 bg-white">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="font-medium text-gray-800">{s.name}</span>
                    <Badge variant="outline" className="text-xs bg-blue-100 text-blue-700 border-blue-200">연속형</Badge>
                    {info && (
                      <span className={cn(
                        "ml-auto px-2 py-0.5 rounded text-xs font-medium",
                        info.count > 0 ? "bg-orange-100 text-orange-700" : "bg-gray-100 text-gray-500"
                      )}>
                        이상치 {info.count.toLocaleString()}개
                      </span>
                    )}
                  </div>

                  {info && (
                    <p className="text-xs text-gray-400 mb-3">
                      정상 범위: {info.lowerBound.toLocaleString(undefined, { maximumFractionDigits: 1 })} ~{" "}
                      {info.upperBound.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Method toggle */}
                    <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden text-xs">
                      {(["iqr", "zscore"] as OutlierMethod[]).map((m) => (
                        <button
                          key={m}
                          onClick={() => updateOutlierMethod(s.name, m)}
                          className={cn("px-3 py-1.5 font-medium", cfg.method === m ? "bg-gray-800 text-white" : "bg-white text-gray-600 hover:bg-gray-50")}
                        >
                          {m === "iqr" ? "IQR" : "Z-score"}
                        </button>
                      ))}
                    </div>

                    {/* Action buttons */}
                    {(["keep", "remove", "clip"] as OutlierAction[]).map((a) => (
                      <button
                        key={a}
                        onClick={() => updateOutlierAction(s.name, a)}
                        className={cn(
                          "px-3 py-1.5 text-xs rounded-lg border font-medium transition-colors",
                          cfg.action === a
                            ? "bg-blue-500 text-white border-blue-500"
                            : "bg-white text-gray-600 border-gray-200 hover:border-blue-300"
                        )}
                      >
                        {a === "keep" ? "그대로" : a === "remove" ? "행 제거" : "클리핑"}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Preview + Apply */}
      {preview && (
        <div className="sticky bottom-0 bg-white border border-gray-200 rounded-xl p-4 shadow-lg flex items-center justify-between gap-4 flex-wrap">
          <div className="text-sm text-gray-600">
            <span className="text-gray-400">처리 전</span>{" "}
            <strong>{activeData.rows.length.toLocaleString()}</strong>행, <strong>{activeData.columns.length}</strong>열
            {" → "}
            <span className="text-gray-400">처리 후</span>{" "}
            <strong className="text-blue-600">{preview.rowCount.toLocaleString()}</strong>행,{" "}
            <strong className="text-blue-600">{preview.colCount}</strong>열
            {(preview.droppedRows > 0 || preview.droppedCols > 0) && (
              <span className="text-red-500 text-xs ml-2">
                (-{preview.droppedRows}행{preview.droppedCols > 0 ? ` -${preview.droppedCols}열` : ""})
              </span>
            )}
          </div>

          <div className="flex gap-2">
            {applied && cleanedData && (
              <button
                onClick={() => downloadCSV(cleanedData)}
                className="flex items-center gap-1.5 px-4 py-2 text-sm rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
              >
                <Download className="h-4 w-4" />
                CSV 다운로드
              </button>
            )}
            <button
              onClick={handleApply}
              className="flex items-center gap-1.5 px-5 py-2 text-sm rounded-lg bg-blue-500 text-white hover:bg-blue-600 transition-colors font-medium"
            >
              <Wand2 className="h-4 w-4" />
              적용
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
