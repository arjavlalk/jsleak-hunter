"use client";

import { ArrowRight, Code2, FileCode2, Globe, Lock, Shield, X } from "lucide-react";
import { useState } from "react";

interface LandingHeroProps {
  onEnterWorkspace: (operatorName: string) => void;
}

export function LandingHero({ onEnterWorkspace }: LandingHeroProps) {
  const [loginOpen, setLoginOpen] = useState(false);
  const [operatorName, setOperatorName] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onEnterWorkspace(operatorName.trim() || "Operator");
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#06141B] text-[#CCD0CF]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 72% 28%, rgba(155,168,171,0.2) 0%, rgba(74,92,106,0.14) 36%, rgba(17,33,45,0.45) 65%, rgba(6,20,27,1) 100%)",
        }}
      />

      {/* Top Navigation */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#253745] bg-[#11212D] text-[#CCD0CF]">
            <Shield className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight">JSLeak Hunter</span>
        </div>

        <nav className="hidden items-center gap-1 rounded-full border border-[#253745] bg-[#11212D]/85 px-2 py-1.5 backdrop-blur-md md:flex">
          <button
            type="button"
            onClick={() => onEnterWorkspace("Operator")}
            className="rounded-full px-4 py-1 text-xs font-medium text-[#CCD0CF] transition hover:bg-[#253745]"
          >
            Dashboard
          </button>
          <a
            href="https://github.com/arjavlalk/jsleak-hunter#readme"
            target="_blank"
            rel="noreferrer"
            className="rounded-full px-4 py-1 text-xs font-medium text-[#9BA8AB] transition hover:bg-[#253745] hover:text-[#CCD0CF]"
          >
            Docs
          </a>
          <a
            href="https://github.com/arjavlalk/jsleak-hunter"
            target="_blank"
            rel="noreferrer"
            className="rounded-full px-4 py-1 text-xs font-medium text-[#9BA8AB] transition hover:bg-[#253745] hover:text-[#CCD0CF]"
          >
            GitHub
          </a>
        </nav>

        <button
          type="button"
          onClick={() => setLoginOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-[#253745] bg-[#11212D] px-4 py-2 text-xs font-medium text-[#CCD0CF] transition hover:border-[#4A5C6A] hover:bg-[#253745]"
        >
          <Lock className="h-3.5 w-3.5 text-[#9BA8AB]" />
          <span>Sign In</span>
        </button>
      </header>

      {/* Main Hero */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-[#CCD0CF] sm:text-5xl lg:text-6xl">
            JS Surface & Secret Defense
          </h1>

          <p className="mx-auto mt-4 max-w-lg text-sm text-[#9BA8AB] sm:text-base">
            Scan JavaScript bundles for exposed routes, secrets, and source maps.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onEnterWorkspace("Operator")}
              className="inline-flex items-center gap-2 rounded-full bg-[#CCD0CF] px-6 py-2.5 text-sm font-semibold text-[#06141B] transition hover:bg-white"
            >
              <span>Open App</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-[#4A5C6A] bg-[#11212D]/85 px-6 py-2.5 text-sm font-medium text-[#CCD0CF] transition hover:bg-[#253745]"
            >
              <span>Sign In</span>
            </button>
          </div>
        </div>

        {/* Clean 4-pill capability row */}
        <div className="mt-14 grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#253745]/80 bg-[#11212D]/70 px-3 py-2.5 text-xs font-medium text-[#CCD0CF]">
            <Code2 className="h-3.5 w-3.5 text-[#9BA8AB]" />
            <span>AST Parser</span>
          </div>
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#253745]/80 bg-[#11212D]/70 px-3 py-2.5 text-xs font-medium text-[#CCD0CF]">
            <Lock className="h-3.5 w-3.5 text-[#9BA8AB]" />
            <span>Redacted Output</span>
          </div>
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#253745]/80 bg-[#11212D]/70 px-3 py-2.5 text-xs font-medium text-[#CCD0CF]">
            <Globe className="h-3.5 w-3.5 text-[#9BA8AB]" />
            <span>Scope Guard</span>
          </div>
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#253745]/80 bg-[#11212D]/70 px-3 py-2.5 text-xs font-medium text-[#CCD0CF]">
            <FileCode2 className="h-3.5 w-3.5 text-[#9BA8AB]" />
            <span>JSON & HTML</span>
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="relative z-10 border-t border-[#253745]/60 bg-[#06141B]/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 text-xs text-[#9BA8AB]">
          <span>JSLeak Hunter</span>
          <span>MIT License</span>
        </div>
      </footer>

      {/* Sign-In Modal */}
      {loginOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06141B]/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-[#253745] bg-[#11212D] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#CCD0CF]">Sign In</h2>
              <button
                type="button"
                onClick={() => setLoginOpen(false)}
                className="rounded-lg p-1 text-[#9BA8AB] hover:bg-[#253745] hover:text-[#CCD0CF]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#9BA8AB]">
                  Name
                </label>
                <input
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  className="w-full rounded-lg border border-[#253745] bg-[#06141B] px-3 py-2 text-sm text-[#CCD0CF] outline-none focus:border-[#9BA8AB]"
                  placeholder="Operator"
                  required
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLoginOpen(false)}
                  className="rounded-full border border-[#253745] px-4 py-2 text-xs font-medium text-[#9BA8AB] hover:bg-[#253745] hover:text-[#CCD0CF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#CCD0CF] px-5 py-2 text-xs font-semibold text-[#06141B] hover:bg-white"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
