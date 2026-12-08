import type { Metadata } from "next";
import { Suspense } from "react";
import { SourcesPage } from "@/components/SourcesPage";

export const metadata: Metadata = { title: "Sources & method · Strait" };

export default function Sources() {
  return (
    <Suspense>
      <SourcesPage />
    </Suspense>
  );
}
