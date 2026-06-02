"use client";

import { useMemo, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ScatterChart, Scatter, LineChart,
  Line, PieChart, Pie, Cell, Legend,
} from "recharts";
import { useDataStore } from "@/store/dataStore";
import { getColumnStatsAll, getColumnValues, isMissing } from "@/lib/analysis";
import { DataType } from "@/types";
import { cn } from "@/lib/utils";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type ChartType = "histogram" | "bar" | "pie" | "scatter" | "line" | "cat_num";
type Dataset = "original" | "cleaned";

const CHART_LABELS: Record<ChartType, string> = {
  histogram: "히스토그램",
  bar: "막대 그래프",
  pie: "파이 차트",
  scatter: "산점도",
  line: "라인 차트",
  cat_num: "카테고리별 평균",
};

const COLORS = ["#3B82F6","#8B5CF6","#10B981","#F59E0B","#EF4444","#06B6D4","#F97316","#84CC16","#EC4899"];
const TYPE_LABEL: Record<DataType, string> = {
  numeric: "연속형", categorical: "범주형", datetime: "날짜형", unknown: "알수없음",
};

// ── chart helpers ───────────────────────────────────────────

function histBins(values: number[]) {
  if (!values.length) return [];
  const n = Math.max(5, Math.ceil(Math.log2(values.length) + 1));
  const min = Math.min(...values), max = Math.max(...values);
  if (min === max) return [{ label: String(min), count: values.length }];
  const w = (max - min) / n;
  const bins = Array.from({ length: n }, (_, i) => ({
    label: fmtNum(min + i * w),
    count: 0,
  }));
  for (const v of values) {
    bins[Math.min(n - 1, Math.floor((v - min) / w))].count++;
  }
  return bins;
}

function fmtNum(n: number) {
  return Math.abs(n) >= 10000
    ? (n / 1000).toFixed(0) + "K"
    : n.toFixed(Math.abs(n) < 10 ? 1 : 0);
}

function topN<T extends { count: number }>(arr: T[], n: number): T[] {
  return [...arr].sort((a, b) => b.count - a.count).slice(0, n);
}

function valueFreq(values: unknown[]) {
  const m = new Map<string, number>();
  for (const v of values) m.set(String(v), (m.get(String(v)) ?? 0) + 1);
  return [...m.entries()].map(([label, count]) => ({ label, count }));
}

function pieData(values: unknown[]) {
  const freq = valueFreq(values).sort((a, b) => b.count - a.count);
  const top = freq.slice(0, 8);
  const rest = freq.slice(8).reduce((a, b) => a + b.count, 0);
  const result = top.map(({ label, count }) => ({ name: label, value: count }));
  if (rest > 0) result.push({ name: "기타", value: rest });
  return result;
}

function lineData(xVals: unknown[], yVals: number[]) {
  const grouped = new Map<string, number[]>();
  for (let i = 0; i < xVals.length; i++) {
    const d = new Date(String(xVals[i]));
    if (isNaN(d.getTime())) continue;
    const key = d.toISOString().slice(0, 10);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(yVals[i]);
  }
  return [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, vs]) => ({
      date,
      value: +(vs.reduce((a, b) => a + b, 0) / vs.length).toFixed(2),
    }));
}

function catNumData(xVals: unknown[], yVals: number[]) {
  const g = new Map<string, number[]>();
  for (let i = 0; i < xVals.length; i++) {
    const k = String(xVals[i]);
    if (!g.has(k)) g.set(k, []);
    g.get(k)!.push(yVals[i]);
  }
  return [...g.entries()]
    .map(([label, vs]) => ({
      label,
      avg: +(vs.reduce((a, b) => a + b, 0) / vs.length).toFixed(2),
    }))
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 15);
}

function validChartTypes(xType: DataType, yType: DataType | null): ChartType[] {
  if (yType === null) {
    if (xType === "numeric") return ["histogram"];
    if (xType === "categorical") return ["bar", "pie"];
    if (xType === "datetime") return ["bar"];
    return [];
  }
  if (xType === "numeric" && yType === "numeric") return ["scatter"];
  if (xType === "datetime" && yType === "numeric") return ["line"];
  if (xType === "categorical" && yType === "numeric") return ["cat_num"];
  if (xType === "numeric" && yType === "categorical") return ["cat_num"];
  return [];
}

// ── custom tooltips ─────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const TipBox = ({ label, rows }: { label: string; rows: [string, unknown][] }) => (
  <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg text-sm min-w-[120px]">
    <p className="font-medium text-gray-700 mb-1">{label}</p>
    {rows.map(([k, v]) => (
      <p key={k} className="text-gray-600">{k}: <span className="font-medium text-blue-600">{typeof v === "number" ? v.toLocaleString() : String(v)}</span></p>
    ))}
  </div>
);

// ── main component ──────────────────────────────────────────

export function VisualizationView() {
  const data = useDataStore((s) => s.data);
  const cleanedData = useDataStore((s) => s.cleanedData);

  const [dataset, setDataset] = useState<Dataset>("original");
  const [xCol, setXCol] = useState("");
  const [yCol, setYCol] = useState("");
  const [chartType, setChartType] = useState<ChartType | null>(null);

  const activeData = dataset === "cleaned" && cleanedData ? cleanedData : data;
  const columnStats = useMemo(
    () => (activeData ? getColumnStatsAll(activeData) : []),
    [activeData]
  );

  const xStats = columnStats.find((s) => s.name === xCol);
  const yStats = yCol ? columnStats.find((s) => s.name === yCol) : null;
  const xType = xStats?.dataType ?? null;
  const yType = yStats?.dataType ?? null;

  const available = xType ? validChartTypes(xType, yType) : [];

  // Auto-select chart type when available types change
  const effectiveChart = chartType && available.includes(chartType)
    ? chartType
    : available[0] ?? null;

  // Compute chart data + missing count
  const { chartData, missingCount } = useMemo(() => {
    if (!activeData || !xCol || !xStats || !effectiveChart) {
      return { chartData: null, missingCount: 0 };
    }

    const rawX = getColumnValues(activeData.rows, xCol);
    const rawY = yCol ? getColumnValues(activeData.rows, yCol) : [];

    // Pairwise exclusion of missing values
    const pairs: [unknown, unknown][] = rawX.map((x, i) => [x, rawY[i] ?? null]);
    const excluded = pairs.filter(([x, y]) =>
      isMissing(x) || (yCol ? isMissing(y) : false)
    ).length;

    const validX = pairs.filter(([x, y]) => !isMissing(x) && (yCol ? !isMissing(y) : true)).map(([x]) => x);
    const validY = pairs.filter(([x, y]) => !isMissing(x) && (yCol ? !isMissing(y) : true)).map(([, y]) => y);

    if (effectiveChart === "histogram") {
      const nums = validX.map((v) => Number(String(v).replace(/,/g, ""))).filter((n) => !isNaN(n));
      return { chartData: histBins(nums), missingCount: excluded };
    }

    if (effectiveChart === "bar") {
      const freq = topN(valueFreq(validX), 20);
      return { chartData: freq, missingCount: excluded };
    }

    if (effectiveChart === "pie") {
      return { chartData: pieData(validX), missingCount: excluded };
    }

    if (effectiveChart === "scatter") {
      const raw = validX.map((x, i) => ({
        x: Number(String(x).replace(/,/g, "")),
        y: Number(String(validY[i]).replace(/,/g, "")),
      })).filter((p) => !isNaN(p.x) && !isNaN(p.y));
      // Sample if too many points
      const MAX = 800;
      const sampled = raw.length > MAX
        ? Array.from({ length: MAX }, (_, i) => raw[Math.floor(i * raw.length / MAX)])
        : raw;
      return { chartData: sampled, missingCount: excluded };
    }

    if (effectiveChart === "line") {
      const nums = validY.map((v) => Number(String(v).replace(/,/g, ""))).filter((n) => !isNaN(n));
      return { chartData: lineData(validX, nums), missingCount: excluded };
    }

    if (effectiveChart === "cat_num") {
      const isXCat = xType === "categorical";
      const catVals = isXCat ? validX : validY;
      const numVals = isXCat
        ? validY.map((v) => Number(String(v).replace(/,/g, ""))).filter((n) => !isNaN(n))
        : validX.map((v) => Number(String(v).replace(/,/g, ""))).filter((n) => !isNaN(n));
      return { chartData: catNumData(catVals, numVals), missingCount: excluded };
    }

    return { chartData: null, missingCount: excluded };
  }, [activeData, xCol, yCol, effectiveChart, xStats, xType, yCol]);

  if (!activeData) return null;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-semibold text-gray-800">데이터 시각화</h2>
        {cleanedData && (
          <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden text-xs">
            {(["original", "cleaned"] as Dataset[]).map((d) => (
              <button
                key={d}
                onClick={() => { setDataset(d); setXCol(""); setYCol(""); setChartType(null); }}
                className={cn("px-3 py-1.5 font-medium", dataset === d ? "bg-blue-500 text-white" : "bg-white text-gray-600 hover:bg-gray-50")}
              >
                {d === "original" ? "원본 데이터" : "클리닝됨"}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Column selectors */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-600 whitespace-nowrap">X축 컬럼</label>
          <select
            value={xCol}
            onChange={(e) => { setXCol(e.target.value); setYCol(""); setChartType(null); }}
            className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-300"
          >
            <option value="">-- 선택 --</option>
            {columnStats.map((s) => (
              <option key={s.name} value={s.name}>{s.name} ({TYPE_LABEL[s.dataType]})</option>
            ))}
          </select>
        </div>

        {xCol && (
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-600 whitespace-nowrap">Y축 컬럼</label>
            <select
              value={yCol}
              onChange={(e) => { setYCol(e.target.value); setChartType(null); }}
              className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              <option value="">없음 (단변량)</option>
              {columnStats
                .filter((s) => s.name !== xCol)
                .map((s) => (
                  <option key={s.name} value={s.name}>{s.name} ({TYPE_LABEL[s.dataType]})</option>
                ))}
            </select>
          </div>
        )}

        {/* Chart type buttons */}
        {available.length > 1 && (
          <div className="flex items-center gap-1 ml-auto">
            {available.map((t) => (
              <button
                key={t}
                onClick={() => setChartType(t)}
                className={cn(
                  "px-3 py-1.5 text-xs rounded-lg border font-medium transition-colors",
                  effectiveChart === t
                    ? "bg-blue-500 text-white border-blue-500"
                    : "bg-white text-gray-600 border-gray-200 hover:border-blue-300"
                )}
              >
                {CHART_LABELS[t]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Missing value warning */}
      {missingCount > 0 && (
        <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>결측치로 인해 <strong>{missingCount}행</strong>이 차트에서 제외됐습니다.</span>
        </div>
      )}

      {/* Chart area */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 min-h-[440px] flex items-center justify-center">
        {!xCol ? (
          <div className="text-center text-gray-400">
            <p className="text-lg font-medium mb-1">컬럼을 선택하세요</p>
            <p className="text-sm">X축 컬럼을 선택하면 차트가 그려집니다</p>
          </div>
        ) : !effectiveChart || !chartData ? (
          <div className="text-center text-gray-400">
            <p className="text-sm">이 컬럼 조합으로 그릴 수 있는 차트가 없습니다</p>
            <p className="text-xs mt-1">연속형·날짜형과 다른 컬럼을 조합해보세요</p>
          </div>
        ) : (
          <div className="w-full">
            <p className="text-sm font-medium text-gray-600 mb-4 text-center">
              {CHART_LABELS[effectiveChart]} — {xCol}{yCol ? ` × ${yCol}` : ""}
            </p>
            <ChartRenderer type={effectiveChart} data={chartData} xCol={xCol} yCol={yCol} />
          </div>
        )}
      </div>
    </div>
  );
}

// ── chart renderer ──────────────────────────────────────────

function ChartRenderer({ type, data, xCol, yCol }: {
  type: ChartType;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any[];
  xCol: string;
  yCol: string;
}) {
  if (type === "histogram") {
    return (
      <ResponsiveContainer width="100%" height={360}>
        <BarChart data={data} margin={{ top: 5, right: 20, bottom: 40, left: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="label" angle={-35} textAnchor="end" tick={{ fontSize: 11 }} interval={Math.max(0, Math.floor(data.length / 10) - 1)} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip content={({ active, payload }) =>
            active && payload?.length
              ? <TipBox label={payload[0].payload.label} rows={[["개수", payload[0].value]]} />
              : null
          } />
          <Bar dataKey="count" fill="#3B82F6" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (type === "bar") {
    return (
      <ResponsiveContainer width="100%" height={360}>
        <BarChart data={data} layout="vertical" margin={{ top: 5, right: 40, bottom: 5, left: 80 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 12 }} />
          <YAxis type="category" dataKey="label" tick={{ fontSize: 12 }} width={76} />
          <Tooltip content={({ active, payload }) =>
            active && payload?.length
              ? <TipBox label={payload[0].payload.label} rows={[["개수", payload[0].value]]} />
              : null
          } />
          <Bar dataKey="count" fill="#3B82F6" radius={[0, 3, 3, 0]} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (type === "pie") {
    return (
      <ResponsiveContainer width="100%" height={360}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={140} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(1)}%`} labelLine={false}>
            {data.map((_: unknown, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  if (type === "scatter") {
    return (
      <ResponsiveContainer width="100%" height={360}>
        <ScatterChart margin={{ top: 5, right: 20, bottom: 40, left: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis type="number" dataKey="x" name={xCol} tick={{ fontSize: 12 }} label={{ value: xCol, position: "insideBottom", offset: -10, fontSize: 12 }} />
          <YAxis type="number" dataKey="y" name={yCol} tick={{ fontSize: 12 }} label={{ value: yCol, angle: -90, position: "insideLeft", fontSize: 12 }} />
          <Tooltip content={({ active, payload }) =>
            active && payload?.length
              ? <TipBox label="데이터 포인트" rows={[[xCol, payload[0]?.value], [yCol, payload[1]?.value]]} />
              : null
          } />
          <Scatter data={data} fill="#3B82F6" fillOpacity={0.5} />
        </ScatterChart>
      </ResponsiveContainer>
    );
  }

  if (type === "line") {
    return (
      <ResponsiveContainer width="100%" height={360}>
        <LineChart data={data} margin={{ top: 5, right: 20, bottom: 40, left: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} angle={-35} textAnchor="end" interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip content={({ active, payload }) =>
            active && payload?.length
              ? <TipBox label={payload[0].payload.date} rows={[[yCol, payload[0].value]]} />
              : null
          } />
          <Line type="monotone" dataKey="value" stroke="#3B82F6" dot={data.length < 60} strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (type === "cat_num") {
    return (
      <ResponsiveContainer width="100%" height={360}>
        <BarChart data={data} layout="vertical" margin={{ top: 5, right: 60, bottom: 5, left: 80 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 12 }} />
          <YAxis type="category" dataKey="label" tick={{ fontSize: 12 }} width={76} />
          <Tooltip content={({ active, payload }) =>
            active && payload?.length
              ? <TipBox label={payload[0].payload.label} rows={[["평균", payload[0].value]]} />
              : null
          } />
          <Bar dataKey="avg" fill="#8B5CF6" radius={[0, 3, 3, 0]} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  return null;
}
