import Papa from "papaparse";
import * as XLSX from "xlsx";
import { ParsedData } from "@/types";

export function parseGoogleSheetsURL(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("유효하지 않은 URL입니다.");
  }

  if (!parsed.hostname.includes("docs.google.com") || !parsed.pathname.includes("/spreadsheets/")) {
    throw new Error("Google Sheets URL이 아닙니다.");
  }

  const idMatch = parsed.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
  if (!idMatch) throw new Error("스프레드시트 ID를 찾을 수 없습니다.");

  const id = idMatch[1];
  const gid =
    parsed.hash.match(/gid=(\d+)/)?.[1] ??
    parsed.searchParams.get("gid") ??
    "0";

  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`;
}

export async function fetchAndParseGoogleSheet(url: string): Promise<ParsedData> {
  const csvUrl = parseGoogleSheetsURL(url);
  const proxyUrl = `/api/fetch-sheet?url=${encodeURIComponent(csvUrl)}`;

  const res = await fetch(proxyUrl);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Google Sheets 데이터를 가져올 수 없습니다.");
  }

  const csvText = await res.text();
  const fileName = `Google Sheets (${new Date().toLocaleDateString("ko-KR")})`;

  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        if (result.data.length === 0) {
          reject(new Error("시트에 데이터가 없습니다."));
          return;
        }
        const columns = result.meta.fields ?? [];
        const rows = result.data as Record<string, unknown>[];
        resolve({ columns, rows, fileName, fileSize: new Blob([csvText]).size });
      },
      error: (err: { message: string }) => reject(new Error(err.message)),
    });
  });
}

export async function parseCSV(file: File): Promise<ParsedData> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        if (result.errors.length > 0 && result.data.length === 0) {
          reject(new Error(result.errors[0].message));
          return;
        }
        const columns = result.meta.fields ?? [];
        const rows = result.data as Record<string, unknown>[];
        resolve({ columns, rows, fileName: file.name, fileSize: file.size });
      },
      error: (err: { message: string }) => reject(new Error(err.message)),
    });
  });
}

export async function parseXLSX(file: File): Promise<ParsedData> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
  });

  if (json.length === 0) {
    throw new Error("파일이 비어있거나 데이터를 읽을 수 없습니다.");
  }

  const columns = Object.keys(json[0]);
  return { columns, rows: json, fileName: file.name, fileSize: file.size };
}

export async function parseFile(file: File): Promise<ParsedData> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "csv") return parseCSV(file);
  if (ext === "xlsx" || ext === "xls") return parseXLSX(file);
  throw new Error(`지원하지 않는 파일 형식입니다: .${ext}`);
}
