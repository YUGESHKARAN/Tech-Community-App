import { Navigate, useNavigate } from "react-router-dom";
import SupportComingSoon from "./components/SupportComingSoon";
import SupportWorkspace from "./SupportWorkspace";
import { useSupportMode } from "./supportMode";

function SupportComingSoonPage() {
  const navigate = useNavigate();

  return (
    <main className="support-surface flex h-[100dvh] flex-col bg-[#0c0a17] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-slate-100 [color-scheme:dark]">
      <header className="flex min-h-14 shrink-0 items-center border-b border-white/[0.08] px-4 pt-[env(safe-area-inset-top)]">
        <h1 className="text-base font-semibold">Support</h1>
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
