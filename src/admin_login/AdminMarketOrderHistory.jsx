import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Form, Modal, Spinner } from "react-bootstrap";
import {
  FaCalendarAlt,
  FaEye,
  FaMapMarkerAlt,
  FaRedoAlt,
  FaSearch,
  FaShoppingBag,
  FaTruck,
} from "react-icons/fa";
import { apiGet } from "../api";
import "../assets/css/adminleftnav.css";
import AdminHeader from "./AdminHeader";
import AdminLeftNav from "./AdminLeftNav";
import "./AdminMarketOrderHistory.css";

const ORDER_URL = "customer-orders/";
const NOT_AVAILABLE = "Not available";

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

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
    throw new Error(payload.message || "Unable to fetch market orders.");
  }
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload)) return payload;
  throw new Error("The market orders response did not contain an order list.");
};

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.detail ||
  error?.message ||
  "Unable to load market orders.";

const orderFields = (order) => [
  ["Order number", order.order_id],
  ["Record ID", order.id],
  ["Buyer ID", order.buyer],
  ["Order status", order.order_status],
  ["Processing status", order.status],
  ["Delivery status", order.delivery_status],
  ["Created", formatDate(order.created_at, true)],
  ["Last updated", formatDate(order.updated_at, true)],
];

const deliveryFields = (order) => [
  ["Delivery address", order.delivery_address],
  ["District", order.district],
  ["Driver name", order.driver_name],
  ["Driver ID", order.driver_id],
  ["Driver mobile", order.driver_mobile],
  ["Vehicle registration", order.vehicle_registration_no],
  ["Vehicle type", order.vehicle_type],
  ["Dispatch date", formatDate(order.dispatch_date)],
  ["Expected delivery", formatDate(order.expected_delivery_date)],
  ["Actual delivery", formatDate(order.actual_delivery_date)],
];

function DetailGrid({ fields }) {
  return (
    <dl className="amh-detail-grid">
      {fields.map(([label, value]) => (
        <div className="amh-detail-field" key={label}>
          <dt>{label}</dt>
          <dd>{displayValue(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function AdminMarketOrderHistory() {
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

  const visibleOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...orders]
      .sort((first, second) => {
        const firstDate = new Date(first.created_at || 0).getTime() || 0;
        const secondDate = new Date(second.created_at || 0).getTime() || 0;
        return secondDate - firstDate || Number(second.id) - Number(first.id);
      })
      .filter((order) => {
        const status = String(order.delivery_status || order.order_status || "pending").toLowerCase();
        const matchesStatus =
          statusFilter === "all" ||
          (statusFilter === "pending" && ["pending", "ordered"].includes(status)) ||
          (statusFilter === "dispatched" && ["dispatched", "in_transit", "reached"].includes(status)) ||
          (statusFilter === "delivered" && status === "delivered");
        const searchable = [
          order.order_id,
          order.buyer,
          order.delivery_address,
          order.district,
          order.order_status,
          order.delivery_status,
          order.driver_name,
          order.driver_mobile,
          ...(Array.isArray(order.order_items)
            ? order.order_items.flatMap((item) => [item.fish_name, item.fish_type])
            : []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return matchesStatus && (!query || searchable.includes(query));
      });
  }, [orders, search, statusFilter]);

  const summary = useMemo(
    () => ({
      total: orders.length,
      pending: orders.filter((order) =>
        ["pending", "ordered"].includes(String(order.delivery_status || "pending").toLowerCase()),
      ).length,
      dispatched: orders.filter((order) =>
        ["dispatched", "in_transit", "reached"].includes(String(order.delivery_status || "").toLowerCase()),
      ).length,
      value: orders.reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0),
    }),
    [orders],
  );

  const toggleSidebar = () => setSidebarOpen((open) => !open);

  return (
    <div className="dashboard-container amh-page">
      <AdminLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />
      <div className="main-content">
        <AdminHeader toggleSidebar={toggleSidebar} />
        <main className="amh-content">
          <div className="amh-heading">
            <div>
              <span className="amh-eyebrow">MARKETPLACE · ORDER HISTORY</span>
              <h1>Market Orders</h1>
              <p>Track customer purchases, item details, and delivery partner assignments.</p>
            </div>
            <Button
              className="amh-refresh"
              onClick={() => loadOrders(true)}
              disabled={loading || refreshing}
            >
              {refreshing ? <Spinner size="sm" animation="border" /> : <FaRedoAlt />}
              Refresh
            </Button>
          </div>

          <div className="amh-summary">
            <div className="amh-summary-card"><span>Total orders</span><strong>{loading ? "—" : summary.total}</strong></div>
            <div className="amh-summary-card"><span>Awaiting delivery</span><strong>{loading ? "—" : summary.pending}</strong></div>
            <div className="amh-summary-card"><span>In transit</span><strong>{loading ? "—" : summary.dispatched}</strong></div>
            <div className="amh-summary-card"><span>Total order value</span><strong>{loading ? "—" : formatMoney(summary.value)}</strong></div>
          </div>

          <section className="amh-panel">
            <div className="amh-toolbar">
              <label className="amh-search">
                <FaSearch aria-hidden="true" />
                <Form.Control
                  aria-label="Search market orders"
                  placeholder="Search order, buyer, fish, address, or driver"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <Form.Select
                aria-label="Filter market orders by delivery status"
                className="amh-status-filter"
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
              <div className="amh-state"><Spinner animation="border" /><span>Loading market orders…</span></div>
            ) : visibleOrders.length === 0 ? (
              <div className="amh-state amh-empty">
                <FaShoppingBag aria-hidden="true" />
                <strong>{orders.length ? "No matching orders" : "No market orders yet"}</strong>
                <span>{orders.length ? "Try another search or status filter." : "Customer marketplace orders will appear here."}</span>
              </div>
            ) : (
              <div className="amh-order-list">
                {visibleOrders.map((order) => {
                  const items = Array.isArray(order.order_items) ? order.order_items : [];
                  const fishNames = [...new Set(items.map((item) => item.fish_name).filter(Boolean))].join(", ");
                  const quantity = items.reduce((sum, item) => sum + (Number(item.quantity_kg) || 0), 0);
                  return (
                    <article className="amh-order-row" key={order.id ?? order.order_id}>
                      <div className="amh-order-top">
                        <div className="amh-order-id">
                          <span className="amh-order-icon"><FaShoppingBag /></span>
                          <div><small>ORDER NUMBER</small><strong>{order.order_id || `Order #${order.id}`}</strong></div>
                        </div>
                        <div className="amh-order-total">
                          <strong>{formatMoney(order.total_amount)}</strong>
                          <Badge bg={statusClass(order.delivery_status || order.order_status)}>
                            {String(order.delivery_status || order.order_status || "pending").replaceAll("_", " ")}
                          </Badge>
                        </div>
                      </div>
                      <div className="amh-order-data">
                        <div><small>Items</small><strong>{fishNames || "Fish item"}{items.length > 1 ? ` + ${items.length - 1} more` : ""}</strong><span>{items.length} line {items.length === 1 ? "item" : "items"} · {quantity.toLocaleString("en-IN")} kg</span></div>
                        <div><small>Buyer</small><strong>{order.buyer || NOT_AVAILABLE}</strong><span>{formatDate(order.created_at)}</span></div>
                        <div><small>Delivery to</small><strong><FaMapMarkerAlt /> {order.district || NOT_AVAILABLE}</strong><span>{order.delivery_address || NOT_AVAILABLE}</span></div>
                        <div><small>Delivery partner</small><strong><FaTruck /> {order.driver_name || "Not assigned"}</strong><span>{order.driver_mobile || order.driver_id || "Assignment pending"}</span></div>
                      </div>
                      <div className="amh-order-footer">
                        <span><FaCalendarAlt /> Expected {formatDate(order.expected_delivery_date)}</span>
                        <Button variant="outline-primary" className="amh-view" onClick={() => setSelectedOrder(order)}>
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

      <Modal show={Boolean(selectedOrder)} onHide={() => setSelectedOrder(null)} size="lg" centered scrollable className="amh-modal">
        {selectedOrder && (
          <>
            <Modal.Header closeButton>
              <div><span className="amh-eyebrow">MARKET ORDER DETAILS</span><Modal.Title>{selectedOrder.order_id || `Order #${selectedOrder.id}`}</Modal.Title></div>
            </Modal.Header>
            <Modal.Body>
              <section className="amh-detail-section">
                <h2><FaShoppingBag /> Order information</h2>
                <DetailGrid fields={orderFields(selectedOrder)} />
              </section>
              <section className="amh-detail-section">
                <h2>Items ordered</h2>
                {Array.isArray(selectedOrder.order_items) && selectedOrder.order_items.length ? (
                  <div className="amh-items-table-wrap">
                    <table className="amh-items-table">
                      <thead><tr><th>Fish</th><th>Type</th><th>Quantity</th><th>Unit price</th><th>Amount</th></tr></thead>
                      <tbody>
                        {selectedOrder.order_items.map((item, index) => (
                          <tr key={item.id ?? index}>
                            <td><strong>{displayValue(item.fish_name)}</strong><small>Item #{displayValue(item.id)} · {displayValue(item.order)}</small></td>
                            <td>{displayValue(item.fish_type)}</td>
                            <td>{displayValue(item.quantity_kg)} kg</td>
                            <td>{formatMoney(item.unit_price)}</td>
                            <td>{formatMoney(item.total_amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot><tr><td colSpan="4">Order total</td><td>{formatMoney(selectedOrder.total_amount)}</td></tr></tfoot>
                    </table>
                  </div>
                ) : <p className="amh-no-items">No item details were returned for this order.</p>}
              </section>
              <section className="amh-detail-section">
                <h2><FaTruck /> Delivery address and partner</h2>
                <DetailGrid fields={deliveryFields(selectedOrder)} />
              </section>
            </Modal.Body>
            <Modal.Footer><Button variant="secondary" onClick={() => setSelectedOrder(null)}>Close</Button></Modal.Footer>
          </>
        )}
      </Modal>
    </div>
  );
}
