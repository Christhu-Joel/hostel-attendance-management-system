import React from 'react';

export default function StatCard({ title, value, subtitle, icon, color = 'primary' }) {
  return (
    <div className="card stat-card h-100 bg-white">
      <div className="card-body d-flex align-items-center justify-content-between gap-3">
        <div>
          <div className="text-muted small fw-semibold text-uppercase mb-1">{title}</div>
          <div className="fs-3 fw-bold text-dark lh-1 mb-1">{value}</div>
          {subtitle && <div className="small text-muted">{subtitle}</div>}
        </div>
        <div className={`stat-icon-box bg-${color} bg-opacity-10 text-${color}`}>
          <i className={`bi ${icon}`} />
        </div>
      </div>
    </div>
  );
}
