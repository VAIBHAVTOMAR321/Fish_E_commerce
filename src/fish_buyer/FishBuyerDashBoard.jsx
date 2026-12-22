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
} from "react-bootstrap";
import {
  FaBoxOpen,
  FaFish,
  FaMapMarkerAlt,
  FaPencilAlt,
  FaRedoAlt,
  FaShoppingBasket,
  FaShoppingBag,
  FaTruck,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import { apiClient } from "../api";
import { useAuth } from "../auth_contax/AuthContax";
import FishBuyerLeftNav from "./FishBuyerLeftNav";
import FishBuyerHeader from "./FishBuyerHeader";
import CardItems from "./CardItems";
import "../assets/css/adminleftnav.css";
import "./FishBuyerDashBoard.css";

const BUYER_PROFILE_URL = "fish-buyers/register/";
const CUSTOMER_ORDERS_URL = "customer-orders/";
const CUSTOMER_CART_URL = "customer-cart/";
const FISH_LISTINGS_URL = "fish-listings/";
const CART_STORAGE_KEY = "fish_buyer_cart";
const PAST_STATUSES = new Set([
  "delivered",
  "completed",
  "cancelled",
  "canceled",
  "rejected",
  "failed",
  "returned",
]);

const unwrapList = (payload) => {
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.data?.results)) return payload.data.results;
  if (
    payload?.data &&
    typeof payload.data === "object" &&
    (payload.data.buyer_id || payload.data.order_id || payload.data.fish_name)
  ) {
    return [payload.data];
  }
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object" && (payload.buyer_id || payload.order_id || payload.fish_name)) {
    return [payload];
  }
  return [];
};

const normalizeStatus = (value) =>
  String(value || "pending")
    .trim()
    .toLowerCase()
    .replaceAll(" ", "_");

const isPastOrder = (order) =>
  [order.delivery_status, order.order_status, order.status]
    .map(normalizeStatus)
    .some((status) => PAST_STATUSES.has(status));

const statusClass = (value) =>
  `buyer-home-status-${normalizeStatus(value).replaceAll(/[^a-z0-9]+/g, "-")}`;

const statusLabel = (value) =>
  normalizeStatus(value)
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const amount = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.detail ||
  error?.message ||
  fallback;

const fetchPayload = (url, label) =>
  apiClient.get(url, { headers: { Accept: "application/json" } }).then((response) => {
    if (response.data?.status === false) {
      throw new Error(response.data.message || `Unable to load ${label}.`);
    }
    return response.data;
  });

const findBuyerProfile = (profiles, user) => {
  const buyerId = String(user?.unique_id || user?.buyer_id || "").trim();
  if (buyerId) {
    const match = profiles.find(
      (profile) =>
        String(profile.buyer_id || "").trim().toLowerCase() ===
        buyerId.toLowerCase(),
    );
    if (match) return match;
  }

  const login = String(user?.email_or_phone || "").trim().toLowerCase();
  if (login) {
    const match = profiles.find(
      (profile) =>
        [profile.email, profile.phone_number]
          .filter(Boolean)
          .some((value) => String(value).trim().toLowerCase() === login),
    );
    if (match) return match;
  }

  const name = String(user?.name || user?.username || "").trim().toLowerCase();
  return name
    ? profiles.find(
        (profile) =>
          String(profile.full_name || "").trim().toLowerCase() === name,
      ) || null
    : null;
};

const dateLabel = (value) => {
  if (!value) return "Date not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const FishBuyerDashBoard = () => {
  const { user } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [buyerProfile, setBuyerProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [cartItems, setCartItems] = useState([]);
  const [listings, setListings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errors, setErrors] = useState([]);
  const [successMessage, setSuccessMessage] = useState("");
  const [showBasket, setShowBasket] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    buyer_id: "",
    full_name: "",
    email: "",
    delivery_address: "",
    district: "",
  });

  const syncCart = useCallback((items) => {
    const nextItems = Array.isArray(items) ? items : [];
    setCartItems(nextItems);
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextItems));
      window.dispatchEvent(new Event("fishBuyerCartUpdated"));
    } catch {
      // Cart API state remains authoritative when browser storage is unavailable.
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

  const fetchDashboardData = useCallback(async (quiet = false) => {
    if (quiet) setIsRefreshing(true);
    else setIsLoading(true);
    setErrors([]);

    const requests = [
      ["buyer profile", fetchPayload(BUYER_PROFILE_URL, "buyer profile")],
      ["orders", fetchPayload(CUSTOMER_ORDERS_URL, "orders")],
      ["basket", fetchPayload(CUSTOMER_CART_URL, "basket")],
      ["fish listings", fetchPayload(FISH_LISTINGS_URL, "fish listings")],
    ];
    const results = await Promise.allSettled(requests.map(([, request]) => request));
    const failures = [];

    results.forEach((result, index) => {
      const [label] = requests[index];
      if (result.status === "rejected") {
        failures.push(
          `${label}: ${getErrorMessage(result.reason, `Unable to load ${label}.`)}`,
        );
        if (label === "buyer profile") setBuyerProfile(null);
        if (label === "orders") setOrders([]);
        if (label === "basket") setCartItems([]);
        if (label === "fish listings") setListings([]);
        return;
      }

      const rows = unwrapList(result.value);
      if (label === "buyer profile") {
        setBuyerProfile(findBuyerProfile(rows, user));
      } else if (label === "orders") {
        setOrders(rows);
      } else if (label === "basket") {
        setCartItems(rows);
      } else {
        setListings(rows);
      }
    });

    setErrors(failures);
    setIsLoading(false);
    setIsRefreshing(false);
  }, [user]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleEditProfile = () => {
    if (!buyerProfile) return;
    setSuccessMessage("");
    setErrors([]);
    setFormData({
      buyer_id: buyerProfile.buyer_id || "",
      full_name: buyerProfile.full_name || "",
      email: buyerProfile.email || "",
      delivery_address: buyerProfile.delivery_address || "",
      district: buyerProfile.district || "",
    });
    setIsEditing(true);
  };

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setErrors([]);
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
      const response = await apiClient.put(BUYER_PROFILE_URL, payload, {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      });
      if (response.data?.status === false) {
        throw new Error(response.data.message || "Profile update failed.");
      }

      setBuyerProfile((current) => ({ ...current, ...payload }));
      setIsEditing(false);
      setSuccessMessage("Your buyer profile was updated.");
    } catch (error) {
      setErrors([
        getErrorMessage(error, "Unable to update your buyer profile."),
      ]);
    } finally {
      setIsSaving(false);
    }
  };

  const summary = useMemo(() => {
    const pastOrders = orders.filter(isPastOrder);
    const activeOrders = orders.filter((order) => !isPastOrder(order));
    const availableListings = listings.filter(
      (item) =>
        item.is_active !== false &&
        String(item.status || "").toLowerCase() === "available" &&
        Number(item.available_quantity_kg) > 0,
    );
    const basketWeight = cartItems.reduce(
      (total, item) => total + (Number(item.quantity_kg) || 0),
      0,
    );

    return {
      activeOrders: activeOrders.length,
      pastOrders: pastOrders.length,
      basketItems: cartItems.length,
      basketWeight,
      availableFish: availableListings.length,
      totalStock: availableListings.reduce(
        (total, item) => total + (Number(item.available_quantity_kg) || 0),
        0,
      ),
    };
  }, [orders, cartItems, listings]);

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort((first, second) => {
          const firstDate = new Date(first.created_at || 0).getTime() || 0;
          const secondDate = new Date(second.created_at || 0).getTime() || 0;
          return secondDate - firstDate || Number(second.id) - Number(first.id);
        })
        .slice(0, 4),
    [orders],
  );

  const toggleSidebar = () => setSidebarOpen((open) => !open);
  const fullName =
    buyerProfile?.full_name || user?.name || user?.username || "Fish buyer";
  const buyerId =
    buyerProfile?.buyer_id || user?.unique_id || user?.buyer_id || "Not available";

  return (
    <div className="dashboard-container fish-buyer-home">
      <FishBuyerLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />
      <div className="main-content">
        <FishBuyerHeader
          toggleSidebar={toggleSidebar}
          basketCount={summary.basketItems}
          onOpenBasket={() => setShowBasket(true)}
        />
        <Container fluid className="dashboard-body dashboard-main-container fish-buyer-home-content">
          <div className="fish-buyer-welcome">
            <div>
              <span className="fish-buyer-eyebrow">BUYER OVERVIEW</span>
              <h1>Welcome back, {fullName}</h1>
              <p>Keep track of your purchases, basket, and fish marketplace.</p>
            </div>
            <div className="fish-buyer-welcome-actions">
              <Button
                className="fish-buyer-refresh"
                onClick={() => fetchDashboardData(true)}
                disabled={isLoading || isRefreshing}
              >
                {isRefreshing ? (
                  <Spinner size="sm" animation="border" />
                ) : (
                  <FaRedoAlt aria-hidden="true" />
                )}
                {isRefreshing ? "Refreshing" : "Refresh"}
              </Button>
              <Button
                as={Link}
                to="/AddCard"
                className="fish-buyer-shop-button"
              >
                <FaFish aria-hidden="true" />
                Browse fish
              </Button>
            </div>
          </div>

          {errors.length > 0 && (
            <Alert variant="warning" className="fish-buyer-dashboard-alert">
              <strong>Some dashboard data could not be loaded.</strong>
              <ul className="mb-0 mt-1">
                {errors.map((message, index) => (
                  <li key={`${index}-${message}`}>{message}</li>
                ))}
              </ul>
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

          <Row className="g-3 fish-buyer-stat-row">
            <Col xs={6} xl={3}>
              <Card className="fish-buyer-stat-card">
                <Card.Body>
                  <span className="fish-buyer-stat-icon orders">
                    <FaTruck aria-hidden="true" />
                  </span>
                  <span>
                    <small>Current orders</small>
                    <strong>{isLoading ? "—" : summary.activeOrders}</strong>
                  </span>
                  <Link to="/FishBuyerOrders" aria-label="View current orders">
                    View
                  </Link>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} xl={3}>
              <Card className="fish-buyer-stat-card">
                <Card.Body>
                  <span className="fish-buyer-stat-icon history">
                    <FaBoxOpen aria-hidden="true" />
                  </span>
                  <span>
                    <small>Previous orders</small>
                    <strong>{isLoading ? "—" : summary.pastOrders}</strong>
                  </span>
                  <Link to="/FishBuyerOrders" aria-label="View previous orders">
                    View
                  </Link>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} xl={3}>
              <Card className="fish-buyer-stat-card">
                <Card.Body>
                  <span className="fish-buyer-stat-icon basket">
                    <FaShoppingBasket aria-hidden="true" />
                  </span>
                  <span>
                    <small>Basket items</small>
                    <strong>{isLoading ? "—" : summary.basketItems}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowBasket(true)}
                    aria-label="Open basket"
                  >
                    {summary.basketWeight.toFixed(1)} kg
                  </button>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} xl={3}>
              <Card className="fish-buyer-stat-card">
                <Card.Body>
                  <span className="fish-buyer-stat-icon market">
                    <FaFish aria-hidden="true" />
                  </span>
                  <span>
                    <small>Fish available</small>
                    <strong>{isLoading ? "—" : summary.availableFish}</strong>
                  </span>
                  <Link to="/AddCard" aria-label="Browse available fish">
                    {summary.totalStock.toLocaleString("en-IN")} kg
                  </Link>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Row className="g-3 fish-buyer-main-row">
            <Col xs={12} xl={8}>
              <Card className="fish-buyer-section-card fish-buyer-recent-orders">
                <Card.Body>
                  <div className="fish-buyer-section-heading">
                    <div>
                      <h2>Recent orders</h2>
                      <p>Your latest purchases and delivery progress.</p>
                    </div>
                    <Button
                      as={Link}
                      to="/FishBuyerOrders"
                      variant="link"
                      className="fish-buyer-view-all"
                    >
                      View all orders
                    </Button>
                  </div>

                  {isLoading && orders.length === 0 ? (
                    <div className="fish-buyer-dashboard-empty">
                      <Spinner size="sm" animation="border" />
                      <span>Loading your orders...</span>
                    </div>
                  ) : recentOrders.length === 0 ? (
                    <div className="fish-buyer-dashboard-empty fish-buyer-no-orders">
                      <FaShoppingBag aria-hidden="true" />
                      <strong>No orders yet</strong>
                      <span>Your purchases will appear here after checkout.</span>
                      <Button as={Link} to="/AddCard">
                        Browse fish
                      </Button>
                    </div>
                  ) : (
                    <div className="fish-buyer-recent-list">
                      {recentOrders.map((order) => {
                        const orderStatus =
                          order.delivery_status ||
                          order.order_status ||
                          order.status ||
                          "pending";
                        const orderItems = Array.isArray(order.order_items)
                          ? order.order_items
                          : [];
                        const fishSummary = orderItems
                          .slice(0, 2)
                          .map((item) => item.fish_name)
                          .filter(Boolean)
                          .join(", ");

                        return (
                          <div
                            className="fish-buyer-recent-order"
                            key={order.order_id || order.id}
                          >
                            <span className="fish-buyer-order-icon">
                              <FaBoxOpen aria-hidden="true" />
                            </span>
                            <span className="fish-buyer-order-summary">
                              <strong>{order.order_id || `Order #${order.id}`}</strong>
                              <small>
                                {fishSummary || `${orderItems.length} item(s)`}
                                {" · "}
                                {dateLabel(order.created_at)}
                              </small>
                            </span>
                            <Badge
                              className={`fish-buyer-order-status ${statusClass(orderStatus)}`}
                            >
                              {statusLabel(orderStatus)}
                            </Badge>
                            <strong className="fish-buyer-order-amount">
                              {amount(order.total_amount)}
                            </strong>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Col>

            <Col xs={12} xl={4}>
              <Card className="fish-buyer-section-card fish-buyer-profile-card">
                <Card.Body>
                  <div className="fish-buyer-section-heading">
                    <div>
                      <h2>Buyer profile</h2>
                      <p>Your account and delivery details.</p>
                    </div>
                    {buyerProfile && !isEditing && (
                      <Button
                        variant="link"
                        className="fish-buyer-edit-link"
                        onClick={handleEditProfile}
                      >
                        <FaPencilAlt aria-hidden="true" />
                        Edit
                      </Button>
                    )}
                  </div>

                  {isEditing ? (
                    <Form onSubmit={saveProfile} className="fish-buyer-profile-form">
                      <Form.Group>
                        <Form.Label>Buyer ID</Form.Label>
                        <Form.Control
                          name="buyer_id"
                          value={formData.buyer_id}
                          readOnly
                        />
                      </Form.Group>
                      <Form.Group>
                        <Form.Label>Full name</Form.Label>
                        <Form.Control
                          name="full_name"
                          value={formData.full_name}
                          onChange={handleProfileChange}
                          required
                        />
                      </Form.Group>
                      <Form.Group>
                        <Form.Label>Email</Form.Label>
                        <Form.Control
                          name="email"
                          type="email"
                          value={formData.email}
                          onChange={handleProfileChange}
                        />
                      </Form.Group>
                      <Form.Group>
                        <Form.Label>Delivery address</Form.Label>
                        <Form.Control
                          name="delivery_address"
                          value={formData.delivery_address}
                          onChange={handleProfileChange}
                        />
                      </Form.Group>
                      <Form.Group>
                        <Form.Label>District</Form.Label>
                        <Form.Control
                          name="district"
                          value={formData.district}
                          onChange={handleProfileChange}
                        />
                      </Form.Group>
                      <div className="fish-buyer-profile-actions">
                        <Button type="submit" disabled={isSaving}>
                          {isSaving ? "Saving..." : "Save profile"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline-secondary"
                          disabled={isSaving}
                          onClick={() => setIsEditing(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </Form>
                  ) : (
                    <>
                      <div className="fish-buyer-profile-identity">
                        <span className="fish-buyer-avatar">
                          {(fullName.charAt(0) || "B").toUpperCase()}
                        </span>
                        <span>
                          <strong>{fullName}</strong>
                          <small>{buyerId}</small>
                        </span>
                      </div>
                      <div className="fish-buyer-profile-details">
                        <div>
                          <small>Phone / login</small>
                          <strong>
                            {buyerProfile?.phone_number ||
                              buyerProfile?.email ||
                              user?.email_or_phone ||
                              "Not available"}
                          </strong>
                        </div>
                        <div>
                          <small>Email</small>
                          <strong>{buyerProfile?.email || "Not provided"}</strong>
                        </div>
                        <div>
                          <small>Delivery address</small>
                          <strong>
                            <FaMapMarkerAlt aria-hidden="true" />
                            {buyerProfile?.delivery_address ||
                              user?.delivery_address ||
                              "Add your delivery address"}
                          </strong>
                        </div>
                        <div>
                          <small>District</small>
                          <strong>
                            {buyerProfile?.district ||
                              user?.district ||
                              "Not provided"}
                          </strong>
                        </div>
                      </div>
                      {!buyerProfile && (
                        <p className="fish-buyer-profile-note">
                          Profile details are not available from the buyer
                          profile service right now.
                        </p>
                      )}
                    </>
                  )}
                </Card.Body>
              </Card>

              <Card className="fish-buyer-market-card">
                <Card.Body>
                  <div className="fish-buyer-market-icon">
                    <FaFish aria-hidden="true" />
                  </div>
                  <div>
                    <h2>Fresh fish, ready to explore</h2>
                    <p>
                      Browse {summary.availableFish} available listing(s) with{" "}
                      {summary.totalStock.toLocaleString("en-IN")} kg in stock.
                    </p>
                  </div>
                  <Button as={Link} to="/AddCard">
                    Explore listings
                  </Button>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Container>
      </div>

      <CardItems
        show={showBasket}
        onClose={() => setShowBasket(false)}
        cartItems={cartItems}
        onCartChange={syncCart}
        onOrderSuccess={() => fetchDashboardData(true)}
      />
    </div>
  );
};

export default FishBuyerDashBoard;
