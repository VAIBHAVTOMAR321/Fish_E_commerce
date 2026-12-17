import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Container,
  Card,
  Button,
  Row,
  Col,
  Alert,
  Spinner,
  Form,
  Table,
  Badge,
} from "react-bootstrap";
import {
  FaSearch,
  FaSyncAlt,
  FaEye,
  FaUsers,
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaIdCard,
  FaUser,
} from "react-icons/fa";

import { apiClient } from "../api";
import "../assets/css/adminleftnav.css";
import InVentoryHeader from "./InVentoryHeader";
import InVentoryLeftNav from "./InVentoryLeftNav";
import "./InventoryFarmers.css";

const getRows = (payload) => {
  if (Array.isArray(payload?.data?.data?.data)) return payload.data.data.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload)) return payload;
  return [];
};

const formatDate = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

export default function InventoryFarmers() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [farmers, setFarmers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [block, setBlock] = useState("all");
  const [selectedFarmer, setSelectedFarmer] = useState(null);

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

  const loadFarmers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      // Use the configured Axios client so its existing cookie/auth setup is retained.
      const response = await apiClient.get("fisheries/farmers/", {
        headers: { Accept: "application/json" },
      });

      const payload = response.data;

      if (payload?.status === false || payload?.data?.status === false) {
        throw new Error(
          payload?.message ||
            payload?.data?.message ||
            "Unable to fetch farmers."
        );
      }

      // The upstream API returns farmers in response.data.data.data.
      // Never expose the password hash returned by the API.
      const rows = getRows(payload).map(({ password, ...farmer }) => ({
        ...farmer,
      }));

      setFarmers(rows);
      setSelectedFarmer((current) =>
        current ? rows.find((farmer) => farmer.id === current.id) || null : null
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.detail ||
          err.message ||
          "Unable to fetch farmers."
      );
      setFarmers([]);
      setSelectedFarmer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFarmers();
  }, [loadFarmers]);

  const toggleSidebar = () => setSidebarOpen((current) => !current);

  const blocks = useMemo(
    () =>
      [...new Set(farmers.map((farmer) => farmer.block).filter(Boolean))].sort(),
    [farmers]
  );

  const filteredFarmers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return farmers.filter((farmer) => {
      const searchable = [
        farmer.farmer_name,
        farmer.far_id,
        farmer.reg_no,
        farmer.mobile_num,
        farmer.block,
        farmer.district,
        farmer.grp_name,
        farmer.grp_reg_no,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        (!query || searchable.includes(query)) &&
        (block === "all" || farmer.block === block)
      );
    });
  }, [farmers, search, block]);

  const approvedCount = farmers.filter(
    (farmer) => String(farmer.status || "").toLowerCase() === "approved"
  ).length;

  const pendingCount = farmers.length - approvedCount;

  return (
    <div className="dashboard-container inventory-farmers-page">
      <InVentoryLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />

      <div className="main-content">
        <InVentoryHeader toggleSidebar={toggleSidebar} />

        <Container fluid className="dashboard-body dashboard-main-container inv-farmers-content">
          {!selectedFarmer ? (
            <>
              <div className="inv-farmers-heading">
                <div>
                  <span className="inv-farmers-eyebrow">INVENTORY · FARMER DIRECTORY</span>
                  <h1>Farmers</h1>
                  <p>View farmer registrations received from FisheriesMIS.</p>
                </div>
                <Button
                  className="inv-farmers-refresh"
                  onClick={loadFarmers}
                  disabled={loading}
                >
                  <FaSyncAlt className={loading ? "inv-spin" : ""} /> Refresh
                </Button>
              </div>

              {error && (
                <Alert variant="danger" dismissible onClose={() => setError("")}>
                  {error}
                </Alert>
              )}

              <Row className="g-3 inv-farmers-stats">
                <Col xs={12} sm={4}>
                  <div className="inv-farmers-stat">
                    <span className="inv-farmers-stat-icon blue"><FaUsers /></span>
                    <div><small>Total Farmers</small><strong>{farmers.length}</strong></div>
                  </div>
                </Col>
                <Col xs={6} sm={4}>
                  <div className="inv-farmers-stat">
                    <span className="inv-farmers-stat-icon green"><FaUser /></span>
                    <div><small>Approved</small><strong>{approvedCount}</strong></div>
                  </div>
                </Col>
                <Col xs={6} sm={4}>
                  <div className="inv-farmers-stat">
                    <span className="inv-farmers-stat-icon amber"><FaIdCard /></span>
                    <div><small>Other Status</small><strong>{pendingCount}</strong></div>
                  </div>
                </Col>
              </Row>

              <Card className="inv-farmers-panel">
                <Card.Body>
                  <div className="inv-farmers-toolbar">
                    <div>
                      <h2>Farmer Register</h2>
                      <p>Search and view registered farmer details.</p>
                    </div>
                    <div className="inv-farmers-filters">
                      <div className="inv-farmers-search">
                        <FaSearch />
                        <Form.Control
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          placeholder="Search name, ID, mobile..."
                          aria-label="Search farmers"
                        />
                      </div>
                      <Form.Select
                        value={block}
                        onChange={(event) => setBlock(event.target.value)}
                        aria-label="Filter by block"
                      >
                        <option value="all">All blocks</option>
                        {blocks.map((item) => <option key={item} value={item}>{item}</option>)}
                      </Form.Select>
                    </div>
                  </div>

                  {loading ? (
                    <div className="inv-farmers-loading">
                      <Spinner animation="border" size="sm" /> Fetching farmers...
                    </div>
                  ) : filteredFarmers.length ? (
                    <div className="inv-farmers-table-wrap">
                      <Table responsive className="inv-farmers-table align-middle">
                        <thead>
                          <tr>
                            <th>S.No.</th>
                            <th>Farmer Name</th>
                            <th>Farmer ID</th>
                            <th>Mobile Number</th>
                            <th>District</th>
                            <th>Block</th>
                            <th>Group</th>
                            <th>Status</th>
                            <th>Details</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredFarmers.map((farmer, index) => {
                            const approved = String(farmer.status || "").toLowerCase() === "approved";
                            return (
                              <tr key={farmer.id}>
                                <td>{index + 1}</td>
                                <td>
                                  <strong className="inv-farmer-name">{farmer.farmer_name || "—"}</strong>
                                  <small className="inv-farmer-sub">Reg. No: {farmer.reg_no || "—"}</small>
                                </td>
                                <td>{farmer.far_id || "—"}</td>
                                <td>{farmer.mobile_num || "—"}</td>
                                <td>{farmer.district || "—"}</td>
                                <td>{farmer.block || "—"}</td>
                                <td>{farmer.grp_name || "—"}</td>
                                <td>
                                  <Badge className={`inv-farmer-status ${approved ? "approved" : "other"}`}>
                                    {farmer.status || "Not specified"}
                                  </Badge>
                                </td>
                                <td>
                                  <Button
                                    className="inv-farmer-view"
                                    onClick={() => setSelectedFarmer(farmer)}
                                  >
                                    <FaEye /> View
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </Table>
                    </div>
                  ) : (
                    <div className="inv-farmers-empty">
                      <FaUsers />
                      <h3>{farmers.length ? "No matching farmers" : "No farmers found"}</h3>
                      <p>{farmers.length ? "Try changing your search or block filter." : "Farmer registrations will appear here once available."}</p>
                    </div>
                  )}

                  <div className="inv-farmers-footer">
                    Showing <strong>{filteredFarmers.length}</strong> of <strong>{farmers.length}</strong> farmers
                    <span>Source: FisheriesMIS</span>
                  </div>
                </Card.Body>
              </Card>
            </>
          ) : (
            <>
              <div className="inv-farmer-detail-actions">
                <Button className="inv-farmer-back" onClick={() => setSelectedFarmer(null)}>
                  ← Back to Farmers
                </Button>
                <Button className="inv-farmers-refresh" onClick={loadFarmers} disabled={loading}>
                  <FaSyncAlt /> Refresh
                </Button>
              </div>

              <div className="inv-farmer-profile">
                <div className="inv-farmer-avatar"><FaUser /></div>
                <div className="inv-farmer-profile-title">
                  <span className="inv-farmers-eyebrow">FARMER PROFILE</span>
                  <h1>{selectedFarmer.farmer_name || "Farmer Details"}</h1>
                  <p>{selectedFarmer.far_id || selectedFarmer.reg_no || "—"} · {selectedFarmer.grp_name || "Group not specified"}</p>
                </div>
                <Badge className={`inv-farmer-status ${String(selectedFarmer.status || "").toLowerCase() === "approved" ? "approved" : "other"}`}>
                  {selectedFarmer.status || "Not specified"}
                </Badge>
              </div>

              <Row className="g-3">
                <Col xs={12} lg={7}>
                  <Card className="inv-farmers-panel h-100">
                    <Card.Body>
                      <h2 className="inv-farmer-card-title"><FaIdCard /> Registration Information</h2>
                      <div className="inv-farmer-info-grid">
                        {[
                          ["Registration Number", selectedFarmer.reg_no],
                          ["Farmer ID", selectedFarmer.far_id],
                          ["Mobile Number", selectedFarmer.mobile_num],
                          ["Aadhaar Number", selectedFarmer.adhar_num],
                          ["District", selectedFarmer.district],
                          ["Block", selectedFarmer.block],
                          ["Group Name", selectedFarmer.grp_name],
                          ["Group Registration No.", selectedFarmer.grp_reg_no],
                          ["Group Members", selectedFarmer.grp_mem_no],
                          ["Address", selectedFarmer.far_address],
                          ["Remark", selectedFarmer.remark],
                        ].map(([label, value]) => (
                          <div className="inv-farmer-info" key={label}>
                            <small>{label}</small>
                            <strong>{value || "—"}</strong>
                          </div>
                        ))}
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col xs={12} lg={5}>
                  <Card className="inv-farmers-panel h-100">
                    <Card.Body>
                      <h2 className="inv-farmer-card-title"><FaMapMarkerAlt /> Record Information</h2>
                      <div className="inv-farmer-info">
                        <small>Status</small>
                        <strong>{selectedFarmer.status || "—"}</strong>
                      </div>
                      <div className="inv-farmer-info">
                        <small>Created At</small>
                        <strong>{formatDate(selectedFarmer.created_at)}</strong>
                      </div>
                      <div className="inv-farmer-info">
                        <small>Created By</small>
                        <strong>{selectedFarmer.created_by || "—"}</strong>
                      </div>
                      <div className="inv-farmer-info">
                        <small>Last Updated</small>
                        <strong>{formatDate(selectedFarmer.updated_at)}</strong>
                      </div>
                      <div className="inv-farmer-info">
                        <small>Updated By</small>
                        <strong>{selectedFarmer.updated_by || "—"}</strong>
                      </div>
                      {selectedFarmer.mobile_num && (
                        <a className="inv-farmer-call" href={`tel:${selectedFarmer.mobile_num}`}>
                          <FaPhoneAlt /> Call Farmer
                        </a>
                      )}
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            </>
          )}
        </Container>
      </div>
    </div>
  );
}
