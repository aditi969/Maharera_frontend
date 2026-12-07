"use client";

import React, { useEffect, useMemo } from "react";
import Link from "next/link";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapProject } from "../../types";
import {
  DistrictPosition,
  getDistrictPosition,
  normalizeDistrictName,
} from "../../lib/maharashtraDistricts";

const createStatusIcon = (status: string | null | undefined) => {
  const s = (status || "").toLowerCase();
  let color = "#2563EB";
  if (s === "mixed") {
    color = "#6B7280";
  } else if (s.includes("completed")) {
    color = "#16A34A"; // Green (Completed)
  } else if (s.includes("lapsed")) {
    color = "#D97706"; // Amber (Lapsed)
  } else if (s.includes("de-registered") || s.includes("revoked")) {
    color = "#DC2626"; // Red (De-registered)
  }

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
}

interface DistrictMapGroup {
  key: string;
  district: string;
  position: DistrictPosition;
  projects: MapProject[];
}

function FitDistrictBounds({ groups }: { groups: DistrictMapGroup[] }) {
  const map = useMap();

  useEffect(() => {
    if (groups.length === 1) {
      map.setView(groups[0].position, 9);
    } else if (groups.length > 1) {
      map.fitBounds(
        L.latLngBounds(groups.map((group) => group.position)),
        { padding: [28, 28], maxZoom: 8 }
      );
    }
  }, [groups, map]);

  return null;
}

function getGroupStatus(projects: MapProject[]): string {
  if (!projects.length) return "";
  const category = (value?: string | null) => {
    const status = (value || "").toLowerCase();
    if (status.includes("completed")) return "completed";
    if (status.includes("lapsed")) return "lapsed";
    if (status.includes("de-registered") || status.includes("revoked")) return "revoked";
    return "active";
  };
  const categories = new Set(projects.map((project) => category(project.project_status)));
  return categories.size === 1 ? projects[0].project_status || "" : "mixed";
}

export default function FullMaharashtraMap({ projects }: FullMaharashtraMapProps) {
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
      <FitDistrictBounds groups={districtGroups} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {districtGroups.map((group) => (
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
                    href={`/projects/${project.rera_id}`}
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

