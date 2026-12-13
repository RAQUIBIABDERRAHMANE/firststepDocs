"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import { AnimateUIProvider } from "@animate-ui/react/provider";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster as DynauraToaster } from "dynaura";
import { IslandPanel } from "@/components/island/island-panel";
import { IslandSearch } from "@/components/island/island-search";
import { islandOffsetFor, showIdleIsland } from "@/lib/island";

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const islandOffset = islandOffsetFor(pathname);

  // Keep the island on screen from first paint; notifications morph it in place.
  useEffect(() => {
    showIdleIsland();
  }, []);

  return (
    <SessionProvider>
      <AnimateUIProvider tempo={1}>
        <ReducedMotionConfig>
          <TooltipProvider delay={200}>
            {children}
            <DynauraToaster
              position="top-center"
              theme="dark"
              offset={islandOffset}
              queue
              maxQueue={3}
            />
            <IslandPanel />
            <IslandSearch />
          </TooltipProvider>
        </ReducedMotionConfig>
      </AnimateUIProvider>
    </SessionProvider>
  );
}
