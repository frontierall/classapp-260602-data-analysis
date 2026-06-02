"use client";

import { MainLayout } from "@/components/layout/MainLayout";
import { FileUploader } from "@/components/upload/FileUploader";
import { AnalysisView } from "@/components/analysis/AnalysisView";
import { VisualizationView } from "@/components/visualization/VisualizationView";
import { CleaningView } from "@/components/cleaning/CleaningView";
import { CorrelationView } from "@/components/correlation/CorrelationView";

function renderContent(activeMenu: string) {
  switch (activeMenu) {
    case "upload":       return <FileUploader />;
    case "analysis":     return <AnalysisView />;
    case "visualization": return <VisualizationView />;
    case "cleaning":     return <CleaningView />;
    case "correlation":  return <CorrelationView />;
    default:             return null;
  }
}

export default function Home() {
  return <MainLayout renderContent={renderContent} />;
}
