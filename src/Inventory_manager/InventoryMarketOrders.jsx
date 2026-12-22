import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  Modal,
  Row,
  Spinner,
} from "react-bootstrap";
import {
  FaBoxOpen,
  FaCalendarAlt,
  FaCheckCircle,
  FaClipboardList,
  FaMapMarkerAlt,
  FaShippingFast,
  FaSyncAlt,
  FaTruck,
  FaUser,
} from "react-icons/fa";
import { apiClient } from "../api";
import "../assets/css/adminleftnav.css";
import InVentoryHeader from "./InVentoryHeader";
import InVentoryLeftNav from "./InVentoryLeftNav";
import "./InventoryMarketOrders.css";

const CUSTOMER_ORDERS_URL = "customer-orders/";
const TRANSPORT_UPDATE_URL = "customer-order-transportation-update/";
const VEHICLE_DETAILS_URL = "vehicle-details/";

const amount = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const dateLabel = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const dateInput = (value) => (value ? String(value).slice(0, 10) : "");
const getOrders = (response) => {
  const payload = response?.data ?? response;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload)) return payload;
  return [];
};
const errorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.detail ||
  error?.message ||
  fallback;

const statusClass = (value) => {
  const status = String(value || "pending").toLowerCase().replaceAll(" ", "_");
  if (["delivered", "completed", "approved"].includes(status)) return "success";
  if (["dispatched", "in_transit", "reached"].includes(status)) return "info";
  if (["cancelled", "rejected", "failed"].includes(status)) return "danger";
  return "warning";
};

const emptyTransport = () => ({
  driver_id: "",
  driver_name: "",
  driver_mobile: "",
  vehicle_registration_no: "",
  vehicle_type: "",
  dispatch_date: new Date().toISOString().slice(0, 10),
  expected_delivery_date: "",
  actual_delivery_date: "",
  delivery_status: "dispatched",
});

export default function InventoryMarketOrders() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [orders, setOrders] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [vehicleLoading, setVehicleLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [activeOrder, setActiveOrder] = useState(null);
  const [transport, setTransport] = useState(emptyTransport);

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

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setVehicleLoading(true);
    setError("");
    try {
      const [ordersResult, vehiclesResult] = await Promise.allSettled([
        apiClient.get(CUSTOMER_ORDERS_URL, {
          headers: { Accept: "application/json" },
        }),
        apiClient.get(VEHICLE_DETAILS_URL, {
          headers: { Accept: "application/json" },
        }),
      ]);

      if (ordersResult.status === "rejected") throw ordersResult.reason;
      const response = ordersResult.value;
      if (response.data?.status === false) {
        throw new Error(response.data.message || "Unable to fetch customer orders.");
      }
      setOrders(getOrders(response));

      if (vehiclesResult.status === "fulfilled") {
        const vehicleResponse = vehiclesResult.value;
        if (vehicleResponse.data?.status !== false) {
          setVehicles(getOrders(vehicleResponse).filter((item) => item.is_active !== false));
        } else {
          setVehicles([]);
        }
      } else {
        setVehicles([]);
        console.error("Unable to fetch vehicle details:", vehiclesResult.reason);
      }
    } catch (err) {
      setError(errorMessage(err, "Unable to load market orders."));
    } finally {
      setLoading(false);
      setVehicleLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders.filter((order) => {
      const delivery = String(order.delivery_status || "pending").toLowerCase();
      const matchesFilter =
        filter === "all" ||
        (filter === "pending" && ["pending", "ordered"].includes(delivery)) ||
        (filter === "dispatched" && ["dispatched", "in_transit", "reached"].includes(delivery)) ||
        (filter === "delivered" && delivery === "delivered");
      const searchable = [
        order.order_id,
        order.buyer,
        order.district,
        order.delivery_address,
        order.driver_name,
        ...(order.order_items || []).flatMap((item) => [
          item.fish_name,
          item.fish_type,
        ]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return matchesFilter && (!query || searchable.includes(query));
    });
  }, [orders, search, filter]);

  const stats = useMemo(() => ({
    total: orders.length,
    pending: orders.filter((o) => ["pending", "ordered"].includes(String(o.delivery_status || "pending").toLowerCase())).length,
    dispatched: orders.filter((o) => ["dispatched", "in_transit", "reached"].includes(String(o.delivery_status || "").toLowerCase())).length,
    delivered: orders.filter((o) => String(o.delivery_status || "").toLowerCase() === "delivered").length,
    value: orders.reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0),
  }), [orders]);

  const openOrder = (order) => {
    const matchedDriver = vehicles.find(
      (item) => String(item.driver_id || "") === String(order.driver_id || ""),
    );
    const matchedVehicle = vehicles.find(
      (item) => String(item.vehicle_registration_no || "") === String(order.vehicle_registration_no || ""),
    );
    setActiveOrder(order);
    setTransport({
      driver_id: order.driver_id || "",
      driver_name: order.driver_name || matchedDriver?.driver_contractor_name || matchedDriver?.driver_name || "",
      driver_mobile: order.driver_mobile || matchedDriver?.mobile_number || "",
      vehicle_registration_no: order.vehicle_registration_no || "",
      vehicle_type: order.vehicle_type || matchedVehicle?.vehicle_type || matchedVehicle?.vehicle_type_name || "",
      dispatch_date: dateInput(order.dispatch_date) || new Date().toISOString().slice(0, 10),
      expected_delivery_date: dateInput(order.expected_delivery_date),
      actual_delivery_date: dateInput(order.actual_delivery_date),
      delivery_status: order.delivery_status || "pending",
    });
  };

  const updateTransportField = (field, value) => {
    setTransport((current) => ({ ...current, [field]: value }));
  };

  const saveDeliveryAssignment = async () => {
    if (!activeOrder?.order_id) return;
    if (
      !transport.driver_id.trim() ||
      !transport.driver_name.trim() ||
      !transport.driver_mobile.trim() ||
      !transport.vehicle_registration_no.trim() ||
      !transport.vehicle_type.trim() ||
      !transport.dispatch_date ||
      !transport.expected_delivery_date
    ) {
      setError("Please complete the delivery partner, vehicle and delivery date details.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const payload = {
        order_id: activeOrder.order_id,
        driver_id: transport.driver_id.trim(),
        driver_name: transport.driver_name.trim(),
        driver_mobile: transport.driver_mobile.trim(),
        vehicle_registration_no: transport.vehicle_registration_no.trim(),
        vehicle_type: transport.vehicle_type.trim(),
        dispatch_date: transport.dispatch_date,
        expected_delivery_date: transport.expected_delivery_date,
        actual_delivery_date: transport.actual_delivery_date || null,
        delivery_status: transport.delivery_status,
      };
      const response = await apiClient.put(TRANSPORT_UPDATE_URL, payload, {
        headers: { Accept: "application/json" },
      });
      if (response.data?.status === false) {
        throw new Error(response.data.message || "Could not assign delivery partner.");
      }
      setSuccess(response.data?.message || `Delivery partner assigned to ${activeOrder.order_id}.`);
      await loadOrders();
      setActiveOrder((current) => current ? { ...current, ...payload } : current);
    } catch (err) {
      setError(errorMessage(err, "Unable to save delivery assignment."));
    } finally {
      setSaving(false);
    }
  };

  const closeOrder = () => setActiveOrder(null);
  const toggleSidebar = () => setSidebarOpen((value) => !value);

  return (
    <div className="dashboard-container market-orders-page">
      <InVentoryLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />
      <div className="main-content">
        <InVentoryHeader toggleSidebar={toggleSidebar} />
        <Container fluid className="dashboard-body dashboard-main-container mo-content">
          <div className="mo-hero">
            <div>
              <span className="mo-eyebrow">FISHERIES E-COMMERCE · FULFILMENT</span>
              <h1>Market Orders</h1>
              <p>Track customer orders, review fish items and assign delivery partners order by order.</p>
            </div>
            <Button className="mo-refresh" onClick={loadOrders} disabled={loading || saving}>
              <FaSyncAlt className={loading ? "mo-spin" : ""} /> Refresh orders
            </Button>
          </div>

          {error && <Alert variant="danger" dismissible onClose={() => setError("")}>{error}</Alert>}
          {success && <Alert variant="success" dismissible onClose={() => setSuccess("")}>{success}</Alert>}

          <Row className="g-3 mo-stat-row">
            <Col xs={6} xl={3}>
              <div className="mo-stat-card">
                <span className="mo-stat-icon total"><FaClipboardList /></span>
                <div><small>Total orders</small><strong>{stats.total}</strong></div>
              </div>
            </Col>
            <Col xs={6} xl={3}>
              <div className="mo-stat-card">
                <span className="mo-stat-icon pending"><FaBoxOpen /></span>
                <div><small>Awaiting dispatch</small><strong>{stats.pending}</strong></div>
              </div>
            </Col>
            <Col xs={6} xl={3}>
              <div className="mo-stat-card">
                <span className="mo-stat-icon transit"><FaTruck /></span>
                <div><small>On the way</small><strong>{stats.dispatched}</strong></div>
              </div>
            </Col>
            <Col xs={6} xl={3}>
              <div className="mo-stat-card">
                <span className="mo-stat-icon delivered"><FaCheckCircle /></span>
                <div><small>Delivered</small><strong>{stats.delivered}</strong></div>
              </div>
            </Col>
          </Row>

          <section className="mo-orders-section">
            <div className="mo-section-head">
              <div>
                <span className="mo-section-kicker">ORDER MANAGEMENT</span>
                <h2>Customer order queue</h2>
                <p>{filteredOrders.length} of {orders.length} orders shown · Total order value {amount(stats.value)}</p>
              </div>
              <Form.Control
                className="mo-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search order, buyer, fish or district"
                aria-label="Search customer orders"
              />
            </div>

            <div className="mo-filter-row">
              {[
                ["all", "All orders"],
                ["pending", "Awaiting dispatch"],
                ["dispatched", "Dispatched / transit"],
                ["delivered", "Delivered"],
              ].map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  className={`mo-filter-chip ${filter === key ? "active" : ""}`}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="mo-state"><Spinner animation="border" size="sm" /> Fetching customer orders...</div>
            ) : filteredOrders.length ? (
              <div className="mo-order-list">
                {filteredOrders.map((order) => (
                  <article className="mo-order-card" key={order.id || order.order_id}>
                    <div className="mo-order-accent" />
                    <div className="mo-order-main">
                      <div className="mo-order-topline">
                        <div>
                          <span className="mo-order-label">CUSTOMER ORDER</span>
                          <h3>{order.order_id || `Order #${order.id}`}</h3>
                        </div>
                        <Badge bg={statusClass(order.delivery_status)} className="mo-status-badge">
                          {String(order.delivery_status || "pending").replaceAll("_", " ")}
                        </Badge>
                      </div>
                      <div className="mo-order-meta">
                        <span><FaCalendarAlt /> Placed {dateLabel(order.created_at)}</span>
                        <span><FaUser /> Buyer {order.buyer || "—"}</span>
                        <span><FaMapMarkerAlt /> {order.district || "District not set"}</span>
                      </div>
                      <div className="mo-item-strip">
                        {(order.order_items || []).map((item) => (
                          <div className="mo-item-pill" key={item.id}>
                            <span className="mo-fish-dot"><FaBoxOpen /></span>
                            <div>
                              <strong>{item.fish_name || "Fish item"}</strong>
                              <small>{item.fish_type || "—"} · {Number(item.quantity_kg) || 0} kg</small>
                            </div>
                            <b>{amount(item.total_amount)}</b>
                          </div>
                        ))}
                        {!order.order_items?.length && <span className="mo-no-items">No order items returned.</span>}
                      </div>
                    </div>
                    <aside className="mo-order-side">
                      <div className="mo-order-total">
                        <small>ORDER TOTAL</small>
                        <strong>{amount(order.total_amount)}</strong>
                      </div>
                      <div className="mo-delivery-summary">
                        <small>DELIVERY PARTNER</small>
                        <strong>{order.driver_name || "Not assigned"}</strong>
                        <span>{order.vehicle_registration_no || "Vehicle not assigned"}</span>
                      </div>
                      <Button className="mo-open-btn" onClick={() => openOrder(order)}>
                        <FaShippingFast /> View & assign delivery
                      </Button>
                    </aside>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mo-empty">
                <span><FaClipboardList /></span>
                <h3>No customer orders found</h3>
                <p>Try another search term or change the delivery status filter.</p>
              </div>
            )}
          </section>
        </Container>
      </div>

      <Modal
        show={!!activeOrder}
        onHide={closeOrder}
        centered
        size="xl"
        scrollable
        className="mo-detail-modal"
        /* Keep the dialog above custom dashboard/sidebar stacking layers. */
        style={{ zIndex: 2060 }}
        backdropClassName="mo-detail-backdrop"
        enforceFocus
        restoreFocus
      >
        <Modal.Header closeButton>
          <div>
            <span className="mo-modal-kicker">CUSTOMER ORDER DETAILS</span>
            <Modal.Title>{activeOrder?.order_id}</Modal.Title>
          </div>
        </Modal.Header>
        <Modal.Body>
          {activeOrder && (
            <>
              <div className="mo-detail-banner">
                <div>
                  <small>ORDER VALUE</small>
                  <strong>{amount(activeOrder.total_amount)}</strong>
                </div>
                <div>
                  <small>ORDER STATUS</small>
                  <Badge bg={statusClass(activeOrder.delivery_status)}>
                    {String(activeOrder.delivery_status || "pending").replaceAll("_", " ")}
                  </Badge>
                </div>
                <div>
                  <small>BUYER REFERENCE</small>
                  <strong>{activeOrder.buyer || "—"}</strong>
                </div>
                <div>
                  <small>ORDER DATE</small>
                  <strong>{dateLabel(activeOrder.created_at)}</strong>
                </div>
              </div>

              <div className="mo-detail-columns">
                <section className="mo-detail-panel">
                  <div className="mo-panel-heading">
                    <span><FaBoxOpen /></span>
                    <div><h3>Items in this order</h3><p>{activeOrder.order_items?.length || 0} product(s)</p></div>
                  </div>
                  <div className="mo-detail-items">
                    {(activeOrder.order_items || []).map((item) => (
                      <div className="mo-detail-item" key={item.id}>
                        <div>
                          <strong>{item.fish_name}</strong>
                          <small>{item.fish_type || "—"}</small>
                        </div>
                        <div><small>Qty</small><strong>{Number(item.quantity_kg) || 0} kg</strong></div>
                        <div><small>Rate / kg</small><strong>{amount(item.unit_price)}</strong></div>
                        <div><small>Amount</small><strong>{amount(item.total_amount)}</strong></div>
                      </div>
                    ))}
                  </div>
                  <div className="mo-address-box">
                    <FaMapMarkerAlt />
                    <div><small>DELIVERY ADDRESS</small><strong>{activeOrder.delivery_address || "Address not provided"}</strong><span>{activeOrder.district || "—"}</span></div>
                  </div>
                </section>

                <section className="mo-detail-panel mo-transport-panel">
                  <div className="mo-panel-heading">
                    <span><FaTruck /></span>
                    <div><h3>Delivery assignment</h3><p>Assign or update delivery details for this order.</p></div>
                  </div>
                  <Row className="g-3">
                    <Col sm={6}>
                      <Form.Group>
                        <Form.Label>Delivery partner / Driver</Form.Label>
                        <Form.Select
                          value={transport.driver_id}
                          onChange={(e) => {
                            const selected = vehicles.find((item) => String(item.driver_id || "") === e.target.value);
                            setTransport((current) => ({
                              ...current,
                              driver_id: selected?.driver_id || "",
                              driver_name: selected?.driver_contractor_name || selected?.driver_name || "",
                              driver_mobile: selected?.mobile_number || selected?.driver_mobile || "",
                            }));
                          }}
                          disabled={vehicleLoading || !vehicles.some((item) => item.driver_id)}
                        >
                          <option value="">{vehicleLoading ? "Loading drivers..." : "Select driver"}</option>
                          {transport.driver_id && !vehicles.some((item) => String(item.driver_id || "") === String(transport.driver_id)) && (
                            <option value={transport.driver_id}>{transport.driver_name || transport.driver_id} · Existing assignment</option>
                          )}
                          {vehicles.filter((item) => item.driver_id).map((item) => (
                            <option key={`driver-${item.id ?? item.driver_id}`} value={item.driver_id}>
                              {item.driver_contractor_name || item.driver_name || "Driver"} · {item.driver_id} · {item.mobile_number || item.driver_mobile || "Mobile not available"}
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group><Form.Label>Driver name</Form.Label><Form.Control value={transport.driver_name} readOnly placeholder="Select a driver" /></Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group><Form.Label>Driver mobile</Form.Label><Form.Control type="tel" value={transport.driver_mobile} readOnly placeholder="Select a driver" /></Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group>
                        <Form.Label>Vehicle registration number</Form.Label>
                        <Form.Select
                          value={transport.vehicle_registration_no}
                          onChange={(e) => {
                            const selected = vehicles.find((item) => String(item.vehicle_registration_no || "") === e.target.value);
                            setTransport((current) => ({
                              ...current,
                              vehicle_registration_no: selected?.vehicle_registration_no || "",
                              vehicle_type: selected?.vehicle_type || selected?.vehicle_type_name || "",
                            }));
                          }}
                          disabled={vehicleLoading || !vehicles.some((item) => item.vehicle_registration_no)}
                        >
                          <option value="">{vehicleLoading ? "Loading vehicles..." : "Select vehicle"}</option>
                          {transport.vehicle_registration_no && !vehicles.some((item) => String(item.vehicle_registration_no || "") === String(transport.vehicle_registration_no)) && (
                            <option value={transport.vehicle_registration_no}>{transport.vehicle_registration_no} · Existing assignment</option>
                          )}
                          {vehicles.filter((item) => item.vehicle_registration_no).map((item) => (
                            <option key={`vehicle-${item.id ?? item.vehicle_registration_no}`} value={item.vehicle_registration_no}>
                              {item.vehicle_registration_no} · {item.vehicle_type || item.vehicle_type_name || "Vehicle"}
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group>
                        <Form.Label>Vehicle type</Form.Label>
                        <Form.Control
                          value={transport.vehicle_type}
                          placeholder="Enter vehicle type"
                          onChange={(event) =>
                            updateTransportField("vehicle_type", event.target.value)
                          }
                        />
                      </Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group><Form.Label>Delivery status</Form.Label><Form.Select value={transport.delivery_status} onChange={(e) => updateTransportField("delivery_status", e.target.value)}>
                        <option value="pending">Pending</option>
                        <option value="dispatched">Dispatched</option>
                        <option value="in_transit">In transit</option>
                        <option value="reached">Reached</option>
                        <option value="delivered">Delivered</option>
                      </Form.Select></Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group><Form.Label>Dispatch date</Form.Label><Form.Control type="date" value={transport.dispatch_date} onChange={(e) => updateTransportField("dispatch_date", e.target.value)} /></Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group><Form.Label>Expected delivery date</Form.Label><Form.Control type="date" min={transport.dispatch_date || undefined} value={transport.expected_delivery_date} onChange={(e) => updateTransportField("expected_delivery_date", e.target.value)} /></Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group><Form.Label>Actual delivery date</Form.Label><Form.Control type="date" value={transport.actual_delivery_date} onChange={(e) => updateTransportField("actual_delivery_date", e.target.value)} /></Form.Group>
                    </Col>
                  </Row>
                  {!vehicleLoading && vehicles.length === 0 && (
                    <Alert variant="warning" className="mt-3 mb-0">
                      Driver and vehicle records could not be loaded from vehicle-details/. Please check that API and try Refresh orders.
                    </Alert>
                  )}
                  <div className="mo-transport-note">
                    <FaShippingFast />
                    <span>Delivery details are saved against <b>{activeOrder.order_id}</b>, not grouped into a batch.</span>
                  </div>
                  <Button className="mo-save-assignment" onClick={saveDeliveryAssignment} disabled={saving}>
                    {saving ? <><Spinner size="sm" /> Saving assignment...</> : <><FaCheckCircle /> Save delivery assignment</>}
                  </Button>
                </section>
              </div>
            </>
          )}
        </Modal.Body>
      </Modal>
    </div>
  );
}
