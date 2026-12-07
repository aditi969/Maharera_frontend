"use client";

import React, { useEffect, useMemo } from "react";
import Link from "next/link";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapProject } from "../../types";
import { getStatusColor } from "../../lib/status-colors";
import {
  DistrictPosition,
  getDistrictPosition,
  normalizeDistrictName,
} from "../../lib/maharashtraDistricts";

const createStatusIcon = (status: string | null | undefined) => {
  const color =
    status?.trim().toLowerCase() === "mixed"
      ? "#6B7280"
      : getStatusColor(status || "unknown");

  const svgIcon = `
    <svg width="24" height="32" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 0C5.373 0 0 5.373 0 12C0 21 12 32 12 32C12 32 24 21 24 12C24 5.373 18.627 0 12 0Z" fill="${color}" stroke="#FFFFFF" stroke-width="1.5"/>
      <circle cx="12" cy="12" r="4.5" fill="#FFFFFF"/>
    </svg>
  `;

  return L.divIcon({
    html: svgIcon,
    className: "custom-leaflet-marker",
    iconSize: [24, 32],
    iconAnchor: [12, 32],
    popupAnchor: [0, -32],
  });
};

interface FullMaharashtraMapProps {
  projects: MapProject[];
  plotIndividualProjects: boolean;
}

interface DistrictMapGroup {
  key: string;
  district: string;
  position: DistrictPosition;
  projects: MapProject[];
}

function hasValidCoordinates(
  project: MapProject
): project is MapProject & { latitude: number; longitude: number } {
  const { latitude, longitude } = project;
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function FitMapBounds({
  groups,
  projects,
  plotIndividualProjects,
}: {
  groups: DistrictMapGroup[];
  projects: (MapProject & { latitude: number; longitude: number })[];
  plotIndividualProjects: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    const positions = plotIndividualProjects
      ? projects.map((project) => [project.latitude, project.longitude] as DistrictPosition)
      : groups.map((group) => group.position);

    if (positions.length === 1) {
      map.setView(positions[0], plotIndividualProjects ? 12 : 9);
    } else if (positions.length > 1) {
      map.fitBounds(
        L.latLngBounds(positions),
        { padding: [28, 28], maxZoom: plotIndividualProjects ? 12 : 8 }
      );
    }
  }, [groups, map, plotIndividualProjects, projects]);

  return null;
}

function getGroupStatus(projects: MapProject[]): string {
  if (!projects.length) return "unknown";
  const statuses = new Set(
    projects.map((project) => (project.project_status || "").trim().toLowerCase() || "unknown")
  );
  return statuses.size === 1 ? projects[0].project_status || "unknown" : "mixed";
}

export default function FullMaharashtraMap({
  projects,
  plotIndividualProjects,
}: FullMaharashtraMapProps) {
  const validProjects = useMemo(
    () => projects.filter(hasValidCoordinates),
    [projects]
  );
  const districtGroups = useMemo(() => {
    const groups = new Map<string, DistrictMapGroup>();
    projects.forEach((project) => {
      const position = getDistrictPosition(project.district);
      const key = normalizeDistrictName(project.district);
      if (!position || !key) return;

      const group = groups.get(key);
      if (group) {
        group.projects.push(project);
      } else {
        groups.set(key, {
          key,
          district: project.district?.trim() || "Unknown district",
          position,
          projects: [project],
        });
      }
    });
    return Array.from(groups.values());
  }, [projects]);

  return (
    <MapContainer
      center={[19.2, 76.2]}
      zoom={6}
      scrollWheelZoom={true}
      style={{ height: "100%", width: "100%" }}
    >
      <FitMapBounds
        groups={districtGroups}
        projects={validProjects}
        plotIndividualProjects={plotIndividualProjects}
      />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {plotIndividualProjects
        ? validProjects.map((project) => (
            <Marker
              key={project.rera_id}
              position={[project.latitude, project.longitude]}
              icon={createStatusIcon(project.project_status)}
            >
              <Popup>
                <div className="p-1 text-xs space-y-1">
                  <Link
                    href={`/projects/${encodeURIComponent(project.rera_id)}`}
                    className="block font-bold text-blue-700 hover:underline text-sm"
                  >
                    {project.project_name || "Unnamed project"}
                  </Link>
                  <p><strong>RERA ID:</strong> {project.registration_number || project.rera_id}</p>
                  <p><strong>District:</strong> {project.district || "Unknown"}</p>
                  <p><strong>Taluka:</strong> {project.taluka || "Unknown"}</p>
                  <p><strong>Status:</strong> {project.project_status || "Unknown"}</p>
                  <p><strong>Latitude:</strong> {project.latitude.toFixed(6)}</p>
                  <p><strong>Longitude:</strong> {project.longitude.toFixed(6)}</p>
                  {project.date_of_registration && (
                    <p><strong>Registered:</strong> {project.date_of_registration}</p>
                  )}
                </div>
              </Popup>
            </Marker>
          ))
        : districtGroups.map((group) => (
            <Marker
              key={group.key}
              position={group.position}
              icon={createStatusIcon(getGroupStatus(group.projects))}
            >
              <Popup>
                <div className="p-1 text-xs space-y-1">
                  <h4 className="font-bold text-gray-900 text-sm leading-snug">
                    {group.district} District
                  </h4>
                  <p className="text-gray-500 text-[11px]">
                    {group.projects.length} matching project{group.projects.length === 1 ? "" : "s"}
                  </p>
                  <div className="max-h-48 overflow-y-auto pt-1 space-y-1">
                    {group.projects.map((project) => (
                      <Link
                        key={project.rera_id}
                        href={`/projects/${encodeURIComponent(project.rera_id)}`}
                        className="block text-[11px] text-blue-700 hover:text-blue-900 hover:underline"
                      >
                        {project.project_name || project.rera_id}
                        <span className="ml-1 text-gray-400">
                          ({project.project_status || "Unknown"})
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
    </MapContainer>
  );
}

