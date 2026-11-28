import { Suspense, type ReactNode } from "react";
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
      <div className="flex flex-1 flex-col pb-16 lg:pl-60">{children}</div>
    </>
  );
}
