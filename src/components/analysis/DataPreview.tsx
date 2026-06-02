"use client";

import { ParsedData } from "@/types";

const PREVIEW_ROWS = 10;

interface DataPreviewProps {
  data: ParsedData;
}

function cellDisplay(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

export function DataPreview({ data }: DataPreviewProps) {
  const previewRows = data.rows.slice(0, PREVIEW_ROWS);

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200">
      <table className="text-sm whitespace-nowrap">
        <thead>
          <tr className="bg-gray-50">
            <th className="px-3 py-3 text-right text-xs text-gray-400 font-medium border-r border-gray-200 w-12">
              #
            </th>
            {data.columns.map((col) => (
              <th
                key={col}
                className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide max-w-[200px]"
              >
                <span className="block truncate" title={col}>
                  {col}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {previewRows.map((row, i) => (
            <tr key={i} className="hover:bg-blue-50/30 transition-colors">
              <td className="px-3 py-2.5 text-right text-xs text-gray-400 border-r border-gray-100 select-none">
                {i + 1}
              </td>
              {data.columns.map((col) => {
                const val = cellDisplay(row[col]);
                const isEmpty = val === "—";
                return (
                  <td
                    key={col}
                    className="px-4 py-2.5 max-w-[200px]"
                    title={isEmpty ? undefined : val}
                  >
                    <span
                      className={
                        isEmpty
                          ? "text-gray-300 text-xs"
                          : "text-gray-700 block truncate"
                      }
                    >
                      {val}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {data.rows.length > PREVIEW_ROWS && (
        <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50 text-xs text-gray-400 text-center">
          상위 {PREVIEW_ROWS}행만 표시 / 전체{" "}
          {data.rows.length.toLocaleString()}행
        </div>
      )}
    </div>
  );
}
