import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { History, LayoutDashboard, LogOut, Menu, Plus, Upload } from "lucide-react";
import { useAuth } from "../../context/useAuth";
import BackendStatus from "./BackendStatus";
import BrandMark from "./BrandMark";
import ThemeToggle from "./ThemeToggle";

function pageLabel(pathname: string): string {
  if (pathname === "/" || pathname === "/overview") return "Overview";
  if (pathname === "/history") return "Scan history";
  if (pathname === "/new") return "New scan";
  if (pathname.startsWith("/scans/")) return "Scan details";
  return "Not found";
}

export default function Layout() {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const menuOpen = openOn === pathname;
  const historyActive = pathname === "/history" || pathname.startsWith("/scans/");

  useEffect(() => {
    document.title = `${pageLabel(pathname)} | Sentinel AI`;
  }, [pathname]);

  return (
    <div className="app">
      <div className="layout">
        <aside className={`sidebar${menuOpen ? " open" : ""}`}>
          <Link to="/overview" className="brand">
            <BrandMark />
            <div>
              <div className="brand-name">
                Sentinel<span style={{ color: "var(--muted)" }}>.ai</span>
              </div>
              <div className="brand-sub">Code security</div>
            </div>
          </Link>

          <div>
            <div className="nav-label">Workspace</div>
            <nav className="nav" aria-label="Main">
              <NavLink to="/overview" end className={({ isActive }) => (isActive ? "active" : undefined)}>
                <LayoutDashboard size={16} strokeWidth={1.5} aria-hidden="true" />
                Overview
              </NavLink>
              <NavLink to="/history" className={historyActive ? "active" : undefined}>
                <History size={16} strokeWidth={1.5} aria-hidden="true" />
                Scan history
              </NavLink>
              <NavLink to="/new" className={({ isActive }) => (isActive ? "active" : undefined)}>
                <Upload size={16} strokeWidth={1.5} aria-hidden="true" />
                New scan
              </NavLink>
            </nav>
          </div>

          <div className="side-bottom">
            <BackendStatus />
            {user && (
              <div className="user-card">
                <div className="user-email" title={user.email}>
                  {user.email}
                </div>
                <button type="button" className="user-signout" onClick={logout}>
                  <LogOut size={14} strokeWidth={1.5} aria-hidden="true" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </aside>

        <main>
          <header className="topbar">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                type="button"
                className="icon-btn mobile-menu"
                aria-label="Toggle menu"
                aria-expanded={menuOpen}
                onClick={() => setOpenOn(menuOpen ? null : pathname)}
              >
                <Menu size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <div className="crumb">
                Workspace <span style={{ padding: "0 8px", color: "var(--line-strong)" }}>/</span>{" "}
                <b>{pageLabel(pathname)}</b>
              </div>
            </div>

            <div className="top-actions">
              <ThemeToggle />
              <Link to="/new" className="btn btn-primary">
                <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                New scan
              </Link>
            </div>
          </header>

          <div className="content">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
