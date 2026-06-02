"use client";

import { ColumnStats, DataType } from "@/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface ColumnInfoTableProps {
  stats: ColumnStats[];
}

const TYPE_STYLES: Record<DataType, { label: string; className: string }> = {
  numeric: {
    label: "연속형",
    className: "bg-blue-100 text-blue-700 border-blue-200",
  },
  categorical: {
    label: "범주형",
    className: "bg-purple-100 text-purple-700 border-purple-200",
  },
  datetime: {
    label: "날짜형",
    className: "bg-green-100 text-green-700 border-green-200",
  },
  unknown: {
    label: "알 수 없음",
    className: "bg-gray-100 text-gray-600 border-gray-200",
  },
};

function missingRatioBg(ratio: number): string {
  if (ratio === 0) return "";
  if (ratio < 0.05) return "bg-yellow-50 text-yellow-700";
  if (ratio < 0.2) return "bg-orange-50 text-orange-700 font-medium";
  return "bg-red-50 text-red-700 font-semibold";
}

export function ColumnInfoTable({ stats }: ColumnInfoTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
            <th className="px-4 py-3 text-left font-semibold">컬럼명</th>
            <th className="px-4 py-3 text-left font-semibold">데이터 타입</th>
            <th className="px-4 py-3 text-right font-semibold">고유값</th>
            <th className="px-4 py-3 text-right font-semibold">결측치 수</th>
            <th className="px-4 py-3 text-right font-semibold">결측치 비율</th>
            <th className="px-4 py-3 text-left font-semibold">데이터 범위 / 예시</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {stats.map((col, i) => {
            const typeStyle = TYPE_STYLES[col.dataType];
            const missingStyle = missingRatioBg(col.missingRatio);

            return (
              <tr
                key={col.name}
                className={cn(
                  "transition-colors hover:bg-gray-50",
                  i % 2 === 0 ? "bg-white" : "bg-gray-50/50"
                )}
              >
                <td className="px-4 py-3 font-medium text-gray-800 max-w-[180px]">
                  <span className="truncate block" title={col.name}>
                    {col.name}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Badge
                    variant="outline"
                    className={cn("text-xs font-medium", typeStyle.className)}
                  >
                    {typeStyle.label}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right text-gray-600 tabular-nums">
                  {col.uniqueCount.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  <span className={cn("px-2 py-0.5 rounded", missingStyle)}>
                    {col.missingCount.toLocaleString()}
                  </span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  <span className={cn("px-2 py-0.5 rounded", missingStyle)}>
                    {(col.missingRatio * 100).toFixed(1)}%
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-500 max-w-[280px]">
                  <span
                    className="truncate block text-xs"
                    title={col.rangeOrSample}
                  >
                    {col.rangeOrSample || "—"}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
