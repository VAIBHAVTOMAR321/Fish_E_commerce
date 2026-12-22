import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  Row,
  Spinner,
} from "react-bootstrap";
import {
  FaBoxOpen,
  FaCalendarAlt,
  FaCheckCircle,
  FaChevronDown,
  FaChevronUp,
  FaClock,
  FaMapMarkerAlt,
  FaRedoAlt,
  FaSearch,
  FaShoppingBag,
  FaTruck,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import { apiClient } from "../api";
import FishBuyerHeader from "./FishBuyerHeader";
import FishBuyerLeftNav from "./FishBuyerLeftNav";
import "../assets/css/adminleftnav.css";
import "./FishBuyerOrders.css";

const CUSTOMER_ORDERS_URL = "customer-orders/";
const TRACKING_STEPS = ["pending", "dispatched", "in_transit", "reached", "delivered"];
const PAST_STATUSES = new Set([
  "delivered",
  "completed",
  "cancelled",
  "canceled",
  "rejected",
  "failed",
  "returned",
]);

const getOrders = (response) => {
  const payload = response?.data ?? response;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data?.orders)) return payload.data.orders;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.orders)) return payload.orders;
  if (Array.isArray(payload?.results)) return payload.results;
  return Array.isArray(payload) ? payload : [];
};

const amount = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const dateLabel = (value, includeTime = false) => {
  if (!value) return "Date not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
};

const normalizeStatus = (value) =>
  String(value || "pending")
    .trim()
    .toLowerCase()
    .replaceAll(" ", "_");

const isPastOrder = (order) =>
  [order.delivery_status, order.order_status, order.status]
    .map(normalizeStatus)
    .some((status) => PAST_STATUSES.has(status));

const statusLabel = (value) =>
  normalizeStatus(value)
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const statusClass = (value) =>
  `buyer-order-status-${normalizeStatus(value).replaceAll(/[^a-z0-9]+/g, "-")}`;

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.detail ||
  error?.message ||
  "Unable to load your orders. Please try again.";

function OrderTracking({ status }) {
  const normalized = normalizeStatus(status);
  const activeStep = TRACKING_STEPS.indexOf(normalized);
  const visibleStep = activeStep < 0 ? 0 : activeStep;

  return (
    <div
      className={`buyer-order-tracking ${normalized === "delivered" ? "is-complete" : ""}`}
      aria-label={`Delivery status: ${statusLabel(normalized)}`}
    >
      {TRACKING_STEPS.map((step, index) => (
        <div
          className={`buyer-order-tracking-step ${
            index <= visibleStep ? "is-reached" : ""
          } ${index === visibleStep ? "is-current" : ""}`}
          key={step}
        >
          <span className="buyer-order-tracking-dot">
            {index < visibleStep || normalized === "delivered" ? (
              <FaCheckCircle aria-hidden="true" />
            ) : (
              <span />
            )}
          </span>
          <small>{statusLabel(step)}</small>
        </div>
      ))}
    </div>
  );
}

export default function FishBuyerOrders() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState("current");
  const [search, setSearch] = useState("");
  const [expandedOrder, setExpandedOrder] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const checkDevice = () => {
      const width = window.innerWidth;
      setIsMobile(width < 768);
      setIsTablet(width >= 768 && width < 1024);
      setSidebarOpen(width >= 1024);
    };
    checkDevice();
    window.addEventListener("resize", checkDevice);
    return () => window.removeEventListener("resize", checkDevice);
  }, []);

  const fetchOrders = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const response = await apiClient.get(CUSTOMER_ORDERS_URL, {
        headers: { Accept: "application/json" },
      });
      if (response.data?.status === false) {
        throw new Error(
          response.data.message || "Unable to fetch customer orders.",
        );
      }

      setOrders(getOrders(response));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const currentOrders = useMemo(
    () => orders.filter((order) => !isPastOrder(order)),
    [orders],
  );
  const previousOrders = useMemo(
    () => orders.filter(isPastOrder),
    [orders],
  );
  const tabOrders = activeTab === "current" ? currentOrders : previousOrders;

  const visibleOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    const rows = [...tabOrders].sort((first, second) => {
      const firstDate = new Date(first.created_at || 0).getTime() || 0;
      const secondDate = new Date(second.created_at || 0).getTime() || 0;
      return secondDate - firstDate || Number(second.id) - Number(first.id);
    });

    if (!query) return rows;
    return rows.filter((order) => {
      const searchable = [
        order.order_id,
        order.order_status,
        order.delivery_status,
        order.delivery_address,
        order.district,
        order.driver_name,
        ...(Array.isArray(order.order_items)
          ? order.order_items.flatMap((item) => [
              item.fish_name,
              item.fish_type,
            ])
          : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return searchable.includes(query);
    });
  }, [tabOrders, search]);

  const summary = useMemo(
    () => ({
      total: orders.length,
      current: currentOrders.length,
      previous: previousOrders.length,
    }),
    [orders, currentOrders, previousOrders],
  );

  const toggleSidebar = () => setSidebarOpen((open) => !open);

  return (
    <div className="dashboard-container fish-buyer-orders">
      <FishBuyerLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />
      <div className="main-content">
        <FishBuyerHeader toggleSidebar={toggleSidebar} />
        <Container fluid className="dashboard-body dashboard-main-container buyer-orders-page">
          <div className="buyer-orders-heading">
            <div>
              <span className="buyer-orders-eyebrow">YOUR PURCHASES</span>
              <h1>My Orders</h1>
              <p>Track current deliveries and revisit your past purchases.</p>
            </div>
            <div className="buyer-orders-heading-actions">
              <Button
                as={Link}
                to="/AddCard"
                variant="outline-success"
                className="buyer-orders-shop-link"
              >
                <FaShoppingBag aria-hidden="true" />
                Browse fish
              </Button>
              <Button
                className="buyer-orders-refresh"
                onClick={() => fetchOrders(true)}
                disabled={loading || refreshing}
                aria-label="Refresh orders"
              >
                {refreshing ? (
                  <Spinner size="sm" animation="border" />
                ) : (
                  <FaRedoAlt aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>

          {error && (
            <Alert variant="danger" dismissible onClose={() => setError("")}>
              {error}
              <Button
                variant="link"
                className="buyer-orders-retry"
                onClick={() => fetchOrders()}
              >
                Try again
              </Button>
            </Alert>
          )}

          <Row className="g-3 buyer-orders-summary">
            <Col xs={12} sm={4}>
              <Card className="buyer-orders-summary-card">
                <Card.Body>
                  <span className="buyer-orders-summary-icon orders-icon-total">
                    <FaBoxOpen aria-hidden="true" />
                  </span>
                  <span>
                    <small>All orders</small>
                    <strong>{summary.total}</strong>
                  </span>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} sm={4}>
              <Card className="buyer-orders-summary-card">
                <Card.Body>
                  <span className="buyer-orders-summary-icon orders-icon-current">
                    <FaTruck aria-hidden="true" />
                  </span>
                  <span>
                    <small>In progress</small>
                    <strong>{summary.current}</strong>
                  </span>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} sm={4}>
              <Card className="buyer-orders-summary-card">
                <Card.Body>
                  <span className="buyer-orders-summary-icon orders-icon-history">
                    <FaClock aria-hidden="true" />
                  </span>
                  <span>
                    <small>Previous</small>
                    <strong>{summary.previous}</strong>
                  </span>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Card className="buyer-orders-panel">
            <Card.Body>
              <div className="buyer-orders-toolbar">
                <div className="buyer-orders-tabs" role="tablist" aria-label="Order history">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "current"}
                    className={activeTab === "current" ? "is-active" : ""}
                    onClick={() => setActiveTab("current")}
                  >
                    Current orders <span>{summary.current}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "previous"}
                    className={activeTab === "previous" ? "is-active" : ""}
                    onClick={() => setActiveTab("previous")}
                  >
                    Previous orders <span>{summary.previous}</span>
                  </button>
                </div>
                <div className="buyer-orders-search">
                  <FaSearch aria-hidden="true" />
                  <Form.Control
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search order or fish"
                    aria-label="Search orders"
                  />
                </div>
              </div>

              {loading ? (
                <div className="buyer-orders-state">
                  <Spinner animation="border" />
                  <span>Loading your orders...</span>
                </div>
              ) : visibleOrders.length === 0 ? (
                <div className="buyer-orders-state buyer-orders-empty">
                  <span className="buyer-orders-empty-icon">
                    <FaShoppingBag aria-hidden="true" />
                  </span>
                  <h2>
                    {search
                      ? "No matching orders"
                      : activeTab === "current"
                        ? "No current orders yet"
                        : "No previous orders yet"}
                  </h2>
                  <p>
                    {search
                      ? "Try another order number or fish name."
                      : activeTab === "current"
                        ? "Your active purchases will appear here after you place an order."
                        : "Completed purchases will be saved here for you to review."}
                  </p>
                  {!search && activeTab === "current" && (
                    <Button as={Link} to="/AddCard" className="buyer-orders-shop-link">
                      Explore fish listings
                    </Button>
                  )}
                </div>
              ) : (
                <div className="buyer-order-list">
                  {visibleOrders.map((order) => {
                    const items = Array.isArray(order.order_items)
                      ? order.order_items
                      : [];
                    const deliveryStatus = normalizeStatus(
                      order.delivery_status || order.order_status || order.status,
                    );
                    const expanded = expandedOrder === order.order_id;
                    const itemCount = items.reduce(
                      (count, item) => count + (Number(item.quantity_kg) || 0),
                      0,
                    );

                    return (
                      <article
                        className="buyer-order-card"
                        key={order.order_id || order.id}
                      >
                        <div className="buyer-order-card-heading">
                          <div className="buyer-order-reference">
                            <span className="buyer-order-icon">
                              <FaBoxOpen aria-hidden="true" />
                            </span>
                            <span>
                              <small>Order placed</small>
                              <strong>{order.order_id || `Order #${order.id}`}</strong>
                              <small>{dateLabel(order.created_at, true)}</small>
                            </span>
                          </div>
                          <Badge
                            className={`buyer-order-status ${statusClass(deliveryStatus)}`}
                          >
                            {statusLabel(deliveryStatus)}
                          </Badge>
                        </div>

                        <div className="buyer-order-overview">
                          <div>
                            <small>Order total</small>
                            <strong>{amount(order.total_amount)}</strong>
                          </div>
                          <div>
                            <small>Items</small>
                            <strong>
                              {items.length} {items.length === 1 ? "item" : "items"}
                            </strong>
                          </div>
                          <div>
                            <small>Total quantity</small>
                            <strong>{itemCount.toFixed(2)} kg</strong>
                          </div>
                          <div>
                            <small>Order status</small>
                            <strong>{order.order_status || order.status || "—"}</strong>
                          </div>
                        </div>

                        <div className="buyer-order-delivery">
                          <span>
                            <FaMapMarkerAlt aria-hidden="true" />
                            {[order.delivery_address, order.district]
                              .filter(Boolean)
                              .join(", ") || "Delivery address unavailable"}
                          </span>
                          {order.expected_delivery_date && (
                            <span>
                              <FaCalendarAlt aria-hidden="true" />
                              Expected {dateLabel(order.expected_delivery_date)}
                            </span>
                          )}
                        </div>

                        {activeTab === "current" && (
                          <OrderTracking status={deliveryStatus} />
                        )}

                        {expanded && (
                          <div className="buyer-order-details">
                            <div className="buyer-order-items-heading">
                              <strong>Items in this order</strong>
                              <span>{items.length} line item(s)</span>
                            </div>
                            {items.length ? (
                              items.map((item) => (
                                <div
                                  className="buyer-order-item"
                                  key={item.id || `${order.order_id}-${item.fish_name}`}
                                >
                                  <span className="buyer-order-item-name">
                                    <strong>{item.fish_name || "Fish"}</strong>
                                    <small>{item.fish_type || "Standard"}</small>
                                  </span>
                                  <span>{Number(item.quantity_kg || 0).toFixed(2)} kg</span>
                                  <span>{amount(item.unit_price)}/kg</span>
                                  <strong>{amount(item.total_amount)}</strong>
                                </div>
                              ))
                            ) : (
                              <p className="buyer-order-no-items">
                                Item details are not available.
                              </p>
                            )}
                            {(order.driver_name ||
                              order.vehicle_registration_no ||
                              order.actual_delivery_date) && (
                              <div className="buyer-order-driver">
                                <FaTruck aria-hidden="true" />
                                <span>
                                  {order.driver_name
                                    ? `Delivery partner: ${order.driver_name}`
                                    : "Delivery partner assigned"}
                                  {order.vehicle_registration_no
                                    ? ` · ${order.vehicle_registration_no}`
                                    : ""}
                                  {order.actual_delivery_date
                                    ? ` · Delivered ${dateLabel(order.actual_delivery_date)}`
                                    : ""}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          className="buyer-order-toggle"
                          aria-expanded={expanded}
                          onClick={() =>
                            setExpandedOrder(expanded ? "" : order.order_id)
                          }
                        >
                          {expanded ? "Hide order details" : "View order details"}
                          {expanded ? (
                            <FaChevronUp aria-hidden="true" />
                          ) : (
                            <FaChevronDown aria-hidden="true" />
                          )}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </Card.Body>
          </Card>
        </Container>
      </div>
    </div>
  );
}
