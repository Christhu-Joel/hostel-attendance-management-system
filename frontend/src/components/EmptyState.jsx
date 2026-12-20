import React from 'react';

export default function EmptyState({ icon = 'bi-inbox', title = 'No records found', subtitle = '' }) {
  return (
    <div className="text-center py-5 px-3 text-muted">
      <i className={`bi ${icon} display-5 d-block mb-2 opacity-50`} />
      <h6 className="fw-semibold text-dark mb-1">{title}</h6>
      {subtitle && <p className="small mb-0">{subtitle}</p>}
    </div>
  );
}
