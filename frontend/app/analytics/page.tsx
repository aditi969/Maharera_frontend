"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { BarChart3, Clock } from "lucide-react";

import { PageHeader } from "../../components/layout/PageHeader";
import { ErrorState } from "../../components/ui/ErrorState";
import {
  fetchDistricts,
  fetchStatusStats,
  fetchRegistrationTrend,
  fetchDistrictScrapeTime,
  DistrictScrapeTimeStat,
} from "../../lib/api";
import { DistrictStat, StatusStat, TrendPoint } from "../../types";

function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${rem}s`;
  if (mins > 0) return `${mins}m ${rem}s`;
  return `${rem}s`;
}

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [districts, setDistricts] = useState<DistrictStat[]>([]);
  const [statuses, setStatuses] = useState<StatusStat[]>([]);
  const [yearlyTotalTrend, setYearlyTotalTrend] = useState<TrendPoint[]>([]);
  const [yearlyDistrictTrend, setYearlyDistrictTrend] = useState<TrendPoint[]>([]);
  const [yearlyStatusTrend, setYearlyStatusTrend] = useState<TrendPoint[]>([]);
  const [scrapeTimes, setScrapeTimes] = useState<DistrictScrapeTimeStat[]>([]);
  const [selectedDistrict, setSelectedDistrict] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string | null>(null);

  const loadData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const [dist, st, yearlyAll, times] = await Promise.all([
        fetchDistricts(),
        fetchStatusStats(),
        fetchRegistrationTrend({ granularity: "year" }),
        fetchDistrictScrapeTime(),
      ]);
      setDistricts(dist);
      setStatuses(st);
      setYearlyTotalTrend(yearlyAll);
      setScrapeTimes(times);
    } catch (err: any) {
      setError(err?.message || "Failed to load analytics.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchRegistrationTrend({
      granularity: "year",
      district: selectedDistrict || undefined,
    })
      .then((data) => {
        if (active) setYearlyDistrictTrend(data);
      })
      .catch(() => {
        if (active) setYearlyDistrictTrend([]);
      });
    return () => {
      active = false;
    };
  }, [selectedDistrict]);

  useEffect(() => {
    let active = true;
    fetchRegistrationTrend({
      granularity: "year",
      status: selectedStatus || undefined,
    })
      .then((data) => {
        if (active) setYearlyStatusTrend(data);
      })
      .catch(() => {
        if (active) setYearlyStatusTrend([]);
      });
    return () => {
      active = false;
    };
  }, [selectedStatus]);

  useEffect(() => {
    void loadData();
    const interval = window.setInterval(() => void loadData(false), 30000);
    const refreshOnFocus = () => void loadData(false);
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [loadData]);

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="Analytics" subtitle="Real aggregate intelligence" />
        <ErrorState message={error} onRetry={loadData} />
      </div>
    );
  }

  const totalAll = yearlyTotalTrend.reduce((sum, p) => sum + p.count, 0);
  const totalDistrict = yearlyDistrictTrend.reduce((sum, p) => sum + p.count, 0);
  const totalStatus = yearlyStatusTrend.reduce((sum, p) => sum + p.count, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Market Intelligence"
        subtitle="Interactive yearly registration trends and per-district scraping duration"
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Analytics" }]}
      />

      {/* 1. Full-width Total Yearly Registrations */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <BarChart3 size={18} className="text-blue-600" /> Total Yearly Registrations (All Data)
            </h2>
            <p className="text-xs text-gray-500">
              Click any year bar to highlight it across the charts ({totalAll} total projects)
            </p>
          </div>
          {selectedYear && (
            <button
              onClick={() => setSelectedYear(null)}
              className="text-xs px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition"
            >
              Year: {selectedYear} (Clear)
            </button>
          )}
        </div>
        <div className="h-72">
          {loading ? (
            <div className="h-full flex items-center justify-center text-xs text-gray-400">Loading...</div>
          ) : yearlyTotalTrend.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-gray-400">No yearly data available</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearlyTotalTrend} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: "#6B7280" }} />
                <YAxis tick={{ fontSize: 12, fill: "#6B7280" }} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: "#F3F4F6" }}
                  contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#E5E7EB" }}
                  formatter={(v: any) => [`${v} projects`, "Total"]}
                />
                <Bar
                  dataKey="count"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={56}
                  className="cursor-pointer"
                  onClick={(data: any) => {
                    const yr = data?.period ? String(data.period) : null;
                    setSelectedYear((prev) => (prev === yr ? null : yr));
                  }}
                >
                  {yearlyTotalTrend.map((entry) => (
                    <Cell
                      key={entry.period}
                      fill={selectedYear && selectedYear !== entry.period ? "#93C5FD" : "#2563EB"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 2. District Yearly & Status Yearly (Expanded 2-column grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* District Yearly Chart */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-gray-900">District Yearly Trend</h2>
              <p className="text-xs text-gray-500">
                {selectedDistrict || "All Districts"} · {totalDistrict} projects
              </p>
            </div>
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">All Districts</option>
              {districts.map((d) => (
                <option key={d.district} value={d.district}>
                  {d.district} ({d.count})
                </option>
              ))}
            </select>
          </div>
          <div className="h-72">
            {yearlyDistrictTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">No yearly data for selection</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yearlyDistrictTrend} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                  <XAxis dataKey="period" tick={{ fontSize: 12, fill: "#6B7280" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#6B7280" }} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: "#F3F4F6" }}
                    contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#E5E7EB" }}
                    formatter={(v: any) => [`${v} projects`, selectedDistrict || "All Districts"]}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {yearlyDistrictTrend.map((entry) => (
                      <Cell
                        key={entry.period}
                        fill={selectedYear && selectedYear !== entry.period ? "#99F6E4" : "#0D9488"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Project Status Yearly Chart */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-gray-900">Project Status Yearly Trend</h2>
              <p className="text-xs text-gray-500">
                {selectedStatus || "All Statuses"} · {totalStatus} projects
              </p>
            </div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="">All Statuses</option>
              {statuses.map((s) => (
                <option key={s.status} value={s.status}>
                  {s.status} ({s.count})
                </option>
              ))}
            </select>
          </div>
          <div className="h-72">
            {yearlyStatusTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">No yearly data for selection</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yearlyStatusTrend} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                  <XAxis dataKey="period" tick={{ fontSize: 12, fill: "#6B7280" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#6B7280" }} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: "#F3F4F6" }}
                    contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#E5E7EB" }}
                    formatter={(v: any) => [`${v} projects`, selectedStatus || "All Statuses"]}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {yearlyStatusTrend.map((entry) => (
                      <Cell
                        key={entry.period}
                        fill={selectedYear && selectedYear !== entry.period ? "#DDD6FE" : "#7C3AED"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* 3. District Scraping Duration Analytics */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
            <Clock size={18} className="text-amber-600" /> District Scraping Duration
          </h2>
          <p className="text-xs text-gray-500">
            Total time spent scraping each district across recorded jobs (hover bars for job & per-project timing)
          </p>
        </div>
        {scrapeTimes.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-xs text-gray-400">
            No completed job duration data recorded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scrapeTimes} margin={{ top: 10, right: 16, left: -8, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                  <XAxis
                    dataKey="district"
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                    height={55}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    label={{ value: "Minutes", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#6B7280" } }}
                  />
                  <Tooltip
                    cursor={{ fill: "#F3F4F6" }}
                    contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#E5E7EB" }}
                    formatter={(_v: any, _name: any, props: any) => {
                      const p = props?.payload as DistrictScrapeTimeStat;
                      return [
                        `${formatDuration(p.total_seconds)} (${p.jobs_count} jobs, ${p.projects_extracted} projects)`,
                        "Duration",
                      ];
                    }}
                  />
                  <Bar dataKey="total_minutes" fill="#D97706" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto border border-gray-100 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-600 uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">District</th>
                    <th className="py-2.5 px-3 text-right">Total Time</th>
                    <th className="py-2.5 px-3 text-right">Jobs</th>
                    <th className="py-2.5 px-3 text-right">Extracted</th>
                    <th className="py-2.5 px-3 text-right">Avg / Project</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {scrapeTimes.map((row) => (
                    <tr key={row.district} className="hover:bg-gray-50/80">
                      <td className="py-2 px-3 font-medium text-gray-900">{row.district}</td>
                      <td className="py-2 px-3 text-right font-mono text-amber-700 font-semibold">
                        {formatDuration(row.total_seconds)}
                      </td>
                      <td className="py-2 px-3 text-right text-gray-600">{row.jobs_count}</td>
                      <td className="py-2 px-3 text-right text-gray-600">{row.projects_extracted}</td>
                      <td className="py-2 px-3 text-right font-mono text-gray-500">
                        {row.avg_seconds_per_project !== null ? `${row.avg_seconds_per_project}s` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
