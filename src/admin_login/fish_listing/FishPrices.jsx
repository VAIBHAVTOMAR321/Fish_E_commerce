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
import { apiClient } from "../../api";

const FISH_PRICES_API_URL = "fish-prices/";

const FISH_SPECIES_API_URL = "fish-species/";

const getTodayDateString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const initialForm = {
  fish_name: "",
  fish_code: "",
  fish_size: "",
  base_price_perkg: "",
  date: getTodayDateString(),
};

const FishPrices = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  // Fish prices & species states
  const [fishPricesList, setFishPricesList] = useState([]);
  const [totalPricesCount, setTotalPricesCount] = useState(0);
  const [fishSpeciesList, setFishSpeciesList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form & modal states
  const [formData, setFormData] = useState(initialForm);
  const [editId, setEditId] = useState(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [viewPrice, setViewPrice] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [fishSizeFilter, setFishSizeFilter] = useState("");

  // Selected price IDs for bulk delete
  const [selectedIds, setSelectedIds] = useState([]);

  const fishSizeOptions = useMemo(
    () =>
      [...new Set(fishPricesList.map((price) => price.fish_size).filter(Boolean))]
        .sort((a, b) => String(a).localeCompare(String(b)))
        .map((size) => ({ value: String(size), label: String(size) })),
    [fishPricesList]
  );

  const filteredFishPrices = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return fishPricesList.filter((price) => {
      const matchesSize =
        !fishSizeFilter ||
        String(price.fish_size || "").toLowerCase() ===
          fishSizeFilter.toLowerCase();

      if (!matchesSize) return false;
      if (!query) return true;

      return [
        price.id,
        price.fish_name,
        price.fish_code,
        price.fish_size,
        price.base_price_perkg,
        price.buyer_price_perkg,
        price.date,
        price.created_by,
        price.updated_by,
      ].some((value) => String(value ?? "").toLowerCase().includes(query));
    });
  }, [fishPricesList, searchTerm, fishSizeFilter]);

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

  // GET: Fetch Fish Species
  const fetchFishSpecies = useCallback(async () => {
    try {
      const response = await apiClient.get(FISH_SPECIES_API_URL, {
        withCredentials: true,
      });

      const responseData = response.data;
      const speciesData = Array.isArray(responseData?.data)
        ? responseData.data
        : Array.isArray(responseData)
        ? responseData
        : [];

      setFishSpeciesList(speciesData);
    } catch (err) {
      console.error("Fetch Fish Species Error:", err);
      setFishSpeciesList([]);
    }
  }, []);

  // GET: Fetch Fish Prices
  const fetchFishPrices = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiClient.get(FISH_PRICES_API_URL, {
        withCredentials: true,
      });

      const responseData = response.data;

      if (responseData?.status === false) {
        throw new Error(
          responseData?.message || "Unable to fetch fish prices."
        );
      }

      const prices = Array.isArray(responseData?.data)
        ? responseData.data
        : Array.isArray(responseData?.data?.results)
        ? responseData.data.results
        : [];

      setFishPricesList(prices);
      setTotalPricesCount(
        typeof responseData?.total === "number"
          ? responseData.total
          : prices.length
      );
    } catch (err) {
      console.error("Fetch Fish Prices Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to fetch fish prices."
      );

      setFishPricesList([]);
      setTotalPricesCount(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFishPrices();
    fetchFishSpecies();
  }, [fetchFishPrices, fetchFishSpecies]);

  // Handle Form Input
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Autofill fish_name, fish_code, and fish_size from selected species
  const handleSpeciesSelect = (event) => {
    const selectedId = event.target.value;
    if (!selectedId) return;

    const matchedSpecies = fishSpeciesList.find(
      (item) => String(item.id) === String(selectedId)
    );

    if (matchedSpecies) {
      setFormData((prev) => ({
        ...prev,
        fish_name: matchedSpecies.fish_name || "",
        fish_code: matchedSpecies.fish_code || "",
        fish_size: matchedSpecies.fish_size || "",
      }));
    }
  };

  // Reset Form
  const resetForm = () => {
    setFormData({
      ...initialForm,
      date: getTodayDateString(),
    });
    setEditId(null);
  };

  // Prepare API Payload for POST / PUT
  const preparePayload = () => {
    const formattedPrice =
      formData.base_price_perkg === ""
        ? "0.00"
        : Number(formData.base_price_perkg).toFixed(2);

    return {
      ...(editId !== null ? { id: editId } : {}),
      fish_name: formData.fish_name.trim(),
      fish_code: formData.fish_code.trim(),
      fish_size: formData.fish_size.trim(),
      base_price_perkg: formattedPrice,
      date: formData.date || getTodayDateString(),
    };
  };

  // POST: Create / PUT: Update Fish Price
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
        ? await apiClient.put(FISH_PRICES_API_URL, payload, requestConfig)
        : await apiClient.post(FISH_PRICES_API_URL, payload, requestConfig);

      const responseData = response.data;

      if (responseData?.status === false) {
        throw new Error(
          responseData?.message || "Unable to save fish price."
        );
      }

      setSuccess(
        responseData?.message ||
          (editId
            ? "Fish price updated successfully."
            : "Fish price created successfully.")
      );

      resetForm();
      setIsFormModalOpen(false);
      await fetchFishPrices();
    } catch (err) {
      console.error("Save Fish Price Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to save fish price."
      );
    } finally {
      setSaving(false);
    }
  };

  // Edit Fish Price Row
  const handleEdit = (priceItem) => {
    setEditId(priceItem.id ?? null);

    setFormData({
      fish_name: priceItem.fish_name || "",
      fish_code: priceItem.fish_code || "",
      fish_size: priceItem.fish_size || "",
      base_price_perkg: priceItem.base_price_perkg ?? "",
      date: priceItem.date
        ? String(priceItem.date).slice(0, 10)
        : getTodayDateString(),
    });

    setError("");
    setSuccess("");
    setIsFormModalOpen(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Select / Unselect Individual Price Row
  const handleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
    );
  };

  // Select All Price Rows
  const handleSelectAll = (event) => {
    const visibleIds = filteredFishPrices.map((item) => item.id);

    setSelectedIds((prev) =>
      event.target.checked
        ? [...new Set([...prev, ...visibleIds])]
        : prev.filter((id) => !visibleIds.includes(id))
    );
  };

  // DELETE: Delete Selected Fish Prices via { "fish_ids": [1, 2, 3] }
  const handleDelete = async () => {
    if (selectedIds.length === 0) {
      setError("Please select at least one fish price entry.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete ${selectedIds.length} selected fish price entry(s)?`
    );

    if (!confirmed) return;

    setDeleting(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.delete(FISH_PRICES_API_URL, {
        data: { fish_ids: selectedIds },
        withCredentials: true,
      });

      const responseData = response.data;

      if (responseData?.status === false) {
        throw new Error(
          responseData?.message || "Unable to delete fish prices."
        );
      }

      setSuccess(
        responseData?.message || "Fish prices deleted successfully."
      );

      setSelectedIds([]);
      await fetchFishPrices();
    } catch (err) {
      console.error("Delete Fish Prices Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to delete fish prices."
      );
    } finally {
      setDeleting(false);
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

            {/* Add / Update Fish Price Form */}
            {isFormModalOpen && (
              <Modal
                title={editId ? "Update Fish Price" : "Add Fish Price"}
                onClose={() => {
                  resetForm();
                  setIsFormModalOpen(false);
                }}
                className="fish-listing-modal"
              >
                <form onSubmit={handleSubmit}>
                  <div className="row g-3">
                    {fishSpeciesList.length > 0 && (
                      <div className="col-12">
                        <label className="form-label">
                          Select from Fish Species (Optional Auto-Fill)
                        </label>
                        <select
                          className="form-select"
                          defaultValue=""
                          onChange={handleSpeciesSelect}
                        >
                          <option value="">-- Choose a species --</option>
                          {fishSpeciesList.map((species) => (
                            <option key={species.id} value={species.id}>
                              {species.fish_name} ({species.fish_code}) -{" "}
                              {species.fish_size}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="col-md-6">
                      <label className="form-label">Fish Name *</label>
                      <input
                        type="text"
                        name="fish_name"
                        list="fish-species-names"
                        className="form-control"
                        placeholder="e.g. Mahaseer"
                        value={formData.fish_name}
                        onChange={handleChange}
                        required
                      />
                      <datalist id="fish-species-names">
                        {fishSpeciesList.map((species) => (
                          <option
                            key={`name-${species.id}`}
                            value={species.fish_name}
                          />
                        ))}
                      </datalist>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Fish Code *</label>
                      <input
                        type="text"
                        name="fish_code"
                        list="fish-species-codes"
                        className="form-control"
                        placeholder="e.g. mahase_fingerling"
                        value={formData.fish_code}
                        onChange={handleChange}
                        required
                      />
                      <datalist id="fish-species-codes">
                        {fishSpeciesList.map((species) => (
                          <option
                            key={`code-${species.id}`}
                            value={species.fish_code}
                          />
                        ))}
                      </datalist>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Fish Size *</label>
                      <input
                        type="text"
                        name="fish_size"
                        list="fish-species-sizes"
                        className="form-control"
                        placeholder="e.g. Fingerling/फिंगरलिंग"
                        value={formData.fish_size}
                        onChange={handleChange}
                        required
                      />
                      <datalist id="fish-species-sizes">
                        {fishSpeciesList.map((species) => (
                          <option
                            key={`size-${species.id}`}
                            value={species.fish_size}
                          />
                        ))}
                      </datalist>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">
                        Base Price Per KG (₹) *
                      </label>
                      <input
                        type="number"
                        name="base_price_perkg"
                        className="form-control"
                        placeholder="e.g. 60.00"
                        min="0"
                        step="0.01"
                        value={formData.base_price_perkg}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Date *</label>
                      <input
                        type="date"
                        name="date"
                        className="form-control"
                        value={formData.date}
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
                      ) : editId ? (
                        "Update Price"
                      ) : (
                        "Add Fish Price"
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

            {viewPrice && (
              <DetailsModal
                title="Fish Price Details"
                onClose={() => setViewPrice(null)}
                details={[
                  { label: "ID", value: viewPrice.id },
                  { label: "Fish Name", value: viewPrice.fish_name },
                  { label: "Fish Code", value: viewPrice.fish_code },
                  { label: "Fish Size", value: viewPrice.fish_size },
                  {
                    label: "Base Price / KG",
                    value:
                      viewPrice.base_price_perkg !== undefined &&
                      viewPrice.base_price_perkg !== null
                        ? `₹${viewPrice.base_price_perkg}`
                        : "-",
                  },
                  {
                    label: "Buyer Price / KG",
                    value:
                      viewPrice.buyer_price_perkg !== undefined &&
                      viewPrice.buyer_price_perkg !== null
                        ? `₹${viewPrice.buyer_price_perkg}`
                        : "-",
                  },
                  { label: "Date", value: viewPrice.date },
                  { label: "Created By", value: viewPrice.created_by },
                  { label: "Updated By", value: viewPrice.updated_by },
                  {
                    label: "Created At",
                    value: viewPrice.created_at
                      ? new Date(viewPrice.created_at).toLocaleString("en-IN")
                      : "-",
                  },
                  {
                    label: "Updated At",
                    value: viewPrice.updated_at
                      ? new Date(viewPrice.updated_at).toLocaleString("en-IN")
                      : "-",
                  },
                ]}
              />
            )}

            {/* Fish Prices Table */}
            <AdminTableToolbar
              title="Fish Prices"
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              searchPlaceholder="Search fish name, code, creator..."
              filterValue={fishSizeFilter}
              onFilterChange={setFishSizeFilter}
              filterLabel="Fish size"
              filterOptions={fishSizeOptions}
              resultCount={filteredFishPrices.length}
              totalCount={totalPricesCount}
              showCount={false}
              actionLabel="Add Fish Price"
              onAction={() => {
                resetForm();
                setIsFormModalOpen(true);
              }}
              secondaryActions={
                <>
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={() => {
                      fetchFishPrices();
                      fetchFishSpecies();
                    }}
                    disabled={loading}
                  >
                    <i className="bi bi-arrow-clockwise me-1" />
                    Refresh
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={handleDelete}
                    disabled={deleting || selectedIds.length === 0}
                  >
                    {deleting
                      ? "Deleting..."
                      : `Delete Selected (${selectedIds.length})`}
                  </button>
                </>
              }
            />

            {loading ? (
              <div className="farmer-loading">
                <Spinner animation="border" size="sm" />
                <span>Loading fish prices...</span>
              </div>
            ) : (
              <div className="farmer-table-wrapper">
                <table className="table farmer-table">
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          checked={
                            filteredFishPrices.length > 0 &&
                            filteredFishPrices.every((price) =>
                              selectedIds.includes(price.id)
                            )
                          }
                          onChange={handleSelectAll}
                          aria-label="Select all fish prices"
                        />
                      </th>
                      <th>ID</th>
                      <th>Fish Name</th>
                      <th>Fish Code</th>
                      <th>Fish Size</th>
                      <th>Base Price / KG</th>
                      <th>Buyer Price / KG</th>
                      <th>Date</th>
                      <th>Created By</th>
                      <th>Updated By</th>
                      <th>Created At</th>
                      <th>Updated At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredFishPrices.length > 0 ? (
                      filteredFishPrices.map((priceItem) => (
                        <tr key={priceItem.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(priceItem.id)}
                              onChange={() => handleSelect(priceItem.id)}
                              aria-label={`Select ${priceItem.fish_name}`}
                            />
                          </td>

                          <td>{priceItem.id ?? "-"}</td>
                          <td>{priceItem.fish_name ?? "-"}</td>
                          <td>{priceItem.fish_code ?? "-"}</td>
                          <td>{priceItem.fish_size ?? "-"}</td>
                          <td>
                            {priceItem.base_price_perkg !== undefined &&
                            priceItem.base_price_perkg !== null
                              ? `₹${priceItem.base_price_perkg}`
                              : "-"}
                          </td>
                          <td>
                            {priceItem.buyer_price_perkg !== undefined &&
                            priceItem.buyer_price_perkg !== null
                              ? `₹${priceItem.buyer_price_perkg}`
                              : "-"}
                          </td>
                          <td>{priceItem.date ?? "-"}</td>
                          <td>{priceItem.created_by ?? "-"}</td>
                          <td>{priceItem.updated_by ?? "-"}</td>
                          <td>
                            {priceItem.created_at
                              ? new Date(priceItem.created_at).toLocaleString(
                                  "en-IN"
                                )
                              : "-"}
                          </td>
                          <td>
                            {priceItem.updated_at
                              ? new Date(priceItem.updated_at).toLocaleString(
                                  "en-IN"
                                )
                              : "-"}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary me-2"
                              onClick={() => setViewPrice(priceItem)}
                            >
                              <i className="bi bi-eye me-1" />
                              View
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleEdit(priceItem)}
                            >
                              <i className="bi bi-pencil-square me-1" />
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="13" className="farmer-empty">
                          {fishPricesList.length > 0
                            ? "No fish prices match your search or filter."
                            : "No fish prices found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <AdminTableFooterCount
              resultCount={filteredFishPrices.length}
              totalCount={totalPricesCount}
              loading={loading}
            />
          </div>
        </main>
      </div>
    </div>
  );
};

export default FishPrices;