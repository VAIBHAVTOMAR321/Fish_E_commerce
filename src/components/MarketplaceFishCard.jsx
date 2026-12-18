import { useState } from "react";
import { MapPin, ShoppingCart } from "lucide-react";
import { getFishImage } from "../data/fishImages";

const FISH_MEDIA_BASE_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/media/fish_listings/";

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

export default function MarketplaceFishCard({
  listing = {},
  onAddToCart = () => {},
  cartQuantity = 0,
}) {
  const [quantity, setQuantity] = useState(50);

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

  return (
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
        {fishMeta.credit && (
          <span className="market-image-credit">Photo: {fishMeta.credit}</span>
        )}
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
            <button
              type="button"
              onClick={() => onAddToCart(listing, selectedQty)}
            >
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
  );
}