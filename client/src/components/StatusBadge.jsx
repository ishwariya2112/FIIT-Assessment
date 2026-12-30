const STATUS_STYLES = {
  READY: 'bg-[#2F2D7D]/10 text-[#2F2D7D] border-[#2F2D7D]/20',
  NOT_STARTED: 'bg-slate-100 text-[#667085] border-slate-200',
  IN_PROGRESS: 'bg-amber-50 text-[#B7791F] border-amber-200',
  SUBMITTED: 'bg-[#2F2D7D]/10 text-[#2F2D7D] border-[#2F2D7D]/20',
  CLEARED: 'bg-emerald-50 text-[#0F8A63] border-emerald-200',
  NOT_CLEARED: 'bg-orange-50 text-[#B7791F] border-orange-200',
  DISQUALIFIED: 'bg-red-50 text-[#C62828] border-red-200',
  EXPIRED: 'bg-slate-100 text-[#667085] border-slate-200',
  LOCKED: 'bg-slate-100 text-[#667085] border-slate-200',
  ACTIVE: 'bg-emerald-50 text-[#0F8A63] border-emerald-200',
  INACTIVE: 'bg-red-50 text-[#C62828] border-red-200',
  PENDING_APPROVAL: 'bg-amber-50 text-[#B7791F] border-amber-200',
  PUBLISHED: 'bg-emerald-50 text-[#0F8A63] border-emerald-200',
  DRAFT: 'bg-slate-100 text-[#667085] border-slate-200',
  ARCHIVED: 'bg-slate-100 text-[#667085] border-slate-200',
};

const STATUS_LABELS = {
  READY: 'Ready',
  NOT_STARTED: 'Not Started',
  IN_PROGRESS: 'In Progress',
  SUBMITTED: 'Submitted',
  CLEARED: 'Assessment Cleared',
  NOT_CLEARED: 'Not Cleared',
  DISQUALIFIED: 'Disqualified – Attempt Locked',
  EXPIRED: 'Expired',
  LOCKED: 'Locked',
};

export function StatusBadge({ status }) {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-[#667085] border-slate-200';
  const label = STATUS_LABELS[status] || status;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {label}
    </span>
  );
}
