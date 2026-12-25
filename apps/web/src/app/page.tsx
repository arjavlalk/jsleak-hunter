"use client";

import { useEffect, useState } from "react";
import { Dashboard } from "@/components/dashboard";
import { LandingHero } from "@/components/landing-hero";

interface SessionResponse {
  authenticated: boolean;
  user: { name: string; email: string } | null;
}

export default function HomePage() {
  const [operatorName, setOperatorName] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => res.json() as Promise<SessionResponse>)
      .then((data) => {
        if (active && data.authenticated && data.user) {
          setOperatorName(data.user.name || data.user.email);
        }
      })
      .catch(() => {
        // Unauthenticated
      })
      .finally(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleExitWorkspace = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setOperatorName(null);
  };

  if (!checked) {
    return <div className="min-h-screen bg-[#06141B]" />;
  }

  if (!operatorName) {
    return <LandingHero />;
  }

  return <Dashboard operatorName={operatorName} onExitWorkspace={() => void handleExitWorkspace()} />;
}
