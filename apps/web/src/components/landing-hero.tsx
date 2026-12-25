"use client";

import { useEffect, useState } from "react";

export function LandingHero() {
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("auth_error");
    if (!err) return;
    queueMicrotask(() => {
      if (err === "google_not_configured") {
        setAuthError(
          "Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel environment variables."
        );
      } else {
        setAuthError("Google sign-in could not be completed. Please try again.");
      }
    });
  }, []);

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

      <div className="h-6" />

      {/* Main Hero */}
      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-transparent.png"
          alt="JSLeak Hunter"
          className="mb-6 h-16 w-16 object-contain"
        />

        <h1 className="text-4xl font-semibold tracking-tight text-[#CCD0CF] sm:text-5xl lg:text-6xl">
          JS Surface & Secret Defense
        </h1>

        <p className="mx-auto mt-4 max-w-lg text-sm text-[#9BA8AB] sm:text-base">
          Scan JavaScript bundles for exposed routes, secrets, and source maps.
        </p>

        <div className="mt-8 flex justify-center">
          <a
            href="/api/auth/google"
            className="inline-flex items-center gap-3 rounded-full bg-[#CCD0CF] px-6 py-2.5 text-sm font-semibold text-[#06141B] transition hover:bg-white"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Sign in with Google</span>
          </a>
        </div>

        {authError && (
          <p className="mt-5 max-w-md rounded-xl border border-[#253745] bg-[#11212D]/90 px-4 py-2.5 text-xs text-[#9BA8AB]">
            {authError}
          </p>
        )}
      </main>

      {/* Bottom Center Docs Only */}
      <footer className="relative z-10 py-5 text-center">
        <a
          href="https://github.com/arjavlalk/jsleak-hunter#readme"
          target="_blank"
          rel="noreferrer"
          className="text-xs font-medium text-[#9BA8AB] transition hover:text-[#CCD0CF]"
        >
          Docs
        </a>
      </footer>
    </div>
  );
}
