import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Container, Card, Button, Row, Col, Alert, Badge, Spinner, Form } from "react-bootstrap";
import {
  FaCheckCircle,
  FaFish,
  FaShoppingBasket,
  FaWeightHanging,
} from "react-icons/fa";
import { useAuth } from "../auth_contax/AuthContax";
import { apiClient } from "../api";
import FishBuyerLeftNav from "./FishBuyerLeftNav";
import FishBuyerHeader from "./FishBuyerHeader";
import CardItems from "./CardItems";
import "../assets/css/adminleftnav.css";
import "../assets/css/fishDashboard.css";
import "./AddCard.css";

const FISH_LISTINGS_API_URL = "fish-listings/";
const CUSTOMER_CART_API_URL = "customer-cart/";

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
      const response = await apiClient.get(FISH_LISTINGS_API_URL);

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
  }, []);

  const fetchCustomerCart = useCallback(async () => {
    try {
      const response = await apiClient.get(CUSTOMER_CART_API_URL);
      syncCartState(unwrapList(response?.data));
    } catch (err) {
      const statusCode = err?.response?.status;
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Unable to fetch customer cart.";
      setError(statusCode ? `(${statusCode}) ${msg}` : msg);
    }
  }, [syncCartState]);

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
        { headers: { "Content-Type": "application/json" } }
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
    <div className="dashboard-container fish-buyer-add-card">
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

        <Container
          fluid
          className="dashboard-body dashboard-main-container buyer-dashboard fish-listings-page"
        >
          <div className="buyer-dashboard-header fish-listings-header">
            <div>
              <span className="fish-listings-eyebrow">FRESHWATER MARKETPLACE</span>
              <h1 className="page-title">Fish Listings</h1>
              <p className="buyer-dashboard-subtitle fish-listings-subtitle">
                {user?.full_name || user?.name || user?.username
                  ? `Welcome, ${user.full_name || user.name || user.username}. `
                  : ""}
                Explore available fish and add fresh stock to your basket.
              </p>
            </div>
            <div className="buyer-header-actions fish-listings-actions">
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
                Basket · {stats.basketCount} items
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
          <Row className="g-3 mb-4 buyer-stats-row fish-listing-stats">
            <Col xs={12} sm={6} lg={3}>
              <Card className="buyer-stat-card fish-listing-stat-card">
                <Card.Body>
                  <span className="fish-listing-stat-icon fish-listing-stat-icon-blue"><FaFish /></span>
                  <div className="fish-listing-stat-copy">
                    <span className="buyer-stat-label">Total listings</span>
                  <div className="buyer-stat-count">{stats.totalListings}</div>
                  </div>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Card className="buyer-stat-card fish-listing-stat-card">
                <Card.Body>
                  <span className="fish-listing-stat-icon fish-listing-stat-icon-green"><FaCheckCircle /></span>
                  <div className="fish-listing-stat-copy">
                    <span className="buyer-stat-label">Available now</span>
                  <div className="buyer-stat-count">{stats.availableCount}</div>
                  </div>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Card className="buyer-stat-card fish-listing-stat-card">
                <Card.Body>
                  <span className="fish-listing-stat-icon fish-listing-stat-icon-amber"><FaWeightHanging /></span>
                  <div className="fish-listing-stat-copy">
                    <span className="buyer-stat-label">Stock available</span>
                  <div className="buyer-stat-count">{stats.totalAvailableKg} kg</div>
                  </div>
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} sm={6} lg={3}>
              <Card className="buyer-stat-card fish-listing-stat-card">
                <Card.Body>
                  <span className="fish-listing-stat-icon fish-listing-stat-icon-navy"><FaShoppingBasket /></span>
                  <div className="fish-listing-stat-copy">
                    <span className="buyer-stat-label">Basket contents</span>
                  <div className="buyer-stat-count">{stats.basketCount}</div>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          {/* Listings Grid */}
          {isLoading && listings.length === 0 ? (
            <Card className="buyer-info-card fish-listings-state">
              <Card.Body className="fish-listings-state-body">
                <Spinner size="sm" animation="border" className="me-2" />
                Loading fish listings...
              </Card.Body>
            </Card>
          ) : listings.length === 0 ? (
            <Card className="buyer-info-card fish-listings-state">
              <Card.Body className="fish-listings-state-body">
                <strong>No fish listings found</strong>
                <span>Check again later for new available stock.</span>
              </Card.Body>
            </Card>
          ) : (
            <Row className="g-3 fish-listings-grid">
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
                  <Col xs={12} sm={6} xl={4} xxl={3} key={item.id}>
                    <Card className="buyer-profile-card fish-listing-card h-100">
                      {imgUrl && (
                        <Card.Img
                          variant="top"
                          className="fish-listing-image"
                          src={imgUrl}
                          alt={item.fish_name}
                        />
                      )}
                      <Card.Body className="fish-listing-card-body">
                        <div>
                          <div className="fish-listing-card-top">
                            <Badge
                              bg={isAvailable ? "success" : "secondary"}
                              className="fish-listing-badge"
                            >
                              <span className="fish-listing-status-dot" />
                              {isAvailable ? "Available" : item.status || "Unavailable"}
                            </Badge>
                            <small className="fish-listing-id">LOT #{item.id}</small>
                          </div>

                          <div className="fish-listing-title-row">
                            <h2 className="buyer-profile-name fish-listing-name">
                              {item.fish_name}
                            </h2>
                            <span className="fish-listing-price">
                              ₹{Number(item.price_per_kg || 0).toLocaleString("en-IN")}
                              <small>/kg</small>
                            </span>
                          </div>

                          <div className="fish-listing-tags">
                            <span>{item.fish_type || item.fish_size || "Freshwater"}</span>
                            {item.water_type && <span>{item.water_type}</span>}
                            {item.grade && <span>Grade {item.grade}</span>}
                          </div>

                          <div className="fish-listing-stock">
                            <span>Available stock</span>
                            <strong>{Number(item.available_quantity_kg || 0).toLocaleString("en-IN")} kg</strong>
                          </div>
                          <div className="fish-listing-seller">
                            Listed by <strong>{item.created_by || "Fish supplier"}</strong>
                          </div>
                        </div>

                        <div className="fish-listing-buy-row">
                          <Form.Control
                            type="number"
                            min={isAvailable ? 1 : 0}
                            max={maxQty}
                            value={qty}
                            disabled={!isAvailable || isAdding}
                            onChange={(e) => handleQtyChange(item.id, e.target.value, maxQty)}
                            className="fish-listing-quantity"
                            aria-label={`Quantity in kg for ${item.fish_name}`}
                          />
                          <Button
                            variant={isAvailable ? "primary" : "secondary"}
                            className="fish-listing-add-button"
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