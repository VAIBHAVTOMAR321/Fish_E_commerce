import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Alert, Spinner } from "react-bootstrap";

import "../../assets/css/adminleftnav.css";
import "../../css/FarmerDetails.css";

import AdminLeftNav from "../AdminLeftNav";
import AdminHeader from "../AdminHeader";
import AdminTableToolbar from "../AdminTableToolbar";
import AdminTableFooterCount from "../AdminTableFooterCount";
import Modal from "../../components/Modal/Modal";
import { apiClient } from "../../api";

const HOMEPAGE_STATS_API_URL = "homepage-statistics/";

const initialForm = {
  fish_listings: "",
  farmers_partners: "",
  species_represented: "",
  listed_fish_stock_kg: "",
  is_active: true,
};

const HomeDetails = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  // Homepage statistics states
  const [statisticsList, setStatisticsList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form states
  const [formData, setFormData] = useState(initialForm);
  const [editId, setEditId] = useState(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [viewStat, setViewStat] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("");

  const filteredStatistics = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return statisticsList.filter((stat) => {
      const matchesActive =
        !activeFilter ||
        (activeFilter === "active" ? Boolean(stat.is_active) : !stat.is_active);

      if (!matchesActive) return false;
      if (!query) return true;

      return [
        stat.id,
        stat.fish_listings,
        stat.farmers_partners,
        stat.species_represented,
        stat.listed_fish_stock_kg,
        stat.created_by,
        stat.updated_by,
      ].some((value) => String(value ?? "").toLowerCase().includes(query));
    });
  }, [statisticsList, searchTerm, activeFilter]);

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

  // GET: Fetch Homepage Statistics
  const fetchHomepageStatistics = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiClient.get(HOMEPAGE_STATS_API_URL, {
        withCredentials: true,
      });

      const responseData = response.data;

      if (responseData?.status === false) {
        throw new Error(
          responseData?.message || "Unable to fetch homepage statistics."
        );
      }

      const rawData = responseData?.data ?? responseData;

      let records = [];
      if (Array.isArray(rawData)) {
        records = rawData;
      } else if (Array.isArray(rawData?.results)) {
        records = rawData.results;
      } else if (Array.isArray(rawData?.data)) {
        records = rawData.data;
      } else if (rawData && typeof rawData === "object" && "fish_listings" in rawData) {
        records = [rawData];
      }

      setStatisticsList(records);
    } catch (err) {
      console.error("Fetch Homepage Statistics Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to fetch homepage statistics."
      );

      setStatisticsList([]);
    } finally {
      setLoading(false);
    }
  }, [apiClient]);

  useEffect(() => {
    fetchHomepageStatistics();
  }, [fetchHomepageStatistics]);

  // Handle Form Input
  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Reset Form
  const resetForm = () => {
    setFormData(initialForm);
    setEditId(null);
  };

  // Prepare API Payload for POST / PUT
  const preparePayload = () => {
    const formattedWeight =
      formData.listed_fish_stock_kg === ""
        ? "0.00"
        : Number(formData.listed_fish_stock_kg).toFixed(2);

    return {
      ...(editId !== null ? { id: editId } : {}),
      fish_listings: Number(formData.fish_listings),
      farmers_partners: Number(formData.farmers_partners),
      species_represented: Number(formData.species_represented),
      listed_fish_stock_kg: formattedWeight,
      is_active: Boolean(formData.is_active),
    };
  };

  // POST: Create / PUT: Update Homepage Statistics
  const handleSubmit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = preparePayload();
      const requestConfig = {
        withCredentials: true,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      };

      const response = editId
        ? await apiClient.put(HOMEPAGE_STATS_API_URL, payload, requestConfig)
        : await apiClient.post(HOMEPAGE_STATS_API_URL, payload, requestConfig);

      const responseData = response.data;

      if (responseData?.status === false) {
        throw new Error(
          responseData?.message || "Unable to save homepage statistics."
        );
      }

      setSuccess(
        responseData?.message ||
          (editId
            ? "Homepage statistics updated successfully."
            : "Homepage statistics created successfully.")
      );

      resetForm();
      setIsFormModalOpen(false);
      await fetchHomepageStatistics();
    } catch (err) {
      console.error("Save Homepage Statistics Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to save homepage statistics."
      );
    } finally {
      setSaving(false);
    }
  };

  // Edit Homepage Statistics Row
  const handleEdit = (stat) => {
    setEditId(stat.id ?? null);

    setFormData({
      fish_listings: stat.fish_listings ?? "",
      farmers_partners: stat.farmers_partners ?? "",
      species_represented: stat.species_represented ?? "",
      listed_fish_stock_kg: stat.listed_fish_stock_kg ?? "",
      is_active: Boolean(stat.is_active),
    });

    setError("");
    setSuccess("");
    setIsFormModalOpen(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleView = (stat) => {
    setViewStat(stat);
  };

  // Toggle Sidebar
  const toggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  return (
    <div className="dashboard-container">
      <AdminLeftNav
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
      />

      <div className="main-content farmer-main-content">
        <AdminHeader toggleSidebar={toggleSidebar} />

        <main className="farmer-dashboard-scroll">
          <div className="dashboard-body dashboard-main-container">
            <AdminTableToolbar
              title="Homepage Statistics"
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              searchPlaceholder="Search statistics, creator..."
              filterValue={activeFilter}
              onFilterChange={setActiveFilter}
              filterLabel="Status"
              filterOptions={[
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
              resultCount={filteredStatistics.length}
              totalCount={statisticsList.length}
              showCount={false}
            />

            {error && (
              <Alert
                variant="danger"
                dismissible
                onClose={() => setError("")}
              >
                {error}
              </Alert>
            )}

            {viewStat && (
              <Modal
                title="Homepage Statistics Details"
                onClose={() => setViewStat(null)}
                className="fish-listing-modal"
              >
                <div className="row g-3">
                  <div className="col-md-6">
                    <strong>ID:</strong>
                    <div>{viewStat.id ?? "-"}</div>
                  </div>
                  <div className="col-md-6">
                    <strong>Fish Listings:</strong>
                    <div>{viewStat.fish_listings ?? "-"}</div>
                  </div>
                  <div className="col-md-6">
                    <strong>Farmers Partners:</strong>
                    <div>{viewStat.farmers_partners ?? "-"}</div>
                  </div>
                  <div className="col-md-6">
                    <strong>Species Represented:</strong>
                    <div>{viewStat.species_represented ?? "-"}</div>
                  </div>
                  <div className="col-md-6">
                    <strong>Listed Fish Stock (KG):</strong>
                    <div>
                      {viewStat.listed_fish_stock_kg !== undefined &&
                      viewStat.listed_fish_stock_kg !== null
                        ? `${viewStat.listed_fish_stock_kg} kg`
                        : "-"}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <strong>Active:</strong>
                    <div>{viewStat.is_active ? "Yes" : "No"}</div>
                  </div>
                  <div className="col-md-6">
                    <strong>Created By:</strong>
                    <div>{viewStat.created_by ?? "-"}</div>
                  </div>
                  <div className="col-md-6">
                    <strong>Updated By:</strong>
                    <div>{viewStat.updated_by ?? "-"}</div>
                  </div>
                  <div className="col-md-6">
                    <strong>Created At:</strong>
                    <div>
                      {viewStat.created_at
                        ? new Date(viewStat.created_at).toLocaleString("en-IN")
                        : "-"}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <strong>Updated At:</strong>
                    <div>
                      {viewStat.updated_at
                        ? new Date(viewStat.updated_at).toLocaleString("en-IN")
                        : "-"}
                    </div>
                  </div>
                </div>
              </Modal>
            )}

            {success && (
              <Alert
                variant="success"
                dismissible
                onClose={() => setSuccess("")}
              >
                {success}
              </Alert>
            )}

            {/* Add / Update Homepage Statistics Form */}
            {isFormModalOpen && (
              <Modal
                title={
                  editId
                    ? "Update Homepage Statistics"
                    : "Add Homepage Statistics"
                }
                onClose={() => {
                  resetForm();
                  setIsFormModalOpen(false);
                }}
                className="fish-listing-modal"
              >
                <form onSubmit={handleSubmit}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Fish Listings *</label>
                      <input
                        type="number"
                        name="fish_listings"
                        className="form-control"
                        placeholder="e.g. 10"
                        min="0"
                        step="1"
                        value={formData.fish_listings}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Farmers Partners *</label>
                      <input
                        type="number"
                        name="farmers_partners"
                        className="form-control"
                        placeholder="e.g. 4"
                        min="0"
                        step="1"
                        value={formData.farmers_partners}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">
                        Species Represented *
                      </label>
                      <input
                        type="number"
                        name="species_represented"
                        className="form-control"
                        placeholder="e.g. 5"
                        min="0"
                        step="1"
                        value={formData.species_represented}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">
                        Listed Fish Stock (KG) *
                      </label>
                      <input
                        type="number"
                        name="listed_fish_stock_kg"
                        className="form-control"
                        placeholder="e.g. 303.00"
                        min="0"
                        step="0.01"
                        value={formData.listed_fish_stock_kg}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6 d-flex align-items-center">
                      <div className="form-check mt-2">
                        <input
                          type="checkbox"
                          id="is_active"
                          name="is_active"
                          className="form-check-input"
                          checked={formData.is_active}
                          onChange={handleChange}
                        />
                        <label
                          htmlFor="is_active"
                          className="form-check-label"
                        >
                          Active Statistics
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="d-flex gap-2 mt-4">
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={saving}
                    >
                      {saving ? (
                        <>
                          <Spinner
                            size="sm"
                            animation="border"
                            className="me-2"
                          />
                          Saving...
                        </>
                      ) : editId ? (
                        "Update Statistics"
                      ) : (
                        "Save Statistics"
                      )}
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        resetForm();
                        setIsFormModalOpen(false);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </Modal>
            )}

            {/* Homepage Statistics Table */}
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h5 className="mb-0">
                Homepage Statistics ({filteredStatistics.length})
              </h5>

              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={fetchHomepageStatistics}
                  disabled={loading}
                >
                  <i className="bi bi-arrow-clockwise me-1" />
                  Refresh
                </button>
              </div>
            </div>

            {loading ? (
              <div className="farmer-loading">
                <Spinner animation="border" size="sm" />
                <span>Loading homepage statistics...</span>
              </div>
            ) : (
              <div className="farmer-table-wrapper">
                <table className="table farmer-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Fish Listings</th>
                      <th>Farmers Partners</th>
                      <th>Species Represented</th>
                      <th>Listed Fish Stock (KG)</th>
                      <th>Active</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredStatistics.length > 0 ? (
                      filteredStatistics.map((stat, index) => (
                        <tr key={stat.id ?? index}>
                          <td>{stat.id ?? "-"}</td>
                          <td>{stat.fish_listings ?? "-"}</td>
                          <td>{stat.farmers_partners ?? "-"}</td>
                          <td>{stat.species_represented ?? "-"}</td>
                          <td>
                            {stat.listed_fish_stock_kg !== undefined &&
                            stat.listed_fish_stock_kg !== null
                              ? `${stat.listed_fish_stock_kg} kg`
                              : "-"}
                          </td>
                          <td>{stat.is_active ? "Yes" : "No"}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary me-2"
                              onClick={() => handleView(stat)}
                            >
                              <i className="bi bi-eye me-1" />
                              View
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleEdit(stat)}
                            >
                              <i className="bi bi-pencil-square me-1" />
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="7" className="farmer-empty">
                          {statisticsList.length > 0
                            ? "No homepage statistics match your search or filter."
                            : "No homepage statistics found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <AdminTableFooterCount
              resultCount={filteredStatistics.length}
              totalCount={statisticsList.length}
              loading={loading}
            />
          </div>
        </main>
      </div>
    </div>
  );
};

export default HomeDetails;