import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Fish, Search, ShoppingCart } from "lucide-react";
import MarketplaceFishCard from "../components/MarketplaceFishCard";

const FISH_LISTINGS_API_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/api/fish-listings/";

function formatWaterType(waterType) {
  if (!waterType) return "Freshwater";
  const normalized = String(waterType).trim();
  return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase();
}

function extractRawListings(responseData) {
  if (Array.isArray(responseData)) return responseData;

  const payload = responseData?.data ?? responseData;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (payload && typeof payload === "object" && "fish_name" in payload) {
    return [payload];
  }

  return [];
}

function normalizeListing(raw, index) {
  const species = raw.fish_name ?? raw.species ?? "Unnamed Fish";
  const category = formatWaterType(raw.water_type ?? raw.category);
  const price = Number(raw.price_per_kg ?? raw.price ?? 0) || 0;
  const qty = Number(raw.available_quantity_kg ?? raw.qty ?? 0) || 0;
  const size = raw.grade ? `Grade ${raw.grade}` : raw.size || "";
  const supplier = raw.created_by ?? raw.supplier ?? "Verified Seller";
  const location = raw.location ?? raw.district ?? "Uttarakhand";
  const status = String(raw.status ?? "available").toLowerCase();
  const isActive = raw.is_active !== undefined ? Boolean(raw.is_active) : true;

  return {
    ...raw,
    id: raw.id ?? index + 1,
    species,
    fish_name: species,
    category,
    water_type: raw.water_type ?? category.toLowerCase(),
    grade: raw.grade ?? "",
    size,
    price,
    price_per_kg: raw.price_per_kg ?? price.toFixed(2),
    qty,
    available_quantity_kg: raw.available_quantity_kg ?? qty.toFixed(2),
    image: raw.fish_image ?? raw.image ?? null,
    fish_image: raw.fish_image ?? raw.image ?? null,
    supplier,
    location,
    status,
    is_active: isActive,
  };
}

function Shop({ cart = [], onAddToCart = () => {} }) {
  const [searchParams] = useSearchParams();
  const selectedSpecies = searchParams.get("species") || "";
  const searchQuery = searchParams.get("search") || "";

  const [query, setQuery] = useState(searchQuery);
  const [category, setCategory] = useState("All fish");
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setQuery(searchQuery);
  }, [selectedSpecies, searchQuery]);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(FISH_LISTINGS_API_URL, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      const responseData = await response.json().catch(() => null);

      if (!response.ok || responseData?.status === false) {
        throw new Error(
          responseData?.message ||
            `Failed to fetch fish listings (${response.status})`
        );
      }

      const rawItems = extractRawListings(responseData);
      setListings(rawItems.map(normalizeListing));
    } catch (err) {
      console.error("Shop Fetch Fish Listings Error:", err);
      setError(err.message || "Unable to load fish listings right now.");
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  const availableListings = useMemo(() => {
    const uniqueListings = new Map();
    const unavailableStatuses = new Set([
      "rejected",
      "expired",
      "sold out",
      "sold_out",
      "unavailable",
      "inactive",
    ]);

    listings.forEach((listing) => {
      const isAvailable =
        listing.is_active &&
        Number(listing.qty) > 0 &&
        !unavailableStatuses.has(listing.status);

      if (isAvailable) {
        uniqueListings.set(listing.id, listing);
      }
    });

    return [...uniqueListings.values()];
  }, [listings]);

  const categories = useMemo(() => {
    const dynamicCategories = [
      ...new Set(
        availableListings
          .map((listing) => listing.category)
          .filter(Boolean)
      ),
    ];
    return ["All fish", ...dynamicCategories];
  }, [availableListings]);

  const filteredListings = useMemo(() => {
    const searchLower = query.trim().toLowerCase();

    return availableListings.filter((listing) => {
      const searchableText = [
        listing.species,
        listing.fish_name,
        listing.grade,
        listing.size,
        listing.supplier,
        listing.location,
        listing.category,
        listing.water_type,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesText = !searchLower || searchableText.includes(searchLower);
      const matchesCategory =
        category === "All fish" ||
        listing.category.toLowerCase() === category.toLowerCase();

      return matchesText && matchesCategory;
    });
  }, [availableListings, query, category]);

  const selectedSpeciesListings = useMemo(() => {
    if (!selectedSpecies) return [];
    return filteredListings.filter(
      (listing) =>
        listing.species.toLowerCase() === selectedSpecies.toLowerCase()
    );
  }, [filteredListings, selectedSpecies]);

  const otherListings = useMemo(() => {
    if (!selectedSpecies) return filteredListings;
    return filteredListings.filter(
      (listing) =>
        listing.species.toLowerCase() !== selectedSpecies.toLowerCase()
    );
  }, [filteredListings, selectedSpecies]);

  const safeCart = Array.isArray(cart) ? cart : [];
  const cartCount = safeCart.reduce(
    (total, item) => total + (Number(item?.quantity) || 0),
    0
  );

  const renderListings = (items) => (
    <div className="marketplace-grid">
      {items.map((listing) => (
        <MarketplaceFishCard
          key={listing.id}
          listing={listing}
          onAddToCart={onAddToCart}
          cartQuantity={
            safeCart.find((item) => item.listingId === listing.id)?.quantity || 0
          }
        />
      ))}
    </div>
  );

  return (
    <main className="marketplace-page">
      <section className="marketplace-hero">
        <div className="container-xl marketplace-hero-content">
          <h1>Shop Now</h1>
          <p>Order fish directly from current freshwater listings across Uttarakhand.</p>
          <Link to="/cart">
            <ShoppingCart size={16} /> View basket{" "}
            {cartCount ? `(${cartCount} kg)` : ""}
          </Link>
        </div>
      </section>

      <section className="container-xl marketplace-content">
        <header className="marketplace-toolbar">
          <div>
            <span className="dept-section-kicker">CURRENT FARMER LISTINGS</span>
            <h2>
              {selectedSpecies
                ? `All fish · ${filteredListings.length} available listings`
                : `${filteredListings.length} available ${
                    filteredListings.length === 1 ? "listing" : "listings"
                  }`}
            </h2>
            <p>
              {selectedSpecies
                ? `${selectedSpecies} listings appear first, followed by other available fish.`
                : "Listings show each fish grade, supplying source and current quantity."}
            </p>
          </div>

          <label className="marketplace-search">
            <Search size={16} />
            <span className="visually-hidden">Search available fish</span>
            <input
              type="search"
              placeholder="Search fish, grade or source"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </header>

        <div className="marketplace-categories" aria-label="Filter fish category">
          {categories.map((item) => (
            <button
              className={category === item ? "active" : ""}
              type="button"
              key={item}
              onClick={() => setCategory(item)}
            >
              <Fish size={14} /> {item}
            </button>
          ))}
        </div>

        {loading && (
          <div className="marketplace-empty">
            <Fish size={28} />
            <h3>Loading fish listings...</h3>
            <p>Fetching latest available fish stock.</p>
          </div>
        )}

        {!loading && error && (
          <div className="marketplace-empty">
            <Fish size={28} />
            <h3>Unable to load fish listings</h3>
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-primary mt-2"
              onClick={fetchListings}
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && !filteredListings.length && (
          <div className="marketplace-empty">
            <Fish size={28} />
            <h3>No matching fish listings</h3>
            <p>Try another search or check back when more fish are listed.</p>
          </div>
        )}

        {!loading && !error && selectedSpecies && selectedSpeciesListings.length > 0 && (
          <section className="marketplace-listing-section">
            <h2>{selectedSpecies} listings</h2>
            {renderListings(selectedSpeciesListings)}
          </section>
        )}

        {!loading && !error && selectedSpecies && selectedSpeciesListings.length === 0 && (
          <section className="marketplace-listing-section">
            <h2>{selectedSpecies} listings</h2>
            <p className="marketplace-listing-note">
              There are no current listings for {selectedSpecies}.
            </p>
          </section>
        )}

        {!loading && !error && otherListings.length > 0 && (
          <section className="marketplace-listing-section">
            {selectedSpecies && <h2>More fish in All fish</h2>}
            {renderListings(otherListings)}
          </section>
        )}
      </section>
    </main>
  );
}

export default Shop;