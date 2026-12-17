import React from "react";
import Modal from "./Modal";

export default function DetailsModal({
  title,
  details,
  onClose,
  className = "fish-listing-modal",
}) {
  return (
    <Modal title={title} onClose={onClose} className={className}>
      <div className="row g-3">
        {details.map(({ label, value }) => (
          <div className="col-md-6" key={label}>
            <strong>{label}:</strong>
            <div>{value ?? "-"}</div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
