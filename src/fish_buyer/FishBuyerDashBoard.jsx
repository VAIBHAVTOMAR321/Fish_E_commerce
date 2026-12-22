import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Container, Card, Button, Row, Col, Alert, Form, Badge, Spinner } from "react-bootstrap";
import { useNavigate } from "react-router-dom";


import { useAuth } from "../auth_contax/AuthContax";

import "../assets/css/fishDashboard.css";
import { apiClient } from "../api";
import FishBuyerLeftNav from "./FishBuyerLeftNav";
import FishBuyerHeader from "./FishBuyerHeader";

const BUYER_API_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/api/fish-buyers/register/";

const unwrapBuyers = (payload) => {
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload)) return payload;
  return [];
};

const FishBuyerDashBoard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  const [buyers, setBuyers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Edit / PUT state
  const [editingBuyerId, setEditingBuyerId] = useState(null);
  const [formData, setFormData] = useState({
    buyer_id: "",
    full_name: "",
    email: "",
    delivery_address: "",
    district: "",
  });
  const [isSaving, setIsSaving] = useState(false);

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

  const toggleSidebar = () => setSidebarOpen((open) => !open);

  const fetchBuyers = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiClient.get(BUYER_API_URL, {
        withCredentials: true,
        headers: { Accept: "application/json" },
      });

      const data = response?.data ?? null;
      if (data?.status === false) {
        throw new Error(data?.message || "Failed to load buyer profile.");
      }

      setBuyers(unwrapBuyers(data));
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Unable to fetch buyer details.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBuyers();
  }, [fetchBuyers]);

  const startEditing = (buyer) => {
    setSuccessMessage("");
    setError("");
    setEditingBuyerId(buyer.id ?? buyer.buyer_id);
    setFormData({
      buyer_id: buyer.buyer_id || "",
      full_name: buyer.full_name || "",
      email: buyer.email || "",
      delivery_address: buyer.delivery_address || "",
      district: buyer.district || "",
    });
  };

  const cancelEditing = () => {
    setEditingBuyerId(null);
    setFormData({
      buyer_id: "",
      full_name: "",
      email: "",
      delivery_address: "",
      district: "",
    });
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePutUpdate = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setIsSaving(true);

    const payload = {
      buyer_id: formData.buyer_id.trim(),
      full_name: formData.full_name.trim(),
      email: formData.email.trim(),
      delivery_address: formData.delivery_address.trim(),
      district: formData.district.trim(),
    };

    try {
      const response = await apiClient.put(BUYER_API_URL, payload, {
        withCredentials: true,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      });

      const result = response?.data ?? null;
      if (result?.status === false) {
        throw new Error(result?.message || "Update failed.");
      }

      setSuccessMessage("Buyer profile updated successfully.");
      setEditingBuyerId(null);
      await fetchBuyers();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Failed to update buyer profile.";
      setError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const stats = useMemo(() => {
    const totalBuyers = buyers.length;
    const completedProfiles = buyers.filter(
      (b) =>
        Boolean(b.full_name) &&
        Boolean(b.email) &&
        Boolean(b.delivery_address) &&
        Boolean(b.district)
    ).length;
    const activeBuyerId = buyers[0]?.buyer_id || user?.buyer_id || "—";
    return { totalBuyers, completedProfiles, activeBuyerId };
  }, [buyers, user]);

  return (
    <div className="dashboard-container">
      <FishBuyerLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />

      <div className="main-content">
        <FishBuyerHeader toggleSidebar={toggleSidebar} />

        <Container fluid className="dashboard-body dashboard-main-container buyer-dashboard">
          <div className="buyer-dashboard-header">
            <div>
              <h1 className="page-title">Buyer Dashboard</h1>
              <p className="buyer-dashboard-subtitle">
                Manage buyer profile, delivery address, and district details.
              </p>
            </div>
            <div className="buyer-header-actions">
              <Button
                variant="outline-primary"
                size="sm"
                onClick={fetchBuyers}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Spinner size="sm" animation="border" className="me-1" />
                    Refreshing...
                  </>
                ) : (
                  "Refresh"
                )}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate("/shop")}
              >
                Browse Fish
              </Button>
            </div>
          </div>

          {error && (
            <Alert variant="danger" dismissible onClose={() => setError("")}>
              {error}
            </Alert>
          )}
          {successMessage && (
            <Alert
              variant="success"
              dismissible
              onClose={() => setSuccessMessage("")}
            >
              {successMessage}
            </Alert>
          )}

          {/* Count Cards */}
          <Row className="g-3 mb-4 buyer-stats-row">
            <Col xs={12} sm={6} lg={4}>
              <Card className="buyer-stat-card">
                <Card.Body>
                  <span className="buyer-stat-label">Total Registered Buyers</span>
                  <div className="buyer-stat-count">{stats.totalBuyers}</div>
                  <small className="buyer-stat-meta">Fetched from buyer API</small>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={4}>
              <Card className="buyer-stat-card">
                <Card.Body>
                  <span className="buyer-stat-label">Completed Profiles</span>
                  <div className="buyer-stat-count">{stats.completedProfiles}</div>
                  <small className="buyer-stat-meta">
                    Email, address &amp; district set
                  </small>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={12} lg={4}>
              <Card className="buyer-stat-card">
                <Card.Body>
                  <span className="buyer-stat-label">Primary Buyer ID</span>
                  <div className="buyer-stat-id">{stats.activeBuyerId}</div>
                  <small className="buyer-stat-meta">Uttarakhand Fisheries</small>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Buyer Profile Cards */}
          {isLoading && buyers.length === 0 ? (
            <Card className="buyer-info-card">
              <Card.Body>
                <Spinner size="sm" animation="border" className="me-2" />
                Loading buyer details...
              </Card.Body>
            </Card>
          ) : buyers.length === 0 ? (
            <Card className="buyer-info-card">
              <Card.Body>No buyer records found.</Card.Body>
            </Card>
          ) : (
            <Row className="g-4">
              {buyers.map((buyer) => {
                const key = buyer.id ?? buyer.buyer_id;
                const isEditing = editingBuyerId === key;

                return (
                  <Col xs={12} xl={6} key={key}>
                    <Card className="buyer-profile-card">
                      <Card.Body>
                        <div className="buyer-profile-top">
                          <div>
                            <Badge bg="info" text="dark" className="mb-2">
                              {buyer.buyer_id}
                            </Badge>
                            <h2 className="buyer-profile-name">
                              {buyer.full_name || "Unnamed Buyer"}
                            </h2>
                          </div>
                          {!isEditing && (
                            <Button
                              variant="outline-primary"
                              size="sm"
                              onClick={() => startEditing(buyer)}
                            >
                              Edit Profile
                            </Button>
                          )}
                        </div>

                        {isEditing ? (
                          <Form onSubmit={handlePutUpdate} className="mt-3">
                            <Form.Group className="mb-2">
                              <Form.Label>Buyer ID</Form.Label>
                              <Form.Control
                                type="text"
                                name="buyer_id"
                                value={formData.buyer_id}
                                readOnly
                              />
                            </Form.Group>

                            <Form.Group className="mb-2">
                              <Form.Label>Full Name</Form.Label>
                              <Form.Control
                                type="text"
                                name="full_name"
                                value={formData.full_name}
                                onChange={handleFieldChange}
                                required
                              />
                            </Form.Group>

                            <Form.Group className="mb-2">
                              <Form.Label>Email</Form.Label>
                              <Form.Control
                                type="email"
                                name="email"
                                placeholder="pr@hmail.com"
                                value={formData.email}
                                onChange={handleFieldChange}
                              />
                            </Form.Group>

                            <Form.Group className="mb-2">
                              <Form.Label>Delivery Address</Form.Label>
                              <Form.Control
                                type="text"
                                name="delivery_address"
                                placeholder="ddun"
                                value={formData.delivery_address}
                                onChange={handleFieldChange}
                              />
                            </Form.Group>

                            <Form.Group className="mb-3">
                              <Form.Label>District</Form.Label>
                              <Form.Control
                                type="text"
                                name="district"
                                placeholder="Dehradun"
                                value={formData.district}
                                onChange={handleFieldChange}
                              />
                            </Form.Group>

                            <div className="buyer-form-actions">
                              <Button
                                type="submit"
                                variant="primary"
                                size="sm"
                                disabled={isSaving}
                              >
                                {isSaving ? "Saving..." : "Save (PUT)"}
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={cancelEditing}
                                disabled={isSaving}
                              >
                                Cancel
                              </Button>
                            </div>
                          </Form>
                        ) : (
                          <div className="buyer-details-grid">
                            <div>
                              <span className="detail-label">Phone Number</span>
                              <span className="detail-value">
                                {buyer.phone_number || "—"}
                              </span>
                            </div>
                            <div>
                              <span className="detail-label">Email</span>
                              <span className="detail-value">
                                {buyer.email || "Not provided"}
                              </span>
                            </div>
                            <div>
                              <span className="detail-label">Delivery Address</span>
                              <span className="detail-value">
                                {buyer.delivery_address || "Not provided"}
                              </span>
                            </div>
                            <div>
                              <span className="detail-label">District</span>
                              <span className="detail-value">
                                {buyer.district || "Not provided"}
                              </span>
                            </div>
                            <div>
                              <span className="detail-label">State</span>
                              <span className="detail-value">
                                {buyer.state || "—"}
                              </span>
                            </div>
                          </div>
                        )}
                      </Card.Body>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          )}
        </Container>
      </div>
    </div>
  );
};

export default FishBuyerDashBoard;