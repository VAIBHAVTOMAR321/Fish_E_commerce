import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Alert, Spinner } from "react-bootstrap";

import "../assets/css/adminleftnav.css";
import "../css/FarmerDetails.css";

import AdminHeader from "./AdminHeader";
import AdminLeftNav from "./AdminLeftNav";
import AdminTableToolbar from "./AdminTableToolbar";
import AdminTableFooterCount from "./AdminTableFooterCount";
import DetailsModal from "../components/Modal/DetailsModal";
import { apiClient } from "../api";

// Date formatting
const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
};

const FarmerDetails = () => {
  // Sidebar states
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  // Farmer API states
  const [farmers, setFarmers] = useState([]);
  const [farmersLoading, setFarmersLoading] = useState(false);
  const [farmersError, setFarmersError] = useState("");
  const [viewFarmer, setViewFarmer] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const approvedFarmersCount = farmers.filter(
    (farmer) => String(farmer.status || "").toLowerCase() === "approved"
  ).length;

  const statusOptions = useMemo(
    () =>
      [...new Set(farmers.map((farmer) => farmer.status).filter(Boolean))]
        .sort((a, b) => String(a).localeCompare(String(b)))
        .map((status) => ({ value: String(status), label: String(status) })),
    [farmers]
  );

  const filteredFarmers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return farmers.filter((farmer) => {
      const matchesStatus =
        !statusFilter ||
        String(farmer.status || "").toLowerCase() ===
          statusFilter.toLowerCase();

      if (!matchesStatus) return false;
      if (!query) return true;

      return [
        farmer.id,
        farmer.farmer_name,
        farmer.reg_no,
        farmer.mobile_num,
        farmer.block,
        farmer.district,
        farmer.status,
        farmer.far_id,
        farmer.adhar_num,
        farmer.grp_name,
        farmer.grp_reg_no,
        farmer.grp_mem_no,
        farmer.far_address,
        farmer.remark,
        farmer.updated_by,
      ].some((value) => String(value ?? "").toLowerCase().includes(query));
    });
  }, [farmers, searchTerm, statusFilter]);

  // Fetch Farmers API
  const fetchFarmers = useCallback(async () => {
    setFarmersLoading(true);
    setFarmersError("");

    try {
      const response = await apiClient.get("fisheries/farmers/", {
        withCredentials: true,
      });

      const responseData = response.data;

      // Extract farmer records from API response
      const farmerData = responseData?.data?.data;

      // Validate API response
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

  // Responsive Sidebar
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

  // Fetch API on component mount
  useEffect(() => {
    fetchFarmers();
  }, [fetchFarmers]);

  // Toggle Sidebar
  const toggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  return (
    <div className="dashboard-container">

      {/* Left Sidebar */}
      <AdminLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />

      {/* Main Content */}
      <div className="main-content farmer-main-content">

        {/* Header */}
        <AdminHeader toggleSidebar={toggleSidebar} />

        {/* Scrollable Dashboard Content */}
        <main className="farmer-dashboard-scroll">

          <div className="dashboard-body dashboard-main-container">

            <div className="fish-stock-summary">
              <div className="fish-stock-summary-card">
                <span>Total Farmers</span>
                <strong>
                  {farmersLoading ? (
                    <Spinner animation="border" size="sm" />
                  ) : (
                    farmers.length
                  )}
                </strong>
              </div>

              <div className="fish-stock-summary-card">
                <span>Approved Farmers</span>
                <strong>
                  {farmersLoading ? (
                    <Spinner animation="border" size="sm" />
                  ) : (
                    approvedFarmersCount
                  )}
                </strong>
              </div>
            </div>

            <AdminTableToolbar
              title="Farmer Details"
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              searchPlaceholder="Search farmer name, ID, district..."
              filterValue={statusFilter}
              onFilterChange={setStatusFilter}
              filterLabel="Status"
              filterOptions={statusOptions}
              resultCount={filteredFarmers.length}
              totalCount={farmers.length}
              showCount={false}
            />

            {/* Error Message */}
            {farmersError && (
              <Alert variant="danger" className="farmer-table-alert">
                {farmersError}
              </Alert>
            )}

            {viewFarmer && (
              <DetailsModal
                title="Farmer Details"
                onClose={() => setViewFarmer(null)}
                details={[
                  { label: "ID", value: viewFarmer.id },
                  { label: "Farmer Name", value: viewFarmer.farmer_name },
                  { label: "Reg No", value: viewFarmer.reg_no },
                  { label: "Mobile", value: viewFarmer.mobile_num },
                  { label: "Block", value: viewFarmer.block },
                  { label: "District", value: viewFarmer.district },
                  { label: "Status", value: viewFarmer.status },
                  { label: "FAR ID", value: viewFarmer.far_id },
                  { label: "Aadhar", value: viewFarmer.adhar_num },
                  { label: "Group Name", value: viewFarmer.grp_name },
                  { label: "Group Reg No", value: viewFarmer.grp_reg_no },
                  { label: "Group Members", value: viewFarmer.grp_mem_no },
                  { label: "Address", value: viewFarmer.far_address },
                  { label: "Remark", value: viewFarmer.remark },
                  { label: "Updated By", value: viewFarmer.updated_by },
                ]}
              />
            )}

            {/* Loading */}
            {farmersLoading ? (
              <div className="farmer-loading" role="status">
                <Spinner animation="border" size="sm" />
                <span>Loading farmer details...</span>
              </div>
            ) : (

              /* Farmer Table */
              <div className="farmer-table-wrapper">

                <table
                  className="table farmer-table"
                  aria-label="Farmer details"
                >

                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Farmer Name</th>
                      <th>Reg No</th>
                      <th>Mobile</th>
                      <th>Block</th>
                      <th>District</th>
                      <th>Status</th>
                      <th>FAR ID</th>
                      <th>Aadhar</th>
                      <th>Group Name</th>
                      <th>Group Reg No</th>
                      <th>Group Members</th>
                      <th>Address</th>
                      <th>Remark</th>
                      <th>Updated By</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>

                    {filteredFarmers.length > 0 ? (

                      filteredFarmers.map((farmer, index) => (
                        <tr key={farmer.id ?? index}>

                          <td>{farmer.id ?? "-"}</td>
                          <td>{farmer.farmer_name ?? "-"}</td>
                          <td>{farmer.reg_no ?? "-"}</td>
                          <td>{farmer.mobile_num ?? "-"}</td>
                          <td>{farmer.block ?? "-"}</td>
                          <td>{farmer.district ?? "-"}</td>

                          <td>
                            <span
                              className={`farmer-status farmer-status-${String(
                                farmer.status || ""
                              ).toLowerCase()}`}
                            >
                              {farmer.status ?? "-"}
                            </span>
                          </td>

                          <td>{farmer.far_id ?? "-"}</td>
                          <td>{farmer.adhar_num ?? "-"}</td>
                          <td>{farmer.grp_name ?? "-"}</td>
                          <td>{farmer.grp_reg_no ?? "-"}</td>
                          <td>{farmer.grp_mem_no ?? "-"}</td>
                          <td>{farmer.far_address ?? "-"}</td>
                          <td>{farmer.remark ?? "-"}</td>
                          <td>{farmer.updated_by ?? "-"}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => setViewFarmer(farmer)}
                            >
                              <i className="bi bi-eye me-1" />
                              View
                            </button>
                          </td>

                        </tr>
                      ))

                    ) : (

                      <tr>
                        <td colSpan="16" className="farmer-empty">
                          {farmers.length > 0
                            ? "No farmers match your search or filter."
                            : "No farmer details found."}
                        </td>
                      </tr>

                    )}

                  </tbody>

                </table>

              </div>
            )}

            <AdminTableFooterCount
              resultCount={filteredFarmers.length}
              totalCount={farmers.length}
              loading={farmersLoading}
            />

          </div>

        </main>

      </div>

    </div>
  );
};

export default FarmerDetails;