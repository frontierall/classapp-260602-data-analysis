import { ColumnStats } from "@/types";

export function exportToCSV(stats: ColumnStats[], datasetName: string): void {
  const headers = ["컬럼명", "데이터 타입", "고유값", "결측치 수", "결측치 비율(%)", "데이터 범위/예시"];
  const typeLabel: Record<string, string> = {
    numeric: "연속형",
    categorical: "범주형",
    datetime: "날짜형",
    unknown: "알 수 없음",
  };

  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

  const rows = stats.map((col) =>
    [
      col.name,
      typeLabel[col.dataType] ?? col.dataType,
      col.uniqueCount,
      col.missingCount,
      (col.missingRatio * 100).toFixed(2),
      col.rangeOrSample,
    ].map(escape).join(",")
  );

  const csv = [headers.map(escape).join(","), ...rows].join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  triggerDownload(URL.createObjectURL(blob), `${datasetName}_컬럼통계.csv`);
}

export async function exportToPNG(element: HTMLElement, datasetName: string): Promise<void> {
  const { default: html2canvas } = await import("html2canvas");
  const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: "#f9fafb" });
  triggerDownload(canvas.toDataURL("image/png"), `${datasetName}_분석리포트.png`);
}

export async function exportToPDF(element: HTMLElement, datasetName: string): Promise<void> {
  const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);

  const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: "#f9fafb" });
  const imgData = canvas.toDataURL("image/png");

  const pxToMm = (px: number) => px * 0.264583;
  const w = pxToMm(canvas.width / 2);
  const h = pxToMm(canvas.height / 2);

  const pdf = new jsPDF({ orientation: w > h ? "landscape" : "portrait", unit: "mm", format: [w, h] });
  pdf.addImage(imgData, "PNG", 0, 0, w, h);
  pdf.save(`${datasetName}_분석리포트.pdf`);
}

function triggerDownload(url: string, fileName: string): void {
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  if (url.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(url), 1000);
}
