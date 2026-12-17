import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

window.HTMLElement.prototype.scrollIntoView = function scrollIntoView() {};
window.HTMLElement.prototype.scrollTo = function scrollTo() {};

// Existing widget tests exercise the live widget; launch-flag tests stub their own values.
vi.stubEnv("VITE_SUPPORT_MODE", "live");
vi.stubEnv("VITE_SUPPORT_API_URL", "http://localhost:8001");
