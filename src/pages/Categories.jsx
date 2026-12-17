import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { categories as staticCategories } from "../data/products.js";
import { getFishImage } from "../data/fishImages.js";

const FISH_LISTINGS_API_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/api/fish-listings/";

const FISH_MEDIA_BASE_URL =
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/media/fish_listings/";

function slugify(value) {
  return String(value || "fish")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function resolveFishImage(fishImage, speciesName, fallbackStaticImage) {
  if (typeof fishImage === "string" && fishImage.trim()) {
    const trimmed = fishImage.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    const cleaned = trimmed
      .replace(/^\/?media\/fish_listings\//i, "")
      .replace(/^\/?fish_listings\//i, "")
      .replace(/^\/+/, "");
    return `${FISH_MEDIA_BASE_URL}${cleaned}`;
  }

  const fishMeta = getFishImage(speciesName);
  return fishMeta?.image || fallbackStaticImage || "";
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

function normalizeApiListing(raw, index) {
  const species = String(raw.fish_name ?? raw.species ?? "Unnamed Fish").trim();
  const waterType = String(raw.water_type ?? raw.category ?? "freshwater").trim();
  const gradeLabel = raw.grade ? `Grade ${raw.grade}` : "";
  const stageOrGrade = gradeLabel || raw.fish_type || raw.size || "";
  const qty = Number(raw.available_quantity_kg ?? raw.qty ?? 0) || 0;
  const pricePerKg = Number(raw.price_per_kg ?? raw.price ?? 0) || 0;
  const status = String(raw.status ?? "available").toLowerCase();
  const isActive = raw.is_active !== undefined ? Boolean(raw.is_active) : true;

  return {
    ...raw,
    id: raw.id ?? index + 1,
    species,
    fish_name: species,
    water_type: waterType,
    grade: raw.grade ?? "",
    size: stageOrGrade,
    qty,
    available_quantity_kg: raw.available_quantity_kg ?? qty.toFixed(2),
    price_per_kg: raw.price_per_kg ?? pricePerKg.toFixed(2),
    fish_image: raw.fish_image ?? raw.image ?? null,
    status,
    is_active: isActive,
  };
}

function Categories() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("");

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
            `Unable to fetch fish listings (${response.status})`
        );
      }

      const rawItems = extractRawListings(responseData);
      setListings(rawItems.map(normalizeApiListing));
    } catch (err) {
      console.error("Categories Fetch Fish Listings Error:", err);
      setError(err.message || "Unable to load fish species.");
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  const availableListings = useMemo(() => {
    const unavailableStatuses = new Set([
      "rejected",
      "expired",
      "sold out",
      "sold_out",
      "unavailable",
      "inactive",
    ]);

    return listings.filter(
      (listing) =>
        listing.is_active &&
        Number(listing.qty) > 0 &&
        !unavailableStatuses.has(listing.status)
    );
  }, [listings]);

  const speciesCategories = useMemo(() => {
    const staticMap = new Map(
      (Array.isArray(staticCategories) ? staticCategories : []).map((cat) => [
        String(cat.name || "").toLowerCase(),
        cat,
      ])
    );

    const grouped = new Map();

    listings.forEach((listing) => {
      const key = listing.species.toLowerCase();
      const matchedStatic = staticMap.get(key);
      const fishMeta = getFishImage(listing.species);
      const resolvedImg = resolveFishImage(
        listing.fish_image,
        listing.species,
        matchedStatic?.image
      );

      if (!grouped.has(key)) {
        grouped.set(key, {
          slug: matchedStatic?.slug || slugify(listing.species),
          name: listing.species,
          waterType: listing.water_type || "freshwater",
          image: resolvedImg,
          description:
            matchedStatic?.description ||
            `${listing.species} available in ${listing.water_type || "freshwater"} listings across Uttarakhand.`,
          scientificName:
            fishMeta?.scientificName || matchedStatic?.scientificName || "",
          note: fishMeta?.note || matchedStatic?.note || "",
          credit: fishMeta?.credit || matchedStatic?.credit || "FisheriesMIS",
          listingCount: 0,
        });
      }

      const entry = grouped.get(key);
      if (resolvedImg && (!entry.image || listing.fish_image)) {
        entry.image = resolvedImg;
      }
      entry.listingCount += 1;
    });

    return [...grouped.values()].map((item) => ({
      ...item,
      count: `${item.listingCount} ${item.listingCount === 1 ? "listing" : "listings"}`,
    }));
  }, [listings]);

  const selectedCategory = useMemo(
    () => speciesCategories.find((category) => category.slug === selectedSlug) || null,
    [speciesCategories, selectedSlug]
  );

  const selectedFish = useMemo(() => {
    if (!selectedCategory) return null;
    const meta = getFishImage(selectedCategory.name);
    return {
      scientificName:
        meta?.scientificName || selectedCategory.scientificName || "Not specified",
      note: meta?.note || selectedCategory.note || "",
      credit: meta?.credit || selectedCategory.credit || "FisheriesMIS",
    };
  }, [selectedCategory]);

  const stageStock = useMemo(() => {
    if (!selectedCategory) return [];

    return availableListings
      .filter(
        (listing) =>
          listing.species.toLowerCase() === selectedCategory.name.toLowerCase()
      )
      .reduce((stages, listing) => {
        if (!listing.size) return stages;
        const current = stages.find((stage) => stage.size === listing.size);
        if (current) {
          current.quantity += Number(listing.qty || 0);
        } else {
          stages.push({
            size: listing.size,
            quantity: Number(listing.qty || 0),
          });
        }
        return stages;
      }, []);
  }, [availableListings, selectedCategory]);

  const openSpecies = (slug) => {
    setSelectedSlug(slug);
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  };

  const showAllSpecies = () => {
    setSelectedSlug("");
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  };

  return (
    <div className="categories-page">
      {selectedCategory ? (
        <section className="species-detail-hero" aria-live="polite">
          <div className="species-detail-image">
            <img
              src={selectedCategory.image}
              alt={selectedCategory.name}
              onError={(e) => {
                const fallback = getFishImage(selectedCategory.name)?.image;
                if (fallback && e.currentTarget.src !== fallback) {
                  e.currentTarget.src = fallback;
                }
              }}
            />
            <span>{(selectedCategory.waterType || "FRESHWATER").toUpperCase()} SPECIES</span>
          </div>
          <div className="species-detail-copy">
            <button
              type="button"
              className="species-back-link"
              onClick={showAllSpecies}
            >
              <i className="bi bi-arrow-left" /> All fish species
            </button>
            <span className="eyebrow">SPECIES PROFILE · UTTARAKHAND</span>
            <h1>{selectedCategory.name}</h1>
            <p>{selectedCategory.description}</p>
            {selectedFish?.note && (
              <p className="species-fish-note">{selectedFish.note}</p>
            )}
            {selectedFish?.scientificName && (
              <div className="species-scientific-name">
                Scientific name <em>{selectedFish.scientificName}</em>
              </div>
            )}
            {selectedFish?.credit && (
              <div className="species-source-credit">
                <span>
                  <i className="bi bi-person-fill" /> Credit: {selectedFish.credit}
                </span>
              </div>
            )}
            <h2>Available grades & stock</h2>
            {stageStock.length ? (
              <div className="species-stage-list">
                {stageStock.map(({ size, quantity }) => (
                  <div key={size}>
                    <strong>{size}</strong>
                    <span>{quantity.toLocaleString("en-IN")} kg listed</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="species-no-stock">
                There are no current listings for this species.
              </p>
            )}
            <Link
              className="species-shop-link"
              to={`/shop?species=${encodeURIComponent(selectedCategory.name)}`}
            >
              Browse {selectedCategory.name} listings
              <i className="bi bi-arrow-up-right" />
            </Link>
          </div>
        </section>
      ) : (
        <div className="page-banner category-page-banner">
          <div className="container-xl">
            <span className="eyebrow eyebrow-light">FRESHWATER FISH SPECIES</span>
            <h1>Explore fish and life stages</h1>
            <p>
              Browse the fish species, grades and stock currently available from
              fish listings.
            </p>
          </div>
        </div>
      )}

      <section className="container-xl section-space">
        {loading && (
          <p className="text-center py-4">Loading fish species...</p>
        )}

        {!loading && error && (
          <div className="text-center py-4">
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={fetchListings}
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="row g-4 category-page-grid">
            {speciesCategories.map((category, index) => {
              const availableSizes = [
                ...new Set(
                  availableListings
                    .filter(
                      (listing) =>
                        listing.species.toLowerCase() ===
                        category.name.toLowerCase()
                    )
                    .map((listing) => listing.size)
                    .filter(Boolean)
                ),
              ];

              return (
                <div className="col-12 col-md-6" key={category.slug}>
                  <button
                    className="category-feature-card"
                    type="button"
                    aria-pressed={selectedSlug === category.slug}
                    onClick={() => openSpecies(category.slug)}
                  >
                    <img
                      src={category.image}
                      alt={category.name}
                      onError={(e) => {
                        const fallback = getFishImage(category.name)?.image;
                        if (fallback && e.currentTarget.src !== fallback) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                    />
                    <div className="category-feature-copy">
                      <span>
                        {String(index + 1).padStart(2, "0")} · {category.count}
                      </span>
                      <h2>{category.name}</h2>
                      <p>{category.description}</p>
                      <div className="category-life-stages">
                        {availableSizes.map((size) => (
                          <span key={size}>{size}</span>
                        ))}
                      </div>
                      <strong>
                        View species details{" "}
                        <i className="bi bi-arrow-up-right ms-2" />
                      </strong>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default Categories;