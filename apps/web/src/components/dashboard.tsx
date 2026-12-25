"use client";

import {
  AlertTriangle,
  Download,
  FileCode2,
  FolderSearch,
  Globe,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  type AssetType,
  type ExtractedAsset,
  type ScanListItem,
  type ScanResult,
  deleteScan,
  fetchScan,
  fetchScans,
  reportDownloadUrl,
  runBrowserScan,
  runSnippetScan,
  runUploadScan,
  wipeAccountData,
} from "@/lib/api";

type TabId = "overview" | "new-scan" | "surface" | "findings";
type ScanMode = "snippet" | "upload" | "browser";

interface DashboardProps {
  operatorName: string;
}

const SAMPLE_SNIPPET = `const API_BASE = "https://api.example.test/v1";
export async function loadUser(id) {
  return fetch(\`\${API_BASE}/users/\${id}\`);
}
//# sourceMappingURL=app.bundle.js.map
`;

export function Dashboard({ operatorName }: DashboardProps) {
  const [tab, setTab] = useState<TabId>("overview");
  const [scanMode, setScanMode] = useState<ScanMode>("snippet");
  const [scans, setScans] = useState<ScanListItem[]>([]);
  const [activeScan, setActiveScan] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [modeFilter, setModeFilter] = useState<"all" | ScanMode>("all");

  // New Scan form state
  const [snippetName, setSnippetName] = useState("bundle.js");
  const [snippetCode, setSnippetCode] = useState(SAMPLE_SNIPPET);
  const [uploadLabel, setUploadLabel] = useState("uploaded-bundle");
  const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null);
  const [browserUrl, setBrowserUrl] = useState("");
  const [allowedHosts, setAllowedHosts] = useState("");
  const [assetFilter, setAssetFilter] = useState<AssetType | "all">("all");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    "wipe" | "delete-account" | "logout" | null
  >(null);

  useEffect(() => {
    let active = true;
    fetchScans()
      .then(async (list) => {
        if (!active) return;
        setError(null);
        setScans(list);
        if (list.length > 0) {
          const detail = await fetchScan(list[0].scan_id);
          if (active) setActiveScan(detail);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load scans");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleExitWorkspace = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/");
  };

  const handleWipeDataOnly = async () => {
    setLoading(true);
    setError(null);
    try {
      await wipeAccountData();
      setActiveScan(null);
      setScans([]);
      setConfirmAction(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to wipe data");
      setConfirmAction(null);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setLoading(true);
    setError(null);
    try {
      await wipeAccountData();
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.assign("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete account");
      setConfirmAction(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectScan = async (scanId: string) => {
    setLoading(true);
    setError(null);
    try {
      const detail = await fetchScan(scanId);
      setActiveScan(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scan");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteScan = async (scanId: string) => {
    setError(null);
    try {
      await deleteScan(scanId);
      if (activeScan?.scan_id === scanId) {
        setActiveScan(null);
      }
      setScans(await fetchScans());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete scan");
    }
  };

  const handleSnippetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await runSnippetScan(snippetName, snippetCode);
      setActiveScan(result);
      setScans(await fetchScans());
      setTab("findings");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Snippet scan failed");
    } finally {
      setLoading(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFiles || selectedFiles.length === 0) {
      setError("Select at least one .js, .mjs, .cjs, or .map file.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await runUploadScan(selectedFiles, uploadLabel);
      setActiveScan(result);
      setScans(await fetchScans());
      setTab("surface");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload scan failed");
    } finally {
      setLoading(false);
    }
  };

  const handleBrowserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const hosts = allowedHosts
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean);
      const result = await runBrowserScan({
        url: browserUrl.trim(),
        allowed_hosts: hosts,
        allowed_path_prefixes: ["/"],
        respect_robots_txt: true,
        max_pages: 10,
      });
      setActiveScan(result);
      setScans(await fetchScans());
      setTab("surface");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Browser scan failed");
    } finally {
      setLoading(false);
    }
  };

  const filteredScans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scans.filter((s) => {
      if (modeFilter !== "all" && s.mode !== modeFilter) return false;
      if (q && !s.target.toLowerCase().includes(q) && !s.mode.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [scans, modeFilter, searchQuery]);

  const groupedAssets = useMemo(() => {
    if (!activeScan) return new Map<string, ExtractedAsset[]>();
    const q = searchQuery.trim().toLowerCase();
    const map = new Map<string, ExtractedAsset[]>();
    for (const asset of activeScan.assets) {
      if (assetFilter !== "all" && asset.asset_type !== assetFilter) continue;
      if (
        q &&
        !asset.value.toLowerCase().includes(q) &&
        !asset.source_file.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = map.get(asset.source_file) ?? [];
      list.push(asset);
      map.set(asset.source_file, list);
    }
    return map;
  }, [activeScan, assetFilter, searchQuery]);

  const filteredFindings = useMemo(() => {
    if (!activeScan) return [];
    const q = searchQuery.trim().toLowerCase();
    return activeScan.findings.filter((f) => {
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.rule_id.toLowerCase().includes(q) ||
        f.source_file.toLowerCase().includes(q)
      );
    });
  }, [activeScan, searchQuery]);

  const assetBreakdown = useMemo(() => {
    const counts: Record<AssetType, number> = {
      api_route: 0,
      url: 0,
      domain: 0,
      source_map: 0,
    };
    if (!activeScan) return counts;
    for (const a of activeScan.assets) {
      counts[a.asset_type] = (counts[a.asset_type] ?? 0) + 1;
    }
    return counts;
  }, [activeScan]);

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] =
    [
      { id: "overview", label: "Overview", icon: LayoutDashboard },
      { id: "new-scan", label: "New Scan", icon: Plus },
      { id: "surface", label: "Surface", icon: FolderSearch },
      { id: "findings", label: "Findings", icon: ShieldAlert },
    ];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    type SearchItem = {
      id: string;
      group: string;
      label: string;
      hint?: string;
      onSelect: () => void;
    };

    const items: SearchItem[] = [
      {
        id: "nav-overview",
        group: "Views",
        label: "Overview",
        hint: "Scans & metrics",
        onSelect: () => setTab("overview"),
      },
      {
        id: "nav-snippet",
        group: "New Scan",
        label: "Scan JS Snippet",
        hint: "Paste code",
        onSelect: () => {
          setScanMode("snippet");
          setTab("new-scan");
        },
      },
      {
        id: "nav-upload",
        group: "New Scan",
        label: "Upload JS / Source Maps",
        hint: ".js .mjs .cjs .map",
        onSelect: () => {
          setScanMode("upload");
          setTab("new-scan");
        },
      },
      {
        id: "nav-browser",
        group: "New Scan",
        label: "Browser Collector",
        hint: "Authorized URL scan",
        onSelect: () => {
          setScanMode("browser");
          setTab("new-scan");
        },
      },
      {
        id: "nav-surface",
        group: "Views",
        label: "Surface Explorer",
        hint: "All extracted assets",
        onSelect: () => {
          setAssetFilter("all");
          setTab("surface");
        },
      },
      {
        id: "filter-api",
        group: "Surface Filter",
        label: "API Routes",
        hint: "Filter surface",
        onSelect: () => {
          setAssetFilter("api_route");
          setTab("surface");
        },
      },
      {
        id: "filter-url",
        group: "Surface Filter",
        label: "URLs",
        hint: "Filter surface",
        onSelect: () => {
          setAssetFilter("url");
          setTab("surface");
        },
      },
      {
        id: "filter-domain",
        group: "Surface Filter",
        label: "Domains",
        hint: "Filter surface",
        onSelect: () => {
          setAssetFilter("domain");
          setTab("surface");
        },
      },
      {
        id: "filter-sourcemap",
        group: "Surface Filter",
        label: "Source Maps",
        hint: "Filter surface",
        onSelect: () => {
          setAssetFilter("source_map");
          setTab("surface");
        },
      },
      {
        id: "nav-findings",
        group: "Views",
        label: "Findings",
        hint: "Redacted secrets",
        onSelect: () => setTab("findings"),
      },
      {
        id: "action-logout",
        group: "Account",
        label: "Sign Out",
        hint: operatorName,
        onSelect: () => void handleExitWorkspace(),
      },
    ];

    if (activeScan) {
      items.push(
        {
          id: "export-json",
          group: "Reports",
          label: "Export JSON Report",
          hint: activeScan.target,
          onSelect: () =>
            window.open(reportDownloadUrl(activeScan.scan_id, "json"), "_blank", "noreferrer"),
        },
        {
          id: "export-html",
          group: "Reports",
          label: "Export HTML Report",
          hint: activeScan.target,
          onSelect: () =>
            window.open(reportDownloadUrl(activeScan.scan_id, "html"), "_blank", "noreferrer"),
        }
      );
    }

    for (const s of scans) {
      items.push({
        id: `scan-${s.scan_id}`,
        group: "Scans",
        label: s.target,
        hint: `${s.mode} · ${s.unique_files} files`,
        onSelect: () => {
          void handleSelectScan(s.scan_id);
          setTab("overview");
        },
      });
    }

    if (activeScan) {
      for (const f of activeScan.findings.slice(0, 20)) {
        items.push({
          id: `finding-${f.id}`,
          group: "Findings",
          label: f.title,
          hint: `${f.source_file}:${f.line}`,
          onSelect: () => setTab("findings"),
        });
      }
    }

    return items
      .filter((item) => {
        const hay = `${item.label} ${item.group} ${item.hint ?? ""}`.toLowerCase();
        return q.split(/\s+/).every((word) => hay.includes(word));
      })
      .slice(0, 10);
  }, [searchQuery, activeScan, scans, operatorName]);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Left Sidebar (single place for primary navigation) */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-border bg-card/60 p-4 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-transparent.png"
              alt="JSLeak Hunter"
              className="h-7 w-7 shrink-0 object-contain"
            />
            <span className="text-sm font-semibold tracking-tight">JSLeak Hunter</span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Top Bar: Search + Export + Operator Sign Out */}
        <header className="sticky top-0 z-20 border-b border-border bg-background/85 px-4 py-3 backdrop-blur-md lg:px-8">
          <div className="mx-auto flex max-w-5xl items-center gap-3">
            <div className="hidden flex-1 sm:block" />

            <div className="relative w-full flex-1 sm:max-w-md sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearchOpen(false);
                  } else if (e.key === "Enter" && searchResults.length > 0) {
                    e.preventDefault();
                    searchResults[0].onSelect();
                    setSearchQuery("");
                    setSearchOpen(false);
                  }
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search options, scans, routes, findings..."
                className="w-full rounded-lg border border-border bg-card py-1.5 pl-8 pr-3 text-sm outline-none focus:border-primary"
              />

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-border bg-card shadow-xl">
                  {searchResults.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-muted-foreground">
                      No matching options or results.
                    </div>
                  ) : (
                    <div className="max-h-72 divide-y divide-border overflow-y-auto">
                      {searchResults.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            item.onSelect();
                            setSearchQuery("");
                            setSearchOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition hover:bg-muted"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-foreground">
                              {item.label}
                            </div>
                            {item.hint && (
                              <div className="truncate text-[11px] text-muted-foreground">
                                {item.hint}
                              </div>
                            )}
                          </div>
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            {item.group}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-1 items-center justify-end gap-2">
              {activeScan && (
                <>
                  <a
                    href={reportDownloadUrl(activeScan.scan_id, "json")}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="outline" size="sm">
                      <Download className="h-3.5 w-3.5" /> JSON
                    </Button>
                  </a>
                  <a
                    href={reportDownloadUrl(activeScan.scan_id, "html")}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="outline" size="sm">
                      <Download className="h-3.5 w-3.5" /> HTML
                    </Button>
                  </a>
                </>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-muted"
                  title="Account Settings"
                  aria-label="Account Settings"
                >
                  <User className="h-4 w-4" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-border bg-card p-3 shadow-xl">
                    <div className="border-b border-border pb-2.5">
                      <div className="text-[11px] text-muted-foreground">Account</div>
                      <div className="truncate text-sm font-semibold text-foreground">
                        {operatorName}
                      </div>
                    </div>

                    <div className="mt-2.5 space-y-1.5">
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={loading}
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setConfirmAction("wipe");
                        }}
                        className="w-full justify-start"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Wipe Every Data</span>
                      </Button>

                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={loading}
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setConfirmAction("delete-account");
                        }}
                        className="w-full justify-start"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete Account</span>
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={loading}
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setConfirmAction("logout");
                        }}
                        className="w-full justify-start"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Logout</span>
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Nav */}
          <div className="mt-2.5 flex gap-1 overflow-x-auto lg:hidden">
            {navItems.map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={tab === item.id ? "default" : "ghost"}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 p-4 lg:p-8">
          {error && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-red-400">
                    Request Error
                  </div>
                  <div className="mt-0.5 text-sm text-red-200">{error}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="rounded-md p-1 text-red-400 transition hover:bg-red-500/20 hover:text-red-200"
                aria-label="Dismiss error"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {tab === "overview" && (
            <div className="space-y-6">
              {/* 4-Column Metric Strip */}
              <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-4">
                  <div className="text-xs text-muted-foreground">Files</div>
                  <div className="mt-1 text-2xl font-semibold">
                    {activeScan ? activeScan.summary.unique_files : 0}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-xs text-muted-foreground">Assets</div>
                  <div className="mt-1 text-2xl font-semibold">
                    {activeScan ? activeScan.summary.total_assets : 0}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-xs text-muted-foreground">Sensitive</div>
                  <div className="mt-1 text-2xl font-semibold text-red-400">
                    {activeScan ? activeScan.summary.likely_sensitive_count : 0}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-xs text-muted-foreground">Review</div>
                  <div className="mt-1 text-2xl font-semibold text-amber-400">
                    {activeScan ? activeScan.summary.review_needed_count : 0}
                  </div>
                </div>
              </div>

              {/* Scans Feed + Surface Summary */}
              <div className="grid gap-6 lg:grid-cols-3">
                <div className="rounded-xl border border-border bg-card lg:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                    <span className="text-sm font-medium">Scans</span>
                    <div className="flex gap-1">
                      {(["all", "snippet", "upload", "browser"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setModeFilter(m)}
                          className={`rounded-md px-2.5 py-1 text-xs capitalize transition ${
                            modeFilter === m
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredScans.length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">
                      No scans yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {filteredScans.map((s) => {
                        const isSelected = activeScan?.scan_id === s.scan_id;
                        return (
                          <div
                            key={s.scan_id}
                            className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 transition ${
                              isSelected ? "bg-muted/40" : "hover:bg-muted/20"
                            }`}
                          >
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => void handleSelectScan(s.scan_id)}
                                className="truncate text-sm font-medium text-foreground hover:underline"
                              >
                                {s.target}
                              </button>
                              <div className="text-xs text-muted-foreground">
                                {s.mode} · {s.unique_files} files · {s.total_assets} assets
                              </div>
                            </div>
                            <div className="flex flex-1 items-center justify-end gap-2">
                              {s.likely_sensitive_count > 0 ? (
                                <Badge variant="danger">{s.likely_sensitive_count} sensitive</Badge>
                              ) : (
                                <Badge variant="muted">clean</Badge>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDeleteScan(s.scan_id)}
                                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                aria-label={`Delete ${s.target}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-card">
                  <div className="border-b border-border px-4 py-3 text-sm font-medium">
                    Surface
                  </div>
                  <div className="divide-y divide-border">
                    {(
                      [
                        ["api_route", "API Routes"],
                        ["url", "URLs"],
                        ["domain", "Domains"],
                        ["source_map", "Source Maps"],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setAssetFilter(key);
                          setTab("surface");
                        }}
                        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm transition hover:bg-muted/40"
                      >
                        <span className="text-muted-foreground">{label}</span>
                        <span className="font-mono font-semibold">{assetBreakdown[key]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "new-scan" && (
            <div className="mx-auto max-w-2xl space-y-4">
              <div className="inline-flex rounded-lg border border-border bg-card p-1">
                {(
                  [
                    ["snippet", "Snippet", FileCode2],
                    ["upload", "Upload", Upload],
                    ["browser", "Browser", Globe],
                  ] as const
                ).map(([mode, label, Icon]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setScanMode(mode)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                      scanMode === mode
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-border bg-card p-5">
                {scanMode === "snippet" && (
                  <form onSubmit={(e) => void handleSnippetSubmit(e)} className="space-y-3">
                    <input
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      value={snippetName}
                      onChange={(e) => setSnippetName(e.target.value)}
                      placeholder="bundle.js"
                    />
                    <textarea
                      className="h-56 w-full rounded-lg border border-border bg-background p-3 font-mono text-xs outline-none focus:border-primary"
                      value={snippetCode}
                      onChange={(e) => setSnippetCode(e.target.value)}
                    />
                    <Button type="submit" disabled={loading} className="w-full">
                      {loading ? "Scanning..." : "Run Scan"}
                    </Button>
                  </form>
                )}

                {scanMode === "upload" && (
                  <form onSubmit={(e) => void handleUploadSubmit(e)} className="space-y-4">
                    <div className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2">
                      <input
                        className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                        value={uploadLabel}
                        onChange={(e) => setUploadLabel(e.target.value)}
                        placeholder="Target label"
                      />
                      <span className="max-w-44 truncate text-xs text-muted-foreground">
                        {selectedFiles && selectedFiles.length > 0
                          ? Array.from(selectedFiles)
                              .map((f) => f.name)
                              .join(", ")
                          : "No file chosen"}
                      </span>
                      <label className="shrink-0 cursor-pointer rounded-md border border-border bg-card px-3 py-1 text-xs font-medium text-foreground transition hover:bg-muted">
                        <span>Choose Files</span>
                        <input
                          type="file"
                          multiple
                          accept=".js,.mjs,.cjs,.map"
                          onChange={(e) => setSelectedFiles(e.target.files)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <Button type="submit" disabled={loading} className="w-full">
                      {loading ? "Uploading..." : "Upload & Scan"}
                    </Button>
                  </form>
                )}

                {scanMode === "browser" && (
                  <form onSubmit={(e) => void handleBrowserSubmit(e)} className="space-y-3">
                    <input
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      value={browserUrl}
                      onChange={(e) => setBrowserUrl(e.target.value)}
                      placeholder="https://app.example.test/"
                      required
                    />
                    <input
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                      value={allowedHosts}
                      onChange={(e) => setAllowedHosts(e.target.value)}
                      placeholder="Allowed hosts (comma-separated)"
                      required
                    />
                    <Button type="submit" disabled={loading} className="w-full">
                      {loading ? "Collecting..." : "Run Browser Scan"}
                    </Button>
                  </form>
                )}
              </div>
            </div>
          )}

          {tab === "surface" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1">
                {(["all", "api_route", "url", "domain", "source_map"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAssetFilter(t)}
                    className={`rounded-md px-2.5 py-1 text-xs transition ${
                      assetFilter === t
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {!activeScan || groupedAssets.size === 0 ? (
                <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                  No assets found.
                </div>
              ) : (
                <div className="space-y-3">
                  {Array.from(groupedAssets.entries()).map(([file, assets]) => (
                    <div key={file} className="rounded-xl border border-border bg-card">
                      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                        <code className="text-xs font-semibold">{file}</code>
                        <span className="text-xs text-muted-foreground">{assets.length}</span>
                      </div>
                      <div className="divide-y divide-border">
                        {assets.map((a, idx) => (
                          <div
                            key={`${a.asset_type}-${a.value}-${a.line}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2.5">
                              <Badge variant="muted">{a.asset_type}</Badge>
                              <code className="break-all">{a.value}</code>
                            </div>
                            <span className="text-muted-foreground">L{a.line}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "findings" && (
            <div className="space-y-4">
              {!activeScan || filteredFindings.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                  No findings.
                </div>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                  {filteredFindings.map((f) => (
                    <div key={f.id} className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-1 items-center justify-end gap-2">
                          <Badge
                            variant={
                              f.category === "likely-sensitive"
                                ? "danger"
                                : f.category === "review-needed"
                                  ? "warn"
                                  : "muted"
                            }
                          >
                            {f.category}
                          </Badge>
                          <span className="text-sm font-medium">{f.title}</span>
                        </div>
                        <code className="text-xs text-muted-foreground">
                          {f.source_file}:{f.line}
                        </code>
                      </div>
                      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                        <span>
                          Match: <code className="text-foreground">{f.redacted_match}</code>
                        </span>
                        <span>Len: {f.secret_length}</span>
                        <span>Entropy: {f.entropy}</span>
                      </div>
                      <pre className="overflow-x-auto rounded-lg bg-muted/60 p-2.5 font-mono text-xs">
                        {f.redacted_context}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-2xl">
            <h2 className="text-base font-semibold text-foreground">
              {confirmAction === "wipe"
                ? "Wipe Every Data?"
                : confirmAction === "delete-account"
                  ? "Delete Account?"
                  : "Logout?"}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {confirmAction === "wipe"
                ? "This will permanently delete all stored scans, extracted assets, and findings."
                : confirmAction === "delete-account"
                  ? "This will permanently delete all stored data and sign you out of your account."
                  : "You will be signed out of your current session."}
            </p>
            <div className="mt-5 space-y-2">
              <Button
                variant={confirmAction === "logout" ? "default" : "destructive"}
                disabled={loading}
                onClick={() => {
                  if (confirmAction === "wipe") void handleWipeDataOnly();
                  else if (confirmAction === "delete-account") void handleDeleteAccount();
                  else void handleExitWorkspace();
                }}
                className="w-full"
              >
                {loading
                  ? "Processing..."
                  : confirmAction === "wipe"
                    ? "Confirm Wipe Every Data"
                    : confirmAction === "delete-account"
                      ? "Confirm Delete Account"
                      : "Confirm Logout"}
              </Button>
              <Button
                variant="outline"
                disabled={loading}
                onClick={() => setConfirmAction(null)}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
