import type { ReactNode } from "react";
import { PlannerProvider } from "@/components/planner-provider";
import { AppShell } from "@/components/shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <PlannerProvider>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-sm"
      >
        Ir al contenido
      </a>
      <AppShell>{children}</AppShell>
    </PlannerProvider>
  );
}
