"use client";

import { useDataStore } from "@/store/dataStore";
import { FileSpreadsheet } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function TopBar() {
  const data = useDataStore((s) => s.data);

  return (
    <header className="flex items-center gap-4 h-14 px-6 border-b border-gray-200 bg-white shrink-0">
      <div className="flex items-center gap-2 text-gray-700">
        <FileSpreadsheet className="h-5 w-5 text-blue-500" />
        {data ? (
          <>
            <span className="font-medium text-sm">{data.fileName}</span>
            <div className="flex items-center gap-2 ml-2">
              <Badge variant="secondary" className="text-xs">
                {data.rows.length.toLocaleString()} 행
              </Badge>
              <Badge variant="secondary" className="text-xs">
                {data.columns.length} 열
              </Badge>
            </div>
          </>
        ) : (
          <span className="text-sm text-gray-400">업로드된 파일 없음</span>
        )}
      </div>
    </header>
  );
}
