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
  Table,
} from "react-bootstrap";
import {
  FaSearch,
  FaSyncAlt,
  FaEye,
  FaFish,
  FaUsers,
  FaBoxes,
  FaWeightHanging,
  FaMapMarkerAlt,
  FaIdCard,
  FaLayerGroup,
  FaShoppingCart,
} from "react-icons/fa";
import { apiClient } from "../api";
import "../assets/css/adminleftnav.css";
import InVentoryHeader from "./InVentoryHeader";
import InVentoryLeftNav from "./InVentoryLeftNav";
import "./InventoryFarmerStock.css";

const FARMER_STOCK_URL = "farmers-fish-stock/";
const INVENTORY_STOCK_URL = "inventory/fish-stock/";
const PRICE_URL = "today-fish-prices/";
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const fmt = (v) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n(v));

const date = (v) => {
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
const getRows = (p) =>
  Array.isArray(p?.data?.data)
    ? p.data.data
    : Array.isArray(p?.data)
      ? p.data
      : Array.isArray(p)
        ? p
        : [];
const norm = (v) =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
const fishTypeKeys = (fish) =>
  [fish?.fish_type, fish?.fish_size, fish?.size, fish?.fish_code].flatMap(
    (v) => {
      const x = norm(v);
      return x
        ? [
            x,
            ...x
              .split("/")
              .map((part) => part.trim())
              .filter(Boolean),
          ]
        : [];
    },
  );

export default function InventoryFarmerStock() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [farmers, setFarmers] = useState([]);
  const [inventoryRows, setInventoryRows] = useState([]);
  const [fishPrices, setFishPrices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [block, setBlock] = useState("all");
  const [selected, setSelected] = useState(null);
  const [addQuantities, setAddQuantities] = useState({});
  const [addingStockId, setAddingStockId] = useState(null);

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

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [farmerRes, inventoryRes, priceRes] = await Promise.allSettled([
        apiClient.get(FARMER_STOCK_URL, {
          headers: { Accept: "application/json" },
        }),
        apiClient.get(INVENTORY_STOCK_URL, {
          headers: { Accept: "application/json" },
        }),
        apiClient.get(PRICE_URL, { headers: { Accept: "application/json" } }),
      ]);
      if (farmerRes.status === "rejected") throw farmerRes.reason;
      const farmerPayload = farmerRes.value.data;
      if (
        farmerPayload?.status === false ||
        farmerPayload?.data?.status === false
      ) {
        throw new Error(
          farmerPayload?.message ||
            farmerPayload?.data?.message ||
            "Unable to load farmer stock.",
        );
      }
      const farmersData = getRows(farmerPayload).map(({ password, ...f }) => ({
        ...f,
        fish_stock: Array.isArray(f.fish_stock) ? f.fish_stock : [],
      }));
      setFarmers(farmersData);
      setSelected((old) =>
        old ? farmersData.find((f) => f.id === old.id) || null : null,
      );

      if (inventoryRes.status === "fulfilled") {
        setInventoryRows(getRows(inventoryRes.value.data));
      } else {
        setInventoryRows([]);
      }
      if (priceRes.status === "fulfilled") {
        setFishPrices(getRows(priceRes.value.data));
      } else {
        setFishPrices([]);
      }
    } catch (e) {
      setError(
        e?.response?.data?.message ||
          e?.response?.data?.detail ||
          e.message ||
          "Unable to load farmer fish stock.",
      );
      setFarmers([]);
      setSelected(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const blocks = useMemo(
    () => [...new Set(farmers.map((f) => f.block).filter(Boolean))].sort(),
    [farmers],
  );
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return farmers.filter((f) => {
      const haystack = [
        f.farmer_name,
        f.far_id,
        f.reg_no,
        f.mobile_num,
        f.grp_name,
        f.block,
        f.district,
        ...f.fish_stock.flatMap((s) => [s.fish_name, s.fish_type]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return (
        (!q || haystack.includes(q)) && (block === "all" || f.block === block)
      );
    });
  }, [farmers, search, block]);

  const stockAll = farmers.flatMap((f) => f.fish_stock);
  const totalQuantity = stockAll.reduce((sum, s) => sum + n(s.fish_quan), 0);
  const totalWeight = stockAll.reduce((sum, s) => sum + n(s.fish_weight), 0);
  const stocks = selected?.fish_stock || [];

  const getBasePrice = (fish) => {
    const name = norm(fish?.fish_name);
    const types = new Set(fishTypeKeys(fish));
    const match = fishPrices.find(
      (p) =>
        norm(p?.fish_name) === name &&
        fishTypeKeys(p).some((t) => types.has(t)),
    );
    return match?.base_price_perkg ?? match?.purchase_rate_per_kg ?? 0;
  };

  const orderedQuantity = (farmer, fish) =>
    inventoryRows
      .filter(
        (r) =>
          norm(r.far_id) === norm(farmer.far_id || farmer.reg_no) &&
          norm(r.fish_name) === norm(fish.fish_name) &&
          norm(r.fish_type) === norm(fish.fish_type),
      )
      .reduce((sum, r) => sum + n(r.quantity_received), 0);

  const addFishToOrder = async (farmer, fish) => {
    const qty = n(addQuantities[fish.id] ?? 1);
    const available = Math.max(
      0,
      n(fish.fish_quan) - orderedQuantity(farmer, fish),
    );
    if (!Number.isInteger(qty) || qty < 1) {
      setError("Enter a valid whole-number quantity.");
      return;
    }
    if (qty > available) {
      setError(`Only ${fmt(available)} quantity is available for this fish.`);
      return;
    }

    const rate = n(getBasePrice(fish));
    const unitWeight =
      n(fish.fish_quan) > 0 ? n(fish.fish_weight) / n(fish.fish_quan) : 0;
    const weight = unitWeight * qty;
    const payload = {
      far_id: farmer.far_id || farmer.reg_no || "",
      farmer_name: farmer.farmer_name || "",
      fish_name: fish.fish_name || "",
      fish_type: fish.fish_type || "",
      block: farmer.block || "",
      district: farmer.district || "",
      quantity_received: qty,
      weight_received: weight.toFixed(2),
      purchase_rate_per_kg: rate.toFixed(2),
      total_amount: (weight * rate).toFixed(2),
      purchase_date: new Date().toLocaleDateString("en-CA"),
      remarks: `Received from farmer stock listing ID ${fish.id}`,
    };

    setAddingStockId(fish.id);
    setError("");
    setSuccess("");
    try {
      const res = await apiClient.post(INVENTORY_STOCK_URL, payload, {
        headers: { Accept: "application/json" },
      });
      if (res.data?.status === false)
        throw new Error(res.data.message || "Unable to add fish to cart.");
      setSuccess(`${fish.fish_name} (${qty}) added to your order cart.`);
      setAddQuantities((old) => ({ ...old, [fish.id]: 1 }));
      await load();
    } catch (e) {
      setError(
        e?.response?.data?.message ||
          e?.response?.data?.detail ||
          e.message ||
          "Unable to add fish to cart.",
      );
    } finally {
      setAddingStockId(null);
    }
  };

  const toggleSidebar = () => setSidebarOpen((v) => !v);

  return (
    <div className="dashboard-container inventory-farmer-stock-page">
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
          className="dashboard-body dashboard-main-container ifs-content"
        >
          {!selected ? (
            <>
              <div className="ifs-heading">
                <div>
                  <span className="ifs-eyebrow">INVENTORY · PROCUREMENT</span>
                  <h1>Farmer Fish Stock</h1>
                  <p>
                    Explore farmer-submitted fish stock and add available
                    quantities to your order cart.
                  </p>
                </div>
                <Button
                  className="ifs-refresh"
                  onClick={load}
                  disabled={loading}
                >
                  <FaSyncAlt /> Refresh
                </Button>
              </div>
              {error && (
                <Alert
                  variant="danger"
                  dismissible
                  onClose={() => setError("")}
                >
                  {error}
                </Alert>
              )}
              {success && (
                <Alert
                  variant="success"
                  dismissible
                  onClose={() => setSuccess("")}
                >
                  {success}
                </Alert>
              )}
              <Row className="g-3 ifs-stats">
                <Col xs={6} xl={3}>
                  <div className="ifs-stat">
                    <span className="ifs-icon blue">
                      <FaUsers />
                    </span>
                    <div>
                      <small>Farmers</small>
                      <strong>{farmers.length}</strong>
                    </div>
                  </div>
                </Col>
                <Col xs={6} xl={3}>
                  <div className="ifs-stat">
                    <span className="ifs-icon teal">
                      <FaFish />
                    </span>
                    <div>
                      <small>Stock Entries</small>
                      <strong>{stockAll.length}</strong>
                    </div>
                  </div>
                </Col>
                <Col xs={6} xl={3}>
                  <div className="ifs-stat">
                    <span className="ifs-icon violet">
                      <FaBoxes />
                    </span>
                    <div>
                      <small>Submitted Quantity</small>
                      <strong>{fmt(totalQuantity)}</strong>
                    </div>
                  </div>
                </Col>
                <Col xs={6} xl={3}>
                  <div className="ifs-stat">
                    <span className="ifs-icon cyan">
                      <FaWeightHanging />
                    </span>
                    <div>
                      <small>Total Stock Weight</small>
                      <strong>{fmt(totalWeight)}</strong>
                    </div>
                  </div>
                </Col>
              </Row>
              <Card className="ifs-panel">
                <Card.Body>
                  <div className="ifs-toolbar">
                    <div>
                      <h2>Farmer Stock Register</h2>
                      <p>
                        Choose a farmer to view fish varieties and add stock to
                        your cart.
                      </p>
                    </div>
                    <div className="ifs-filters">
                      <div className="ifs-search">
                        <FaSearch />
                        <Form.Control
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search farmer, fish, ID, mobile..."
                        />
                      </div>
                      <Form.Select
                        value={block}
                        onChange={(e) => setBlock(e.target.value)}
                      >
                        <option value="all">All blocks</option>
                        {blocks.map((b) => (
                          <option key={b}>{b}</option>
                        ))}
                      </Form.Select>
                    </div>
                  </div>
                  {loading ? (
                    <div className="ifs-loading">
                      <Spinner animation="border" size="sm" /> Loading farmer
                      stock...
                    </div>
                  ) : filtered.length ? (
                    <div className="ifs-table-wrap">
                      <Table responsive className="ifs-table align-middle">
                        <thead>
                          <tr>
                            <th>S.no</th>
                            <th>Farmer / Group</th>
                            <th>Farmer ID</th>
                            <th>Mobile</th>
                            <th>District</th>
                            <th>Block</th>
                            <th>Stock Entries</th>
                            <th>Status</th>
                            <th>Details</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.map((f, i) => (
                            <tr key={f.id}>
                              <td>{i + 1}</td>
                              <td>
                                <strong className="ifs-farmer">
                                  {f.farmer_name || "—"}
                                </strong>
                                <small className="ifs-sub">
                                  {f.grp_name || "Group not specified"}
                                </small>
                              </td>
                              <td>{f.far_id || f.reg_no || "—"}</td>
                              <td>{f.mobile_num || "—"}</td>
                              <td>{f.district || "—"}</td>
                              <td>{f.block || "—"}</td>
                              <td>
                                <Badge className="ifs-count">
                                  {f.fish_stock.length} entries
                                </Badge>
                              </td>
                              <td>
                                <Badge
                                  className={`ifs-status ${String(f.status).toLowerCase() === "approved" ? "approved" : "pending"}`}
                                >
                                  {f.status || "—"}
                                </Badge>
                              </td>
                              <td>
                                <Button
                                  className="ifs-view"
                                  onClick={() => {
                                    setSelected(f);
                                    setError("");
                                    setSuccess("");
                                  }}
                                >
                                  <FaEye /> View Stock
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  ) : (
                    <div className="ifs-empty">
                      <FaFish />
                      <h3>
                        {farmers.length
                          ? "No matching farmers"
                          : "No farmer stock available"}
                      </h3>
                      <p>
                        {farmers.length
                          ? "Change your search or block filter."
                          : "Farmer-submitted stock will appear here."}
                      </p>
                    </div>
                  )}
                  <div className="ifs-foot">
                    Showing <b>{filtered.length}</b> of <b>{farmers.length}</b>{" "}
                    farmers <span>Source: FisheriesMIS</span>
                  </div>
                </Card.Body>
              </Card>
            </>
          ) : (
            <>
              <div className="ifs-detail-actions">
                <Button
                  className="ifs-back"
                  onClick={() => {
                    setSelected(null);
                    setError("");
                    setSuccess("");
                  }}
                >
                  ← Back to Farmer List
                </Button>
                <Button
                  className="ifs-refresh"
                  onClick={load}
                  disabled={loading}
                >
                  <FaSyncAlt /> Refresh
                </Button>
              </div>
              {error && (
                <Alert
                  variant="danger"
                  dismissible
                  onClose={() => setError("")}
                >
                  {error}
                </Alert>
              )}
              {success && (
                <Alert
                  variant="success"
                  dismissible
                  onClose={() => setSuccess("")}
                >
                  {success}
                </Alert>
              )}
              <div className="ifs-profile-banner">
                <span className="ifs-profile-avatar">
                  <FaFish />
                </span>
                <div className="ifs-profile-title">
                  <span className="ifs-eyebrow">FARMER STOCK PROFILE</span>
                  <h1>{selected.farmer_name}</h1>
                  <p>
                    {selected.far_id || selected.reg_no || "—"} ·{" "}
                    {selected.grp_name || "Group not specified"}
                  </p>
                </div>
                <Badge
                  className={`ifs-status ${String(selected.status).toLowerCase() === "approved" ? "approved" : "pending"}`}
                >
                  {selected.status || "—"}
                </Badge>
              </div>
              <Row className="g-3 ifs-profile-stats">
                <Col xs={4}>
                  <div className="ifs-profile-stat">
                    <small>Stock Entries</small>
                    <strong>{stocks.length}</strong>
                  </div>
                </Col>
                <Col xs={4}>
                  <div className="ifs-profile-stat">
                    <small>Total Submitted</small>
                    <strong>
                      {fmt(stocks.reduce((a, s) => a + n(s.fish_quan), 0))}
                    </strong>
                  </div>
                </Col>
                <Col xs={4}>
                  <div className="ifs-profile-stat">
                    <small>Available Quantity</small>
                    <strong>
                      {fmt(
                        stocks.reduce(
                          (a, s) =>
                            a +
                            Math.max(
                              0,
                              n(s.fish_quan) - orderedQuantity(selected, s),
                            ),
                          0,
                        ),
                      )}
                    </strong>
                  </div>
                </Col>
              </Row>
              <Row className="g-3">
                <Col xs={12} lg={2}>
                  <Card className="ifs-panel h-100">
                    <Card.Body>
                      <h2 className="ifs-card-title">
                        <FaIdCard /> Farmer Information
                      </h2>
                      {[
                        ["Registration Number", selected.reg_no],
                        ["Mobile Number", selected.mobile_num],
                        [
                          "District / Block",
                          `${selected.district || "—"} / ${selected.block || "—"}`,
                        ],
                        ["Group Name", selected.grp_name],
                        ["Group Registration", selected.grp_reg_no],
                        ["Group Members", selected.grp_mem_no],
                        ["Address", selected.far_address],
                        ["Remark", selected.remark],
                      ]
                        .filter(
                          ([, v]) => v !== null && v !== undefined && v !== "",
                        )
                        .map(([k, v]) => (
                          <div className="ifs-info" key={k}>
                            <small>{k}</small>
                            <strong>{v}</strong>
                          </div>
                        ))}
                    </Card.Body>
                  </Card>
                </Col>
                <Col xs={12} lg={10}>
                  <Card className="ifs-panel h-100">
                    <Card.Body>
                      <div className="ifs-stock-head">
                        <div>
                          <h2 className="ifs-card-title">
                            <FaLayerGroup /> Submitted Fish Stock
                          </h2>
                          <p>
                            Enter quantity and add fish to the inventory order
                            cart.
                          </p>
                        </div>
                        <Badge className="ifs-count">
                          {stocks.length} entries
                        </Badge>
                      </div>
                      {stocks.length ? (
                        <div className="ifs-stock-cards">
                          {stocks.map((s, i) => {
                            const allocated = orderedQuantity(selected, s);
                            const available = Math.max(
                              0,
                              n(s.fish_quan) - allocated,
                            );
                            const rate = getBasePrice(s);
                            return (
                              <div className="ifs-stock-card" key={s.id}>
                                <div className="ifs-stock-card-head">
                                  <div>
                                    <small>STOCK ENTRY #{i + 1}</small>
                                    <h3>{s.fish_name || "—"}</h3>
                                    <Badge className="ifs-type">
                                      {s.fish_type || "—"}
                                    </Badge>
                                  </div>
                                  <span
                                    className={
                                      available > 0
                                        ? "ifs-stock-available"
                                        : "ifs-stock-empty"
                                    }
                                  >
                                    {fmt(available)} <small>available</small>
                                  </span>
                                </div>
                                <div className="ifs-stock-metrics">
                                  <div>
                                    <small>Submitted</small>
                                    <strong>{fmt(s.fish_quan)}</strong>
                                  </div>
                                  <div>
                                    <small>Already Added</small>
                                    <strong>{fmt(allocated)}</strong>
                                  </div>
                                  <div>
                                    <small>Weight</small>
                                    <strong>{fmt(s.fish_weight)} kg</strong>
                                  </div>
                                  <div>
                                    <small>Base Rate / kg</small>
                                    <strong>
                                      {rate ? `₹${fmt(rate)}` : "—"}
                                    </strong>
                                  </div>
                                  <div>
                                    <small>Entry Date</small>
                                    <strong>{date(s.entry_date)}</strong>
                                  </div>
                                </div>
                                <div className="ifs-stock-card-action">
                                  <label>Order quantity</label>
                                  <div className="ifs-order-control">
                                    <Form.Control
                                      type="number"
                                      min="1"
                                      max={available}
                                      value={addQuantities[s.id] ?? 1}
                                      disabled={
                                        available < 1 || addingStockId === s.id
                                      }
                                      onChange={(e) =>
                                        setAddQuantities((old) => ({
                                          ...old,
                                          [s.id]: e.target.value,
                                        }))
                                      }
                                      aria-label={`Quantity for ${s.fish_name}`}
                                    />
                                    <Button
                                      className="ifs-add-order"
                                      onClick={() =>
                                        addFishToOrder(selected, s)
                                      }
                                      disabled={
                                        available < 1 || addingStockId === s.id
                                      }
                                    >
                                      {addingStockId === s.id ? (
                                        <Spinner size="sm" animation="border" />
                                      ) : (
                                        <>
                                          <FaShoppingCart /> Add to Cart
                                        </>
                                      )}
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="ifs-no-stock">
                          No fish stock entries are available for this farmer.
                        </div>
                      )}
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
              <div className="ifs-audit">
                <FaMapMarkerAlt /> {selected.district || "—"} ·{" "}
                {selected.block || "—"}{" "}
                <span>Profile updated: {date(selected.updated_at)}</span>
                <span>Updated by: {selected.updated_by || "—"}</span>
              </div>
            </>
          )}
        </Container>
      </div>
    </div>
  );
}
