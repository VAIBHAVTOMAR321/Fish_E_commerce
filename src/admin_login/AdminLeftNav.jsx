import React, { useState } from "react";
import { Nav, Offcanvas, Collapse } from "react-bootstrap";
import {
  FaTachometerAlt,
  FaSignOutAlt,
  FaChevronDown,
  FaChevronRight,
  FaImages,
  
  FaUsers,
  FaBook,
  FaBuilding,
  FaImage,
  FaTools,
  FaComments,
  FaCube,
  FaProjectDiagram,
  FaServer,
  FaUserCircle,
} from "react-icons/fa";
import axios from "axios";
import "../assets/css/adminleftnav.css";
import "../assets/css/admin-overall-leftnav.css";
import "../assets/css/district-admin-leftnav.css";
import { Link, useLocation } from "react-router-dom";
import {
  FaInfoCircle,
  FaEdit,
  FaListUl,
  FaBullseye,
  FaPlusSquare,
  FaTasks
} from "react-icons/fa";
import {  useNavigate } from "react-router-dom"; // Add useNavigate import


// import BRLogo from "../../assets/images/brainrock_logo.png";



const AdminLeftNav = ({ sidebarOpen, setSidebarOpen, isMobile, isTablet, roleTheme = "admin", roleLabel = "Overall Admin" }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();


 // Add logout handler function
    const handleLogout = () => {
        navigate("/", { replace: true });
    };


    const [userRole, setUserRole] = useState(null);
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
      icon: <FaImages />,
      label: "Fish Listings",
      path: "/AddFishListing",
      active: true,
    },
     {
      icon: <FaTachometerAlt />,
      label: "Fish Stock",
      path: "/FarmerFishStock",
      active: true,
    },
    {
      icon: <FaTachometerAlt />,
      label: "Home Details",
      path: "/HomeDetails",
      active: true,
    },
     {
      icon: <FaTachometerAlt />,
      label: "Fish Prices",
      path: "/FishPrices",
      active: true,
    },



  



     


  

    
    
 


   
  

 
  ];
  return (
    <>
      {/* Desktop Sidebar */}
      <div
        className={`sidebar role-sidebar role-${roleTheme} ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}
      >
        <div className="sidebar-header">
          <div className="logo-container">
            <div className="logo">
             <span className="role-brand-mark"><FaBuilding /></span><span className="role-logo-text">{roleLabel}</span>
              {/* <span className="logo-text"><img src={BRLogo} alt="text"></img></span> */}
            </div>
          </div>
        </div>

        <Nav className="sidebar-nav flex-column">
          
        {menuItems
  .filter(item =>
    item.allowedRoles ? item.allowedRoles.includes(userRole) : true
  )
  .map((item, index) => (
    <div key={index}>
      {/* If submenu exists */}
      {item.submenu ? (
        <Nav.Link
          className={`nav-item ${pathname === item.path ? "active" : ""}`}
          onClick={() => toggleSubmenu(index)}
        >
          <span className="nav-icon">{item.icon}</span>
          <span className="nav-text">{item.label}</span>
          <span className="submenu-arrow">
            {openSubmenu === index ? <FaChevronDown /> : <FaChevronRight />}
          </span>
        </Nav.Link>
      ) : (
        <Link
          to={item.path}
          className={`nav-item nav-link ${pathname === item.path ? "active" : ""}`}
          onClick={() => setSidebarOpen(false)}
        >
          <span className="nav-icon">{item.icon}</span>
          <span className="nav-text">{item.label}</span>
        </Link>
      )}

      {/* Submenu */}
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
                <span className="nav-text br-text-sub">{subItem.label}</span>
              </Link>
            ))}
          </div>
        </Collapse>
      )}
    </div>
  ))}

        </Nav>

        <div className="sidebar-footer">
          <Nav.Link
            className="nav-item logout-btn"
       onClick={handleLogout} // Use the handleLogout function
          >
            <span className="nav-icon">
              <FaSignOutAlt />
            </span>
            <span className="nav-text">Logout</span>
          </Nav.Link>
        </div>
      </div>

      {/*  Mobile / Tablet Sidebar (Offcanvas) */}
  <Offcanvas
  show={(isMobile || isTablet) && sidebarOpen}
  onHide={() => setSidebarOpen(false)}
  className={`mobile-sidebar role-sidebar role-${roleTheme}`}
  placement="start"
  backdrop={true}
  scroll={false}
  enforceFocus={false} //  ADD THIS LINE — fixes close button focus issue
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
              <span className="nav-text br-nav-text-mob">{item.label}</span>
              <span className="submenu-arrow">
                {openSubmenu === index ? <FaChevronDown /> : <FaChevronRight />}
              </span>
            </Nav.Link>
          ) : (
            <Link
              to={item.path}
              className={`nav-item nav-link ${pathname === item.path ? "active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-text br-nav-text-mob">{item.label}</span>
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

      {/* Add logout button to mobile menu as well */}
                        <Nav.Link
                            className="nav-item logout-btn"
                            onClick={handleLogout}
                        >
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
