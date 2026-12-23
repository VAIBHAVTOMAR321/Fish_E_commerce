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

const VEHICLE_API_URL = "vehicle-details/";

const initialForm = {
  driver_id: "",
  vehicle_registration_no: "",
  driver_contractor_name: "",
  mobile_number: "",
  district: "",
  carrying_capacity: "",
  operational_route_area: "",
  password: "",
  is_active: true,
};

function extractBackendErrorMessage(err, fallback = "Request failed (400).") {
  const data = err?.response?.data;

  if (!data) {
    return err?.message || fallback;
  }

  if (typeof data === "string") {
    return data.trim() || fallback;
  }

  const parts = [];

  if (typeof data.message === "string" && data.message.trim()) {
    parts.push(data.message.trim());
  }
  if (
    typeof data.error === "string" &&
    data.error.trim() &&
    data.error !== data.message
  ) {
    parts.push(data.error.trim());
  }
  if (
    typeof data.detail === "string" &&
    data.detail.trim() &&
    data.detail !== data.message
  ) {
    parts.push(data.detail.trim());
  }

  const errorContainer =
    data.errors && typeof data.errors === "object" ? data.errors : data;

  const ignoredKeys = new Set([
    "status",
    "message",
    "error",
    "detail",
    "errors",
    "data",
  ]);

  if (errorContainer && typeof errorContainer === "object") {
    Object.entries(errorContainer).forEach(([field, val]) => {
      if (ignoredKeys.has(field)) return;

      if (Array.isArray(val) && val.length > 0) {
        const formattedField = field.replace(/_/g, " ");
        parts.push(`${formattedField}: ${val.map(String).join(", ")}`);
      } else if (typeof val === "string" && val.trim()) {
        const formattedField = field.replace(/_/g, " ");
        parts.push(`${formattedField}: ${val.trim()}`);
      } else if (val && typeof val === "object") {
        parts.push(`${field.replace(/_/g, " ")}: ${JSON.stringify(val)}`);
      }
    });
  }

  if (parts.length > 0) {
    return [...new Set(parts)].join(" | ");
  }

  return err?.message || fallback;
}

const VehicleRegistration = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  // Vehicle states
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form & modal states
  const [formData, setFormData] = useState(initialForm);
  const [editDriverId, setEditDriverId] = useState("");
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [viewVehicle, setViewVehicle] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Selected driver_ids for delete
  const [selectedIds, setSelectedIds] = useState([]);

  const statusOptions = useMemo(
    () => [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
    ],
    []
  );

  const filteredVehicles = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return vehicles.filter((vehicle) => {
      const activeFlag = Boolean(vehicle.is_active);
      const matchesStatus =
        !statusFilter ||
        (statusFilter === "active" && activeFlag) ||
        (statusFilter === "inactive" && !activeFlag);

      if (!matchesStatus) return false;
      if (!query) return true;

      return [
        vehicle.id,
        vehicle.driver_id,
        vehicle.vehicle_registration_no,
        vehicle.driver_contractor_name,
        vehicle.mobile_number,
        vehicle.district,
        vehicle.carrying_capacity,
        vehicle.operational_route_area,
        vehicle.created_by,
        vehicle.updated_by,
      ].some((value) => String(value ?? "").toLowerCase().includes(query));
    });
  }, [vehicles, searchTerm, statusFilter]);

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

  // GET: Fetch Vehicle Details
  const fetchVehicles = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiGet(VEHICLE_API_URL, {
        withCredentials: true,
      });
      const responseData = response.data;

      let records;

      if (Array.isArray(responseData)) {
        records = responseData;
      } else {
        if (responseData?.status === false) {
          throw new Error(
            responseData?.message || "Unable to fetch vehicle details."
          );
        }

        const data = responseData?.data;

        records = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
          ? data.results
          : Array.isArray(data?.data)
          ? data.data
          : data && typeof data === "object" && Object.keys(data).length > 0
          ? [data]
          : null;
      }

      if (!Array.isArray(records)) {
        throw new Error(
          responseData?.message || "Invalid vehicle details API response."
        );
      }

      setVehicles(records);
    } catch (err) {
      console.error("Fetch Vehicle Details Error:", err);
      setError(
        extractBackendErrorMessage(err, "Unable to fetch vehicle details.")
      );
      setVehicles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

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
    setEditDriverId("");
  };

  const isEditing = Boolean(editDriverId);

  // Prepare POST / PUT payload matching API contract
  const preparePayload = () => {
    const baseFields = {
      vehicle_registration_no: formData.vehicle_registration_no.trim(),
      driver_contractor_name: formData.driver_contractor_name.trim(),
      mobile_number: formData.mobile_number.trim(),
      district: formData.district.trim(),
      carrying_capacity: formData.carrying_capacity.trim(),
      operational_route_area: formData.operational_route_area.trim(),
      password: formData.password,
      is_active: Boolean(formData.is_active),
    };

    if (isEditing) {
      return {
        driver_id: (formData.driver_id || editDriverId).trim(),
        ...baseFields,
      };
    }

    return baseFields;
  };

  // POST: Create / PUT: Update Vehicle
  const handleSubmit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = preparePayload();
      const response = isEditing
        ? await apiClient.put(VEHICLE_API_URL, payload, {
            withCredentials: true,
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
          })
        : await apiClient.post(VEHICLE_API_URL, payload, {
            withCredentials: true,
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
          });

      const responseData = response.data;

      if (responseData?.status === false) {
        const msg = extractBackendErrorMessage(
          { response: { data: responseData } },
          "Unable to save vehicle registration."
        );
        throw new Error(msg);
      }

      setSuccess(
        responseData?.message ||
          (isEditing
            ? "Vehicle details updated successfully."
            : "Vehicle registered successfully.")
      );

      resetForm();
      setIsFormModalOpen(false);
      await fetchVehicles();
    } catch (err) {
      console.error("Save Vehicle Error:", err);
      setError(
        extractBackendErrorMessage(err, "Unable to save vehicle registration.")
      );
    } finally {
      setSaving(false);
    }
  };

  // Edit Vehicle
  const handleEdit = (vehicle) => {
    const currentDriverId = vehicle.driver_id || "";
    setEditDriverId(currentDriverId);

    setFormData({
      driver_id: currentDriverId,
      vehicle_registration_no: vehicle.vehicle_registration_no || "",
      driver_contractor_name: vehicle.driver_contractor_name || "",
      mobile_number: vehicle.mobile_number || "",
      district: vehicle.district || "",
      carrying_capacity: vehicle.carrying_capacity || "",
      operational_route_area: vehicle.operational_route_area || "",
      password: "",
      is_active:
        vehicle.is_active !== undefined ? Boolean(vehicle.is_active) : true,
    });

    setError("");
    setSuccess("");
    setIsFormModalOpen(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Select / Unselect Individual Vehicle by driver_id
  const handleSelect = (driverId) => {
    if (!driverId) return;
    setSelectedIds((prev) =>
      prev.includes(driverId)
        ? prev.filter((item) => item !== driverId)
        : [...prev, driverId]
    );
  };

  // Select All Vehicles by driver_id
  const handleSelectAll = (event) => {
    const visibleDriverIds = filteredVehicles
      .map((vehicle) => vehicle.driver_id)
      .filter(Boolean);

    setSelectedIds((prev) =>
      event.target.checked
        ? [...new Set([...prev, ...visibleDriverIds])]
        : prev.filter((id) => !visibleDriverIds.includes(id))
    );
  };

  // DELETE: Delete Selected Vehicles via { "driver_id": "DRV-2026-001" }
  const handleDelete = async () => {
    if (selectedIds.length === 0) {
      setError("Please select at least one vehicle.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete ${selectedIds.length} selected vehicle(s)?`
    );

    if (!confirmed) return;

    setDeleting(true);
    setError("");
    setSuccess("");

    try {
      const results = await Promise.all(
        selectedIds.map((driverId) =>
          apiClient.delete(VEHICLE_API_URL, {
            data: { driver_id: driverId },
            withCredentials: true,
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
          })
        )
      );

      const failedResponse = results.find(
        (res) => res?.data?.status === false
      );
      if (failedResponse) {
        const msg = extractBackendErrorMessage(
          { response: { data: failedResponse.data } },
          "Unable to delete selected vehicles."
        );
        throw new Error(msg);
      }

      setSuccess(
        results[0]?.data?.message || "Selected vehicles deleted successfully."
      );

      setSelectedIds([]);
      await fetchVehicles();
    } catch (err) {
      console.error("Delete Vehicles Error:", err);
      setError(
        extractBackendErrorMessage(err, "Unable to delete selected vehicles.")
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

            {/* Add / Update Vehicle Form Modal */}
            {isFormModalOpen && (
              <Modal
                title={isEditing ? "Update Vehicle Details" : "Register Vehicle"}
                onClose={() => {
                  resetForm();
                  setIsFormModalOpen(false);
                }}
                className="fish-listing-modal"
              >
                <form onSubmit={handleSubmit}>
                  <div className="row g-3">
                    {isEditing && (
                      <div className="col-md-6">
                        <label className="form-label">Driver ID *</label>
                        <input
                          type="text"
                          name="driver_id"
                          className="form-control"
                          placeholder="e.g. DRV-2026-001"
                          value={formData.driver_id}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    )}

                    <div className="col-md-6">
                      <label className="form-label">
                        Vehicle Registration No. *
                      </label>
                      <input
                        type="text"
                        name="vehicle_registration_no"
                        className="form-control"
                        placeholder="e.g. UK07AB1234"
                        value={formData.vehicle_registration_no}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">
                        Driver / Contractor Name *
                      </label>
                      <input
                        type="text"
                        name="driver_contractor_name"
                        className="form-control"
                        placeholder="Enter driver or contractor name"
                        value={formData.driver_contractor_name}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Mobile Number *</label>
                      <input
                        type="tel"
                        name="mobile_number"
                        className="form-control"
                        placeholder="Enter 10-digit mobile number"
                        value={formData.mobile_number}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">District *</label>
                      <input
                        type="text"
                        name="district"
                        className="form-control"
                        placeholder="e.g. Dehradun"
                        value={formData.district}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Carrying Capacity *</label>
                      <input
                        type="text"
                        name="carrying_capacity"
                        className="form-control"
                        placeholder="e.g. 2 Ton"
                        value={formData.carrying_capacity}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">
                        Operational Route Area *
                      </label>
                      <input
                        type="text"
                        name="operational_route_area"
                        className="form-control"
                        placeholder="e.g. Dehradun to Rishikesh"
                        value={formData.operational_route_area}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Password *</label>
                      <input
                        type="password"
                        name="password"
                        className="form-control"
                        placeholder="Enter password"
                        value={formData.password}
                        onChange={handleChange}
                        required
                      />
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
                          Active Vehicle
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
                      ) : isEditing ? (
                        "Update Vehicle"
                      ) : (
                        "Register Vehicle"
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

            {/* Vehicle Details Modal */}
            {viewVehicle && (
              <DetailsModal
                title="Vehicle Details"
                onClose={() => setViewVehicle(null)}
                details={[
                  { label: "ID", value: viewVehicle.id },
                  { label: "Driver ID", value: viewVehicle.driver_id || "-" },
                  {
                    label: "Vehicle Registration No.",
                    value: viewVehicle.vehicle_registration_no || "-",
                  },
                  {
                    label: "Driver / Contractor Name",
                    value: viewVehicle.driver_contractor_name || "-",
                  },
                  {
                    label: "Mobile Number",
                    value: viewVehicle.mobile_number || "-",
                  },
                  { label: "District", value: viewVehicle.district || "-" },
                  {
                    label: "Carrying Capacity",
                    value: viewVehicle.carrying_capacity || "-",
                  },
                  {
                    label: "Operational Route Area",
                    value: viewVehicle.operational_route_area || "-",
                  },
                  {
                    label: "Active",
                    value: viewVehicle.is_active ? "Yes" : "No",
                  },
                  { label: "Created By", value: viewVehicle.created_by || "-" },
                  { label: "Updated By", value: viewVehicle.updated_by || "-" },
                  {
                    label: "Created At",
                    value: viewVehicle.created_at
                      ? new Date(viewVehicle.created_at).toLocaleString("en-IN")
                      : "-",
                  },
                  {
                    label: "Updated At",
                    value: viewVehicle.updated_at
                      ? new Date(viewVehicle.updated_at).toLocaleString("en-IN")
                      : "-",
                  },
                ]}
              />
            )}

            {/* Vehicle Registration Toolbar */}
            <AdminTableToolbar
              title="Vehicle Registration"
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              searchPlaceholder="Search reg no, driver, district, route..."
              filterValue={statusFilter}
              onFilterChange={setStatusFilter}
              filterLabel="Status"
              filterOptions={statusOptions}
              resultCount={filteredVehicles.length}
              totalCount={vehicles.length}
              showCount={false}
              actionLabel="Register Vehicle"
              onAction={() => {
                resetForm();
                setIsFormModalOpen(true);
              }}
              secondaryActions={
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
              }
            />

            {loading ? (
              <div className="farmer-loading">
                <Spinner animation="border" size="sm" />
                <span>Loading vehicle details...</span>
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
                            filteredVehicles.length > 0 &&
                            filteredVehicles.every(
                              (vehicle) =>
                                vehicle.driver_id &&
                                selectedIds.includes(vehicle.driver_id)
                            )
                          }
                          onChange={handleSelectAll}
                          aria-label="Select all vehicles"
                        />
                      </th>
                      <th>Driver ID</th>
                      <th>Vehicle Reg. No.</th>
                      <th>Driver / Contractor</th>
                      <th>Mobile</th>
                      <th>District</th>
                      <th>Capacity</th>
                      <th>Route Area</th>
                      <th>Active</th>
                      <th>Created By</th>
                      <th>Updated By</th>
                      <th>Created At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredVehicles.length > 0 ? (
                      filteredVehicles.map((vehicle) => (
                        <tr key={vehicle.id ?? vehicle.driver_id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(vehicle.driver_id)}
                              disabled={!vehicle.driver_id}
                              onChange={() => handleSelect(vehicle.driver_id)}
                              aria-label={`Select ${vehicle.vehicle_registration_no}`}
                            />
                          </td>

                          <td>{vehicle.driver_id ?? "-"}</td>
                          <td>{vehicle.vehicle_registration_no ?? "-"}</td>
                          <td>{vehicle.driver_contractor_name ?? "-"}</td>
                          <td>{vehicle.mobile_number ?? "-"}</td>
                          <td>{vehicle.district ?? "-"}</td>
                          <td>{vehicle.carrying_capacity ?? "-"}</td>
                          <td>{vehicle.operational_route_area ?? "-"}</td>
                          <td>
                            <span
                              className={`farmer-status farmer-status-${
                                vehicle.is_active ? "available" : "unavailable"
                              }`}
                            >
                              {vehicle.is_active ? "Yes" : "No"}
                            </span>
                          </td>
                          <td>{vehicle.created_by ?? "-"}</td>
                          <td>{vehicle.updated_by ?? "-"}</td>
                          <td>
                            {vehicle.created_at
                              ? new Date(vehicle.created_at).toLocaleString(
                                  "en-IN"
                                )
                              : "-"}
                          </td>

                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary me-2"
                              onClick={() => setViewVehicle(vehicle)}
                            >
                              <i className="bi bi-eye me-1" />
                              View
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleEdit(vehicle)}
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
                          {vehicles.length > 0
                            ? "No vehicles match your search or filter."
                            : "No vehicles registered yet."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <AdminTableFooterCount
              resultCount={filteredVehicles.length}
              totalCount={vehicles.length}
              loading={loading}
            />
          </div>
        </main>
      </div>
    </div>
  );
};

export default VehicleRegistration;