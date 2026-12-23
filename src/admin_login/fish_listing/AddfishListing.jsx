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
import { apiClient, apiGet } from "../../api";

const FISH_API_URL = "fish-listings/";
const FISH_MEDIA_BASE_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/media";

const FISH_SIZE_OPTIONS = [
  { id: "63", label: "Brown Trout (brotr) - Yearling", value: "Yearling" },
  { id: "62", label: "Catla (catla) - Brooder", value: "Brooder" },
  { id: "61", label: "Rainbow Trout (raito) - Brooder", value: "Brooder" },
  { id: "60", label: "Brown Trout (brotdr) - Yearling", value: "Yearling" },
  { id: "59", label: "Rainbow Trout (raitro) - Fingerling", value: "Fingerling" },
  { id: "58", label: "Golden Carp (golcar) - Fingerling", value: "Fingerling" },
  { id: "57", label: "Rohu (rohu) - Yearling", value: "Yearling" },
];

const getFishImageUrl = (value) => {
  if (!value) return "";

  const imagePath = String(value).trim();

  if (/^https?:\/\//i.test(imagePath)) {
    return imagePath;
  }

  const cleanPath = imagePath.replace(/^\/+/, "");

  if (cleanPath.includes("/media/")) {
    return `https://mahadevaaya.com/${cleanPath}`;
  }

  if (cleanPath.startsWith("media/")) {
    return `${FISH_MEDIA_BASE_URL}/${cleanPath.replace(/^media\/+/, "")}`;
  }

  if (cleanPath.startsWith("fish_listings/")) {
    return `${FISH_MEDIA_BASE_URL}/${cleanPath}`;
  }

  return `${FISH_MEDIA_BASE_URL}/fish_listings/${cleanPath}`;
};

const initialForm = {
  fish_name: "",
  water_type: "freshwater",
  fish_size_preset: "",
  fish_size: "",
  is_custom_size: false,
  grade: "A",
  price_per_kg: "",
  available_quantity_kg: "",
  status: "available",
  is_active: true,
  fish_image: null,
  existing_image_url: "",
};

const AddFishListing = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  // Fish listing states
  const [fishListings, setFishListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form states
  const [formData, setFormData] = useState(initialForm);
  const [previewUrl, setPreviewUrl] = useState("");
  const [editId, setEditId] = useState(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [viewFish, setViewFish] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Selected fish IDs for bulk delete
  const [selectedIds, setSelectedIds] = useState([]);

  // Sync preview image whenever formData.fish_image or existing_image_url changes
  useEffect(() => {
    if (formData.fish_image instanceof File) {
      const objectUrl = URL.createObjectURL(formData.fish_image);
      setPreviewUrl(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    setPreviewUrl(formData.existing_image_url || "");
  }, [formData.fish_image, formData.existing_image_url]);

  const statusOptions = useMemo(
    () =>
      [...new Set(fishListings.map((fish) => fish.status).filter(Boolean))]
        .sort((a, b) => String(a).localeCompare(String(b)))
        .map((status) => ({ value: String(status), label: String(status) })),
    [fishListings]
  );

  const filteredFishListings = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return fishListings.filter((fish) => {
      const matchesStatus =
        !statusFilter ||
        String(fish.status || "").toLowerCase() ===
          statusFilter.toLowerCase();

      if (!matchesStatus) return false;
      if (!query) return true;

      return [
        fish.id,
        fish.fish_name,
        fish.water_type,
        fish.fish_size,
        fish.grade,
        fish.price_per_kg,
        fish.available_quantity_kg,
        fish.status,
        fish.created_by,
        fish.updated_by,
      ].some((value) => String(value ?? "").toLowerCase().includes(query));
    });
  }, [fishListings, searchTerm, statusFilter]);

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

  // GET: Fetch Fish Listings
  const fetchFishListings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiGet(FISH_API_URL, {
        withCredentials: true,
      });
      const responseData = response.data;

      let listings;

      if (Array.isArray(responseData)) {
        listings = responseData;
      } else {
        if (responseData?.status !== true) {
          throw new Error(
            responseData?.message || "Unable to fetch fish listings."
          );
        }

        const data = responseData?.data;

        listings = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
          ? data.results
          : Array.isArray(data?.data)
          ? data.data
          : null;
      }

      if (!Array.isArray(listings)) {
        throw new Error(
          responseData?.message || "Invalid fish listings API response."
        );
      }

      setFishListings(listings);
    } catch (err) {
      console.error("Fetch Fish Listings Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to fetch fish listings."
      );

      setFishListings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFishListings();
  }, [fetchFishListings]);

  // Handle Form Input
  const handleChange = (event) => {
    const { name, value, type, checked, files } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]:
        type === "checkbox"
          ? checked
          : type === "file"
          ? files?.[0] || null
          : value,
    }));
  };

  // Handle Fish Size Select Change ("__other__" enables custom input)
  const handleSizeSelectChange = (event) => {
    const selectedId = event.target.value;

    if (selectedId === "__other__") {
      setFormData((prev) => ({
        ...prev,
        fish_size_preset: "__other__",
        is_custom_size: true,
        fish_size: FISH_SIZE_OPTIONS.some((opt) => opt.value === prev.fish_size)
          ? ""
          : prev.fish_size,
      }));
      return;
    }

    const matched = FISH_SIZE_OPTIONS.find((opt) => opt.id === selectedId);
    setFormData((prev) => ({
      ...prev,
      fish_size_preset: selectedId,
      is_custom_size: false,
      fish_size: matched ? matched.value : "",
    }));
  };

  // Reset Form
  const resetForm = () => {
    setFormData(initialForm);
    setPreviewUrl("");
    setEditId(null);

    const fileInput = document.getElementById("fish_image");

    if (fileInput) {
      fileInput.value = "";
    }
  };

  // Prepare API Payload (JSON when no file, FormData when file is attached)
  const preparePayload = () => {
    const hasImage = formData.fish_image instanceof File;

    const payload = {
      ...(editId !== null ? { id: editId } : {}),
      fish_name: formData.fish_name.trim(),
      water_type: formData.water_type,
      fish_size: formData.fish_size.trim(),
      grade: formData.grade,
      price_per_kg: String(formData.price_per_kg),
      available_quantity_kg: String(formData.available_quantity_kg),
      status: formData.status,
      is_active: Boolean(formData.is_active),
    };

    if (hasImage) {
      const multipartData = new FormData();

      Object.entries(payload).forEach(([key, value]) => {
        multipartData.append(key, String(value));
      });

      multipartData.append("fish_image", formData.fish_image);

      return { body: multipartData, isMultipart: true };
    }

    return {
      body: JSON.stringify({
        ...payload,
        ...(editId === null ? { fish_image: null } : {}),
      }),
      isMultipart: false,
    };
  };

  // POST: Create / PUT: Update Fish Listing
  const handleSubmit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const { body, isMultipart } = preparePayload();
      let responseData;

      if (editId) {
        const response = await apiClient.put(FISH_API_URL, body, {
          withCredentials: true,
          headers: isMultipart
            ? { Accept: "application/json" }
            : {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
        });
        responseData = response.data;
      } else {
        const response = await apiClient.post(FISH_API_URL, body, {
          withCredentials: true,
          headers: isMultipart
            ? { Accept: "application/json" }
            : {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
        });
        responseData = response.data;
      }

      if (responseData?.status !== true) {
        throw new Error(
          responseData?.message || "Unable to save fish listing."
        );
      }

      setSuccess(
        responseData?.message ||
          (editId
            ? "Fish listing updated successfully."
            : "Fish listing created successfully.")
      );

      resetForm();
      setIsFormModalOpen(false);
      await fetchFishListings();
    } catch (err) {
      console.error("Save Fish Listing Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to save fish listing."
      );
    } finally {
      setSaving(false);
    }
  };

  // Edit Fish Listing
  const handleEdit = (fish) => {
    const resolvedImageUrl = getFishImageUrl(fish.fish_image);
    const existingSize = String(fish.fish_size || "").trim();
    const matchedPreset = FISH_SIZE_OPTIONS.find(
      (opt) =>
        opt.value.toLowerCase() === existingSize.toLowerCase() ||
        opt.label.toLowerCase() === existingSize.toLowerCase()
    );
    const hasCustomSize = Boolean(existingSize && !matchedPreset);

    setEditId(fish.id);

    setFormData({
      fish_name: fish.fish_name || "",
      water_type: fish.water_type || "freshwater",
      fish_size_preset: matchedPreset
        ? matchedPreset.id
        : hasCustomSize
        ? "__other__"
        : "",
      fish_size: existingSize,
      is_custom_size: hasCustomSize,
      grade: fish.grade || "A",
      price_per_kg: fish.price_per_kg ?? "",
      available_quantity_kg: fish.available_quantity_kg ?? "",
      status: fish.status || "available",
      is_active: Boolean(fish.is_active),
      fish_image: null,
      existing_image_url: resolvedImageUrl,
    });

    const fileInput = document.getElementById("fish_image");
    if (fileInput) {
      fileInput.value = "";
    }

    setError("");
    setSuccess("");
    setIsFormModalOpen(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Select / Unselect Individual Fish
  const handleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
    );
  };

  // Select All Fish
  const handleSelectAll = (event) => {
    const visibleIds = filteredFishListings.map((fish) => fish.id);

    setSelectedIds((prev) =>
      event.target.checked
        ? [...new Set([...prev, ...visibleIds])]
        : prev.filter((id) => !visibleIds.includes(id))
    );
  };

  // DELETE: Delete Selected Fish Listings via { "fish_ids": [1, 2, 3] }
  const handleDelete = async () => {
    if (selectedIds.length === 0) {
      setError("Please select at least one fish listing.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete ${selectedIds.length} selected fish listing(s)?`
    );

    if (!confirmed) return;

    setDeleting(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.delete(FISH_API_URL, {
        data: { fish_ids: selectedIds },
        withCredentials: true,
      });
      const responseData = response.data;

      if (responseData?.status !== true) {
        throw new Error(
          responseData?.message || "Unable to delete fish listings."
        );
      }

      setSuccess(
        responseData?.message || "Fish listings deleted successfully."
      );

      setSelectedIds([]);
      await fetchFishListings();
    } catch (err) {
      console.error("Delete Fish Listings Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to delete fish listings."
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

            {/* Add / Update Fish Form */}
            {isFormModalOpen && (
              <Modal
                title={editId ? "Update Fish Listing" : "Add Fish Listing"}
                onClose={() => {
                  resetForm();
                  setIsFormModalOpen(false);
                }}
                className="fish-listing-modal"
              >
                <form onSubmit={handleSubmit}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Fish Name *</label>
                      <input
                        type="text"
                        name="fish_name"
                        className="form-control"
                        placeholder="Enter fish name"
                        value={formData.fish_name}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Water Type *</label>
                      <select
                        name="water_type"
                        className="form-select"
                        value={formData.water_type}
                        onChange={handleChange}
                        required
                      >
                        <option value="freshwater">Freshwater</option>
                        <option value="saltwater">Saltwater</option>
                        <option value="brackish">Brackish</option>
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Fish Size</label>
                      <select
                        name="fish_size_preset"
                        className="form-select"
                        value={formData.fish_size_preset}
                        onChange={handleSizeSelectChange}
                      >
                        <option value="">-- Choose a species --</option>
                        {FISH_SIZE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                        <option value="__other__">Other (Type custom size)</option>
                      </select>

                      {formData.is_custom_size && (
                        <input
                          type="text"
                          name="fish_size"
                          className="form-control mt-2"
                          placeholder="Type custom fish size (e.g. 500g - 1kg)"
                          value={formData.fish_size}
                          onChange={handleChange}
                          required
                        />
                      )}
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Grade *</label>
                      <select
                        name="grade"
                        className="form-select"
                        value={formData.grade}
                        onChange={handleChange}
                        required
                      >
                        <option value="A">Grade A</option>
                        <option value="B">Grade B</option>
                        <option value="C">Grade C</option>
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Price Per KG *</label>
                      <input
                        type="number"
                        name="price_per_kg"
                        className="form-control"
                        placeholder="Enter price"
                        min="0"
                        step="0.01"
                        value={formData.price_per_kg}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">
                        Available Quantity (KG) *
                      </label>
                      <input
                        type="number"
                        name="available_quantity_kg"
                        className="form-control"
                        placeholder="Enter quantity"
                        min="0"
                        step="0.01"
                        value={formData.available_quantity_kg}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Listing Status</label>
                      <select
                        name="status"
                        className="form-select"
                        value={formData.status}
                        onChange={handleChange}
                      >
                        <option value="available">Available</option>
                        <option value="unavailable">Unavailable</option>
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Fish Image</label>
                      <input
                        type="file"
                        id="fish_image"
                        name="fish_image"
                        className="form-control"
                        accept="image/*"
                        onChange={handleChange}
                      />
                      {previewUrl && (
                        <div className="mt-2">
                          <img
                            src={previewUrl}
                            alt={formData.fish_name || "Fish preview"}
                            style={{
                              width: "100%",
                              maxWidth: "220px",
                              maxHeight: "150px",
                              objectFit: "cover",
                              borderRadius: "8px",
                              border: "1px solid #dee2e6",
                            }}
                          />
                          <div className="form-text text-break">
                            {formData.fish_image instanceof File
                              ? `New file: ${formData.fish_image.name}`
                              : previewUrl}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="col-md-6 d-flex align-items-center">
                      <div className="form-check mt-4">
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
                          Active Listing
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
                        "Update Listing"
                      ) : (
                        "Add Fish Listing"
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

            {viewFish && (
              <DetailsModal
                title="Fish Listing Details"
                onClose={() => setViewFish(null)}
                details={[
                  {
                    label: "Fish Image",
                    value: getFishImageUrl(viewFish.fish_image) ? (
                      <img
                        src={getFishImageUrl(viewFish.fish_image)}
                        alt={viewFish.fish_name || "Fish listing"}
                        style={{
                          width: "100%",
                          maxWidth: "320px",
                          maxHeight: "220px",
                          objectFit: "contain",
                          borderRadius: "8px",
                        }}
                      />
                    ) : (
                      "-"
                    ),
                  },
                  { label: "Fish Name", value: viewFish.fish_name },
                  { label: "Water Type", value: viewFish.water_type },
                  { label: "Fish Size", value: viewFish.fish_size || "-" },
                  { label: "Grade", value: viewFish.grade },
                  {
                    label: "Price / KG",
                    value:
                      viewFish.price_per_kg !== undefined &&
                      viewFish.price_per_kg !== null
                        ? `₹${viewFish.price_per_kg}`
                        : "-",
                  },
                  {
                    label: "Quantity (KG)",
                    value: viewFish.available_quantity_kg,
                  },
                  { label: "Status", value: viewFish.status },
                  {
                    label: "Active",
                    value: viewFish.is_active ? "Yes" : "No",
                  },
                  { label: "Created By", value: viewFish.created_by },
                  { label: "Updated By", value: viewFish.updated_by },
                  {
                    label: "Created At",
                    value: viewFish.created_at
                      ? new Date(viewFish.created_at).toLocaleString("en-IN")
                      : "-",
                  },
                ]}
              />
            )}

            {/* Fish Listings Table */}
            <AdminTableToolbar
              title="Add & Manage Fish Listings"
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              searchPlaceholder="Search fish name, size, grade, creator..."
              filterValue={statusFilter}
              onFilterChange={setStatusFilter}
              filterLabel="Status"
              filterOptions={statusOptions}
              resultCount={filteredFishListings.length}
              totalCount={fishListings.length}
              showCount={false}
              actionLabel="Add Fish Listing"
              onAction={() => {
                resetForm();
                setIsFormModalOpen(true);
              }}
              secondaryActions={
                <>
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
                <span>Loading fish listings...</span>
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
                            filteredFishListings.length > 0 &&
                            filteredFishListings.every((fish) =>
                              selectedIds.includes(fish.id)
                            )
                          }
                          onChange={handleSelectAll}
                          aria-label="Select all fish listings"
                        />
                      </th>
                      <th>Fish Name</th>
                      <th>Water Type</th>
                      <th>Fish Size</th>
                      <th>Grade</th>
                      <th>Price / KG</th>
                      <th>Quantity (KG)</th>
                      <th>Status</th>
                      <th>Active</th>
                      <th>Created By</th>
                      <th>Updated By</th>
                      <th>Created At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredFishListings.length > 0 ? (
                      filteredFishListings.map((fish) => (
                        <tr key={fish.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(fish.id)}
                              onChange={() => handleSelect(fish.id)}
                              aria-label={`Select ${fish.fish_name}`}
                            />
                          </td>

                          <td>{fish.fish_name ?? "-"}</td>
                          <td>{fish.water_type ?? "-"}</td>
                          <td>{fish.fish_size ?? "-"}</td>
                          <td>{fish.grade ?? "-"}</td>
                          <td>₹{fish.price_per_kg ?? "-"}</td>
                          <td>{fish.available_quantity_kg ?? "-"}</td>
                          <td>
                            <span
                              className={`farmer-status farmer-status-${String(
                                fish.status || ""
                              ).toLowerCase()}`}
                            >
                              {fish.status ?? "-"}
                            </span>
                          </td>
                          <td>{fish.is_active ? "Yes" : "No"}</td>
                          <td>{fish.created_by ?? "-"}</td>
                          <td>{fish.updated_by ?? "-"}</td>
                          <td>
                            {fish.created_at
                              ? new Date(fish.created_at).toLocaleString("en-IN")
                              : "-"}
                          </td>

                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary me-2"
                              onClick={() => setViewFish(fish)}
                            >
                              <i className="bi bi-eye me-1" />
                              View
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleEdit(fish)}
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
                          {fishListings.length > 0
                            ? "No fish listings match your search or filter."
                            : "No fish listings found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <AdminTableFooterCount
              resultCount={filteredFishListings.length}
              totalCount={fishListings.length}
              loading={loading}
            />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AddFishListing;