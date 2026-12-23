import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Spinner } from "react-bootstrap";
import {
  FaArrowRight,
  FaBoxOpen,
  FaCalendarAlt,
  FaChartLine,
  FaCheckCircle,
  FaClock,
  FaFish,
  FaGlobe,
  FaRedoAlt,
  FaRupeeSign,
  FaShoppingBag,
  FaTruck,
  FaUsers,
  FaWarehouse,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";

import "../assets/css/adminleftnav.css";
import "../css/AdminDashboard.css";
import AdminHeader from "./AdminHeader";
import AdminLeftNav from "./AdminLeftNav";
import { apiGet } from "../api";
import { useAuth } from "../auth_contax/AuthContax.jsx";

const RESOURCES = [
  { key: "farmers", label: "Farmer records", url: "fisheries/farmers/", singleRecord: false },
  { key: "stockFarmers", label: "Farmer fish stock", url: "farmers-fish-stock/", singleRecord: false },
  { key: "fishListings", label: "Fish listings", url: "fish-listings/", singleRecord: false },
  { key: "homepageStats", label: "Homepage statistics", url: "homepage-statistics/", singleRecord: true },
  { key: "fishPrices", label: "Fish prices", url: "fish-prices/", singleRecord: false },
  { key: "fishSpecies", label: "Fish species", url: "fish-species/", singleRecord: false },
  { key: "vehicles", label: "Vehicle details", url: "vehicle-details/", singleRecord: true },
  { key: "inventoryOrders", label: "Inventory orders", url: "fish-orders/", singleRecord: false },
  { key: "marketOrders", label: "Market orders", url: "customer-orders/", singleRecord: false },
];

const emptyDashboard = () =>
  Object.fromEntries(RESOURCES.map(({ key }) => [key, []]));

const initialResourceStates = () =>
  Object.fromEntries(RESOURCES.map(({ key }) => [key, "loading"]));

const extractRows = (response, resource) => {
  const payload = response?.data;
  const inner = payload?.data;

  if (payload?.status === false || inner?.status === false) {
    throw new Error(
      payload?.message || inner?.message || `Unable to load ${resource.label.toLowerCase()}.`,
    );
  }

  const candidates = [
    inner?.data,
    inner?.results,
    inner,
    payload?.results,
    payload,
  ];
  const rows = candidates.find(Array.isArray);
  if (rows) return rows;

  if (
    resource.singleRecord &&
    inner &&
    typeof inner === "object" &&
    Object.keys(inner).some((key) => !["status", "message", "count"].includes(key))
  ) {
    return [inner];
  }

  throw new Error(`${resource.label} response did not contain a record list.`);
};

const errorText = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.detail ||
  error?.message ||
  "Request failed.";

const numberValue = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const formatCount = (value) => Number(value || 0).toLocaleString("en-IN");

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(numberValue(value));

const formatDate = (value, includeTime = false) => {
  if (!value) return "Date not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
};

const normalizedStatus = (value) =>
  String(value || "pending")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const statusVariant = (value) => {
  const status = normalizedStatus(value);
  if (["delivered", "completed", "active", "available"].includes(status)) return "success";
  if (["dispatched", "in_transit", "reached"].includes(status)) return "info";
  if (["cancelled", "canceled", "rejected", "failed", "inactive"].includes(status)) return "danger";
  return "warning";
};

const getInventoryGroups = (rows) => {
  const groups = new Map();
  rows.forEach((row) => {
    const key = String(row.batch_no || `order-${row.id}`);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  });
  return [...groups.entries()].map(([batchNo, items]) => ({
    batchNo,
    items,
    date: items
      .map((item) => item.order_date || item.created_at)
      .filter(Boolean)
      .sort()
      .slice(-1)[0],
    total: items.reduce((sum, item) => sum + numberValue(item.total_amount), 0),
    fish: [...new Set(items.map((item) => item.fish_name).filter(Boolean))].join(", "),
    farmer: [...new Set(items.map((item) => item.farmer_name).filter(Boolean))].join(", "),
    status: items.find((item) => item.delivery_status)?.delivery_status || items[0]?.status,
  }));
};

function MetricCard({ title, value, note, icon: Icon, loading, unavailable, onClick }) {
  return (
    <button
      type="button"
      className="admin-overview-metric"
      onClick={onClick}
      aria-label={`${title}: ${loading ? "loading" : value}. ${note}`}
    >
      <span className="admin-overview-metric-icon"><Icon aria-hidden="true" /></span>
      <span className="admin-overview-metric-label">{title}</span>
      <strong className="admin-overview-metric-value">
        {loading ? <Spinner animation="border" size="sm" /> : unavailable ? "—" : value}
      </strong>
      <span className="admin-overview-metric-note">{note}</span>
      <span className="admin-overview-metric-link">View details <FaArrowRight aria-hidden="true" /></span>
    </button>
  );
}

function PanelHeading({ eyebrow, title, action, onAction }) {
  return (
    <div className="admin-overview-panel-heading">
      <div>
        <span>{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {action && (
        <button type="button" className="admin-overview-text-link" onClick={onAction}>
          {action} <FaArrowRight aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function StatusBadge({ value }) {
  const label = String(value || "pending").replace(/[_-]+/g, " ");
  return <Badge bg={statusVariant(value)} className="admin-overview-status">{label}</Badge>;
}

const AdminDashBoard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const roleTheme = user?.role === "district-admin" ? "district" : "admin";
  const roleLabel = user?.role === "district-admin" ? "District Admin" : "Technical Panel";

  const [dashboard, setDashboard] = useState(emptyDashboard);
  const [resourceStates, setResourceStates] = useState(initialResourceStates);
  const [resourceErrors, setResourceErrors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setResourceErrors([]);

    const requests = RESOURCES.map(async (resource) => {
      try {
        const response = await apiGet(resource.url, { withCredentials: true });
        const rows = extractRows(response, resource);
        setDashboard((current) => ({ ...current, [resource.key]: rows }));
        setResourceStates((current) => ({ ...current, [resource.key]: "success" }));
        setLastUpdated(new Date());
      } catch (error) {
        const message = `${resource.label}: ${errorText(error)}`;
        setResourceStates((current) => ({ ...current, [resource.key]: "error" }));
        setResourceErrors((current) => [
          ...current.filter((item) => item.key !== resource.key),
          { key: resource.key, message },
        ]);
      }
    });

    await Promise.all(requests);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const resize = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
      setIsTablet(width >= 768 && width < 1024);
      setSidebarOpen(width >= 1024);
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  const toggleSidebar = () => setSidebarOpen((open) => !open);
  const isUnavailable = (key) => resourceStates[key] === "error" && !dashboard[key].length;

  const inventoryGroups = useMemo(
    () => getInventoryGroups(dashboard.inventoryOrders),
    [dashboard.inventoryOrders],
  );
  const stockEntries = useMemo(
    () =>
      dashboard.stockFarmers.flatMap((farmer) => {
        if (Array.isArray(farmer.fish_stock)) {
          return farmer.fish_stock.map((stock) => ({
            ...stock,
            farmer_name: stock.farmer_name || farmer.farmer_name,
          }));
        }
        return farmer.fish_name || farmer.fish_quan != null ? [farmer] : [];
      }),
    [dashboard.stockFarmers],
  );

  const marketStats = useMemo(() => {
    const stats = { pending: 0, inTransit: 0, delivered: 0, value: 0 };
    dashboard.marketOrders.forEach((order) => {
      const status = normalizedStatus(order.delivery_status || order.order_status || order.status);
      if (["delivered", "completed"].includes(status)) stats.delivered += 1;
      else if (["dispatched", "in_transit", "reached"].includes(status)) stats.inTransit += 1;
      else if (["pending", "ordered"].includes(status)) stats.pending += 1;
      stats.value += numberValue(order.total_amount);
    });
    return stats;
  }, [dashboard.marketOrders]);

  const stockBreakdown = useMemo(() => {
    const totals = new Map();
    stockEntries.forEach((entry) => {
      const name = entry.fish_name || "Other fish";
      const weight = numberValue(entry.fish_weight ?? entry.weight_received);
      totals.set(name, (totals.get(name) || 0) + weight);
    });
    return [...totals.entries()]
      .map(([name, weight]) => ({ name, weight }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 4);
  }, [stockEntries]);

  const recentMarketOrders = useMemo(
    () =>
      [...dashboard.marketOrders]
        .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
        .slice(0, 5),
    [dashboard.marketOrders],
  );
  const recentInventoryOrders = useMemo(
    () =>
      [...inventoryGroups]
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
        .slice(0, 5),
    [inventoryGroups],
  );

  const homepageStats = dashboard.homepageStats.find((item) => item.is_active !== false) ||
    dashboard.homepageStats[0];
  const activeListings = dashboard.fishListings.filter(
    (item) => item.is_active !== false && !["inactive", "unavailable"].includes(normalizedStatus(item.status)),
  ).length;
  const activeVehicles = dashboard.vehicles.filter((item) => item.is_active !== false).length;
  const activeFarmers = dashboard.farmers.filter(
    (item) => !item.status || ["active", "approved"].includes(normalizedStatus(item.status)),
  ).length;
  const speciesCount = new Set(
    dashboard.fishSpecies.map((item) => item.fish_name || item.name).filter(Boolean),
  ).size || dashboard.fishSpecies.length;
  const marketOrderTotal = dashboard.marketOrders.length;
  const inventoryPurchaseTotal = inventoryGroups.reduce((sum, group) => sum + group.total, 0);
  const stockWeight = stockEntries.reduce(
    (sum, entry) => sum + numberValue(entry.fish_weight ?? entry.weight_received),
    0,
  );
  const orderStatusTotal = marketStats.pending + marketStats.inTransit + marketStats.delivered;
  const marketStatusBars = [
    { key: "pending", label: "Awaiting dispatch", value: marketStats.pending, className: "pending" },
    { key: "transit", label: "In transit", value: marketStats.inTransit, className: "transit" },
    { key: "delivered", label: "Delivered", value: marketStats.delivered, className: "delivered" },
  ];

  const metricCards = [
    {
      title: "Farmers",
      value: formatCount(dashboard.farmers.length),
      note: `${formatCount(activeFarmers)} active / approved`,
      icon: FaUsers,
      resource: "farmers",
      path: "/FarmerDetails",
    },
    {
      title: "Fish listings",
      value: formatCount(dashboard.fishListings.length),
      note: `${formatCount(activeListings)} currently available`,
      icon: FaFish,
      resource: "fishListings",
      path: "/AddFishListing",
    },
    {
      title: "Market orders",
      value: formatCount(marketOrderTotal),
      note: `${formatMoney(marketStats.value)} order value`,
      icon: FaShoppingBag,
      resource: "marketOrders",
      path: "/AdminMarketOrderHistory",
    },
    {
      title: "Inventory orders",
      value: formatCount(inventoryGroups.length),
      note: `${formatMoney(inventoryPurchaseTotal)} purchase value`,
      icon: FaBoxOpen,
      resource: "inventoryOrders",
      path: "/AdminInventoryOrderHistory",
    },
    {
      title: "Farmer stock entries",
      value: formatCount(stockEntries.length),
      note: `${stockWeight.toLocaleString("en-IN", { maximumFractionDigits: 2 })} kg recorded`,
      icon: FaWarehouse,
      resource: "stockFarmers",
      path: "/FarmerFishStock",
    },
    {
      title: "Delivery vehicles",
      value: formatCount(dashboard.vehicles.length),
      note: `${formatCount(activeVehicles)} active`,
      icon: FaTruck,
      resource: "vehicles",
      path: "/VehicleRegistration",
    },
    {
      title: "Fish species",
      value: formatCount(speciesCount),
      note: "Registered species",
      icon: FaFish,
      resource: "fishSpecies",
      path: "/FishPrices",
    },
    {
      title: "Fish price records",
      value: formatCount(dashboard.fishPrices.length),
      note: "Configured prices",
      icon: FaRupeeSign,
      resource: "fishPrices",
      path: "/FishPrices",
    },
    {
      title: "Published homepage stats",
      value: formatCount(dashboard.homepageStats.length),
      note: "Portal content records",
      icon: FaGlobe,
      resource: "homepageStats",
      path: "/HomeDetails",
    },
  ];

  return (
    <div className="dashboard-container admin-overview-page">
      <AdminLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
        roleTheme={roleTheme}
        roleLabel={roleLabel}
      />

      <div className="main-content">
        <AdminHeader
          toggleSidebar={toggleSidebar}
          roleTheme={roleTheme}
          roleLabel={roleLabel}
        />

        <main className="dashboard-scroll-content admin-overview-scroll">
          <div className="admin-overview-content">
            <section className="admin-overview-hero">
              <div className="admin-overview-hero-copy">
                <span className="admin-overview-kicker"><FaChartLine /> FISHERIES OPERATIONS</span>
                <h1>Operations overview</h1>
                <p>One clear view of farmers, marketplace activity, inventory, and delivery operations.</p>
                <div className="admin-overview-live">
                  <span className={`admin-overview-live-dot ${loading ? "is-loading" : ""}`} />
                  {loading
                    ? "Connecting to live data"
                    : lastUpdated
                      ? `Data updated ${formatDate(lastUpdated, true)}`
                      : "No data connection"}
                </div>
              </div>
              <div className="admin-overview-hero-action">
                <span><FaCalendarAlt /> {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}</span>
                <Button
                  className="admin-overview-refresh"
                  onClick={() => loadDashboard(true)}
                  disabled={loading || refreshing}
                >
                  {refreshing ? <Spinner size="sm" animation="border" /> : <FaRedoAlt />}
                  {refreshing ? "Updating" : loading ? "Loading" : "Refresh data"}
                </Button>
              </div>
              <div className="admin-overview-hero-mark" aria-hidden="true"><FaFish /></div>
            </section>

            {resourceErrors.length > 0 && (
              <Alert variant="warning" className="admin-overview-alert" role="alert">
                <strong>Some dashboard information could not be loaded.</strong>
                <ul>
                  {resourceErrors.map(({ key, message }) => <li key={key}>{message}</li>)}
                </ul>
              </Alert>
            )}

            <section className="admin-overview-metrics" aria-label="Fisheries overview metrics">
              {metricCards.map((card) => (
                <MetricCard
                  key={card.title}
                  {...card}
                  loading={resourceStates[card.resource] === "loading"}
                  unavailable={isUnavailable(card.resource)}
                  onClick={() => navigate(card.path)}
                />
              ))}
            </section>

            <section className="admin-overview-insights">
              <article className="admin-overview-panel admin-overview-order-health">
                <PanelHeading eyebrow="CUSTOMER ORDERS" title="Delivery progress" />
                <div className="admin-overview-order-total">
                  <div><strong>{resourceStates.marketOrders === "loading" ? "—" : formatCount(marketOrderTotal)}</strong><span>market orders tracked</span></div>
                  <span className="admin-overview-order-total-icon"><FaShoppingBag /></span>
                </div>
                <div className="admin-overview-bars">
                  {marketStatusBars.map((bar) => (
                    <div className="admin-overview-bar-row" key={bar.key}>
                      <div className="admin-overview-bar-label">
                      <span>{bar.label}</span><strong>{resourceStates.marketOrders === "loading" ? "—" : formatCount(bar.value)}</strong>
                      </div>
                      <div className="admin-overview-bar-track">
                        <span
                          className={`admin-overview-bar-fill ${bar.className}`}
                          style={{ width: `${orderStatusTotal ? (bar.value / orderStatusTotal) * 100 : 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" className="admin-overview-panel-link" onClick={() => navigate("/AdminMarketOrderHistory")}>
                  Open market orders <FaArrowRight />
                </button>
              </article>

              <article className="admin-overview-panel admin-overview-stock-panel">
                <PanelHeading eyebrow="FARMER INVENTORY" title="Stock by fish" action="View stock" onAction={() => navigate("/FarmerFishStock")} />
                <div className="admin-overview-stock-summary">
                  <div><strong>{resourceStates.stockFarmers === "loading" ? "—" : `${stockWeight.toLocaleString("en-IN", { maximumFractionDigits: 2 })} kg`}</strong><span>documented weight</span></div>
                  <span className="admin-overview-stock-icon"><FaFish /></span>
                </div>
                {resourceStates.stockFarmers === "loading" ? (
                  <div className="admin-overview-loading-inline"><Spinner animation="border" size="sm" /> Reading stock records</div>
                ) : stockBreakdown.length ? (
                  <div className="admin-overview-fish-breakdown">
                    {stockBreakdown.map((fish) => {
                      const maxWeight = stockBreakdown[0]?.weight || 1;
                      return (
                        <div className="admin-overview-fish-row" key={fish.name}>
                          <div><span>{fish.name}</span><strong>{fish.weight.toLocaleString("en-IN", { maximumFractionDigits: 2 })} kg</strong></div>
                          <div className="admin-overview-bar-track">
                            <span className="admin-overview-bar-fill stock" style={{ width: `${Math.max(3, (fish.weight / maxWeight) * 100)}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : isUnavailable("stockFarmers") ? (
                  <p className="admin-overview-empty">Stock data is unavailable right now.</p>
                ) : (
                  <p className="admin-overview-empty">No fish stock records have been added yet.</p>
                )}
              </article>
            </section>

            <section className="admin-overview-recent">
              <article className="admin-overview-panel">
                <PanelHeading eyebrow="CUSTOMER ACTIVITY" title="Recent market orders" action="All market orders" onAction={() => navigate("/AdminMarketOrderHistory")} />
                {resourceStates.marketOrders === "loading" ? (
                  <div className="admin-overview-table-loading"><Spinner animation="border" size="sm" /> Loading marketplace activity</div>
                ) : recentMarketOrders.length ? (
                  <div className="admin-overview-recent-list">
                    {recentMarketOrders.map((order) => {
                      const items = Array.isArray(order.order_items) ? order.order_items : [];
                      const itemLabel = items.map((item) => item.fish_name).filter(Boolean).slice(0, 2).join(", ");
                      return (
                        <button
                          type="button"
                          className="admin-overview-recent-row"
                          key={order.id ?? order.order_id}
                          onClick={() => navigate("/AdminMarketOrderHistory")}
                        >
                          <span className="admin-overview-recent-icon"><FaShoppingBag /></span>
                          <span className="admin-overview-recent-main">
                            <strong>{order.order_id || `Order #${order.id}`}</strong>
                            <small>{itemLabel || "Fish order"} · {order.buyer || "Buyer unavailable"}</small>
                          </span>
                          <span className="admin-overview-recent-meta">
                            <strong>{formatMoney(order.total_amount)}</strong>
                            <small>{formatDate(order.created_at)}</small>
                          </span>
                          <StatusBadge value={order.delivery_status || order.order_status || order.status} />
                        </button>
                      );
                    })}
                  </div>
                ) : isUnavailable("marketOrders") ? (
                  <p className="admin-overview-empty">Market order data is unavailable right now.</p>
                ) : (
                  <p className="admin-overview-empty">No market orders have been placed yet.</p>
                )}
              </article>

              <article className="admin-overview-panel">
                <PanelHeading eyebrow="INVENTORY ACTIVITY" title="Recent inventory orders" action="All inventory orders" onAction={() => navigate("/AdminInventoryOrderHistory")} />
                {resourceStates.inventoryOrders === "loading" ? (
                  <div className="admin-overview-table-loading"><Spinner animation="border" size="sm" /> Loading inventory activity</div>
                ) : recentInventoryOrders.length ? (
                  <div className="admin-overview-recent-list">
                    {recentInventoryOrders.map((order) => (
                      <button
                        type="button"
                        className="admin-overview-recent-row"
                        key={order.batchNo}
                        onClick={() => navigate("/AdminInventoryOrderHistory")}
                      >
                        <span className="admin-overview-recent-icon inventory"><FaWarehouse /></span>
                        <span className="admin-overview-recent-main">
                          <strong>{order.batchNo}</strong>
                          <small>{order.fish || "Fish purchase"} · {order.farmer || "Farmer unavailable"}</small>
                        </span>
                        <span className="admin-overview-recent-meta">
                          <strong>{formatMoney(order.total)}</strong>
                          <small>{formatDate(order.date)}</small>
                        </span>
                        <StatusBadge value={order.status} />
                      </button>
                    ))}
                  </div>
                ) : isUnavailable("inventoryOrders") ? (
                  <p className="admin-overview-empty">Inventory order data is unavailable right now.</p>
                ) : (
                  <p className="admin-overview-empty">No inventory orders have been recorded yet.</p>
                )}
              </article>
            </section>

            <section className="admin-overview-footer-grid">
              <article className="admin-overview-portal-card">
                <span className="admin-overview-portal-icon"><FaGlobe /></span>
                <div>
                  <span className="admin-overview-kicker">PUBLIC PORTAL SNAPSHOT</span>
                  <h2>Homepage figures</h2>
                  {resourceStates.homepageStats === "loading" ? (
                    <div className="admin-overview-loading-inline"><Spinner animation="border" size="sm" /> Loading portal figures</div>
                  ) : homepageStats ? (
                    <div className="admin-overview-portal-metrics">
                      <span><strong>{formatCount(homepageStats.fish_listings)}</strong>fish listings</span>
                      <span><strong>{formatCount(homepageStats.farmers_partners)}</strong>farmer partners</span>
                      <span><strong>{formatCount(homepageStats.species_represented)}</strong>species represented</span>
                      <span><strong>{numberValue(homepageStats.listed_fish_stock_kg).toLocaleString("en-IN", { maximumFractionDigits: 2 })} kg</strong>listed stock</span>
                    </div>
                  ) : (
                    <p>{isUnavailable("homepageStats") ? "Homepage statistics are unavailable." : "No homepage figures configured."}</p>
                  )}
                  <button type="button" className="admin-overview-text-link" onClick={() => navigate("/HomeDetails")}>
                    Manage homepage figures <FaArrowRight />
                  </button>
                </div>
              </article>

              <article className="admin-overview-quick-links">
                <span className="admin-overview-kicker">QUICK ACCESS</span>
                <h2>Administration</h2>
                <div>
                  <button type="button" onClick={() => navigate("/FishPrices")}><FaRupeeSign /> Fish prices</button>
                  <button type="button" onClick={() => navigate("/VehicleRegistration")}><FaTruck /> Delivery fleet</button>
                  <button type="button" onClick={() => navigate("/AddFishListing")}><FaFish /> Manage listings</button>
                  <button type="button" onClick={() => navigate("/AdminInventoryOrderHistory")}><FaWarehouse /> Inventory orders</button>
                </div>
              </article>
            </section>

            {!loading && !resourceErrors.length && (
              <div className="admin-overview-success-note">
                <FaCheckCircle /> All dashboard data sources are up to date.
              </div>
            )}
            {resourceErrors.length > 0 && (
              <div className="admin-overview-warning-note">
                <FaClock /> Some panels may show the last successfully loaded values.
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminDashBoard;
