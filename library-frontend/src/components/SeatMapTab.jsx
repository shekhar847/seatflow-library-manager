import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";
import { QrImage } from "./QrImage";
import { formatCurrency } from "../api";

export function SeatMapTab({
  branch,
  shifts,
  bookings,
  selectedShift,
  onShiftChange,
  filterStatus,
  onFilterStatusChange,
  selectedSeat,
  onSelectSeat,
  onBookSeat,
  onEditBooking,
  onRecordPayment,
  onToggleFee,
  onRenewSeat,
  onTransferSeat,
  onVacateSeat,
  onOpenReceipt,
  onSendWhatsApp,
  onNotify,
  isStaff,
  prefillStudent,
  onClearPrefill,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [zoneFilter, setZoneFilter] = useState("ALL");
  const [compactView, setCompactView] = useState(false);
  const [confirmVacate, setConfirmVacate] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferTarget, setTransferTarget] = useState("");
  const [dragSourceSeat, setDragSourceSeat] = useState(null);
  const [dragOverSeat, setDragOverSeat] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Edit & Partial Payment toggles
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editFee, setEditFee] = useState("");
  const [editExpiry, setEditExpiry] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const [partialAmount, setPartialAmount] = useState("");
  const [partialMode, setPartialMode] = useState("UPI");

  const [renewMode, setRenewMode] = useState("UPI");
  const [renewDays, setRenewDays] = useState(30);
  const searchInputRef = useRef(null);

  const currentShiftObj = shifts.find((s) => s.code === selectedShift) || shifts[0];
  const defaultFee = currentShiftObj?.fee ?? 500;

  const getDefaultExpiryDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const [studentName, setStudentName] = useState("");
  const [phone, setPhone] = useState("");
  const [feeAmount, setFeeAmount] = useState(defaultFee);
  const [paidAmount, setPaidAmount] = useState(defaultFee);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [lockerFee, setLockerFee] = useState(0);
  const [registrationFee, setRegistrationFee] = useState(0);
  const [securityDeposit, setSecurityDeposit] = useState(0);
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [expiryDate, setExpiryDate] = useState(getDefaultExpiryDate());
  const [feePaid, setFeePaid] = useState(true);
  const [showExtras, setShowExtras] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const totalSeats = branch?.totalSeats || 30;
  let seatCategories = {};
  try {
    seatCategories = branch?.seatCategoriesJson ? JSON.parse(branch.seatCategoriesJson) : {};
  } catch {
    seatCategories = {};
  }

  const getDaysLeft = (expiryDateStr) => {
    if (!expiryDateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [y, m, d] = expiryDateStr.split("-").map(Number);
    return Math.ceil((new Date(y, m - 1, d) - today) / (1000 * 60 * 60 * 24));
  };

  const isExpiringSoon = (b) => {
    if (!b) return false;
    const days = getDaysLeft(b.expiryDate);
    return days !== null && days <= 3;
  };

  const formatExpiryTag = (days) => {
    if (days < 0) return `Expired (${Math.abs(days)}d ago)`;
    if (days === 0) return "Expires Today!";
    return `${days}d left`;
  };

  const getNetCollectible = (b) => {
    if (!b) return 0;
    return Math.max(
      0,
      (b.feeAmount || 0) + (b.lockerFee || 0) + (b.registrationFee || 0) + (b.securityDeposit || 0) - (b.discountAmount || 0)
    );
  };

  const isShiftFullDay = (code) => {
    if (code === "FULL_DAY") return true;
    return shifts.some((s) => s.code === code && s.fullDay);
  };

  const getSeatBooking = (seatNum) => {
    return bookings.find(
      (b) =>
        b.seatNumber === seatNum &&
        (b.shift === selectedShift || isShiftFullDay(b.shift) || isShiftFullDay(selectedShift))
    );
  };

  const isSeatMatching = (seatNum, booking) => {
    const category = seatCategories[String(seatNum)] || booking?.seatType || "STANDARD";
    if (zoneFilter !== "ALL" && category !== zoneFilter) return false;

    if (filterStatus === "AVAILABLE" && booking) return false;
    if (filterStatus === "PAID" && (!booking || !booking.feePaid)) return false;
    if (filterStatus === "PENDING" && (!booking || booking.feePaid)) return false;
    if (filterStatus === "EXPIRING" && !isExpiringSoon(booking)) return false;

    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase().trim();
      const seatMatch = String(seatNum) === q || `seat #${seatNum}`.includes(q);
      const nameMatch = booking?.studentName?.toLowerCase().includes(q);
      const phoneMatch = booking?.phone?.includes(q);
      return Boolean(seatMatch || nameMatch || phoneMatch);
    }
    return true;
  };

  let occupiedCount = 0;
  let pendingFeeCount = 0;
  for (let i = 1; i <= totalSeats; i++) {
    const b = getSeatBooking(i);
    if (b) {
      occupiedCount++;
      if (!b.feePaid) pendingFeeCount++;
    }
  }
  const availableCount = totalSeats - occupiedCount;
  const occupancyPct = Math.round((occupiedCount / totalSeats) * 100);
  const activeBooking = selectedSeat ? getSeatBooking(selectedSeat) : null;

  const handleSelectSeat = (seatNum) => {
    onSelectSeat(seatNum);
    setConfirmVacate(false);
    setShowTransfer(false);
    setEditMode(false);
    const fee = currentShiftObj?.fee ?? 500;
    setFeeAmount(fee);
    setPaidAmount(fee);
    if (prefillStudent) {
      setStudentName(prefillStudent.studentName || "");
      setPhone(prefillStudent.phone || "");
    }
    const existing = getSeatBooking(seatNum);
    if (existing) {
      const net = getNetCollectible(existing);
      const paid = existing.paidAmount ?? (existing.feePaid ? net : 0);
      setPartialAmount(String(Math.max(0, net - paid)));
    }
  };

  const netPayable = Math.max(
    0,
    Number(feeAmount || 0) +
      Number(lockerFee || 0) +
      Number(registrationFee || 0) +
      Number(securityDeposit || 0) -
      Number(discountAmount || 0)
  );

  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const collectedNow = feePaid ? Number(paidAmount || netPayable) : 0;
      const ok = await onBookSeat({
        seatNumber: selectedSeat,
        shift: selectedShift,
        studentName,
        phone,
        feeAmount: Number(feeAmount),
        paidAmount: collectedNow,
        discountAmount: Number(discountAmount || 0),
        lockerFee: Number(lockerFee || 0),
        registrationFee: Number(registrationFee || 0),
        securityDeposit: Number(securityDeposit || 0),
        seatType: seatCategories[String(selectedSeat)] || "STANDARD",
        paymentMode: collectedNow > 0 ? paymentMode : "PENDING",
        expiryDate,
        feePaid: collectedNow >= netPayable,
      });
      if (ok) {
        setStudentName("");
        setPhone("");
        setDiscountAmount(0);
        setLockerFee(0);
        setRegistrationFee(0);
        setSecurityDeposit(0);
        setExpiryDate(getDefaultExpiryDate());
        setFeePaid(true);
        onSelectSeat(null);
        if (onClearPrefill) onClearPrefill();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = () => {
    if (!activeBooking) return;
    setEditName(activeBooking.studentName || "");
    setEditPhone(activeBooking.phone || "");
    setEditFee(String(activeBooking.feeAmount ?? 500));
    setEditExpiry(activeBooking.expiryDate || getDefaultExpiryDate());
    setEditNotes(activeBooking.notes || "");
    setEditMode(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!activeBooking || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onEditBooking(activeBooking.id, {
        studentName: editName,
        phone: editPhone,
        feeAmount: Number(editFee),
        expiryDate: editExpiry,
        notes: editNotes,
      });
      if (ok) setEditMode(false);
    } finally {
      setSubmitting(false);
    }
  };

  const liveUpiLink =
    branch?.upiId && (feePaid ? Number(paidAmount || netPayable) : netPayable) > 0
      ? `upi://pay?pa=${encodeURIComponent(branch.upiId)}&pn=${encodeURIComponent(branch.name || "SeatFlow")}&am=${feePaid ? Number(paidAmount || netPayable) : netPayable}&cu=INR`
      : "";

  const toggleLegendFilter = (status) => {
    onFilterStatusChange(filterStatus === status ? "ALL" : status);
  };

  const copyPortalLink = (token) => {
    const url = `${window.location.origin}/?portal=${token}`;
    navigator.clipboard?.writeText(url);
    onNotify?.("Student Digital Pass link copied!");
  };

  const handleDropOnSeat = async (targetSeatNum) => {
    setDragOverSeat(null);
    if (!dragSourceSeat || dragSourceSeat === targetSeatNum) return;
    const sourceBooking = getSeatBooking(dragSourceSeat);
    if (!sourceBooking) return;
    const ok = await onTransferSeat(sourceBooking.id, targetSeatNum);
    if (ok) {
      onSelectSeat(targetSeatNum);
    }
    setDragSourceSeat(null);
  };

  const activeNet = activeBooking ? getNetCollectible(activeBooking) : 0;
  const activePaid = activeBooking ? (activeBooking.paidAmount ?? (activeBooking.feePaid ? activeNet : 0)) : 0;
  const activeDue = Math.max(0, activeNet - activePaid);

  return (
    <div>
      {prefillStudent && (
        <div className="sf-alert-banner sf-animate-in" style={{ background: "var(--brand-soft)", borderColor: "var(--brand-border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "13.5px", color: "var(--text-primary)" }}>
            <strong>Waitlist Convert Mode:</strong> Click any available seat to assign it to <strong>{prefillStudent.studentName}</strong> ({prefillStudent.phone}).
          </span>
          <button type="button" onClick={onClearPrefill} className="sf-btn sf-btn-secondary sf-btn-sm">
            Cancel
          </button>
        </div>
      )}

      {/* Toolbar */}
      <section className="sf-toolbar">
        <div className="sf-segmented" role="tablist" aria-label="Shift selection">
          {shifts.map((shift) => {
            const isActive = selectedShift === shift.code;
            return (
              <button
                type="button"
                key={shift.id || shift.code}
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  onShiftChange(shift.code);
                  onSelectSeat(null);
                  setFeeAmount(shift.fee);
                  setPaidAmount(shift.fee);
                }}
                className={`sf-shift-btn ${isActive ? "active" : ""}`}
              >
                <span>{shift.label}</span>
                <span className="sf-shift-fee">₹{shift.fee}</span>
              </button>
            );
          })}
        </div>

        <div className="sf-filters">
          <div className="sf-search-wrap">
            <span className="sf-search-icon"><Icon name="Search" /></span>
            <input
              ref={searchInputRef}
              type="text"
              className="sf-input sf-input-search"
              placeholder="Search student, phone, seat # (Press /)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select className="sf-select" style={{ minWidth: "125px" }} value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)}>
            <option value="ALL">All Zones</option>
            <option value="STANDARD">Standard</option>
            <option value="AC">AC Zone</option>
            <option value="CABIN">Cabins</option>
          </select>

          <select
            className="sf-select"
            value={filterStatus}
            onChange={(e) => onFilterStatusChange(e.target.value)}
          >
            <option value="ALL">Show All Seats ({totalSeats})</option>
            <option value="AVAILABLE">Only Available ({availableCount})</option>
            <option value="PAID">Only Paid</option>
            <option value="PENDING">Fee Pending ({pendingFeeCount})</option>
            <option value="EXPIRING">Expiring Soon (≤ 3d)</option>
          </select>

          <button
            type="button"
            onClick={() => setCompactView(!compactView)}
            className={`sf-btn sf-btn-sm ${compactView ? "sf-btn-primary" : "sf-btn-secondary"}`}
            title="Toggle Hall Aisle / Grid Layout"
          >
            {compactView ? "Card View" : "Hall View"}
          </button>

          {(searchQuery || filterStatus !== "ALL" || zoneFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setZoneFilter("ALL");
                onFilterStatusChange("ALL");
              }}
              className="sf-btn sf-btn-secondary sf-btn-sm"
            >
              Reset
            </button>
          )}
        </div>
      </section>

      {/* Main Split Workspace */}
      <section className="sf-workspace">
        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">
                {currentShiftObj?.label || selectedShift} Shift Floor Plan
              </h2>
              <p className="sf-card-subtitle">
                {currentShiftObj?.timing || ""} • Drag &amp; drop occupied seats to swap, or click to manage
              </p>
            </div>

            <div className="sf-legend">
              <button type="button" onClick={() => toggleLegendFilter("AVAILABLE")} className={`sf-legend-pill ${filterStatus === "AVAILABLE" ? "active" : ""}`}>
                <span className="sf-dot" style={{ background: "#10b981" }} />Available
              </button>
              <button type="button" onClick={() => toggleLegendFilter("PAID")} className={`sf-legend-pill ${filterStatus === "PAID" ? "active" : ""}`}>
                <span className="sf-dot" style={{ background: "#ef4444" }} />Paid
              </button>
              <button type="button" onClick={() => toggleLegendFilter("PENDING")} className={`sf-legend-pill ${filterStatus === "PENDING" ? "active" : ""}`}>
                <span className="sf-dot" style={{ background: "#f59e0b" }} />Pending
              </button>
              <button type="button" onClick={() => toggleLegendFilter("EXPIRING")} className={`sf-legend-pill ${filterStatus === "EXPIRING" ? "active" : ""}`}>
                ⏰ Expiring ≤ 3d
              </button>
            </div>
          </div>

          <div className="sf-seat-grid-wrap">
            <div className={`sf-seat-grid ${compactView ? "compact" : ""}`}>
              {Array.from({ length: totalSeats }, (_, i) => i + 1).map((seatNum) => {
                const booking = getSeatBooking(seatNum);
                const isMatch = isSeatMatching(seatNum, booking);
                const expiring = isExpiringSoon(booking);
                const daysLeft = booking ? getDaysLeft(booking.expiryDate) : null;
                const category = seatCategories[String(seatNum)] || booking?.seatType;
                const net = booking ? getNetCollectible(booking) : 0;
                const paid = booking ? (booking.paidAmount ?? (booking.feePaid ? net : 0)) : 0;
                const due = Math.max(0, net - paid);

                let stateClass = "available";
                if (booking) {
                  stateClass = booking.feePaid ? "booked-paid" : "booked-pending";
                }

                return (
                  <button
                    type="button"
                    key={seatNum}
                    draggable={Boolean(booking)}
                    onDragStart={() => setDragSourceSeat(seatNum)}
                    onDragEnd={() => { setDragSourceSeat(null); setDragOverSeat(null); }}
                    onDragOver={(e) => {
                      if (dragSourceSeat && dragSourceSeat !== seatNum && !booking) {
                        e.preventDefault();
                        setDragOverSeat(seatNum);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverSeat === seatNum) setDragOverSeat(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnSeat(seatNum);
                    }}
                    onClick={() => handleSelectSeat(seatNum)}
                    className={`sf-seat ${stateClass} ${selectedSeat === seatNum ? "selected" : ""} ${!isMatch ? "dimmed" : ""} ${dragOverSeat === seatNum ? "drop-target" : ""}`}
                  >
                    <div className="sf-seat-tooltip">
                      {booking ? (
                        <>
                          <div><strong>{booking.studentName}</strong> (#{seatNum})</div>
                          <div>📞 {booking.phone} • {booking.shift}</div>
                          <div>{booking.feePaid ? "✅ Paid in full" : `⚠️ Paid ₹${paid} / Due ₹${due}`} • Exp: {booking.expiryDate}</div>
                        </>
                      ) : (
                        <>
                          <div><strong>Seat #{seatNum} Available</strong></div>
                          <div>Click to book or drop student here to swap</div>
                        </>
                      )}
                    </div>

                    <div className="sf-seat-top">
                      <span className="sf-seat-num">
                        #{String(seatNum).padStart(2, "0")}
                        {category && category !== "STANDARD" && (
                          <span style={{ fontSize: "9.5px", marginLeft: "4px", padding: "1px 4px", borderRadius: "4px", background: "var(--brand-soft)", color: "var(--brand)" }}>
                            {category}
                          </span>
                        )}
                      </span>
                      <span className="sf-seat-status-dot" />
                    </div>

                    <div className="sf-seat-name">
                      {booking ? booking.studentName : "Available"}
                    </div>

                    {!compactView && booking && !booking.feePaid && due > 0 && (
                      <span className="sf-seat-shift-pill">Due ₹{due}</span>
                    )}

                    {!compactView && booking && isShiftFullDay(booking.shift) && !isShiftFullDay(selectedShift) && (
                      <span className="sf-seat-shift-pill">Full Day</span>
                    )}

                    {!compactView && expiring && (
                      <div className="sf-seat-tag">⏰ {formatExpiryTag(daysLeft)}</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Seat Inspector */}
        <aside className="sf-card sf-inspector">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">
                {selectedSeat ? `Seat #${String(selectedSeat).padStart(2, "0")}` : "Seat Inspector"}
              </h2>
              <p className="sf-card-subtitle">
                {selectedSeat
                  ? `${currentShiftObj?.label || selectedShift} • ₹${currentShiftObj?.fee ?? 500}`
                  : "Select any seat from the floor plan"}
              </p>
            </div>
            <div style={{ display: "flex", gap: "6px" }}>
              {selectedSeat && activeBooking && !editMode && (
                <button type="button" onClick={handleOpenEdit} className="sf-btn sf-btn-secondary sf-btn-sm" style={{ padding: "6px" }} title="Edit student details">
                  <Icon name="Edit" />
                </button>
              )}
              {selectedSeat && (
                <button
                  type="button"
                  onClick={() => onSelectSeat(null)}
                  className="sf-btn sf-btn-secondary sf-btn-sm"
                  style={{ padding: "6px" }}
                  title="Close (Esc)"
                >
                  <Icon name="Close" />
                </button>
              )}
            </div>
          </div>

          <div className="sf-inspector-body" key={selectedSeat || "empty"}>
            {!selectedSeat ? (
              <div className="sf-empty-inspector sf-animate-in">
                <div className="sf-empty-icon"><Icon name="Seat" /></div>
                <h3 style={{ margin: "0 0 6px", fontSize: "15px", color: "var(--text-primary)" }}>No seat selected</h3>
                <p style={{ margin: "0 0 18px", fontSize: "13px" }}>
                  Click any seat on the floor plan to book, record partial payments, renew in 1 click, or generate a PDF receipt.
                </p>
                <div style={{ textAlign: "left", background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)", borderRadius: "12px", padding: "14px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", fontWeight: 600 }}>
                    <span>{currentShiftObj?.label || selectedShift} Occupancy</span>
                    <span>{occupancyPct}%</span>
                  </div>
                  <div className="sf-progress-track">
                    <div className="sf-progress-fill" style={{ width: `${occupancyPct}%` }} />
                  </div>
                </div>
              </div>
            ) : activeBooking && editMode ? (
              <form onSubmit={handleSaveEdit} className="sf-form sf-animate-in">
                <div style={{ fontWeight: 700, fontSize: "14px", color: "var(--brand)" }}>Edit Booking Details</div>
                <label className="sf-field">
                  <span className="sf-label">Student Name</span>
                  <input className="sf-input" value={editName} onChange={(e) => setEditName(e.target.value)} required />
                </label>
                <label className="sf-field">
                  <span className="sf-label">Phone Number</span>
                  <input className="sf-input" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} required />
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <label className="sf-field">
                    <span className="sf-label">Monthly Fee (₹)</span>
                    <input className="sf-input" type="number" min="0" value={editFee} onChange={(e) => setEditFee(e.target.value)} required />
                  </label>
                  <label className="sf-field">
                    <span className="sf-label">Expiry Date</span>
                    <input className="sf-input" type="date" value={editExpiry} onChange={(e) => setEditExpiry(e.target.value)} required />
                  </label>
                </div>
                <label className="sf-field">
                  <span className="sf-label">Notes</span>
                  <input className="sf-input" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <button type="submit" className="sf-btn sf-btn-primary sf-btn-sm" disabled={submitting}>
                    {submitting ? "Saving..." : "Save Changes"}
                  </button>
                  <button type="button" onClick={() => setEditMode(false)} className="sf-btn sf-btn-secondary sf-btn-sm">
                    Cancel
                  </button>
                </div>
              </form>
            ) : activeBooking ? (
              <div className="sf-animate-in">
                <div className="sf-student-hero">
                  <div className="sf-avatar">{activeBooking.studentName?.slice(0, 2).toUpperCase()}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: "15.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {activeBooking.studentName}
                    </div>
                    <div style={{ fontSize: "12.5px", color: "#64748b" }}>
                      +91 {activeBooking.phone} • ID: {activeBooking.checkinToken}
                    </div>
                  </div>
                  <span className={`sf-badge ${activeBooking.feePaid ? "sf-badge-paid" : "sf-badge-pending"}`}>
                    {activeBooking.feePaid ? "Paid" : "Due"}
                  </span>
                </div>

                <div className="sf-detail-list">
                  <div className="sf-detail-row">
                    <span className="sf-detail-label">Shift &amp; Type</span>
                    <span className="sf-badge sf-badge-brand">
                      {activeBooking.shift?.replace("_", " ")} • {activeBooking.seatType || "STANDARD"}
                    </span>
                  </div>
                  <div className="sf-detail-row">
                    <span className="sf-detail-label">Fee Summary</span>
                    <span className="sf-detail-val">
                      Paid {formatCurrency(activePaid)} / {formatCurrency(activeNet)}
                      {activeDue > 0 && <span style={{ color: "var(--rose)", marginLeft: "4px" }}>(Due {formatCurrency(activeDue)})</span>}
                    </span>
                  </div>
                  <div className="sf-detail-row">
                    <span className="sf-detail-label">Expiry Date</span>
                    <span className="sf-detail-val">
                      {activeBooking.expiryDate}{" "}
                      {isExpiringSoon(activeBooking) && (
                        <span className="sf-badge sf-badge-danger" style={{ marginLeft: "4px" }}>
                          {formatExpiryTag(getDaysLeft(activeBooking.expiryDate))}
                        </span>
                      )}
                    </span>
                  </div>
                  {activeBooking.notes && (
                    <div className="sf-detail-row">
                      <span className="sf-detail-label">Notes</span>
                      <span className="sf-detail-val" style={{ fontSize: "12px" }}>{activeBooking.notes}</span>
                    </div>
                  )}
                </div>

                {/* Partial / Balance Payment Box */}
                {activeDue > 0 && (
                  <div style={{ padding: "11px", borderRadius: "12px", background: "var(--amber-soft)", border: "1px solid var(--amber-border)", marginBottom: "12px" }}>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--amber)", marginBottom: "7px" }}>
                      Collect Balance / Installment (Due: {formatCurrency(activeDue)})
                    </div>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <input
                        className="sf-input"
                        type="number"
                        min="1"
                        max={activeDue}
                        value={partialAmount}
                        onChange={(e) => setPartialAmount(e.target.value)}
                        style={{ padding: "6px 8px", fontSize: "12.5px" }}
                      />
                      <select className="sf-select" style={{ minWidth: "80px", padding: "6px", fontSize: "12.5px" }} value={partialMode} onChange={(e) => setPartialMode(e.target.value)}>
                        <option value="UPI">UPI</option>
                        <option value="CASH">Cash</option>
                        <option value="ONLINE">Online</option>
                      </select>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={async () => {
                          if (!partialAmount || submitting) return;
                          setSubmitting(true);
                          try {
                            await onRecordPayment(activeBooking.id, Number(partialAmount), partialMode);
                          } finally {
                            setSubmitting(false);
                          }
                        }}
                        className="sf-btn sf-btn-primary sf-btn-sm"
                      >
                        {submitting ? "..." : "Collect"}
                      </button>
                    </div>
                  </div>
                )}

                {/* 1-Click Renew Box */}
                <div style={{ padding: "12px", borderRadius: "12px", background: "var(--brand-soft)", border: "1px solid var(--brand-border)", marginBottom: "12px" }}>
                  <div style={{ fontSize: "12.5px", fontWeight: 700, color: "var(--brand)", marginBottom: "8px" }}>
                    Quick Renewal
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "8px" }}>
                    <select className="sf-select" style={{ minWidth: 0, padding: "7px 9px", fontSize: "12.5px" }} value={renewDays} onChange={(e) => setRenewDays(Number(e.target.value))}>
                      <option value={30}>+30 Days (1 Month)</option>
                      <option value={90}>+90 Days (3 Months)</option>
                      <option value={15}>+15 Days</option>
                    </select>
                    <select className="sf-select" style={{ minWidth: 0, padding: "7px 9px", fontSize: "12.5px" }} value={renewMode} onChange={(e) => setRenewMode(e.target.value)}>
                      <option value="UPI">UPI</option>
                      <option value="CASH">Cash</option>
                      <option value="ONLINE">Online</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      setSubmitting(true);
                      try {
                        await onRenewSeat(activeBooking.id, renewDays, activeBooking.feeAmount || 500, renewMode);
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="sf-btn sf-btn-primary sf-btn-sm"
                    style={{ width: "100%" }}
                  >
                    {submitting ? "Processing..." : `Renew +${renewDays} Days & Receipt`}
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    <button type="button" onClick={() => onOpenReceipt(activeBooking)} className="sf-btn sf-btn-secondary sf-btn-sm">
                      <Icon name="Printer" />
                      <span>Receipt &amp; QR</span>
                    </button>
                    <button type="button" onClick={() => setShowTransfer(!showTransfer)} className="sf-btn sf-btn-secondary sf-btn-sm">
                      <Icon name="Swap" />
                      <span>Swap Seat</span>
                    </button>
                  </div>

                  <button type="button" onClick={() => copyPortalLink(activeBooking.checkinToken)} className="sf-btn sf-btn-secondary sf-btn-sm">
                    <Icon name="Qr" />
                    <span>Copy Student Digital Pass Link</span>
                  </button>

                  {showTransfer && (
                    <div className="sf-animate-in" style={{ display: "flex", gap: "6px", padding: "8px", background: "var(--bg-subtle)", borderRadius: "10px", border: "1px solid var(--border-subtle)" }}>
                      <input
                        type="number"
                        className="sf-input"
                        placeholder="Target Seat #"
                        min={1}
                        max={totalSeats}
                        value={transferTarget}
                        onChange={(e) => setTransferTarget(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!transferTarget) return;
                          const ok = await onTransferSeat(activeBooking.id, Number(transferTarget));
                          if (ok) {
                            onSelectSeat(Number(transferTarget));
                            setTransferTarget("");
                            setShowTransfer(false);
                          }
                        }}
                        className="sf-btn sf-btn-primary sf-btn-sm"
                      >
                        Move
                      </button>
                    </div>
                  )}

                  {activeBooking.feePaid && (
                    <button type="button" onClick={() => onToggleFee(activeBooking.id, "PENDING")} className="sf-btn sf-btn-secondary sf-btn-sm">
                      Reset Fee to Pending
                    </button>
                  )}

                  <button type="button" onClick={() => onSendWhatsApp(activeBooking, isExpiringSoon(activeBooking))} className="sf-btn sf-btn-whatsapp sf-btn-sm">
                    <Icon name="WhatsApp" />
                    <span>WhatsApp Reminder</span>
                  </button>

                  {!isStaff && (
                    !confirmVacate ? (
                      <button type="button" onClick={() => setConfirmVacate(true)} className="sf-btn sf-btn-danger sf-btn-sm">
                        Vacate &amp; Archive Seat
                      </button>
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={async () => {
                            setSubmitting(true);
                            try {
                              await onVacateSeat(activeBooking.id);
                              onSelectSeat(null);
                              setConfirmVacate(false);
                            } finally {
                              setSubmitting(false);
                            }
                          }}
                          className="sf-btn sf-btn-danger-solid sf-btn-sm"
                        >
                          {submitting ? "Vacating..." : "Confirm Vacate"}
                        </button>
                        <button type="button" onClick={() => setConfirmVacate(false)} className="sf-btn sf-btn-secondary sf-btn-sm">
                          Cancel
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitBooking} className="sf-form sf-animate-in">
                <label className="sf-field">
                  <span className="sf-label">Student Name</span>
                  <input className="sf-input" type="text" value={studentName} onChange={(e) => setStudentName(e.target.value)} required />
                </label>

                <label className="sf-field">
                  <span className="sf-label">WhatsApp Number</span>
                  <input className="sf-input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
                </label>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <label className="sf-field">
                    <span className="sf-label">Monthly Fee (₹)</span>
                    <input
                      className="sf-input"
                      type="number"
                      value={feeAmount}
                      onChange={(e) => {
                        setFeeAmount(e.target.value);
                        setPaidAmount(e.target.value);
                      }}
                      required
                      min="0"
                    />
                  </label>

                  <label className="sf-field">
                    <span className="sf-label">Expiry Date</span>
                    <input className="sf-input" type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} required />
                  </label>
                </div>

                <button type="button" onClick={() => setShowExtras(!showExtras)} className="sf-btn sf-btn-secondary sf-btn-sm" style={{ justifyContent: "space-between" }}>
                  <span>+ Locker, Deposit &amp; Discount</span>
                  <span>{showExtras ? "Hide" : "Add"}</span>
                </button>

                {showExtras && (
                  <div className="sf-animate-in" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", padding: "10px", background: "var(--bg-subtle)", borderRadius: "10px", border: "1px solid var(--border-subtle)" }}>
                    <label className="sf-field">
                      <span className="sf-label">Locker Fee</span>
                      <input className="sf-input" type="number" min="0" value={lockerFee} onChange={(e) => setLockerFee(e.target.value)} />
                    </label>
                    <label className="sf-field">
                      <span className="sf-label">Registration</span>
                      <input className="sf-input" type="number" min="0" value={registrationFee} onChange={(e) => setRegistrationFee(e.target.value)} />
                    </label>
                    <label className="sf-field">
                      <span className="sf-label">Security Deposit</span>
                      <input className="sf-input" type="number" min="0" value={securityDeposit} onChange={(e) => setSecurityDeposit(e.target.value)} />
                    </label>
                    <label className="sf-field">
                      <span className="sf-label">Discount (-)</span>
                      <input className="sf-input" type="number" min="0" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} />
                    </label>
                  </div>
                )}

                <label className="sf-checkbox-card">
                  <span>Collect Payment Now?</span>
                  <input type="checkbox" checked={feePaid} onChange={(e) => setFeePaid(e.target.checked)} style={{ width: "17px", height: "17px", accentColor: "#ec4899" }} />
                </label>

                {feePaid && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    <label className="sf-field">
                      <span className="sf-label">Paying Now (₹)</span>
                      <input className="sf-input" type="number" min="0" max={netPayable} value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} />
                    </label>
                    <label className="sf-field">
                      <span className="sf-label">Payment Mode</span>
                      <select className="sf-select" style={{ width: "100%", minWidth: 0 }} value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                        <option value="UPI">UPI / QR</option>
                        <option value="CASH">Cash</option>
                        <option value="ONLINE">Online / Card</option>
                      </select>
                    </label>
                  </div>
                )}

                {feePaid && paymentMode === "UPI" && liveUpiLink && (
                  <div className="sf-animate-in" style={{ textAlign: "center", padding: "10px", background: "var(--bg-subtle)", borderRadius: "10px", border: "1px solid var(--border-subtle)" }}>
                    <QrImage value={liveUpiLink} size={110} alt="Scan to Pay UPI" />
                    <div style={{ fontSize: "11px", color: "var(--text-secondary)", marginTop: "4px", fontWeight: 600 }}>
                      Scan to pay {formatCurrency(Number(paidAmount || netPayable))} via UPI
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: 700, padding: "6px 2px", color: "var(--text-secondary)" }}>
                  <span>Net Package Total:</span>
                  <span style={{ color: "var(--brand)" }}>{formatCurrency(netPayable)}</span>
                </div>

                <button type="submit" className="sf-btn sf-btn-primary" style={{ width: "100%" }} disabled={submitting}>
                  {submitting ? "Booking..." : `Book Seat #${String(selectedSeat).padStart(2, "0")}`}
                </button>
              </form>
            )}
          </div>
        </aside>
      </section>
    </div>
  );
}
