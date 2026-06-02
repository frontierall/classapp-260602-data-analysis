"use client";

import { useCallback, useState } from "react";
import { useDataStore } from "@/store/dataStore";
import { parseFile, fetchAndParseGoogleSheet } from "@/lib/parsers";
import { cn } from "@/lib/utils";
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2, Link } from "lucide-react";
import { Button } from "@/components/ui/button";

type UploadState = "idle" | "dragging" | "parsing" | "done" | "error";
type SheetState = "idle" | "loading" | "done" | "error";

const ACCEPTED_EXTENSIONS = [".csv", ".xlsx", ".xls"];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

export function FileUploader() {
  const setData = useDataStore((s) => s.setData);
  const currentData = useDataStore((s) => s.data);

  const [state, setState] = useState<UploadState>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const [sheetUrl, setSheetUrl] = useState("");
  const [sheetState, setSheetState] = useState<SheetState>("idle");
  const [sheetError, setSheetError] = useState("");

  const handleSheetLoad = useCallback(async () => {
    if (!sheetUrl.trim()) return;
    setSheetError("");
    setSheetState("loading");
    try {
      const parsed = await fetchAndParseGoogleSheet(sheetUrl.trim());
      setData(parsed);
      setSheetState("done");
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : "불러오기 실패");
      setSheetState("error");
    }
  }, [sheetUrl, setData]);

  const handleFile = useCallback(
    async (file: File) => {
      setErrorMsg("");
      setState("parsing");
      try {
        const parsed = await parseFile(file);
        setData(parsed);
        setState("done");
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "파싱 중 오류가 발생했습니다.");
        setState("error");
      }
    },
    [setData]
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setState("idle");
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const onInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      e.target.value = "";
    },
    [handleFile]
  );

  return (
    <div className="flex flex-col gap-6 max-w-2xl mx-auto mt-8">
      <div>
        <h2 className="text-xl font-semibold text-gray-800 mb-1">파일 업로드</h2>
        <p className="text-sm text-gray-500">
          CSV, XLSX, XLS 형식의 파일을 업로드하세요. 첫 번째 행은 헤더로 처리됩니다.
        </p>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setState("dragging"); }}
        onDragLeave={() => setState("idle")}
        onDrop={onDrop}
        className={cn(
          "relative border-2 border-dashed rounded-xl p-12 flex flex-col items-center justify-center gap-4 transition-colors cursor-pointer",
          state === "dragging"
            ? "border-blue-400 bg-blue-50"
            : "border-gray-300 bg-gray-50 hover:border-blue-300 hover:bg-blue-50/40"
        )}
        onClick={() => document.getElementById("file-input")?.click()}
      >
        <input
          id="file-input"
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(",")}
          className="hidden"
          onChange={onInputChange}
        />

        {state === "parsing" ? (
          <>
            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-gray-600 font-medium">파일 파싱 중...</p>
          </>
        ) : (
          <>
            <div className={cn(
              "p-4 rounded-full",
              state === "dragging" ? "bg-blue-100" : "bg-gray-100"
            )}>
              <Upload className={cn(
                "h-8 w-8",
                state === "dragging" ? "text-blue-500" : "text-gray-400"
              )} />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-gray-700">
                파일을 드래그하거나{" "}
                <span className="text-blue-500 underline-offset-2 hover:underline">
                  클릭해서 선택
                </span>
              </p>
              <p className="text-xs text-gray-400 mt-1">
                지원 형식: {ACCEPTED_EXTENSIONS.join(", ")}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Status Messages */}
      {state === "error" && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium">파싱 오류</p>
            <p className="text-xs mt-0.5 text-red-600">{errorMsg}</p>
          </div>
        </div>
      )}

      {state === "done" && currentData && (
        <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
          <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium">업로드 완료</p>
            <p className="text-xs mt-0.5 text-green-600">
              <span className="font-medium">{currentData.fileName}</span>
              {" · "}
              {currentData.rows.length.toLocaleString()} 행 /{" "}
              {currentData.columns.length} 열 /{" "}
              {formatFileSize(currentData.fileSize)}
            </p>
          </div>
        </div>
      )}

      {/* Google Sheets URL 입력 */}
      <div className="border border-gray-200 rounded-xl p-4 bg-white">
        <div className="flex items-center gap-2 mb-3">
          <Link className="h-4 w-4 text-green-500" />
          <span className="text-sm font-medium text-gray-700">Google Sheets에서 불러오기</span>
        </div>
        <p className="text-xs text-gray-400 mb-3">
          공개 공유된 시트 URL을 붙여넣으세요 (파일 → 공유 → &quot;링크가 있는 모든 사용자&quot;).
        </p>
        <div className="flex gap-2">
          <input
            type="url"
            value={sheetUrl}
            onChange={(e) => setSheetUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSheetLoad()}
            placeholder="https://docs.google.com/spreadsheets/d/..."
            className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100"
          />
          <Button
            size="sm"
            onClick={handleSheetLoad}
            disabled={sheetState === "loading" || !sheetUrl.trim()}
            className="shrink-0"
          >
            {sheetState === "loading" ? (
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                불러오는 중
              </span>
            ) : "불러오기"}
          </Button>
        </div>

        {sheetState === "error" && (
          <div className="flex items-start gap-2 mt-2 text-red-600">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <p className="text-xs">{sheetError}</p>
          </div>
        )}
        {sheetState === "done" && (
          <div className="flex items-center gap-2 mt-2 text-green-600">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <p className="text-xs font-medium">Google Sheets 데이터를 성공적으로 불러왔습니다.</p>
          </div>
        )}
      </div>

      {/* Already uploaded file summary */}
      {currentData && (
        <div className="border border-gray-200 rounded-xl p-4 bg-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 rounded-lg">
                <FileSpreadsheet className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-800">{currentData.fileName}</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {currentData.rows.length.toLocaleString()} 행 · {currentData.columns.length} 열 · {formatFileSize(currentData.fileSize)}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-gray-400 hover:text-red-500"
              onClick={(e) => {
                e.stopPropagation();
                useDataStore.getState().clearData();
                setState("idle");
              }}
            >
              삭제
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
