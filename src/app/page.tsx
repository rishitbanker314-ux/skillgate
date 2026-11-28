import { LandingPage } from "@/components/landing/LandingPage";

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  return <LandingPage searchParams={searchParams} />;
}
