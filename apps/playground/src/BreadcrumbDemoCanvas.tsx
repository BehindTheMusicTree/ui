import type { ReactNode } from "react";

export function BreadcrumbDemoCanvas({ children }: { children: ReactNode }) {
  return <div className="relative min-h-24 rounded-lg bg-gray-100 p-3">{children}</div>;
}
