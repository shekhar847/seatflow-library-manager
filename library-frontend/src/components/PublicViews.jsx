import { useEffect, useState } from "react";
import { apiFetch, formatCurrency } from "../api";
import { Icon } from "./Icons";
import { QrImage } from "./QrImage";

export function StudentPortalView({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch(`/public/portal/${encodeURIComponent(token)}`)
      .then(setData)
      .catch(() => setError("Invalid or expired student digital pass token."));
  }, [token]);

  if (error) {
    return (
      <div className="sf-login-page">
        <div className="sf-login-card" style={{ textAlign: "center" }}>
          <h2 style={{ marginTop: 0 }}>Digital Pass Not Found</h2>
          <p style={{ color: "#64748b" }}>{error}</p>
          <a href="/" className="sf-btn sf-btn-primary" style={{ textDecoration: "none" }}>Back to Home</a>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="sf-login-page">
        <div className="sf-login-card" style={{ textAlign: "center" }}>Loading Student Pass...</div>
      </div>
    );
  }

  const { booking, branch, receipts } = data;

  return (
    <div className="sf-login-page">
      <div className="sf-login-card" style={{ maxWidth: "480px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div className="sf-logo"><Icon name="Logo" /></div>
            <div>
              <div style={{ fontWeight: 800, fontSize: "16px" }}>{branch?.name || "SeatFlow Library"}</div>
              <div style={{ fontSize: "12px", color: "#64748b" }}>Student Digital ID Card</div>
            </div>
          </div>
          <span className={`sf-badge ${booking.feePaid ? "sf-badge-paid" : "sf-badge-pending"}`}>
            {booking.feePaid ? "Active & Paid" : "Fee Due"}
          </span>
        </div>

        <div className="sf-student-hero">
          <div className="sf-avatar">{booking.studentName?.slice(0, 2).toUpperCase()}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: "17px" }}>{booking.studentName}</div>
            <div style={{ fontSize: "13px", color: "#64748b" }}>Seat #{String(booking.seatNumber).padStart(2, "0")} • {booking.shift?.replace("_", " ")}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "11px", color: "#64748b" }}>Valid Till</div>
            <div style={{ fontWeight: 700, fontSize: "13.5px" }}>{booking.expiryDate}</div>
          </div>
        </div>

        <div style={{ textAlign: "center", margin: "16px 0", padding: "14px", background: "var(--bg-subtle)", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
          <QrImage value={booking.checkinToken} size={150} alt="Gate Check-in QR" />
          <div style={{ marginTop: "6px", fontWeight: 700, fontSize: "13px" }}>Token: {booking.checkinToken}</div>
          <div style={{ fontSize: "12px", color: "#64748b" }}>Scan at the library gate for daily attendance</div>
        </div>

        {branch?.wifiSsid && (
          <div style={{ padding: "12px", borderRadius: "10px", background: "var(--brand-soft)", border: "1px solid var(--brand-border)", marginBottom: "14px", fontSize: "13px" }}>
            <strong>Free Study Wi-Fi:</strong> {branch.wifiSsid} &nbsp;|&nbsp; <strong>Password:</strong> <code>{branch.wifiPassword}</code>
          </div>
        )}

        {branch?.noticeMessage && (
          <div style={{ padding: "12px", borderRadius: "10px", background: "var(--amber-soft)", border: "1px solid var(--amber-border)", marginBottom: "14px", fontSize: "13px", color: "var(--amber)" }}>
            <strong>Notice Board:</strong> {branch.noticeMessage}
          </div>
        )}

        <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "8px" }}>Payment Receipts ({receipts?.length || 0})</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {(receipts || []).map((r) => (
            <div key={r.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", padding: "8px 10px", background: "var(--bg-subtle)", borderRadius: "8px", border: "1px solid var(--border-subtle)" }}>
              <span>{r.receiptNo} • {r.paymentType}</span>
              <strong>{formatCurrency(r.amount)} ({r.paymentMode})</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PublicInquiryView({ branchId }) {
  const [info, setInfo] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [shift, setShift] = useState("MORNING");
  const [notes, setNotes] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    apiFetch(`/public/library/${branchId}`).then((d) => {
      setInfo(d);
      if (d?.shifts?.length) setShift(d.shifts[0].code);
    }).catch(() => {});
  }, [branchId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await apiFetch("/public/inquiry", {
      method: "POST",
      body: JSON.stringify({
        branchId: Number(branchId),
        studentName: name,
        phone,
        preferredShift: shift,
        notes,
      }),
    });
    setSubmitted(true);
    setName("");
    setPhone("");
    setNotes("");
  };

  if (!info) {
    return <div className="sf-login-page"><div className="sf-login-card">Loading Library Info...</div></div>;
  }

  return (
    <div className="sf-login-page">
      <div className="sf-login-card" style={{ maxWidth: "560px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "14px" }}>
          <div className="sf-logo"><Icon name="Logo" /></div>
          <div>
            <h1 style={{ margin: 0, fontSize: "20px" }}>{info.branchName}</h1>
            <p style={{ margin: 0, fontSize: "13px", color: "#64748b" }}>{info.address || "Self-Study Reading Library"}</p>
          </div>
        </div>

        {info.noticeMessage && (
          <div style={{ padding: "10px 12px", background: "var(--brand-soft)", border: "1px solid var(--brand-border)", borderRadius: "10px", fontSize: "13px", marginBottom: "16px", color: "var(--text-primary)" }}>
            {info.noticeMessage}
          </div>
        )}

        <div style={{ fontWeight: 700, fontSize: "13.5px", marginBottom: "8px" }}>Live Seat Availability</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px", marginBottom: "18px" }}>
          {info.shifts.map((s) => (
            <div key={s.code} style={{ padding: "12px", borderRadius: "12px", border: "1px solid var(--border-subtle)", background: "var(--bg-subtle)" }}>
              <div style={{ fontWeight: 700, fontSize: "14px" }}>{s.label}</div>
              <div style={{ fontSize: "11.5px", color: "#64748b" }}>{s.timing}</div>
              <div style={{ marginTop: "6px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 800, color: "var(--brand)" }}>{formatCurrency(s.fee)}/mo</span>
                <span className={`sf-badge ${s.availableSeats > 0 ? "sf-badge-paid" : "sf-badge-danger"}`}>
                  {s.availableSeats} left
                </span>
              </div>
            </div>
          ))}
        </div>

        <h3 style={{ margin: "0 0 10px", fontSize: "15.5px" }}>Book Seat / Demo Inquiry</h3>
        {submitted ? (
          <div style={{ padding: "14px", borderRadius: "10px", background: "#ecfdf5", border: "1px solid #a7f3d0", color: "#065f46", fontWeight: 600 }}>
            Your inquiry has been submitted! The library manager will contact you shortly.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="sf-form">
            <input className="sf-input" placeholder="Your Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <input className="sf-input" type="tel" placeholder="10-digit WhatsApp Number" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            <select className="sf-select" style={{ width: "100%" }} value={shift} onChange={(e) => setShift(e.target.value)}>
              {info.shifts.map((s) => (
                <option key={s.code} value={s.code}>{s.label} ({s.timing}) — {formatCurrency(s.fee)}</option>
              ))}
            </select>
            <input className="sf-input" placeholder="Any preference (AC / Cabin / Trial date)" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <button type="submit" className="sf-btn sf-btn-primary">Submit Seat Inquiry</button>
          </form>
        )}
      </div>
    </div>
  );
}
