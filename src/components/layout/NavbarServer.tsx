import { TopNavbar } from "@/components/layout/TopNavbar";
import { getActiveSession } from "@/lib/auth/session";

export async function NavbarServer() {
  const session = await getActiveSession();
  return <TopNavbar session={session} />;
}
