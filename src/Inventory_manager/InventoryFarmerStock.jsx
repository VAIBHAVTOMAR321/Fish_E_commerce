import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Container,
  Card,
  Button,
  Badge,
  Form,
  Row,
  Col,
  Spinner,
  Alert,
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
  FaPhoneAlt,
  FaIdCard,
  FaLayerGroup,
} from "react-icons/fa";
import { apiClient } from "../api";
import "../assets/css/adminleftnav.css";
import InVentoryHeader from "./InVentoryHeader";
import InVentoryLeftNav from "./InVentoryLeftNav";
import "./InventoryFarmerStock.css";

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

const normalizePriceKey = (value) =>
  String(value ?? "")
    .trim()
    .toLocaleLowerCase()
    .replace(/\s+/g, " ");
const fishTypeKeys = (fish) =>
  [fish?.fish_type, fish?.fish_size, fish?.size, fish?.fish_code]
    .flatMap((value) => {
      const normalized = normalizePriceKey(value);
      return normalized
        ? [normalized, ...normalized.split("/").map((part) => part.trim()).filter(Boolean)]
        : [];
    })
    .filter(Boolean);

export default function InventoryFarmerStock() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pricesError, setPricesError] = useState("");
  const [fishPrices, setFishPrices] = useState([]);
  const [search, setSearch] = useState("");
  const [block, setBlock] = useState("all");
  const [selected, setSelected] = useState(null);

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
      const [stockResult, pricesResult] = await Promise.allSettled([
        apiClient.get("farmers-fish-stock/", {
          headers: { Accept: "application/json" },
        }),
        apiClient.get("today-fish-prices/", {
          headers: { Accept: "application/json" },
        }),
      ]);
      if (stockResult.status === "rejected") throw stockResult.reason;
      const json = stockResult.value.data;
      if (json?.status === false || json?.data?.status === false)
        throw new Error(
          json?.message ||
            json?.data?.message ||
            "Unable to load farmer fish stock.",
        );
      // Exclude the password field returned by the upstream service.
      const rows = getRows(json).map(({ password, ...f }) => ({
        ...f,
        fish_stock: Array.isArray(f.fish_stock) ? f.fish_stock : [],
      }));
      setFarmers(rows);
      setSelected((old) =>
        old ? rows.find((x) => x.id === old.id) || null : null,
      );
      if (pricesResult.status === "fulfilled") {
        setFishPrices(getRows(pricesResult.value.data));
        setPricesError("");
      } else {
        setFishPrices([]);
        setPricesError(
          pricesResult.reason?.response?.data?.message ||
            pricesResult.reason?.response?.data?.detail ||
            "Today's fish prices could not be loaded.",
        );
      }
    } catch (e) {
      setError(
        e.response?.data?.message ||
          e.response?.data?.detail ||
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
      const text = [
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
      return (!q || text.includes(q)) && (block === "all" || f.block === block);
    });
  }, [farmers, search, block]);

  const stockAll = farmers.flatMap((f) => f.fish_stock);
  const totalQuantity = stockAll.reduce((a, s) => a + n(s.fish_quan), 0);
  const totalWeight = stockAll.reduce((a, s) => a + n(s.fish_weight), 0);
  const stocks = selected?.fish_stock || [];
  const getBasePrice = (stock) => {
    const stockName = normalizePriceKey(stock?.fish_name);
    const stockTypes = new Set(fishTypeKeys(stock));
    if (!stockName || !stockTypes.size) return null;
    const priceRow = fishPrices.find((price) => {
      if (normalizePriceKey(price?.fish_name) !== stockName) return false;
      return fishTypeKeys(price).some((type) => stockTypes.has(type));
    });
    return priceRow?.base_price_perkg ?? null;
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
                    Review fish stock submitted by farmers for inventory
                    procurement.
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
              <Row className="g-3 ifs-stats">
                <Col xs={6} xl={3}>
                  <div className="ifs-stat">
                    <span className="ifs-icon blue">
                      <FaUsers />
                    </span>
                    <div>
                      <small>Total Farmers Updated Stock</small>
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
                      <small>Total Fish Quantity</small>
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
                      <p>Farmer directory and submitted stock details</p>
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
                                  onClick={() => setSelected(f)}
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
                          ? "Change the search or block filter."
                          : "Submitted fish stock will appear here."}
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
                <Button className="ifs-back" onClick={() => setSelected(null)}>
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
                  {selected.status}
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
                    <small>Total Quantity</small>
                    <strong>
                      {fmt(stocks.reduce((a, s) => a + n(s.fish_quan), 0))}
                    </strong>
                  </div>
                </Col>
                <Col xs={4}>
                  <div className="ifs-profile-stat">
                    <small>Total Weight</small>
                    <strong>
                      {fmt(stocks.reduce((a, s) => a + n(s.fish_weight), 0))}
                    </strong>
                  </div>
                </Col>
              </Row>
              <Row className="g-3">
                <Col xs={12} lg={4}>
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
                <Col xs={12} lg={8}>
                  <Card className="ifs-panel h-100">
                    <Card.Body>
                      <div className="ifs-stock-head">
                        <div>
                          <h2 className="ifs-card-title">
                            <FaLayerGroup /> Submitted Fish Stock
                          </h2>
                          <p>
                            Fish varieties and quantities submitted by this
                            farmer
                          </p>
                        </div>
                        <Badge className="ifs-count">
                          {stocks.length} entries
                        </Badge>
                      </div>
                      {pricesError && (
                        <Alert variant="warning" className="py-2 small">
                          {pricesError} Base prices will appear when the price list is available.
                        </Alert>
                      )}
                      {stocks.length ? (
                        <div className="ifs-stock-wrap">
                          <Table
                            responsive
                            className="ifs-stock-table align-middle"
                          >
                            <thead>
                              <tr>
                                <th>S.no</th>
                                <th>Fish Name</th>
                                <th>Fish Type</th>
                                <th>Base Price / kg</th>
                                <th>Quantity</th>
                                <th>Weight</th>
                                <th>Entry Date</th>
                                <th>Entered By</th>
                              </tr>
                            </thead>
                            <tbody>
                              {stocks.map((s, i) => (
                                <tr key={s.id}>
                                  <td>{i + 1}</td>
                                  <td>
                                    <strong>{s.fish_name || "—"}</strong>
                                  </td>
                                  <td>
                                    <Badge className="ifs-type">
                                      {s.fish_type || "—"}
                                    </Badge>
                                  </td>
                                  <td className="ifs-num">
                                    {getBasePrice(s) == null
                                      ? "—"
                                      : `₹${fmt(getBasePrice(s))}`}
                                  </td>
                                  <td className="ifs-num">
                                    {fmt(s.fish_quan)}
                                  </td>
                                  <td className="ifs-num">
                                    {fmt(s.fish_weight)}
                                  </td>
                                  <td>{date(s.entry_date)}</td>
                                  <td>{s.created_by || "—"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </Table>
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
