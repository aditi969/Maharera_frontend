import {
  CompletionPoint,
  DataQualityMetrics,
  DistrictStat,
  MapProject,
  MapLocationsResponse,
  OverviewKPIs,
  ProjectDetail,
  ProjectListResponse,
  ProjectTypeStat,
  ScrapeJobItem,
  ScrapeLogItem,
  ScrapePreviewRequest,
  ScrapePreviewResponse,
  StartScrapeRequest,
  StatusStat,
  TrendPoint,
  WebsiteHealthData,
} from "../types";

function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  // In browser, use relative path so Next.js proxies to backend without CORS friction
  if (typeof window !== "undefined") {
    return "";
  }
  return "http://127.0.0.1:8000";
}

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${getApiBase()}${endpoint}`;
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`API Error ${res.status}: ${errorText || res.statusText}`);
    }

    return await res.json();
  } catch (err: any) {
    console.error(`Request to ${endpoint} failed:`, err);
    throw err;
  }
}

export async function fetchProjects(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  district?: string;
  status?: string;
  projectType?: string;
  sortBy?: string;
  sortDir?: string;
}): Promise<ProjectListResponse> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", params.page.toString());
  if (params.pageSize) query.set("page_size", params.pageSize.toString());
  if (params.search) query.set("search", params.search);
  if (params.district) query.set("district", params.district);
  if (params.status) query.set("status", params.status);
  if (params.projectType) query.set("project_type", params.projectType);
  if (params.sortBy) query.set("sort_by", params.sortBy);
  if (params.sortDir) query.set("sort_dir", params.sortDir);

  return request<ProjectListResponse>(`/api/projects?${query.toString()}`);
}

export async function fetchProcessedProjects(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  district?: string;
  status?: string;
  projectType?: string;
}): Promise<ProjectListResponse & { columns?: string[]; data: Array<Record<string, any>> }> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", params.page.toString());
  if (params.pageSize) query.set("page_size", params.pageSize.toString());
  if (params.search) query.set("search", params.search);
  if (params.district) query.set("district", params.district);
  if (params.status) query.set("status", params.status);
  if (params.projectType) query.set("project_type", params.projectType);

  return request<ProjectListResponse & { columns?: string[]; data: Array<Record<string, any>> }>(
    `/api/projects/raw?${query.toString()}`
  );
}

export async function fetchRawProjectFilters(): Promise<{
  total: number;
  columns: string[];
  districts: Array<{ district: string; count: number }>;
  statuses: Array<{ status: string; count: number }>;
}> {
  return request("/api/projects/raw/filters");
}

export async function downloadExportFile(
  endpoint: string,
  fallbackFilename: string
): Promise<{ filename: string; exportedCount: number | null; columnCount: number | null }> {
  const url = endpoint.startsWith("http") ? endpoint : `${getApiBase()}${endpoint}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    let message = `Export failed (${res.status} ${res.statusText})`;
    try {
      const rawText = await res.text();
      if (rawText) {
        try {
          const parsed = JSON.parse(rawText);
          message = parsed?.detail ? String(parsed.detail) : rawText;
        } catch {
          message = rawText;
        }
      }
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  const disposition = res.headers.get("content-disposition") || "";
  const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
  const filename = match?.[1] ? decodeURIComponent(match[1]) : fallbackFilename;
  const countHeader = res.headers.get("x-exported-count");
  const colHeader = res.headers.get("x-column-count");
  const exportedCount = countHeader !== null ? Number(countHeader) : null;
  const columnCount = colHeader !== null ? Number(colHeader) : null;

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  return {
    filename,
    exportedCount: Number.isFinite(exportedCount) ? exportedCount : null,
    columnCount: Number.isFinite(columnCount) ? columnCount : null,
  };
}

export async function fetchProject(reraId: string): Promise<ProjectDetail> {
  return request<ProjectDetail>(`/api/projects/${encodeURIComponent(reraId)}`);
}

export async function fetchMapLocations(params?: {
  district?: string;
  status?: string;
  projectType?: string;
}): Promise<MapLocationsResponse> {
  const query = new URLSearchParams();
  if (params?.district) query.set("district", params.district);
  if (params?.status) query.set("status", params.status);
  if (params?.projectType) query.set("project_type", params.projectType);

  const raw = await request<MapLocationsResponse | MapProject[]>(
    `/api/projects/locations?${query.toString()}`
  );

  if (Array.isArray(raw)) {
    const plotted = raw.filter(
      (p) =>
        typeof p.latitude === "number" &&
        Number.isFinite(p.latitude) &&
        typeof p.longitude === "number" &&
        Number.isFinite(p.longitude)
    ).length;
    return {
      projects: raw,
      total_projects: raw.length,
      matching_projects: raw.length,
      plotted_projects: plotted,
      without_valid_coordinates: raw.length - plotted,
    };
  }

  const projects = Array.isArray(raw?.projects) ? raw.projects : [];
  return {
    projects,
    total_projects: raw?.total_projects ?? projects.length,
    matching_projects: raw?.matching_projects ?? projects.length,
    plotted_projects: raw?.plotted_projects ?? projects.length,
    without_valid_coordinates: raw?.without_valid_coordinates ?? 0,
  };
}

export async function fetchOverview(): Promise<OverviewKPIs> {
  return request<OverviewKPIs>("/api/analytics/overview");
}

export async function fetchDistricts(): Promise<DistrictStat[]> {
  return request<DistrictStat[]>("/api/analytics/districts");
}

export async function fetchStatusStats(): Promise<StatusStat[]> {
  return request<StatusStat[]>("/api/analytics/status");
}

export async function fetchProjectTypes(): Promise<ProjectTypeStat[]> {
  return request<ProjectTypeStat[]>("/api/analytics/project-types");
}

export async function fetchRegistrationTrend(params?: {
  district?: string;
  status?: string;
  granularity?: "month" | "year";
}): Promise<TrendPoint[]> {
  const query = new URLSearchParams();
  if (params?.district) query.set("district", params.district);
  if (params?.status) query.set("status", params.status);
  if (params?.granularity) query.set("granularity", params.granularity);
  const qs = query.toString();
  return request<TrendPoint[]>(`/api/analytics/registration-trend${qs ? `?${qs}` : ""}`);
}

export async function fetchCompletionTrend(): Promise<CompletionPoint[]> {
  return request<CompletionPoint[]>("/api/analytics/completion-trend");
}

export interface DistrictScrapeTimeStat {
  district: string;
  total_seconds: number;
  total_minutes: number;
  jobs_count: number;
  projects_extracted: number;
  avg_seconds_per_project: number | null;
}

export async function fetchDistrictScrapeTime(): Promise<DistrictScrapeTimeStat[]> {
  return request<DistrictScrapeTimeStat[]>("/api/analytics/district-scrape-time");
}

export async function fetchDataQuality(): Promise<DataQualityMetrics> {
  return request<DataQualityMetrics>("/api/data-quality");
}

export async function fetchScrapeJobs(): Promise<ScrapeJobItem[]> {
  return request<ScrapeJobItem[]>("/api/scraper/jobs");
}

export async function fetchScrapeLogs(jobId: string): Promise<ScrapeLogItem[]> {
  return request<ScrapeLogItem[]>(`/api/scraper/logs/${jobId}`);
}

export async function previewScrapeJob(data: ScrapePreviewRequest): Promise<ScrapePreviewResponse> {
  return request<ScrapePreviewResponse>("/api/scraper/preview", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function startScrapeJob(data: StartScrapeRequest): Promise<ScrapeJobItem> {
  return request<ScrapeJobItem>("/api/scraper/start", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function cancelScrapeJob(jobId: string): Promise<{ message: string; status: string }> {
  return request<{ message: string; status: string }>(`/api/scraper/cancel/${jobId}`, {
    method: "POST",
  });
}

export async function retryScrapeJob(jobId: string): Promise<ScrapeJobItem> {
  return request<ScrapeJobItem>(`/api/scraper/retry/${jobId}`, {
    method: "POST",
  });
}

export async function resumeScrapeJob(jobId: string): Promise<ScrapeJobItem> {
  return request<ScrapeJobItem>(`/api/scraper/resume/${jobId}`, {
    method: "POST",
  });
}

export async function clearScrapeJobs(): Promise<{ message: string; cleared_count: number }> {
  return request<{ message: string; cleared_count: number }>("/api/scraper/jobs", {
    method: "DELETE",
  });
}

export async function deleteScrapeJob(jobId: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/api/scraper/jobs/${jobId}`, {
    method: "DELETE",
  });
}

export async function fetchHealth(): Promise<{
  status: string;
  app_name: string;
  version: string;
  database: string;
  total_projects: number;
  captcha?: {
    status: string;
    status_label: string;
    tesseract_version?: string | null;
    opencv_version?: string | null;
    solve_rate_percent: number;
    total_attempts: number;
    total_accepted: number;
  };
  timestamp: string;
}> {
  return request("/api/health");
}

export async function fetchWebsiteHealth(maxAgeSeconds: number = 30): Promise<WebsiteHealthData> {
  return request<WebsiteHealthData>(`/api/health/website?max_age_seconds=${maxAgeSeconds}`);
}

export async function checkWebsiteStatusNow(): Promise<WebsiteHealthData> {
  return request<WebsiteHealthData>("/api/health/website/check", { method: "POST" });
}

export async function fetchCaptchaHealth(runTest: boolean = true): Promise<import("../types").CaptchaHealthData> {
  return request<import("../types").CaptchaHealthData>(`/api/health/captcha?run_test=${runTest}`);
}

export async function testCaptchaOcr(): Promise<{
  executed: boolean;
  passed: boolean;
  latency_ms: number;
  test_expected?: string;
  test_recognized?: string;
  error?: string | null;
}> {
  return request("/api/health/captcha/test", { method: "POST" });
}

export async function fetchJobScrapedData(jobId: string): Promise<import("../types").JobScrapedDataResponse> {
  return request<import("../types").JobScrapedDataResponse>(`/api/scraper/jobs/${jobId}/projects`);
}

export function parseCsvText(csvText: string): { headers: string[]; rows: string[][] } {
  const cleaned = csvText.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && cleaned[i + 1] === "\n") {
        i++;
      }
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell !== "")) {
        records.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField !== "" || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((cell) => cell !== "")) {
      records.push(currentRow);
    }
  }

  if (records.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = records[0];
  const rows = records.slice(1).map((r) => {
    if (r.length < headers.length) {
      return [...r, ...Array(headers.length - r.length).fill("")];
    }
    return r;
  });

  return { headers, rows };
}

export async function fetchJobCsvContent(jobId: string): Promise<{
  filename: string;
  rawText: string;
  headers: string[];
  rows: string[][];
}> {
  const url = `${getApiBase()}/api/scraper/jobs/${encodeURIComponent(jobId)}/export?format=csv`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`API Error ${res.status}: ${errorText || res.statusText}`);
  }

  const disposition = res.headers.get("content-disposition") || "";
  const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
  const filename = match?.[1] ? decodeURIComponent(match[1]) : `MahaRERA_${jobId}_projects.csv`;

  const rawText = await res.text();
  const { headers, rows } = parseCsvText(rawText);
  return { filename, rawText, headers, rows };
}

