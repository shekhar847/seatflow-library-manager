import { useState } from "react";
import { Icon } from "./Icons";
import { downloadCSV, formatCurrency } from "../api";

export function FinanceTab({ payments, expenses, bookings, onAddExpense, onDeleteExpense, isStaff }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("ELECTRICITY");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [submitting, setSubmitting] = useState(false);
  const [todayStr] = useState(() => new Date().toISOString().slice(0, 10));

  const totalCollected = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const netProfit = totalCollected - totalExpenses;

  const todayPayments = payments.filter((p) => (p.paidAt || "").startsWith(todayStr));
  const todayCash = todayPayments.filter((p) => p.paymentMode === "CASH").reduce((s, p) => s + (p.amount || 0), 0);
  const todayUpi = todayPayments.filter((p) => p.paymentMode !== "CASH").reduce((s, p) => s + (p.amount || 0), 0);

  const filteredPayments = modeFilter === "ALL" ? payments : payments.filter((p) => p.paymentMode === modeFilter);

  const handleSubmitExpense = async (e) => {
    e.preventDefault();
    if (!title.trim() || !amount || submitting) return;
    setSubmitting(true);
    try {
      await onAddExpense({ title, category, amount: Number(amount), paymentMode });
      setTitle("");
      setAmount("");
    } finally {
      setSubmitting(false);
    }
  };

  const exportPaymentsCSV = () => {
    downloadCSV(
      `seatflow-payments-${todayStr}.csv`,
      ["Receipt No", "Student", "Phone", "Seat #", "Shift", "Amount", "Mode", "Type", "Paid At", "Recorded By"],
      filteredPayments.map((p) => [
        p.receiptNo,
        p.studentName,
        p.phone,
        p.seatNumber,
        p.shift,
        p.amount,
        p.paymentMode,
        p.paymentType,
        p.paidAt,
        p.recordedBy,
      ])
    );
  };

  const exportBookingsCSV = () => {
    downloadCSV(
      `seatflow-students-${todayStr}.csv`,
      ["Seat #", "Shift", "Student Name", "Phone", "Fee Amount", "Paid Amount", "Fee Paid", "Mode", "Expiry Date", "Checkin Token"],
      bookings.map((b) => [
        b.seatNumber,
        b.shift,
        b.studentName,
        b.phone,
        b.feeAmount,
        b.paidAmount ?? 0,
        b.feePaid ? "PAID" : "PENDING",
        b.paymentMode,
        b.expiryDate,
        b.checkinToken,
      ])
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <section className="sf-kpi-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", marginBottom: 0 }}>
        <div className="sf-kpi-card sf-kpi-blue">
          <div className="sf-kpi-top">
            <span className="sf-kpi-label">Total Revenue</span>
            <span className="sf-kpi-icon"><Icon name="Wallet" /></span>
          </div>
          <div className="sf-kpi-value">{formatCurrency(totalCollected)}</div>
        </div>
        <div className="sf-kpi-card sf-kpi-orange">
          <div className="sf-kpi-top">
            <span className="sf-kpi-label">Total Expenses</span>
            <span className="sf-kpi-icon"><Icon name="Alert" /></span>
          </div>
          <div className="sf-kpi-value">{formatCurrency(totalExpenses)}</div>
        </div>
        <div className="sf-kpi-card sf-kpi-emerald">
          <div className="sf-kpi-top">
            <span className="sf-kpi-label">Net Profit</span>
            <span className="sf-kpi-icon"><Icon name="CheckCircle" /></span>
          </div>
          <div className="sf-kpi-value" style={{ color: netProfit >= 0 ? "var(--emerald)" : "var(--rose)" }}>
            {formatCurrency(netProfit)}
          </div>
        </div>
        <div className="sf-kpi-card sf-kpi-amber">
          <div className="sf-kpi-top">
            <span className="sf-kpi-label">Today Cash Handover</span>
            <span className="sf-kpi-icon"><Icon name="Wallet" /></span>
          </div>
          <div className="sf-kpi-value">{formatCurrency(todayCash)}</div>
        </div>
        <div className="sf-kpi-card sf-kpi-blue">
          <div className="sf-kpi-top">
            <span className="sf-kpi-label">Today UPI / Online</span>
            <span className="sf-kpi-icon"><Icon name="Qr" /></span>
          </div>
          <div className="sf-kpi-value">{formatCurrency(todayUpi)}</div>
        </div>
      </section>

      <div className="sf-workspace">
        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Payment Ledger &amp; Receipts</h2>
              <p className="sf-card-subtitle">Complete history of every booking, fee settlement, and renewal</p>
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <select className="sf-select" style={{ minWidth: "120px" }} value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
                <option value="ALL">All Modes</option>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="ONLINE">Online</option>
              </select>
              <button type="button" onClick={exportPaymentsCSV} className="sf-btn sf-btn-secondary sf-btn-sm">
                <Icon name="Download" />
                <span>Ledger CSV</span>
              </button>
              <button type="button" onClick={exportBookingsCSV} className="sf-btn sf-btn-secondary sf-btn-sm">
                <Icon name="Download" />
                <span>Students Excel</span>
              </button>
            </div>
          </div>

          <div className="sf-table-wrap">
            {filteredPayments.length === 0 ? (
              <div style={{ padding: "32px", textAlign: "center", color: "#64748b" }}>No payment records yet.</div>
            ) : (
              <table className="sf-table">
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Student</th>
                    <th>Seat</th>
                    <th>Type</th>
                    <th>Mode</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.receiptNo}</strong><div style={{ fontSize: "11px", color: "#64748b" }}>{(p.paidAt || "").replace("T", " ").slice(0, 16)}</div></td>
                      <td>{p.studentName}<div style={{ fontSize: "11px", color: "#64748b" }}>{p.phone}</div></td>
                      <td>#{String(p.seatNumber).padStart(2, "0")} ({p.shift})</td>
                      <td><span className="sf-badge sf-badge-brand">{p.paymentType}</span></td>
                      <td><span className="sf-badge sf-badge-paid">{p.paymentMode}</span></td>
                      <td><strong>{formatCurrency(p.amount)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Expense Tracker</h2>
              <p className="sf-card-subtitle">Track rent, electricity, Wi-Fi, and maintenance expenses</p>
            </div>
          </div>
          <div className="sf-inspector-body">
            <form onSubmit={handleSubmitExpense} className="sf-form" style={{ marginBottom: "18px" }}>
              <input className="sf-input" placeholder="Expense Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <select className="sf-select" style={{ minWidth: 0 }} value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="RENT">Rent</option>
                  <option value="ELECTRICITY">Electricity</option>
                  <option value="WIFI">Wi-Fi / Internet</option>
                  <option value="MAINTENANCE">Maintenance</option>
                  <option value="STAFF">Staff Salary</option>
                  <option value="OTHER">Other</option>
                </select>
                <select className="sf-select" style={{ minWidth: 0 }} value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="ONLINE">Online</option>
                </select>
              </div>
              <input className="sf-input" type="number" min="1" placeholder="Amount (₹)" value={amount} onChange={(e) => setAmount(e.target.value)} required />
              <button type="submit" className="sf-btn sf-btn-primary" disabled={submitting}>
                {submitting ? "Adding..." : "Add Expense"}
              </button>
            </form>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "340px", overflowY: "auto" }}>
              {expenses.map((exp) => (
                <div key={exp.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", background: "var(--bg-subtle)", borderRadius: "10px", border: "1px solid var(--border-subtle)" }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "13.5px" }}>{exp.title}</div>
                    <div style={{ fontSize: "11.5px", color: "#64748b" }}>{exp.category} • {exp.expenseDate} • {exp.paymentMode}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <strong style={{ color: "var(--rose)" }}>-{formatCurrency(exp.amount)}</strong>
                    {!isStaff && (
                      <button type="button" onClick={() => onDeleteExpense(exp.id)} className="sf-btn sf-btn-danger sf-btn-sm" style={{ padding: "4px 7px" }}>
                        ×
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {expenses.length === 0 && (
                <div style={{ textAlign: "center", color: "#64748b", fontSize: "13px", padding: "16px" }}>No expenses recorded yet.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
