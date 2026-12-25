"use client";

import {
  ArrowRight,
  Code2,
  FileCode2,
  Globe,
  Lock,
  Shield,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";
import { useState } from "react";

interface LandingHeroProps {
  onEnterWorkspace: (operatorName: string) => void;
}

export function LandingHero({ onEnterWorkspace }: LandingHeroProps) {
  const [loginOpen, setLoginOpen] = useState(false);
  const [operatorName, setOperatorName] = useState("Security Researcher");
  const [workspaceLabel, setWorkspaceLabel] = useState("default-audit");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = operatorName.trim() || "Security Researcher";
    onEnterWorkspace(label);
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#06141B] text-[#CCD0CF]">
      {/* Studio-lit radial atmosphere matching #06141B -> #11212D -> #253745 -> #9BA8AB */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 72% 28%, rgba(155,168,171,0.22) 0%, rgba(74,92,106,0.16) 34%, rgba(17,33,45,0.45) 64%, rgba(6,20,27,1) 100%)",
        }}
      />

      {/* Subtle hairline connection arcs (desktop) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden h-full w-full opacity-25 lg:block"
        viewBox="0 0 1440 860"
        fill="none"
      >
        <path
          d="M170 250 C 310 250, 350 380, 490 410"
          stroke="#9BA8AB"
          strokeWidth="1"
        />
        <path
          d="M180 610 C 320 610, 360 470, 490 440"
          stroke="#9BA8AB"
          strokeWidth="1"
        />
        <path
          d="M1270 245 C 1130 245, 1080 380, 950 410"
          stroke="#9BA8AB"
          strokeWidth="1"
        />
        <path
          d="M1260 610 C 1120 610, 1080 470, 950 440"
          stroke="#9BA8AB"
          strokeWidth="1"
        />
        <line x1="720" y1="530" x2="720" y2="730" stroke="#4A5C6A" strokeWidth="1" />
        <line x1="690" y1="560" x2="690" y2="700" stroke="#253745" strokeWidth="1" />
        <line x1="750" y1="560" x2="750" y2="700" stroke="#253745" strokeWidth="1" />
      </svg>

      {/* Top Floating Pill Navigation */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#253745] bg-[#11212D] text-[#CCD0CF]">
            <Shield className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-[#CCD0CF]">
            JSLeak Hunter
          </span>
        </div>

        <nav className="hidden items-center gap-1 rounded-full border border-[#253745] bg-[#11212D]/85 px-2 py-1.5 backdrop-blur-md md:flex">
          <a
            href="#capabilities"
            className="rounded-full px-3.5 py-1 text-xs font-medium text-[#CCD0CF] transition hover:bg-[#253745]"
          >
            Capabilities
          </a>
          <a
            href="#ast"
            className="rounded-full px-3.5 py-1 text-xs font-medium text-[#9BA8AB] transition hover:bg-[#253745] hover:text-[#CCD0CF]"
          >
            AST Engine
          </a>
          <a
            href="#redaction"
            className="rounded-full px-3.5 py-1 text-xs font-medium text-[#9BA8AB] transition hover:bg-[#253745] hover:text-[#CCD0CF]"
          >
            Redaction
          </a>
          <a
            href="https://github.com/arjavlalk/jsleak-hunter"
            target="_blank"
            rel="noreferrer"
            className="rounded-full px-3.5 py-1 text-xs font-medium text-[#9BA8AB] transition hover:bg-[#253745] hover:text-[#CCD0CF]"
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

      {/* Main Centered Hero + 4 Floating Nodes */}
      <main
        id="capabilities"
        className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-6 py-12"
      >
        {/* Corner Node 1 (Top Left) */}
        <div className="mb-6 hidden w-full justify-between lg:flex">
          <div className="flex items-center gap-3 rounded-xl border border-[#253745]/80 bg-[#11212D]/70 px-3.5 py-2.5 backdrop-blur">
            <Code2 className="h-4 w-4 text-[#9BA8AB]" />
            <div>
              <div className="text-xs font-semibold text-[#CCD0CF]">Tree-sitter AST</div>
              <div className="text-[11px] text-[#9BA8AB]">Routes & source maps</div>
            </div>
          </div>

          <div
            id="ast"
            className="flex items-center gap-3 rounded-xl border border-[#253745]/80 bg-[#11212D]/70 px-3.5 py-2.5 backdrop-blur"
          >
            <Globe className="h-4 w-4 text-[#9BA8AB]" />
            <div>
              <div className="text-xs font-semibold text-[#CCD0CF]">Scope Guard</div>
              <div className="text-[11px] text-[#9BA8AB]">SSRF & IP allowlists</div>
            </div>
          </div>
        </div>

        {/* Center Hero */}
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#253745] bg-[#11212D]/90 px-3.5 py-1.5 text-xs text-[#9BA8AB]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#CCD0CF]" />
            <span>v0.1.0 · Passive JS Attack-Surface & Secret Analyzer</span>
          </div>

          <h1 className="text-4xl font-semibold tracking-tight text-[#CCD0CF] sm:text-5xl lg:text-6xl">
            One-click for JS Surface Defense
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#9BA8AB] sm:text-base">
            Inspect JavaScript bundles with an ECMAScript AST, map exposed API routes, suppress
            harmless public IDs, and export strictly redacted reports.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onEnterWorkspace("Security Researcher")}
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
              <span>Operator Sign In</span>
            </button>
          </div>
        </div>

        {/* Corner Nodes 3 & 4 (Bottom Left / Right) */}
        <div id="redaction" className="mt-10 hidden w-full justify-between lg:flex">
          <div className="flex items-center gap-3 rounded-xl border border-[#253745]/80 bg-[#11212D]/70 px-3.5 py-2.5 backdrop-blur">
            <Lock className="h-4 w-4 text-[#9BA8AB]" />
            <div>
              <div className="text-xs font-semibold text-[#CCD0CF]">Strict Redaction</div>
              <div className="text-[11px] text-[#9BA8AB]">Zero raw secret storage</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#253745]/80 bg-[#11212D]/70 px-3.5 py-2.5 backdrop-blur">
            <FileCode2 className="h-4 w-4 text-[#9BA8AB]" />
            <div>
              <div className="text-xs font-semibold text-[#CCD0CF]">XSS-Safe Reports</div>
              <div className="text-[11px] text-[#9BA8AB]">Escaped HTML & JSON</div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Capability Bar */}
      <footer className="relative z-10 border-t border-[#253745]/70 bg-[#06141B]/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-[#9BA8AB]">
          <div className="flex flex-wrap items-center gap-6">
            <span className="flex items-center gap-1.5">
              <Code2 className="h-3.5 w-3.5" /> tree-sitter-javascript
            </span>
            <span className="flex items-center gap-1.5">
              <Terminal className="h-3.5 w-3.5" /> jsleak CLI
            </span>
            <span className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5" /> SHA-256 Dedup
            </span>
            <span className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5" /> Playwright ScopeGuard
            </span>
          </div>
          <span>MIT Licensed · Passive Analysis Only</span>
        </div>
      </footer>

      {/* Operator Workspace Sign-In Modal */}
      {loginOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06141B]/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#253745] bg-[#11212D] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#253745] text-[#CCD0CF]">
                  <Shield className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#CCD0CF]">
                    Enter Security Workspace
                  </h2>
                  <p className="text-xs text-[#9BA8AB]">
                    Configure your operator session label
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLoginOpen(false)}
                className="rounded-lg p-1 text-[#9BA8AB] hover:bg-[#253745] hover:text-[#CCD0CF]"
                aria-label="Close sign-in dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#9BA8AB]">
                  Operator Name
                </label>
                <input
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  className="w-full rounded-lg border border-[#253745] bg-[#06141B] px-3 py-2 text-sm text-[#CCD0CF] outline-none focus:border-[#9BA8AB]"
                  placeholder="Security Researcher"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#9BA8AB]">
                  Audit Workspace Label
                </label>
                <input
                  type="text"
                  value={workspaceLabel}
                  onChange={(e) => setWorkspaceLabel(e.target.value)}
                  className="w-full rounded-lg border border-[#253745] bg-[#06141B] px-3 py-2 text-sm text-[#CCD0CF] outline-none focus:border-[#9BA8AB]"
                  placeholder="default-audit"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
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
                  <span>Launch Dashboard</span>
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
