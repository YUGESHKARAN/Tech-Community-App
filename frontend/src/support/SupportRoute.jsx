import { Navigate, useNavigate } from "react-router-dom";
import SupportComingSoon from "./components/SupportComingSoon";
import SupportWorkspace from "./SupportWorkspace";
import { useSupportMode } from "./supportMode";
import { useEffect } from "react";
import { loadSupportFonts } from "./loadSupportFonts";

function SupportComingSoonPage() {
  const navigate = useNavigate();

  useEffect(() => {
    void loadSupportFonts();
  }, []);

  return (
    <main className="support-surface flex h-[100dvh] flex-col bg-[var(--sc-bg)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-[var(--sc-text)] [color-scheme:dark]">
      <header className="support-mono flex min-h-14 shrink-0 items-center gap-2 border-b border-[var(--sc-border)] px-4 pt-[env(safe-area-inset-top)]">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--sc-ok)]" />
        <h1 className="text-sm font-medium">support ~ bytesbase</h1>
      </header>
      <SupportComingSoon onClose={() => navigate("/home")} closeLabel="Close" />
    </main>
  );
}

// The /support route element for every launch mode. Both the plain route and
// the background-location overlay use it, so they cannot drift apart.
export default function SupportRoute() {
  const mode = useSupportMode();
  if (mode === "off") return <Navigate to="/home" replace />;
  return mode === "live" ? <SupportWorkspace /> : <SupportComingSoonPage />;
}
