import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  Bell,
  ChevronDown,
  Fish,
  LayoutDashboard,
  Package,
  Handshake,
  Truck,
  Users,
  Settings,
  LogOut,
  Menu,
  Waves,
  UserRound,
  BarChart3,
  WalletCards,
  ClipboardList,
  MessageSquareText,
} from "lucide-react";
import "./DashboardLayout.css";
import LogoImage from "../components/LogoImage.jsx";
import { useAuth } from "../auth_contax/AuthContax.jsx";
const links = [
  ["Overview", "/app", LayoutDashboard],
  ["Fish listings", "/app/listings", Fish],
  ["Negotiations", "/app/negotiations", Handshake],
  ["Payments", "/app/payments", WalletCards],
  ["Deliveries", "/app/deliveries", Truck],
  ["People & suppliers", "/app/people", Users],
  ["Reports & insights", "/app/reports", BarChart3],
  ["Orders", "/app/orders", ClipboardList],
  ["Contact requests", "/app/contact-requests", MessageSquareText],
];
export default function DashboardLayout({ user: userProp, onLogout: onLogoutProp, onRoleChange }) {
  const nav = useNavigate();
  const auth = useAuth();
  const user = userProp || auth.user || { name: "User", role: "farmer", roleLabel: "Farmer" };
  const onLogout =
    onLogoutProp ||
    (async () => {
      await auth.logout();
      nav("/");
    });
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const supplierRoles = ["farmer", "hatchery", "dam", "contractor"];
  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileMenuOpen]);
  const visibleLinks =
    user.role === "delivery"
      ? links.filter((x) => ["Overview", "Deliveries"].includes(x[0]))
      : ["buyer", "fish-buyer"].includes(user.role)
        ? links.filter((x) =>
            ["Overview", "Payments", "Deliveries", "Orders"].includes(x[0]),
          )
        : supplierRoles.includes(user.role)
        ? links.filter((x) =>
            [
              "Overview",
              "Fish listings",
              "Orders",
              "Negotiations",
              "Payments",
              "Deliveries",
            ].includes(x[0]),
          )
        : user.role === "inventory"
          ? links.filter((x) => !["Reports & insights", "Contact requests"].includes(x[0]))
          : links;
  return (
    <div className="dash-shell">
      <aside className={`dash-sidebar role-${user.role} ${mobileNavOpen ? "mobile-open" : ""}`}>
        <Link className="brand side-brand" to="">
          <span className="brand-mark">
            <LogoImage />
          </span>
          <div className="brand-text">
            Department of Fisheries
           
          </div>
        </Link>
        <div className="workspace-label">{user.role === "delivery" ? "DELIVERY OPERATIONS" : user.role === "district-admin" ? "DISTRICT OFFICE" : user.role === "admin" ? "ADMINISTRATION" : user.role === "inventory" ? "INVENTORY" : user.role === "fish-buyer" || user.role === "buyer" ? "FISH BUYER" : "WORKSPACE"}</div>
        <div className="side-links">
          {visibleLinks.map(([name, path, Icon]) => (
            <NavLink key={path} end={path === "/app"} to={path} onClick={() => setMobileNavOpen(false)}>
              <Icon size={17} />
              {name === "Orders"
                ? ["buyer", "fish-buyer"].includes(user.role)
                  ? "My orders"
                  : supplierRoles.includes(user.role)
                    ? "Customer orders"
                    : "Marketplace orders"
                : name}
              {name === "Negotiations" && <b>3</b>}
            </NavLink>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="help-card">
            <Waves size={18} />
            <b>Keep the chain fresh</b>
            <p>Monitor freshness windows and reduce post-harvest loss.</p>
          </div>
          <button onClick={onLogout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <main className="dash-main">
        <header className={`dash-topbar role-header role-${user.role}`}>
          <div className="crumb">
            <button className="mobile-nav-toggle" type="button" aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen((open) => !open)}>
              <Menu size={19} />
            </button>
            <span>{user.roleLabel || (user.role === "delivery" ? "Delivery Operations" : user.role === "district-admin" ? "District Admin" : user.role === "admin" ? "Technical Panel " : user.role === "inventory" ? "Inventory Manager" : user.role === "fish-buyer" || user.role === "buyer" ? "Fish Buyer" : "Workspace")}</span>
            <b>/</b> Dashboard
          </div>
          <div className="top-actions">
            <span className="live-dot">● Demo environment</span>
            <button className="bell-btn">
              <Bell size={18} />
              <i />
            </button>
            <div className="profile-menu" ref={profileMenuRef}>
              <button
                className="profile-chip"
                type="button"
                aria-label={`Account menu for ${user.name || "user"}`}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                aria-controls="profile-dropdown"
                onClick={() => setProfileMenuOpen((open) => !open)}
              >
                <div className="avatar">{user.name?.[0] || "A"}</div>
                <div>
                  <b>{user.name}</b>
                  <small>
                    {user.roleLabel === user.name
                      ? `${user.roleLabel} account`
                      : user.roleLabel}
                  </small>
                </div>
                <ChevronDown size={14} />
              </button>
              {profileMenuOpen && (
                <div className="profile-dropdown" id="profile-dropdown" role="menu">
                  <div className="profile-dropdown-user">
                    <b>{user.name}</b>
                    {user.roleLabel && <small>{user.roleLabel}</small>}
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onLogout();
                    }}
                  >
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="dash-content">
          <Outlet context={{ user, onRoleChange }} />
        </div>
      </main>
    </div>
  );
}
