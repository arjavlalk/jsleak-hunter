"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  FileCode2,
  FolderSearch,
  Globe,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
} from "@/lib/api";

type TabId = "overview" | "new-scan" | "surface" | "findings" | "reports";

interface DashboardProps {
  operatorName: string;
  onExitWorkspace: () => void;
}

const SAMPLE_SNIPPET = `const API_BASE = "https://api.example.test/v1";
export async function loadUser(id) {
  return fetch(\`\${API_BASE}/users/\${id}\`);
}
//# sourceMappingURL=app.bundle.js.map
`;

export function Dashboard({ operatorName, onExitWorkspace }: DashboardProps) {
  const [tab, setTab] = useState<TabId>("overview");
  const [scans, setScans] = useState<ScanListItem[]>([]);
  const [activeScan, setActiveScan] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<"all" | "snippet" | "upload" | "browser">("all");

  // New Scan form state
  const [snippetName, setSnippetName] = useState("bundle.js");
  const [snippetCode, setSnippetCode] = useState(SAMPLE_SNIPPET);
  const [uploadLabel, setUploadLabel] = useState("uploaded-bundle");
  const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null);
  const [browserUrl, setBrowserUrl] = useState("");
  const [allowedHosts, setAllowedHosts] = useState("");
  const [assetFilter, setAssetFilter] = useState<AssetType | "all">("all");

  const refreshScans = useCallback(async () => {
    try {
      setError(null);
      const list = await fetchScans();
      setScans(list);
      if (list.length > 0 && !activeScan) {
        const detail = await fetchScan(list[0].scan_id);
        setActiveScan(detail);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scans from API");
    }
  }, [activeScan]);

  useEffect(() => {
    void refreshScans();
  }, [refreshScans]);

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
      setError("Please select at least one .js, .mjs, .cjs, or .map file.");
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
      setError(err instanceof Error ? err.message : "Authorized browser scan failed");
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
      { id: "surface", label: "Attack Surface", icon: FolderSearch },
      { id: "findings", label: "Findings", icon: ShieldAlert },
      { id: "reports", label: "Reports", icon: Download },
    ];

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Left Sidebar (soft bento panel style) */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-border bg-card/80 p-4 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight">JSLeak Hunter</div>
              <div className="text-[11px] text-muted-foreground">Security Workspace</div>
            </div>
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
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-primary text-primary-foreground shadow-sm"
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

        <div className="space-y-3">
          <div className="rounded-2xl border border-border bg-background/70 p-3.5">
            <div className="text-xs font-semibold">Strict Redaction Active</div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              Raw secrets are masked in memory before persistence or HTML/JSON export.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-background/50 px-3 py-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold">{operatorName}</div>
              <div className="text-[11px] text-muted-foreground">Authorized Operator</div>
            </div>
            <button
              type="button"
              onClick={onExitWorkspace}
              className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              title="Return to Landing Page"
              aria-label="Return to Landing Page"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-20 border-b border-border bg-card/75 px-4 py-3 backdrop-blur-md lg:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search scans, routes, rules, or files..."
                className="w-full rounded-full border border-border bg-background/80 py-1.5 pl-9 pr-4 text-sm outline-none focus:border-primary"
              />
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Button size="sm" className="rounded-full" onClick={() => setTab("new-scan")}>
                <Plus className="h-3.5 w-3.5" />
                <span>New Scan</span>
              </Button>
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
                className="rounded-full"
              >
                {item.label}
              </Button>
            ))}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 lg:p-6">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-500">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {tab === "overview" && (
            <div className="space-y-6">
              {/* Hero Welcome Banner + 4 KPI Cards (matching Image 2) */}
              <Card className="rounded-2xl border-border/80 shadow-sm">
                <CardContent className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-semibold tracking-tight">
                        Welcome back, {operatorName}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {activeScan
                          ? `Inspecting active target: ${activeScan.target} (${activeScan.mode})`
                          : "No active scan selected. Run a snippet, upload, or authorized browser scan."}
                      </p>
                    </div>
                    {activeScan && (
                      <Badge variant="muted" className="rounded-full px-3 py-1">
                        Scan ID: {activeScan.scan_id.slice(0, 8)}
                      </Badge>
                    )}
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-border bg-background/60 p-4">
                      <div className="text-xs font-medium text-muted-foreground">Unique Files</div>
                      <div className="mt-1 text-2xl font-bold">
                        {activeScan ? activeScan.summary.unique_files : 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-4">
                      <div className="text-xs font-medium text-muted-foreground">
                        Extracted Assets
                      </div>
                      <div className="mt-1 text-2xl font-bold">
                        {activeScan ? activeScan.summary.total_assets : 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-4">
                      <div className="text-xs font-medium text-muted-foreground">
                        Likely Sensitive
                      </div>
                      <div className="mt-1 text-2xl font-bold text-red-500">
                        {activeScan ? activeScan.summary.likely_sensitive_count : 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-4">
                      <div className="text-xs font-medium text-muted-foreground">Review Needed</div>
                      <div className="mt-1 text-2xl font-bold text-amber-500">
                        {activeScan ? activeScan.summary.review_needed_count : 0}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Bento 2-Column Split: Scans Table + Right Quick Actions & Breakdown */}
              <div className="grid gap-6 lg:grid-cols-3">
                <Card className="rounded-2xl lg:col-span-2">
                  <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                    <CardTitle>Stored Scans ({filteredScans.length})</CardTitle>
                    <div className="flex flex-wrap gap-1">
                      {(["all", "snippet", "upload", "browser"] as const).map((m) => (
                        <Button
                          key={m}
                          size="sm"
                          variant={modeFilter === m ? "default" : "outline"}
                          onClick={() => setModeFilter(m)}
                          className="h-7 rounded-full px-3 text-xs capitalize"
                        >
                          {m}
                        </Button>
                      ))}
                    </div>
                  </CardHeader>
                  <CardContent>
                    {filteredScans.length === 0 ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">
                        No scans match your filter. Start a new scan to populate real results.
                      </p>
                    ) : (
                      <div className="divide-y divide-border">
                        {filteredScans.map((s) => (
                          <div
                            key={s.scan_id}
                            className="flex flex-wrap items-center justify-between gap-2 py-3"
                          >
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => void handleSelectScan(s.scan_id)}
                                className="truncate font-medium text-primary hover:underline"
                              >
                                {s.target}
                              </button>
                              <div className="text-xs text-muted-foreground">
                                {s.mode} · {s.unique_files} files · {s.total_assets} assets ·{" "}
                                {new Date(s.created_at).toLocaleString()}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {s.likely_sensitive_count > 0 ? (
                                <Badge variant="danger">{s.likely_sensitive_count} sensitive</Badge>
                              ) : (
                                <Badge variant="muted">clean</Badge>
                              )}
                              {s.review_needed_count > 0 && (
                                <Badge variant="warn">{s.review_needed_count} review</Badge>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void handleDeleteScan(s.scan_id)}
                                aria-label={`Delete scan ${s.target}`}
                              >
                                <Trash2 className="h-4 w-4 text-muted-foreground" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <div className="space-y-6">
                  <Card className="rounded-2xl">
                    <CardHeader>
                      <CardTitle>Quick Actions</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setTab("new-scan")}
                        className="flex w-full items-center justify-between rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-left text-sm transition hover:bg-muted"
                      >
                        <span className="flex items-center gap-2.5 font-medium">
                          <FileCode2 className="h-4 w-4 text-primary" /> Analyze JS Snippet
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab("surface")}
                        className="flex w-full items-center justify-between rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-left text-sm transition hover:bg-muted"
                      >
                        <span className="flex items-center gap-2.5 font-medium">
                          <FolderSearch className="h-4 w-4 text-primary" /> Explore Attack Surface
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab("reports")}
                        className="flex w-full items-center justify-between rounded-xl border border-border bg-background/60 px-3.5 py-2.5 text-left text-sm transition hover:bg-muted"
                      >
                        <span className="flex items-center gap-2.5 font-medium">
                          <Download className="h-4 w-4 text-primary" /> Export Redacted Report
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                      </button>
                    </CardContent>
                  </Card>

                  <Card className="rounded-2xl">
                    <CardHeader>
                      <CardTitle>Surface Distribution</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {(
                        [
                          ["api_route", "API Routes"],
                          ["url", "Full URLs"],
                          ["domain", "Domains"],
                          ["source_map", "Source Maps"],
                        ] as const
                      ).map(([key, label]) => {
                        const count = assetBreakdown[key];
                        const total = activeScan?.summary.total_assets || 1;
                        const pct = activeScan ? Math.round((count / total) * 100) : 0;
                        return (
                          <div key={key} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-muted-foreground">{label}</span>
                              <span className="font-semibold">
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {tab === "new-scan" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="rounded-2xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-primary" /> Analyze JS Snippet
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleSnippetSubmit(e)} className="space-y-3">
                    <input
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                      value={snippetName}
                      onChange={(e) => setSnippetName(e.target.value)}
                      placeholder="bundle.js"
                    />
                    <textarea
                      className="h-48 w-full rounded-xl border border-border bg-background p-3 font-mono text-xs"
                      value={snippetCode}
                      onChange={(e) => setSnippetCode(e.target.value)}
                    />
                    <Button type="submit" disabled={loading} className="rounded-full">
                      {loading ? "Analyzing..." : "Run Snippet Scan"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="space-y-6">
                <Card className="rounded-2xl">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Upload className="h-4 w-4 text-primary" /> Upload JS / Source Maps
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={(e) => void handleUploadSubmit(e)} className="space-y-3">
                      <input
                        className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                        value={uploadLabel}
                        onChange={(e) => setUploadLabel(e.target.value)}
                        placeholder="Target label"
                      />
                      <input
                        type="file"
                        multiple
                        accept=".js,.mjs,.cjs,.map"
                        onChange={(e) => setSelectedFiles(e.target.files)}
                        className="block w-full text-sm text-muted-foreground"
                      />
                      <Button type="submit" disabled={loading} className="rounded-full">
                        {loading ? "Uploading..." : "Upload & Scan"}
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card className="rounded-2xl">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary" /> Authorized Browser Collector
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={(e) => void handleBrowserSubmit(e)} className="space-y-3">
                      <input
                        className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                        value={browserUrl}
                        onChange={(e) => setBrowserUrl(e.target.value)}
                        placeholder="https://app.example.test/"
                        required
                      />
                      <input
                        className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                        value={allowedHosts}
                        onChange={(e) => setAllowedHosts(e.target.value)}
                        placeholder="Allowed hosts (comma-separated, e.g. app.example.test)"
                        required
                      />
                      <Button type="submit" disabled={loading} className="rounded-full">
                        {loading ? "Collecting..." : "Collect & Analyze"}
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {tab === "surface" && (
            <Card className="rounded-2xl">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <FolderSearch className="h-4 w-4 text-primary" /> Attack Surface Explorer
                </CardTitle>
                <div className="flex flex-wrap gap-1">
                  {(["all", "api_route", "url", "domain", "source_map"] as const).map((t) => (
                    <Button
                      key={t}
                      size="sm"
                      variant={assetFilter === t ? "default" : "outline"}
                      onClick={() => setAssetFilter(t)}
                      className="rounded-full"
                    >
                      {t}
                    </Button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {!activeScan || groupedAssets.size === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No attack-surface assets to display for the active scan.
                  </p>
                ) : (
                  Array.from(groupedAssets.entries()).map(([file, assets]) => (
                    <div key={file} className="rounded-xl border border-border p-3.5">
                      <div className="mb-2 flex items-center justify-between">
                        <code className="text-xs font-semibold text-primary">{file}</code>
                        <Badge variant="muted">{assets.length} assets</Badge>
                      </div>
                      <div className="space-y-1.5">
                        {assets.map((a, idx) => (
                          <div
                            key={`${a.asset_type}-${a.value}-${a.line}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-2.5 py-1.5 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <Badge>{a.asset_type}</Badge>
                              <code className="break-all">{a.value}</code>
                            </div>
                            <span className="text-muted-foreground">
                              L{a.line} · {a.parser_method}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {tab === "findings" && (
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle>Redacted Findings ({filteredFindings.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {!activeScan || filteredFindings.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No secret-exposure findings detected in the active scan.
                  </p>
                ) : (
                  filteredFindings.map((f) => (
                    <div key={f.id} className="space-y-2 rounded-xl border border-border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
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
                          <span className="font-semibold">{f.title}</span>
                        </div>
                        <code className="text-xs text-muted-foreground">
                          {f.source_file}:{f.line}:{f.column}
                        </code>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span>
                          Redacted: <code className="text-foreground">{f.redacted_match}</code>
                        </span>
                        <span>Length: {f.secret_length}</span>
                        <span>Entropy: {f.entropy}</span>
                        <span>Confidence: {f.confidence}</span>
                      </div>
                      <pre className="overflow-x-auto rounded-lg bg-muted p-2.5 font-mono text-xs">
                        {f.redacted_context}
                      </pre>
                      {f.remediation && (
                        <p className="text-xs text-muted-foreground">{f.remediation}</p>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {tab === "reports" && (
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle>Export Redacted Reports</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!activeScan ? (
                  <p className="text-sm text-muted-foreground">
                    Select or run a scan first to download redacted JSON or HTML reports.
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={reportDownloadUrl(activeScan.scan_id, "json")}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Button variant="outline" className="rounded-full">
                        <Download className="h-4 w-4" /> Download Redacted JSON
                      </Button>
                    </a>
                    <a
                      href={reportDownloadUrl(activeScan.scan_id, "html")}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Button className="rounded-full">
                        <Download className="h-4 w-4" /> Download XSS-Safe HTML
                      </Button>
                    </a>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
