import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Card, Col, Container, Form, Row, Spinner, Table } from "react-bootstrap";
import { FaBoxOpen, FaCalendarAlt, FaCheckCircle, FaMapMarkerAlt, FaPhoneAlt, FaRedoAlt, FaSearch, FaTruck, FaWeightHanging } from "react-icons/fa";
import "../../assets/css/adminleftnav.css";
import { apiClient } from "../../api";
import DeliveryHeader from "./DeliveryHeader";
import DeliveryLeftNav from "./DeliveryLeftNav";
import "./DeliveryOrders.css";

const ASSIGNED_BATCHES_URL = "delivery/assigned-batches/";
const STATUS_OPTIONS = [
  { value: "dispatched", label: "Dispatched" },
  { value: "in_transit", label: "In Transit" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
];
const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const dateText = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(number(value));
const getMessage = (error) => error?.response?.data?.message || error?.response?.data?.detail || error?.message || "Something went wrong. Please try again.";
const extractBatches = (response) => {
  const body = response?.data ?? response;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.results)) return body.results;
  return Array.isArray(body) ? body : [];
};
const statusLabel = (status) => STATUS_OPTIONS.find((item) => item.value === String(status || "").toLowerCase())?.label || (status ? String(status).replaceAll("_", " ") : "Pending");
const statusClass = (status) => `delivery-status-${String(status || "pending").toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`;

export default function FishBuyerDelivery() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedBatch, setExpandedBatch] = useState("");
  const [statusDrafts, setStatusDrafts] = useState({});
  const [savingBatch, setSavingBatch] = useState("");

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

  const fetchBatches = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const response = await apiClient.get(ASSIGNED_BATCHES_URL, { headers: { Accept: "application/json" } });
      const rows = extractBatches(response);
      const valid = rows.filter((batch) => batch && batch.batch_no);
      setBatches(valid);
      setStatusDrafts((current) => {
        const next = { ...current };
        valid.forEach((batch) => {
          if (!(batch.batch_no in next)) next[batch.batch_no] = batch.orders?.[0]?.delivery_status || batch.delivery_status || "dispatched";
        });
        return next;
      });
    } catch (err) {
      setError(getMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchBatches(); }, [fetchBatches]);

  const filteredBatches = useMemo(() => batches.filter((batch) => {
    const orders = Array.isArray(batch.orders) ? batch.orders : [];
    const currentStatus = orders[0]?.delivery_status || batch.delivery_status || "pending";
    const text = [batch.batch_no, batch.driver_name, batch.driver_id, batch.driver_mobile, batch.vehicle_registration_no, ...orders.flatMap((order) => [order.farmer_name, order.far_id, order.fish_name, order.block, order.district])].join(" ").toLowerCase();
    return text.includes(search.toLowerCase()) && (statusFilter === "all" || String(currentStatus).toLowerCase() === statusFilter);
  }), [batches, search, statusFilter]);

  const totals = useMemo(() => batches.reduce((acc, batch) => {
    const orders = Array.isArray(batch.orders) ? batch.orders : [];
    acc.orders += orders.length;
    acc.weight += orders.reduce((sum, order) => sum + number(order.weight_received), 0);
    const status = String(orders[0]?.delivery_status || batch.delivery_status || "pending").toLowerCase();
    if (status === "delivered") acc.delivered += 1; else acc.active += 1;
    return acc;
  }, { orders: 0, weight: 0, delivered: 0, active: 0 }), [batches]);

  const updateBatchStatus = async (batch) => {
    const batchNo = batch.batch_no;
    const nextStatus = statusDrafts[batchNo];
    const orders = Array.isArray(batch.orders) ? batch.orders : [];
    const currentStatus = String(orders[0]?.delivery_status || batch.delivery_status || "").toLowerCase();
    if (currentStatus === "delivered") return;
    if (!nextStatus || nextStatus === currentStatus) return;
    setSavingBatch(batchNo);
    setError("");
    setSuccess("");
    try {
      const response = await apiClient.put(ASSIGNED_BATCHES_URL, { batch_no: batchNo, delivery_status: nextStatus }, { headers: { Accept: "application/json", "Content-Type": "application/json" } });
      const body = response?.data ?? response;
      if (body?.success === false || body?.status === false) throw new Error(body?.message || "Unable to update delivery status.");
      setSuccess(`${batchNo} status updated to ${statusLabel(nextStatus)}.`);
      await fetchBatches(true);
    } catch (err) {
      setError(getMessage(err));
    } finally {
      setSavingBatch("");
    }
  };

  const toggleSidebar = () => setSidebarOpen((open) => !open);

  return (
    <div className="dashboard-container delivery-orders-page">
      <DeliveryLeftNav sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} isMobile={isMobile} isTablet={isTablet} />
      <div className="main-content">
        <DeliveryHeader toggleSidebar={toggleSidebar} />
        <Container fluid className="dashboard-body dashboard-main-container delivery-orders-body">
          <div className="delivery-page-heading">
            <div>
              <span className="delivery-eyebrow">DELIVERY MANAGEMENT</span>
              <h1 className="page-title">My Assigned Deliveries</h1>
              <p>View your assigned batches, check order details and update delivery progress.</p>
            </div>
            <Button className="delivery-refresh-btn" onClick={() => fetchBatches(true)} disabled={refreshing || loading}>
              {refreshing ? <Spinner size="sm" /> : <FaRedoAlt />} <span>Refresh</span>
            </Button>
          </div>

          {error && <Alert variant="danger" dismissible onClose={() => setError("")}>{error}</Alert>}
          {success && <Alert variant="success" dismissible onClose={() => setSuccess("")}>{success}</Alert>}

          <Row className="g-3 delivery-summary-row">
            <Col xs={6} xl={3}><Card className="delivery-stat-card"><Card.Body><div className="delivery-stat-icon blue"><FaBoxOpen /></div><div><span>Assigned Batches</span><strong>{batches.length}</strong></div></Card.Body></Card></Col>
            <Col xs={6} xl={3}><Card className="delivery-stat-card"><Card.Body><div className="delivery-stat-icon purple"><FaTruck /></div><div><span>Total Orders</span><strong>{totals.orders}</strong></div></Card.Body></Card></Col>
            <Col xs={6} xl={3}><Card className="delivery-stat-card"><Card.Body><div className="delivery-stat-icon orange"><FaWeightHanging /></div><div><span>Total Weight</span><strong>{totals.weight.toFixed(2)} kg</strong></div></Card.Body></Card></Col>
            <Col xs={6} xl={3}><Card className="delivery-stat-card"><Card.Body><div className="delivery-stat-icon green"><FaCheckCircle /></div><div><span>Delivered Batches</span><strong>{totals.delivered}</strong></div></Card.Body></Card></Col>
          </Row>

          <Card className="delivery-list-card">
            <Card.Body>
              <div className="delivery-list-toolbar">
                <div><h2>Assigned Batch List</h2><p>Each batch contains the orders assigned to your vehicle.</p></div>
                <div className="delivery-filters">
                  <div className="delivery-search"><FaSearch /><Form.Control value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search batch, farmer, fish..." /></div>
                  <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by delivery status">
                    <option value="all">All statuses</option><option value="dispatched">Dispatched</option><option value="in_transit">In Transit</option><option value="out_for_delivery">Out for Delivery</option><option value="delivered">Delivered</option>
                  </Form.Select>
                </div>
              </div>

              {loading ? <div className="delivery-loading"><Spinner animation="border" /><span>Loading your assigned batches...</span></div> : filteredBatches.length === 0 ? (
                <div className="delivery-empty"><div><FaTruck /></div><h3>No assigned batches found</h3><p>New batches assigned to you will appear here.</p></div>
              ) : (
                <div className="delivery-batch-list">
                  {filteredBatches.map((batch) => {
                    const orders = Array.isArray(batch.orders) ? batch.orders : [];
                    const batchNo = batch.batch_no;
                    const currentStatus = String(orders[0]?.delivery_status || batch.delivery_status || "pending").toLowerCase();
                    const delivered = currentStatus === "delivered";
                    const selectedStatus = statusDrafts[batchNo] ?? currentStatus;
                    const weight = orders.reduce((sum, order) => sum + number(order.weight_received), 0);
                    const value = orders.reduce((sum, order) => sum + number(order.total_amount), 0);
                    const expanded = expandedBatch === batchNo;
                    return (
                      <section className="delivery-batch-card" key={batchNo}>
                        <div className="delivery-batch-topline">
                          <div className="delivery-batch-title"><div className="delivery-batch-icon"><FaTruck /></div><div><span>Batch Number</span><h3>{batchNo}</h3></div></div>
                          <Badge className={`delivery-status-badge ${statusClass(currentStatus)}`}>{statusLabel(currentStatus)}</Badge>
                        </div>
                        <Row className="delivery-batch-info g-3">
                          <Col xs={6} md={3}><span>Driver</span><strong>{batch.driver_name || "—"}</strong><small>{batch.driver_id || ""}</small></Col>
                          <Col xs={6} md={3}><span>Contact</span><strong><FaPhoneAlt /> {batch.driver_mobile || "—"}</strong></Col>
                          <Col xs={6} md={3}><span>Vehicle</span><strong>{batch.vehicle_registration_no || "—"}</strong><small>{batch.vehicle_type || ""}</small></Col>
                          <Col xs={6} md={3}><span>Orders in Batch</span><strong>{batch.orders_count ?? orders.length}</strong></Col>
                        </Row>
                        <div className="delivery-batch-dates">
                          <span><FaCalendarAlt /> Dispatch: <b>{dateText(batch.dispatch_date)}</b></span>
                          <span><FaCalendarAlt /> Expected: <b>{dateText(batch.expected_delivery_date)}</b></span>
                          <span><FaWeightHanging /> Weight: <b>{weight.toFixed(2)} kg</b></span>
                          <span className="delivery-batch-value">Order value: <b>{money(value)}</b></span>
                        </div>
                        <div className="delivery-status-editor">
                          <div className="delivery-status-control"><Form.Label>Update delivery status</Form.Label><Form.Select value={selectedStatus} disabled={delivered || savingBatch === batchNo} onChange={(e) => setStatusDrafts((prev) => ({ ...prev, [batchNo]: e.target.value }))}>
                            {STATUS_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                          </Form.Select></div>
                          <div className="delivery-status-action">
                            {delivered ? <span className="delivery-locked-note"><FaCheckCircle /> Delivery completed — status locked</span> : <Button onClick={() => updateBatchStatus(batch)} disabled={savingBatch === batchNo || selectedStatus === currentStatus}>
                              {savingBatch === batchNo ? <><Spinner size="sm" /> Updating...</> : "Save Status"}
                            </Button>}
                            <Button variant="outline-secondary" className="delivery-view-btn" onClick={() => setExpandedBatch(expanded ? "" : batchNo)}>{expanded ? "Hide Orders" : "View Orders"} <span>{expanded ? "−" : "+"}</span></Button>
                          </div>
                        </div>
                        {expanded && <div className="delivery-orders-table-wrap">
                          <div className="delivery-orders-table-heading"><h4>Orders in {batchNo}</h4><span>{orders.length} order(s)</span></div>
                          <Table responsive className="delivery-orders-table" hover>
                            <thead><tr><th>#</th><th>Farmer / ID</th><th>Fish Details</th><th>Location</th><th>Qty.</th><th>Weight</th><th>Amount</th><th>Order Date</th></tr></thead>
                            <tbody>{orders.map((order, index) => <tr key={order.id ?? `${batchNo}-${index}`}>
                              <td>{index + 1}</td><td><strong>{order.farmer_name || "—"}</strong><small>{order.far_id || ""}</small></td>
                              <td><strong>{order.fish_name || "—"}</strong><small>{order.fish_type || ""}</small></td>
                              <td><span className="delivery-location"><FaMapMarkerAlt /> {order.block || "—"}</span><small>{order.district || ""}</small></td>
                              <td>{order.quantity_received ?? "—"}</td><td>{number(order.weight_received).toFixed(2)} kg</td><td>{money(order.total_amount)}</td><td>{dateText(order.order_date)}</td>
                            </tr>)}</tbody>
                          </Table>
                        </div>}
                      </section>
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
