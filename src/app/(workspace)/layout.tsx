import { Suspense, type ReactNode } from "react";
import { SqlInspectorDrawer } from "@/components/inspector/SqlInspectorDrawer";
import { NavbarServer } from "@/components/layout/NavbarServer";
import { NavbarFallback } from "@/components/layout/TopNavbar";

export default function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <Suspense fallback={<NavbarFallback />}>
        <NavbarServer />
      </Suspense>
      <div className="flex w-full min-w-0 flex-1 flex-col overflow-x-clip pb-16 lg:pl-60">
        {children}
      </div>
      <SqlInspectorDrawer />
    </>
  );
}
