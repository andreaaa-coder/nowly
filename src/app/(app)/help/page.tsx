"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { HelpPage } from "@/components/help";
import { Skeleton } from "@/components/ui";

// El layout de (app) ya aporta el proveedor de datos y la cáscara.
export default function HelpRoute() {
  return (
    <Suspense fallback={<Skeleton reduced lines={3} />}>
      <HelpBody />
    </Suspense>
  );
}

function HelpBody() {
  const screen = useSearchParams().get("screen") ?? undefined;
  return <HelpPage initialScreen={screen} />;
}
