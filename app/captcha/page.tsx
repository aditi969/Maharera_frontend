"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { CardSkeleton, TableSkeleton } from "@/components/ui/LoadingSkeleton";
import { fetchCaptchaHealth, testCaptchaOcr } from "@/lib/api";
import { CaptchaHealthData, CaptchaJobBreakdown } from "@/types";
import {
  ScanEye,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Clock,
  Zap,
  Check,
  XCircle,
  FileSearch,
  Layers,
  Terminal,
  ChevronDown,
  ChevronRight,
  BarChart3,
  AlertTriangle,
} from "lucide-react";

export default function CaptchaHealthPage() {
  const [captchaHealth, setCaptchaHealth] = useState<CaptchaHealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [checking, setChecking] = useState(false);
  const [testingOcr, setTestingOcr] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [attemptFilter, setAttemptFilter] = useState<"all" | "correct" | "incorrect">("all");

  const loadData = async (runTest = false) => {
    try {
      setChecking(true);
      setError(null);
      const res = await fetchCaptchaHealth(runTest);
      setCaptchaHealth(res);
      setLastChecked(new Date());
    } catch (err: any) {
      setError(err?.message || "Failed to communicate with CAPTCHA health service.");
    } finally {
      setLoading(false);
      setChecking(false);
    }
  };

  const handleTestOcr = async () => {
    try {
      setTestingOcr(true);
      const res = await testCaptchaOcr();
      if (captchaHealth) {
        setCaptchaHealth({
          ...captchaHealth,
          self_test: res,
        });
      }
    } catch (err: any) {
      console.error("OCR self-test failed:", err);
    } finally {
      setTestingOcr(false);
    }
  };

  useEffect(() => {
    loadData(true);
    const interval = setInterval(() => loadData(false), 15000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !captchaHealth) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="CAPTCHA Solver Health & Metrics"
          subtitle="Real-time diagnostics of OpenCV image filters, Tesseract neural OCR engine, and live solving telemetry."
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <TableSkeleton rows={5} />
      </div>
    );
  }

  const isHealthy = captchaHealth?.status === "healthy";
  const metrics = captchaHealth?.metrics;
  const engine = captchaHealth?.engine;
  const selfTest = captchaHealth?.self_test;

  return (
    <div className="space-y-6">
      <PageHeader
        title="CAPTCHA Solver Health & Metrics"
        subtitle="Real-time diagnostics of OpenCV image filters, Tesseract neural OCR engine, and live solving telemetry."
        action={
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadData(true)}
              disabled={checking}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 text-xs font-medium text-gray-700 rounded-lg hover:bg-gray-50 transition-colors shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
              Refresh Metrics
            </button>
            <button
              onClick={handleTestOcr}
              disabled={testingOcr}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-teal-600 text-white text-xs font-medium rounded-lg hover:bg-teal-700 transition-colors shadow-sm disabled:opacity-50"
            >
              <Zap className={`w-3.5 h-3.5 ${testingOcr ? "animate-spin" : ""}`} />
              {testingOcr ? "Executing OCR..." : "Run Live OCR Diagnostics"}
            </button>
          </div>
        }
      />

      {/* Main Status Banner */}
      <div
        className={`p-5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
          isHealthy
            ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
            : captchaHealth?.status === "degraded"
            ? "bg-amber-50/70 border-amber-200 text-amber-900"
            : "bg-red-50/70 border-red-200 text-red-900"
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center ${
              isHealthy
                ? "bg-emerald-100 text-emerald-700"
                : captchaHealth?.status === "degraded"
                ? "bg-amber-100 text-amber-700"
                : "bg-red-100 text-red-700"
            }`}
          >
            {isHealthy ? (
              <CheckCircle2 className="w-6 h-6" />
            ) : (
              <AlertCircle className="w-6 h-6" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold">
                {isHealthy
                  ? "CAPTCHA OCR Solver Operational"
                  : captchaHealth?.status === "degraded"
                  ? "Degraded OCR Engine Fallback"
                  : "CAPTCHA Subsystem Offline"}
              </h2>
              <span className="text-[11px] font-mono font-semibold bg-white/80 px-2 py-0.5 rounded-full border border-gray-200 text-gray-700">
                {captchaHealth?.status_label}
              </span>
            </div>
            <p className="text-xs text-gray-600 mt-0.5">
              {isHealthy
                ? "OpenCV multi-pass image pre-processor and Tesseract neural OCR engine are verified and ready for MahaRERA scraping."
                : error || "Solver pipeline encountered an issue. Check Tesseract installation on system PATH."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono text-gray-600">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <span>
              Checked: {lastChecked ? lastChecked.toLocaleTimeString() : "Just now"}
            </span>
          </div>
          {selfTest?.latency_ms !== undefined && (
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-gray-200">
              <Zap className="w-3.5 h-3.5 text-teal-600" />
              <span className="font-semibold text-gray-800">{selfTest.latency_ms} ms</span>
            </div>
          )}
        </div>
      </div>

      {/* Engine Architecture & Diagnostics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Tesseract OCR Card */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                  <ScanEye className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-gray-900 text-sm">Tesseract OCR</h3>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  engine?.tesseract.installed
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                {engine?.tesseract.installed ? "ACTIVE" : "MISSING"}
              </span>
            </div>
            <p className="text-lg font-mono font-bold text-gray-900">
              {engine?.tesseract.version || "Not Detected"}
            </p>
            <p className="text-xs text-gray-500 mt-1 truncate" title={engine?.tesseract.path || ""}>
              Path: {engine?.tesseract.path || "Tesseract binary not found"}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100 text-xs text-gray-500 space-y-1">
            <div className="flex justify-between">
              <span>Engine Mode</span>
              <span className="font-mono text-gray-800">OEM 3 (Neural LSTM)</span>
            </div>
            <div className="flex justify-between">
              <span>Page Segmentation</span>
              <span className="font-mono text-gray-800">PSM 7 (Single Line)</span>
            </div>
            <div className="flex justify-between">
              <span>Character Filter</span>
              <span className="font-mono text-gray-800">[A-Z0-9] 6-char</span>
            </div>
          </div>
        </div>

        {/* OpenCV Card */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                  <Layers className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-gray-900 text-sm">OpenCV Filters</h3>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  engine?.opencv.installed
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-amber-50 text-amber-700 border border-amber-200"
                }`}
              >
                {engine?.opencv.installed ? "ACTIVE" : "PIL FALLBACK"}
              </span>
            </div>
            <p className="text-lg font-mono font-bold text-gray-900">
              v{engine?.opencv.version || "N/A"}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Multi-pass noise removal, scaling (fx=3.5), & contrast enhancement
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100 text-xs text-gray-500 space-y-1">
            <div className="flex justify-between">
              <span>CLAHE Enhancement</span>
              <span className="text-emerald-600 font-semibold">clipLimit=2.5 (8x8)</span>
            </div>
            <div className="flex justify-between">
              <span>Binarization Passes</span>
              <span className="font-mono text-gray-800">Otsu + Adaptive C</span>
            </div>
            <div className="flex justify-between">
              <span>Candidate Sorter</span>
              <span className="font-mono text-gray-800">Length penalty scoring</span>
            </div>
          </div>
        </div>

        {/* Synthetic OCR Self-Test Card */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-teal-50 text-teal-600 rounded-lg">
                  <Zap className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-gray-900 text-sm">Live OCR Test</h3>
              </div>
              {selfTest ? (
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    selfTest.passed
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                  }`}
                >
                  {selfTest.passed ? <Check className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  {selfTest.passed ? "PASSED" : "FAILED"}
                </span>
              ) : (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                  READY
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-lg font-mono font-bold text-gray-900">
                {selfTest?.latency_ms !== undefined ? `${selfTest.latency_ms} ms` : "Standby"}
              </p>
              <span className="text-xs text-gray-500">end-to-end latency</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {selfTest?.test_recognized ? (
                <>
                  Recognized: <span className="font-mono font-bold text-gray-900">"{selfTest.test_recognized}"</span> (Expected: "{selfTest.test_expected}")
                </>
              ) : (
                "Click 'Run Live OCR Diagnostics' to test synthetic captcha."
              )}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
            <span className="text-gray-500">Synthetic Target</span>
            <span className="font-mono text-gray-800">Dynamic In-Memory</span>
          </div>
        </div>
      </div>

      {/* Operational Metrics Cards */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-3">
          <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
            CAPTCHA Engine Operational Metrics (Deduplicated Across All Jobs)
          </h3>
          <span className="text-[11px] text-gray-500">
            1× canonical telemetry • OCR Accuracy = Accepted ÷ Total Attempts • Solve Rate = Accepted ÷ (Accepted + Blocked)
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <span className="text-[11px] font-medium text-gray-500 block mb-1">OCR Accuracy (%)</span>
            <span className="text-2xl font-bold text-teal-600">
              {metrics?.ocr_accuracy_percent !== undefined ? `${metrics.ocr_accuracy_percent}%` : "100%"}
            </span>
            <span className="text-[10px] text-gray-400 block mt-1">
              {metrics?.total_accepted ?? 0} correct of {metrics?.total_attempts ?? 0} OCR guesses
            </span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <span className="text-[11px] font-medium text-gray-500 block mb-1">Session Solve Rate</span>
            <span className="text-2xl font-bold text-emerald-600">
              {metrics?.solve_rate_percent !== undefined ? `${metrics.solve_rate_percent}%` : "100%"}
            </span>
            <span className="text-[10px] text-gray-400 block mt-1">
              Accepted ({metrics?.total_accepted ?? 0}) vs Blocked ({metrics?.total_blocked ?? 0})
            </span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <span className="text-[11px] font-medium text-gray-500 block mb-1">Total OCR Attempts</span>
            <span className="text-2xl font-bold text-gray-900">
              {metrics?.total_attempts ?? 0}
            </span>
            <span className="text-[10px] text-gray-400 block mt-1">
              Unique OCR submissions across jobs
            </span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <span className="text-[11px] font-medium text-gray-500 block mb-1">Accepted (Correct)</span>
            <span className="text-2xl font-bold text-emerald-700">
              {metrics?.total_accepted ?? 0}
            </span>
            <span className="text-[10px] text-gray-400 block mt-1">
              Verified on MahaRERA ({metrics?.first_try_solves ?? 0} on 1st try)
            </span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <span className="text-[11px] font-medium text-gray-500 block mb-1">Retries Used (Invalid)</span>
            <span className="text-2xl font-bold text-amber-600">
              {metrics?.total_retries ?? metrics?.total_rejected ?? 0}
            </span>
            <span className="text-[10px] text-gray-400 block mt-1">
              Rejected guesses auto-retried
            </span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <span className="text-[11px] font-medium text-gray-500 block mb-1">First-Try Solves</span>
            <span className="text-2xl font-bold text-cyan-600">
              {metrics?.first_try_solves ?? 0}
            </span>
            <span className="text-[10px] text-gray-400 block mt-1">
              Solved cleanly with 0 retries
            </span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <span className="text-[11px] font-medium text-gray-500 block mb-1">Canvas Refreshes</span>
            <span className="text-2xl font-bold text-blue-600">
              {metrics?.total_refreshes ?? 0}
            </span>
            <span className="text-[10px] text-gray-400 block mt-1">
              Page reloads after round retries
            </span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <span className="text-[11px] font-medium text-gray-500 block mb-1">Avg Tries / Solve</span>
            <span className="text-2xl font-bold text-indigo-600">
              {metrics?.avg_attempts_per_solve ?? 1.0}
            </span>
            <span className="text-[10px] text-gray-400 block mt-1">
              Attempts needed per accepted CAPTCHA
            </span>
          </div>
        </div>
      </div>

      {/* Per-Job CAPTCHA Retry, Accuracy & Verification Analysis */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-teal-600" />
            <div>
              <h3 className="font-semibold text-gray-900 text-sm">
                Per-Job CAPTCHA Retry, Accuracy & Verification Analysis
              </h3>
              <p className="text-[11px] text-gray-500">
                Inspect how many retries each scraping job used, its OCR accuracy %, and whether CAPTCHA solving succeeded. Click any job row to audit individual OCR guesses.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-gray-500 shrink-0">
            {metrics?.job_breakdown?.length ?? 0} Jobs Tracked
          </span>
        </div>

        {metrics?.job_breakdown && metrics.job_breakdown.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Job / District</th>
                  <th className="py-3 px-3 text-right">Extracted</th>
                  <th className="py-3 px-3 text-right">OCR Attempts</th>
                  <th className="py-3 px-3 text-right">Correct (1st Try)</th>
                  <th className="py-3 px-3 text-right">Retries Used</th>
                  <th className="py-3 px-3 text-right">Refreshes</th>
                  <th className="py-3 px-4">OCR Accuracy %</th>
                  <th className="py-3 px-3 text-right">Solve Rate</th>
                  <th className="py-3 px-4">Correct / Verdict</th>
                  <th className="py-3 px-3 text-center">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {metrics.job_breakdown.map((job: CaptchaJobBreakdown) => {
                  const isExpanded = expandedJobId === job.job_id;
                  const filteredAttempts = (job.attempts || []).filter((att) => {
                    if (attemptFilter === "correct") return att.is_correct === true;
                    if (attemptFilter === "incorrect") return att.is_correct === false;
                    return true;
                  });
                  const accuracy = job.ocr_accuracy_percent;

                  return (
                    <React.Fragment key={job.job_id}>
                      <tr
                        onClick={() => {
                          setExpandedJobId(isExpanded ? null : job.job_id);
                          setAttemptFilter("all");
                        }}
                        className={`cursor-pointer transition-colors ${
                          isExpanded ? "bg-teal-50/40" : "hover:bg-gray-50"
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-teal-600 shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                            )}
                            <div>
                              <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                                <span>{job.district_name}</span>
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                                  {job.job_id}
                                </span>
                              </div>
                              <div className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-2">
                                <span>
                                  Pages {job.start_page ?? "?"}–{job.end_page ?? "?"}
                                </span>
                                <span>•</span>
                                <span className="font-mono">{job.job_status}</span>
                                {job.started_at && (
                                  <>
                                    <span>•</span>
                                    <span>{new Date(job.started_at).toLocaleString()}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-gray-800">
                          {job.projects_extracted}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-gray-900">
                          {job.total_attempts}
                        </td>
                        <td className="py-3 px-3 text-right font-mono">
                          <span className="font-semibold text-emerald-700">{job.total_accepted}</span>
                          {job.total_accepted > 0 && (
                            <span className="text-[10px] text-gray-400 block">
                              {job.first_try_solves} 1st-try
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full font-semibold ${
                              job.retries_used === 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {job.retries_used}
                          </span>
                          {job.avg_attempts_per_solve !== null && job.avg_attempts_per_solve !== undefined && (
                            <span className="text-[10px] text-gray-400 block mt-0.5">
                              {job.avg_attempts_per_solve} tries/solve
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono">
                          <span
                            className={
                              job.total_refreshes > 0
                                ? "font-semibold text-blue-600"
                                : "text-gray-400"
                            }
                          >
                            {job.total_refreshes}
                          </span>
                        </td>
                        <td className="py-3 px-4 min-w-[140px]">
                          {accuracy !== null && accuracy !== undefined ? (
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <span
                                  className={`font-mono font-bold ${
                                    accuracy >= 75
                                      ? "text-emerald-700"
                                      : accuracy >= 50
                                      ? "text-teal-700"
                                      : "text-amber-700"
                                  }`}
                                >
                                  {accuracy}%
                                </span>
                                <span className="text-[10px] text-gray-400 font-mono">
                                  {job.total_accepted}/{job.total_attempts}
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    accuracy >= 75
                                      ? "bg-emerald-500"
                                      : accuracy >= 50
                                      ? "bg-teal-500"
                                      : "bg-amber-500"
                                  }`}
                                  style={{ width: `${Math.min(100, Math.max(0, accuracy))}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="text-gray-400 font-mono">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold">
                          {job.solve_rate_percent !== null && job.solve_rate_percent !== undefined ? (
                            <span
                              className={
                                job.solve_rate_percent === 100
                                  ? "text-emerald-600"
                                  : "text-amber-600"
                              }
                            >
                              {job.solve_rate_percent}%
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {job.verification_status === "VERIFIED_FIRST_TRY" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {job.verification_label}
                            </span>
                          ) : job.verification_status === "VERIFIED_WITH_RETRIES" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {job.verification_label}
                            </span>
                          ) : job.verification_status === "PARTIAL_BLOCKED" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {job.verification_label}
                            </span>
                          ) : job.verification_status === "NO_CAPTCHA_NEEDED" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium bg-gray-100 text-gray-600">
                              {job.verification_label}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                              <XCircle className="w-3.5 h-3.5" />
                              {job.verification_label}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedJobId(isExpanded ? null : job.job_id);
                              setAttemptFilter("all");
                            }}
                            className="px-2 py-1 text-[11px] font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded border border-teal-200 transition-colors"
                          >
                            {isExpanded ? "Hide" : `View (${job.attempts?.length ?? 0})`}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-gray-50/70">
                          <td colSpan={10} className="p-4 border-t border-gray-200">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                              <div className="text-xs font-semibold text-gray-800">
                                OCR Attempt-by-Attempt Verification for{" "}
                                <span className="font-mono text-teal-700">{job.job_id}</span> ({job.district_name})
                              </div>
                              <div className="flex items-center gap-1.5">
                                {(["all", "correct", "incorrect"] as const).map((tab) => (
                                  <button
                                    key={tab}
                                    type="button"
                                    onClick={() => setAttemptFilter(tab)}
                                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                                      attemptFilter === tab
                                        ? "bg-gray-900 text-white"
                                        : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-100"
                                    }`}
                                  >
                                    {tab === "all"
                                      ? `All (${job.attempts?.length ?? 0})`
                                      : tab === "correct"
                                      ? `Correct (${job.total_accepted})`
                                      : `Incorrect / Retry (${job.total_rejected})`}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {filteredAttempts.length > 0 ? (
                              <div className="max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
                                {filteredAttempts.map((att, idx) => (
                                  <div
                                    key={att.id}
                                    className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-gray-50"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <span className="text-[11px] font-mono text-gray-400 w-7">
                                        #{filteredAttempts.length - idx}
                                      </span>
                                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200 tracking-wider">
                                        {att.ocr_text || "—"}
                                      </span>
                                      <span className="text-[11px] font-mono text-gray-500">
                                        Attempt {att.attempt_no ?? "?"}
                                      </span>
                                      {att.is_retry && (
                                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                                          RETRY
                                        </span>
                                      )}
                                      <span className="text-[10px] font-mono text-gray-400">
                                        {att.thread}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <span className="text-[11px] font-mono text-gray-400">
                                        {att.timestamp ? new Date(att.timestamp).toLocaleTimeString() : "—"}
                                      </span>
                                      {att.is_correct === true ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                          <Check className="w-3 h-3" />
                                          Correct
                                        </span>
                                      ) : att.is_correct === false ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                                          <XCircle className="w-3 h-3" />
                                          {att.verdict || "Incorrect"}
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-600">
                                          {att.verdict || "Unresolved"}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-gray-500 italic">
                                No matching CAPTCHA attempts recorded for this filter.
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-gray-500">
            No scraping jobs recorded yet. Launch a job from{" "}
            <a href="/scraper" className="text-blue-600 hover:underline">
              Scraper Control
            </a>{" "}
            to analyze per-job CAPTCHA retries and accuracy.
          </div>
        )}
      </div>

      {/* Solver Lifecycle & How It Works */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <h3 className="text-xs font-semibold text-gray-900 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Terminal className="w-4 h-4 text-blue-600" />
          MahaRERA CAPTCHA Solver Architecture & Lifecycle
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
            <span className="font-semibold text-gray-900 block mb-1">1. Canvas Capture</span>
            <p className="text-gray-600">
              Captures <code className="bg-gray-200 px-1 py-0.5 rounded text-[11px]">#captcahCanvas</code> directly via <code className="bg-gray-200 px-1 py-0.5 rounded text-[11px]">toDataURL('image/png')</code> in JavaScript with element screenshot fallback.
            </p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
            <span className="font-semibold text-gray-900 block mb-1">2. OpenCV Pre-Processing</span>
            <p className="text-gray-600">
              Adds border padding, applies 3.5x cubic interpolation, CLAHE (clip=2.5), Otsu binarization, and adaptive Gaussian thresholding.
            </p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
            <span className="font-semibold text-gray-900 block mb-1">3. Tesseract Neural OCR</span>
            <p className="text-gray-600">
              Executes LSTM engine with single-line PSM 7 and strict alphanumeric whitelist <code className="bg-gray-200 px-1 py-0.5 rounded text-[11px]">[A-Z0-9]</code>.
            </p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg border border-gray-100">
            <span className="font-semibold text-gray-900 block mb-1">4. Auto-Retry & Recovery</span>
            <p className="text-gray-600">
              Detects "Invalid Captcha" modal, automatically dismisses popup, retries up to 3 OCR attempts per round, and refreshes the canvas on round failure.
            </p>
          </div>
        </div>
      </div>

      {/* Recent CAPTCHA Activity Feed */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSearch className="w-4 h-4 text-gray-600" />
            <h3 className="font-semibold text-gray-900 text-sm">Recent CAPTCHA Activity Logs</h3>
          </div>
          <span className="text-xs text-gray-500 font-mono">
            Source: PostgreSQL <code className="bg-gray-100 px-1 py-0.5 rounded">scrape_logs</code>
          </span>
        </div>

        {metrics?.recent_events && metrics.recent_events.length > 0 ? (
          <div className="divide-y divide-gray-100 text-xs font-mono">
            {metrics.recent_events.map((ev) => (
              <div key={ev.id} className="p-3 flex items-center justify-between gap-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3 truncate">
                  <span className="text-gray-400 text-[11px] shrink-0">
                    {ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString() : "—"}
                  </span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                      ev.message.includes("✅")
                        ? "bg-emerald-100 text-emerald-800"
                        : ev.message.includes("❌")
                        ? "bg-amber-100 text-amber-800"
                        : ev.message.includes("🚫")
                        ? "bg-red-100 text-red-800"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {ev.level}
                  </span>
                  <span className="text-gray-800 truncate">{ev.message}</span>
                </div>
                <span className="text-[11px] text-gray-400 shrink-0 font-mono">
                  Job: {ev.job_id.slice(0, 8)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-gray-500">
            <ScanEye className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="font-medium text-gray-700">No CAPTCHA logs recorded yet.</p>
            <p className="text-gray-400 mt-0.5">
              Launch a scrape job from <a href="/scraper" className="text-blue-600 hover:underline">Scraper Control</a> to see live solver telemetry.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
