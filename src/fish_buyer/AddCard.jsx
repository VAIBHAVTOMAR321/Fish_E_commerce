import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Container, Card, Button, Row, Col, Alert, Badge, Spinner, Form } from "react-bootstrap";
import { useAuth } from "../auth_contax/AuthContax";
import { apiClient } from "../api";
import FishBuyerLeftNav from "./FishBuyerLeftNav";
import FishBuyerHeader from "./FishBuyerHeader";
import CardItems from "./CardItems";
import "../assets/css/adminleftnav.css";
import "../assets/css/fishDashboard.css";

const FISH_LISTINGS_API_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/api/fish-listings/";

const CUSTOMER_CART_API_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/api/customer-cart/";

const BACKEND_MEDIA_BASE =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend";

const CART_STORAGE_KEY = "fish_buyer_cart";

const resolveImageUrl = (fishImage) => {
  if (!fishImage || typeof fishImage !== "string") return "";
  const trimmed = fishImage.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) return `${BACKEND_MEDIA_BASE}${trimmed}`;
  return `${BACKEND_MEDIA_BASE}/${trimmed}`;
};

const unwrapList = (payload) => {
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload)) return payload;
  return [];
};

const AddCard = () => {
  const { user } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  const [listings, setListings] = useState([]);
  const [selectedQtyMap, setSelectedQtyMap] = useState({});
  const [cartItems, setCartItems] = useState([]);
  const [showBasketModal, setShowBasketModal] = useState(false);

  const [addingId, setAddingId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const syncCartState = useCallback((nextItems) => {
    const safeList = Array.isArray(nextItems) ? nextItems : [];
    setCartItems(safeList);
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(safeList));
      window.dispatchEvent(new Event("fishBuyerCartUpdated"));
    } catch {
      // ignore storage errors
    }
  }, []);

  const getAuthConfig = useCallback(
    (extraHeaders = {}) => {
      const token =
        user?.access ||
        user?.token ||
        user?.auth_token ||
        user?.data?.access ||
        user?.data?.token ||
        (apiClient?.defaults?.headers?.common?.Authorization
          ? String(apiClient.defaults.headers.common.Authorization).replace(/^Bearer\s+/i, "")
          : null);

      return {
        withCredentials: true,
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...extraHeaders,
        },
      };
    },
    [user]
  );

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

  const fetchFishListings = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await apiClient.get(
        FISH_LISTINGS_API_URL,
        getAuthConfig()
      );

      const data = response?.data ?? null;
      if (data?.status === false) {
        throw new Error(data?.message || "Failed to load fish listings.");
      }

      const items = unwrapList(data);
      setListings(items);

      setSelectedQtyMap((prev) => {
        const next = { ...prev };
        items.forEach((item) => {
          const maxQty = Number(item.available_quantity_kg) || 0;
          if (next[item.id] === undefined) {
            next[item.id] = maxQty > 0 ? Math.min(5, maxQty) : 0;
          }
        });
        return next;
      });
    } catch (err) {
      const statusCode = err?.response?.status;
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Unable to fetch fish listings.";
      setError(statusCode ? `(${statusCode}) ${msg}` : msg);
    } finally {
      setIsLoading(false);
    }
  }, [getAuthConfig]);

  const fetchCustomerCart = useCallback(async () => {
    try {
      const response = await apiClient.get(
        CUSTOMER_CART_API_URL,
        getAuthConfig()
      );
      syncCartState(unwrapList(response?.data));
    } catch {
      // Keep local/empty cart until opened or added
    }
  }, [getAuthConfig, syncCartState]);

  useEffect(() => {
    fetchFishListings();
    fetchCustomerCart();
  }, [fetchFishListings, fetchCustomerCart]);

  const handleQtyChange = (id, value, maxQty) => {
    const parsed = Number(value);
    const clamped = Number.isFinite(parsed)
      ? Math.min(Math.max(parsed, 0), maxQty)
      : 0;
    setSelectedQtyMap((prev) => ({ ...prev, [id]: clamped }));
  };

  const handleAddToCart = async (item) => {
    setError("");
    setSuccessMessage("");
    const maxQty = Number(item.available_quantity_kg) || 0;
    const qty = Number(selectedQtyMap[item.id] ?? 1);

    if (String(item.status || "").toLowerCase() !== "available" || maxQty <= 0) {
      setError(`${item.fish_name} is currently unavailable.`);
      return;
    }
    if (qty <= 0 || qty > maxQty) {
      setError(`Enter a valid quantity between 1 and ${maxQty} kg.`);
      return;
    }

    const payload = {
      fish_name: item.fish_name,
      fish_type: item.fish_type || item.fish_size || "Standard",
      quantity_kg: Number(qty).toFixed(2),
      unit_price: Number(item.price_per_kg || 0).toFixed(2),
    };

    setAddingId(item.id);
    try {
      const response = await apiClient.post(
        CUSTOMER_CART_API_URL,
        payload,
        getAuthConfig({ "Content-Type": "application/json" })
      );

      const created = response?.data?.data || response?.data;
      if (created && created.id) {
        syncCartState([...cartItems, created]);
      } else {
        await fetchCustomerCart();
      }

      setSuccessMessage(
        `Added ${payload.quantity_kg} kg of ${item.fish_name} to cart.`
      );
    } catch (err) {
      const statusCode = err?.response?.status;
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Unable to add item to customer cart.";
      setError(statusCode ? `(${statusCode}) ${msg}` : msg);
    } finally {
      setAddingId(null);
    }
  };

  const stats = useMemo(() => {
    const totalListings = listings.length;
    const availableCount = listings.filter(
      (item) =>
        item.is_active !== false &&
        String(item.status || "").toLowerCase() === "available"
    ).length;
    const totalAvailableKg = listings.reduce(
      (sum, item) => sum + (Number(item.available_quantity_kg) || 0),
      0
    );
    const basketCount = cartItems.length;
    const selectedBasketKg = cartItems.reduce(
      (sum, item) => sum + (Number(item.quantity_kg) || 0),
      0
    );
    return {
      totalListings,
      availableCount,
      totalAvailableKg,
      basketCount,
      selectedBasketKg,
    };
  }, [listings, cartItems]);

  return (
    <div className="dashboard-container">
      <FishBuyerLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />

      <div className="main-content">
        <FishBuyerHeader
          toggleSidebar={toggleSidebar}
          basketCount={stats.basketCount}
          onOpenBasket={() => setShowBasketModal(true)}
        />

        <Container fluid className="dashboard-body dashboard-main-container buyer-dashboard">
          <div className="buyer-dashboard-header">
            <div>
              <h1 className="page-title">Fish Listings</h1>
              <p className="buyer-dashboard-subtitle">
                {user?.full_name ? `Welcome, ${user.full_name} — ` : ""}
                Browse current freshwater fish stock and add items to your cart.
              </p>
            </div>
            <div className="buyer-header-actions">
              <Button
                variant="outline-primary"
                size="sm"
                onClick={fetchFishListings}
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
                onClick={() => setShowBasketModal(true)}
              >
                Basket ({stats.basketCount} · {stats.selectedBasketKg.toFixed(1)} kg)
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
            <Col xs={12} sm={6} lg={3}>
              <Card className="buyer-stat-card">
                <Card.Body>
                  <span className="buyer-stat-label">Total Listings</span>
                  <div className="buyer-stat-count">{stats.totalListings}</div>
                  <small className="buyer-stat-meta">Fetched from listings API</small>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Card className="buyer-stat-card">
                <Card.Body>
                  <span className="buyer-stat-label">Available Listings</span>
                  <div className="buyer-stat-count">{stats.availableCount}</div>
                  <small className="buyer-stat-meta">Ready to order</small>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Card className="buyer-stat-card">
                <Card.Body>
                  <span className="buyer-stat-label">Total Stock</span>
                  <div className="buyer-stat-count">{stats.totalAvailableKg} kg</div>
                  <small className="buyer-stat-meta">Combined available weight</small>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Card className="buyer-stat-card">
                <Card.Body>
                  <span className="buyer-stat-label">Selected Basket</span>
                  <div className="buyer-stat-count">{stats.basketCount}</div>
                  <small className="buyer-stat-meta">
                    {stats.selectedBasketKg.toFixed(2)} kg total
                  </small>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Listings Grid */}
          {isLoading && listings.length === 0 ? (
            <Card className="buyer-info-card">
              <Card.Body>
                <Spinner size="sm" animation="border" className="me-2" />
                Loading fish listings...
              </Card.Body>
            </Card>
          ) : listings.length === 0 ? (
            <Card className="buyer-info-card">
              <Card.Body>No fish listings found.</Card.Body>
            </Card>
          ) : (
            <Row className="g-4">
              {listings.map((item) => {
                const isAvailable =
                  item.is_active !== false &&
                  String(item.status || "").toLowerCase() === "available" &&
                  Number(item.available_quantity_kg) > 0;
                const maxQty = Number(item.available_quantity_kg) || 0;
                const qty = selectedQtyMap[item.id] ?? (isAvailable ? 1 : 0);
                const imgUrl = resolveImageUrl(item.fish_image);
                const isAdding = addingId === item.id;

                return (
                  <Col xs={12} md={6} xl={4} key={item.id}>
                    <Card className="buyer-profile-card h-100">
                      {imgUrl && (
                        <Card.Img
                          variant="top"
                          src={imgUrl}
                          alt={item.fish_name}
                          style={{ height: "180px", objectFit: "cover" }}
                        />
                      )}
                      <Card.Body className="d-flex flex-column justify-content-between">
                        <div>
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <Badge bg={isAvailable ? "success" : "secondary"}>
                              {item.status || "unavailable"}
                            </Badge>
                            <small className="text-muted">#{item.id}</small>
                          </div>

                          <h2 className="buyer-profile-name mb-2">
                            {item.fish_name}
                          </h2>

                          <div className="buyer-details-grid">
                            <div>
                              <span className="detail-label">Water Type</span>
                              <span className="detail-value">{item.water_type || "—"}</span>
                            </div>
                            <div>
                              <span className="detail-label">Grade</span>
                              <span className="detail-value">{item.grade || "—"}</span>
                            </div>
                            <div>
                              <span className="detail-label">Fish Size</span>
                              <span className="detail-value">{item.fish_size || "Standard"}</span>
                            </div>
                            <div>
                              <span className="detail-label">Price / kg</span>
                              <span className="detail-value">₹{item.price_per_kg}</span>
                            </div>
                            <div>
                              <span className="detail-label">Available Qty</span>
                              <span className="detail-value">{item.available_quantity_kg} kg</span>
                            </div>
                            <div>
                              <span className="detail-label">Listed By</span>
                              <span className="detail-value">{item.created_by || "—"}</span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 pt-3 border-top d-flex align-items-center gap-2">
                          <Form.Control
                            type="number"
                            min={isAvailable ? 1 : 0}
                            max={maxQty}
                            value={qty}
                            disabled={!isAvailable || isAdding}
                            onChange={(e) => handleQtyChange(item.id, e.target.value, maxQty)}
                            style={{ maxWidth: "90px" }}
                            aria-label={`Quantity in kg for ${item.fish_name}`}
                          />
                          <Button
                            variant={isAvailable ? "primary" : "secondary"}
                            size="sm"
                            className="flex-grow-1"
                            disabled={!isAvailable || isAdding}
                            onClick={() => handleAddToCart(item)}
                          >
                            {isAdding
                              ? "Adding..."
                              : isAvailable
                              ? "Add to Cart"
                              : "Unavailable"}
                          </Button>
                        </div>
                      </Card.Body>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          )}
        </Container>
      </div>

      <CardItems
        show={showBasketModal}
        onClose={() => setShowBasketModal(false)}
        cartItems={cartItems}
        onCartChange={syncCartState}
        onOrderSuccess={() => {
          fetchFishListings();
        }}
      />
    </div>
  );
};

export default AddCard;