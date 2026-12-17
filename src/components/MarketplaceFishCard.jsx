import { useState } from "react";
import { MapPin, ShoppingCart } from "lucide-react";
import { getFishImage } from "../data/fishImages";

const FISH_MEDIA_BASE_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/media/fish_listings/";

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
  const gradeLabel = listing.grade ? `Grade ${listing.grade}` : "";
  const totalQty = Number(listing.available_quantity_kg ?? listing.qty ?? 0) || 0;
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
  const statusLower = String(listing.status || "available").toLowerCase();
  const isActiveListing =
    listing.is_active !== false &&
    !["unavailable", "sold out", "sold_out", "expired", "rejected"].includes(
      statusLower
    );
  const canOrder = isActiveListing && available >= 50;

  return (
    <article className="market-fish-card">
      <div className="market-fish-image">
        <img
          src={imageSrc}
          alt={[speciesName, gradeLabel || listing.size].filter(Boolean).join(" ")}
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
          <span>{gradeLabel || waterLabel}</span>
          <span>
            {listing.hours > 0
              ? `${listing.hours}h freshness`
              : formatWaterLabel(listing.status || "available")}
          </span>
        </div>
        <h3>{speciesName}</h3>
        {(gradeLabel || listing.size) && (
          <div className="market-fish-size">{gradeLabel || listing.size}</div>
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
              min="50"
              max={available}
              step="10"
              value={Math.min(quantity, Math.max(50, available))}
              disabled={!canOrder}
              onChange={(event) => {
                const next = Number(event.target.value);
                setQuantity(next >= 50 ? Math.min(next, available) : 50);
              }}
            />
            <span>kg</span>
          </label>
          <button
            type="button"
            disabled={!canOrder}
            onClick={() =>
              onAddToCart(listing, Math.min(quantity, available))
            }
          >
            <ShoppingCart size={15} /> {canOrder ? "Add to cart" : "Unavailable"}
          </button>
        </div>
        <small className="market-minimum-note">
          {canOrder
            ? "Minimum order 50 kg"
            : available > 0
            ? "Stock below 50 kg minimum"
            : "No stock available"}
        </small>
      </div>
    </article>
  );
}