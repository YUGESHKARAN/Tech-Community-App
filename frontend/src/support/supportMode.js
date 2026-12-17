import { useMemo } from "react";
import { useAuth } from "../AuthContext";
import { getItem } from "../utils/encode";

export const SUPPORT_MODES = ["off", "coming_soon", "live"];

// Same keys as hooks/director/Useimpersonation.js. They are repeated here so
// this module does not import the shared axios instance.
const IMPERSONATION_META = "impersonation_meta";
const ORIGINAL_STORAGE_KEY = "director_original_storage";

const clean = (value) => (typeof value === "string" ? value.trim() : "");

const readMode = () => {
  const mode = clean(import.meta.env.VITE_SUPPORT_MODE).toLowerCase();
  return SUPPORT_MODES.includes(mode) ? mode : "off";
};

export const getLiveRoles = () =>
  clean(import.meta.env.VITE_SUPPORT_LIVE_ROLES)
    .split(",")
    .map((role) => role.trim().toLowerCase())
    .filter(Boolean);

export const hasSupportApiUrl = () => Boolean(clean(import.meta.env.VITE_SUPPORT_API_URL));

// While a director impersonates a tenant, the stored "role" is overwritten with
// the tenant's role, so the director's own role is read from the backup instead.
export const getRealRole = () => {
  try {
    if (getItem(IMPERSONATION_META)) {
      const original = JSON.parse(getItem(ORIGINAL_STORAGE_KEY) || "{}");
      return typeof original.role === "string" ? original.role : null;
    }
  } catch {
    return null;
  }
  return getItem("role");
};

export const getSupportMode = (role) => {
  const mode = readMode();
  if (mode === "off") return "off";
  if (!hasSupportApiUrl()) return "coming_soon";
  if (mode === "live") return "live";
  const normalizedRole = clean(role).toLowerCase();
  return normalizedRole && getLiveRoles().includes(normalizedRole) ? "live" : "coming_soon";
};

export const useSupportMode = () => {
  const { isAuthenticated } = useAuth();
  return useMemo(
    () => getSupportMode(isAuthenticated ? getRealRole() : null),
    [isAuthenticated],
  );
};
