import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Alert, Spinner } from "react-bootstrap";

import "../../assets/css/adminleftnav.css";
import "../../css/FarmerDetails.css";

import AdminLeftNav from "../AdminLeftNav";
import AdminHeader from "../AdminHeader";
import AdminTableToolbar from "../AdminTableToolbar";
import AdminTableFooterCount from "../AdminTableFooterCount";
import Modal from "../../components/Modal/Modal";
import DetailsModal from "../../components/Modal/DetailsModal";
import { useAuth } from "../../auth_contax/AuthContax.jsx";
import { apiGet } from "../../api";

const FARMER_FISH_STOCK_API_URL = "farmers-fish-stock/";

const getTodayDate = () => new Date().toISOString().split("T")[0];

const initialForm = {
  far_id: "",
  fish_name: "",
  fish_type: "Freshwater Fish",
  fish_quan: "",
  fish_weight: "",
  entry_date: getTodayDate(),
};

const FarmerFishStock = () => {
  const { apiClient } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  // Flattened fish stock rows + farmer list for reference
  const [fishStockList, setFishStockList] = useState([]);
  const [farmersList, setFarmersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form states
  const [formData, setFormData] = useState(initialForm);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [viewStock, setViewStock] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [fishTypeFilter, setFishTypeFilter] = useState("");

  const stockSummary = useMemo(() => {
    const totalQuantity = fishStockList.reduce(
      (total, stock) => total + (Number(stock.fish_quan) || 0),
      0
    );
    const totalWeight = fishStockList.reduce(
      (total, stock) => total + (Number(stock.fish_weight) || 0),
      0
    );

    return {
      farmers: farmersList.length,
      entries: fishStockList.length,
      quantity: totalQuantity,
      weight: totalWeight,
    };
  }, [farmersList, fishStockList]);

  const fishTypeOptions = useMemo(
    () =>
      [...new Set(fishStockList.map((stock) => stock.fish_type).filter(Boolean))]
        .sort((a, b) => String(a).localeCompare(String(b)))
        .map((type) => ({ value: String(type), label: String(type) })),
    [fishStockList]
  );

  const filteredFishStock = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return fishStockList.filter((stock) => {
      const matchesType =
        !fishTypeFilter ||
        String(stock.fish_type || "").toLowerCase() ===
          fishTypeFilter.toLowerCase();

      if (!matchesType) return false;
      if (!query) return true;

      return [
        stock.id,
        stock.far_id,
        stock.farmer_name,
        stock.district,
        stock.block,
        stock.fish_name,
        stock.fish_type,
        stock.fish_quan,
        stock.fish_weight,
        stock.entry_date,
        stock.created_by,
        stock.updated_by,
      ].some((value) => String(value ?? "").toLowerCase().includes(query));
    });
  }, [fishStockList, searchTerm, fishTypeFilter]);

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

  // GET: Fetch Farmers & Fish Stock from FisheriesMIS
  const fetchFishStock = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiGet(FARMER_FISH_STOCK_API_URL, {
        withCredentials: true,
      });

      const responseData = response.data;
      const innerData = responseData?.data;

      if (responseData?.status === false || innerData?.status === false) {
        throw new Error(
          responseData?.message ||
            innerData?.message ||
            "Unable to fetch farmers fish stock."
        );
      }

      const rawFarmers = Array.isArray(innerData?.data)
        ? innerData.data
        : Array.isArray(innerData)
        ? innerData
        : Array.isArray(responseData?.data)
        ? responseData.data
        : [];

      setFarmersList(rawFarmers);

      const flattenedStocks = rawFarmers.flatMap((farmer) => {
        const stocks = Array.isArray(farmer.fish_stock)
          ? farmer.fish_stock
          : [];

        return stocks.map((stock) => ({
          ...stock,
          far_id: stock.far_id || farmer.far_id || "-",
          farmer_name: farmer.farmer_name || "-",
          district: farmer.district || "-",
          block: farmer.block || "-",
          mobile_num: farmer.mobile_num || "-",
          farmer_status: farmer.status || "-",
        }));
      });

      setFishStockList(flattenedStocks);
    } catch (err) {
      console.error("Fetch Farmers Fish Stock Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to fetch farmers fish stock."
      );

      setFishStockList([]);
      setFarmersList([]);
    } finally {
      setLoading(false);
    }
  }, [apiClient]);

  useEffect(() => {
    fetchFishStock();
  }, [fetchFishStock]);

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
    setFormData({
      ...initialForm,
      far_id: farmersList[0]?.far_id || "",
      entry_date: getTodayDate(),
    });
  };

  // Prepare API Payload
  const preparePayload = () => ({
    far_id: formData.far_id.trim(),
    fish_name: formData.fish_name.trim(),
    fish_type: formData.fish_type.trim(),
    fish_quan: Number(formData.fish_quan),
    fish_weight: String(formData.fish_weight),
    entry_date: formData.entry_date,
  });

  // POST: Create Fish Stock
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

      const response = await apiClient.post(
        FARMER_FISH_STOCK_API_URL,
        payload,
        requestConfig
      );

      const responseData = response.data;

      if (responseData?.status === false) {
        throw new Error(
          responseData?.message || "Unable to save fish stock."
        );
      }

      setSuccess(
        responseData?.message || "Fish stock added successfully."
      );

      resetForm();
      setIsFormModalOpen(false);
      await fetchFishStock();
    } catch (err) {
      console.error("Save Fish Stock Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to save fish stock."
      );
    } finally {
      setSaving(false);
    }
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
            <div className="fish-stock-summary">
              <div className="fish-stock-summary-card">
                <span>Total Farmers</span>
                <strong>
                  {loading ? <Spinner animation="border" size="sm" /> : stockSummary.farmers}
                </strong>
              </div>
              <div className="fish-stock-summary-card">
                <span>Stock Entries</span>
                <strong>
                  {loading ? <Spinner animation="border" size="sm" /> : stockSummary.entries}
                </strong>
              </div>
              <div className="fish-stock-summary-card">
                <span>Total Fish Quantity</span>
                <strong>
                  {loading ? <Spinner animation="border" size="sm" /> : stockSummary.quantity}
                </strong>
              </div>
              <div className="fish-stock-summary-card">
                <span>Total Stock Weight</span>
                <strong>
                  {loading ? (
                    <Spinner animation="border" size="sm" />
                  ) : (
                    `${stockSummary.weight.toFixed(2)} kg`
                  )}
                </strong>
              </div>
            </div>

            <AdminTableToolbar
              title="Farmers Fish Stock"
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              searchPlaceholder="Search farmer, fish, district..."
              filterValue={fishTypeFilter}
              onFilterChange={setFishTypeFilter}
              filterLabel="Fish type"
              filterOptions={fishTypeOptions}
              resultCount={filteredFishStock.length}
              totalCount={fishStockList.length}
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

            {success && (
              <Alert
                variant="success"
                dismissible
                onClose={() => setSuccess("")}
              >
                {success}
              </Alert>
            )}

            {/* Add Fish Stock Form */}
            {isFormModalOpen && (
              <Modal
                title="Add Fish Stock"
                onClose={() => setIsFormModalOpen(false)}
                className="fish-listing-modal"
              >
                <form onSubmit={handleSubmit}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Farmer ID *</label>
                      <input
                        type="text"
                        name="far_id"
                        list="farmer-id-options"
                        className="form-control"
                        placeholder="e.g. FARM/2026/0003"
                        value={formData.far_id}
                        onChange={handleChange}
                        required
                      />
                      <datalist id="farmer-id-options">
                        {farmersList.map((farmer) => (
                          <option
                            key={farmer.id || farmer.far_id}
                            value={farmer.far_id}
                          >
                            {farmer.farmer_name} ({farmer.district})
                          </option>
                        ))}
                      </datalist>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Fish Name *</label>
                      <input
                        type="text"
                        name="fish_name"
                        className="form-control"
                        placeholder="e.g. Brown Trout / Rainbow Trout"
                        value={formData.fish_name}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Fish Type *</label>
                      <input
                        type="text"
                        name="fish_type"
                        list="fish-type-options"
                        className="form-control"
                        placeholder="e.g. Freshwater Fish"
                        value={formData.fish_type}
                        onChange={handleChange}
                        required
                      />
                      <datalist id="fish-type-options">
                        <option value="Freshwater Fish" />
                        <option value="Yearling / इयरलिंग" />
                        <option value="Brooder/बूडर" />
                      </datalist>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Fish Quantity *</label>
                      <input
                        type="number"
                        name="fish_quan"
                        className="form-control"
                        placeholder="Enter quantity"
                        min="0"
                        step="1"
                        value={formData.fish_quan}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Fish Weight (KG) *</label>
                      <input
                        type="number"
                        name="fish_weight"
                        className="form-control"
                        placeholder="Enter weight in kg"
                        min="0"
                        step="0.01"
                        value={formData.fish_weight}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Entry Date *</label>
                      <input
                        type="date"
                        name="entry_date"
                        className="form-control"
                        value={formData.entry_date}
                        onChange={handleChange}
                        required
                      />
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
                      ) : (
                        "Add Fish Stock"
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

            {viewStock && (
              <DetailsModal
                title="Fish Stock Details"
                onClose={() => setViewStock(null)}
                details={[
                  { label: "ID", value: viewStock.id },
                  { label: "Farmer ID", value: viewStock.far_id },
                  { label: "Farmer Name", value: viewStock.farmer_name },
                  {
                    label: "District / Block",
                    value:
                      viewStock.district !== "-" || viewStock.block !== "-"
                        ? `${viewStock.district} / ${viewStock.block}`
                        : "-",
                  },
                  { label: "Fish Name", value: viewStock.fish_name },
                  { label: "Fish Type", value: viewStock.fish_type },
                  { label: "Quantity", value: viewStock.fish_quan },
                  {
                    label: "Weight (KG)",
                    value: viewStock.fish_weight
                      ? `${viewStock.fish_weight} kg`
                      : "-",
                  },
                  { label: "Entry Date", value: viewStock.entry_date },
                  { label: "Created By", value: viewStock.created_by },
                  { label: "Updated By", value: viewStock.updated_by },
                  {
                    label: "Created At",
                    value: viewStock.created_at
                      ? new Date(viewStock.created_at).toLocaleString("en-IN")
                      : "-",
                  },
                ]}
              />
            )}

            {/* Fish Stock Table */}
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h5 className="mb-0">
                Fish Stock Entries ({filteredFishStock.length})
              </h5>

              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={fetchFishStock}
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
                <span>Loading farmers fish stock...</span>
              </div>
            ) : (
              <div className="farmer-table-wrapper">
                <table className="table farmer-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Farmer ID</th>
                      <th>Farmer Name</th>
                      <th>District / Block</th>
                      <th>Fish Name</th>
                      <th>Fish Type</th>
                      <th>Quantity</th>
                      <th>Weight (KG)</th>
                      <th>Entry Date</th>
                      <th>Created By</th>
                      <th>Updated By</th>
                      <th>Created At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredFishStock.length > 0 ? (
                      filteredFishStock.map((stock) => (
                        <tr key={stock.id}>
                          <td>{stock.id ?? "-"}</td>
                          <td>{stock.far_id ?? "-"}</td>
                          <td>{stock.farmer_name ?? "-"}</td>
                          <td>
                            {stock.district !== "-" || stock.block !== "-"
                              ? `${stock.district} / ${stock.block}`
                              : "-"}
                          </td>
                          <td>{stock.fish_name ?? "-"}</td>
                          <td>{stock.fish_type ?? "-"}</td>
                          <td>{stock.fish_quan ?? "-"}</td>
                          <td>{stock.fish_weight ? `${stock.fish_weight} kg` : "-"}</td>
                          <td>{stock.entry_date ?? "-"}</td>
                          <td>{stock.created_by ?? "-"}</td>
                          <td>{stock.updated_by ?? "-"}</td>
                          <td>
                            {stock.created_at
                              ? new Date(stock.created_at).toLocaleString("en-IN")
                              : "-"}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => setViewStock(stock)}
                            >
                              <i className="bi bi-eye me-1" />
                              View
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="13" className="farmer-empty">
                          {fishStockList.length > 0
                            ? "No fish stock entries match your search or filter."
                            : "No fish stock entries found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <AdminTableFooterCount
              resultCount={filteredFishStock.length}
              totalCount={fishStockList.length}
              loading={loading}
            />
          </div>
        </main>
      </div>
    </div>
  );
};

export default FarmerFishStock;