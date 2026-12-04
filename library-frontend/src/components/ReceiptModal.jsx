import { Icon } from "./Icons";
import { QrImage } from "./QrImage";
import { formatCurrency } from "../api";

export function ReceiptModal({ booking, branch, receipt, onClose }) {
  if (!booking) return null;

  const branchName = branch?.name || "SeatFlow Library";
  const branchAddress = branch?.address || "";
  const upiId = branch?.upiId || "";
  const base = booking.feeAmount || 0;
  const locker = booking.lockerFee || 0;
  const reg = booking.registrationFee || 0;
  const dep = booking.securityDeposit || 0;
  const disc = booking.discountAmount || 0;
  const netTotal = Math.max(0, base + locker + reg + dep - disc);
  const netAmount = receipt?.amount ?? booking.paidAmount ?? netTotal;

  const portalUrl = `${window.location.origin}/?portal=${booking.checkinToken || ""}`;
  const upiLink = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(branchName)}&am=${netAmount}&cu=INR&tn=${encodeURIComponent(`Seat #${booking.seatNumber} ${booking.studentName}`)}`
    : "";

  const handlePrint = () => window.print();

  const shareReceiptWhatsApp = () => {
    const msg = `*${branchName} — Payment Receipt*\nReceipt: ${receipt?.receiptNo || `SF-${booking.id}`}\nStudent: ${booking.studentName}\nSeat: #${booking.seatNumber} (${booking.shift})\nPaid: ${formatCurrency(netAmount)} (${receipt?.paymentMode || booking.paymentMode || "CASH"})\nValid Till: ${booking.expiryDate}\nDigital ID & Receipts: ${portalUrl}`;
    window.open(`https://wa.me/91${booking.phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  return (
    <div className="sf-modal-backdrop" onClick={onClose}>
      <div className="sf-modal sf-printable" onClick={(e) => e.stopPropagation()}>
        <div className="sf-modal-header sf-no-print">
          <h3 style={{ margin: 0, fontSize: "16px" }}>Fee Receipt &amp; Digital Pass</h3>
          <button type="button" onClick={onClose} className="sf-btn sf-btn-secondary sf-btn-sm" style={{ padding: "6px" }}>
            <Icon name="Close" />
          </button>
        </div>

        <div className="sf-receipt-body">
          <div style={{ textAlign: "center", borderBottom: "1px dashed #cbd5e1", paddingBottom: "12px", marginBottom: "14px" }}>
            <div style={{ fontWeight: 800, fontSize: "18px", color: "var(--text-primary)" }}>{branchName}</div>
            {branchAddress && <div style={{ fontSize: "12px", color: "#64748b" }}>{branchAddress}</div>}
            <div className="sf-badge sf-badge-brand" style={{ marginTop: "8px" }}>
              OFFICIAL FEE RECEIPT • {receipt?.receiptNo || `RCP-${booking.id}`}
            </div>
          </div>

          <div className="sf-detail-list" style={{ marginBottom: "14px" }}>
            <div className="sf-detail-row">
              <span className="sf-detail-label">Student Name</span>
              <span className="sf-detail-val">{booking.studentName}</span>
            </div>
            <div className="sf-detail-row">
              <span className="sf-detail-label">Phone</span>
              <span className="sf-detail-val">+91 {booking.phone}</span>
            </div>
            <div className="sf-detail-row">
              <span className="sf-detail-label">Seat &amp; Shift</span>
              <span className="sf-detail-val">
                Seat #{String(booking.seatNumber).padStart(2, "0")} ({booking.shift?.replace("_", " ")})
              </span>
            </div>
            <div className="sf-detail-row">
              <span className="sf-detail-label">Valid Till</span>
              <span className="sf-detail-val">{booking.expiryDate}</span>
            </div>
            <div className="sf-detail-row">
              <span className="sf-detail-label">Total Package</span>
              <span className="sf-detail-val">{formatCurrency(netTotal)}</span>
            </div>
            <div className="sf-detail-row" style={{ fontSize: "15px", paddingTop: "4px" }}>
              <span style={{ fontWeight: 700 }}>Paid ({receipt?.paymentMode || booking.paymentMode || "CASH"})</span>
              <span style={{ fontWeight: 800, color: "var(--brand)" }}>{formatCurrency(netAmount)}</span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: upiLink ? "1fr 1fr" : "1fr", gap: "12px", textAlign: "center", background: "var(--bg-subtle)", padding: "12px", borderRadius: "12px", border: "1px solid var(--border-subtle)" }}>
            <div>
              <QrImage value={booking.checkinToken || portalUrl} size={115} alt="Student Check-in QR" />
              <div style={{ fontSize: "11px", fontWeight: 700, marginTop: "4px", color: "var(--text-secondary)" }}>
                Gate Check-in ID: {booking.checkinToken}
              </div>
            </div>
            {upiLink && (
              <div>
                <QrImage value={upiLink} size={115} alt="UPI Payment QR" />
                <div style={{ fontSize: "11px", fontWeight: 700, marginTop: "4px", color: "var(--text-secondary)" }}>
                  Pay via UPI ({upiId})
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="sf-modal-footer sf-no-print">
          <button type="button" onClick={shareReceiptWhatsApp} className="sf-btn sf-btn-whatsapp">
            <Icon name="WhatsApp" />
            <span>Share on WhatsApp</span>
          </button>
          <button type="button" onClick={handlePrint} className="sf-btn sf-btn-primary">
            <Icon name="Printer" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
