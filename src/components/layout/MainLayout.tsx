"use client";

import { useState } from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { useDataStore } from "@/store/dataStore";

interface MainLayoutProps {
  children?: React.ReactNode;
  renderContent: (activeMenu: string) => React.ReactNode;
}

export function MainLayout({ renderContent }: MainLayoutProps) {
  const [activeMenu, setActiveMenu] = useState("upload");
  const data = useDataStore((s) => s.data);

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar
        activeMenu={activeMenu}
        onMenuSelect={setActiveMenu}
        hasData={!!data}
      />
      <div className="flex flex-col flex-1 min-w-0">
        <TopBar />
        <main className="flex-1 overflow-auto p-6">
          {renderContent(activeMenu)}
        </main>
      </div>
    </div>
  );
}
