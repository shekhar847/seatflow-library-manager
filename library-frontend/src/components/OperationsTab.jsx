import { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Icon } from "./Icons";
import { QrImage } from "./QrImage";
import { formatCurrency } from "../api";

export function OperationsTab({
  branch,
  shifts,
  bookings,
  archivedBookings,
  waitlist,
  attendance,
  onNotify,
  onCheckIn,
  onRunAutoReminders,
  onReadmitStudent,
  onAddWaitlist,
  onUpdateWaitlistStatus,
  onDeleteWaitlist,
  onConvertWaitlist,
  onSendWhatsApp,
}) {
  const [scanQuery, setScanQuery] = useState("");
  const [scanResult, setScanResult] = useState(null);
  const [scanError, setScanError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const scannerRef = useRef(null);

  const [wName, setWName] = useState("");
  const [wPhone, setWPhone] = useState("");
  const [wShift, setWShift] = useState(shifts[0]?.code || "MORNING");
  const [wNotes, setWNotes] = useState("");

  const [readmitSeatMap, setReadmitSeatMap] = useState({});
  const [broadcastMsg, setBroadcastMsg] = useState(
    branch?.noticeMessage || "Library Holiday / Important Update: Please check notice board."
  );

  const publicUrl = `${window.location.origin}/?public=${branch?.id || 1}`;
  const insideNow = attendance.filter((a) => !a.checkoutTime);

  const triggerCheckIn = useCallback(async (queryText) => {
    setScanError("");
    setScanResult(null);
    try {
      const res = await onCheckIn(queryText);
      setScanResult(res);
      setScanQuery("");
    } catch (err) {
      setScanError(err.message || "Check-in failed");
    }
  }, [onCheckIn]);

  useEffect(() => {
    if (!cameraActive) {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      try {
        const scanner = new Html5Qrcode("sf-qr-reader");
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (!cancelled) {
              setCameraActive(false);
              triggerCheckIn(decodedText);
            }
          },
          () => {}
        );
      } catch {
        if (!cancelled) {
          setScanError("Camera unavailable or permission denied. Use token/phone input instead.");
          setCameraActive(false);
        }
      }
    };
    startCamera();

    return () => {
      cancelled = true;
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [cameraActive, triggerCheckIn]);

  const handleScan = async (e) => {
    e.preventDefault();
    await triggerCheckIn(scanQuery);
  };

  const handleWaitlistSubmit = async (e) => {
    e.preventDefault();
    await onAddWaitlist({
      studentName: wName,
      phone: wPhone,
      preferredShift: wShift,
      notes: wNotes,
    });
    setWName("");
    setWPhone("");
    setWNotes("");
  };

  const reminderTargets = bookings.filter((b) => {
    if (!b.feePaid) return true;
    if (!b.expiryDate) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [y, m, d] = b.expiryDate.split("-").map(Number);
    const days = Math.ceil((new Date(y, m - 1, d) - today) / (1000 * 60 * 60 * 24));
    return days <= 3;
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div className="sf-workspace">
        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Live QR / Gate Attendance Desk</h2>
              <p className="sf-card-subtitle">
                Enter QR token, phone number, or seat #, or use Camera QR Scanner — instant alerts on pending fees!
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <span className="sf-badge sf-badge-paid">Inside Now: {insideNow.length}</span>
              <button
                type="button"
                onClick={() => setCameraActive(!cameraActive)}
                className={`sf-btn sf-btn-sm ${cameraActive ? "sf-btn-danger" : "sf-btn-secondary"}`}
              >
                <Icon name="Camera" />
                <span>{cameraActive ? "Stop Camera" : "Camera Scan"}</span>
              </button>
            </div>
          </div>

          <div className="sf-inspector-body">
            {cameraActive && (
              <div style={{ marginBottom: "14px", padding: "10px", background: "var(--bg-subtle)", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
                <div id="sf-qr-reader" style={{ width: "100%", maxWidth: "360px", margin: "0 auto" }} />
              </div>
            )}

            <form onSubmit={handleScan} style={{ display: "flex", gap: "10px", marginBottom: "10px" }}>
              <input
                className="sf-input"
                placeholder="Scan QR Token / Phone / Seat #..."
                value={scanQuery}
                onChange={(e) => setScanQuery(e.target.value)}
                required
              />
              <button type="submit" className="sf-btn sf-btn-primary">
                <Icon name="Qr" />
                <span>Check-In / Out</span>
              </button>
            </form>

            {bookings.length > 0 && (
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center", marginBottom: "14px" }}>
                <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>Quick Tap Check-in:</span>
                {bookings.slice(0, 5).map((b) => (
                  <button
                    type="button"
                    key={b.id}
                    onClick={() => triggerCheckIn(b.checkinToken || String(b.seatNumber))}
                    className="sf-legend-pill"
                  >
                    #{b.seatNumber} {b.studentName}
                  </button>
                ))}
              </div>
            )}

            {scanError && <div className="sf-error-box">{scanError}</div>}

            {scanResult && (
              <div
                className="sf-animate-in"
                style={{
                  padding: "12px 14px",
                  borderRadius: "12px",
                  marginBottom: "14px",
                  border: `1px solid ${scanResult.feeAlert ? "#fca5a5" : "#a7f3d0"}`,
                  background: scanResult.feeAlert ? "var(--rose-soft)" : "var(--emerald-soft)",
                }}
              >
                <div style={{ fontWeight: 700, fontSize: "14px", color: scanResult.feeAlert ? "var(--rose)" : "var(--emerald)" }}>
                  {scanResult.mode === "CHECKOUT" ? "Checked Out:" : "Checked In:"} {scanResult.booking?.studentName} (Seat #{scanResult.booking?.seatNumber})
                </div>
                {scanResult.feeAlert && (
                  <div style={{ fontSize: "12.5px", color: "#dc2626", fontWeight: 700, marginTop: "4px" }}>
                    ⚠️ ALERT: Fee Pending or Membership Expired ({scanResult.booking?.expiryDate})!
                  </div>
                )}
              </div>
            )}

            <div className="sf-table-wrap">
              {attendance.length === 0 ? (
                <div style={{ padding: "20px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                  No students have checked in today yet.
                </div>
              ) : (
                <table className="sf-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Seat</th>
                      <th>Check-in</th>
                      <th>Check-out</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendance.map((a) => (
                      <tr key={a.id}>
                        <td><strong>{a.studentName}</strong></td>
                        <td>#{String(a.seatNumber).padStart(2, "0")} ({a.shift})</td>
                        <td>{(a.checkinTime || "").slice(11, 16)}</td>
                        <td>{a.checkoutTime ? a.checkoutTime.slice(11, 16) : <span className="sf-badge sf-badge-paid">Inside</span>}</td>
                        <td>
                          {a.feeAlert ? (
                            <span className="sf-badge sf-badge-danger">Fee/Expiry Alert</span>
                          ) : (
                            <span className="sf-badge sf-badge-paid">Clear</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        {/* Public Inquiry QR & Broadcast Notice */}
        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Public Seat Inquiry &amp; Notice</h2>
              <p className="sf-card-subtitle">Gate board QR &amp; Student Broadcast</p>
            </div>
          </div>
          <div className="sf-inspector-body" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ textAlign: "center", padding: "14px", background: "var(--bg-subtle)", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
              <QrImage value={publicUrl} size={135} alt="Public Inquiry QR" />
              <div style={{ fontSize: "12px", fontWeight: 700, marginTop: "8px" }}>Public Availability &amp; Inquiry Link</div>
              <div style={{ display: "flex", gap: "8px", justifyContent: "center", marginTop: "8px" }}>
                <a href={publicUrl} target="_blank" rel="noreferrer" className="sf-btn sf-btn-secondary sf-btn-sm" style={{ textDecoration: "none" }}>
                  Open Page
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(publicUrl);
                    onNotify?.("Public Inquiry link copied!");
                  }}
                  className="sf-btn sf-btn-primary sf-btn-sm"
                >
                  Copy Link
                </button>
              </div>
            </div>

            <div>
              <label className="sf-label" style={{ display: "block", marginBottom: "6px" }}>
                Broadcast Notice / Holiday Message (WhatsApp)
              </label>
              <textarea className="sf-input" rows={3} value={broadcastMsg} onChange={(e) => setBroadcastMsg(e.target.value)} />
            </div>

            <button type="button" onClick={onRunAutoReminders} className="sf-btn sf-btn-secondary sf-btn-sm">
              Run Daily Auto-Reminder Job Now
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Waitlist & Reminder Queue */}
      <div className="sf-workspace">
        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Waitlist &amp; Public Inquiries ({waitlist.filter((w) => w.status === "WAITING").length})</h2>
              <p className="sf-card-subtitle">Add students to the waitlist when full and assign seats in 1 click</p>
            </div>
          </div>
          <div className="sf-inspector-body">
            <form onSubmit={handleWaitlistSubmit} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 130px auto", gap: "8px", marginBottom: "16px" }}>
              <input className="sf-input" placeholder="Student Name" value={wName} onChange={(e) => setWName(e.target.value)} required />
              <input className="sf-input" placeholder="Phone" value={wPhone} onChange={(e) => setWPhone(e.target.value)} required />
              <select className="sf-select" style={{ minWidth: 0 }} value={wShift} onChange={(e) => setWShift(e.target.value)}>
                {shifts.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
              </select>
              <button type="submit" className="sf-btn sf-btn-primary sf-btn-sm">+ Add</button>
            </form>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {waitlist.map((w) => (
                <div key={w.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", padding: "10px 12px", background: "var(--bg-subtle)", borderRadius: "10px", border: "1px solid var(--border-subtle)" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "13.5px" }}>
                      {w.studentName} <span style={{ fontWeight: 500, color: "#64748b" }}>({w.phone})</span>
                    </div>
                    <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                      Shift: {w.preferredShift} • Source: {w.source === "PUBLIC_INQUIRY" ? "Public QR Inquiry" : "Desk Waitlist"} {w.notes ? `• ${w.notes}` : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                    <span className={`sf-badge ${w.status === "WAITING" ? "sf-badge-pending" : "sf-badge-paid"}`}>{w.status}</span>
                    {w.status === "WAITING" && (
                      <button type="button" onClick={() => onConvertWaitlist(w)} className="sf-btn sf-btn-primary sf-btn-sm">
                        Assign Seat
                      </button>
                    )}
                    {w.status === "WAITING" && (
                      <button type="button" onClick={() => onUpdateWaitlistStatus(w.id, "CONVERTED")} className="sf-btn sf-btn-secondary sf-btn-sm">
                        Done
                      </button>
                    )}
                    <button type="button" onClick={() => onDeleteWaitlist(w.id)} className="sf-btn sf-btn-danger sf-btn-sm">×</button>
                  </div>
                </div>
              ))}
              {waitlist.length === 0 && (
                <div style={{ textAlign: "center", color: "#64748b", fontSize: "13px", padding: "16px" }}>Waitlist is empty.</div>
              )}
            </div>
          </div>
        </div>

        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Due &amp; Renewal Queue ({reminderTargets.length})</h2>
              <p className="sf-card-subtitle">Students with pending fees or expiring memberships</p>
            </div>
          </div>
          <div className="sf-inspector-body" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {reminderTargets.length === 0 ? (
              <div style={{ textAlign: "center", color: "#64748b", fontSize: "13px", padding: "20px" }}>
                All student fees and memberships are up to date!
              </div>
            ) : (
              reminderTargets.map((b) => (
                <div key={b.id} style={{ padding: "10px 12px", borderRadius: "10px", background: "var(--rose-soft)", border: "1px solid var(--rose-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "13px" }}>{b.studentName} (#{b.seatNumber})</div>
                    <div style={{ fontSize: "11.5px", color: "var(--rose)" }}>
                      {!b.feePaid ? `Fee Pending: ${formatCurrency(b.feeAmount)}` : `Expiring: ${b.expiryDate}`}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button type="button" onClick={() => onSendWhatsApp(b, b.feePaid)} className="sf-btn sf-btn-whatsapp sf-btn-sm">
                      <Icon name="WhatsApp" />
                      <span>Remind</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        window.open(`https://wa.me/91${b.phone}?text=${encodeURIComponent(`Hello ${b.studentName}, ${broadcastMsg}`)}`, "_blank")
                      }
                      className="sf-btn sf-btn-secondary sf-btn-sm"
                    >
                      Notice
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Ex-Students Archive (Soft-deleted seats with 1-Click Re-Admit) */}
      <div className="sf-card">
        <div className="sf-card-header">
          <div>
            <h2 className="sf-card-title">Ex-Students Archive ({archivedBookings?.length || 0})</h2>
            <p className="sf-card-subtitle">Vacated students are preserved safely here for 1-click re-admission</p>
          </div>
        </div>
        <div className="sf-inspector-body">
          {!archivedBookings || archivedBookings.length === 0 ? (
            <div style={{ textAlign: "center", color: "#64748b", fontSize: "13px", padding: "12px" }}>
              No vacated/archived students yet.
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: "10px" }}>
              {archivedBookings.map((b) => (
                <div key={b.id} style={{ padding: "12px", borderRadius: "12px", background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)", display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>{b.studentName}</strong>
                    <span className="sf-badge sf-badge-brand">Prev #{b.seatNumber}</span>
                  </div>
                  <div style={{ fontSize: "12px", color: "#64748b" }}>
                    +91 {b.phone} • Vacated: {b.vacatedDate || "N/A"}
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <input
                      type="number"
                      min="1"
                      max={branch?.totalSeats || 30}
                      className="sf-input"
                      style={{ maxWidth: "90px", padding: "6px 8px", fontSize: "12.5px" }}
                      placeholder={`#${b.seatNumber}`}
                      value={readmitSeatMap[b.id] ?? b.seatNumber}
                      onChange={(e) => setReadmitSeatMap({ ...readmitSeatMap, [b.id]: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => onReadmitStudent(b.id, Number(readmitSeatMap[b.id] ?? b.seatNumber), b.shift)}
                      className="sf-btn sf-btn-primary sf-btn-sm"
                      style={{ flex: 1 }}
                    >
                      Re-Admit (+30d)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
