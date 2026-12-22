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
  Table,
} from "react-bootstrap";
import {
  FaCheckCircle,
  FaClipboardList,
  FaEdit,
  FaEye,
  FaShoppingCart,
  FaSyncAlt,
  FaTrash,
} from "react-icons/fa";
import { apiClient } from "../api";
import "../assets/css/adminleftnav.css";
import InVentoryHeader from "./InVentoryHeader";
import InVentoryLeftNav from "./InVentoryLeftNav";
import "./InventoryOrders.css";

const STOCK_URL = "inventory/fish-stock/";
const ORDERS_URL = "fish-orders/";
const VEHICLE_DETAILS_URL = "vehicle-details/";
const BATCH_TRANSPORT_URL = "fish-orders/batch-transportation/";
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const money = (v) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num(v));
const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
const dateLabel = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? v
    : d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};
const rowsFrom = (p) =>
  Array.isArray(p?.data?.data)
    ? p.data.data
    : Array.isArray(p?.data)
      ? p.data
      : Array.isArray(p)
        ? p
        : [];
const errText = (e, fallback) =>
  e?.response?.data?.message ||
  e?.response?.data?.detail ||
  e?.message ||
  fallback;

export default function InventoryOrders() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [stockRows, setStockRows] = useState([]);
  const [orders, setOrders] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [transportSaving, setTransportSaving] = useState(false);
  const [transportForm, setTransportForm] = useState({ driverId: "", vehicleId: "", dispatchDate: todayISO(), expectedDeliveryDate: "", deliveryStatus: "dispatched", remarks: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("cart");
  const [selectedIds, setSelectedIds] = useState([]);
  const [editItem, setEditItem] = useState(null);
  const [detailItem, setDetailItem] = useState(null);
  const [placedGroup, setPlacedGroup] = useState(null);
  const [form, setForm] = useState({
    quantity_received: "",
    weight_received: "",
    purchase_rate_per_kg: "",
    remarks: "",
  });

  useEffect(() => {
    const resize = () => {
      const w = window.innerWidth;
      setIsMobile(w < 768);
      setIsTablet(w >= 768 && w < 1024);
      setSidebarOpen(w >= 1024);
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [stockRes, orderRes, farmerRes, vehicleRes] = await Promise.all([
        apiClient.get(STOCK_URL, { headers: { Accept: "application/json" } }),
        apiClient.get(ORDERS_URL, { headers: { Accept: "application/json" } }),
        apiClient.get("farmers-fish-stock/", {
          headers: { Accept: "application/json" },
        }),
        apiClient.get(VEHICLE_DETAILS_URL, { headers: { Accept: "application/json" } }),
      ]);
      if (stockRes.data?.status === false)
        throw new Error(
          stockRes.data.message || "Could not load inventory stock.",
        );
      if (orderRes.data?.status === false)
        throw new Error(
          orderRes.data.message || "Could not load placed orders.",
        );
      setStockRows(rowsFrom(stockRes.data));
      setOrders(rowsFrom(orderRes.data));
      setVehicles(rowsFrom(vehicleRes.data).filter((v) => v.is_active !== false));
      setFarmers(
        rowsFrom(farmerRes.data).map(({ password, ...farmer }) => farmer),
      );
    } catch (e) {
      setError(errText(e, "Unable to load inventory orders."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    loadData();
  }, [loadData]);

  const pending = useMemo(
    () =>
      stockRows.filter(
        (r) => String(r.status || "pending").toLowerCase() === "pending",
      ),
    [stockRows],
  );
  const placed = useMemo(
    () =>
      orders.filter((r) => String(r.status || "").toLowerCase() === "ordered"),
    [orders],
  );
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? pending.filter((r) =>
          [
            r.farmer_name,
            r.far_id,
            r.fish_name,
            r.fish_type,
            r.block,
            r.district,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q),
        )
      : pending;
  }, [pending, search]);
  // Backend `batch_no` groups all items confirmed in the same order.
  const placedGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? placed.filter((r) =>
          [
            r.batch_no,
            r.farmer_name,
            r.far_id,
            r.fish_name,
            r.fish_type,
            r.block,
            r.district,
            r.order_date,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q),
        )
      : placed;
    const groups = new Map();
    filtered.forEach((row) => {
      // batch_no identifies all fish items confirmed in the same order.
      const key = String(row.batch_no || "BATCH NOT AVAILABLE");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    });
    return [...groups.entries()].map(([batchNo, items]) => ({
      batchNo,
      items,
      date: items.find((item) => item.order_date)?.order_date,
      quantity: items.reduce(
        (sum, item) => sum + num(item.quantity_received),
        0,
      ),
      weight: items.reduce((sum, item) => sum + num(item.weight_received), 0),
      total: items.reduce((sum, item) => sum + num(item.total_amount), 0),
      farmers: [
        ...new Set(items.map((item) => item.farmer_name).filter(Boolean)),
      ],
    }));
  }, [placed, search]);
  const selectedValue = pending
    .filter((r) => selectedIds.includes(r.id))
    .reduce((s, r) => s + num(r.total_amount), 0);

  const openEdit = (r) => {
    setDetailItem(null);
    setPlacedGroup(null);
    setEditItem(r);
    setForm({
      quantity_received: String(r.quantity_received ?? ""),
      weight_received: String(r.weight_received ?? ""),
      purchase_rate_per_kg: String(r.purchase_rate_per_kg ?? ""),
      remarks: r.remarks || "",
    });
  };
  const saveEdit = async () => {
    if (!editItem) return;
    const qty = num(form.quantity_received),
      weight = num(form.weight_received),
      rate = num(form.purchase_rate_per_kg);
    if (!Number.isInteger(qty) || qty < 1 || weight < 0 || rate < 0) {
      setError("Enter a valid quantity, weight and rate.");
      return;
    }
    const farmer = farmers.find(
      (f) => (f.far_id || f.reg_no) === editItem.far_id,
    );
    const sourceFish = farmer?.fish_stock?.find(
      (fish) =>
        String(fish.fish_name || "")
          .trim()
          .toLowerCase() ===
          String(editItem.fish_name || "")
            .trim()
            .toLowerCase() &&
        String(fish.fish_type || "")
          .trim()
          .toLowerCase() ===
          String(editItem.fish_type || "")
            .trim()
            .toLowerCase(),
    );
    if (sourceFish) {
      const allocatedElsewhere = stockRows
        .filter(
          (r) =>
            r.id !== editItem.id &&
            String(r.far_id) === String(editItem.far_id) &&
            String(r.fish_name || "")
              .trim()
              .toLowerCase() ===
              String(editItem.fish_name || "")
                .trim()
                .toLowerCase() &&
            String(r.fish_type || "")
              .trim()
              .toLowerCase() ===
              String(editItem.fish_type || "")
                .trim()
                .toLowerCase(),
        )
        .reduce((sum, r) => sum + num(r.quantity_received), 0);
      const maxAllowed = Math.max(
        0,
        num(sourceFish.fish_quan) - allocatedElsewhere,
      );
      if (qty > maxAllowed) {
        setError(
          `Only ${maxAllowed} quantity is available for this fish. Other pending/placed orders are already deducted.`,
        );
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      const res = await apiClient.put(
        STOCK_URL,
        {
          id: editItem.id,
          quantity_received: qty,
          weight_received: weight.toFixed(2),
          purchase_rate_per_kg: rate.toFixed(2),
          total_amount: (weight * rate).toFixed(2),
          purchase_date: editItem.purchase_date || todayISO(),
          remarks: form.remarks,
        },
        { headers: { Accept: "application/json" } },
      );
      if (res.data?.status === false)
        throw new Error(res.data.message || "Update failed.");
      setEditItem(null);
      setSuccess("Pending item updated.");
      await loadData();
    } catch (e) {
      setError(errText(e, "Unable to update item."));
    } finally {
      setSaving(false);
    }
  };
  const deleteSelected = async () => {
    if (!selectedIds.length) {
      setError("Select pending items to remove.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await apiClient.delete(STOCK_URL, {
        data: { stock_ids: selectedIds },
        headers: { Accept: "application/json" },
      });
      if (res.data?.status === false)
        throw new Error(res.data.message || "Delete failed.");
      setSelectedIds([]);
      setSuccess("Selected pending items removed.");
      await loadData();
    } catch (e) {
      setError(errText(e, "Unable to remove selected items."));
    } finally {
      setSaving(false);
    }
  };
  const confirmSelected = async () => {
    const chosen = pending.filter((r) => selectedIds.includes(r.id));
    if (!chosen.length) {
      setError("Select pending items to confirm.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await apiClient.put(
        ORDERS_URL,
        {
          stock_ids: chosen.map((row) => row.id),
          order_date: todayISO(),
        },
        { headers: { Accept: "application/json" } },
      );
      if (res.data?.status === false) {
        throw new Error(res.data.message || "Could not confirm selected orders.");
      }
      setSelectedIds([]);
      setTab("placed");
      setSuccess(res.data?.message || `${chosen.length} item(s) confirmed successfully.`);
      await loadData();
    } catch (e) {
      setError(errText(e, "Unable to confirm selected orders. Please refresh and verify the order status."));
      await loadData();
    } finally {
      setSaving(false);
    }
  };
  const assignTransportation = async () => {
    if (!placedGroup?.batchNo) return;
    const driver = vehicles.find((v) => String(v.id) === String(transportForm.driverId));
    const vehicle = vehicles.find((v) => String(v.id) === String(transportForm.vehicleId));
    if (!driver || !vehicle) {
      setError("Please select both a delivery partner and a vehicle.");
      return;
    }
    if (!transportForm.dispatchDate || !transportForm.expectedDeliveryDate) {
      setError("Please select dispatch and expected delivery dates.");
      return;
    }
    setTransportSaving(true);
    setError("");
    setSuccess("");
    try {
      const response = await apiClient.put(BATCH_TRANSPORT_URL, {
        batch_no: placedGroup.batchNo,
        driver_id: driver.driver_id,
        driver_name: driver.driver_contractor_name,
        driver_mobile: driver.mobile_number,
        vehicle_registration_no: vehicle.vehicle_registration_no,
        vehicle_type: vehicle.vehicle_type || vehicle.vehicle_type_name || "Vehicle",
        dispatch_date: transportForm.dispatchDate,
        expected_delivery_date: transportForm.expectedDeliveryDate,
        delivery_status: transportForm.deliveryStatus,
        transportation_remarks: transportForm.remarks,
      }, { headers: { Accept: "application/json" } });
      if (response.data?.status === false) throw new Error(response.data.message || "Could not assign delivery partner.");
      const assignedFields = {
        driver_id: driver.driver_id,
        driver_name: driver.driver_contractor_name,
        driver_mobile: driver.mobile_number,
        vehicle_registration_no: vehicle.vehicle_registration_no,
        vehicle_type: vehicle.vehicle_type || vehicle.vehicle_type_name || "Vehicle",
        dispatch_date: transportForm.dispatchDate,
        expected_delivery_date: transportForm.expectedDeliveryDate,
        delivery_status: transportForm.deliveryStatus,
        transportation_remarks: transportForm.remarks,
      };
      setPlacedGroup((current) => current ? ({ ...current, items: current.items.map((item) => ({ ...item, ...assignedFields })) }) : current);
      setSuccess(response.data?.message || `Delivery partner assigned to ${placedGroup.batchNo}.`);
      await loadData();
    } catch (e) {
      setError(errText(e, "Unable to assign delivery partner."));
    } finally {
      setTransportSaving(false);
    }
  };
  const openPlacedGroup = (group) => {
    const first = group.items[0] || {};
    const existingDriver = vehicles.find((v) => String(v.driver_id) === String(first.driver_id));
    const existingVehicle = vehicles.find((v) => String(v.vehicle_registration_no) === String(first.vehicle_registration_no));
    setTransportForm({
      driverId: existingDriver ? String(existingDriver.id) : "",
      vehicleId: existingVehicle ? String(existingVehicle.id) : "",
      dispatchDate: first.dispatch_date || todayISO(),
      expectedDeliveryDate: first.expected_delivery_date || "",
      deliveryStatus: first.delivery_status || "dispatched",
      remarks: first.transportation_remarks || "",
    });
    setEditItem(null);
    setDetailItem(null);
    setPlacedGroup(group);
  };

  const toggleOne = (id) =>
    setSelectedIds((old) =>
      old.includes(id) ? old.filter((x) => x !== id) : [...old, id],
    );
  const toggleAll = () => {
    const ids = visible.map((r) => r.id);
    setSelectedIds((old) =>
      ids.every((id) => old.includes(id))
        ? old.filter((id) => !ids.includes(id))
        : [...new Set([...old, ...ids])],
    );
  };
  const toggleSidebar = () => setSidebarOpen((v) => !v);

  return (
    <div className="dashboard-container inventory-orders-page">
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
          className="dashboard-body dashboard-main-container io-content"
        >
          <div className="io-heading">
            <div>
              <span className="io-eyebrow">INVENTORY · PROCUREMENT</span>
              <h1>Inventory Orders</h1>
              <p>
                Your cart, pending procurement and confirmed fish orders in one
                place.
              </p>
            </div>
            <Button
              className="io-refresh"
              onClick={loadData}
              disabled={loading || saving}
            >
              <FaSyncAlt /> Refresh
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
          <Row className="g-3 io-stats">
            <Col xs={6} xl={3}>
              <div className="io-stat">
                <span className="io-stat-icon cart">
                  <FaShoppingCart />
                </span>
                <div>
                  <small>Pending Items</small>
                  <strong>{pending.length}</strong>
                </div>
              </div>
            </Col>
            <Col xs={6} xl={3}>
              <div className="io-stat">
                <span className="io-stat-icon placed">
                  <FaCheckCircle />
                </span>
                <div>
                  <small>Order History</small>
                  <strong>{placed.length}</strong>
                </div>
              </div>
            </Col>
            <Col xs={6} xl={3}>
              <div className="io-stat">
                <span className="io-stat-icon fish">
                  <FaClipboardList />
                </span>
                <div>
                  <small>Pending Quantity</small>
                  <strong>
                    {pending.reduce((s, r) => s + num(r.quantity_received), 0)}
                  </strong>
                </div>
              </div>
            </Col>
            <Col xs={6} xl={3}>
              <div className="io-stat">
                <span className="io-stat-icon amount">₹</span>
                <div>
                  <small>Selected Value</small>
                  <strong>{money(selectedValue)}</strong>
                </div>
              </div>
            </Col>
          </Row>
          <Card className="io-panel">
            <Card.Body>
              <div className="io-toolbar">
                <div>
                  <h2>{tab === "cart" ? "Your Cart" : "Order History"}</h2>
                  <p>
                    {tab === "cart"
                      ? "Review or edit items before placing your order."
                      : "Orders confirmed by inventory."}
                  </p>
                </div>
                <div className="io-tools">
                  <Form.Control
                    className="io-search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search farmer, fish, ID..."
                  />
                  <div className="io-tabs">
                    <Button
                      className={tab === "cart" ? "active" : ""}
                      onClick={() => setTab("cart")}
                    >
                      Cart <Badge>{pending.length}</Badge>
                    </Button>
                    <Button
                      className={tab === "placed" ? "active" : ""}
                      onClick={() => setTab("placed")}
                    >
                      Placed <Badge>{placed.length}</Badge>
                    </Button>
                  </div>
                </div>
              </div>
              {tab === "cart" && (
                <div className="io-cart-actions">
                  <Form.Check
                    type="checkbox"
                    label="Select all visible"
                    checked={
                      visible.length > 0 &&
                      visible.every((r) => selectedIds.includes(r.id))
                    }
                    onChange={toggleAll}
                  />
                  <div>
                    <Button
                      className="io-delete"
                      onClick={deleteSelected}
                      disabled={saving || !selectedIds.length}
                    >
                      <FaTrash /> Remove selected
                    </Button>
                    <Button
                      className="io-confirm"
                      onClick={confirmSelected}
                      disabled={saving || !selectedIds.length}
                    >
                      <FaCheckCircle /> Confirm selected
                    </Button>
                  </div>
                </div>
              )}
              {loading ? (
                <div className="io-loading">
                  <Spinner animation="border" size="sm" /> Loading orders...
                </div>
              ) : tab === "cart" ? (
                visible.length ? (
                  <div className="io-card-grid">
                    {visible.map((r) => (
                      <Card className="io-order-card" key={r.id}>
                        <Card.Body>
                          <div className="io-card-top">
                            <div className="io-card-fish">
                              <span className="io-fish-icon">
                                <FaClipboardList />
                              </span>
                              <div>
                                <small>FISH STOCK #{r.id}</small>
                                <h3>{r.fish_name || "Fish item"}</h3>
                                <span>
                                  {r.fish_type || "Type not specified"}
                                </span>
                              </div>
                            </div>
                            <Badge className="io-status pending">
                              {r.status || "pending"}
                            </Badge>
                          </div>
                          <div className="io-card-facts">
                            <div>
                              <small>Farmer</small>
                              <strong>{r.farmer_name || "—"}</strong>
                            </div>
                            <div>
                              <small>Quantity</small>
                              <strong>
                                {num(r.quantity_received)} <em>units</em>
                              </strong>
                            </div>
                            <div>
                              <small>Weight</small>
                              <strong>
                                {num(r.weight_received).toFixed(2)} kg
                              </strong>
                            </div>
                          </div>
                          <div className="io-card-bottom">
                            <div>
                              <small>Total purchase value</small>
                              <strong>{money(r.total_amount)}</strong>
                            </div>
                            <div className="io-card-actions">
                              <Form.Check
                                aria-label="Select item"
                                checked={selectedIds.includes(r.id)}
                                onChange={() => toggleOne(r.id)}
                              />
                              <Button
                                className="io-edit"
                                onClick={() => openEdit(r)}
                              >
                                <FaEdit /> Edit
                              </Button>
                              <Button
                                className="io-view"
                                onClick={() => { setEditItem(null); setPlacedGroup(null); setDetailItem(r); }}
                              >
                                <FaEye /> View details
                              </Button>
                            </div>
                          </div>
                        </Card.Body>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="io-empty">
                    <FaShoppingCart />
                    <h3>Your cart is empty</h3>
                    <p>
                      Go to Farmer Fish Stock, open View Stock and add available
                      fish.
                    </p>
                  </div>
                )
              ) : placedGroups.length ? (
                <div className="io-placed-groups">
                  {placedGroups.map((group) => (
                    <Card className="io-placed-group-card" key={group.id}>
                      <Card.Body>
                        <div className="io-placed-group-icon">
                          <FaClipboardList />
                        </div>
                        <div className="io-placed-group-main">
                          <small>ORDER PLACED ON</small>
                          <h3>{dateLabel(group.date)}</h3>
                          <p>
                            Batch {group.batchNo} · {group.items.length} item(s)
                            · {group.farmers.length} farmer(s) ·{" "}
                            {group.quantity} units · {group.weight.toFixed(2)}{" "}
                            kg
                          </p>
                        </div>
                        <div className="io-placed-group-total">
                          <small>Order value</small>
                          <strong>{money(group.total)}</strong>
                          <Button
                            className="io-view"
                            onClick={() => openPlacedGroup(group)}
                          >
                            <FaEye /> View order
                          </Button>
                        </div>
                        <Badge className="io-status ordered">
                          {group.items[0]?.delivery_status || "Order placed"}
                        </Badge>
                      </Card.Body>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="io-empty">
                  <FaShoppingCart />
                  <h3>No placed orders yet</h3>
                  <p>Confirmed orders will appear here.</p>
                </div>
              )}
              <div className="io-foot">
                Showing{" "}
                <b>{tab === "cart" ? visible.length : placedGroups.length}</b>{" "}
                {tab === "cart" ? "pending items" : "orders"}{" "}
                <span>Inventory stock register</span>
              </div>
            </Card.Body>
          </Card>
        </Container>
      </div>
      <Modal
        show={!!placedGroup}
        container={document.body}
        backdrop="static"
        keyboard
        enforceFocus={false}
        onHide={() => setPlacedGroup(null)}
        centered
        size="xl"
        className="io-detail-modal io-batch-modal"
        backdropClassName="io-modal-backdrop"
      >
        <Modal.Header closeButton>
          <Modal.Title>
            Order {placedGroup?.batchNo} · {dateLabel(placedGroup?.date)}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {placedGroup && (
            <>
              <div className="io-batch-summary">
                <div>
                  <small>BATCH NUMBER</small>
                  <strong>{placedGroup.batchNo}</strong>
                </div>
                <div>
                  <small>STATUS</small>
                  <strong>{placedGroup.items[0]?.delivery_status || "Order placed"}</strong>
                </div>
                <div>
                  <small>ITEMS</small>
                  <strong>{placedGroup.items.length}</strong>
                </div>
                <div>
                  <small>QUANTITY</small>
                  <strong>{placedGroup.quantity} units</strong>
                </div>
                <div>
                  <small>WEIGHT</small>
                  <strong>{placedGroup.weight.toFixed(2)} kg</strong>
                </div>
                <div>
                  <small>ORDER VALUE</small>
                  <strong>{money(placedGroup.total)}</strong>
                </div>
              </div>
              <section className="io-transport-panel">
                <div className="io-transport-heading">
                  <div><h4>Delivery partner & vehicle</h4><p>Assign a driver and vehicle to this batch.</p></div>
                  <Badge bg="info">{placedGroup.items[0]?.delivery_status || "Not dispatched"}</Badge>
                </div>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Label>Delivery partner / Driver</Form.Label>
                    <Form.Select value={transportForm.driverId} onChange={(e) => setTransportForm((f) => ({ ...f, driverId: e.target.value }))}>
                      <option value="">Select driver</option>
                      {vehicles.map((v) => <option key={`driver-${v.id}`} value={v.id}>{v.driver_contractor_name || v.driver_name || "Driver"} · {v.driver_id} · {v.mobile_number}</option>)}
                    </Form.Select>
                  </Col>
                  <Col md={6}>
                    <Form.Label>Vehicle registration number</Form.Label>
                    <Form.Select value={transportForm.vehicleId} onChange={(e) => setTransportForm((f) => ({ ...f, vehicleId: e.target.value }))}>
                      <option value="">Select vehicle</option>
                      {vehicles.map((v) => <option key={`vehicle-${v.id}`} value={v.id}>{v.vehicle_registration_no} · {v.vehicle_type || v.vehicle_type_name || "Vehicle"}</option>)}
                    </Form.Select>
                  </Col>
                  <Col md={6}><Form.Label>Dispatch date</Form.Label><Form.Control type="date" value={transportForm.dispatchDate} onChange={(e) => setTransportForm((f) => ({ ...f, dispatchDate: e.target.value }))} /></Col>
                  <Col md={6}><Form.Label>Expected delivery date</Form.Label><Form.Control type="date" min={transportForm.dispatchDate} value={transportForm.expectedDeliveryDate} onChange={(e) => setTransportForm((f) => ({ ...f, expectedDeliveryDate: e.target.value }))} /></Col>
                  <Col md={6}><Form.Label>Delivery status</Form.Label><Form.Select value={transportForm.deliveryStatus} onChange={(e) => setTransportForm((f) => ({ ...f, deliveryStatus: e.target.value }))}><option value="dispatched">Dispatched</option><option value="in_transit">In transit</option><option value="reached">Reached</option><option value="delivered">Delivered</option></Form.Select></Col>
                  <Col md={6}><Form.Label>Transportation remarks</Form.Label><Form.Control value={transportForm.remarks} onChange={(e) => setTransportForm((f) => ({ ...f, remarks: e.target.value }))} placeholder="Enter transportation remarks" /></Col>
                </Row>
                <div className="io-transport-current">
                  <span><b>Driver:</b> {placedGroup.items[0]?.driver_name || "Not assigned"}</span>
                  <span><b>Mobile:</b> {placedGroup.items[0]?.driver_mobile || "—"}</span>
                  <span><b>Vehicle:</b> {placedGroup.items[0]?.vehicle_registration_no || "—"}</span>
                  <span><b>Expected:</b> {dateLabel(placedGroup.items[0]?.expected_delivery_date)}</span>
                  <span><b>Actual delivery:</b> {dateLabel(placedGroup.items[0]?.actual_delivery_date)}</span>
                </div>
                <div className="io-transport-actions"><Button onClick={assignTransportation} disabled={transportSaving || !vehicles.length}>{transportSaving ? <><Spinner size="sm" /> Saving...</> : "Save delivery assignment"}</Button></div>
                {!vehicles.length && <small className="text-muted">No active drivers or vehicles found in vehicle-details API.</small>}
              </section>
              <div className="io-batch-list">
                {placedGroup.items.map((item, index) => (
                  <div className="io-batch-item" key={`${item.id}-${index}`}>
                    <div className="io-batch-item-heading">
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      <div>
                        <h4>{item.fish_name || "Fish item"}</h4>
                        <small>
                          {item.fish_type || "—"} · Stock #
                          {item.stock_id || item.id}
                        </small>
                      </div>
                      <strong>{money(item.total_amount)}</strong>
                    </div>
                    <div className="io-batch-item-grid">
                      {[
                        ["Farmer", item.farmer_name],
                        ["Farmer ID", item.far_id],
                        [
                          "Block / District",
                          [item.block, item.district]
                            .filter(Boolean)
                            .join(" / "),
                        ],
                        ["Quantity", `${num(item.quantity_received)} units`],
                        [
                          "Weight",
                          `${num(item.weight_received).toFixed(2)} kg`,
                        ],
                        ["Rate / kg", money(item.purchase_rate_per_kg)],
                        ["Purchase Date", dateLabel(item.purchase_date)],
                        ["Remarks", item.remarks],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <small>{k}</small>
                          <strong>{v || "—"}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setPlacedGroup(null)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
      <Modal
        show={!!detailItem}
        container={document.body}
        backdrop="static"
        keyboard
        enforceFocus={false}
        onHide={() => setDetailItem(null)}
        centered
        className="io-detail-modal"
        backdropClassName="io-modal-backdrop"
      >
        <Modal.Header closeButton>
          <Modal.Title>Order Item Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detailItem && (
            <>
              <div className="io-detail-hero">
                <span>
                  <FaClipboardList />
                </span>
                <div>
                  <h3>{detailItem.fish_name}</h3>
                  <p>
                    {detailItem.fish_type || "—"} · Stock #{detailItem.id}
                  </p>
                </div>
                <Badge
                  className={`io-status ${String(detailItem.status).toLowerCase() === "ordered" ? "ordered" : "pending"}`}
                >
                  {detailItem.status || "pending"}
                </Badge>
              </div>
              <div className="io-detail-grid">
                {[
                  ["Farmer Name", detailItem.farmer_name],
                  ["Farmer ID", detailItem.far_id],
                  ["Block", detailItem.block],
                  ["District", detailItem.district],
                  ["Quantity", `${num(detailItem.quantity_received)} units`],
                  [
                    "Weight Received",
                    `${num(detailItem.weight_received).toFixed(2)} kg`,
                  ],
                  [
                    "Purchase Rate / kg",
                    money(detailItem.purchase_rate_per_kg),
                  ],
                  ["Total Amount", money(detailItem.total_amount)],
                  ["Purchase Date", dateLabel(detailItem.purchase_date)],
                  ["Order Date", dateLabel(detailItem.order_date)],
                  ["Created By", detailItem.created_by],
                  ["Updated By", detailItem.updated_by],
                  ["Created At", dateLabel(detailItem.created_at)],
                  ["Last Updated", dateLabel(detailItem.updated_at)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <small>{k}</small>
                    <strong>{v || "—"}</strong>
                  </div>
                ))}
              </div>
              {detailItem.remarks && (
                <div className="io-detail-remarks">
                  <small>Remarks</small>
                  <p>{detailItem.remarks}</p>
                </div>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setDetailItem(null)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
      <Modal
        show={!!editItem}
        container={document.body}
        backdrop="static"
        keyboard
        enforceFocus={false}
        onHide={() => !saving && setEditItem(null)}
        centered
        className="io-edit-modal"
        backdropClassName="io-modal-backdrop"
      >
        <Modal.Header closeButton>
          <Modal.Title>Update Pending Item</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {editItem && (
            <div className="io-edit-context">
              <strong>{editItem.fish_name}</strong>
              <span>
                {editItem.farmer_name} · {editItem.far_id}
              </span>
            </div>
          )}
          <Form>
            <Row className="g-3">
              <Col sm={6}>
                <Form.Group>
                  <Form.Label>Quantity</Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    value={form.quantity_received}
                    onChange={(e) =>
                      setForm((v) => ({
                        ...v,
                        quantity_received: e.target.value,
                      }))
                    }
                  />
                </Form.Group>
              </Col>
              <Col sm={6}>
                <Form.Group>
                  <Form.Label>Weight received</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.weight_received}
                    onChange={(e) =>
                      setForm((v) => ({
                        ...v,
                        weight_received: e.target.value,
                      }))
                    }
                  />
                </Form.Group>
              </Col>
              <Col sm={6}>
                <Form.Group>
                  <Form.Label>Purchase rate / kg</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.purchase_rate_per_kg}
                    onChange={(e) =>
                      setForm((v) => ({
                        ...v,
                        purchase_rate_per_kg: e.target.value,
                      }))
                    }
                  />
                </Form.Group>
              </Col>
              <Col sm={6}>
                <Form.Group>
                  <Form.Label>Purchase date (automatic)</Form.Label>
                  <Form.Control
                    value={dateLabel(editItem?.purchase_date || todayISO())}
                    disabled
                  />
                </Form.Group>
              </Col>
              <Col xs={12}>
                <Form.Group>
                  <Form.Label>Remarks</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={form.remarks}
                    onChange={(e) =>
                      setForm((v) => ({ ...v, remarks: e.target.value }))
                    }
                  />
                </Form.Group>
              </Col>
            </Row>
            <div className="io-modal-total">
              Total amount{" "}
              <strong>
                {money(
                  num(form.weight_received) * num(form.purchase_rate_per_kg),
                )}
              </strong>
            </div>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="light"
            onClick={() => setEditItem(null)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button className="io-confirm" onClick={saveEdit} disabled={saving}>
            {saving ? <Spinner size="sm" animation="border" /> : "Save Changes"}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
