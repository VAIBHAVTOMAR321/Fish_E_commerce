import React, { useState } from "react";
import { Nav, Offcanvas, Collapse } from "react-bootstrap";
import {
  FaTachometerAlt,
  FaSignOutAlt,
  FaChevronDown,
  FaChevronRight,
  FaUsers,
  FaBuilding,
  FaFish,
  FaBoxes,
  FaHome,
  FaRupeeSign,
  FaShoppingCart,
  FaTruck,
} from "react-icons/fa";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "../assets/css/adminleftnav.css";
import "../assets/css/admin-overall-leftnav.css";
import "../assets/css/district-admin-leftnav.css";

const AdminLeftNav = ({
  sidebarOpen,
  setSidebarOpen,
  isMobile,
  isTablet,
  roleTheme = "Admin",
  roleLabel = "Technical Panel",
}) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleLogout = () => {
    navigate("/", { replace: true });
  };

  const [userRole] = useState(null);
  const [openSubmenu, setOpenSubmenu] = useState(null);

  const toggleSubmenu = (index) => {
    setOpenSubmenu(openSubmenu === index ? null : index);
  };

  const menuItems = [
    {
      icon: <FaTachometerAlt />,
      label: "Dashboard",
      path: "/AdminDashBoard",
      active: true,
    },
    {
      icon: <FaUsers />,
      label: "Farmer Details",
      path: "/FarmerDetails",
      active: true,
    },
    {
      icon: <FaFish />,
      label: "Fish Listings",
      path: "/AddFishListing",
      active: true,
    },
    {
      icon: <FaBoxes />,
      label: "Fish Stock",
      path: "/FarmerFishStock",
      active: true,
    },
    {
      icon: <FaHome />,
      label: "Home Details",
      path: "/HomeDetails",
      active: true,
    },
    {
      icon: <FaRupeeSign />,
      label: "Fish Prices",
      path: "/FishPrices",
      active: true,
    },
      {
      icon: <FaUsers />,
      label: "Vehicle Registration",
      path: "/VehicleRegistration",
      active: true,
    },
      {
        icon: <FaShoppingCart />,
        label: "My Orders",
        path: "/AdminInventoryOrderHistory",
        active: true,
      },
      {
        icon: <FaTruck />,
        label: "Market Orders",
        path: "/AdminMarketOrderHistory",
        active: true,
      },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <div
        className={`sidebar role-sidebar-admin role-${roleTheme} ${
          sidebarOpen ? "sidebar-open" : "sidebar-closed"
        }`}
      >
        <div className="sidebar-header">
          <div className="logo-container">
            <div className="logo">
              <span className="role-brand-mark">
                <FaBuilding />
              </span>
              <span className="role-logo-text">{roleLabel}</span>
            </div>
          </div>
        </div>

        <Nav className="sidebar-nav flex-column">
          {menuItems
            .filter((item) =>
              item.allowedRoles ? item.allowedRoles.includes(userRole) : true
            )
            .map((item, index) => (
              <div key={index}>
                {item.submenu ? (
                  <Nav.Link
                    className={`nav-item ${pathname === item.path ? "active" : ""}`}
                    onClick={() => toggleSubmenu(index)}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    <span className="nav-text">{item.label}</span>
                    <span className="submenu-arrow">
                      {openSubmenu === index ? (
                        <FaChevronDown />
                      ) : (
                        <FaChevronRight />
                      )}
                    </span>
                  </Nav.Link>
                ) : (
                  <Link
                    to={item.path}
                    className={`nav-item nav-link ${
                      pathname === item.path ? "active" : ""
                    }`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    <span className="nav-text">{item.label}</span>
                  </Link>
                )}

                {item.submenu && (
                  <Collapse in={openSubmenu === index}>
                    <div className="submenu-container">
                      {item.submenu.map((subItem, subIndex) => (
                        <Link
                          key={subIndex}
                          to={subItem.path}
                          className="submenu-item nav-link"
                          onClick={() => setSidebarOpen(false)}
                        >
                          <span className="submenu-icon">{subItem.icon}</span>
                          <span className="nav-text br-text-sub">
                            {subItem.label}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </Collapse>
                )}
              </div>
            ))}
        </Nav>

        <div className="sidebar-footer">
          <Nav.Link className="nav-item logout-btn" onClick={handleLogout}>
            <span className="nav-icon">
              <FaSignOutAlt />
            </span>
            <span className="nav-text">Logout</span>
          </Nav.Link>
        </div>
      </div>

      {/* Mobile / Tablet Sidebar (Offcanvas) */}
      <Offcanvas
        show={(isMobile || isTablet) && sidebarOpen}
        onHide={() => setSidebarOpen(false)}
        className={`mobile-sidebar role-sidebar role-${roleTheme}`}
        placement="start"
        backdrop={true}
        scroll={false}
        enforceFocus={false}
      >
        <Offcanvas.Header closeButton className="br-offcanvas-header">
          <Offcanvas.Title className="br-off-title">{roleLabel}</Offcanvas.Title>
        </Offcanvas.Header>

        <Offcanvas.Body className="br-offcanvas">
          <Nav className="flex-column">
            {menuItems.map((item, index) => (
              <div key={index}>
                {item.submenu ? (
                  <Nav.Link
                    className={`nav-item ${pathname === item.path ? "active" : ""}`}
                    onClick={() => toggleSubmenu(index)}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    <span className="nav-text br-nav-text-mob">
                      {item.label}
                    </span>
                    <span className="submenu-arrow">
                      {openSubmenu === index ? (
                        <FaChevronDown />
                      ) : (
                        <FaChevronRight />
                      )}
                    </span>
                  </Nav.Link>
                ) : (
                  <Link
                    to={item.path}
                    className={`nav-item nav-link ${
                      pathname === item.path ? "active" : ""
                    }`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    <span className="nav-text br-nav-text-mob">
                      {item.label}
                    </span>
                  </Link>
                )}

                {item.submenu && (
                  <Collapse in={openSubmenu === index}>
                    <div className="submenu-container">
                      {item.submenu.map((subItem, subIndex) => (
                        <Link
                          key={subIndex}
                          to={subItem.path}
                          className="submenu-item nav-link"
                          onClick={() => setSidebarOpen(false)}
                        >
                          <span className="nav-text">{subItem.label}</span>
                        </Link>
                      ))}
                    </div>
                  </Collapse>
                )}
              </div>
            ))}

            <Nav.Link className="nav-item logout-btn" onClick={handleLogout}>
              <span className="nav-icon">
                <FaSignOutAlt />
              </span>
              <span className="nav-text">Logout</span>
            </Nav.Link>
          </Nav>
        </Offcanvas.Body>
      </Offcanvas>
    </>
  );
};

export default AdminLeftNav;