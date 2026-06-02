"use client";

import { useMemo, useRef } from "react";
import { useDataStore } from "@/store/dataStore";
import { calculateDatasetSummary, getColumnStatsAll } from "@/lib/analysis";
import { SummaryCards } from "./SummaryCards";
import { ColumnInfoTable } from "./ColumnInfoTable";
import { DataPreview } from "./DataPreview";
import { ExportToolbar } from "./ExportToolbar";

export function AnalysisView() {
  const data = useDataStore((s) => s.data);
  const contentRef = useRef<HTMLDivElement>(null);

  const summary = useMemo(
    () => (data ? calculateDatasetSummary(data) : null),
    [data]
  );
  const columnStats = useMemo(
    () => (data ? getColumnStatsAll(data) : []),
    [data]
  );

  if (!data || !summary) return null;

  const baseName = data.fileName.replace(/\.[^.]+$/, "");

  return (
    <div className="flex flex-col gap-6">
      {/* 내보내기 툴바 */}
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-700">분석 결과</h2>
        <ExportToolbar stats={columnStats} datasetName={baseName} contentRef={contentRef} />
      </div>

      {/* 캡처 대상 영역 */}
      <div ref={contentRef} className="flex flex-col gap-8 p-1">
        {/* 1. 데이터셋 요약 */}
        <section>
          <h3 className="text-base font-semibold text-gray-700 mb-3">
            데이터셋 요약
          </h3>
          <SummaryCards summary={summary} />
        </section>

        {/* 2. 컬럼 정보 */}
        <section>
          <h3 className="text-base font-semibold text-gray-700 mb-3">
            컬럼 정보{" "}
            <span className="text-sm font-normal text-gray-400">
              ({columnStats.length}개 컬럼)
            </span>
          </h3>
          <ColumnInfoTable stats={columnStats} />
        </section>

        {/* 3. 데이터 미리보기 */}
        <section>
          <h3 className="text-base font-semibold text-gray-700 mb-3">
            데이터 미리보기
          </h3>
          <DataPreview data={data} />
        </section>
      </div>
    </div>
  );
}
