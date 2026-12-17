import React from "react";
import { FaSearch, FaTimes } from "react-icons/fa";
import "./AdminTableToolbar.css";

const AdminTableToolbar = ({
  title,
  searchTerm,
  onSearchChange,
  searchPlaceholder = "Search records...",
  filterValue,
  onFilterChange,
  filterLabel = "Filter",
  filterOptions = [],
  resultCount,
  totalCount,
  actionLabel,
  onAction,
  secondaryActions,
  showCount = true,
}) => {
  const hasFilter = filterOptions.length > 0;
  const hasActiveControls =
    Boolean(searchTerm) || (hasFilter && Boolean(filterValue));

  return (
    <div className="admin-table-toolbar">
      <div className="admin-table-toolbar-heading">
        <h1 className="page-title">{title}</h1>
        {showCount && (
          <span className="admin-table-result-count" aria-live="polite">
            Showing <strong>{resultCount}</strong> of <strong>{totalCount}</strong>
          </span>
        )}
      </div>

      <div className="admin-table-toolbar-fields">
        <label className="admin-search-field">
          <span className="visually-hidden">Search records</span>
          <FaSearch aria-hidden="true" />
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
          />
          {searchTerm && (
            <button
              type="button"
              className="admin-search-clear"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
            >
              <FaTimes aria-hidden="true" />
            </button>
          )}
        </label>

        {hasFilter && (
          <label className="admin-filter-field">
            <span>{filterLabel}</span>
            <select
              value={filterValue}
              onChange={(event) => onFilterChange(event.target.value)}
            >
              <option value="">All</option>
              {filterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {hasActiveControls && (
          <button
            type="button"
            className="admin-toolbar-clear"
            onClick={() => {
              onSearchChange("");
              if (hasFilter) onFilterChange("");
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {actionLabel && (
        <button type="button" className="btn btn-primary admin-toolbar-action" onClick={onAction}>
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          {actionLabel}
        </button>
      )}

      {secondaryActions && (
        <div className="admin-toolbar-secondary-actions">
          {secondaryActions}
        </div>
      )}
    </div>
  );
};

export default AdminTableToolbar;
