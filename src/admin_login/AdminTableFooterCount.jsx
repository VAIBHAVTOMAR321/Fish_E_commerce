import React from "react";

const AdminTableFooterCount = ({ resultCount, totalCount, loading = false }) => {
  if (loading) return null;

  return (
    <div className="admin-table-footer-count">
      <span className="admin-table-result-count" aria-live="polite">
        Showing <strong>{resultCount}</strong> of <strong>{totalCount}</strong>
      </span>
    </div>
  );
};

export default AdminTableFooterCount;
