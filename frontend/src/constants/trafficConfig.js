export const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const ROADS = [
  { key: "road1", label: "Road 1", zone: "North Corridor" },
  { key: "road2", label: "Road 2", zone: "East Corridor" },
  { key: "road3", label: "Road 3", zone: "South Corridor" },
  { key: "road4", label: "Road 4", zone: "West Corridor" },
  { key: "road5", label: "Road 5", zone: "Flyover Link" }
];

export const DENSITY_STYLES = {
  LOW: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  MEDIUM: "bg-amber-500/10 text-amber-400 border-amber-500/25",
  HIGH: "bg-orange-500/10 text-orange-400 border-orange-500/25",
  "VERY HIGH": "bg-rose-500/10 text-rose-400 border-rose-500/25"
};