import { TopNavbar } from "@/components/layout/TopNavbar";
import {
  getActiveSession,
  getBackgroundSupabaseAccount,
} from "@/lib/auth/session";

export async function NavbarServer() {
  const [session, backgroundAccount] = await Promise.all([
    getActiveSession(),
    getBackgroundSupabaseAccount(),
  ]);
  return (
    <TopNavbar session={session} backgroundAccount={backgroundAccount} />
  );
}
