import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Form, Modal, Spinner } from "react-bootstrap";
import {
  FaCalendarAlt,
  FaEye,
  FaFish,
  FaRedoAlt,
  FaSearch,
  FaTruck,
} from "react-icons/fa";
import { apiGet } from "../api";
import "../assets/css/adminleftnav.css";
import AdminHeader from "./AdminHeader";
import AdminLeftNav from "./AdminLeftNav";
import "./AdminInventoryOrderHistory.css";

const ORDER_URL = "fish-orders/";
const NOT_AVAILABLE = "Not available";

const numberValue = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(numberValue(value));

const formatDate = (value, includeTime = false) => {
  if (!value) return NOT_AVAILABLE;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
};

const displayValue = (value) =>
  value === null || value === undefined || value === "" ? NOT_AVAILABLE : value;

const statusClass = (value) => {
  const status = String(value || "pending").toLowerCase();
  if (["delivered", "completed"].includes(status)) return "success";
  if (["dispatched", "in_transit", "reached"].includes(status)) return "info";
  if (["cancelled", "canceled", "rejected", "failed"].includes(status)) return "danger";
  return "warning";
};

const getRows = (response) => {
  const payload = response?.data;
  if (payload?.status === false) {
    throw new Error(payload.message || "Unable to fetch inventory orders.");
  }
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload)) return payload;
  throw new Error("The inventory orders response did not contain an order list.");
};

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.detail ||
  error?.message ||
  "Unable to load inventory orders.";

const detailFields = (order) => [
  ["Order / batch", order.batch_no || `Order #${order.id}`],
  ["Order record ID", order.id],
  ["Stock record ID", order.stock_id],
  ["Farmer", order.farmer_name],
  ["Farmer ID", order.far_id],
  ["Fish", order.fish_name],
  ["Fish type", order.fish_type],
  ["Block", order.block],
  ["District", order.district],
  ["Quantity received", order.quantity_received],
  ["Weight received (kg)", order.weight_received],
  ["Purchase rate / kg", order.purchase_rate_per_kg],
  ["Total amount", order.total_amount == null ? null : formatMoney(order.total_amount)],
  ["Order status", order.status],
  ["Purchase date", formatDate(order.purchase_date)],
  ["Order date", formatDate(order.order_date)],
  ["Remarks", order.remarks],
  ["Created by", order.created_by],
  ["Updated by", order.updated_by],
  ["Created at", formatDate(order.created_at, true)],
  ["Updated at", formatDate(order.updated_at, true)],
];

const deliveryFields = (order) => [
  ["Delivery status", order.delivery_status],
  ["Driver name", order.driver_name],
  ["Driver ID", order.driver_id],
  ["Driver mobile", order.driver_mobile],
  ["Vehicle registration", order.vehicle_registration_no],
  ["Vehicle type", order.vehicle_type],
  ["Dispatch date", formatDate(order.dispatch_date)],
  ["Expected delivery", formatDate(order.expected_delivery_date)],
  ["Actual delivery", formatDate(order.actual_delivery_date)],
  ["Transportation remarks", order.transportation_remarks],
];

function DetailGrid({ fields }) {
  return (
    <dl className="aih-detail-grid">
      {fields.map(([label, value]) => (
        <div className="aih-detail-field" key={label}>
          <dt>{label}</dt>
          <dd>{displayValue(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function AdminInventoryOrderHistory() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState(null);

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

  const loadOrders = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await apiGet(ORDER_URL, {
        headers: { Accept: "application/json" },
      });
      setOrders(getRows(response));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const orderGroups = useMemo(() => {
    const groups = new Map();
    orders.forEach((row) => {
      const key = String(row.batch_no || `order-${row.id}`);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    });
    return [...groups.entries()].map(([batchNo, items]) => ({
      batchNo,
      items,
      date: items.find((item) => item.order_date || item.created_at)?.order_date ||
        items.find((item) => item.created_at)?.created_at,
      quantity: items.reduce((sum, item) => sum + numberValue(item.quantity_received), 0),
      weight: items.reduce((sum, item) => sum + numberValue(item.weight_received), 0),
      total: items.reduce((sum, item) => sum + numberValue(item.total_amount), 0),
      status: items.some((item) => item.delivery_status)
        ? items.find((item) => item.delivery_status)?.delivery_status
        : items[0]?.status,
    }));
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orderGroups
      .filter((group) => {
        const status = String(group.status || "pending").toLowerCase();
        const matchesStatus =
          statusFilter === "all" ||
          (statusFilter === "pending" && ["pending", "ordered"].includes(status)) ||
          (statusFilter === "dispatched" && ["dispatched", "in_transit", "reached"].includes(status)) ||
          (statusFilter === "delivered" && status === "delivered");
        const searchable = [
          group.batchNo,
          ...group.items.flatMap((item) => [
            item.farmer_name,
            item.far_id,
            item.fish_name,
            item.fish_type,
            item.district,
            item.driver_name,
            item.driver_mobile,
          ]),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return matchesStatus && (!query || searchable.includes(query));
      })
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }, [orderGroups, search, statusFilter]);

  const totalValue = orderGroups.reduce((sum, group) => sum + group.total, 0);
  const toggleSidebar = () => setSidebarOpen((open) => !open);

  return (
    <div className="dashboard-container aih-page">
      <AdminLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />
      <div className="main-content">
        <AdminHeader toggleSidebar={toggleSidebar} />
        <main className="aih-content">
          <div className="aih-heading">
            <div>
              <span className="aih-eyebrow">INVENTORY · ORDER HISTORY</span>
              <h1>My Orders</h1>
              <p>Review inventory purchases, fish batches, and delivery assignments.</p>
            </div>
            <Button
              className="aih-refresh"
              onClick={() => loadOrders(true)}
              disabled={loading || refreshing}
            >
              {refreshing ? <Spinner size="sm" animation="border" /> : <FaRedoAlt />}
              Refresh
            </Button>
          </div>

          <div className="aih-summary">
            <div className="aih-summary-card">
              <span>Total orders</span><strong>{loading ? "—" : orderGroups.length}</strong>
            </div>
            <div className="aih-summary-card">
              <span>Fish line items</span><strong>{loading ? "—" : orders.length}</strong>
            </div>
            <div className="aih-summary-card">
              <span>Total purchase value</span><strong>{loading ? "—" : formatMoney(totalValue)}</strong>
            </div>
          </div>

          <section className="aih-panel">
            <div className="aih-toolbar">
              <label className="aih-search">
                <FaSearch aria-hidden="true" />
                <Form.Control
                  aria-label="Search inventory orders"
                  placeholder="Search batch, farmer, fish, or delivery partner"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <Form.Select
                aria-label="Filter inventory orders by delivery status"
                className="aih-status-filter"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="dispatched">In transit</option>
                <option value="delivered">Delivered</option>
              </Form.Select>
            </div>

            {error && <Alert variant="danger" role="alert">{error}</Alert>}
            {loading ? (
              <div className="aih-state"><Spinner animation="border" /> <span>Loading orders…</span></div>
            ) : visibleOrders.length === 0 ? (
              <div className="aih-state aih-empty">
                <FaFish aria-hidden="true" />
                <strong>{orders.length ? "No matching orders" : "No inventory orders yet"}</strong>
                <span>{orders.length ? "Try another search or status filter." : "Inventory orders will appear here when available."}</span>
              </div>
            ) : (
              <div className="aih-order-list">
                {visibleOrders.map((group) => {
                  const firstItem = group.items[0];
                  const fishSummary = [...new Set(group.items.map((item) => item.fish_name).filter(Boolean))].join(", ");
                  return (
                    <article className="aih-order-row" key={group.batchNo}>
                      <div className="aih-order-main">
                        <div className="aih-order-id">
                          <span className="aih-order-icon"><FaFish /></span>
                          <div><small>ORDER BATCH</small><strong>{group.batchNo}</strong></div>
                        </div>
                        <div className="aih-order-info">
                          <strong>{fishSummary || "Fish order"}</strong>
                          <span>{firstItem.farmer_name || "Farmer unavailable"} · {firstItem.district || "Location unavailable"}</span>
                        </div>
                        <div className="aih-order-info aih-order-date">
                          <small><FaCalendarAlt /> Order date</small>
                          <span>{formatDate(group.date)}</span>
                        </div>
                        <div className="aih-order-info">
                          <small>Items / weight</small>
                          <span>{group.items.length} items · {group.weight.toLocaleString("en-IN")} kg</span>
                        </div>
                        <div className="aih-order-total">
                          <strong>{formatMoney(group.total)}</strong>
                          <Badge bg={statusClass(group.status)}>{String(group.status || "pending").replaceAll("_", " ")}</Badge>
                        </div>
                        <Button variant="outline-primary" className="aih-view" onClick={() => setSelectedOrder(group)}>
                          <FaEye /> View details
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>

      <Modal show={Boolean(selectedOrder)} onHide={() => setSelectedOrder(null)} size="lg" centered scrollable className="aih-modal">
        {selectedOrder && (
          <>
            <Modal.Header closeButton>
              <div><span className="aih-eyebrow">INVENTORY ORDER DETAILS</span><Modal.Title>{selectedOrder.batchNo}</Modal.Title></div>
            </Modal.Header>
            <Modal.Body>
              <section className="aih-detail-section">
                <h2><FaFish /> Order and fish details</h2>
                {selectedOrder.items.map((item, index) => (
                  <div className="aih-item-details" key={item.id ?? `${item.fish_name}-${index}`}>
                    <div className="aih-item-heading"><strong>{item.fish_name || "Fish item"}</strong><span>{item.fish_type || NOT_AVAILABLE}</span></div>
                    <DetailGrid fields={detailFields(item)} />
                  </div>
                ))}
                <div className="aih-batch-total"><span>Batch total</span><strong>{formatMoney(selectedOrder.total)}</strong><span>{selectedOrder.weight.toLocaleString("en-IN")} kg · {selectedOrder.quantity.toLocaleString("en-IN")} units</span></div>
              </section>
              <section className="aih-detail-section">
                <h2><FaTruck /> Delivery partner and tracking</h2>
                <DetailGrid fields={deliveryFields(selectedOrder.items[0])} />
                {selectedOrder.items.length > 1 && selectedOrder.items.slice(1).some((item) => item.driver_id || item.delivery_status) && (
                  <div className="aih-additional-delivery">
                    {selectedOrder.items.slice(1).map((item, index) => (
                      <div key={item.id ?? index}>
                        <strong>{item.fish_name || `Item ${index + 2}`}</strong>
                        <DetailGrid fields={deliveryFields(item)} />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </Modal.Body>
            <Modal.Footer><Button variant="secondary" onClick={() => setSelectedOrder(null)}>Close</Button></Modal.Footer>
          </>
        )}
      </Modal>
    </div>
  );
}
