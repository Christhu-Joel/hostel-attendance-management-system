import React from 'react';

const STATUS_BADGE_MAP = {
  ACTIVE: 'success',
  INACTIVE: 'secondary',
  AVAILABLE: 'success',
  FULL: 'warning',
  MAINTENANCE: 'danger',
  PRESENT: 'success',
  ABSENT: 'danger',
  ARCHIVED: 'secondary'
};

export default function StatusBadge({ status }) {
  const key = String(status || '').toUpperCase();
  const variant = STATUS_BADGE_MAP[key] || 'secondary';
  return (
    <span className={`badge text-bg-${variant} px-2 py-1 fw-semibold`}>
      {key || '-'}
    </span>
  );
}
