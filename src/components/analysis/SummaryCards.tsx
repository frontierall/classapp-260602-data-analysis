"use client";

import { DatasetSummary } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Rows3, Columns3, AlertTriangle, Percent } from "lucide-react";

interface SummaryCardsProps {
  summary: DatasetSummary;
}

interface StatCard {
  title: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  highlight?: boolean;
}

export function SummaryCards({ summary }: SummaryCardsProps) {
  const cards: StatCard[] = [
    {
      title: "전체 행",
      value: summary.rowCount.toLocaleString(),
      icon: <Rows3 className="h-5 w-5 text-blue-500" />,
    },
    {
      title: "전체 열",
      value: summary.columnCount.toLocaleString(),
      icon: <Columns3 className="h-5 w-5 text-purple-500" />,
    },
    {
      title: "결측치 개수",
      value: summary.totalMissing.toLocaleString(),
      sub: `전체 셀 ${(summary.rowCount * summary.columnCount).toLocaleString()}개 중`,
      icon: <AlertTriangle className="h-5 w-5 text-amber-500" />,
      highlight: summary.totalMissing > 0,
    },
    {
      title: "결측치 비율",
      value: `${(summary.missingRatio * 100).toFixed(2)}%`,
      icon: <Percent className="h-5 w-5 text-orange-500" />,
      highlight: summary.missingRatio > 0.05,
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <Card
          key={card.title}
          className={card.highlight ? "border-amber-200 bg-amber-50/40" : ""}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-gray-500">
              {card.title}
            </CardTitle>
            {card.icon}
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-gray-800">{card.value}</p>
            {card.sub && (
              <p className="text-xs text-gray-400 mt-1">{card.sub}</p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
