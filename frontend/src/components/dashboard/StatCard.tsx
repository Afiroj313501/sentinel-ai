import type { ReactNode } from "react";

export default function StatCard({
  label,
  value,
  footer,
}: {
  label: string;
  value: ReactNode;
  footer: ReactNode;
}) {
  return (
    <article className="card stat">
      <div className="stat-head">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-bottom">{footer}</div>
    </article>
  );
}
