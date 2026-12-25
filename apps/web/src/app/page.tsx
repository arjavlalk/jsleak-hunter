"use client";

import { useEffect, useState } from "react";
import { Dashboard } from "@/components/dashboard";
import { LandingHero } from "@/components/landing-hero";

const SESSION_KEY = "jsleak_operator_session";

export default function HomePage() {
  const [operatorName, setOperatorName] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      setOperatorName(saved);
    }
  }, []);

  const handleEnterWorkspace = (name: string) => {
    window.sessionStorage.setItem(SESSION_KEY, name);
    setOperatorName(name);
  };

  const handleExitWorkspace = () => {
    window.sessionStorage.removeItem(SESSION_KEY);
    setOperatorName(null);
  };

  if (!operatorName) {
    return <LandingHero onEnterWorkspace={handleEnterWorkspace} />;
  }

  return <Dashboard operatorName={operatorName} onExitWorkspace={handleExitWorkspace} />;
}
