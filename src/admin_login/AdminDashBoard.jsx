
import React, { useState, useEffect, useCallback } from "react";
import { Spinner } from "react-bootstrap";
import { useNavigate } from "react-router-dom";

import "../assets/css/adminleftnav.css";
import "../css/AdminDashboard.css";

import AdminHeader from "./AdminHeader";
import AdminLeftNav from "./AdminLeftNav";
import { apiClient } from "../api";
import { useAuth } from "../auth_contax/AuthContax.jsx";

const AdminDashBoard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const roleTheme = user?.role === "district-admin" ? "district" : "admin";
  const roleLabel = user?.role === "district-admin" ? "District Admin" : "Technical Panel";

  const [farmers, setFarmers] = useState([]);
  const [farmersLoading, setFarmersLoading] = useState(false);
  const [farmersError, setFarmersError] = useState("");

  const [fishStockCount, setFishStockCount] = useState(0);
  const [fishStockLoading, setFishStockLoading] = useState(false);
  const [fishStockError, setFishStockError] = useState("");

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  // Fetch Farmers API
  const fetchFarmers = useCallback(async () => {
    setFarmersLoading(true);
    setFarmersError("");

    try {
      const response = await apiClient.get("fisheries/farmers/", {
        withCredentials: true,
      });

      const responseData = response.data;
      const farmerData = responseData?.data?.data;

      if (
        responseData?.status !== true ||
        responseData?.data?.status !== true ||
        !Array.isArray(farmerData)
      ) {
        throw new Error(
          responseData?.message || "Invalid farmers API response"
        );
      }

      setFarmers(farmerData);
    } catch (error) {
      console.error("Fetch Farmers Error:", error);

      const message =
        error.response?.data?.message ||
        error.message ||
        "Unable to fetch farmer details.";

      setFarmers([]);
      setFarmersError(message);
    } finally {
      setFarmersLoading(false);
    }
  }, []);

  // Fetch Fish Stock API
  const fetchFishStock = useCallback(async () => {
    setFishStockLoading(true);
    setFishStockError("");

    try {
      const response = await apiClient.get("farmers-fish-stock/", {
        withCredentials: true,
      });

      const responseData = response.data;
      const innerData = responseData?.data;
      const rawFarmers = Array.isArray(innerData?.data)
        ? innerData.data
        : Array.isArray(innerData)
        ? innerData
        : Array.isArray(responseData?.data)
        ? responseData.data
        : [];

      if (responseData?.status === false || innerData?.status === false) {
        throw new Error(
          responseData?.message ||
            innerData?.message ||
            "Unable to fetch fish stock."
        );
      }

      const stockCount = rawFarmers.reduce(
        (total, farmer) =>
          total +
          (Array.isArray(farmer.fish_stock) ? farmer.fish_stock.length : 0),
        0
      );

      setFishStockCount(stockCount);
    } catch (error) {
      console.error("Fetch Fish Stock Error:", error);

      const message =
        error.response?.data?.message ||
        error.message ||
        "Unable to fetch fish stock.";

      setFishStockCount(0);
      setFishStockError(message);
    } finally {
      setFishStockLoading(false);
    }
  }, []);

  // Responsive Device Handling
  useEffect(() => {
    const checkDevice = () => {
      const width = window.innerWidth;

      setIsMobile(width < 768);
      setIsTablet(width >= 768 && width < 1024);
      setSidebarOpen(width >= 1024);
    };

    checkDevice();

    window.addEventListener("resize", checkDevice);

    return () => {
      window.removeEventListener("resize", checkDevice);
    };
  }, []);

  // Fetch API on Component Mount
  useEffect(() => {
    fetchFarmers();
    fetchFishStock();
  }, [fetchFarmers, fetchFishStock]);

  const toggleSidebar = () => setSidebarOpen((open) => !open);

  return (
    <div className="dashboard-container">

      {/* Sidebar */}
      <AdminLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
        roleTheme={roleTheme}
        roleLabel={roleLabel}
      />

      {/* Main Content */}
      <div className="main-content">

        {/* Header */}
        <AdminHeader toggleSidebar={toggleSidebar} roleTheme={roleTheme} roleLabel={roleLabel} />

        {/* Scrollable Dashboard Content */}
        <main className="dashboard-scroll-content">
          <div className="dashboard-body dashboard-main-container">

            <h1 className="page-title">Dashboard</h1>

            {/* Dashboard Statistics */}
            <div className="admin-dashboard-stats">

              <button
                type="button"
                className="farmer-count-card"
                onClick={() => navigate("/FarmerDetails")}
                aria-label="View farmer details"
              >
                <span className="farmer-count-card-label">
                  Total Farmers
                </span>

                <span className="farmer-count-card-value">
                  {farmersLoading ? (
                    <Spinner animation="border" size="sm" />
                  ) : (
                    farmers.length
                  )}
                </span>

                <span className="farmer-count-card-link">
                  View farmer details
                  <i
                    className="bi bi-arrow-right"
                    aria-hidden="true"
                  />
                </span>
              </button>

              <button
                type="button"
                className="farmer-count-card"
                onClick={() => navigate("/FarmerFishStock")}
                aria-label="View farmer fish stock"
              >
                <span className="farmer-count-card-label">
                  Total Fish Stock
                </span>

                <span className="farmer-count-card-value">
                  {fishStockLoading ? (
                    <Spinner animation="border" size="sm" />
                  ) : (
                    fishStockCount
                  )}
                </span>

                <span className="farmer-count-card-link">
                  View fish stock
                  <i
                    className="bi bi-arrow-right"
                    aria-hidden="true"
                  />
                </span>
              </button>

            </div>

            {/* API Error */}
            {farmersError && (
              <p className="farmer-count-error" role="alert">
                {farmersError}
              </p>
            )}

            {fishStockError && (
              <p className="farmer-count-error" role="alert">
                {fishStockError}
              </p>
            )}

          </div>
        </main>

      </div>
    </div>
  );
};

export default AdminDashBoard;
