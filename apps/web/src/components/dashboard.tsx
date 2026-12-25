"use client";

import {
  AlertTriangle,
  Download,
  FileCode2,
  FolderSearch,
  Globe,
  Play,
  ShieldAlert,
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

const SAMPLE_SNIPPET = `const API_BASE = "https://api.example.test/v1";
export async function loadUser(id) {
  return fetch(\`\${API_BASE}/users/\${id}\`);
}
//# sourceMappingURL=app.bundle.js.map
`;

export function Dashboard() {
  const [tab, setTab] = useState<TabId>("overview");
  const [scans, setScans] = useState<ScanListItem[]>([]);
  const [activeScan, setActiveScan] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      const list = await fetchScans();
      setScans(list);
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

  const groupedAssets = useMemo(() => {
    if (!activeScan) return new Map<string, ExtractedAsset[]>();
    const map = new Map<string, ExtractedAsset[]>();
    for (const asset of activeScan.assets) {
      if (assetFilter !== "all" && asset.asset_type !== assetFilter) continue;
      const list = map.get(asset.source_file) ?? [];
      list.push(asset);
      map.set(asset.source_file, list);
    }
    return map;
  }, [activeScan, assetFilter]);

  const navItems: { id: TabId; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "new-scan", label: "New Scan" },
    { id: "surface", label: "Attack Surface" },
    { id: "findings", label: "Findings" },
    { id: "reports", label: "Reports" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-base font-bold tracking-tight">JSLeak Hunter</h1>
              <p className="text-xs text-muted-foreground">
                AST Attack-Surface & Redacted Secret Analyzer
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {activeScan && (
              <Badge variant="muted" className="hidden sm:inline-flex">
                Active: {activeScan.target}
              </Badge>
            )}
            <ThemeToggle />
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
          {navItems.map((item) => (
            <Button
              key={item.id}
              variant={tab === item.id ? "default" : "ghost"}
              size="sm"
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {error && (
          <div className="flex items-center gap-2 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Stored Scans
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{scans.length}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Active Scan Files
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {activeScan ? activeScan.summary.unique_files : 0}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Extracted Assets
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {activeScan ? activeScan.summary.total_assets : 0}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-xs font-medium text-muted-foreground">
                    Likely Sensitive Findings
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-400">
                    {activeScan ? activeScan.summary.likely_sensitive_count : 0}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Recent Scans</CardTitle>
                <Button size="sm" onClick={() => setTab("new-scan")}>
                  <Play className="h-3.5 w-3.5" /> New Scan
                </Button>
              </CardHeader>
              <CardContent>
                {scans.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No scans recorded yet. Start a snippet, file upload, or authorized browser scan.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {scans.map((s) => (
                      <div
                        key={s.scan_id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => void handleSelectScan(s.scan_id)}
                            className="font-medium text-primary hover:underline"
                          >
                            {s.target}
                          </button>
                          <div className="text-xs text-muted-foreground">
                            {s.mode} · {s.unique_files} files · {s.total_assets} assets ·{" "}
                            {new Date(s.created_at).toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {s.likely_sensitive_count > 0 && (
                            <Badge variant="danger">{s.likely_sensitive_count} sensitive</Badge>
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
          </div>
        )}

        {tab === "new-scan" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-primary" /> Analyze JS Snippet
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={(e) => void handleSnippetSubmit(e)} className="space-y-3">
                  <input
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                    value={snippetName}
                    onChange={(e) => setSnippetName(e.target.value)}
                    placeholder="bundle.js"
                  />
                  <textarea
                    className="h-44 w-full rounded-md border border-border bg-background p-3 font-mono text-xs"
                    value={snippetCode}
                    onChange={(e) => setSnippetCode(e.target.value)}
                  />
                  <Button type="submit" disabled={loading}>
                    {loading ? "Analyzing..." : "Run Snippet Scan"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Upload className="h-4 w-4 text-primary" /> Upload JS / Source Maps
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleUploadSubmit(e)} className="space-y-3">
                    <input
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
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
                    <Button type="submit" disabled={loading}>
                      {loading ? "Uploading..." : "Upload & Scan"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-primary" /> Authorized Browser Collector
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => void handleBrowserSubmit(e)} className="space-y-3">
                    <input
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                      value={browserUrl}
                      onChange={(e) => setBrowserUrl(e.target.value)}
                      placeholder="https://app.example.test/"
                      required
                    />
                    <input
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                      value={allowedHosts}
                      onChange={(e) => setAllowedHosts(e.target.value)}
                      placeholder="Allowed hosts (comma-separated, e.g. app.example.test)"
                      required
                    />
                    <Button type="submit" disabled={loading}>
                      {loading ? "Collecting..." : "Collect & Analyze"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {tab === "surface" && (
          <Card>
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
                  <div key={file} className="rounded-md border border-border p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <code className="text-xs font-semibold text-primary">{file}</code>
                      <Badge variant="muted">{assets.length} assets</Badge>
                    </div>
                    <div className="space-y-1.5">
                      {assets.map((a, idx) => (
                        <div
                          key={`${a.asset_type}-${a.value}-${a.line}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded bg-muted/50 px-2.5 py-1.5 text-xs"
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
          <Card>
            <CardHeader>
              <CardTitle>Redacted Findings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {!activeScan || activeScan.findings.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No secret-exposure findings detected in the active scan.
                </p>
              ) : (
                activeScan.findings.map((f) => (
                  <div key={f.id} className="space-y-2 rounded-md border border-border p-4">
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
                    <pre className="overflow-x-auto rounded bg-muted p-2.5 font-mono text-xs">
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
          <Card>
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
                    <Button variant="outline">
                      <Download className="h-4 w-4" /> Download Redacted JSON
                    </Button>
                  </a>
                  <a
                    href={reportDownloadUrl(activeScan.scan_id, "html")}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button>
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
  );
}
