import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Row,
  Spinner,
  Table,
} from "react-bootstrap";
import {
  FaFish,
  FaUsers,
  FaBoxes,
  FaShoppingCart,
  FaCheckCircle,
  FaClock,
  FaRupeeSign,
  FaWeightHanging,
  FaSyncAlt,
  FaChartPie,
  FaArrowUp,
  FaMapMarkerAlt,
  FaCalendarAlt,
} from "react-icons/fa";
import "../assets/css/adminleftnav.css";
import { apiClient } from "../api";
import InVentoryHeader from "./InVentoryHeader";
import InVentoryLeftNav from "./InVentoryLeftNav";
import "./InventoryDashBoard.css";

const API = {
  farmers: "farmers-fish-stock/",
  stock: "inventory/fish-stock/",
  orders: "fish-orders/",
  prices: "today-fish-prices/",
};

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const money = (v) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n(v));
const number = (v, digits = 0) =>
  n(v).toLocaleString("en-IN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
const unwrap = (payload) => {
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload)) return payload;
  return [];
};
const shortDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};
const norm = (v) =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const InventoryDashBoard = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [farmers, setFarmers] = useState([]);
  const [stockRows, setStockRows] = useState([]);
  const [orders, setOrders] = useState([]);
  const [prices, setPrices] = useState([]);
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

  const loadDashboard = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      apiClient.get(API.farmers, { headers: { Accept: "application/json" } }),
      apiClient.get(API.stock, { headers: { Accept: "application/json" } }),
      apiClient.get(API.orders, { headers: { Accept: "application/json" } }),
      apiClient.get(API.prices, { headers: { Accept: "application/json" } }),
    ]);

    const [farmerRes, stockRes, orderRes, priceRes] = results;
    const failures = [];
    if (farmerRes.status === "fulfilled") {
      setFarmers(
        unwrap(farmerRes.value.data).map(({ password, ...farmer }) => ({
          ...farmer,
          fish_stock: Array.isArray(farmer.fish_stock) ? farmer.fish_stock : [],
        })),
      );
    } else failures.push("Farmer fish stock");
    if (stockRes.status === "fulfilled")
      setStockRows(unwrap(stockRes.value.data));
    else failures.push("Inventory fish stock");
    if (orderRes.status === "fulfilled") setOrders(unwrap(orderRes.value.data));
    else failures.push("Fish orders");
    if (priceRes.status === "fulfilled") setPrices(unwrap(priceRes.value.data));
    else failures.push("Today's fish prices");

    if (failures.length)
      setError(
        `Could not load: ${failures.join(", ")}. Other available dashboard data is still shown.`,
      );
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);
  const toggleSidebar = () => setSidebarOpen((open) => !open);

  const metrics = useMemo(() => {
    const farmerFish = farmers.flatMap((farmer) =>
      farmer.fish_stock.map((fish) => ({
        ...fish,
        far_id: farmer.far_id || farmer.reg_no,
        farmer_name: farmer.farmer_name || farmer.name,
      })),
    );
    const submittedQty = farmerFish.reduce(
      (sum, fish) => sum + n(fish.fish_quan),
      0,
    );
    const submittedWeight = farmerFish.reduce(
      (sum, fish) => sum + n(fish.fish_weight),
      0,
    );
    const allocatedQty = stockRows.reduce(
      (sum, row) => sum + n(row.quantity_received),
      0,
    );
    const availableQty = Math.max(0, submittedQty - allocatedQty);
    const pending = stockRows.filter(
      (row) => String(row.status || "pending").toLowerCase() === "pending",
    );
    const placed = orders.filter(
      (row) => String(row.status || "").toLowerCase() === "ordered",
    );
    const orderValue = placed.reduce(
      (sum, row) => sum + n(row.total_amount),
      0,
    );
    const pendingValue = pending.reduce(
      (sum, row) => sum + n(row.total_amount),
      0,
    );
    const orderedWeight = placed.reduce(
      (sum, row) => sum + n(row.weight_received),
      0,
    );
    const batchCount = new Set(
      placed.map((row) => row.batch_no).filter(Boolean),
    ).size;
    return {
      farmerCount: farmers.length,
      submittedQty,
      submittedWeight,
      allocatedQty,
      availableQty,
      pendingCount: pending.length,
      placedCount: placed.length,
      batchCount,
      orderValue,
      pendingValue,
      orderedWeight,
      pending,
      placed,
      farmerFish,
    };
  }, [farmers, stockRows, orders]);

  const topFish = useMemo(() => {
    const grouped = new Map();
    metrics.farmerFish.forEach((fish) => {
      const key = fish.fish_name || "Other";
      grouped.set(key, (grouped.get(key) || 0) + n(fish.fish_quan));
    });
    return [...grouped.entries()]
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [metrics.farmerFish]);

  const recentOrders = useMemo(
    () =>
      [...metrics.placed]
        .sort((a, b) =>
          String(b.order_date || b.created_at || "").localeCompare(
            String(a.order_date || a.created_at || ""),
          ),
        )
        .slice(0, 6),
    [metrics.placed],
  );

  const batchSummary = useMemo(() => {
    const map = new Map();
    metrics.placed.forEach((row) => {
      const key = row.batch_no || `ORDER-${row.id}`;
      if (!map.has(key))
        map.set(key, {
          batch: key,
          date: row.order_date,
          count: 0,
          amount: 0,
          quantity: 0,
        });
      const group = map.get(key);
      group.count += 1;
      group.amount += n(row.total_amount);
      group.quantity += n(row.quantity_received);
    });
    return [...map.values()]
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
      .slice(0, 4);
  }, [metrics.placed]);

  const maxFishQty = Math.max(1, ...topFish.map((fish) => fish.qty));
  const priceRows = prices.slice(0, 6);

  return (
    <div className="dashboard-container inventory-dashboard-page">
      <InVentoryLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />
      <div className="main-content">
        <InVentoryHeader toggleSidebar={toggleSidebar} />
        <Container
          fluid
          className="dashboard-body dashboard-main-container idb-content"
        >
          <div className="idb-heading">
            <div>
              <span className="idb-eyebrow">INVENTORY MANAGEMENT</span>
              <h1>Inventory Dashboard</h1>
              <p>
                Overview of farmer supply, available fish stock, procurement and
                order performance.
              </p>
            </div>
            <Button
              className="idb-refresh"
              onClick={() => loadDashboard(true)}
              disabled={loading || refreshing}
            >
              {refreshing ? (
                <Spinner size="sm" animation="border" />
              ) : (
                <FaSyncAlt />
              )}{" "}
              Refresh Data
            </Button>
          </div>

          {error && (
            <Alert variant="warning" className="idb-alert">
              {error}
            </Alert>
          )}
          {loading ? (
            <div className="idb-loading">
              <Spinner animation="border" />{" "}
              <span>Loading inventory overview...</span>
            </div>
          ) : (
            <>
              <div className="idb-section-heading">
                <div>
                  <h2>Inventory at a glance</h2>
                  <p>Live summary from the connected inventory APIs</p>
                </div>
                <span>
                  <FaCalendarAlt /> {shortDate(new Date())}
                </span>
              </div>
              <Row className="g-3 idb-kpi-grid">
                <Col xs={6} xl={3}>
                  <Card className="idb-kpi">
                    <Card.Body>
                      <span className="idb-kpi-icon blue">
                        <FaUsers />
                      </span>
                      <div>
                        <small>Registered Farmers</small>
                        <strong>{number(metrics.farmerCount)}</strong>
                        <em>Farmers with stock records</em>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col xs={6} xl={3}>
                  <Card className="idb-kpi">
                    <Card.Body>
                      <span className="idb-kpi-icon teal">
                        <FaFish />
                      </span>
                      <div>
                        <small>Fish Submitted</small>
                        <strong>{number(metrics.submittedQty)}</strong>
                        <em>
                          {number(metrics.submittedWeight, 2)} kg submitted
                          weight
                        </em>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col xs={6} xl={3}>
                  <Card className="idb-kpi">
                    <Card.Body>
                      <span className="idb-kpi-icon green">
                        <FaBoxes />
                      </span>
                      <div>
                        <small>Available Quantity</small>
                        <strong>{number(metrics.availableQty)}</strong>
                        <em>
                          {number(metrics.allocatedQty)} units allocated to
                          inventory
                        </em>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col xs={6} xl={3}>
                  <Card className="idb-kpi">
                    <Card.Body>
                      <span className="idb-kpi-icon amber">
                        <FaClock />
                      </span>
                      <div>
                        <small>Pending Items</small>
                        <strong>{number(metrics.pendingCount)}</strong>
                        <em>{money(metrics.pendingValue)} pending value</em>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col xs={6} xl={3}>
                  <Card className="idb-kpi">
                    <Card.Body>
                      <span className="idb-kpi-icon purple">
                        <FaCheckCircle />
                      </span>
                      <div>
                        <small>Placed Items</small>
                        <strong>{number(metrics.placedCount)}</strong>
                        <em>{number(metrics.batchCount)} order batches</em>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col xs={6} xl={3}>
                  <Card className="idb-kpi">
                    <Card.Body>
                      <span className="idb-kpi-icon navy">
                        <FaRupeeSign />
                      </span>
                      <div>
                        <small>Placed Order Value</small>
                        <strong>{money(metrics.orderValue)}</strong>
                        <em>Confirmed procurement value</em>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col xs={6} xl={3}>
                  <Card className="idb-kpi">
                    <Card.Body>
                      <span className="idb-kpi-icon cyan">
                        <FaWeightHanging />
                      </span>
                      <div>
                        <small>Ordered Weight</small>
                        <strong>{number(metrics.orderedWeight, 2)} kg</strong>
                        <em>Weight in confirmed orders</em>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col xs={6} xl={3}>
                  <Card className="idb-kpi">
                    <Card.Body>
                      <span className="idb-kpi-icon rose">
                        <FaShoppingCart />
                      </span>
                      <div>
                        <small>Pending Order Value</small>
                        <strong>{money(metrics.pendingValue)}</strong>
                        <em>Awaiting confirmation</em>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>

              <Row className="g-3 idb-main-grid">
                <Col xl={7}>
                  <Card className="idb-panel h-100">
                    <Card.Body>
                      <div className="idb-panel-heading">
                        <div>
                          <h3>Farmer fish supply</h3>
                          <p>Top fish varieties by submitted quantity</p>
                        </div>
                        <span className="idb-panel-icon">
                          <FaChartPie />
                        </span>
                      </div>
                      {topFish.length ? (
                        <div className="idb-bars">
                          {topFish.map((fish) => (
                            <div className="idb-bar-row" key={fish.name}>
                              <div className="idb-bar-label">
                                <strong>{fish.name}</strong>
                                <span>{number(fish.qty)} units</span>
                              </div>
                              <div className="idb-bar-track">
                                <div
                                  className="idb-bar-fill"
                                  style={{
                                    width: `${(fish.qty / maxFishQty) * 100}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="idb-empty">
                          No farmer fish stock data available.
                        </div>
                      )}
                      <div className="idb-supply-footer">
                        <div>
                          <small>Total submitted</small>
                          <strong>{number(metrics.submittedQty)} units</strong>
                        </div>
                        <div>
                          <small>Available to add</small>
                          <strong>{number(metrics.availableQty)} units</strong>
                        </div>
                        <div>
                          <small>In inventory</small>
                          <strong>{number(metrics.allocatedQty)} units</strong>
                        </div>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col xl={5}>
                  <Card className="idb-panel h-100">
                    <Card.Body>
                      <div className="idb-panel-heading">
                        <div>
                          <h3>Order status</h3>
                          <p>Current procurement workload</p>
                        </div>
                        <span className="idb-panel-icon">
                          <FaShoppingCart />
                        </span>
                      </div>
                      <div className="idb-status-overview">
                        <div className="idb-status-item pending">
                          <span>
                            <FaClock />
                          </span>
                          <div>
                            <small>Pending items</small>
                            <strong>{number(metrics.pendingCount)}</strong>
                          </div>
                          <b>{money(metrics.pendingValue)}</b>
                        </div>
                        <div className="idb-status-item placed">
                          <span>
                            <FaCheckCircle />
                          </span>
                          <div>
                            <small>Placed items</small>
                            <strong>{number(metrics.placedCount)}</strong>
                          </div>
                          <b>{money(metrics.orderValue)}</b>
                        </div>
                      </div>
                      <div className="idb-order-note">
                        <FaArrowUp /> {number(metrics.batchCount)} confirmed
                        batch(es) recorded
                      </div>
                      <div className="idb-batch-list">
                        {batchSummary.map((batch) => (
                          <div className="idb-batch-row" key={batch.batch}>
                            <div>
                              <strong>{batch.batch}</strong>
                              <small>
                                {shortDate(batch.date)} · {batch.count} items ·{" "}
                                {batch.quantity} units
                              </small>
                            </div>
                            <b>{money(batch.amount)}</b>
                          </div>
                        ))}
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>

              <Row className="g-3 idb-bottom-grid">
                <Col xl={7}>
                  <Card className="idb-panel h-100">
                    <Card.Body>
                      <div className="idb-panel-heading">
                        <div>
                          <h3>Recent placed orders</h3>
                          <p>Latest confirmed fish procurement entries</p>
                        </div>
                        <Badge bg="success">{metrics.placedCount} placed</Badge>
                      </div>
                      {recentOrders.length ? (
                        <div className="idb-table-wrap">
                          <Table
                            responsive
                            className="idb-table align-middle mb-0"
                          >
                            <thead>
                              <tr>
                                <th>Fish</th>
                                <th>Batch</th>
                                <th>Farmer</th>
                                <th>Quantity</th>
                                <th>Amount</th>
                                <th>Order Date</th>
                              </tr>
                            </thead>
                            <tbody>
                              {recentOrders.map((row) => (
                                <tr key={row.id}>
                                  <td>
                                    <strong>{row.fish_name || "—"}</strong>
                                    <small>{row.fish_type || "—"}</small>
                                  </td>
                                  <td>
                                    <Badge className="idb-batch-badge">
                                      {row.batch_no || "—"}
                                    </Badge>
                                  </td>
                                  <td>
                                    {row.farmer_name || "—"}
                                    <small>{row.far_id || ""}</small>
                                  </td>
                                  <td>
                                    {number(row.quantity_received)}{" "}
                                    <small>units</small>
                                  </td>
                                  <td className="idb-amount">
                                    {money(row.total_amount)}
                                  </td>
                                  <td>{shortDate(row.order_date)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
                        </div>
                      ) : (
                        <div className="idb-empty">No placed orders found.</div>
                      )}
                    </Card.Body>
                  </Card>
                </Col>
                <Col xl={5}>
                  <Card className="idb-panel h-100">
                    <Card.Body>
                      <div className="idb-panel-heading">
                        <div>
                          <h3>Today's fish prices</h3>
                          <p>Reference rates from price list</p>
                        </div>
                        <span className="idb-panel-icon">
                          <FaRupeeSign />
                        </span>
                      </div>
                      {priceRows.length ? (
                        <div className="idb-price-list">
                          {priceRows.map((price, index) => (
                            <div
                              className="idb-price-row"
                              key={price.id || `${price.fish_name}-${index}`}
                            >
                              <span className="idb-price-fish">
                                <FaFish />
                              </span>
                              <div>
                                <strong>
                                  {price.fish_name || price.name || "Fish"}
                                </strong>
                                <small>
                                  {price.fish_type ||
                                    price.fish_size ||
                                    "Base price"}
                                </small>
                              </div>
                              <b>
                                {money(
                                  price.base_price_perkg ||
                                    price.base_price_per_kg ||
                                    price.price_per_kg,
                                )}
                                <small>/ kg</small>
                              </b>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="idb-empty">
                          No fish price data available.
                        </div>
                      )}
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
              <div className="idb-footer-note">
                <FaMapMarkerAlt /> Inventory summary combines farmer
                submissions, inventory stock, confirmed orders and today's fish
                prices.
              </div>
            </>
          )}
        </Container>
      </div>
    </div>
  );
};

export default InventoryDashBoard;
