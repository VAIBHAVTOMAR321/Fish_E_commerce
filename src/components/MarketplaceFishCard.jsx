import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, ShoppingCart, X } from "lucide-react";
import { getFishImage } from "../data/fishImages";

const FISH_MEDIA_BASE_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/media/fish_listings/";

const BUYER_REGISTER_API_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/api/fish-buyers/register/";

const UNAVAILABLE_STATUSES = new Set([
  "unavailable",
  "sold_out",
  "sold out",
  "out_of_stock",
  "out of stock",
  "expired",
  "rejected",
  "inactive",
  "pending",
  "draft",
]);

function resolveImageUrl(fishImage, fallbackImage) {
  if (typeof fishImage === "string" && fishImage.trim()) {
    const trimmed = fishImage.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    const cleaned = trimmed
      .replace(/^\/?media\/fish_listings\//i, "")
      .replace(/^\/?fish_listings\//i, "")
      .replace(/^\/+/, "");
    return `${FISH_MEDIA_BASE_URL}${cleaned}`;
  }
  return fallbackImage || "";
}

function formatWaterLabel(waterType, fallback = "Freshwater") {
  const raw = String(waterType || fallback || "Freshwater").trim();
  if (!raw) return "Freshwater";
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

function formatStatusLabel(statusValue) {
  const cleaned = String(statusValue || "available")
    .replace(/[_-]+/g, " ")
    .trim();
  if (!cleaned) return "Available";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

function extractApiErrorMessage(payload, fallbackStatus) {
  if (!payload) {
    return `Registration failed (${fallbackStatus}).`;
  }

  if (typeof payload === "string") {
    return payload;
  }

  const parts = [];

  const collectMessages = (value, fieldKey = "") => {
    if (value === null || value === undefined || typeof value === "boolean") {
      return;
    }
    if (typeof value === "string" || typeof value === "number") {
      const text = String(value).trim();
      if (text) {
        parts.push(fieldKey ? `${fieldKey}: ${text}` : text);
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => collectMessages(item, fieldKey));
      return;
    }
    if (typeof value === "object") {
      Object.entries(value).forEach(([key, val]) => {
        if (key === "status" || key === "success" || key === "code") return;
        const nextField =
          key === "message" || key === "detail" || key === "error" || key === "errors"
            ? fieldKey
            : key;
        collectMessages(val, nextField);
      });
    }
  };

  collectMessages(payload);

  return parts.length > 0
    ? parts.join(" · ")
    : `Registration failed (${fallbackStatus}).`;
}

function isPhoneAlreadyExists(errorMessage, payload) {
  const combinedText = [
    errorMessage,
    payload ? JSON.stringify(payload) : "",
  ]
    .join(" ")
    .toLowerCase();

  const mentionsPhone =
    combinedText.includes("phone") || combinedText.includes("mobile");
  const mentionsDuplicate =
    combinedText.includes("already exist") ||
    combinedText.includes("already registered") ||
    combinedText.includes("exists") ||
    combinedText.includes("unique");

  return mentionsPhone && mentionsDuplicate;
}

export default function MarketplaceFishCard({
  listing = {},
  onAddToCart = () => {},
  cartQuantity = 0,
  onGoToLogin = null,
}) {
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(50);

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [buyerForm, setBuyerForm] = useState({
    full_name: "",
    phone_number: "",
    password: "",
  });
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState("");
  const [registerSuccess, setRegisterSuccess] = useState("");
  const [phoneExists, setPhoneExists] = useState(false);

  const speciesName = listing.fish_name || listing.species || "Unnamed Fish";
  const waterLabel = formatWaterLabel(
    listing.water_type || listing.category,
    "Freshwater"
  );
  const fishSizeLabel = String(
    listing.fish_size ?? listing.fishSize ?? ""
  ).trim();
  const gradeLabel = listing.grade ? `Grade ${listing.grade}` : "";
  const sizeAndGradeLabel =
    [fishSizeLabel, gradeLabel].filter(Boolean).join(" · ") ||
    String(listing.size || "").trim();

  const totalQty =
    Number(listing.available_quantity_kg ?? listing.qty ?? 0) || 0;
  const available = Math.max(0, totalQty - Number(cartQuantity || 0));

  const rawPrice =
    listing.price_per_kg !== undefined &&
    listing.price_per_kg !== null &&
    String(listing.price_per_kg).trim() !== ""
      ? listing.price_per_kg
      : listing.price ?? 0;
  const numericPrice = Number(String(rawPrice).replace(/[^0-9.-]+/g, "")) || 0;
  const displayPrice =
    String(rawPrice).trim() !== "" && !Number.isNaN(Number(rawPrice))
      ? Number(rawPrice).toFixed(2)
      : numericPrice.toFixed(2);

  const supplierName =
    listing.created_by || listing.supplier || "Verified Seller";
  const locationName = listing.location || listing.district || "Uttarakhand";

  const fishMeta = getFishImage(speciesName) || {};
  const imageSrc = resolveImageUrl(listing.fish_image, fishMeta.image);

  const statusNormalized = String(listing.status || "available")
    .trim()
    .toLowerCase();
  const isStatusUnavailable =
    listing.is_active === false || UNAVAILABLE_STATUSES.has(statusNormalized);
  const hasQuantity = available > 0;
  const canOrder = !isStatusUnavailable && hasQuantity;

  const minAllowedQty = Math.min(50, available);
  const selectedQty = hasQuantity
    ? Math.min(Math.max(quantity, minAllowedQty), available)
    : 0;

  const openRegisterModal = () => {
    setRegisterError("");
    setRegisterSuccess("");
    setPhoneExists(false);
    setShowRegisterModal(true);
  };

  const closeRegisterModal = () => {
    setShowRegisterModal(false);
    setRegisterError("");
    setRegisterSuccess("");
    setPhoneExists(false);
  };

  const handleGoToLogin = () => {
    const cleanPhone = buyerForm.phone_number.replace(/\D/g, "").trim();
    closeRegisterModal();
    if (typeof onGoToLogin === "function") {
      onGoToLogin(cleanPhone);
      return;
    }
    navigate("/Login", {
      state: { phone_number: cleanPhone, role: "buyer" },
    });
  };

  const handleBuyerInputChange = (event) => {
    const { name, value } = event.target;
    setBuyerForm((prev) => ({ ...prev, [name]: value }));
    if (name === "phone_number" && phoneExists) {
      setPhoneExists(false);
    }
  };

  const handleBuyerRegisterSubmit = async (event) => {
    event.preventDefault();
    setRegisterError("");
    setRegisterSuccess("");
    setPhoneExists(false);

    const fullName = buyerForm.full_name.trim();
    const phoneNumber = buyerForm.phone_number.replace(/\D/g, "").trim();
    const password = buyerForm.password;

    if (!fullName || !phoneNumber || !password.trim()) {
      setRegisterError("Please fill in full name, phone number, and password.");
      return;
    }

    if (phoneNumber.length !== 10) {
      setRegisterError("Please enter a valid 10-digit phone number.");
      return;
    }

    setRegisterLoading(true);

    const requestBody = {
      full_name: fullName,
      phone_number: phoneNumber,
      password,
    };

    try {
      const response = await fetch(BUYER_REGISTER_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      const responseData = await response.json().catch(() => null);

      if (!response.ok || responseData?.status === false) {
        console.error("Buyer Register Error Payload:", responseData);
        const apiMessage = extractApiErrorMessage(responseData, response.status);
        setPhoneExists(isPhoneAlreadyExists(apiMessage, responseData));
        throw new Error(apiMessage);
      }

      setRegisterSuccess("Registered successfully! Item added to cart.");
      onAddToCart(listing, selectedQty);

      setBuyerForm({
        full_name: "",
        phone_number: "",
        password: "",
      });

      setTimeout(() => {
        closeRegisterModal();
      }, 600);
    } catch (err) {
      console.error("Buyer Register Error:", err.message);
      setRegisterError(err.message || "Unable to register buyer right now.");
    } finally {
      setRegisterLoading(false);
    }
  };

  return (
    <>
      <article
        className={`market-fish-card ${
          canOrder ? "is-available" : "is-unavailable"
        }`}
      >
        <div className="market-fish-image">
          <img
            src={imageSrc}
            alt={[speciesName, sizeAndGradeLabel].filter(Boolean).join(" - ")}
            loading="lazy"
            onError={(e) => {
              if (fishMeta.image && e.currentTarget.src !== fishMeta.image) {
                e.currentTarget.src = fishMeta.image;
              }
            }}
          />
          <span className="market-fresh-badge">{waterLabel}</span>
        </div>
        <div className="market-fish-info">
          <div className="market-fish-meta">
            <span>{fishSizeLabel || gradeLabel || waterLabel}</span>
            <span>
              {listing.hours > 0
                ? `${listing.hours}h freshness`
                : formatStatusLabel(listing.status)}
            </span>
          </div>
          <h3>{speciesName}</h3>
          {sizeAndGradeLabel && (
            <div className="market-fish-size">{sizeAndGradeLabel}</div>
          )}
          <div className="market-fish-location">
            <MapPin size={13} /> {locationName}
          </div>
          <div className="market-fish-supplier">
            Listed by <strong>{supplierName}</strong>
          </div>
          <div className="market-fish-price">
            <strong>₹{displayPrice}</strong>
            <span>/ kg</span>
            <small>{totalQty} kg available</small>
          </div>
          <div className="market-buy-row">
            <label>
              <span className="visually-hidden">
                Quantity in kilograms for {speciesName}
              </span>
              <input
                type="number"
                min={minAllowedQty || 1}
                max={Math.max(1, available)}
                step={available >= 50 ? 10 : 1}
                value={selectedQty}
                disabled={!canOrder}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (!Number.isFinite(next)) return;
                  setQuantity(
                    Math.min(Math.max(next, minAllowedQty), available)
                  );
                }}
              />
              <span>kg</span>
            </label>
            {canOrder ? (
              <button type="button" onClick={openRegisterModal}>
                <ShoppingCart size={15} /> Add to cart
              </button>
            ) : (
              <button
                type="button"
                className="market-unavailable-btn"
                disabled
              >
                Unavailable
              </button>
            )}
          </div>
          <small className="market-minimum-note">
            {canOrder
              ? available >= 50
                ? "Minimum order 50 kg"
                : `Up to ${available} kg available`
              : !hasQuantity
              ? "No quantity available"
              : "Listing unavailable"}
          </small>
        </div>
      </article>

      {showRegisterModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0, 0, 0, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "16px",
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`buyer-register-title-${listing.id ?? "modal"}`}
          onClick={closeRegisterModal}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "420px",
              padding: "24px",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.25)",
              position: "relative",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeRegisterModal}
              aria-label="Close modal"
              style={{
                position: "absolute",
                top: "14px",
                right: "14px",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                padding: "4px",
              }}
            >
              <X size={20} />
            </button>

            <h3
              id={`buyer-register-title-${listing.id ?? "modal"}`}
              style={{ marginBottom: "6px" }}
            >
              Buyer Registration
            </h3>
            <p style={{ fontSize: "14px", color: "#555", marginBottom: "16px" }}>
              Register to add{" "}
              <strong>
                {selectedQty} kg of {speciesName}
              </strong>{" "}
              to your cart.
            </p>

            <form onSubmit={handleBuyerRegisterSubmit}>
              <div style={{ marginBottom: "12px" }}>
                <label
                  htmlFor={`buyer-full-name-${listing.id ?? "modal"}`}
                  style={{ display: "block", fontSize: "14px", marginBottom: "4px" }}
                >
                  Full Name
                </label>
                <input
                  id={`buyer-full-name-${listing.id ?? "modal"}`}
                  type="text"
                  name="full_name"
                  placeholder="Priya Sharma"
                  value={buyerForm.full_name}
                  onChange={handleBuyerInputChange}
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "8px",
                    fontSize: "14px",
                  }}
                />
              </div>

              <div style={{ marginBottom: "12px" }}>
                <label
                  htmlFor={`buyer-phone-number-${listing.id ?? "modal"}`}
                  style={{ display: "block", fontSize: "14px", marginBottom: "4px" }}
                >
                  Phone Number
                </label>
                <input
                  id={`buyer-phone-number-${listing.id ?? "modal"}`}
                  type="tel"
                  name="phone_number"
                  placeholder="9876543211"
                  value={buyerForm.phone_number}
                  onChange={handleBuyerInputChange}
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "8px",
                    fontSize: "14px",
                  }}
                />
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label
                  htmlFor={`buyer-password-${listing.id ?? "modal"}`}
                  style={{ display: "block", fontSize: "14px", marginBottom: "4px" }}
                >
                  Password
                </label>
                <input
                  id={`buyer-password-${listing.id ?? "modal"}`}
                  type="password"
                  name="password"
                  placeholder="Priya@123"
                  value={buyerForm.password}
                  onChange={handleBuyerInputChange}
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "8px",
                    fontSize: "14px",
                  }}
                />
              </div>

              {registerError && (
                <div style={{ marginBottom: "12px" }}>
                  <p style={{ color: "#dc2626", fontSize: "13px", marginBottom: phoneExists ? "8px" : 0 }}>
                    {registerError}
                  </p>
                  {phoneExists && (
                    <button
                      type="button"
                      onClick={handleGoToLogin}
                      style={{
                        width: "100%",
                        padding: "9px 14px",
                        backgroundColor: "#1f2937",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: "8px",
                        fontSize: "14px",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Go to Login
                    </button>
                  )}
                </div>
              )}

              {registerSuccess && (
                <p style={{ color: "#15803d", fontSize: "13px", marginBottom: "12px" }}>
                  {registerSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={registerLoading}
                style={{
                  width: "100%",
                  padding: "10px 16px",
                  backgroundColor: "#0f4c81",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "8px",
                  fontSize: "15px",
                  fontWeight: 600,
                  cursor: registerLoading ? "not-allowed" : "pointer",
                  opacity: registerLoading ? 0.7 : 1,
                }}
              >
                {registerLoading ? "Registering..." : "Register & Add to Cart"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}