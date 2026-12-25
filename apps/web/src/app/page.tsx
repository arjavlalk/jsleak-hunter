import { Dashboard } from "@/components/dashboard";
import { LandingHero } from "@/components/landing-hero";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();

  if (!user) {
    return <LandingHero />;
  }

  return <Dashboard operatorName={user.name || user.email} />;
}
