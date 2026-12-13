import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useState } from "react";
import { ArrowDownToLine, Boxes, ChevronLeft, CircleUserRound, LayoutDashboard, LogOut, Menu, UsersRound, Wallet } from "lucide-react";
import { useAuth } from "../auth/AuthContext.jsx";
import { DEMO_MODE } from "../config/demo.js";

const ownerLinks = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/app/carts", label: "Cart inventory", icon: Boxes },
  { to: "/app/customers", label: "Customers", icon: UsersRound },
  { to: "/app/payments", label: "Payments", icon: Wallet },
];

export default function WorkspaceLayout() {
  const { user, signOut } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const links = user.role === "owner" ? ownerLinks : [
    { to: "/app", label: user.role === "customer" ? "My rentals" : "My route", icon: LayoutDashboard, end: true },
    { to: "/app/payments", label: user.role === "customer" ? "Receipts" : "Collections", icon: Wallet },
  ];

  async function logout() {
    const result = await signOut();
    navigate(result.serverLogoutConfirmed ? "/" : "/login", {
      state: { logoutFailed: !result.serverLogoutConfirmed },
    });
  }

  return (
    <div className={`workspace ${collapsed ? "sidebar-collapsed" : ""}`}>
      {mobileOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <span className="brand-mark">V</span>
          {!collapsed && <span className="brand-name">vandi<span>rent</span></span>}
          <button className="collapse-button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}><ChevronLeft size={17} /></button>
        </div>
        <div className="workspace-label">{!collapsed && "WORKSPACE"}</div>
        <nav className="side-nav" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} title={collapsed ? label : undefined} onClick={() => setMobileOpen(false)} className={({ isActive }) => `side-link ${isActive ? "side-link-active" : ""}`}>
              <Icon size={19} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-support"><div className="support-orb">✳</div>{!collapsed && <div><strong>Need a hand?</strong><p>We’re here to help.</p></div>}</div>
          {!DEMO_MODE && <button className="side-link logout-link" onClick={logout} title={collapsed ? "Sign out" : undefined}><LogOut size={18} /><span>Sign out</span></button>}
        </div>
      </aside>
      <main className="workspace-main">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <div className="topbar-crumb">Workspace <span>/</span> <strong>{user.role === "owner" ? "Management" : user.role}</strong></div>
          <div className="topbar-user">
            <div className="user-copy"><strong>{user.name}</strong><span>{user.role}</span></div>
            <span className="avatar"><CircleUserRound size={20} /></span>
          </div>
        </header>
        <div className="workspace-content"><Outlet /></div>
      </main>
    </div>
  );
}
