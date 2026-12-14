"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Filter, LoaderCircle, RefreshCw } from "lucide-react";

import { PageHeader } from "../../components/layout/PageHeader";
import { FilterSelect } from "../../components/ui/FilterSelect";
import { ErrorState } from "../../components/ui/ErrorState";
import { fetchMapLocations, fetchDistricts, fetchStatusStats } from "../../lib/api";
import { MapLocationsResponse } from "../../types";
import {
  getDistrictPosition,
  normalizeDistrictName,
} from "../../lib/maharashtraDistricts";
import { getStatusColor } from "../../lib/status-colors";

const FullMap = dynamic(
  () => import("../../components/map/FullMaharashtraMap"),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full bg-gray-100 flex items-center justify-center text-xs text-gray-400 animate-pulse">
        Initializing Maharashtra Geospatial Map Layer...
      </div>
    ),
  }
);

export default function InteractiveMapPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtersError, setFiltersError] = useState<string | null>(null);

  const [mapData, setMapData] = useState<MapLocationsResponse>({
    projects: [],
    total_projects: 0,
    matching_projects: 0,
    plotted_projects: 0,
    without_valid_coordinates: 0,
  });
  const [district, setDistrict] = useState("");
  const [status, setStatus] = useState("");
  const [districtOptions, setDistrictOptions] = useState<{ label: string; value: string }[]>([]);
  const [statusOptions, setStatusOptions] = useState<{ label: string; value: string }[]>([]);
  const requestId = useRef(0);
  const projects = Array.isArray(mapData?.projects) ? mapData.projects : [];
  const plottedDistricts = new Set(
    projects
      .filter((project) => getDistrictPosition(project.district))
      .map((project) => normalizeDistrictName(project.district))
  ).size;

  useEffect(() => {
    let active = true;
    Promise.all([fetchDistricts(), fetchStatusStats()])
      .then(([districts, statuses]) => {
        if (!active) return;
        setDistrictOptions(districts.map((d) => ({ label: `${d.district} (${d.count})`, value: d.district })));
        setStatusOptions(statuses.map((s) => ({ label: `${s.status} (${s.count})`, value: s.status })));
      })
      .catch((err: unknown) => {
        if (active) {
          setFiltersError(
            err instanceof Error ? err.message : "Failed to load map filters."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const loadMarkers = useCallback(async () => {
    const activeRequestId = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMapLocations({
        district: district || undefined,
        status: status || undefined,
      });
      if (requestId.current === activeRequestId) {
        setMapData(data);
      }
    } catch (err: unknown) {
      if (requestId.current === activeRequestId) {
        setError(
          err instanceof Error ? err.message : "Failed to load project map locations."
        );
      }
    } finally {
      if (requestId.current === activeRequestId) {
        setLoading(false);
      }
    }
  }, [district, status]);

  useEffect(() => {
    void loadMarkers();
    return () => {
      requestId.current += 1;
    };
  }, [loadMarkers]);

  const pageStats = [
    {
      label: district ? "Total Projects in Selected District" : "Total Projects in Map Scope",
      value: mapData.total_projects,
    },
    { label: "Projects Matching Selected Status", value: mapData.matching_projects },
    { label: "Projects Successfully Plotted", value: mapData.plotted_projects },
    { label: "Projects Without Valid Coordinates", value: mapData.without_valid_coordinates },
  ];

  return (
    <div className="space-y-4 h-[calc(100vh-5rem)] flex flex-col">
      <PageHeader
        title="Interactive Project Map"
        subtitle="Select a district to plot individual projects from their stored coordinates"
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Map" }]}
        action={
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 bg-blue-50 text-blue-700 rounded-md border border-blue-200">
              {district
                ? `${mapData.plotted_projects} Project${mapData.plotted_projects === 1 ? "" : "s"} Plotted`
                : `${plottedDistricts} District${plottedDistricts === 1 ? "" : "s"} Plotted`}
            </span>
            <button
              onClick={loadMarkers}
              className="p-1.5 text-gray-500 hover:text-gray-900 bg-white border border-gray-200 rounded-md transition"
              title="Refresh coordinates"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        }
      />

      {/* Filter Ribbon & Legend */}
      <div className="bg-white rounded-xl border border-gray-200 p-3 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter size={14} className="text-gray-400" />
          <FilterSelect
            value={district}
            onChange={setDistrict}
            options={districtOptions}
            placeholder="All Districts"
            className="w-48 text-xs py-1.5"
          />
          <FilterSelect
            value={status}
            onChange={setStatus}
            options={statusOptions}
            placeholder="All Statuses"
            className="w-40 text-xs py-1.5"
          />
        </div>

        {/* Legend */}
        <div className="flex items-center justify-end gap-x-4 gap-y-2 flex-wrap text-xs text-gray-600">
          {statusOptions.map((option) => (
            <div key={option.value} className="flex items-center gap-1.5">
              <span
                className="h-3 w-3 rounded-full inline-block"
                style={{ backgroundColor: getStatusColor(option.value) }}
              />
              <span>{option.value}</span>
            </div>
          ))}
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-gray-500 inline-block" />
            <span>Mixed Status</span>
          </div>
        </div>
      </div>

      {filtersError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          Failed to load district and status filters: {filtersError}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {pageStats.map((stat) => (
          <div
            key={stat.label}
            className="bg-white rounded-lg border border-gray-200 px-3 py-2 shadow-sm"
          >
            <div className="text-[10px] uppercase font-semibold text-gray-500">
              {stat.label}
            </div>
            <div className="mt-0.5 text-lg font-bold text-gray-900">
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Map View Container */}
      <div className="flex-1 bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm relative min-h-[400px]">
        {error ? (
          <div className="p-8">
            <ErrorState message={error} onRetry={loadMarkers} />
          </div>
        ) : (
          <>
            <FullMap
              projects={projects}
              plotIndividualProjects={Boolean(district)}
            />
            {!loading && mapData.matching_projects === 0 && (
              <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-white/70 p-6 text-center">
                <div>
                  <p className="font-semibold text-gray-800">No projects match these filters.</p>
                  <p className="mt-1 text-xs text-gray-500">Try another district or status.</p>
                </div>
              </div>
            )}
            {!loading && district && mapData.matching_projects > 0 && mapData.plotted_projects === 0 && (
              <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-white/70 p-6 text-center">
                <div>
                  <p className="font-semibold text-gray-800">No matching projects have valid coordinates.</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {mapData.without_valid_coordinates} project(s) were excluded from plotting.
                  </p>
                </div>
              </div>
            )}
            {loading && (
              <div
                role="status"
                aria-live="polite"
                className="absolute right-4 top-4 z-[1000] flex items-center gap-2 rounded-md border border-blue-200 bg-white/95 px-3 py-2 text-xs text-blue-800 shadow"
              >
                <LoaderCircle size={14} className="animate-spin" />
                Updating map…
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

