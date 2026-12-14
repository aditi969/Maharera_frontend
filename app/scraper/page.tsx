"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Square,
  Terminal,
  Activity,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Clock,
  ChevronDown,
  ChevronUp,
  Settings,
  Search,
  RotateCcw,
  Eye,
  Calendar,
  MapPin,
  Building,
  Database,
  Sparkles,
  ArrowRight,
  Filter,
  Layers,
  X,
  FileSpreadsheet,
  Trash2,
  Download,
  Maximize2,
  Minimize2,
  Eraser,
  Copy,
  Check,
  ExternalLink,
  Globe2,
  Bell,
  ShieldAlert,
} from "lucide-react";

import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import {
  fetchScrapeJobs,
  fetchScrapeLogs,
  startScrapeJob,
  cancelScrapeJob,
  retryScrapeJob,
  resumeScrapeJob,
  previewScrapeJob,
  clearScrapeJobs,
  deleteScrapeJob,
  fetchJobScrapedData,
  fetchJobCsvContent,
  fetchProject,
  fetchProcessedProjects,
  fetchRawProjectFilters,
  downloadExportFile,
  fetchWebsiteHealth,
  checkWebsiteStatusNow,
} from "../../lib/api";
import {
  ScrapeJobItem,
  ScrapeLogItem,
  ScrapePreviewResponse,
  ScrapePreviewRecord,
  StartScrapeRequest,
  ScrapedProjectItem,
  JobScrapedDataResponse,
  ProjectListResponse,
  WebsiteHealthData,
} from "../../types";

// Official 36 Maharashtra Districts & Codes
const MAHARASHTRA_DISTRICTS = [
  { name: "All / Any District", code: "" },
  { name: "Ahmednagar", code: "522" },
  { name: "Akola", code: "501" },
  { name: "Amravati", code: "503" },
  { name: "Aurangabad", code: "515" },
  { name: "Beed", code: "523" },
  { name: "Bhandara", code: "506" },
  { name: "Buldhana", code: "500" },
  { name: "Chandrapur", code: "509" },
  { name: "Dhule", code: "498" },
  { name: "Gadchiroli", code: "508" },
  { name: "Gondia", code: "507" },
  { name: "Hingoli", code: "512" },
  { name: "Jalgaon", code: "499" },
  { name: "Jalna", code: "514" },
  { name: "Kolhapur", code: "530" },
  { name: "Latur", code: "524" },
  { name: "Mumbai City", code: "519" },
  { name: "Mumbai Suburban", code: "518" },
  { name: "Nagpur", code: "505" },
  { name: "Nanded", code: "511" },
  { name: "Nandurbar", code: "497" },
  { name: "Nashik", code: "516" },
  { name: "Osmanabad", code: "525" },
  { name: "Palghar", code: "532" },
  { name: "Parbhani", code: "513" },
  { name: "Pune", code: "521" },
  { name: "Raigarh", code: "520" },
  { name: "Ratnagiri", code: "528" },
  { name: "Sangli", code: "531" },
  { name: "Satara", code: "527" },
  { name: "Sindhudurg", code: "529" },
  { name: "Solapur", code: "526" },
  { name: "Thane", code: "517" },
  { name: "Wardha", code: "504" },
  { name: "Washim", code: "502" },
  { name: "Yavatmal", code: "510" },
];

function formatIstTimestamp(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const formatted = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(date);
  return `${formatted} IST`;
}

function getScrapeStatusLabel(status?: string): string {
  if (status === "STARTING" || status === "RUNNING") return "In Progress";
  if (status === "COMPLETED") return "Completed";
  if (status === "COMPLETED_WITH_ERRORS") return "Completed with errors";
  if (status === "FAILED") return "Failed";
  if (status === "CANCELLED") return "Cancelled";
  if (status === "CANCELLING") return "Stopping";
  return status || "Unknown";
}

export default function ScraperControlPage() {
  const [jobs, setJobs] = useState<ScrapeJobItem[]>([]);
  const [activeJob, setActiveJob] = useState<ScrapeJobItem | null>(null);
  const [logs, setLogs] = useState<ScrapeLogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [websiteHealth, setWebsiteHealth] = useState<WebsiteHealthData | null>(null);
  const [websiteHealthError, setWebsiteHealthError] = useState<string | null>(null);
  const [checkingWebsite, setCheckingWebsite] = useState(false);
  const healthRequestInFlight = useRef(false);

  // MahaRERA Search Filter State (mirrors official portal)
  const [projectType, setProjectType] = useState<"Registered Projects" | "Revoked Projects">("Registered Projects");
  const [searchQuery, setSearchQuery] = useState("");
  const [pincode, setPincode] = useState("");
  const [completionDate, setCompletionDate] = useState("");
  const [stateName, setStateName] = useState("MAHARASHTRA");
  const [districtName, setDistrictName] = useState("All / Any District");
  const [districtCode, setDistrictCode] = useState("");

  // Advanced Filters & Page Scope
  const [division, setDivision] = useState("");
  const [taluka, setTaluka] = useState("");
  const [village, setVillage] = useState("");
  const [usePageRange, setUsePageRange] = useState(false); // Default: All available pages (user can enable custom range)
  const [startPage, setStartPage] = useState(1);
  const [endPage, setEndPage] = useState(2);
  const [maxWorkers, setMaxWorkers] = useState(1);
  const [headless, setHeadless] = useState(true);
  const [smartDateCheck, setSmartDateCheck] = useState(true);

  // Real-time Page Range Validation
  const pageRangeError = usePageRange
    ? startPage < 1
      ? "Start Page must be at least 1."
      : endPage < 1
      ? "End Page must be at least 1."
      : startPage > endPage
      ? `Start Page (${startPage}) must be less than or equal to End Page (${endPage}).`
      : null
    : null;

  // UI Drawer / Modal States
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showLogs, setShowLogs] = useState(true);
  const [isMaximizedLogs, setIsMaximizedLogs] = useState(false);
  const [logSearchQuery, setLogSearchQuery] = useState("");
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<ScrapePreviewResponse | null>(null);

  // CSV Popup Viewer Modal States
  const [csvModalJob, setCsvModalJob] = useState<ScrapeJobItem | null>(null);
  const [csvModalLoading, setCsvModalLoading] = useState(false);
  const [csvModalError, setCsvModalError] = useState<string | null>(null);
  const [csvModalData, setCsvModalData] = useState<{
    filename: string;
    rawText: string;
    headers: string[];
    rows: string[][];
  } | null>(null);
  const [csvSearchQuery, setCsvSearchQuery] = useState("");
  const [csvViewMode, setCsvViewMode] = useState<"table" | "raw">("table");
  const [selectedCsvCell, setSelectedCsvCell] = useState<{
    rowIdx: number;
    header: string;
    value: string;
  } | null>(null);
  const [csvCopied, setCsvCopied] = useState(false);

  // Scraped Data & Live Telemetry States
  const [jobProjectsData, setJobProjectsData] = useState<JobScrapedDataResponse | null>(null);
  const [loadingJobProjects, setLoadingJobProjects] = useState(false);
  const [liveScrapedProjects, setLiveScrapedProjects] = useState<ScrapedProjectItem[]>([]);
  const [activeViewTab, setActiveViewTab] = useState<"projects" | "logs">("projects");
  const [selectedProjectForDetail, setSelectedProjectForDetail] = useState<ScrapedProjectItem | null>(null);
  const [projectFilterQuery, setProjectFilterQuery] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState<string>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cancellingJobId, setCancellingJobId] = useState<string | null>(null);
  const [resumingJobId, setResumingJobId] = useState<string | null>(null);
  const [dataDistrict, setDataDistrict] = useState("");
  const [dataStatus, setDataStatus] = useState("");
  const [rawSearch, setRawSearch] = useState("");
  const [rawFiltersMeta, setRawFiltersMeta] = useState<{
    total: number;
    columns: string[];
    districts: Array<{ district: string; count: number }>;
    statuses: Array<{ status: string; count: number }>;
  } | null>(null);
  const [districtDataPage, setDistrictDataPage] = useState(1);
  const [districtProjects, setDistrictProjects] = useState<(ProjectListResponse & { columns?: string[]; data: Array<Record<string, any>> }) | null>(null);
  const [districtDataLoading, setDistrictDataLoading] = useState(false);
  const [districtDataError, setDistrictDataError] = useState<string | null>(null);
  const [exportBusyKey, setExportBusyKey] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [selectedRawProject, setSelectedRawProject] = useState<Record<string, any> | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const cancelRequestInFlight = useRef(false);

  const handleDownloadLogs = () => {
    if (!logs || logs.length === 0) return;
    const content = logs
      .map(
        (l) =>
          `[${new Date(l.created_at).toLocaleString()}] [${l.level}] ${l.message}`
      )
      .join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `maharera_scrape_logs_${activeJob?.job_id || "job"}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClearLogs = () => {
    setLogs([]);
  };

  const isRunning =
    activeJob?.status === "RUNNING" ||
    activeJob?.status === "STARTING" ||
    activeJob?.status === "CANCELLING" ||
    jobs.some((j) => ["RUNNING", "STARTING", "CANCELLING"].includes(j.status));

  const loadWebsiteHealth = useCallback(async (immediate: boolean = false) => {
    if (healthRequestInFlight.current) return;
    healthRequestInFlight.current = true;
    if (immediate) setCheckingWebsite(true);
    try {
      const data = immediate
        ? await checkWebsiteStatusNow()
        : await fetchWebsiteHealth(30);
      setWebsiteHealth(data);
      setWebsiteHealthError(null);
    } catch (healthErr: any) {
      setWebsiteHealthError(healthErr?.message || "Could not retrieve MahaRERA website health.");
    } finally {
      healthRequestInFlight.current = false;
      if (immediate) setCheckingWebsite(false);
    }
  }, []);

  const [clearingHistory, setClearingHistory] = useState(false);

  const loadJobs = async (selectedJobId?: string) => {
    try {
      setError(null);
      const data = await fetchScrapeJobs();
      setJobs(data);

      if (data.length > 0) {
        const targetId = selectedJobId || activeJob?.job_id || data[0].job_id;
        const target = data.find((j) => j.job_id === targetId) || data[0];
        setActiveJob(target);
        loadLogs(target.job_id);
        loadJobProjects(target.job_id);
      } else {
        setActiveJob(null);
        setLogs([]);
        setJobProjectsData(null);
        setLiveScrapedProjects([]);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load scrape jobs from database.");
    }
  };

  const loadJobProjects = async (jobId: string) => {
    setLoadingJobProjects(true);
    try {
      const data = await fetchJobScrapedData(jobId);
      setJobProjectsData(data);
    } catch (e) {
      console.error("Failed to load job scraped projects:", e);
    } finally {
      setLoadingJobProjects(false);
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm("Are you sure you want to clear all completed, failed, and cancelled scraping job history records?")) {
      return;
    }
    setClearingHistory(true);
    try {
      await clearScrapeJobs();
      setActiveJob(null);
      setLogs([]);
      await loadJobs();
    } catch (err: any) {
      alert(err?.message || "Failed to clear job history.");
    } finally {
      setClearingHistory(false);
    }
  };

  const handleDeleteSingleJob = async (jobId: string) => {
    if (!window.confirm(`Delete job record "${jobId}"?`)) {
      return;
    }
    try {
      await deleteScrapeJob(jobId);
      if (activeJob?.job_id === jobId) {
        setActiveJob(null);
        setLogs([]);
      }
      await loadJobs();
    } catch (err: any) {
      alert(err?.message || "Failed to delete job.");
    }
  };

  const loadLogs = async (jobId: string) => {
    try {
      const jobLogs = await fetchScrapeLogs(jobId);
      setLogs(jobLogs);
    } catch (e) {
      console.error("Failed to load logs:", e);
    }
  };

  useEffect(() => {
    loadJobs();
    fetchRawProjectFilters()
      .then((meta) => setRawFiltersMeta(meta))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setDistrictDataLoading(true);
    setDistrictDataError(null);
    fetchProcessedProjects({
      district: dataDistrict || undefined,
      status: dataStatus || undefined,
      search: rawSearch.trim() || undefined,
      page: districtDataPage,
      pageSize: 10,
    })
      .then((data) => {
        if (!cancelled) setDistrictProjects(data);
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setDistrictDataError(err.message || "Failed to load raw project data.");
          setDistrictProjects(null);
        }
      })
      .finally(() => {
        if (!cancelled) setDistrictDataLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dataDistrict, dataStatus, rawSearch, districtDataPage]);

  const handleDownloadExport = async (key: string, endpoint: string, fallbackFilename: string) => {
    setExportBusyKey(key);
    setExportFeedback(null);
    try {
      const res = await downloadExportFile(endpoint, fallbackFilename);
      const countText = res.exportedCount !== null ? `${res.exportedCount.toLocaleString()} record(s)` : "dataset";
      const colText = res.columnCount !== null ? `${res.columnCount} columns` : "56 columns";
      setExportFeedback({
        kind: "success",
        message: `Downloaded ${countText} (${colText}) as ${res.filename}`,
      });
    } catch (err: any) {
      setExportFeedback({
        kind: "error",
        message: err?.message || "Export failed.",
      });
    } finally {
      setExportBusyKey(null);
    }
  };

  useEffect(() => {
    setLiveScrapedProjects([]);
    setJobProjectsData(null);
  }, [activeJob?.job_id]);

  useEffect(() => {
    void loadWebsiteHealth();
    const interval = setInterval(
      () => void loadWebsiteHealth(),
      isRunning ? 30000 : 60000
    );
    return () => clearInterval(interval);
  }, [isRunning, loadWebsiteHealth]);

  // Periodic status poll when job is running
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      if (activeJob) {
        loadJobs(activeJob.job_id);
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [isRunning, activeJob?.job_id]);

  // WebSocket live connection
  useEffect(() => {
    if (!activeJob) return;

    if (wsRef.current) {
      wsRef.current.close();
    }

    const host =
      typeof window !== "undefined" && window.location.hostname === "localhost"
        ? "localhost"
        : "127.0.0.1";
    const wsUrl = `ws://${host}:8000/ws/scraper/${activeJob.job_id}`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === "log") {
            setLogs((prev) => [
              ...prev,
              {
                id: Date.now(),
                job_id: activeJob.job_id,
                level: payload.level || "INFO",
                message: payload.message,
                created_at: payload.timestamp || new Date().toISOString(),
              },
            ]);
          } else if (payload.type === "project_scraped" && payload.project) {
            const cleanId = String(payload.project.rera_id || "").trim().toUpperCase();
            if (cleanId) {
              const project = { ...payload.project, rera_id: cleanId } as ScrapedProjectItem;
              setLiveScrapedProjects((prev) => {
                return [
                  project,
                  ...prev.filter((p) => p.rera_id.trim().toUpperCase() !== cleanId),
                ];
              });
            }
            const extractedCount = Number(payload.projects_extracted);
            setActiveJob((prev) =>
              prev
                ? {
                    ...prev,
                    projects_extracted: Number.isFinite(extractedCount)
                      ? Math.max(prev.projects_extracted || 0, extractedCount)
                      : prev.projects_extracted || 0,
                  }
                : null
            );
          } else if (payload.type === "job_stats" && payload.summary) {
            // Live synchronisation of checkpoint summary stats
            setActiveJob((prev) =>
              prev
                ? {
                    ...prev,
                    summary_json: payload.summary,
                    projects_found: payload.summary.total_discovered || prev.projects_found,
                    projects_extracted: Math.max(
                      prev.projects_extracted || 0,
                      payload.summary.successfully_scraped ??
                        payload.summary.successful_scraped ??
                        0
                    ),
                    projects_failed: payload.summary.failed_projects ?? prev.projects_failed,
                  }
                : null
            );
          } else if (payload.type === "complete" || payload.type === "status") {
            setActiveJob((prev) =>
              prev
                ? {
                    ...prev,
                    status: payload.status,
                    summary_json: payload.summary || prev.summary_json,
                  }
                : null
            );
            loadJobs(activeJob.job_id);
          }
        } catch (err) {
          console.error("WS parse error:", err);
        }
      };

      ws.onerror = () => {
        // Fallback to polling
      };
    } catch (e) {
      console.error("WS connection error:", e);
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [activeJob?.job_id]);

  const handleResetFilters = () => {
    setProjectType("Registered Projects");
    setSearchQuery("");
    setPincode("");
    setCompletionDate("");
    setStateName("MAHARASHTRA");
    setDistrictName("All / Any District");
    setDistrictCode("");
    setDivision("");
    setTaluka("");
    setVillage("");
    setUsePageRange(false);
    setStartPage(1);
    setEndPage(2);
    setSmartDateCheck(true);
  };

  const handleOpenCsvModal = async (job: ScrapeJobItem) => {
    setCsvModalJob(job);
    setCsvModalLoading(true);
    setCsvModalError(null);
    setCsvModalData(null);
    setCsvSearchQuery("");
    setCsvViewMode("table");
    setSelectedCsvCell(null);
    setActiveJob(job);
    loadLogs(job.job_id);
    loadJobProjects(job.job_id);
    try {
      const data = await fetchJobCsvContent(job.job_id);
      setCsvModalData(data);
    } catch (err: any) {
      setCsvModalError(err?.message || "Failed to load CSV file.");
    } finally {
      setCsvModalLoading(false);
    }
  };

  const filteredCsvRows = useMemo(() => {
    if (!csvModalData) return [];
    const q = csvSearchQuery.trim().toLowerCase();
    const indexed = csvModalData.rows.map((row, idx) => ({ row, idx }));
    if (!q) return indexed;
    return indexed.filter(({ row }) =>
      row.some((cell) => cell.toLowerCase().includes(q))
    );
  }, [csvModalData, csvSearchQuery]);

  const handlePreview = async () => {
    setPreviewLoading(true);
    setShowPreviewModal(true);
    try {
      const res = await previewScrapeJob({
        district_name: districtName === "All / Any District" ? "" : districtName,
        search_query: searchQuery,
        pincode: pincode,
        completion_date: completionDate,
        project_type_category: projectType,
      });
      setPreviewData(res);
    } catch (err: any) {
      setError(err?.message || "Failed to preview matching projects.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleStartJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (usePageRange && pageRangeError) {
      setError(pageRangeError);
      return;
    }
    if (isRunning) {
      setError("A scraping job is already active. Please wait or cancel it first.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const payload: StartScrapeRequest = {
        district_name: districtName === "All / Any District" ? "" : districtName,
        district_code: districtCode,
        start_page: usePageRange ? startPage : 1,
        end_page: usePageRange ? endPage : null,
        scrape_all_pages: !usePageRange,
        max_workers: maxWorkers,
        headless: headless,
        project_type_category: projectType,
        search_query: searchQuery,
        pincode: pincode,
        completion_date: completionDate,
        state: stateName,
        division: division,
        taluka: taluka,
        village: village,
        smart_date_check: smartDateCheck,
      };

      const newJob = await startScrapeJob(payload);
      setActiveJob(newJob);
      setLogs([]);
      setShowLogs(true);
      setLiveScrapedProjects([]);
      setJobProjectsData(null);
      setActiveViewTab("projects");
      await loadJobs(newJob.job_id);
    } catch (err: any) {
      setError(err?.message || "Failed to start scraping job.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelJob = async () => {
    if (!activeJob || cancelRequestInFlight.current) return;
    const jobId = activeJob.job_id;
    cancelRequestInFlight.current = true;
    setCancellingJobId(jobId);
    setError(null);
    try {
      await cancelScrapeJob(jobId);
    } catch (err: any) {
      let message = "Failed to cancel job: " + (err?.message || "");
      try {
        await loadJobs(jobId);
      } catch (refreshError: any) {
        message += "; failed to refresh job state: " + (refreshError?.message || "");
      }
      setError(message);
      cancelRequestInFlight.current = false;
      setCancellingJobId(null);
      return;
    }

    try {
      await loadJobs(jobId);
    } catch (err: any) {
      setError("Cancellation was requested, but the latest job state could not be refreshed: " + (err?.message || ""));
    } finally {
      cancelRequestInFlight.current = false;
      setCancellingJobId(null);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      const newJob = await retryScrapeJob(jobId);
      setActiveJob(newJob);
      await loadJobs(newJob.job_id);
      await loadLogs(newJob.job_id);
    } catch (err: any) {
      setError("Failed to retry scrape job: " + (err?.message || ""));
    }
  };

  const handleResumeJob = async (jobId: string) => {
    setResumingJobId(jobId);
    setError(null);
    try {
      const newJob = await resumeScrapeJob(jobId);
      setActiveJob(newJob);
      setLogs([]);
      setJobProjectsData(null);
      setLiveScrapedProjects([]);
      setShowLogs(true);
      await loadJobs(newJob.job_id);
      await loadLogs(newJob.job_id);
    } catch (err: any) {
      setError("Failed to resume scrape job: " + (err?.message || ""));
    } finally {
      setResumingJobId(null);
    }
  };

  // Compute progress percentage
  const calculateProgress = () => {
    if (!activeJob) return 0;
    if (["COMPLETED", "COMPLETED_WITH_ERRORS"].includes(activeJob.status)) return 100;
    const summary = activeJob.summary_json || {};
    const processedPages =
      summary.pages_processed ??
      (summary.successful_pages_count || 0) + (summary.failed_pages_count || 0);
    const totalPages =
      summary.total_pages_target ||
      summary.detected_total_pages ||
      (activeJob.end_page && activeJob.end_page >= activeJob.start_page
        ? activeJob.end_page - activeJob.start_page + 1
        : 0);
    if (!totalPages) return 0;
    return Math.min(100, Math.round((processedPages / totalPages) * 100));
  };

  // Extract smart summary counters from activeJob
  const summary = activeJob?.summary_json || {};
  const activeVisitedPages = new Set<number>([
    ...(summary.visited_pages || []),
    ...(summary.successful_pages || []),
    ...(summary.failed_pages || []),
  ]);
  const hasActivePageTelemetry =
    typeof summary.pages_visited_count === "number" ||
    Array.isArray(summary.visited_pages) ||
    Array.isArray(summary.successful_pages) ||
    Array.isArray(summary.failed_pages);
  const activePagesVisited = summary.pages_visited_count ?? activeVisitedPages.size;
  const activePageTarget =
    summary.total_pages_target ??
    summary.detected_total_pages ??
    (activeJob?.end_page && activeJob.end_page >= activeJob.start_page
      ? activeJob.end_page - activeJob.start_page + 1
      : null);
  const totalDiscovered = summary.total_discovered || activeJob?.projects_found || 0;
  const newProjects = summary.new_projects ?? summary.new_projects_found ?? 0;
  const existingChecked = summary.existing_checked ?? 0;
  const unchangedSkipped = summary.unchanged_skipped ?? 0;
  const updatedRescrapped = summary.updated_rescrapped ?? summary.updated_rescraped ?? 0;
  const successfulScraped = activeJob?.projects_extracted ?? summary.successfully_scraped ?? summary.successful_scraped ?? 0;
  const failedProjects = summary.failed_projects ?? activeJob?.projects_failed ?? 0;
  const totalSavedOrUpdated = summary.total_saved_or_updated ?? (newProjects + updatedRescrapped);
  const projectDetailsMap = summary.project_details || {};
  const projectDetailsList = Object.values(projectDetailsMap);

  // Combine API-fetched job projects, live WebSocket projects, and checkpoint summary records
  const displayProjects = useMemo(() => {
    const map = new Map<string, ScrapedProjectItem>();

    // 1. Projects loaded from backend database API for this job
    if (jobProjectsData?.projects) {
      for (const p of jobProjectsData.projects) {
        if (p.rera_id) {
          map.set(p.rera_id.trim().toUpperCase(), p);
        }
      }
    }

    // 2. Projects from summary_json checkpoint (records/details)
    const summaryRecords: any[] = summary.project_records || (summary.project_details ? Object.values(summary.project_details) : []);
    for (const sr of summaryRecords) {
      const sourceStatus = String(sr.status || "").toUpperCase();
      if (sourceStatus !== "UNCHANGED_SKIPPED" && sourceStatus !== "FAILED") continue;
      const rid = (sr.rera_id || "").trim().toUpperCase();
      if (rid) {
        const existing = map.get(rid);
        map.set(rid, {
          rera_id: rid,
          project_name: sr.project_name || existing?.project_name || null,
          project_status: existing?.project_status || null,
          district: sr.district || existing?.district || activeJob?.district_name,
          website_last_modified: sr.website_last_modified || existing?.website_last_modified,
          stored_last_modified: sr.existing_last_modified || sr.stored_last_modified || existing?.stored_last_modified,
          action: sr.action || existing?.action,
          decision_status: sr.status || existing?.decision_status,
          proposed_completion_date: existing?.proposed_completion_date,
          promoter_details: existing?.promoter_details,
          bank_name: existing?.bank_name,
          total_buildings: existing?.total_buildings || 0,
          raw_data: existing?.raw_data,
        });
      }
    }

    // 3. Live real-time streamed records from WebSocket
    for (const lp of liveScrapedProjects) {
      if (lp.rera_id) {
        const rid = lp.rera_id.trim().toUpperCase();
        const existing = map.get(rid);
        map.set(rid, {
          ...existing,
          ...lp,
          decision_status: lp.decision_status || "NEW",
          action: lp.action || "SCRAPED_OK",
        });
      }
    }

    let list = Array.from(map.values());

    // Filter by text search
    if (projectFilterQuery.trim()) {
      const q = projectFilterQuery.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.rera_id.toLowerCase().includes(q) ||
          (p.project_name && p.project_name.toLowerCase().includes(q)) ||
          (p.promoter_details && p.promoter_details.toLowerCase().includes(q)) ||
          (p.district && p.district.toLowerCase().includes(q))
      );
    }

    // Filter by status pill
    if (projectStatusFilter !== "ALL") {
      list = list.filter((p) => {
        const st = (p.decision_status || "").toUpperCase();
        if (projectStatusFilter === "SCRAPED") {
          return st === "NEW" || st === "SCRAPED_OK" || st === "UPDATED_RESCRAPED" || st === "UPDATED_RESCRAPPED";
        }
        if (projectStatusFilter === "SKIPPED") {
          return st === "UNCHANGED_SKIPPED" || st === "SKIPPED";
        }
        if (projectStatusFilter === "FAILED") {
          return st === "FAILED";
        }
        return true;
      });
    }

    return list;
  }, [jobProjectsData, liveScrapedProjects, summary, activeJob?.district_name, projectFilterQuery, projectStatusFilter]);

  // Dynamic KPIs that stay accurately synchronized in real time with both summary_json and live table
  const kpiDiscovered = Math.max(totalDiscovered, displayProjects.length);
  const liveSkippedCount = useMemo(() => {
    return displayProjects.filter(
      (p) => p.action === "Skip" || p.decision_status === "UNCHANGED_SKIPPED"
    ).length;
  }, [displayProjects]);
  const kpiScrapedOk = successfulScraped;
  const kpiSkipped = Math.max(
    unchangedSkipped,
    liveSkippedCount,
    jobProjectsData?.skipped_count || 0
  );
  const kpiSavedOrUpdated = Math.max(totalSavedOrUpdated, kpiScrapedOk);
  const kpiExistingChecked = Math.max(existingChecked, kpiSkipped + (updatedRescrapped || 0));
  const kpiNewProjects = Math.max(
    newProjects,
    kpiScrapedOk > updatedRescrapped ? kpiScrapedOk - updatedRescrapped : kpiScrapedOk
  );
  const websiteStatus = websiteHealth?.current?.status || "UNKNOWN";
  const websiteStatusStyle =
    websiteStatus === "WORKING"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : websiteStatus === "BLOCKED"
      ? "bg-orange-50 text-orange-700 border-orange-200"
      : websiteStatus === "NOT_WORKING"
      ? "bg-red-50 text-red-700 border-red-200"
      : "bg-gray-50 text-gray-600 border-gray-200";
  const websiteStatusDot =
    websiteStatus === "WORKING"
      ? "bg-emerald-500"
      : websiteStatus === "BLOCKED"
      ? "bg-orange-500"
      : websiteStatus === "NOT_WORKING"
      ? "bg-red-500"
      : "bg-gray-400";
  const healthNotifications = websiteHealth?.notifications.slice(0, 4) || [];

  const handleInspectByReraId = async (reraId: string) => {
    const cleanId = reraId.trim().toUpperCase();
    const existing = displayProjects.find((p) => p.rera_id.trim().toUpperCase() === cleanId);
    if (existing && existing.raw_data) {
      setSelectedProjectForDetail(existing);
      return;
    }
    try {
      const proj = await fetchProject(cleanId);
      if (proj) {
        setSelectedProjectForDetail({
          rera_id: proj.rera_id,
          project_name: proj.project_name,
          project_status: proj.project_status,
          project_type: proj.project_type,
          district: proj.district,
          taluka: proj.taluka,
          locality: proj.locality,
          pin_code: proj.pin_code,
          promoter_details: proj.promoter_details,
          proposed_completion_date: proj.project_completion_date_revised || proj.project_completion_date_original,
          last_modified: (proj as any).last_modified,
          bank_name: proj.bank_name,
          raw_data: proj as any,
        });
        return;
      }
    } catch (err) {
      console.warn("Could not fetch project:", err);
    }
    if (existing) {
      setSelectedProjectForDetail(existing);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="MahaRERA Smart Scraper & Filter Hub"
        subtitle="Search, filter, compare Last Modified dates, and scrape complete 55-field MahaRERA project records"
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Scraper" }]}
        action={
          <button
            onClick={() => loadJobs()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition shadow-xs"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        }
      />

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="text-xs font-bold text-red-900">Notice</h4>
            <p className="text-xs text-red-700 mt-0.5">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-xs text-red-500 hover:text-red-700 font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Grid: Left Column (Filters & Start Scrape) & Right Column (Telemetry & Results) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-x-hidden lg:items-stretch">
        {/* ======================================================== */}
        {/* LEFT COLUMN: MAHARERA SEARCH FILTERS (5 Columns)        */}
        {/* ======================================================== */}
        <div className="scraper-panel-scroll lg:col-span-5 bg-white rounded-xl border border-gray-200 p-5 shadow-xs flex flex-col justify-between min-h-0 overflow-x-hidden lg:h-[calc(100vh-13rem)] lg:min-h-[360px] lg:overflow-y-auto overscroll-contain">
          <div>
            <div className="sticky top-0 z-10 flex items-center justify-between pb-3 mb-4 border-b border-gray-100 bg-white">
              <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <Filter size={16} className="text-blue-600" /> Search MahaRERA Projects
              </h2>
              {isRunning ? (
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 animate-pulse">
                  Job In Progress
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs text-gray-500 hover:text-blue-600 flex items-center gap-1 transition"
                  title="Reset all filters to default"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              )}
            </div>

            <form onSubmit={handleStartJob} className="space-y-4 text-xs">
              {/* Filter 1: Project Type Radio Options (Direct from Screenshot) */}
              <div>
                <label className="block font-semibold text-gray-800 mb-1.5">
                  Project Type
                </label>
                <div className="flex items-center gap-5 pt-0.5">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-gray-700">
                    <input
                      type="radio"
                      name="projectType"
                      value="Registered Projects"
                      checked={projectType === "Registered Projects"}
                      onChange={() => setProjectType("Registered Projects")}
                      disabled={isRunning}
                      className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span>Registered Projects</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-gray-700">
                    <input
                      type="radio"
                      name="projectType"
                      value="Revoked Projects"
                      checked={projectType === "Revoked Projects"}
                      onChange={() => setProjectType("Revoked Projects")}
                      disabled={isRunning}
                      className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span>Revoked Projects</span>
                  </label>
                </div>
              </div>

              {/* Filter 2: Project Name / MahaRERA Registration Number (Screenshot input) */}
              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Project Name / MahaRERA Registration Number
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    disabled={isRunning}
                    placeholder="e.g. Godrej, A. M. Residency, or P51900000070"
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                  />
                  <Search size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
                </div>
              </div>

              {/* Filter 3 & 4: Pincode and Completion Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Pincode
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      maxLength={6}
                      value={pincode}
                      disabled={isRunning}
                      placeholder="e.g. 400010"
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
                      className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                    />
                    <MapPin size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    Completion Date
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={completionDate}
                      disabled={isRunning}
                      onChange={(e) => setCompletionDate(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                    />
                  </div>
                </div>
              </div>

              {/* Filter 5 & 6: State and District (Screenshot dropdowns) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    State
                  </label>
                  <select
                    value={stateName}
                    disabled
                    className="w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg text-gray-700 font-semibold cursor-not-allowed"
                  >
                    <option value="MAHARASHTRA">MAHARASHTRA</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-gray-700 mb-1">
                    District
                  </label>
                  <select
                    value={districtName}
                    disabled={isRunning}
                    onChange={(e) => {
                      const sel = MAHARASHTRA_DISTRICTS.find((d) => d.name === e.target.value);
                      if (sel) {
                        setDistrictName(sel.name);
                        setDistrictCode(sel.code);
                      }
                    }}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                  >
                    {MAHARASHTRA_DISTRICTS.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name} {d.code ? `(${d.code})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Smart Last Modified Date Check Feature Card */}
              <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl space-y-1.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={smartDateCheck}
                    disabled={isRunning}
                    onChange={(e) => setSmartDateCheck(e.target.checked)}
                    className="mt-0.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <div>
                    <span className="font-semibold text-blue-900 flex items-center gap-1.5">
                      <Sparkles size={14} className="text-blue-600" /> Smart Last Modified Date Check
                    </span>
                    <p className="text-[11px] text-blue-700 leading-relaxed mt-0.5">
                      Compares website Last Modified date against local database. Unchanged projects are <strong>skipped</strong> from re-downloading to save bandwidth, while matching records are always preserved in your exported CSV, Excel, and SQL files. <em>Uncheck to force full re-scrape from scratch.</em>
                    </p>
                  </div>
                </label>
              </div>

              {/* Optional Page Range Selection & Pagination Mode */}
              <div className="pt-1 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-gray-800">
                    Scraping Page Scope
                  </label>
                  <div className="inline-flex p-0.5 bg-gray-100 rounded-lg border border-gray-200 text-xs">
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => setUsePageRange(false)}
                      className={`px-2.5 py-1 rounded-md font-medium transition ${
                        !usePageRange
                          ? "bg-white text-blue-700 shadow-xs font-semibold"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      🌐 All Pages
                    </button>
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => setUsePageRange(true)}
                      className={`px-2.5 py-1 rounded-md font-medium transition ${
                        usePageRange
                          ? "bg-white text-blue-700 shadow-xs font-semibold"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      📑 Page Range
                    </button>
                  </div>
                </div>

                {!usePageRange ? (
                  <div className="p-3 bg-emerald-50/70 border border-emerald-200/80 rounded-xl flex items-start gap-2.5 text-xs">
                    <Layers size={15} className="text-emerald-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-semibold text-emerald-950 block">
                        Entire Website / All Results Mode
                      </span>
                      <p className="text-[11px] text-emerald-700 leading-relaxed mt-0.5">
                        Scrapes all matching projects across every available pagination page until the entire dataset is extracted.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-gray-50/70 border border-gray-200 rounded-xl space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Start Page
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={startPage}
                          disabled={isRunning}
                          onChange={(e) => setStartPage(parseInt(e.target.value) || 0)}
                          className={`w-full px-3 py-1.5 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 disabled:bg-gray-100 ${
                            startPage < 1 ? "border-rose-400 focus:ring-rose-400" : "border-gray-300 focus:ring-blue-500"
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          End Page
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={endPage}
                          disabled={isRunning}
                          onChange={(e) => setEndPage(parseInt(e.target.value) || 0)}
                          className={`w-full px-3 py-1.5 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 disabled:bg-gray-100 ${
                            endPage < 1 || endPage < startPage ? "border-rose-400 focus:ring-rose-400" : "border-gray-300 focus:ring-blue-500"
                          }`}
                        />
                      </div>
                    </div>

                    {/* Real-time Validation Error Banner */}
                    {pageRangeError && (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200">
                        <AlertCircle size={13} className="shrink-0 text-rose-600" />
                        <span>{pageRangeError}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Advanced Settings & Sub-regional Filters */}
              <div className="pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 font-medium"
                >
                  <Settings size={13} />
                  <span>Sub-Regional & Engine Settings</span>
                  {showAdvanced ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>

                {showAdvanced && (
                  <div className="mt-3 p-3 bg-gray-50 rounded-lg space-y-3 border border-gray-200/80">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium text-gray-600 mb-0.5">Division</label>
                        <input
                          type="text"
                          value={division}
                          disabled={isRunning}
                          placeholder="e.g. Konkan"
                          onChange={(e) => setDivision(e.target.value)}
                          className="w-full px-2 py-1.5 bg-white border border-gray-300 rounded-md text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-gray-600 mb-0.5">Taluka</label>
                        <input
                          type="text"
                          value={taluka}
                          disabled={isRunning}
                          placeholder="e.g. Panvel"
                          onChange={(e) => setTaluka(e.target.value)}
                          className="w-full px-2 py-1.5 bg-white border border-gray-300 rounded-md text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-medium text-gray-600 mb-0.5">Village / Locality</label>
                      <input
                        type="text"
                        value={village}
                        disabled={isRunning}
                        placeholder="e.g. Kharghar"
                        onChange={(e) => setVillage(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-gray-300 rounded-md text-xs"
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <div>
                        <label className="block font-medium text-gray-600 mb-0.5">Workers</label>
                        <select
                          value={maxWorkers}
                          disabled={isRunning}
                          onChange={(e) => setMaxWorkers(parseInt(e.target.value) || 1)}
                          className="px-2 py-1 bg-white border border-gray-300 rounded text-xs"
                        >
                          <option value="1">1 Worker</option>
                          <option value="2">2 Workers</option>
                          <option value="3">3 Workers</option>
                          <option value="4">4 Workers</option>
                        </select>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer pt-3">
                        <input
                          type="checkbox"
                          checked={headless}
                          disabled={isRunning}
                          onChange={(e) => setHeadless(e.target.checked)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-gray-700 text-xs">Headless Chrome</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons: Preview & Launch */}
              <div className="space-y-2 pt-2">
                <button
                  type="submit"
                  disabled={loading || isRunning || (usePageRange && !!pageRangeError)}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-xs"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      <span>Initializing Job...</span>
                    </>
                  ) : (
                    <>
                      <Play size={14} />
                      <span>Launch Scraping Job</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handlePreview}
                  disabled={previewLoading || isRunning}
                  className="w-full py-2 px-4 bg-gray-50 hover:bg-gray-100 text-gray-700 font-medium rounded-lg border border-gray-200 transition flex items-center justify-center gap-2 text-xs"
                >
                  <Eye size={13} className="text-blue-600" />
                  <span>Preview Matching Projects in Database</span>
                </button>
              </div>
            </form>
          </div>

          {/* Active Configuration Summary */}
          <div className="mt-5 pt-3 border-t border-gray-100 text-[11px] text-gray-500 bg-gray-50/70 p-2.5 rounded-lg border border-gray-200/60">
            <span className="font-semibold text-gray-700 block mb-1">Target Search Scope:</span>
            <div className="space-y-0.5">
              <span>Type: <strong>{projectType}</strong></span>
              {searchQuery && <span> • Query: <strong>&ldquo;{searchQuery}&rdquo;</strong></span>}
              {pincode && <span> • Pincode: <strong>{pincode}</strong></span>}
              {districtName && <span> • District: <strong>{districtName}</strong></span>}
              <span> • Scope: <strong>{usePageRange ? `Pages ${startPage}–${endPage}` : "All Available Pages (Auto)"}</strong></span>
              <span> • Smart Date Check: <strong>{smartDateCheck ? "ON" : "OFF"}</strong></span>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* RIGHT COLUMN: REAL-TIME TELEMETRY & RESULTS (7 Columns)  */}
        {/* ======================================================== */}
        <div className="scraper-panel-scroll lg:col-span-7 space-y-6 min-h-0 overflow-x-hidden lg:h-[calc(100vh-13rem)] lg:min-h-[360px] lg:overflow-y-auto overscroll-contain">
          {/* Website Health & Availability Monitoring */}
          <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 mb-3 border-b border-gray-100">
              <div>
                <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <Globe2 size={16} className="text-blue-600" />
                  Website Health & Availability Monitoring
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Live checks of the MahaRERA portal and required search page
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadWebsiteHealth(true)}
                disabled={checkingWebsite}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition disabled:opacity-50"
              >
                <RefreshCw size={12} className={checkingWebsite ? "animate-spin" : ""} />
                {checkingWebsite ? "Checking..." : "Check Website Status"}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border text-xs font-bold ${websiteStatusStyle}`}>
                <span className={`w-2 h-2 rounded-full ${websiteStatusDot} ${websiteStatus === "UNKNOWN" ? "animate-pulse" : ""}`} />
                {websiteStatus === "UNKNOWN"
                  ? "Checking"
                  : websiteStatus === "WORKING"
                  ? "Working"
                  : websiteStatus === "BLOCKED"
                  ? "Blocked"
                  : "Not Working"}
              </span>
              <span className="text-[11px] text-gray-500">
                Last checked: {formatIstTimestamp(websiteHealth?.current?.checked_at)}
              </span>
            </div>

            {websiteHealth?.current?.status === "WORKING" ? (
              <p className="mt-2 text-xs text-emerald-700">
                {websiteHealth.current.reason || "MahaRERA and the required search page are accessible."}
                <span className="block text-[11px] text-gray-500 mt-1">
                  Latest successful check: {formatIstTimestamp(websiteHealth.last_working_at)}
                </span>
              </p>
            ) : websiteHealth?.current ? (
              <p className={`mt-2 text-xs ${websiteStatus === "BLOCKED" ? "text-orange-800" : "text-red-700"}`}>
                {websiteHealth.current.reason || "No additional issue details were returned."}
                {websiteHealth.current.http_status_code && (
                  <span className="ml-1 font-mono">(HTTP {websiteHealth.current.http_status_code})</span>
                )}
              </p>
            ) : (
              <p className="mt-2 text-xs text-gray-500">
                {websiteHealthError || "Waiting for the first live health check."}
              </p>
            )}
            {websiteHealthError && websiteHealth?.current && (
              <p className="mt-2 text-[11px] text-red-600">Refresh error: {websiteHealthError}</p>
            )}

            <div className="mt-4 pt-3 border-t border-gray-100">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[11px] font-bold text-gray-600 uppercase tracking-wider flex items-center gap-1.5">
                  {websiteStatus === "BLOCKED" ? (
                    <ShieldAlert size={13} className="text-orange-600" />
                  ) : (
                    <Bell size={13} className="text-gray-500" />
                  )}
                  Website notifications
                </h3>
                {(websiteHealth?.unread_notifications || 0) > 0 && (
                  <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5">
                    {websiteHealth?.unread_notifications} unread
                  </span>
                )}
              </div>
              {healthNotifications.length ? (
                <div className="space-y-2">
                  {healthNotifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`rounded-lg border p-2.5 ${notification.is_read ? "bg-gray-50 border-gray-200" : "bg-blue-50/60 border-blue-200"}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-xs font-semibold text-gray-800">{notification.title}</span>
                        <span className={`text-[9px] uppercase font-bold tracking-wide ${notification.severity === "HIGH" ? "text-orange-700" : notification.severity === "CRITICAL" ? "text-red-700" : notification.severity === "RECOVERY" ? "text-emerald-700" : "text-gray-500"}`}>
                          {notification.severity}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-600 mt-0.5 break-words">{notification.message}</p>
                      <p className="text-[10px] text-gray-400 mt-1">{formatIstTimestamp(notification.created_at)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-gray-400">No website incidents or recovery notifications recorded.</p>
              )}
            </div>
          </section>

          {/* Section B1: Active Job Status & Summary KPIs */}
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
            <div className="sticky top-0 z-10 -mx-5 -mt-5 flex items-center justify-between gap-3 bg-white px-5 pt-5 pb-3 mb-4 border-b border-gray-100">
              <div>
                <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <Activity size={16} className="text-emerald-600" /> Active Job Status & Summary
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Real-time telemetry and smart date-based extraction counters
                </p>
              </div>

              {activeJob && (
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      activeJob.status === "COMPLETED"
                        ? "success"
                        : activeJob.status === "RUNNING" || activeJob.status === "STARTING" || activeJob.status === "CANCELLING"
                        ? "primary"
                        : activeJob.status === "CANCELLED"
                        ? "neutral"
                        : activeJob.status === "COMPLETED_WITH_ERRORS"
                        ? "warning"
                        : "danger"
                    }
                  >
                    {getScrapeStatusLabel(activeJob.status)}
                  </Badge>

                  {(activeJob.status === "RUNNING" || activeJob.status === "STARTING") && (
                    <button
                      onClick={handleCancelJob}
                      disabled={cancellingJobId === activeJob.job_id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Cancel running scrape job"
                    >
                      <Square size={11} /> {cancellingJobId === activeJob.job_id ? "Requesting stop..." : "Cancel"}
                    </button>
                  )}
                  {(activeJob.status === "COMPLETED_WITH_ERRORS" || activeJob.status === "FAILED") && (
                    <button
                      onClick={() => handleRetryJob(activeJob.job_id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-amber-800 bg-amber-100/90 hover:bg-amber-200 border border-amber-300 rounded-md transition shadow-2xs cursor-pointer"
                      title="Retry failed projects and pages for this job"
                    >
                      <RotateCcw size={12} /> Retry Failed Items
                    </button>
                  )}
                </div>
              )}
            </div>

            {activeJob ? (
              <div className="space-y-4">
                {/* Job Metadata Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5 p-3 bg-gray-50 rounded-xl border border-gray-200/70 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">Job Identifier</span>
                    <span className="font-mono font-medium text-gray-800 truncate block">
                      {activeJob.job_id}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">Target District</span>
                    <span className="font-semibold text-gray-800 block">
                      {activeJob.district_name || "Custom Filters"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">Page Scope</span>
                    <span className="font-semibold text-gray-800 block">
                      {activeJob.filters_json?.scrape_all_pages || !activeJob.end_page
                        ? `Pages ${activeJob.start_page}–All (Auto)`
                        : `Pages ${activeJob.start_page}–${activeJob.end_page}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">Started At</span>
                    <span className="font-mono text-gray-600 block break-words">
                      {formatIstTimestamp(activeJob.started_at)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">Ended At</span>
                    <span className="font-mono text-gray-600 block break-words">
                      {activeJob.completed_at
                        ? formatIstTimestamp(activeJob.completed_at)
                        : activeJob.status === "STARTING" || activeJob.status === "RUNNING" || activeJob.status === "CANCELLING"
                        ? "Not yet completed"
                        : "—"}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-medium text-gray-700 flex items-center gap-1.5">
                      {activeJob.status === "RUNNING" || activeJob.status === "STARTING" || activeJob.status === "CANCELLING" ? (
                        <RefreshCw size={12} className="animate-spin text-blue-600" />
                      ) : activeJob.status === "COMPLETED" ? (
                        <CheckCircle2 size={12} className="text-emerald-600" />
                      ) : (
                        <Clock size={12} className="text-gray-400" />
                      )}
                      <span>
                        {activeJob.status === "CANCELLING"
                          ? "Stopping scraper..."
                          : activeJob.status === "RUNNING" || activeJob.status === "STARTING"
                          ? `Processing Page ${summary.current_page || activeJob.current_page || activeJob.start_page}...`
                          : activeJob.status === "COMPLETED"
                          ? "Extraction completed successfully."
                          : `Job ${getScrapeStatusLabel(activeJob.status).toLowerCase()}`}
                      </span>
                    </span>
                    <span className="font-mono text-gray-500">
                      {calculateProgress()}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${
                        activeJob.status === "COMPLETED"
                          ? "bg-emerald-500"
                          : activeJob.status === "FAILED"
                          ? "bg-red-500"
                          : "bg-blue-600"
                      }`}
                      style={{ width: `${calculateProgress()}%` }}
                    />
                  </div>
                </div>

                {/* Error / Diagnostic Note Alert */}
                {(activeJob.error_message || activeJob.latest_warning_or_error || activeJob.status === "COMPLETED_WITH_ERRORS" || activeJob.status === "FAILED") && (
                  <div className={`flex items-start gap-2.5 p-3 rounded-xl text-xs shadow-2xs ${
                    activeJob.status === "FAILED" ? "bg-rose-50 border border-rose-200 text-rose-900" : "bg-amber-50 border border-amber-200 text-amber-900"
                  }`}>
                    <AlertCircle size={15} className={`mt-0.5 shrink-0 ${activeJob.status === "FAILED" ? "text-rose-600" : "text-amber-600"}`} />
                    <div className="w-full">
                      <span className="font-semibold block">Execution Diagnostic & Error Details:</span>
                      <p className="text-[11px] leading-relaxed mt-0.5">
                        {activeJob.error_message || activeJob.latest_warning_or_error || (activeJob.status === "COMPLETED_WITH_ERRORS"
                          ? "Some pages or project detail pages could not be extracted during this run. See the Failed counter in the metrics grid and Diagnostic Logs below for exact reasons."
                          : "Job terminated due to an error. Check the Process Logs below for the full traceback.")}
                      </p>
                    </div>
                  </div>
                )}

                {/* Comprehensive 8-Metric Smart Summary Grid */}
                <div>
                  <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                    Scraping Summary & Smart Metrics
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                    <div className="p-2.5 bg-gray-50 border border-gray-200/80 rounded-lg">
                      <span className="text-gray-400 text-[10px] uppercase font-bold block">Discovered</span>
                      <span className="text-base font-bold text-gray-800">{kpiDiscovered}</span>
                    </div>

                    <div className="p-2.5 bg-blue-50/60 border border-blue-200/70 rounded-lg">
                      <span className="text-blue-600 text-[10px] uppercase font-bold block">New Found</span>
                      <span className="text-base font-bold text-blue-700">{kpiNewProjects}</span>
                    </div>

                    <div className="p-2.5 bg-amber-50/60 border border-amber-200/70 rounded-lg">
                      <span className="text-amber-700 text-[10px] uppercase font-bold block">Updated Re-scraped</span>
                      <span className="text-base font-bold text-amber-800">{updatedRescrapped}</span>
                    </div>

                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <span className="text-slate-600 text-[10px] uppercase font-bold block">Unchanged Skipped</span>
                      <span className="text-base font-bold text-slate-700">{kpiSkipped}</span>
                    </div>

                    <div className="p-2.5 bg-emerald-50/60 border border-emerald-200/70 rounded-lg">
                      <span className="text-emerald-700 text-[10px] uppercase font-bold block">Total Projects Extracted</span>
                      <span className="text-base font-bold text-emerald-800">{kpiScrapedOk}</span>
                    </div>

                    <div className="p-2.5 bg-red-50/60 border border-red-200/70 rounded-lg">
                      <span className="text-red-600 text-[10px] uppercase font-bold block">Failed</span>
                      <span className="text-base font-bold text-red-700">{failedProjects}</span>
                    </div>

                    <div className="p-2.5 bg-indigo-50/60 border border-indigo-200/70 rounded-lg">
                      <span className="text-indigo-700 text-[10px] uppercase font-bold block">Existing Checked</span>
                      <span className="text-base font-bold text-indigo-800">{kpiExistingChecked}</span>
                    </div>

                    <div className="p-2.5 bg-emerald-50/80 border border-emerald-300 rounded-lg">
                      <span className="text-emerald-800 text-[10px] uppercase font-bold block">Saved / Updated</span>
                      <span className="text-base font-bold text-emerald-900">{kpiSavedOrUpdated}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                  <div className="p-2 bg-gray-50 border border-gray-200/80 rounded-lg">
                    <span className="text-gray-500 text-[10px] uppercase font-bold block">Pages Visited</span>
                    <span className="font-bold text-gray-800">
                      {hasActivePageTelemetry
                        ? activePageTarget
                          ? `${activePagesVisited}/${activePageTarget}`
                          : activePagesVisited
                        : "—"}
                    </span>
                  </div>
                  <div className="p-2 bg-blue-50/60 border border-blue-200/70 rounded-lg">
                    <span className="text-blue-600 text-[10px] uppercase font-bold block">Current Page</span>
                    <span className="font-bold text-blue-800">{summary.current_page ?? activeJob.current_page ?? "—"}</span>
                  </div>
                  <div className="p-2 bg-emerald-50/60 border border-emerald-200/70 rounded-lg">
                    <span className="text-emerald-700 text-[10px] uppercase font-bold block">Successful Pages</span>
                    <span className="font-bold text-emerald-800">{summary.successful_pages_count ?? 0}</span>
                  </div>
                  <div className="p-2 bg-red-50/60 border border-red-200/70 rounded-lg">
                    <span className="text-red-600 text-[10px] uppercase font-bold block">Failed Pages</span>
                    <span className="font-bold text-red-700">{summary.failed_pages_count ?? 0}</span>
                  </div>
                </div>

                {/* ======================================================== */}
                {/* SECTION: INTERACTIVE TABS (EXTRACTED DATA VS PROCESS LOGS) */}
                {/* ======================================================== */}
                <div className="pt-2 border-t border-gray-100">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveViewTab("projects")}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 transition cursor-pointer ${
                          activeViewTab === "projects"
                            ? "bg-blue-600 text-white shadow-xs"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        <Database size={13} className={isRunning ? "text-emerald-300 animate-pulse" : ""} />
                        <span>Extracted Projects Data</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                            activeViewTab === "projects" ? "bg-blue-800 text-white" : "bg-gray-200 text-gray-800"
                          }`}
                        >
                          {displayProjects.length}
                        </span>
                        {isRunning && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-200 font-semibold bg-emerald-900/60 px-1.5 py-0.5 rounded">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" /> LIVE
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveViewTab("logs")}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 transition cursor-pointer ${
                          activeViewTab === "logs"
                            ? "bg-gray-900 text-white shadow-xs"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        <Terminal size={13} />
                        <span>Diagnostics & Logs</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                            activeViewTab === "logs" ? "bg-gray-700 text-white" : "bg-gray-200 text-gray-800"
                          }`}
                        >
                          {logs.length}
                        </span>
                      </button>
                    </div>

                    {/* Quick Export Downloads for Active Job (CSV & XLSX only) */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-gray-400 mr-1 hidden sm:inline">Extract (56-col Raw):</span>
                      <button
                        type="button"
                        disabled={exportBusyKey === `job-csv-${activeJob.job_id}`}
                        onClick={() =>
                          handleDownloadExport(
                            `job-csv-${activeJob.job_id}`,
                            `/api/scraper/jobs/${encodeURIComponent(activeJob.job_id)}/export?format=csv`,
                            `MahaRERA_${activeJob.job_id}_raw_56col.csv`
                          )
                        }
                        className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition flex items-center gap-1 shadow-2xs disabled:opacity-50 cursor-pointer"
                        title="Download this job's raw 56-column CSV file"
                      >
                        <Download size={11} /> CSV
                      </button>
                      <button
                        type="button"
                        disabled={exportBusyKey === `job-xlsx-${activeJob.job_id}`}
                        onClick={() =>
                          handleDownloadExport(
                            `job-xlsx-${activeJob.job_id}`,
                            `/api/scraper/jobs/${encodeURIComponent(activeJob.job_id)}/export?format=excel`,
                            `MahaRERA_${activeJob.job_id}_raw_56col.xlsx`
                          )
                        }
                        className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition flex items-center gap-1 shadow-2xs disabled:opacity-50 cursor-pointer"
                        title="Download this job's raw 56-column Excel (.xlsx) file"
                      >
                        <FileSpreadsheet size={11} /> Excel
                      </button>
                    </div>
                  </div>

                  {/* TAB 1: EXTRACTED PROJECTS TABLE VIEW */}
                  {activeViewTab === "projects" && (
                    <div className="space-y-3 pt-2">
                      {/* Search & Status Filters */}
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                        <div className="relative flex-1 min-w-[200px]">
                          <Search size={13} className="absolute left-2.5 top-2.5 text-gray-400" />
                          <input
                            type="text"
                            value={projectFilterQuery}
                            onChange={(e) => setProjectFilterQuery(e.target.value)}
                            placeholder="Filter by RERA ID, project name, promoter..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 font-sans"
                          />
                        </div>

                        <div className="flex items-center gap-1 overflow-x-auto text-[11px]">
                          {["ALL", "SCRAPED", "SKIPPED", "FAILED"].map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setProjectStatusFilter(f)}
                              className={`px-2 py-1 rounded font-medium transition cursor-pointer ${
                                projectStatusFilter === f
                                  ? "bg-white text-blue-700 font-bold border border-blue-200 shadow-2xs"
                                  : "text-gray-600 hover:text-gray-900"
                              }`}
                            >
                              {f === "ALL"
                                ? "All"
                                : f === "SCRAPED"
                                ? "Scraped OK"
                                : f === "SKIPPED"
                                ? "Skipped"
                                : "Failed"}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Project List Table */}
                      {loadingJobProjects && displayProjects.length === 0 ? (
                        <div className="p-8 text-center text-gray-500 text-xs flex flex-col items-center gap-2">
                          <RefreshCw size={18} className="animate-spin text-blue-600" />
                          <span>Loading extracted records for this job...</span>
                        </div>
                      ) : displayProjects.length === 0 ? (
                        <div className="p-8 text-center text-gray-400 bg-gray-50 border border-dashed border-gray-200 rounded-xl text-xs space-y-1">
                          <Database size={24} className="mx-auto text-gray-300" />
                          <p className="font-semibold text-gray-600">No project records extracted yet</p>
                          <p className="text-[11px] text-gray-400">
                            {isRunning
                              ? "Scraping in progress... As each page is scraped, projects will appear here in real time."
                              : "No project records were found for this job. Launch a scraping job to extract live records."}
                          </p>
                        </div>
                      ) : (
                        <div className="scraper-panel-scroll max-h-[380px] overflow-x-auto overflow-y-auto border border-gray-200 rounded-lg shadow-2xs">
                          <table className="w-full min-w-[760px] text-left text-xs">
                            <thead className="bg-gray-50 text-gray-600 uppercase font-semibold text-[10px] border-b border-gray-200 sticky top-0 z-10">
                              <tr>
                                <th className="py-2.5 px-3">RERA ID</th>
                                <th className="py-2.5 px-3">Project Name & District</th>
                                <th className="py-2.5 px-2 text-center">Status / Action</th>
                                <th className="py-2.5 px-2 text-center">Website Date</th>
                                <th className="py-2.5 px-2 text-center">Completion</th>
                                <th className="py-2.5 px-3 text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                              {displayProjects.map((item, idx) => {
                                const isSkipped =
                                  item.decision_status === "UNCHANGED_SKIPPED" || item.decision_status === "SKIPPED";
                                const isUpdated =
                                  item.decision_status === "UPDATED_RESCRAPED" || item.decision_status === "UPDATED_RESCRAPPED";
                                const isFailed = item.decision_status === "FAILED";

                                return (
                                  <tr
                                    key={idx}
                                    onClick={() => setSelectedProjectForDetail(item)}
                                    className="hover:bg-blue-50/50 cursor-pointer transition group"
                                  >
                                    <td className="py-2.5 px-3 font-mono font-bold text-gray-900 whitespace-nowrap">
                                      <span className="group-hover:text-blue-600 transition underline-offset-2">
                                        {item.rera_id}
                                      </span>
                                    </td>
                                    <td className="py-2.5 px-3 max-w-[200px]">
                                      <div
                                        className="font-semibold text-gray-800 truncate"
                                        title={item.project_name || ""}
                                      >
                                        {item.project_name || "—"}
                                      </div>
                                      <div className="text-[10px] text-gray-400 truncate">
                                        {item.district || "Maharashtra"}{" "}
                                        {item.promoter_details ? `• ${item.promoter_details}` : ""}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                      {isSkipped ? (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                          SKIPPED (Up to Date)
                                        </span>
                                      ) : isUpdated ? (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                          UPDATED (Re-scraped)
                                        </span>
                                      ) : isFailed ? (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-red-100 text-red-700 border border-red-200">
                                          FAILED
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                          SCRAPED OK
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-2 text-center font-mono text-[11px] text-gray-600 whitespace-nowrap">
                                      {item.website_last_modified || "—"}
                                    </td>
                                    <td className="py-2.5 px-2 text-center font-mono text-[11px] text-gray-600 whitespace-nowrap">
                                      {item.proposed_completion_date || "—"}
                                    </td>
                                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedProjectForDetail(item);
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition shadow-2xs cursor-pointer"
                                        title="Inspect full scraped project dossier"
                                      >
                                        <Eye size={11} />
                                        <span>Inspect Data</span>
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: DIAGNOSTICS & PROCESS LOGS VIEW */}
                  {activeViewTab === "logs" && (
                    <div className="pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                        <div className="flex items-center gap-2">
                          <Terminal size={15} className="text-gray-500" />
                          <span className="text-xs font-semibold text-gray-700">Live Scraper Console</span>
                          <span className="px-1.5 py-0.5 text-[10px] bg-gray-200/80 text-gray-700 rounded-full font-mono">
                            {logs.length} lines
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Search / Filter input */}
                          <div className="relative">
                            <Search size={12} className="absolute left-2 top-2 text-gray-400" />
                            <input
                              type="text"
                              value={logSearchQuery}
                              onChange={(e) => setLogSearchQuery(e.target.value)}
                              placeholder="Filter logs..."
                              className="pl-6 pr-2 py-1 text-[11px] bg-white border border-gray-200 rounded-md w-28 focus:w-40 focus:outline-hidden focus:border-blue-400 transition-all font-sans"
                            />
                          </div>

                          {/* Clear Logs */}
                          <button
                            onClick={handleClearLogs}
                            disabled={logs.length === 0}
                            className="p-1 px-2 text-[11px] font-medium text-gray-600 hover:text-gray-900 bg-white hover:bg-gray-100 border border-gray-200 rounded transition flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                            title="Clear logs from view"
                          >
                            <Eraser size={12} />
                            <span>Clear</span>
                          </button>

                          {/* Download Logs */}
                          <button
                            onClick={handleDownloadLogs}
                            disabled={logs.length === 0}
                            className="p-1 px-2 text-[11px] font-medium text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded transition flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                            title="Download entire log audit trail as text file"
                          >
                            <Download size={12} />
                            <span>Download</span>
                          </button>

                          {/* Maximize / Standard size toggle */}
                          <button
                            onClick={() => setIsMaximizedLogs(!isMaximizedLogs)}
                            className="p-1 px-1.5 text-gray-600 hover:text-gray-900 bg-white hover:bg-gray-100 border border-gray-200 rounded transition cursor-pointer"
                            title={isMaximizedLogs ? "Restore normal size" : "Expand logs viewport"}
                          >
                            {isMaximizedLogs ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                          </button>
                        </div>
                      </div>

                      <div
                        className={`mt-2 bg-gray-950 rounded-lg p-3 text-xs font-mono text-gray-200 overflow-y-auto space-y-1.5 shadow-inner border border-gray-800 transition-all ${
                          isMaximizedLogs ? "h-[540px]" : "h-96"
                        }`}
                      >
                        {logs.length === 0 ? (
                          <div className="text-gray-500 italic p-4 text-center">
                            Waiting for task execution logs... Launch or select a scraping job to inspect real-time events.
                          </div>
                        ) : (
                          logs
                            .filter((l) =>
                              logSearchQuery
                                ? l.message.toLowerCase().includes(logSearchQuery.toLowerCase()) ||
                                  l.level.toLowerCase().includes(logSearchQuery.toLowerCase())
                                : true
                            )
                            .map((log, index) => {
                              const isSuccess =
                                log.level === "SUCCESS" || log.message.includes("✅") || log.message.includes("Success");
                              const isWarn =
                                log.level === "WARNING" || log.message.includes("⚠️") || log.message.includes("Warning");
                              const isErr =
                                log.level === "ERROR" || log.message.includes("❌") || log.message.includes("💥");

                              // Check if this log event mentions a RERA ID so user can inspect it with one click
                              const reraMatch = log.message.match(/P[0-9]{11}/);

                              return (
                                <div
                                  key={index}
                                  className="flex items-start gap-2 leading-relaxed hover:bg-gray-900/60 p-0.5 rounded transition"
                                >
                                  <span className="text-gray-500 shrink-0 text-[10px] select-none pt-0.5">
                                    {new Date(log.created_at).toLocaleTimeString()}
                                  </span>
                                  <span
                                    className={`shrink-0 font-bold text-[9px] px-1.5 py-0.2 rounded border uppercase tracking-wider ${
                                      isErr
                                        ? "bg-rose-950 text-rose-300 border-rose-800"
                                        : isWarn
                                        ? "bg-amber-950 text-amber-300 border-amber-800"
                                        : isSuccess
                                        ? "bg-emerald-950 text-emerald-300 border-emerald-800"
                                        : "bg-sky-950 text-sky-300 border-sky-800"
                                    }`}
                                  >
                                    {log.level}
                                  </span>
                                  <span
                                    className={`text-[11px] break-all select-text flex-1 ${
                                      isErr
                                        ? "text-rose-200"
                                        : isWarn
                                        ? "text-amber-200"
                                        : isSuccess
                                        ? "text-emerald-200"
                                        : "text-gray-300"
                                    }`}
                                  >
                                    {log.message}
                                  </span>

                                  {/* Clickable pill on event to view its extracted data */}
                                  {reraMatch && (
                                    <button
                                      type="button"
                                      onClick={() => handleInspectByReraId(reraMatch[0])}
                                      className="shrink-0 px-1.5 py-0.5 text-[9px] font-mono font-semibold bg-blue-900/70 hover:bg-blue-700 text-blue-200 hover:text-white rounded border border-blue-600/60 inline-flex items-center gap-1 transition cursor-pointer"
                                      title={`Inspect scraped data for ${reraMatch[0]}`}
                                    >
                                      <Eye size={9} />
                                      <span>Data</span>
                                    </button>
                                  )}
                                </div>
                              );
                            })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-gray-400 text-xs">
                No active or selected scraping jobs found. Select filters on the left and click Launch.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* SECTION C: RECENT JOB HISTORY                           */}
      {/* ======================================================== */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50/50 flex flex-wrap justify-between items-center gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 text-sm">Recent Scraping Job History</h3>
            <p className="text-xs text-gray-500">
              Audit log of completed and running scraping jobs with applied filters and metrics
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-mono">
              {jobs.length} Jobs Recorded
            </span>
            <button
              onClick={() => loadJobs(activeJob?.job_id)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg transition shadow-2xs cursor-pointer"
              title="Refresh job history list and current job status"
            >
              <RotateCcw size={12} className={loading ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>
            {jobs.length > 0 && (
              <button
                onClick={handleClearHistory}
                disabled={clearingHistory || isRunning}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition disabled:opacity-50"
                title="Clear all completed and failed job history records"
              >
                <Trash2 size={13} />
                <span>{clearingHistory ? "Clearing..." : "Clear History"}</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-500 uppercase tracking-wider font-semibold border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">Job Identifier</th>
                <th className="py-3 px-4">District / Filter</th>
                <th className="py-3 px-4 text-center">Page Scope</th>
                <th className="py-3 px-4 text-center">Projects Extracted</th>
                <th className="py-3 px-4 text-center">Projects Skipped</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Started</th>
                <th className="py-3 px-4">Ended</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-sans">
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-gray-400">
                    No scraping jobs recorded yet. Configure your search filters above and click &quot;Launch Scraping Job&quot;.
                  </td>
                </tr>
              ) : (
                jobs.map((job) => {
                  const isSelected = activeJob?.job_id === job.job_id;
                  const jobSummary = job.summary_json || {};
                  const visitedPages = new Set<number>([
                    ...(jobSummary.visited_pages || []),
                    ...(jobSummary.successful_pages || []),
                    ...(jobSummary.failed_pages || []),
                  ]);
                  const hasPageTelemetry =
                    typeof jobSummary.pages_visited_count === "number" ||
                    Array.isArray(jobSummary.visited_pages) ||
                    Array.isArray(jobSummary.successful_pages) ||
                    Array.isArray(jobSummary.failed_pages);
                  const pagesVisited =
                    jobSummary.pages_visited_count ?? visitedPages.size;
                  const isAllPages =
                    job.filters_json?.scrape_all_pages || !job.end_page;
                  const pageTarget =
                    jobSummary.total_pages_target ??
                    jobSummary.detected_total_pages ??
                    (!isAllPages && typeof job.end_page === "number"
                      ? job.end_page - job.start_page + 1
                      : null);
                  const filterDesc = job.filters_json?.search_query
                    ? `Query: ${job.filters_json.search_query}`
                    : job.filters_json?.pincode
                    ? `Pin: ${job.filters_json.pincode}`
                    : job.district_name || "All / Any District";

                  return (
                    <tr
                      key={job.job_id}
                      className={`hover:bg-gray-50/80 transition-colors ${
                        isSelected ? "bg-blue-50/40" : ""
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-medium text-gray-900">
                        {job.job_id}
                      </td>
                      <td className="py-3 px-4 font-semibold text-gray-800">
                        {filterDesc}
                      </td>
                      <td className="py-3 px-4 text-center font-mono text-gray-600">
                        {isAllPages ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
                            Pages {job.start_page}–All
                          </span>
                        ) : (
                          `Pages ${job.start_page}–${job.end_page}`
                        )}
                        <div
                          className="mt-1 text-[10px] text-gray-500 font-sans"
                          title={`Visited pages: ${Array.from(visitedPages)
                            .sort((a, b) => a - b)
                            .join(", ") || "none recorded"}`}
                        >
                          {hasPageTelemetry
                            ? pageTarget
                              ? `${pagesVisited}/${pageTarget} pages visited`
                              : `${pagesVisited} pages visited`
                            : "Page visits not recorded"}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-semibold text-emerald-600">
                          {job.projects_extracted ?? job.summary_json?.successfully_scraped ?? job.summary_json?.successful_scraped ?? 0}
                        </span>
                        <span className="text-[10px] text-gray-500 ml-1">projects</span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-semibold text-slate-700">
                          {job.summary_json?.unchanged_skipped || 0}
                        </span>
                        <span className="text-[10px] text-gray-500 ml-1">projects</span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge
                          variant={
                            job.status === "COMPLETED"
                              ? "success"
                              : job.status === "RUNNING" || job.status === "STARTING" || job.status === "CANCELLING"
                              ? "primary"
                              : job.status === "CANCELLED"
                              ? "neutral"
                              : job.status === "COMPLETED_WITH_ERRORS"
                              ? "warning"
                              : "danger"
                          }
                        >
                          {getScrapeStatusLabel(job.status)}
                        </Badge>
                        {job.error_message && (
                          <div
                            className="mt-1 text-[10px] text-amber-800 bg-amber-50/80 border border-amber-200/80 rounded px-1.5 py-0.5 max-w-[210px] mx-auto text-left leading-tight cursor-help shadow-2xs"
                            title={job.error_message}
                          >
                            <span className="font-semibold text-amber-900">⚠️ Error: </span>
                            <span className="truncate inline-block max-w-[150px] align-bottom">{job.error_message}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-gray-500">
                        {formatIstTimestamp(job.started_at)}
                      </td>
                      <td className="py-3 px-4 font-mono text-gray-500">
                        {formatIstTimestamp(job.completed_at)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(job.status === "COMPLETED_WITH_ERRORS" || job.status === "FAILED") && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRetryJob(job.job_id);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition cursor-pointer"
                              title="Retry failed projects and pages for this job"
                            >
                              <RotateCcw size={11} /> Retry
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setActiveJob(job);
                              loadLogs(job.job_id);
                              loadJobProjects(job.job_id);
                            }}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition cursor-pointer ${
                              isSelected
                                ? "bg-blue-600 text-white font-semibold"
                                : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                            }`}
                          >
                            {isSelected ? "Viewing" : "Select"}
                          </button>
                          <button
                            onClick={() => handleOpenCsvModal(job)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition shadow-2xs cursor-pointer"
                            title="View CSV file contents in a popup"
                          >
                            <Database size={11} />
                            <span>
                              View Data ({job.exportable_count ?? job.projects_extracted ?? job.summary_json?.successfully_scraped ?? job.summary_json?.successful_scraped ?? 0})
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={exportBusyKey === `row-csv-${job.job_id}`}
                            onClick={() =>
                              handleDownloadExport(
                                `row-csv-${job.job_id}`,
                                `/api/scraper/jobs/${encodeURIComponent(job.job_id)}/export?format=csv`,
                                `MahaRERA_${job.job_id}_raw_56col.csv`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition shadow-2xs disabled:opacity-50 cursor-pointer"
                            title="Download 56-column raw CSV"
                          >
                            <Download size={11} />
                            <span>CSV</span>
                          </button>
                          <button
                            type="button"
                            disabled={exportBusyKey === `row-xlsx-${job.job_id}`}
                            onClick={() =>
                              handleDownloadExport(
                                `row-xlsx-${job.job_id}`,
                                `/api/scraper/jobs/${encodeURIComponent(job.job_id)}/export?format=excel`,
                                `MahaRERA_${job.job_id}_raw_56col.xlsx`
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition shadow-2xs disabled:opacity-50 cursor-pointer"
                            title="Download 56-column raw Excel (.xlsx)"
                          >
                            <FileSpreadsheet size={11} />
                            <span>Excel</span>
                          </button>
                          {job.status !== "RUNNING" && job.status !== "STARTING" && job.status !== "CANCELLING" && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSingleJob(job.job_id);
                              }}
                              className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                              title="Delete this job record"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <section className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50/50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 text-sm">
              Saved Raw Project Data (projects_raw &middot; 56 Columns)
            </h3>
            <p className="text-xs text-gray-500">
              Browse raw 56-column scraped records by district or status and export validated CSV or Excel (.xlsx) datasets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={rawSearch}
              onChange={(e) => {
                setRawSearch(e.target.value);
                setDistrictDataPage(1);
              }}
              placeholder="Search RERA ID / name..."
              className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-44"
            />
            <select
              id="saved-data-district"
              aria-label="District"
              value={dataDistrict}
              onChange={(e) => {
                setDataDistrict(e.target.value);
                setDistrictDataPage(1);
              }}
              className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">
                All Districts{rawFiltersMeta ? ` (${rawFiltersMeta.total.toLocaleString()})` : ""}
              </option>
              {(rawFiltersMeta?.districts?.length
                ? rawFiltersMeta.districts.map((d) => ({
                    name: d.district,
                    label: `${d.district} (${d.count})`,
                  }))
                : MAHARASHTRA_DISTRICTS.filter((d) => d.code).map((d) => ({
                    name: d.name,
                    label: d.name,
                  }))
              ).map((district) => (
                <option key={district.name} value={district.name}>
                  {district.label}
                </option>
              ))}
            </select>
            <select
              id="saved-data-status"
              aria-label="Status"
              value={dataStatus}
              onChange={(e) => {
                setDataStatus(e.target.value);
                setDistrictDataPage(1);
              }}
              className="px-3 py-2 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Statuses</option>
              {(rawFiltersMeta?.statuses || []).map((s) => (
                <option key={s.status} value={s.status}>
                  {s.status} ({s.count})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={exportBusyKey === "raw-csv"}
              onClick={() => {
                const params = new URLSearchParams();
                if (dataDistrict) params.set("district", dataDistrict);
                if (dataStatus) params.set("status", dataStatus);
                if (rawSearch.trim()) params.set("search", rawSearch.trim());
                handleDownloadExport(
                  "raw-csv",
                  `/api/projects/raw/export/csv?${params.toString()}`,
                  `MahaRERA_${dataDistrict || "All_Projects"}_raw_56col.csv`
                );
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition disabled:opacity-50 cursor-pointer"
              title="Download filtered raw 56-column CSV"
            >
              <Download size={13} />
              {exportBusyKey === "raw-csv"
                ? "Exporting CSV..."
                : `Download CSV${districtProjects ? ` (${districtProjects.total.toLocaleString()})` : ""}`}
            </button>
            <button
              type="button"
              disabled={exportBusyKey === "raw-xlsx"}
              onClick={() => {
                const params = new URLSearchParams();
                if (dataDistrict) params.set("district", dataDistrict);
                if (dataStatus) params.set("status", dataStatus);
                if (rawSearch.trim()) params.set("search", rawSearch.trim());
                handleDownloadExport(
                  "raw-xlsx",
                  `/api/projects/raw/export/excel?${params.toString()}`,
                  `MahaRERA_${dataDistrict || "All_Projects"}_raw_56col.xlsx`
                );
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition disabled:opacity-50 cursor-pointer"
              title="Download filtered raw 56-column Excel (.xlsx)"
            >
              <FileSpreadsheet size={13} />
              {exportBusyKey === "raw-xlsx"
                ? "Exporting Excel..."
                : `Download Excel${districtProjects ? ` (${districtProjects.total.toLocaleString()})` : ""}`}
            </button>
          </div>
        </div>

        {exportFeedback && (
          <div
            role={exportFeedback.kind === "error" ? "alert" : "status"}
            className={`px-4 py-2.5 border-b text-xs flex items-center justify-between gap-2 ${
              exportFeedback.kind === "error"
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            <span>{exportFeedback.message}</span>
            <button
              type="button"
              onClick={() => setExportFeedback(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>
        )}

        <div className="px-4 py-2 border-b border-gray-100 text-xs text-gray-500 flex items-center justify-between">
          <span>
            {districtDataLoading
              ? "Loading raw project records..."
              : districtProjects
              ? `${districtProjects.total.toLocaleString()} raw project records${
                  dataDistrict ? ` in ${dataDistrict}` : " across all districts"
                }${dataStatus ? ` (${dataStatus})` : ""} · ${districtProjects.columns?.length || 56} columns`
              : districtDataError || "Raw project records"}
          </span>
          {districtProjects && districtProjects.total_pages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDistrictDataPage((page) => Math.max(1, page - 1))}
                disabled={districtDataPage <= 1 || districtDataLoading}
                className="px-2 py-1 border border-gray-200 rounded disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <span>
                Page {districtProjects.page} of {districtProjects.total_pages}
              </span>
              <button
                type="button"
                onClick={() => setDistrictDataPage((page) => Math.min(districtProjects.total_pages, page + 1))}
                disabled={districtDataPage >= districtProjects.total_pages || districtDataLoading}
                className="px-2 py-1 border border-gray-200 rounded disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>

        {districtDataError ? (
          <p role="alert" className="p-6 text-center text-xs text-rose-700">{districtDataError}</p>
        ) : districtDataLoading && !districtProjects ? (
          <p className="p-6 text-center text-xs text-gray-500">Loading saved raw projects...</p>
        ) : districtProjects && districtProjects.data.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white text-gray-500 uppercase tracking-wider font-semibold border-b border-gray-200">
                <tr>
                  <th className="py-2.5 px-4">MahaRERA ID</th>
                  <th className="py-2.5 px-4">Project</th>
                  <th className="py-2.5 px-4">District</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Taluka / Locality</th>
                  <th className="py-2.5 px-4">Completion</th>
                  <th className="py-2.5 px-4 text-right">Raw Record</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {districtProjects.data.map((project) => (
                  <tr key={project.rera_id} className="hover:bg-gray-50">
                    <td className="py-2.5 px-4 font-mono text-blue-700">{project.rera_id}</td>
                    <td className="py-2.5 px-4 font-medium text-gray-900">{project.project_name || "—"}</td>
                    <td className="py-2.5 px-4 text-gray-700">{project.district || "—"}</td>
                    <td className="py-2.5 px-4 text-gray-700">{project.project_status || "—"}</td>
                    <td className="py-2.5 px-4 text-gray-700">{[project.taluka, project.locality].filter(Boolean).join(" / ") || "—"}</td>
                    <td className="py-2.5 px-4 text-gray-700">{project.project_completion_date_revised || project.project_completion_date_original || "—"}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedRawProject(project)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                      >
                        <Eye size={11} /> 56 Cols
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-6 text-center text-xs text-gray-500">No saved raw projects match the selected filters.</p>
        )}
      </section>

      {selectedRawProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4"
          onClick={() => setSelectedRawProject(null)}
        >
          <div
            className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-gray-50">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">
                  Raw 56-Column Record &middot; {selectedRawProject.rera_id}
                </h3>
                <p className="text-xs text-gray-500">
                  {selectedRawProject.project_name || "—"} ({Object.keys(selectedRawProject).length} columns)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRawProject(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              <table className="w-full text-left text-xs border border-gray-200 rounded-lg overflow-hidden">
                <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-2 px-3 w-12">#</th>
                    <th className="py-2 px-3 w-64">Column</th>
                    <th className="py-2 px-3">Raw Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {Object.entries(selectedRawProject).map(([colName, colVal], idx) => (
                    <tr key={colName} className="align-top hover:bg-gray-50">
                      <td className="py-2 px-3 text-gray-400 font-mono">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono font-semibold text-gray-800">{colName}</td>
                      <td className="py-2 px-3 font-mono text-gray-700 break-all whitespace-pre-wrap">
                        {colVal ? String(colVal) : <span className="text-gray-300 italic">empty</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* CSV FILE VIEWER POPUP MODAL                              */}
      {/* ======================================================== */}
      {csvModalJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4"
          onClick={() => setCsvModalJob(null)}
        >
          <div
            className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-6xl w-full h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 border-b border-gray-200 flex items-center justify-between gap-4 bg-gradient-to-r from-gray-50 to-emerald-50/40">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <FileSpreadsheet size={18} className="text-emerald-600 shrink-0" />
                  <h3 className="font-bold text-gray-900 text-sm">CSV File Viewer</h3>
                  <span className="font-mono text-[11px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded border border-blue-200 font-semibold">
                    {csvModalJob.job_id}
                  </span>
                  <span className="text-[11px] bg-white text-gray-700 px-2 py-0.5 rounded border border-gray-200 font-medium">
                    {csvModalJob.district_name || "All Districts"}
                  </span>
                  {csvModalData && (
                    <span className="font-mono text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 truncate max-w-[280px]" title={csvModalData.filename}>
                      {csvModalData.filename}
                    </span>
                  )}
                </div>
                {csvModalData && (
                  <p className="text-[11px] text-gray-500 mt-1">
                    Showing <strong className="text-gray-800">{filteredCsvRows.length}</strong> of{" "}
                    <strong className="text-gray-800">{csvModalData.rows.length}</strong> rows &middot;{" "}
                    <strong className="text-gray-800">{csvModalData.headers.length}</strong> columns
                    {csvViewMode === "table" && " · Click any cell to inspect full value"}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setCsvModalJob(null)}
                className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100 transition cursor-pointer shrink-0"
                title="Close CSV viewer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Toolbar */}
            <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={csvSearchQuery}
                  onChange={(e) => setCsvSearchQuery(e.target.value)}
                  placeholder="Filter rows by RERA ID, name, address, district..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-gray-300 bg-white p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setCsvViewMode("table")}
                    className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                      csvViewMode === "table"
                        ? "bg-blue-600 text-white"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    Table View
                  </button>
                  <button
                    type="button"
                    onClick={() => setCsvViewMode("raw")}
                    className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                      csvViewMode === "raw"
                        ? "bg-blue-600 text-white"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    Raw CSV
                  </button>
                </div>

                {csvModalData && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(csvModalData.rawText);
                      setCsvCopied(true);
                      setTimeout(() => setCsvCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 rounded-lg transition cursor-pointer"
                  >
                    {csvCopied ? (
                      <>
                        <Check size={12} className="text-emerald-600" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} />
                        <span>Copy CSV</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={exportBusyKey === `modal-csv-${csvModalJob.job_id}`}
                  onClick={() =>
                    handleDownloadExport(
                      `modal-csv-${csvModalJob.job_id}`,
                      `/api/scraper/jobs/${encodeURIComponent(csvModalJob.job_id)}/export?format=csv`,
                      `MahaRERA_${csvModalJob.job_id}_raw_56col.csv`
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition disabled:opacity-50 cursor-pointer"
                >
                  <Download size={12} /> Download CSV
                </button>
                <button
                  type="button"
                  disabled={exportBusyKey === `modal-xlsx-${csvModalJob.job_id}`}
                  onClick={() =>
                    handleDownloadExport(
                      `modal-xlsx-${csvModalJob.job_id}`,
                      `/api/scraper/jobs/${encodeURIComponent(csvModalJob.job_id)}/export?format=excel`,
                      `MahaRERA_${csvModalJob.job_id}_raw_56col.xlsx`
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition disabled:opacity-50 cursor-pointer"
                >
                  <FileSpreadsheet size={12} /> Download Excel
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-auto bg-white">
              {csvModalLoading ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-500 text-xs gap-2">
                  <RefreshCw size={22} className="animate-spin text-blue-600" />
                  <span>Loading CSV file...</span>
                </div>
              ) : csvModalError ? (
                <div className="h-full flex flex-col items-center justify-center text-rose-600 text-xs gap-2 p-6 text-center">
                  <AlertCircle size={22} />
                  <span className="font-semibold">Could not load CSV file</span>
                  <span className="text-gray-500 max-w-md">{csvModalError}</span>
                </div>
              ) : !csvModalData || csvModalData.headers.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 text-xs gap-2 p-6">
                  <FileSpreadsheet size={24} />
                  <span>No CSV rows available for this job yet.</span>
                </div>
              ) : csvViewMode === "raw" ? (
                <pre className="p-4 text-[11px] font-mono text-gray-800 whitespace-pre leading-relaxed">
                  {csvModalData.rawText}
                </pre>
              ) : (
                <table className="min-w-full border-collapse text-left text-[11px]">
                  <thead className="sticky top-0 z-10 bg-gray-100 border-b border-gray-300 shadow-2xs">
                    <tr>
                      <th className="py-2 px-2.5 font-mono text-[10px] font-bold text-gray-500 border-r border-gray-200 bg-gray-100 sticky left-0 z-20">
                        #
                      </th>
                      {csvModalData.headers.map((header, hIdx) => (
                        <th
                          key={hIdx}
                          className="py-2 px-3 font-mono font-semibold text-gray-700 whitespace-nowrap border-r border-gray-200"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredCsvRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={csvModalData.headers.length + 1}
                          className="py-10 text-center text-gray-400 text-xs"
                        >
                          No rows match &quot;{csvSearchQuery}&quot;.
                        </td>
                      </tr>
                    ) : (
                      filteredCsvRows.map(({ row, idx }) => (
                        <tr key={idx} className="hover:bg-blue-50/40">
                          <td className="py-1.5 px-2.5 font-mono text-[10px] text-gray-500 border-r border-gray-200 bg-gray-50 sticky left-0">
                            {idx + 1}
                          </td>
                          {csvModalData.headers.map((header, cIdx) => {
                            const val = row[cIdx] ?? "";
                            const isCellSelected =
                              selectedCsvCell?.rowIdx === idx &&
                              selectedCsvCell?.header === header;
                            return (
                              <td
                                key={cIdx}
                                onClick={() =>
                                  setSelectedCsvCell({ rowIdx: idx, header, value: val })
                                }
                                title={val}
                                className={`py-1.5 px-3 border-r border-gray-100 max-w-[260px] truncate cursor-pointer font-mono ${
                                  isCellSelected
                                    ? "bg-blue-100 text-blue-950 font-semibold"
                                    : "text-gray-800"
                                }`}
                              >
                                {val || <span className="text-gray-300">—</span>}
                              </td>
                            );
                          })}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {/* Selected Cell Full-Value Inspector */}
            {selectedCsvCell && csvViewMode === "table" && (
              <div className="px-4 py-2.5 border-t border-gray-200 bg-blue-50/50 text-xs flex items-start justify-between gap-3 max-h-36 overflow-y-auto">
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-blue-800 uppercase tracking-wide mb-1">
                    Row {selectedCsvCell.rowIdx + 1} &middot; {selectedCsvCell.header}
                  </div>
                  <pre className="text-[11px] font-mono text-gray-800 whitespace-pre-wrap break-words bg-white p-2 rounded border border-blue-200">
                    {selectedCsvCell.value || "(empty)"}
                  </pre>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCsvCell(null)}
                  className="text-gray-400 hover:text-gray-700 p-1 rounded cursor-pointer shrink-0"
                  title="Close cell inspector"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Footer */}
            <div className="p-3 border-t border-gray-200 bg-gray-50 flex justify-end">
              <button
                type="button"
                onClick={() => setCsvModalJob(null)}
                className="px-4 py-1.5 bg-gray-800 text-white font-medium rounded-lg hover:bg-gray-900 text-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* PREVIEW MATCHING PROJECTS MODAL                          */}
      {/* ======================================================== */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/70">
              <div>
                <h3 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                  <Database size={16} className="text-blue-600" /> Database Match Preview
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Projects currently stored that match your active filter criteria
                </p>
              </div>
              <button
                onClick={() => setShowPreviewModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              {previewLoading ? (
                <div className="p-8 text-center text-gray-500 flex flex-col items-center gap-2">
                  <RefreshCw size={20} className="animate-spin text-blue-600" />
                  <span>Scanning local database records...</span>
                </div>
              ) : previewData ? (
                <>
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between">
                    <div>
                      <span className="font-bold text-blue-900 text-sm">
                        {previewData.matching_in_database} Projects Found in Database
                      </span>
                      <p className="text-[11px] text-blue-700 mt-0.5">
                        When scraping starts with Smart Check enabled, any matching project whose website Last Modified date is unchanged will be <strong>skipped</strong>.
                      </p>
                    </div>
                  </div>

                  {previewData.existing_projects.length > 0 ? (
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-gray-50 text-gray-600 uppercase font-semibold text-[10px] border-b border-gray-200">
                          <tr>
                            <th className="p-2.5">RERA ID</th>
                            <th className="p-2.5">Project Name</th>
                            <th className="p-2.5">District</th>
                            <th className="p-2.5">Pincode</th>
                            <th className="p-2.5">Stored Modified</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {previewData.existing_projects.map((rec, i) => (
                            <tr key={i} className="hover:bg-gray-50">
                              <td className="p-2.5 font-mono font-medium text-gray-900">{rec.rera_id}</td>
                              <td className="p-2.5 text-gray-800 font-medium truncate max-w-[160px]">{rec.project_name || "—"}</td>
                              <td className="p-2.5 text-gray-600">{rec.district || "—"}</td>
                              <td className="p-2.5 font-mono text-gray-600">{rec.pincode || "—"}</td>
                              <td className="p-2.5 font-mono text-gray-700 font-semibold">{rec.last_modified || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-6 text-center text-gray-400 bg-gray-50 rounded-lg">
                      No matching records found in database for these filters. All discovered records on MahaRERA will be treated as <strong>NEW</strong>.
                    </div>
                  )}
                </>
              ) : null}
            </div>

            <div className="p-3 border-t border-gray-200 bg-gray-50/70 flex justify-end">
              <button
                onClick={() => setShowPreviewModal(false)}
                className="px-3 py-1.5 bg-white border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-100 text-xs"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* PROJECT EXTRACTION DOSSIER & RAW DATA MODAL              */}
      {/* ======================================================== */}
      {selectedProjectForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-2xs p-4">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 border-b border-gray-200 flex items-start justify-between bg-gradient-to-r from-gray-50 to-blue-50/40">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded border border-blue-200">
                    {selectedProjectForDetail.rera_id}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                    {selectedProjectForDetail.decision_status || selectedProjectForDetail.action || "EXTRACTED"}
                  </span>
                  {selectedProjectForDetail.district && (
                    <span className="text-[10px] font-medium text-gray-600 bg-white px-2 py-0.5 rounded border border-gray-200">
                      📍 {selectedProjectForDetail.district}
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-gray-900 text-base">
                  {selectedProjectForDetail.project_name || "MahaRERA Project"}
                </h3>
                {selectedProjectForDetail.promoter_details && (
                  <p className="text-xs text-gray-500">
                    Promoter: <span className="font-medium text-gray-700">{selectedProjectForDetail.promoter_details}</span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedProjectForDetail(null)}
                className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body - Scrollable */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-xl">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Project Status</span>
                  <span className="font-bold text-gray-800 text-xs">{selectedProjectForDetail.project_status || "Active"}</span>
                </div>
                <div className="p-2.5 bg-blue-50/60 border border-blue-200 rounded-xl">
                  <span className="text-[10px] font-bold text-blue-600 uppercase block">Completion</span>
                  <span className="font-bold text-blue-900 text-xs">
                    {selectedProjectForDetail.proposed_completion_date || "—"}
                  </span>
                </div>
                <div className="p-2.5 bg-emerald-50/60 border border-emerald-200 rounded-xl">
                  <span className="text-[10px] font-bold text-emerald-600 uppercase block">Total Buildings</span>
                  <span className="font-bold text-emerald-900 text-xs">
                    {selectedProjectForDetail.total_buildings || 1}
                  </span>
                </div>
                <div className="p-2.5 bg-purple-50/60 border border-purple-200 rounded-xl">
                  <span className="text-[10px] font-bold text-purple-600 uppercase block">Bank Escrow</span>
                  <span className="font-bold text-purple-900 text-xs truncate block" title={selectedProjectForDetail.bank_name || ""}>
                    {selectedProjectForDetail.bank_name || "—"}
                  </span>
                </div>
              </div>

              {/* Detailed Extraction Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Location & Boundaries Card */}
                <div className="p-3.5 bg-white border border-gray-200 rounded-xl space-y-2">
                  <h4 className="font-bold text-gray-900 text-xs flex items-center gap-1.5 pb-1 border-b border-gray-100">
                    <MapPin size={13} className="text-blue-600" /> Location & Boundaries
                  </h4>
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between"><span className="text-gray-500">District:</span><span className="font-medium text-gray-800">{selectedProjectForDetail.district || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Taluka:</span><span className="font-medium text-gray-800">{selectedProjectForDetail.taluka || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Locality:</span><span className="font-medium text-gray-800">{selectedProjectForDetail.locality || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Pincode:</span><span className="font-mono font-medium text-gray-800">{selectedProjectForDetail.pin_code || "—"}</span></div>
                    {selectedProjectForDetail.raw_data?.boundaries_north && (
                      <div className="pt-1 text-[10px] text-gray-500 border-t border-gray-100">
                        <span>Boundaries: N: {selectedProjectForDetail.raw_data.boundaries_north} | S: {selectedProjectForDetail.raw_data.boundaries_south}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Certificates & Last Modified Dates Card */}
                <div className="p-3.5 bg-white border border-gray-200 rounded-xl space-y-2">
                  <h4 className="font-bold text-gray-900 text-xs flex items-center gap-1.5 pb-1 border-b border-gray-100">
                    <Calendar size={13} className="text-emerald-600" /> Certificates & Modified Dates
                  </h4>
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between"><span className="text-gray-500">Website Last Modified:</span><span className="font-mono font-semibold text-blue-700">{selectedProjectForDetail.website_last_modified || selectedProjectForDetail.last_modified || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Stored DB Last Modified:</span><span className="font-mono text-gray-600">{selectedProjectForDetail.stored_last_modified || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Commencing From:</span><span className="font-mono text-gray-800">{selectedProjectForDetail.raw_data?.commencing_from || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Ending With:</span><span className="font-mono text-gray-800">{selectedProjectForDetail.raw_data?.ending_with || "—"}</span></div>
                  </div>
                </div>
              </div>

              {/* Building & Inventory Details if available */}
              {selectedProjectForDetail.raw_data?.building_details && (
                <div className="p-3.5 bg-gray-50/70 border border-gray-200 rounded-xl space-y-2">
                  <h4 className="font-bold text-gray-900 text-xs flex items-center gap-1.5 pb-1 border-b border-gray-200">
                    <Building size={13} className="text-purple-600" /> Building & Tower Configuration
                  </h4>
                  <pre className="text-[10px] font-mono text-gray-700 overflow-x-auto max-h-32 bg-white p-2.5 rounded-lg border border-gray-200">
                    {JSON.stringify(selectedProjectForDetail.raw_data.building_details, null, 2)}
                  </pre>
                </div>
              )}

              {/* Raw Scraped JSON Viewer */}
              <div className="p-3.5 bg-gray-900 rounded-xl space-y-2 text-gray-200">
                <div className="flex items-center justify-between pb-1 border-b border-gray-800">
                  <span className="font-bold text-xs text-gray-300 font-mono">Full Extracted Scraped JSON Payload</span>
                  <button
                    type="button"
                    onClick={() => {
                      const text = JSON.stringify(selectedProjectForDetail.raw_data || selectedProjectForDetail, null, 2);
                      navigator.clipboard.writeText(text);
                      setCopiedId(selectedProjectForDetail.rera_id);
                      setTimeout(() => setCopiedId(null), 2000);
                    }}
                    className="px-2 py-0.5 text-[10px] font-medium bg-gray-800 hover:bg-gray-700 text-gray-300 rounded border border-gray-700 flex items-center gap-1 transition cursor-pointer"
                  >
                    {copiedId === selectedProjectForDetail.rera_id ? (
                      <>
                        <Check size={11} className="text-emerald-400" />
                        <span className="text-emerald-400 font-bold">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={11} />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="text-[10px] font-mono text-gray-300 overflow-x-auto max-h-40 p-2 bg-gray-950 rounded-lg border border-gray-800 leading-relaxed">
                  {JSON.stringify(selectedProjectForDetail.raw_data || selectedProjectForDetail, null, 2)}
                </pre>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
              <a
                href={`/projects/${selectedProjectForDetail.rera_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition"
              >
                <ExternalLink size={12} /> Open Full Project Dossier
              </a>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const dataStr =
                      "data:text/json;charset=utf-8," +
                      encodeURIComponent(
                        JSON.stringify(selectedProjectForDetail.raw_data || selectedProjectForDetail, null, 2)
                      );
                    const downloadAnchor = document.createElement("a");
                    downloadAnchor.setAttribute("href", dataStr);
                    downloadAnchor.setAttribute("download", `Project_${selectedProjectForDetail.rera_id}.json`);
                    document.body.appendChild(downloadAnchor);
                    downloadAnchor.click();
                    downloadAnchor.remove();
                  }}
                  className="px-3 py-1.5 bg-white border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-100 text-xs flex items-center gap-1 transition cursor-pointer"
                >
                  <Download size={12} /> Export Project JSON
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProjectForDetail(null)}
                  className="px-4 py-1.5 bg-gray-800 text-white font-medium rounded-lg hover:bg-gray-900 text-xs transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
