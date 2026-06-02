"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { MenuItem } from "@/types";
import { ChevronLeft, ChevronRight, Upload, BarChart2, TrendingUp, Wand2, Grid3x3 } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const ICON_MAP: Record<string, React.ReactNode> = {
  upload: <Upload className="h-4 w-4" />,
  analysis: <BarChart2 className="h-4 w-4" />,
  visualization: <TrendingUp className="h-4 w-4" />,
  cleaning: <Wand2 className="h-4 w-4" />,
  correlation: <Grid3x3 className="h-4 w-4" />,
};

const MENU_ITEMS: MenuItem[] = [
  { id: "upload", label: "파일 업로드", icon: "upload", requiresData: false },
  { id: "analysis", label: "기본 데이터 분석", icon: "analysis", requiresData: true },
  { id: "visualization", label: "데이터 시각화", icon: "visualization", requiresData: true },
  { id: "cleaning", label: "데이터 클리닝", icon: "cleaning", requiresData: true },
  { id: "correlation", label: "상관관계 분석", icon: "correlation", requiresData: true },
];

interface SidebarProps {
  activeMenu: string;
  onMenuSelect: (id: string) => void;
  hasData: boolean;
}

export function Sidebar({ activeMenu, onMenuSelect, hasData }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "relative flex flex-col h-full bg-gray-900 text-white transition-all duration-300 shrink-0",
        collapsed ? "w-14" : "w-56"
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-gray-700">
        {!collapsed && (
          <span className="text-sm font-semibold tracking-wide text-gray-200 truncate">
            Data Analyzer
          </span>
        )}
        <button
          onClick={() => setCollapsed((prev) => !prev)}
          className={cn(
            "rounded-md p-1 hover:bg-gray-700 transition-colors",
            collapsed && "mx-auto"
          )}
          aria-label={collapsed ? "사이드바 펼치기" : "사이드바 접기"}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      <Separator className="bg-gray-700" />

      {/* Menu Items */}
      <nav className="flex flex-col gap-1 p-2 mt-2">
        {MENU_ITEMS.map((item) => {
          const disabled = item.requiresData && !hasData;
          const isActive = activeMenu === item.id;

          const button = (
            <button
              key={item.id}
              onClick={() => !disabled && onMenuSelect(item.id)}
              disabled={disabled}
              className={cn(
                "flex items-center gap-3 w-full rounded-md px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-gray-300 hover:bg-gray-700 hover:text-white",
                disabled && "opacity-40 cursor-not-allowed hover:bg-transparent hover:text-gray-300"
              )}
            >
              <span className="shrink-0">{ICON_MAP[item.icon ?? ""]}</span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );

          if (collapsed) {
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger>{button}</TooltipTrigger>
                <TooltipContent side="right">
                  {item.label}
                  {disabled && " (데이터 없음)"}
                </TooltipContent>
              </Tooltip>
            );
          }

          return <div key={item.id}>{button}</div>;
        })}
      </nav>
    </aside>
  );
}
