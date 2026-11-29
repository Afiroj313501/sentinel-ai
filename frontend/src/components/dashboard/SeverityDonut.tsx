import { SEVERITY_ORDER } from "../../types/finding";
import type { Severity, SeverityCounts } from "../../types/finding";

const COLORS: Record<Severity, string> = {
  critical: "var(--red)",
  high: "var(--red)",
  medium: "var(--amber)",
  low: "var(--accent)",
  info: "var(--muted)",
};

export default function SeverityDonut({ counts }: { counts: SeverityCounts }) {
  const total = SEVERITY_ORDER.reduce((sum, severity) => sum + counts[severity], 0);

  return (
    <div className="sev-breakdown" role="region" aria-label={`${total} findings`}>
      <div className="sev-total">
        <strong>{total}</strong>
        <span>Total findings</span>
      </div>
      <div className="sev-list">
        {SEVERITY_ORDER.map((severity) => {
          const count = counts[severity];
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <div key={severity} className="sev-row">
              <div className="sev-row-head">
                <span className="sev-name">{severity}</span>
                <span className="sev-count">{count}</span>
              </div>
              <div className="sev-track" aria-hidden="true">
                <div
                  className="sev-fill"
                  style={{
                    width: `${pct}%`,
                    background: COLORS[severity],
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
