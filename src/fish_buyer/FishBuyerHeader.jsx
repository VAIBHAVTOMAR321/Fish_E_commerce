import React, { useState, useEffect, useCallback } from "react";
import {
  Container,
  Row,
  Col,
  Button,
  Badge,
  Dropdown,
} from "react-bootstrap";
import {
  FaBars,
  FaSignOutAlt,
  FaShoppingBasket,
  FaUserCircle,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth_contax/AuthContax";

const CART_STORAGE_KEY = "fish_buyer_cart";

const getStoredBasketCount = () => {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
};

function FishBuyerHeader({ toggleSidebar, basketCount, onOpenBasket }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [storedCount, setStoredCount] = useState(getStoredBasketCount);

  const syncBasketCount = useCallback(() => {
    setStoredCount(getStoredBasketCount());
  }, []);

  useEffect(() => {
    syncBasketCount();
    window.addEventListener("storage", syncBasketCount);
    window.addEventListener("fishBuyerCartUpdated", syncBasketCount);
    return () => {
      window.removeEventListener("storage", syncBasketCount);
      window.removeEventListener("fishBuyerCartUpdated", syncBasketCount);
    };
  }, [syncBasketCount]);

  const displayCount =
    typeof basketCount === "number" ? basketCount : storedCount;

  const handleBasketClick = () => {
    if (typeof onOpenBasket === "function") {
      onOpenBasket();
    } else {
      navigate("/cart");
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  return (
    <header className="dashboard-header role-header role-buyer">
      <Container fluid>
        <Row className="align-items-center">
          <Col xs="auto">
            <Button
              variant="light"
              className="sidebar-toggle"
              onClick={toggleSidebar}
            >
              <FaBars />
            </Button>
          </Col>

          <Col>
            <h1 className="role-header-title">Fish Buyer Dashboard</h1>
            <span className="role-header-subtitle">Fish orders and purchases</span>
          </Col>

          <Col xs="auto">
            <div className="header-actions d-flex align-items-center gap-2">
              <Button
                variant="outline-light"
                size="sm"
                className="d-flex align-items-center gap-2 position-relative"
                onClick={handleBasketClick}
              >
                <FaShoppingBasket />
                <span className="d-none d-sm-inline">Basket</span>
                <Badge pill bg="warning" text="dark">
                  {displayCount}
                </Badge>
              </Button>

              <Dropdown align="end">
                <Dropdown.Toggle variant="light" size="sm" className="user-profile-btn">
                  <FaUserCircle className="me-1" />
                  <span className="user-name d-none d-md-inline">Fish Buyer</span>
                </Dropdown.Toggle>
                <Dropdown.Menu>
                  <Dropdown.Item onClick={handleLogout}>
                    <FaSignOutAlt className="me-2" /> Logout
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            </div>
          </Col>
        </Row>
      </Container>
    </header>
  );
}

export default FishBuyerHeader;