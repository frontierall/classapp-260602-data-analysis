"use client";

import { useMemo, useState } from "react";
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import { useDataStore } from "@/store/dataStore";
import { getColumnStatsAll } from "@/lib/analysis";
import { computeCorrelationMatrix, getPairData } from "@/lib/correlation";
import { CorrelationMethod } from "@/types";
import { cn } from "@/lib/utils";
import { Info } from "lucide-react";

type Dataset = "original" | "cleaned";

// ── color helpers ───────────────────────────────────────────

function corrColor(r: number): string {
  if (isNaN(r)) return "#e5e7eb";
  if (r >= 0) {
    const R = Math.round(255 + r * (215 - 255));
    const G = Math.round(255 + r * (48 - 255));
    const B = Math.round(255 + r * (39 - 255));
    return `rgb(${R},${G},${B})`;
  }
  const t = -r;
  const R = Math.round(255 + t * (33 - 255));
  const G = Math.round(255 + t * (102 - 255));
  const B = Math.round(255 + t * (172 - 255));
  return `rgb(${R},${G},${B})`;
}

function textColor(r: number): string {
  return isNaN(r) || Math.abs(r) < 0.45 ? "#374151" : "#ffffff";
}

// ── Heatmap SVG ─────────────────────────────────────────────

const CELL = 68;
const LABEL_W = 110;
const LABEL_H = 110;

function CorrelationHeatmap({
  result,
  onCellClick,
  selectedCell,
}: {
  result: { columns: string[]; matrix: number[][]; sampleCounts: number[][] };
  onCellClick: (i: number, j: number) => void;
  selectedCell: [number, number] | null;
}) {
  const n = result.columns.length;
  const svgW = LABEL_W + n * CELL;
  const svgH = LABEL_H + n * CELL + 36;

  return (
    <div className="overflow-x-auto">
      <svg width={svgW} height={svgH} className="select-none">
        {/* Top labels (rotated) */}
        {result.columns.map((col, j) => (
          <text
            key={`top-${j}`}
            x={LABEL_W + j * CELL + CELL / 2}
            y={LABEL_H - 8}
            textAnchor="start"
            dominantBaseline="middle"
            fontSize={11}
            fill="#6b7280"
            transform={`rotate(-40, ${LABEL_W + j * CELL + CELL / 2}, ${LABEL_H - 8})`}
          >
            {col.length > 12 ? col.slice(0, 12) + "…" : col}
          </text>
        ))}

        {/* Left labels */}
        {result.columns.map((col, i) => (
          <text
            key={`left-${i}`}
            x={LABEL_W - 8}
            y={LABEL_H + i * CELL + CELL / 2}
            textAnchor="end"
            dominantBaseline="middle"
            fontSize={11}
            fill="#6b7280"
          >
            {col.length > 14 ? col.slice(0, 14) + "…" : col}
          </text>
        ))}

        {/* Cells */}
        {result.matrix.map((row, i) =>
          row.map((val, j) => {
            const x = LABEL_W + j * CELL;
            const y = LABEL_H + i * CELL;
            const isSelected =
              selectedCell && selectedCell[0] === i && selectedCell[1] === j;
            return (
              <g
                key={`${i}-${j}`}
                onClick={() => i !== j && onCellClick(i, j)}
                style={{ cursor: i !== j ? "pointer" : "default" }}
              >
                <rect
                  x={x}
                  y={y}
                  width={CELL}
                  height={CELL}
                  fill={corrColor(val)}
                  stroke={isSelected ? "#1d4ed8" : "#ffffff"}
                  strokeWidth={isSelected ? 2.5 : 1}
                />
                <text
                  x={x + CELL / 2}
                  y={y + CELL / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={12}
                  fontWeight={500}
                  fill={textColor(val)}
                >
                  {isNaN(val) ? "—" : val.toFixed(2)}
                </text>
              </g>
            );
          })
        )}

        {/* Color scale legend */}
        <defs>
          <linearGradient id="corrGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={corrColor(-1)} />
            <stop offset="50%" stopColor={corrColor(0)} />
            <stop offset="100%" stopColor={corrColor(1)} />
          </linearGradient>
        </defs>
        <rect x={LABEL_W} y={LABEL_H + n * CELL + 8} width={n * CELL} height={12} fill="url(#corrGrad)" rx={2} />
        <text x={LABEL_W} y={LABEL_H + n * CELL + 28} fontSize={10} fill="#9ca3af" textAnchor="middle">-1</text>
        <text x={LABEL_W + (n * CELL) / 2} y={LABEL_H + n * CELL + 28} fontSize={10} fill="#9ca3af" textAnchor="middle">0</text>
        <text x={LABEL_W + n * CELL} y={LABEL_H + n * CELL + 28} fontSize={10} fill="#9ca3af" textAnchor="middle">+1</text>
      </svg>
    </div>
  );
}

// ── main component ──────────────────────────────────────────

export function CorrelationView() {
  const data = useDataStore((s) => s.data);
  const cleanedData = useDataStore((s) => s.cleanedData);

  const [dataset, setDataset] = useState<Dataset>("original");
  const [method, setMethod] = useState<CorrelationMethod>("pearson");
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);

  const activeData = dataset === "cleaned" && cleanedData ? cleanedData : data;

  const allStats = useMemo(
    () => (activeData ? getColumnStatsAll(activeData) : []),
    [activeData]
  );
  const numericCols = allStats.filter((s) => s.dataType === "numeric");

  const [checkedCols, setCheckedCols] = useState<Set<string>>(
    () => new Set(numericCols.map((s) => s.name))
  );

  // Sync checkedCols when numericCols change
  const validChecked = new Set(
    [...checkedCols].filter((c) => numericCols.some((s) => s.name === c))
  );
  if (validChecked.size === 0 && numericCols.length > 0) {
    numericCols.forEach((s) => validChecked.add(s.name));
  }

  const selectedCols = numericCols.filter((s) => validChecked.has(s.name)).map((s) => s.name);

  const corrResult = useMemo(() => {
    if (!activeData || selectedCols.length < 2) return null;
    return computeCorrelationMatrix(activeData.rows, selectedCols, method);
  }, [activeData, selectedCols, method]);

  const scatterData = useMemo(() => {
    if (!activeData || !selectedCell || !corrResult) return null;
    const [i, j] = selectedCell;
    return {
      colX: corrResult.columns[i],
      colY: corrResult.columns[j],
      points: getPairData(activeData.rows, corrResult.columns[i], corrResult.columns[j]),
      corr: corrResult.matrix[i][j],
      n: corrResult.sampleCounts[i][j],
    };
  }, [activeData, selectedCell, corrResult]);

  function toggleCol(col: string) {
    setCheckedCols((prev) => {
      const next = new Set(prev);
      if (next.has(col)) { if (next.size > 2) next.delete(col); }
      else next.add(col);
      return next;
    });
    setSelectedCell(null);
  }

  if (!activeData) return null;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-semibold text-gray-800">상관관계 분석</h2>
        {cleanedData && (
          <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden text-xs">
            {(["original", "cleaned"] as Dataset[]).map((d) => (
              <button
                key={d}
                onClick={() => { setDataset(d); setSelectedCell(null); }}
                className={cn("px-3 py-1.5 font-medium", dataset === d ? "bg-blue-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50")}
              >
                {d === "original" ? "원본 데이터" : "클리닝됨"}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-start gap-6">
        {/* Method */}
        <div>
          <p className="text-xs font-medium text-gray-500 mb-2">상관계수 방법</p>
          <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden text-xs">
            {(["pearson", "spearman"] as CorrelationMethod[]).map((m) => (
              <button
                key={m}
                onClick={() => { setMethod(m); setSelectedCell(null); }}
                className={cn("px-4 py-2 font-medium capitalize", method === m ? "bg-gray-800 text-white" : "bg-white text-gray-600 hover:bg-gray-50")}
              >
                {m === "pearson" ? "Pearson (선형)" : "Spearman (순위)"}
              </button>
            ))}
          </div>
        </div>

        {/* Column checkboxes */}
        <div>
          <p className="text-xs font-medium text-gray-500 mb-2">포함할 컬럼 (최소 2개)</p>
          <div className="flex flex-wrap gap-2">
            {numericCols.length === 0 ? (
              <p className="text-sm text-gray-400">연속형 컬럼이 없습니다.</p>
            ) : (
              numericCols.map((s) => (
                <label
                  key={s.name}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors",
                    validChecked.has(s.name)
                      ? "bg-blue-50 border-blue-300 text-blue-700"
                      : "bg-white border-gray-200 text-gray-500"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={validChecked.has(s.name)}
                    onChange={() => toggleCol(s.name)}
                    className="accent-blue-500"
                  />
                  {s.name}
                </label>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="flex items-start gap-2 text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-2">
        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
        <span>결측치 처리: Pairwise deletion — 각 쌍마다 두 컬럼 모두 값이 있는 행만 사용합니다. 셀을 클릭하면 산점도를 확인할 수 있습니다.</span>
      </div>

      {/* Heatmap */}
      {!corrResult ? (
        <div className="bg-gray-50 rounded-xl px-6 py-12 text-center text-gray-400 text-sm">
          연속형 컬럼을 2개 이상 선택하세요.
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl p-6 overflow-auto">
          <CorrelationHeatmap
            result={corrResult}
            onCellClick={(i, j) =>
              setSelectedCell((prev) =>
                prev?.[0] === i && prev?.[1] === j ? null : [i, j]
              )
            }
            selectedCell={selectedCell}
          />
        </div>
      )}

      {/* Scatter plot panel */}
      {scatterData && (
        <div className="bg-white border border-blue-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold text-gray-800">
                {scatterData.colX} × {scatterData.colY}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                r = <strong className="text-blue-600">{scatterData.corr.toFixed(4)}</strong>
                {" · "}n = {scatterData.n.toLocaleString()}
              </p>
            </div>
            <button onClick={() => setSelectedCell(null)} className="text-xs text-gray-400 hover:text-gray-600">✕ 닫기</button>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <ScatterChart margin={{ top: 5, right: 20, bottom: 30, left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                type="number"
                dataKey="x"
                name={scatterData.colX}
                tick={{ fontSize: 11 }}
                label={{ value: scatterData.colX, position: "insideBottom", offset: -10, fontSize: 12 }}
              />
              <YAxis
                type="number"
                dataKey="y"
                name={scatterData.colY}
                tick={{ fontSize: 11 }}
                label={{ value: scatterData.colY, angle: -90, position: "insideLeft", fontSize: 12 }}
              />
              <Tooltip
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <div className="bg-white border border-gray-200 rounded-lg p-3 shadow text-xs">
                      <p>{scatterData.colX}: <strong>{payload[0]?.value?.toLocaleString()}</strong></p>
                      <p>{scatterData.colY}: <strong>{payload[1]?.value?.toLocaleString()}</strong></p>
                    </div>
                  ) : null
                }
              />
              <Scatter
                data={scatterData.points.length > 600
                  ? scatterData.points.filter((_, i) => i % Math.ceil(scatterData.points.length / 600) === 0)
                  : scatterData.points}
                fill="#3B82F6"
                fillOpacity={0.5}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
