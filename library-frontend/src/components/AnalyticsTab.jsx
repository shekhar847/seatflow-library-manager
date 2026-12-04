import { useState } from "react";
import { Icon } from "./Icons";
import { formatCurrency } from "../api";

export function AnalyticsTab({ branch, shifts, bookings, payments, expenses, onJumpToShift }) {
  const [hoveredSlice, setHoveredSlice] = useState(null);
  const totalSeats = branch?.totalSeats || 30;

  const shiftStats = shifts.map((shift) => {
    const isFull = shift.fullDay || shift.code === "FULL_DAY";
    let occupied = 0;
    for (let i = 1; i <= totalSeats; i++) {
      const taken = bookings.some(
        (b) =>
          b.seatNumber === i &&
          (b.shift === shift.code || b.shift === "FULL_DAY" || isFull)
      );
      if (taken) occupied++;
    }
    const pct = Math.round((occupied / totalSeats) * 100);
    const revenue = bookings
      .filter((b) => b.shift === shift.code && b.feePaid)
      .reduce((s, b) => s + (b.feeAmount || 0), 0);
    return { ...shift, occupied, pct, revenue };
  });

  const totalRev = payments.reduce((s, p) => s + (p.amount || 0), 0);
  const totalExp = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  const cashTotal = payments.filter((p) => p.paymentMode === "CASH").reduce((s, p) => s + (p.amount || 0), 0);
  const upiTotal = payments.filter((p) => p.paymentMode !== "CASH").reduce((s, p) => s + (p.amount || 0), 0);
  const maxBar = Math.max(totalRev, totalExp, 1);

  const upiPct = totalRev > 0 ? Math.round((upiTotal / totalRev) * 100) : 50;
  const cashPct = 100 - upiPct;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const upiDash = (upiPct / 100) * circumference;

  const downloadBackupJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      branch,
      shifts,
      bookings,
      payments,
      expenses,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `seatflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div className="sf-card">
        <div className="sf-card-header">
          <div>
            <h2 className="sf-card-title">Owner Analytics &amp; Backup</h2>
            <p className="sf-card-subtitle">Click any shift bar to jump directly to its seat map</p>
          </div>
          <button type="button" onClick={downloadBackupJSON} className="sf-btn sf-btn-primary sf-btn-sm">
            <Icon name="Download" />
            <span>Download Full Backup (.json)</span>
          </button>
        </div>

        <div className="sf-inspector-body" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "20px" }}>
          <div style={{ padding: "16px", background: "var(--bg-subtle)", borderRadius: "14px", border: "1px solid var(--border-subtle)" }}>
            <h3 style={{ margin: "0 0 10px", fontSize: "14.5px" }}>Shift-wise Occupancy &amp; Revenue</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {shiftStats.map((s) => (
                <div
                  key={s.code}
                  className="sf-chart-row"
                  onClick={() => onJumpToShift?.(s.code)}
                  title={`Click to open ${s.label} shift seat map`}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: 600, marginBottom: "5px" }}>
                    <span>{s.label} ({s.occupied}/{totalSeats} seats)</span>
                    <span>{s.pct}% • {formatCurrency(s.revenue)}</span>
                  </div>
                  <div className="sf-progress-track">
                    <div className="sf-progress-fill" style={{ width: `${s.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: "16px", background: "var(--bg-subtle)", borderRadius: "14px", border: "1px solid var(--border-subtle)" }}>
            <h3 style={{ margin: "0 0 14px", fontSize: "14.5px" }}>Revenue vs Expenses &amp; Mode Split</h3>

            <div style={{ display: "flex", alignItems: "center", gap: "18px", marginBottom: "16px" }}>
              <svg width="116" height="116" viewBox="0 0 116 116">
                <circle cx="58" cy="58" r={radius} fill="none" stroke="#f59e0b" strokeWidth="14"
                  onMouseEnter={() => setHoveredSlice(`Cash: ${formatCurrency(cashTotal)} (${cashPct}%)`)}
                  onMouseLeave={() => setHoveredSlice(null)}
                  style={{ cursor: "pointer" }}
                />
                <circle
                  cx="58"
                  cy="58"
                  r={radius}
                  fill="none"
                  stroke="#f472b6"
                  strokeWidth="14"
                  strokeDasharray={`${upiDash} ${circumference}`}
                  transform="rotate(-90 58 58)"
                  onMouseEnter={() => setHoveredSlice(`UPI/Online: ${formatCurrency(upiTotal)} (${upiPct}%)`)}
                  onMouseLeave={() => setHoveredSlice(null)}
                  style={{ cursor: "pointer", transition: "stroke-dasharray 0.35s ease" }}
                />
                <text x="58" y="55" textAnchor="middle" fontSize="11" fill="var(--text-muted)" fontWeight="600">Total</text>
                <text x="58" y="71" textAnchor="middle" fontSize="13" fill="var(--text-primary)" fontWeight="800">
                  {formatCurrency(totalRev)}
                </text>
              </svg>

              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--brand)", minHeight: "18px" }}>
                  {hoveredSlice || "Hover chart to inspect"}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                  <span>🔵 UPI / Online ({upiPct}%)</span>
                  <strong>{formatCurrency(upiTotal)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px" }}>
                  <span>🟠 Cash ({cashPct}%)</span>
                  <strong>{formatCurrency(cashTotal)}</strong>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", fontWeight: 600, marginBottom: "4px" }}>
                  <span>Collected Revenue</span>
                  <span style={{ color: "#059669" }}>{formatCurrency(totalRev)}</span>
                </div>
                <div className="sf-progress-track">
                  <div style={{ height: "100%", borderRadius: "999px", background: "#10b981", width: `${Math.round((totalRev / maxBar) * 100)}%` }} />
                </div>
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", fontWeight: 600, marginBottom: "4px" }}>
                  <span>Total Expenses</span>
                  <span style={{ color: "#dc2626" }}>{formatCurrency(totalExp)}</span>
                </div>
                <div className="sf-progress-track">
                  <div style={{ height: "100%", borderRadius: "999px", background: "#ef4444", width: `${Math.round((totalExp / maxBar) * 100)}%` }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
