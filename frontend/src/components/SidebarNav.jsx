import {
  LayoutDashboard,
  Upload,
  Activity,
  Layers,
  TrafficCone,
  Menu,
  X
} from "lucide-react";

const MAIN_MENU = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard, section: null },
  { id: "upload", label: "Image Upload", icon: Upload, section: "upload" },
  { id: "analysis", label: "Traffic Analysis", icon: Activity, section: "analysis" },
  { id: "density", label: "Density Preview", icon: Layers, section: "density", requiresResults: true }
];

export default function SidebarNav({
  activeTab,
  onSelectNav,
  mobileMenuOpen,
  setMobileMenuOpen,
  hasResults = false
}) {
  return (
    <>
      <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-zinc-900/90 backdrop-blur-md border-b border-zinc-800 sticky top-0 z-40">
        <div className="flex items-center gap-2.5 text-cyan-400">
          <TrafficCone className="w-6 h-6" />
          <span className="font-semibold tracking-tight text-zinc-100">SmartTraffic AI</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-zinc-900/95 backdrop-blur-xl border-r border-zinc-800/80 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-5">
          <div className="flex items-center gap-3 px-2 mb-8">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <TrafficCone className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-base tracking-tight text-white">SmartTraffic</h2>
              <span className="text-[11px] font-medium uppercase tracking-wider text-cyan-400">
                Admin
              </span>
            </div>
          </div>

          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 px-3 mb-2">
            MAIN MENU
          </div>
          <nav className="space-y-1">
            {MAIN_MENU.map((item) => {
              const Icon = item.icon;
              const isDisabled = Boolean(item.requiresResults && !hasResults);
              const isActive = !isDisabled && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => !isDisabled && onSelectNav(item.id, item.section)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isDisabled
                      ? "text-zinc-600 cursor-not-allowed border border-transparent opacity-60"
                      : isActive
                      ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 border border-transparent"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-zinc-800/80">
          <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 p-3.5">
            <p className="text-xs font-medium text-zinc-300">Smart Automated Traffic Management</p>
            <p className="text-[11px] text-zinc-500 mt-1">
              B.Tech Major Project
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}