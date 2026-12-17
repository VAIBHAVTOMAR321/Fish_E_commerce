import React, { useState, useEffect } from "react";
import { Container, Card, Button, Row, Col, Alert } from "react-bootstrap";


import "../assets/css/adminleftnav.css";

import { useNavigate } from "react-router-dom";
import FishBuyerLeftNav from "./FishBuyerLeftNav";
import FishBuyerHeader from "./FishBuyerHeader";



const FishBuyerDashBoard = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [consultationHistory, setConsultationHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Check device width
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








  return (
    <>
      <div className="dashboard-container">
        {/* Left Sidebar */}
        <FishBuyerLeftNav
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          isMobile={isMobile}
          isTablet={isTablet}
        />

        {/* Main Content */}
        <div className="main-content">
          <FishBuyerHeader toggleSidebar={toggleSidebar} />

          <Container fluid className="dashboard-body dashboard-main-container">
            <h1 className="page-title">Dashboard</h1>
            <p>Welcome to your consultation dashboard!</p>

        
          </Container>
        </div>
      </div>
    </>
  );
};

export default FishBuyerDashBoard;
