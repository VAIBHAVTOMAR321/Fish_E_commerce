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
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaRedoAlt,
  FaSearch,
  FaTruck,
} from "react-icons/fa";
import "../../assets/css/adminleftnav.css";
import { apiClient } from "../../api";
import DeliveryHeader from "./DeliveryHeader";
import DeliveryLeftNav from "./DeliveryLeftNav";
import "./FishBuyerDelivery.css";

const CUSTOMER_ORDERS_URL = "customer-orders/";
const TRANSPORT_UPDATE_URL = "customer-order-transportation-update/";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "dispatched", label: "Dispatched" },
  { value: "in_transit", label: "In transit" },
  { value: "reached", label: "Reached" },
  { value: "delivered", label: "Delivered" },
];

const amount = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const dateLabel = (value) => {
  if (!value) return "—";
  const parsed = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value,
  );
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const getOrders = (response) => {
  const payload = response?.data ?? response;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  return Array.isArray(payload) ? payload : [];
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.detail ||
  error?.message ||
  fallback;

const formatStatus = (status) =>
  STATUS_OPTIONS.find((option) => option.value === status)?.label ||
  String(status || "Pending").replaceAll("_", " ");

const statusClass = (status) =>
  `fb-delivery-status-${String(status || "pending")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")}`;

export default function FishBuyerDelivery() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [orders, setOrders] = useState([]);
  const [statusDrafts, setStatusDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingOrder, setSavingOrder] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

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

      const assignedOrders = getOrders(response).filter(
        (order) =>
          order?.order_id && String(order.driver_id || "").trim().length > 0,
      );
      setOrders(assignedOrders);
      setStatusDrafts(
        Object.fromEntries(
          assignedOrders.map((order) => [
            order.order_id,
            String(order.delivery_status || "pending").toLowerCase(),
          ]),
        ),
      );
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Unable to load assigned market orders."),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders.filter((order) => {
      const status = String(order.delivery_status || "pending").toLowerCase();
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && status !== "delivered") ||
        (statusFilter === "delivered" && status === "delivered");
      const searchable = [
        order.order_id,
        order.driver_id,
        order.driver_name,
        order.driver_mobile,
        order.vehicle_registration_no,
        order.vehicle_type,
        order.delivery_address,
        order.district,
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
      assigned: orders.length,
      inProgress: orders.filter((order) =>
        ["dispatched", "in_transit", "reached"].includes(
          String(order.delivery_status || "").toLowerCase(),
        ),
      ).length,
      delivered: orders.filter(
        (order) =>
          String(order.delivery_status || "").toLowerCase() === "delivered",
      ).length,
      value: orders.reduce(
        (total, order) => total + (Number(order.total_amount) || 0),
        0,
      ),
    }),
    [orders],
  );

  const updateDeliveryStatus = async (order) => {
    const nextStatus =
      statusDrafts[order.order_id] ||
      String(order.delivery_status || "pending").toLowerCase();
    const currentStatus = String(order.delivery_status || "pending").toLowerCase();
    if (
      !order.order_id ||
      nextStatus === currentStatus ||
      currentStatus === "delivered"
    ) {
      return;
    }

    setSavingOrder(order.order_id);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.put(
        TRANSPORT_UPDATE_URL,
        {
          order_id: order.order_id,
          driver_id: order.driver_id,
          driver_name: order.driver_name,
          driver_mobile: order.driver_mobile,
          vehicle_registration_no: order.vehicle_registration_no,
          vehicle_type: order.vehicle_type,
          dispatch_date: order.dispatch_date,
          expected_delivery_date: order.expected_delivery_date,
          actual_delivery_date: order.actual_delivery_date,
          delivery_status: nextStatus,
        },
        { headers: { Accept: "application/json" } },
      );

      if (response.data?.status === false || response.data?.success === false) {
        throw new Error(
          response.data.message || "Unable to update delivery status.",
        );
      }

      setSuccess(`${order.order_id} updated to ${formatStatus(nextStatus)}.`);
      await fetchOrders(true);
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Unable to update delivery status."),
      );
    } finally {
      setSavingOrder("");
    }
  };

  const toggleSidebar = () => setSidebarOpen((open) => !open);

  return (
    <div className="dashboard-container fish-buyer-delivery-page">
      <DeliveryLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />
      <div className="main-content">
        <DeliveryHeader toggleSidebar={toggleSidebar} />
        <Container
          fluid
          className="dashboard-body dashboard-main-container fb-delivery-body"
        >
          <div className="fb-delivery-heading">
            <div>
              <span className="fb-delivery-eyebrow">MARKETPLACE DELIVERY</span>
              <h1>Assigned Market Orders</h1>
              <p>
                Review customer orders assigned to you and update delivery
                progress.
              </p>
            </div>
            <Button
              className="fb-delivery-refresh"
              onClick={() => fetchOrders(true)}
              disabled={loading || refreshing}
            >
              {refreshing ? (
                <Spinner size="sm" animation="border" />
              ) : (
                <FaRedoAlt />
              )}
              <span>Refresh</span>
            </Button>
          </div>

          {error && (
            <Alert variant="danger" dismissible onClose={() => setError("")}>
              {error}
            </Alert>
          )}
          {success && (
            <Alert variant="success" dismissible onClose={() => setSuccess("")}>
              {success}
            </Alert>
          )}

          <Row className="g-3 fb-delivery-summary">
            <Col xs={6} xl={3}>
              <Card className="fb-delivery-stat">
                <Card.Body>
                  <span className="fb-delivery-stat-icon blue">
                    <FaBoxOpen />
                  </span>
                  <span className="fb-delivery-stat-copy">
                    <small>Assigned orders</small>
                    <strong>{summary.assigned}</strong>
                  </span>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} xl={3}>
              <Card className="fb-delivery-stat">
                <Card.Body>
                  <span className="fb-delivery-stat-icon orange">
                    <FaTruck />
                  </span>
                  <span className="fb-delivery-stat-copy">
                    <small>In progress</small>
                    <strong>{summary.inProgress}</strong>
                  </span>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} xl={3}>
              <Card className="fb-delivery-stat">
                <Card.Body>
                  <span className="fb-delivery-stat-icon green">
                    <FaCheckCircle />
                  </span>
                  <span className="fb-delivery-stat-copy">
                    <small>Delivered</small>
                    <strong>{summary.delivered}</strong>
                  </span>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} xl={3}>
              <Card className="fb-delivery-stat">
                <Card.Body>
                  <span className="fb-delivery-stat-icon purple">₹</span>
                  <span className="fb-delivery-stat-copy">
                    <small>Assigned order value</small>
                    <strong>{amount(summary.value)}</strong>
                  </span>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Card className="fb-delivery-list">
            <Card.Body>
              <div className="fb-delivery-toolbar">
                <div>
                  <h2>Orders assigned to delivery partners</h2>
                  <p>
                    Only orders with an assigned driver are shown. Update
                    delivery status as the order progresses.
                  </p>
                </div>
                <div className="fb-delivery-filters">
                  <div className="fb-delivery-search">
                    <FaSearch aria-hidden="true" />
                    <Form.Control
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search order, customer, fish..."
                      aria-label="Search assigned orders"
                    />
                  </div>
                  <Form.Select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    aria-label="Filter assigned orders by delivery status"
                  >
                    <option value="all">All statuses</option>
                    <option value="active">In progress</option>
                    <option value="delivered">Delivered</option>
                  </Form.Select>
                </div>
              </div>

              {loading ? (
                <div className="fb-delivery-state">
                  <Spinner animation="border" />
                  <span>Loading assigned market orders...</span>
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="fb-delivery-state fb-delivery-empty">
                  <FaTruck />
                  <h3>No assigned market orders</h3>
                  <p>
                    Orders assigned to a delivery partner will appear here.
                  </p>
                </div>
              ) : (
                <div className="fb-delivery-orders">
                  {filteredOrders.map((order) => {
                    const orderStatus = String(
                      order.delivery_status || "pending",
                    ).toLowerCase();
                    const selectedStatus =
                      statusDrafts[order.order_id] ?? orderStatus;
                    const delivered = orderStatus === "delivered";
                    const saving = savingOrder === order.order_id;
                    const items = Array.isArray(order.order_items)
                      ? order.order_items
                      : [];
                    const hasStatusOption = STATUS_OPTIONS.some(
                      (option) => option.value === orderStatus,
                    );

                    return (
                      <article
                        className="fb-delivery-order"
                        key={order.order_id}
                      >
                        <div className="fb-delivery-order-top">
                          <div>
                            <span className="fb-delivery-order-label">
                              Marketplace order
                            </span>
                            <h3>{order.order_id}</h3>
                          </div>
                          <Badge
                            className={`fb-delivery-status ${statusClass(orderStatus)}`}
                          >
                            {formatStatus(orderStatus)}
                          </Badge>
                        </div>

                        <Row className="g-3 fb-delivery-details">
                          <Col xs={12} md={6}>
                            <span>Delivery address</span>
                            <strong>
                              <FaMapMarkerAlt aria-hidden="true" />
                              {[order.delivery_address, order.district]
                                .filter(Boolean)
                                .join(", ") || "—"}
                            </strong>
                          </Col>
                          <Col xs={6} md={3}>
                            <span>Driver</span>
                            <strong>{order.driver_name || "—"}</strong>
                            <small>{order.driver_id || ""}</small>
                          </Col>
                          <Col xs={6} md={3}>
                            <span>Contact</span>
                            <strong>
                              <FaPhoneAlt aria-hidden="true" />
                              {order.driver_mobile || "—"}
                            </strong>
                          </Col>
                          <Col xs={6} md={3}>
                            <span>Vehicle</span>
                            <strong>{order.vehicle_registration_no || "—"}</strong>
                            <small>{order.vehicle_type || ""}</small>
                          </Col>
                          <Col xs={6} md={3}>
                            <span>Order status</span>
                            <strong>{order.order_status || order.status || "—"}</strong>
                          </Col>
                          <Col xs={6} md={3}>
                            <span>
                              <FaCalendarAlt aria-hidden="true" /> Dispatch
                            </span>
                            <strong>{dateLabel(order.dispatch_date)}</strong>
                          </Col>
                          <Col xs={6} md={3}>
                            <span>
                              <FaCalendarAlt aria-hidden="true" /> Expected
                            </span>
                            <strong>
                              {dateLabel(order.expected_delivery_date)}
                            </strong>
                          </Col>
                        </Row>

                        {items.length > 0 && (
                          <div className="fb-delivery-items">
                            <div className="fb-delivery-items-heading">
                              <h4>Order items</h4>
                              <span>{items.length} item(s)</span>
                            </div>
                            {items.map((item) => (
                              <div
                                className="fb-delivery-item"
                                key={item.id ?? `${item.fish_name}-${item.fish_type}`}
                              >
                                <span>
                                  <strong>{item.fish_name || "Fish"}</strong>
                                  <small>{item.fish_type || "—"}</small>
                                </span>
                                <span>{Number(item.quantity_kg || 0).toFixed(2)} kg</span>
                                <span>{amount(item.total_amount)}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="fb-delivery-order-footer">
                          <div className="fb-delivery-total">
                            <span>Total order amount</span>
                            <strong>{amount(order.total_amount)}</strong>
                          </div>
                          <div className="fb-delivery-status-editor">
                            {delivered ? (
                              <span className="fb-delivery-complete">
                                <FaCheckCircle aria-hidden="true" />
                                Delivery complete
                              </span>
                            ) : (
                              <>
                                <Form.Select
                                  value={selectedStatus}
                                  disabled={saving}
                                  aria-label={`Delivery status for ${order.order_id}`}
                                  onChange={(event) =>
                                    setStatusDrafts((current) => ({
                                      ...current,
                                      [order.order_id]: event.target.value,
                                    }))
                                  }
                                >
                                  {!hasStatusOption && (
                                    <option value={orderStatus}>
                                      {formatStatus(orderStatus)}
                                    </option>
                                  )}
                                  {STATUS_OPTIONS.map((option) => (
                                    <option
                                      value={option.value}
                                      key={option.value}
                                    >
                                      {option.label}
                                    </option>
                                  ))}
                                </Form.Select>
                                <Button
                                  onClick={() => updateDeliveryStatus(order)}
                                  disabled={saving || selectedStatus === orderStatus}
                                >
                                  {saving ? (
                                    <>
                                      <Spinner size="sm" animation="border" />
                                      Updating...
                                    </>
                                  ) : (
                                    "Update status"
                                  )}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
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
