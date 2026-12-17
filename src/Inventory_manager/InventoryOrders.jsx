import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Card, Col, Container, Form, Modal, Row, Spinner, Table } from "react-bootstrap";
import { FaCheckCircle, FaClipboardList, FaEdit, FaEye, FaShoppingCart, FaSyncAlt, FaTrash } from "react-icons/fa";
import { apiClient } from "../api";
import "../assets/css/adminleftnav.css";
import InVentoryHeader from "./InVentoryHeader";
import InVentoryLeftNav from "./InVentoryLeftNav";
import "./InventoryOrders.css";

const STOCK_URL = "inventory/fish-stock/";
const ORDERS_URL = "fish-orders/";
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const money = (v) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(num(v));
const todayISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const dateLabel = (v) => { if (!v) return "—"; const d = new Date(v); return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); };
const rowsFrom = (p) => Array.isArray(p?.data?.data) ? p.data.data : Array.isArray(p?.data) ? p.data : Array.isArray(p) ? p : [];
const errText = (e, fallback) => e?.response?.data?.message || e?.response?.data?.detail || e?.message || fallback;

export default function InventoryOrders() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [stockRows, setStockRows] = useState([]);
  const [orders, setOrders] = useState([]);
  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("cart");
  const [selectedIds, setSelectedIds] = useState([]);
  const [editItem, setEditItem] = useState(null);
  const [detailItem, setDetailItem] = useState(null);
  const [form, setForm] = useState({ quantity_received: "", weight_received: "", purchase_rate_per_kg: "", remarks: "" });

  useEffect(() => {
    const resize = () => { const w = window.innerWidth; setIsMobile(w < 768); setIsTablet(w >= 768 && w < 1024); setSidebarOpen(w >= 1024); };
    resize(); window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [stockRes, orderRes, farmerRes] = await Promise.all([
        apiClient.get(STOCK_URL, { headers: { Accept: "application/json" } }),
        apiClient.get(ORDERS_URL, { headers: { Accept: "application/json" } }),
        apiClient.get("farmers-fish-stock/", { headers: { Accept: "application/json" } }),
      ]);
      if (stockRes.data?.status === false) throw new Error(stockRes.data.message || "Could not load inventory stock.");
      if (orderRes.data?.status === false) throw new Error(orderRes.data.message || "Could not load placed orders.");
      setStockRows(rowsFrom(stockRes.data)); setOrders(rowsFrom(orderRes.data));
      setFarmers(rowsFrom(farmerRes.data).map(({ password, ...farmer }) => farmer));
    } catch (e) { setError(errText(e, "Unable to load inventory orders.")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadData(); }, [loadData]);

  const pending = useMemo(() => stockRows.filter((r) => String(r.status || "pending").toLowerCase() === "pending"), [stockRows]);
  const placed = useMemo(() => orders.filter((r) => String(r.status || "").toLowerCase() === "ordered"), [orders]);
  const visible = useMemo(() => {
    const source = tab === "cart" ? pending : placed; const q = search.trim().toLowerCase();
    return q ? source.filter((r) => [r.farmer_name, r.far_id, r.fish_name, r.fish_type, r.block, r.district].filter(Boolean).join(" ").toLowerCase().includes(q)) : source;
  }, [tab, pending, placed, search]);
  const selectedValue = pending.filter((r) => selectedIds.includes(r.id)).reduce((s, r) => s + num(r.total_amount), 0);

  const openEdit = (r) => { setEditItem(r); setForm({ quantity_received: String(r.quantity_received ?? ""), weight_received: String(r.weight_received ?? ""), purchase_rate_per_kg: String(r.purchase_rate_per_kg ?? ""), remarks: r.remarks || "" }); };
  const saveEdit = async () => {
    if (!editItem) return;
    const qty = num(form.quantity_received), weight = num(form.weight_received), rate = num(form.purchase_rate_per_kg);
    if (!Number.isInteger(qty) || qty < 1 || weight < 0 || rate < 0) { setError("Enter a valid quantity, weight and rate."); return; }
    const farmer = farmers.find((f) => (f.far_id || f.reg_no) === editItem.far_id);
    const sourceFish = farmer?.fish_stock?.find((fish) =>
      String(fish.fish_name || "").trim().toLowerCase() === String(editItem.fish_name || "").trim().toLowerCase() &&
      String(fish.fish_type || "").trim().toLowerCase() === String(editItem.fish_type || "").trim().toLowerCase()
    );
    if (sourceFish) {
      const allocatedElsewhere = stockRows.filter((r) => r.id !== editItem.id &&
        String(r.far_id) === String(editItem.far_id) &&
        String(r.fish_name || "").trim().toLowerCase() === String(editItem.fish_name || "").trim().toLowerCase() &&
        String(r.fish_type || "").trim().toLowerCase() === String(editItem.fish_type || "").trim().toLowerCase()
      ).reduce((sum, r) => sum + num(r.quantity_received), 0);
      const maxAllowed = Math.max(0, num(sourceFish.fish_quan) - allocatedElsewhere);
      if (qty > maxAllowed) { setError(`Only ${maxAllowed} quantity is available for this fish. Other pending/placed orders are already deducted.`); return; }
    }
    setSaving(true); setError("");
    try {
      const res = await apiClient.put(STOCK_URL, { id: editItem.id, quantity_received: qty, weight_received: weight.toFixed(2), purchase_rate_per_kg: rate.toFixed(2), total_amount: (weight * rate).toFixed(2), purchase_date: editItem.purchase_date || todayISO(), remarks: form.remarks }, { headers: { Accept: "application/json" } });
      if (res.data?.status === false) throw new Error(res.data.message || "Update failed.");
      setEditItem(null); setSuccess("Pending item updated."); await loadData();
    } catch (e) { setError(errText(e, "Unable to update item.")); }
    finally { setSaving(false); }
  };
  const deleteSelected = async () => {
    if (!selectedIds.length) { setError("Select pending items to remove."); return; }
    setSaving(true); setError("");
    try {
      const res = await apiClient.delete(STOCK_URL, { data: { stock_ids: selectedIds }, headers: { Accept: "application/json" } });
      if (res.data?.status === false) throw new Error(res.data.message || "Delete failed.");
      setSelectedIds([]); setSuccess("Selected pending items removed."); await loadData();
    } catch (e) { setError(errText(e, "Unable to remove selected items.")); }
    finally { setSaving(false); }
  };
  const confirmSelected = async () => {
    const chosen = pending.filter((r) => selectedIds.includes(r.id));
    if (!chosen.length) { setError("Select pending items to confirm."); return; }
    setSaving(true); setError("");
    try {
      for (const row of chosen) {
        const res = await apiClient.put(STOCK_URL, { id: row.id, status: "ordered", order_date: todayISO() }, { headers: { Accept: "application/json" } });
        if (res.data?.status === false) throw new Error(res.data.message || `Could not confirm item ${row.id}.`);
      }
      setSelectedIds([]); setTab("placed"); setSuccess(`${chosen.length} order item(s) confirmed.`); await loadData();
    } catch (e) { setError(errText(e, "Unable to confirm orders. Refresh and verify which items were updated.")); await loadData(); }
    finally { setSaving(false); }
  };
  const toggleOne = (id) => setSelectedIds((old) => old.includes(id) ? old.filter((x) => x !== id) : [...old, id]);
  const toggleAll = () => { const ids = visible.map((r) => r.id); setSelectedIds((old) => ids.every((id) => old.includes(id)) ? old.filter((id) => !ids.includes(id)) : [...new Set([...old, ...ids])]); };
  const toggleSidebar = () => setSidebarOpen((v) => !v);

  return <div className="dashboard-container inventory-orders-page">
    <InVentoryLeftNav sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} isMobile={isMobile} isTablet={isTablet} />
    <div className="main-content"><InVentoryHeader toggleSidebar={toggleSidebar} />
      <Container fluid className="dashboard-body dashboard-main-container io-content">
        <div className="io-heading"><div><span className="io-eyebrow">INVENTORY · PROCUREMENT</span><h1>Inventory Orders</h1><p>Your cart, pending procurement and confirmed fish orders in one place.</p></div><Button className="io-refresh" onClick={loadData} disabled={loading || saving}><FaSyncAlt /> Refresh</Button></div>
        {error && <Alert variant="danger" dismissible onClose={() => setError("")}>{error}</Alert>}
        {success && <Alert variant="success" dismissible onClose={() => setSuccess("")}>{success}</Alert>}
        <Row className="g-3 io-stats">
          <Col xs={6} xl={3}><div className="io-stat"><span className="io-stat-icon cart"><FaShoppingCart /></span><div><small>Pending Items</small><strong>{pending.length}</strong></div></div></Col>
          <Col xs={6} xl={3}><div className="io-stat"><span className="io-stat-icon placed"><FaCheckCircle /></span><div><small>Order History</small><strong>{placed.length}</strong></div></div></Col>
          <Col xs={6} xl={3}><div className="io-stat"><span className="io-stat-icon fish"><FaClipboardList /></span><div><small>Pending Quantity</small><strong>{pending.reduce((s, r) => s + num(r.quantity_received), 0)}</strong></div></div></Col>
          <Col xs={6} xl={3}><div className="io-stat"><span className="io-stat-icon amount">₹</span><div><small>Selected Value</small><strong>{money(selectedValue)}</strong></div></div></Col>
        </Row>
        <Card className="io-panel"><Card.Body>
          <div className="io-toolbar"><div><h2>{tab === "cart" ? "Your Cart" : "Order History"}</h2><p>{tab === "cart" ? "Review or edit items before placing your order." : "Orders confirmed by inventory."}</p></div>
            <div className="io-tools"><Form.Control className="io-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search farmer, fish, ID..." /><div className="io-tabs"><Button className={tab === "cart" ? "active" : ""} onClick={() => setTab("cart")}>Cart <Badge>{pending.length}</Badge></Button><Button className={tab === "placed" ? "active" : ""} onClick={() => setTab("placed")}>Placed <Badge>{placed.length}</Badge></Button></div></div>
          </div>
          {tab === "cart" && <div className="io-cart-actions"><Form.Check type="checkbox" label="Select all visible" checked={visible.length > 0 && visible.every((r) => selectedIds.includes(r.id))} onChange={toggleAll} /><div><Button className="io-delete" onClick={deleteSelected} disabled={saving || !selectedIds.length}><FaTrash /> Remove selected</Button><Button className="io-confirm" onClick={confirmSelected} disabled={saving || !selectedIds.length}><FaCheckCircle /> Confirm selected</Button></div></div>}
          {loading ? <div className="io-loading"><Spinner animation="border" size="sm" /> Loading orders...</div> : visible.length ? <div className="io-card-grid">{visible.map((r, i) => <Card className="io-order-card" key={r.id}><Card.Body>
            <div className="io-card-top"><div className="io-card-fish"><span className="io-fish-icon"><FaClipboardList /></span><div><small>FISH STOCK #{r.id}</small><h3>{r.fish_name || "Fish item"}</h3><span>{r.fish_type || "Type not specified"}</span></div></div><Badge className={`io-status ${tab === "cart" ? "pending" : "ordered"}`}>{r.status || (tab === "cart" ? "pending" : "ordered")}</Badge></div>
            <div className="io-card-facts"><div><small>Farmer</small><strong>{r.farmer_name || "—"}</strong></div><div><small>Quantity</small><strong>{num(r.quantity_received)} <em>units</em></strong></div><div><small>Weight</small><strong>{num(r.weight_received).toFixed(2)} kg</strong></div></div>
            <div className="io-card-bottom"><div><small>Total purchase value</small><strong>{money(r.total_amount)}</strong></div><div className="io-card-actions">{tab === "cart" && <Form.Check aria-label="Select item" checked={selectedIds.includes(r.id)} onChange={() => toggleOne(r.id)} />}{tab === "cart" && <Button className="io-edit" onClick={() => openEdit(r)}><FaEdit /> Edit</Button>}<Button className="io-view" onClick={() => setDetailItem(r)}><FaEye /> View details</Button></div></div>
          </Card.Body></Card>)}</div> : <div className="io-empty"><FaShoppingCart /><h3>{tab === "cart" ? "Your cart is empty" : "No placed orders yet"}</h3><p>{tab === "cart" ? "Go to Farmer Fish Stock, open View Stock and add available fish." : "Confirmed orders will appear here."}</p></div>}
          <div className="io-foot">Showing <b>{visible.length}</b> {tab === "cart" ? "pending items" : "placed orders"} <span>Inventory stock register</span></div>
        </Card.Body></Card>
      </Container>
    </div>
    <Modal show={!!detailItem} onHide={() => setDetailItem(null)} centered className="io-detail-modal"><Modal.Header closeButton><Modal.Title>Order Item Details</Modal.Title></Modal.Header><Modal.Body>{detailItem && <><div className="io-detail-hero"><span><FaClipboardList /></span><div><h3>{detailItem.fish_name}</h3><p>{detailItem.fish_type || "—"} · Stock #{detailItem.id}</p></div><Badge className={`io-status ${String(detailItem.status).toLowerCase() === "ordered" ? "ordered" : "pending"}`}>{detailItem.status || "pending"}</Badge></div><div className="io-detail-grid">{[["Farmer Name",detailItem.farmer_name],["Farmer ID",detailItem.far_id],["Block",detailItem.block],["District",detailItem.district],["Quantity",`${num(detailItem.quantity_received)} units`],["Weight Received",`${num(detailItem.weight_received).toFixed(2)} kg`],["Purchase Rate / kg",money(detailItem.purchase_rate_per_kg)],["Total Amount",money(detailItem.total_amount)],["Purchase Date",dateLabel(detailItem.purchase_date)],["Order Date",dateLabel(detailItem.order_date)],["Created By",detailItem.created_by],["Updated By",detailItem.updated_by],["Created At",dateLabel(detailItem.created_at)],["Last Updated",dateLabel(detailItem.updated_at)]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v || "—"}</strong></div>)}</div>{detailItem.remarks && <div className="io-detail-remarks"><small>Remarks</small><p>{detailItem.remarks}</p></div>}</>}</Modal.Body><Modal.Footer><Button variant="light" onClick={() => setDetailItem(null)}>Close</Button></Modal.Footer></Modal>
    <Modal show={!!editItem} onHide={() => !saving && setEditItem(null)} centered className="io-edit-modal"><Modal.Header closeButton><Modal.Title>Update Pending Item</Modal.Title></Modal.Header><Modal.Body>
      {editItem && <div className="io-edit-context"><strong>{editItem.fish_name}</strong><span>{editItem.farmer_name} · {editItem.far_id}</span></div>}
      <Form><Row className="g-3">
        <Col sm={6}><Form.Group><Form.Label>Quantity</Form.Label><Form.Control type="number" min="1" value={form.quantity_received} onChange={(e) => setForm((v) => ({ ...v, quantity_received: e.target.value }))} /></Form.Group></Col>
        <Col sm={6}><Form.Group><Form.Label>Weight received</Form.Label><Form.Control type="number" min="0" step="0.01" value={form.weight_received} onChange={(e) => setForm((v) => ({ ...v, weight_received: e.target.value }))} /></Form.Group></Col>
        <Col sm={6}><Form.Group><Form.Label>Purchase rate / kg</Form.Label><Form.Control type="number" min="0" step="0.01" value={form.purchase_rate_per_kg} onChange={(e) => setForm((v) => ({ ...v, purchase_rate_per_kg: e.target.value }))} /></Form.Group></Col>
        <Col sm={6}><Form.Group><Form.Label>Purchase date (automatic)</Form.Label><Form.Control value={dateLabel(editItem?.purchase_date || todayISO())} disabled /></Form.Group></Col>
        <Col xs={12}><Form.Group><Form.Label>Remarks</Form.Label><Form.Control as="textarea" rows={2} value={form.remarks} onChange={(e) => setForm((v) => ({ ...v, remarks: e.target.value }))} /></Form.Group></Col>
      </Row><div className="io-modal-total">Total amount <strong>{money(num(form.weight_received) * num(form.purchase_rate_per_kg))}</strong></div></Form>
    </Modal.Body><Modal.Footer><Button variant="light" onClick={() => setEditItem(null)} disabled={saving}>Cancel</Button><Button className="io-confirm" onClick={saveEdit} disabled={saving}>{saving ? <Spinner size="sm" animation="border" /> : "Save Changes"}</Button></Modal.Footer></Modal>
  </div>;
}
