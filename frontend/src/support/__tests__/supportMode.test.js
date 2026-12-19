import { afterEach, describe, expect, it, vi } from "vitest";
import { getRealRole, getSupportMode } from "../supportMode";
import { storeItem } from "../../utils/encode";

const setEnv = ({ mode, url = "http://localhost:8001", roles } = {}) => {
  vi.stubEnv("VITE_SUPPORT_MODE", mode ?? "");
  vi.stubEnv("VITE_SUPPORT_API_URL", url);
  vi.stubEnv("VITE_SUPPORT_LIVE_ROLES", roles ?? "");
};

afterEach(() => {
  localStorage.clear();
  vi.stubEnv("VITE_SUPPORT_MODE", "live");
  vi.stubEnv("VITE_SUPPORT_API_URL", "http://localhost:8001");
  vi.stubEnv("VITE_SUPPORT_LIVE_ROLES", "");
});

describe("getSupportMode", () => {
  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["invalid", "public"],
    ["off", "off"],
  ])("is off when the mode is %s", (_name, mode) => {
    setEnv({ mode, roles: "student" });
    expect(getSupportMode("student")).toBe("off");
  });

  it("accepts the mode in any case with surrounding spaces", () => {
    setEnv({ mode: "  LIVE " });
    expect(getSupportMode("student")).toBe("live");
  });

  it("is live in live mode and ignores the roles list", () => {
    setEnv({ mode: "live", roles: "admin" });
    expect(getSupportMode("student")).toBe("live");
    expect(getSupportMode(null)).toBe("live");
  });

  it("falls back to coming_soon in live mode when the API URL is missing", () => {
    setEnv({ mode: "live", url: "   " });
    expect(getSupportMode("admin")).toBe("coming_soon");
  });

  it("is coming_soon for roles outside the list", () => {
    setEnv({ mode: "coming_soon", roles: "admin" });
    expect(getSupportMode("student")).toBe("coming_soon");
    expect(getSupportMode(null)).toBe("coming_soon");
  });

  it("is coming_soon with an empty roles list", () => {
    setEnv({ mode: "coming_soon", roles: " , ," });
    expect(getSupportMode("admin")).toBe("coming_soon");
  });

  it("is live in coming_soon mode for a listed role, ignoring case and whitespace", () => {
    setEnv({ mode: "coming_soon", roles: " Admin , student " });
    expect(getSupportMode("ADMIN")).toBe("live");
    expect(getSupportMode(" student ")).toBe("live");
  });

  it("stays coming_soon for a listed role when the API URL is missing", () => {
    setEnv({ mode: "coming_soon", url: "", roles: "admin" });
    expect(getSupportMode("admin")).toBe("coming_soon");
  });
});

describe("getRealRole", () => {
  it("returns the stored role when not impersonating", () => {
    storeItem("role", "student");
    expect(getRealRole()).toBe("student");
  });

  it("returns the director's own role, not the impersonated tenant role", () => {
    storeItem("role", "admin");
    storeItem("impersonation_meta", JSON.stringify({ tenantId: "t-1" }));
    storeItem("director_original_storage", JSON.stringify({ role: "super_director" }));
    expect(getRealRole()).toBe("super_director");
  });

  it("returns null when the backup is unreadable", () => {
    storeItem("role", "admin");
    storeItem("impersonation_meta", JSON.stringify({ tenantId: "t-1" }));
    expect(getRealRole()).toBeNull();
  });
});
