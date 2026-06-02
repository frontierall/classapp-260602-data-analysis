"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { exportToCSV, exportToPNG, exportToPDF } from "@/lib/export";
import { ColumnStats } from "@/types";
import { Download, Image, FileDown } from "lucide-react";

interface ExportToolbarProps {
  stats: ColumnStats[];
  datasetName: string;
  contentRef: React.RefObject<HTMLDivElement | null>;
}

type ExportKey = "png" | "pdf";

export function ExportToolbar({ stats, datasetName, contentRef }: ExportToolbarProps) {
  const [busy, setBusy] = useState<ExportKey | null>(null);

  const handleImageExport = async (type: ExportKey) => {
    if (!contentRef.current) return;
    setBusy(type);
    try {
      if (type === "png") await exportToPNG(contentRef.current, datasetName);
      else await exportToPDF(contentRef.current, datasetName);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-xs text-gray-400 mr-1">내보내기</span>

      <Button
        variant="outline"
        size="sm"
        className="h-8 text-xs gap-1.5"
        onClick={() => exportToCSV(stats, datasetName)}
      >
        <Download className="h-3.5 w-3.5" />
        CSV
      </Button>

      <Button
        variant="outline"
        size="sm"
        className="h-8 text-xs gap-1.5"
        disabled={busy === "png"}
        onClick={() => handleImageExport("png")}
      >
        {busy === "png" ? (
          <span className="w-3.5 h-3.5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
        ) : (
          <Image className="h-3.5 w-3.5" />
        )}
        PNG
      </Button>

      <Button
        variant="outline"
        size="sm"
        className="h-8 text-xs gap-1.5"
        disabled={busy === "pdf"}
        onClick={() => handleImageExport("pdf")}
      >
        {busy === "pdf" ? (
          <span className="w-3.5 h-3.5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
        ) : (
          <FileDown className="h-3.5 w-3.5" />
        )}
        PDF
      </Button>
    </div>
  );
}
