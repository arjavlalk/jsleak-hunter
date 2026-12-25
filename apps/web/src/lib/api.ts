export type Category = "informational" | "review-needed" | "likely-sensitive";
export type AssetType = "url" | "api_route" | "domain" | "source_map";

export interface SourceFile {
  path: string;
  sha256: string;
  size_bytes: number;
  source_url: string | null;
  http_status: number | null;
  content_type: string | null;
  collected_at: string;
}

export interface ExtractedAsset {
  asset_type: AssetType;
  value: string;
  source_file: string;
  line: number;
  column: number;
  context: string;
  parser_method: string;
}

export interface Finding {
  id: string;
  rule_id: string;
  title: string;
  category: Category;
  confidence: "low" | "medium" | "high";
  source_file: string;
  line: number;
  column: number;
  redacted_match: string;
  redacted_context: string;
  prefix: string;
  secret_length: number;
  entropy: number;
  suppressed: boolean;
  suppression_reason: string | null;
  remediation: string;
}

export interface ScanSummary {
  total_files: number;
  unique_files: number;
  skipped_duplicates: number;
  skipped_oversized: number;
  total_assets: number;
  total_findings: number;
  likely_sensitive_count: number;
  review_needed_count: number;
  informational_count: number;
}

export interface ScanResult {
  scan_id: string;
  target: string;
  mode: string;
  created_at: string;
  files: SourceFile[];
  assets: ExtractedAsset[];
  findings: Finding[];
  summary: ScanSummary;
  errors: string[];
}

export interface ScanListItem {
  scan_id: string;
  target: string;
  mode: string;
  created_at: string;
  unique_files: number;
  total_assets: number;
  total_findings: number;
  likely_sensitive_count: number;
  review_needed_count: number;
}

export const API_BASE = "/api/proxy";

async function extractErrorMessage(res: Response): Promise<string> {
  const text = await res.text();
  if (!text) return `Request failed (${res.status})`;
  try {
    const parsed = JSON.parse(text) as {
      detail?: string | Array<{ loc?: Array<string | number>; msg?: string }>;
      message?: string;
    };
    if (typeof parsed.detail === "string") {
      return parsed.detail;
    }
    if (Array.isArray(parsed.detail) && parsed.detail.length > 0) {
      return parsed.detail
        .map((item) => {
          const field = item.loc?.slice(1).join(".");
          return field ? `${field}: ${item.msg ?? "Invalid value"}` : (item.msg ?? "Invalid input");
        })
        .join(" · ");
    }
    if (typeof parsed.message === "string") {
      return parsed.message;
    }
  } catch {
    // Plain-text response
  }
  return text;
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }
  return (await res.json()) as T;
}

export async function fetchScans(): Promise<ScanListItem[]> {
  const res = await fetch(`${API_BASE}/scans`, { cache: "no-store" });
  return handleJson<ScanListItem[]>(res);
}

export async function fetchScan(scanId: string): Promise<ScanResult> {
  const res = await fetch(`${API_BASE}/scans/${scanId}`, { cache: "no-store" });
  return handleJson<ScanResult>(res);
}

export async function deleteScan(scanId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/scans/${scanId}`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }
}

export async function wipeAccountData(): Promise<void> {
  const res = await fetch(`${API_BASE}/account`, { method: "DELETE" });
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }
}

export async function runSnippetScan(
  filename: string,
  content: string,
  includeSuppressed = false
): Promise<ScanResult> {
  const res = await fetch(`${API_BASE}/scans/snippet`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename, content, include_suppressed: includeSuppressed }),
  });
  return handleJson<ScanResult>(res);
}

export async function runUploadScan(
  files: FileList,
  targetLabel: string,
  includeSuppressed = false
): Promise<ScanResult> {
  const form = new FormData();
  Array.from(files).forEach((f) => form.append("files", f));
  form.append("target_label", targetLabel || "uploaded-bundle");
  form.append("include_suppressed", String(includeSuppressed));
  const res = await fetch(`${API_BASE}/scans/upload`, {
    method: "POST",
    body: form,
  });
  return handleJson<ScanResult>(res);
}

export async function runBrowserScan(payload: {
  url: string;
  allowed_hosts: string[];
  allowed_path_prefixes: string[];
  respect_robots_txt: boolean;
  max_pages: number;
}): Promise<ScanResult> {
  const res = await fetch(`${API_BASE}/scans/browser`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleJson<ScanResult>(res);
}

export function reportDownloadUrl(scanId: string, format: "json" | "html"): string {
  return `${API_BASE}/scans/${scanId}/report.${format}`;
}
