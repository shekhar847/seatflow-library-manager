import { useState, useEffect, useCallback, useRef } from "react";
import { apiFetch, formatCurrency, getAuthSession, setAuthSession } from "./api";
import { Icon } from "./components/Icons";
import { SeatMapTab } from "./components/SeatMapTab";
import { FinanceTab } from "./components/FinanceTab";
import { OperationsTab } from "./components/OperationsTab";
import { AnalyticsTab } from "./components/AnalyticsTab";
import { SettingsTab } from "./components/SettingsTab";
import { ReceiptModal } from "./components/ReceiptModal";
import { PublicInquiryView, StudentPortalView } from "./components/PublicViews";

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("seatflow_theme") || "light");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("seatflow_theme", theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const params = new URLSearchParams(window.location.search);
  const portalToken = params.get("portal");
  const publicBranchId = params.get("public");

  if (portalToken) {
    return <StudentPortalView token={portalToken} />;
  }
  if (publicBranchId) {
    return <PublicInquiryView branchId={publicBranchId} />;
  }

  return <AdminApp theme={theme} onToggleTheme={toggleTheme} />;
}

function AdminApp({ theme, onToggleTheme }) {
  const [session, setSession] = useState(() => getAuthSession());
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginFieldsReady, setLoginFieldsReady] = useState(false);

  // Navigation & Branch State
  const [activeTab, setActiveTab] = useState("SEATS");
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState(() => getAuthSession()?.branchId || 1);
  const [shifts, setShifts] = useState([
    { id: 1, code: "MORNING", label: "Morning", timing: "6 AM – 2 PM", fee: 500, fullDay: false },
    { id: 2, code: "EVENING", label: "Evening", timing: "2 PM – 10 PM", fee: 500, fullDay: false },
    { id: 3, code: "FULL_DAY", label: "Full Day", timing: "6 AM – 10 PM", fee: 900, fullDay: true },
  ]);
  const [selectedShift, setSelectedShift] = useState("MORNING");

  // Interactive Seat Filter / Selection
  const [seatFilterStatus, setSeatFilterStatus] = useState("ALL");
  const [focusedSeat, setFocusedSeat] = useState(null);
  const [alertsExpanded, setAlertsExpanded] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState([]);
  const notifRef = useRef(null);

  // Data State
  const [bookings, setBookings] = useState([]);
  const [archivedBookings, setArchivedBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // UI Helpers & Toasts
  const [error, setError] = useState("");
  const [receiptData, setReceiptData] = useState(null);
  const [prefillStudent, setPrefillStudent] = useState(null);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const isStaff = session?.role === "STAFF";
  const currentBranch = branches.find((b) => b.id === Number(branchId)) || branches[0];

  const loadAllData = useCallback(async () => {
    if (!session) return;
    try {
      const bList = await apiFetch("/branches");
      setBranches(bList);
      const targetBranchId = bList.some((b) => b.id === Number(branchId))
        ? Number(branchId)
        : (bList[0]?.id || 1);

      if (targetBranchId !== Number(branchId)) {
        setBranchId(targetBranchId);
      }

      const [shiftList, bookingList, archivedList, paymentList, expenseList, waitListData, attList, logList] =
        await Promise.all([
          apiFetch(`/branches/${targetBranchId}/shifts`),
          apiFetch(`/bookings?branchId=${targetBranchId}`),
          apiFetch(`/bookings/archived?branchId=${targetBranchId}`),
          apiFetch(`/finance/payments?branchId=${targetBranchId}`),
          apiFetch(`/finance/expenses?branchId=${targetBranchId}`),
          apiFetch(`/operations/waitlist?branchId=${targetBranchId}`),
          apiFetch(`/operations/attendance/today?branchId=${targetBranchId}`),
          apiFetch(`/operations/audit-logs?branchId=${targetBranchId}`),
        ]);

      if (shiftList.length > 0) {
        setShifts(shiftList);
        setSelectedShift((prev) => (shiftList.some((s) => s.code === prev) ? prev : shiftList[0].code));
      }
      setBookings(bookingList);
      setArchivedBookings(archivedList);
      setPayments(paymentList);
      setExpenses(expenseList);
      setWaitlist(waitListData);
      setAttendance(attList);
      setAuditLogs(logList);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to connect to the backend! Make sure Spring Boot is running on port 8080.");
    }
  }, [session, branchId]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (session && active) {
        await loadAllData();
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [session, branchId, loadAllData]);

  useEffect(() => {
    const onUnauthorized = () => {
      setSession(null);
      showToast("Session expired. Please sign in again.", "error");
    };
    window.addEventListener("seatflow:unauthorized", onUnauthorized);
    return () => window.removeEventListener("seatflow:unauthorized", onUnauthorized);
  }, [showToast]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        if (notifOpen) setNotifOpen(false);
        else if (receiptData) setReceiptData(null);
        else if (focusedSeat) setFocusedSeat(null);
      }
    };
    const onDocClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, [receiptData, focusedSeat, notifOpen]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loginBusy) return;
    setLoginError("");
    setLoginBusy(true);
    try {
      const data = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      const sess = {
        token: data.token,
        username: data.username,
        fullName: data.fullName,
        role: data.role || "OWNER",
        branchId: data.branchId || 1,
      };
      setAuthSession(sess);
      setSession(sess);
      setBranchId(sess.branchId);
      setUsername("");
      setPassword("");
      showToast(`Welcome back, ${sess.fullName}!`);
    } catch (err) {
      setLoginError(err.message || "Invalid username or password!");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = () => {
    setAuthSession(null);
    setSession(null);
  };

  if (!session) {
    return (
      <div className="sf-login-page">
        <div className="sf-login-card sf-animate-in">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div className="sf-logo"><Icon name="Logo" /></div>
              <div>
                <h1 className="sf-brand-title" style={{ fontSize: "21px" }}>SeatFlow</h1>
                <p className="sf-brand-sub">Complete Library Management SaaS</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="sf-btn sf-btn-secondary sf-btn-sm"
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              <Icon name={theme === "dark" ? "Sun" : "Moon"} />
            </button>
          </div>

          <h2 style={{ margin: "0 0 6px", fontSize: "19px" }}>Welcome back</h2>
          <p style={{ margin: "0 0 18px", fontSize: "13.5px", color: "var(--text-muted)" }}>
            Sign in to access your library dashboard.
          </p>

          {loginError && <div className="sf-error-box">{loginError}</div>}

          <form onSubmit={handleLogin} className="sf-form" autoComplete="off">
            <label className="sf-field">
              <span className="sf-label">Username</span>
              <input
                className="sf-input"
                type="text"
                name="seatflow_username"
                autoComplete="off"
                readOnly={!loginFieldsReady}
                onFocus={() => setLoginFieldsReady(true)}
                onMouseDown={() => setLoginFieldsReady(true)}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </label>
            <label className="sf-field">
              <span className="sf-label">Password</span>
              <input
                className="sf-input"
                type="password"
                name="seatflow_password"
                autoComplete="new-password"
                readOnly={!loginFieldsReady}
                onFocus={() => setLoginFieldsReady(true)}
                onMouseDown={() => setLoginFieldsReady(true)}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="sf-btn sf-btn-primary" style={{ marginTop: "6px", width: "100%" }} disabled={loginBusy}>
              {loginBusy ? "Signing in..." : "Sign in to Dashboard"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Action Handlers
  const handleBookSeat = async (payload) => {
    try {
      setError("");
      const saved = await apiFetch("/bookings", {
        method: "POST",
        body: JSON.stringify({ ...payload, branchId: Number(branchId) }),
      });
      if (prefillStudent?.id) {
        await apiFetch(`/operations/waitlist/${prefillStudent.id}/status`, {
          method: "PUT",
          body: JSON.stringify({ status: "CONVERTED" }),
        });
      }
      await loadAllData();
      showToast(`Seat #${saved.seatNumber} booked for ${saved.studentName}!`);
      if (saved.paidAmount > 0) {
        setReceiptData({ booking: saved, receipt: null });
      }
      return true;
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
      return false;
    }
  };

  const handleEditBooking = async (id, updates) => {
    try {
      setError("");
      await apiFetch(`/bookings/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      await loadAllData();
      showToast("Booking details updated!");
      return true;
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
      return false;
    }
  };

  const handleRecordPayment = async (id, amount, paymentMode) => {
    try {
      const res = await apiFetch(`/bookings/${id}/pay`, {
        method: "POST",
        body: JSON.stringify({ amount, paymentMode }),
      });
      await loadAllData();
      showToast(`Collected ${formatCurrency(amount)} via ${paymentMode}!`);
      setReceiptData({ booking: res.booking, receipt: res.receipt });
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    }
  };

  const handleToggleFee = async (id, mode) => {
    try {
      const updated = await apiFetch(`/bookings/${id}/toggle-fee?paymentMode=${encodeURIComponent(mode || "CASH")}`, {
        method: "PUT",
      });
      await loadAllData();
      showToast(`Fee marked as ${updated.feePaid ? `PAID (${updated.paymentMode})` : "PENDING"}`);
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    }
  };

  const handleRenewSeat = async (id, days, amount, paymentMode) => {
    try {
      const res = await apiFetch(`/bookings/${id}/renew`, {
        method: "POST",
        body: JSON.stringify({ days, amount, paymentMode }),
      });
      await loadAllData();
      showToast(`Membership renewed +${days} days for ${res.booking.studentName}!`);
      setReceiptData({ booking: res.booking, receipt: res.receipt });
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    }
  };

  const handleTransferSeat = async (id, targetSeatNumber) => {
    try {
      setError("");
      await apiFetch(`/bookings/${id}/transfer`, {
        method: "POST",
        body: JSON.stringify({ targetSeatNumber }),
      });
      await loadAllData();
      showToast(`Student moved to Seat #${targetSeatNumber}`);
      return true;
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
      return false;
    }
  };

  const handleVacateSeat = async (id) => {
    try {
      setError("");
      await apiFetch(`/bookings/${id}`, { method: "DELETE" });
      await loadAllData();
      showToast("Seat vacated and student archived");
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    }
  };

  const handleReadmitStudent = async (id, seatNumber, shift) => {
    try {
      setError("");
      const res = await apiFetch(`/bookings/${id}/readmit`, {
        method: "POST",
        body: JSON.stringify({ seatNumber, shift, paymentMode: "UPI" }),
      });
      await loadAllData();
      showToast(`Re-admitted ${res.booking.studentName} to Seat #${seatNumber}!`);
      setReceiptData({ booking: res.booking, receipt: res.receipt });
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    }
  };

  const sendWhatsAppReminder = (booking, isRenewal = false) => {
    const amount = booking.feeAmount ?? 500;
    const portalUrl = `${window.location.origin}/?portal=${booking.checkinToken || ""}`;
    const msg = isRenewal
      ? `Hello ${booking.studentName}, your Library Seat #${booking.seatNumber} (${booking.shift}) membership expires on ${booking.expiryDate}. Please pay ₹${amount} to renew your seat. Digital Pass: ${portalUrl}`
      : `Hello ${booking.studentName}, your Library Seat #${booking.seatNumber} (${booking.shift}) monthly fee of ₹${amount} is pending (Due: ${booking.expiryDate}). Digital Pass: ${portalUrl}`;
    window.open(`https://wa.me/91${booking.phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const jumpToSeat = (seatNumber, shiftCode) => {
    if (shiftCode && shifts.some((s) => s.code === shiftCode)) {
      setSelectedShift(shiftCode);
    }
    setSeatFilterStatus("ALL");
    setFocusedSeat(seatNumber);
    setActiveTab("SEATS");
  };

  const totalSeats = currentBranch?.totalSeats || 30;
  const isFullDay = (code) => code === "FULL_DAY" || shifts.some((s) => s.code === code && s.fullDay);
  let occupiedCount = 0;
  let pendingFeeCount = 0;
  for (let i = 1; i <= totalSeats; i++) {
    const b = bookings.find(
      (x) => x.seatNumber === i && (x.shift === selectedShift || isFullDay(x.shift) || isFullDay(selectedShift))
    );
    if (b) {
      occupiedCount++;
      if (!b.feePaid) pendingFeeCount++;
    }
  }
  const availableCount = totalSeats - occupiedCount;
  const occupancyPct = Math.round((occupiedCount / totalSeats) * 100);

  const totalCollected = payments.reduce((s, p) => s + (p.amount || 0), 0);
  const totalPending = bookings
    .filter((b) => !b.feePaid)
    .reduce((s, b) => {
      const net = Math.max(0, (b.feeAmount || 0) + (b.lockerFee || 0) + (b.registrationFee || 0) + (b.securityDeposit || 0) - (b.discountAmount || 0));
      return s + Math.max(0, net - (b.paidAmount || 0));
    }, 0);
  const totalExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0);

  const getDaysLeft = (expiryDateStr) => {
    if (!expiryDateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [y, m, d] = expiryDateStr.split("-").map(Number);
    return Math.ceil((new Date(y, m - 1, d) - today) / (1000 * 60 * 60 * 24));
  };
  const expiringBookings = bookings.filter((b) => {
    const d = getDaysLeft(b.expiryDate);
    return d !== null && d <= 3;
  });

  const waitingCount = waitlist.filter((w) => w.status === "WAITING").length;
  const alertsBadge = waitingCount + expiringBookings.length;

  const notifications = [
    ...expiringBookings.map((b) => {
      const d = getDaysLeft(b.expiryDate);
      return {
        id: `exp-${b.id}-${b.expiryDate}`,
        color: "#ef4444",
        title: `Expiry Alert: ${b.studentName} (Seat #${b.seatNumber})`,
        meta: d < 0 ? `Expired ${Math.abs(d)}d ago` : d === 0 ? "Expires today" : `Expires in ${d}d (${b.expiryDate})`,
        onClick: () => { jumpToSeat(b.seatNumber, b.shift); setNotifOpen(false); },
      };
    }),
    ...bookings
      .filter((b) => !b.feePaid)
      .map((b) => {
        const net = Math.max(0, (b.feeAmount || 0) + (b.lockerFee || 0) + (b.registrationFee || 0) + (b.securityDeposit || 0) - (b.discountAmount || 0));
        const due = Math.max(0, net - (b.paidAmount || 0));
        return {
          id: `due-${b.id}-${due}`,
          color: "#f59e0b",
          title: `Fee Pending: ${b.studentName} (Seat #${b.seatNumber})`,
          meta: `Due ${formatCurrency(due)} • ${b.shift}`,
          onClick: () => { jumpToSeat(b.seatNumber, b.shift); setNotifOpen(false); },
        };
      }),
    ...waitlist
      .filter((w) => w.status === "WAITING")
      .map((w) => ({
        id: `wait-${w.id}`,
        color: "#f472b6",
        title: `${w.source === "PUBLIC_INQUIRY" ? "New Public Inquiry" : "Waitlist"}: ${w.studentName}`,
        meta: `${w.preferredShift} • ${w.phone}`,
        onClick: () => { setActiveTab("OPERATIONS"); setNotifOpen(false); },
      })),
    ...auditLogs.slice(0, 8).map((log) => ({
      id: `log-${log.id}`,
      color: "#10b981",
      title: `${log.action.replace("_", " ")} • @${log.actorUsername}`,
      meta: `${log.details} (${(log.timestamp || "").replace("T", " ").slice(0, 16)})`,
      onClick: () => { setActiveTab("SETTINGS"); setNotifOpen(false); },
    })),
  ];

  const unreadNotifCount = notifications.filter((n) => !readNotifIds.includes(n.id)).length;

  const navItems = [
    { id: "SEATS", label: "Seat Map & Bookings", icon: <Icon name="Seat" />, badge: `${occupiedCount}/${totalSeats}`, neutral: true },
    { id: "FINANCE", label: "Finance & Expenses", icon: <Icon name="Wallet" /> },
    { id: "OPERATIONS", label: "QR Gate & Waitlist", icon: <Icon name="Qr" />, badge: alertsBadge > 0 ? alertsBadge : null },
    { id: "ANALYTICS", label: "Analytics & Backup", icon: <Icon name="Chart" /> },
    { id: "SETTINGS", label: "Settings & Staff", icon: <Icon name="Settings" /> },
  ];

  const activeNavTitle = navItems.find((n) => n.id === activeTab)?.label || "Dashboard";

  const handleNavClick = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="sf-shell">
      {mobileMenuOpen && (
        <div className="sf-sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Left Collapsible Sidebar */}
      <aside className={`sf-sidebar ${sidebarCollapsed ? "collapsed" : ""} ${mobileMenuOpen ? "mobile-open" : ""}`}>
        <div className="sf-sidebar-top">
          <div className="sf-brand" style={{ minWidth: 0 }}>
            <div className="sf-logo"><Icon name="Logo" /></div>
            {!sidebarCollapsed && (
              <div style={{ minWidth: 0 }}>
                <h1 className="sf-brand-title">SeatFlow</h1>
                <p className="sf-brand-sub" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  Library SaaS
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="sf-collapse-btn"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Icon name={sidebarCollapsed ? "ChevronRight" : "ChevronLeft"} />
          </button>
        </div>

        {!sidebarCollapsed && branches.length > 1 && (
          <div style={{ marginBottom: "14px" }}>
            <div className="sf-sidebar-section-label">Active Branch</div>
            <select
              className="sf-select"
              style={{ width: "100%", minWidth: 0, padding: "8px 10px", fontSize: "12.5px" }}
              value={branchId}
              onChange={(e) => setBranchId(Number(e.target.value))}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="sf-sidebar-section-label">Navigation</div>
        <nav className="sf-sidebar-nav" aria-label="Sidebar navigation">
          {navItems.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`sf-nav-item ${activeTab === item.id ? "active" : ""}`}
              title={sidebarCollapsed ? item.label : undefined}
            >
              {item.icon}
              <span className="sf-nav-label">{item.label}</span>
              {item.badge !== null && item.badge !== undefined && (
                <span className={`sf-nav-pill ${item.neutral ? "neutral" : ""}`}>{item.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sf-sidebar-footer">
          <div className="sf-user-card">
            <div className="sf-avatar" style={{ width: "34px", height: "34px", fontSize: "13px", borderRadius: "10px" }}>
              {(session.fullName || session.username || "AD").slice(0, 2).toUpperCase()}
            </div>
            <div className="sf-user-meta" style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: "13px", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {session.fullName || session.username}
              </div>
              <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>{session.role}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="sf-btn sf-btn-dark sf-btn-sm"
            style={{ width: "100%" }}
            title="Logout"
          >
            <Icon name="Logout" />
            <span className="sf-logout-text">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="sf-main">
        <header className="sf-navbar">
          <div className="sf-navbar-inner">
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="sf-btn sf-btn-secondary sf-btn-sm sf-mobile-menu-btn"
                aria-label="Open menu"
              >
                <Icon name="Menu" />
              </button>
              <div>
                <h2 style={{ margin: 0, fontSize: "17px", fontWeight: 800, color: "var(--text-primary)" }}>{activeNavTitle}</h2>
                <p style={{ margin: 0, fontSize: "12px", color: "var(--text-muted)" }}>{currentBranch?.name || "Main Branch"}</p>
              </div>
            </div>

            <div className="sf-nav-actions">
              <div className="sf-occupancy-pill">
                <span className="sf-pulse-dot" />
                <span>{occupiedCount}/{totalSeats} ({occupancyPct}%)</span>
              </div>

              <div className="sf-notif-wrap" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="sf-notif-btn"
                  title="Notifications"
                  aria-label="Open notifications"
                >
                  <Icon name="Bell" />
                  {unreadNotifCount > 0 && (
                    <span className="sf-notif-badge">{unreadNotifCount > 9 ? "9+" : unreadNotifCount}</span>
                  )}
                </button>

                {notifOpen && (
                  <div className="sf-notif-dropdown">
                    <div className="sf-notif-head">
                      <span style={{ fontWeight: 700, fontSize: "13.5px" }}>
                        Notifications ({notifications.length})
                      </span>
                      {notifications.length > 0 && unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setReadNotifIds(notifications.map((n) => n.id))}
                          className="sf-btn sf-btn-secondary sf-btn-sm"
                          style={{ padding: "3px 8px", fontSize: "11.5px" }}
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="sf-notif-list">
                      {notifications.length === 0 ? (
                        <div style={{ padding: "24px 16px", textAlign: "center", fontSize: "13px", color: "var(--text-muted)" }}>
                          All caught up! No notifications yet.
                        </div>
                      ) : (
                        notifications.map((n) => {
                          const isRead = readNotifIds.includes(n.id);
                          return (
                            <button
                              type="button"
                              key={n.id}
                              onClick={() => {
                                if (!isRead) setReadNotifIds((prev) => [...prev, n.id]);
                                n.onClick();
                              }}
                              className="sf-notif-item"
                              style={{ opacity: isRead ? 0.65 : 1 }}
                            >
                              <span className="sf-notif-dot" style={{ background: n.color }} />
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontSize: "12.5px", fontWeight: 700 }}>{n.title}</div>
                                <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "2px" }}>{n.meta}</div>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleTheme}
                className="sf-btn sf-btn-secondary sf-btn-sm"
                title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              >
                <Icon name={theme === "dark" ? "Sun" : "Moon"} />
                <span>{theme === "dark" ? "Light" : "Dark"}</span>
              </button>

              <button
                type="button"
                onClick={() => { loadAllData(); showToast("Data refreshed"); }}
                className="sf-btn sf-btn-secondary sf-btn-sm"
              >
                <Icon name="Refresh" />
                <span>Refresh</span>
              </button>
            </div>
          </div>
        </header>

        <main className="sf-container">
          {/* Interactive Clickable KPI Strip */}
          <section className="sf-kpi-grid">
            <button
              type="button"
              onClick={() => { setActiveTab("SEATS"); setSeatFilterStatus("AVAILABLE"); }}
              className="sf-kpi-card sf-kpi-emerald sf-kpi-clickable"
              title="Click to filter available seats"
            >
              <div className="sf-kpi-top"><span className="sf-kpi-label">Available</span><span className="sf-kpi-icon"><Icon name="CheckCircle" /></span></div>
              <div className="sf-kpi-value">{availableCount}</div>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab("SEATS"); setSeatFilterStatus("ALL"); }}
              className="sf-kpi-card sf-kpi-rose sf-kpi-clickable"
              title="Click to view all seats"
            >
              <div className="sf-kpi-top"><span className="sf-kpi-label">Booked</span><span className="sf-kpi-icon"><Icon name="Users" /></span></div>
              <div className="sf-kpi-value">{occupiedCount}</div>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab("SEATS"); setSeatFilterStatus("PENDING"); }}
              className="sf-kpi-card sf-kpi-amber sf-kpi-clickable"
              title="Click to filter fee pending seats"
            >
              <div className="sf-kpi-top"><span className="sf-kpi-label">Fee Pending</span><span className="sf-kpi-icon"><Icon name="Clock" /></span></div>
              <div className="sf-kpi-value">{pendingFeeCount}</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("FINANCE")}
              className="sf-kpi-card sf-kpi-blue sf-kpi-clickable"
              title="Click to open Payment Ledger"
            >
              <div className="sf-kpi-top"><span className="sf-kpi-label">Collected</span><span className="sf-kpi-icon"><Icon name="Wallet" /></span></div>
              <div className="sf-kpi-value">{formatCurrency(totalCollected)}</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("OPERATIONS")}
              className="sf-kpi-card sf-kpi-orange sf-kpi-clickable"
              title="Click to open Due Reminder Queue"
            >
              <div className="sf-kpi-top"><span className="sf-kpi-label">Pending Dues</span><span className="sf-kpi-icon"><Icon name="Alert" /></span></div>
              <div className="sf-kpi-value">{formatCurrency(totalPending)}</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("FINANCE")}
              className="sf-kpi-card sf-kpi-pink sf-kpi-clickable"
              title="Click to open Revenue & Expenses"
            >
              <div className="sf-kpi-top"><span className="sf-kpi-label">Net Profit</span><span className="sf-kpi-icon"><Icon name="Chart" /></span></div>
              <div className="sf-kpi-value">{formatCurrency(totalCollected - totalExpenses)}</div>
            </button>
          </section>

          {/* Collapsible Expiry Alert Strip */}
          {expiringBookings.length > 0 && (
            <section className="sf-alert-banner">
              <div className="sf-alert-header" style={{ marginBottom: alertsExpanded ? "10px" : 0 }}>
                <div className="sf-alert-title">
                  <Icon name="Alert" />
                  <span>Expiry Alerts ({expiringBookings.length} {expiringBookings.length === 1 ? "Student" : "Students"})</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAlertsExpanded(!alertsExpanded)}
                  className="sf-btn sf-btn-secondary sf-btn-sm"
                >
                  {alertsExpanded ? "Hide Alerts" : "Show Alerts"}
                </button>
              </div>
              {alertsExpanded && (
                <div className="sf-alert-list sf-animate-in">
                  {expiringBookings.slice(0, 4).map((b) => {
                    const days = getDaysLeft(b.expiryDate);
                    return (
                      <div key={b.id} className="sf-alert-item">
                        <button
                          type="button"
                          onClick={() => jumpToSeat(b.seatNumber, b.shift)}
                          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", fontSize: "13.5px", color: "inherit" }}
                          title="Click to inspect this seat"
                        >
                          <strong>{b.studentName}</strong> — Seat #{b.seatNumber} ({b.shift}) •{" "}
                          <strong style={{ color: "#dc2626" }}>
                            {days < 0 ? `Expired (${Math.abs(days)}d ago)` : days === 0 ? "Expires Today!" : `${days}d left`}
                          </strong>
                        </button>
                        <button type="button" onClick={() => sendWhatsAppReminder(b, true)} className="sf-btn sf-btn-whatsapp sf-btn-sm">
                          <Icon name="WhatsApp" />
                          <span>Send Renewal Reminder</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {error && <div className="sf-error-box">{error}</div>}

          <div key={activeTab} className="sf-animate-in">
            {activeTab === "SEATS" && (
              <SeatMapTab
                branch={currentBranch}
                shifts={shifts}
                bookings={bookings}
                selectedShift={selectedShift}
                onShiftChange={setSelectedShift}
                filterStatus={seatFilterStatus}
                onFilterStatusChange={setSeatFilterStatus}
                selectedSeat={focusedSeat}
                onSelectSeat={setFocusedSeat}
                onBookSeat={handleBookSeat}
                onEditBooking={handleEditBooking}
                onRecordPayment={handleRecordPayment}
                onToggleFee={handleToggleFee}
                onRenewSeat={handleRenewSeat}
                onTransferSeat={handleTransferSeat}
                onVacateSeat={handleVacateSeat}
                onOpenReceipt={(booking) => setReceiptData({ booking, receipt: null })}
                onSendWhatsApp={sendWhatsAppReminder}
                onNotify={showToast}
                isStaff={isStaff}
                prefillStudent={prefillStudent}
                onClearPrefill={() => setPrefillStudent(null)}
              />
            )}

            {activeTab === "FINANCE" && (
              <FinanceTab
                payments={payments}
                expenses={expenses}
                bookings={bookings}
                isStaff={isStaff}
                onAddExpense={async (exp) => {
                  await apiFetch("/finance/expenses", {
                    method: "POST",
                    body: JSON.stringify({ ...exp, branchId: Number(branchId) }),
                  });
                  await loadAllData();
                  showToast(`Expense added: ${exp.title}`);
                }}
                onDeleteExpense={async (id) => {
                  try {
                    await apiFetch(`/finance/expenses/${id}`, { method: "DELETE" });
                    await loadAllData();
                    showToast("Expense removed");
                  } catch (err) {
                    setError(err.message);
                    showToast(err.message, "error");
                  }
                }}
              />
            )}

            {activeTab === "OPERATIONS" && (
              <OperationsTab
                branch={currentBranch}
                shifts={shifts}
                bookings={bookings}
                archivedBookings={archivedBookings}
                waitlist={waitlist}
                attendance={attendance}
                onNotify={showToast}
                onCheckIn={async (query) => {
                  const res = await apiFetch("/operations/attendance/checkin", {
                    method: "POST",
                    body: JSON.stringify({ branchId: Number(branchId), query }),
                  });
                  await loadAllData();
                  showToast(
                    `${res.mode === "CHECKOUT" ? "Checked out" : "Checked in"}: ${res.booking?.studentName}`,
                    res.feeAlert ? "error" : "success"
                  );
                  return res;
                }}
                onRunAutoReminders={async () => {
                  const res = await apiFetch("/operations/reminders/run", { method: "POST" });
                  await loadAllData();
                  showToast(`Auto-reminder job ran: ${res.queuedCount} queued!`);
                }}
                onReadmitStudent={handleReadmitStudent}
                onAddWaitlist={async (entry) => {
                  await apiFetch("/operations/waitlist", {
                    method: "POST",
                    body: JSON.stringify({ ...entry, branchId: Number(branchId) }),
                  });
                  await loadAllData();
                  showToast(`Added ${entry.studentName} to waitlist`);
                }}
                onUpdateWaitlistStatus={async (id, status) => {
                  await apiFetch(`/operations/waitlist/${id}/status`, {
                    method: "PUT",
                    body: JSON.stringify({ status }),
                  });
                  await loadAllData();
                  showToast("Waitlist updated");
                }}
                onDeleteWaitlist={async (id) => {
                  await apiFetch(`/operations/waitlist/${id}`, { method: "DELETE" });
                  await loadAllData();
                  showToast("Waitlist entry removed");
                }}
                onConvertWaitlist={(w) => {
                  setPrefillStudent(w);
                  if (w.preferredShift) setSelectedShift(w.preferredShift);
                  setSeatFilterStatus("AVAILABLE");
                  setFocusedSeat(null);
                  setActiveTab("SEATS");
                  showToast(`Select any available seat for ${w.studentName}`);
                }}
                onSendWhatsApp={sendWhatsAppReminder}
              />
            )}

            {activeTab === "ANALYTICS" && (
              <AnalyticsTab
                branch={currentBranch}
                shifts={shifts}
                bookings={bookings}
                payments={payments}
                expenses={expenses}
                onJumpToShift={(shiftCode) => {
                  setSelectedShift(shiftCode);
                  setActiveTab("SEATS");
                }}
              />
            )}

            {activeTab === "SETTINGS" && (
              <SettingsTab
                branch={currentBranch}
                branches={branches}
                shifts={shifts}
                auditLogs={auditLogs}
                isStaff={isStaff}
                onNotify={showToast}
                onSelectBranch={(id) => { setBranchId(id); showToast("Switched branch"); }}
                onUpdateBranch={async (id, updates) => {
                  try {
                    await apiFetch(`/branches/${id}`, { method: "PUT", body: JSON.stringify(updates) });
                    await loadAllData();
                    showToast("Branch settings saved!");
                  } catch (err) {
                    setError(err.message);
                    showToast(err.message, "error");
                  }
                }}
                onCreateBranch={async (data) => {
                  try {
                    const created = await apiFetch("/branches", { method: "POST", body: JSON.stringify(data) });
                    await loadAllData();
                    showToast(`Branch created: ${created.name}`);
                    return created;
                  } catch (err) {
                    setError(err.message);
                    showToast(err.message, "error");
                    return null;
                  }
                }}
                onSaveShift={async (bId, shift) => {
                  try {
                    await apiFetch(`/branches/${bId}/shifts`, { method: "POST", body: JSON.stringify(shift) });
                    await loadAllData();
                    showToast(`Shift saved: ${shift.label}`);
                  } catch (err) {
                    setError(err.message);
                    showToast(err.message, "error");
                  }
                }}
                onDeleteShift={async (bId, sId) => {
                  try {
                    await apiFetch(`/branches/${bId}/shifts/${sId}`, { method: "DELETE" });
                    await loadAllData();
                    showToast("Shift removed");
                  } catch (err) {
                    setError(err.message);
                    showToast(err.message, "error");
                  }
                }}
              />
            )}
          </div>
        </main>

        {/* App Footer */}
        <footer className="sf-footer">
          <div className="sf-footer-inner">
            <div className="sf-footer-left">
              <div className="sf-footer-brand">
                <div className="sf-logo" style={{ width: "28px", height: "28px", borderRadius: "8px" }}>
                  <Icon name="Logo" />
                </div>
                <span className="sf-footer-title">SeatFlow</span>
                <span className="sf-footer-tagline">— Manage your library seats &amp; shifts, smartly.</span>
              </div>
              <div className="sf-footer-pills">
                <span className="sf-footer-pill" style={{ cursor: "default" }}>
                  <span style={{ color: "#f59e0b" }}>⚡</span> v2.0
                </span>
                <button type="button" onClick={onToggleTheme} className="sf-footer-pill">
                  <Icon name={theme === "dark" ? "Sun" : "Moon"} />
                  <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                </button>
                <button type="button" onClick={() => setActiveTab("FINANCE")} className="sf-footer-pill">
                  <Icon name="Download" />
                  <span>PDF &amp; CSV Export</span>
                </button>
                <button type="button" onClick={() => setActiveTab("ANALYTICS")} className="sf-footer-pill">
                  <Icon name="Chart" />
                  <span>Charts</span>
                </button>
              </div>
            </div>

            <div className="sf-footer-right">
              <div>
                Crafted with <span style={{ color: "#ef4444" }}>♥</span> by{" "}
                <span className="sf-footer-author">Mr. Shekhar Kumar</span>
              </div>
              <div className="sf-footer-copy">© 2026 SeatFlow · All rights reserved</div>
            </div>
          </div>
        </footer>
      </div>

      {receiptData && (
        <ReceiptModal
          booking={receiptData.booking}
          receipt={receiptData.receipt}
          branch={currentBranch}
          onClose={() => setReceiptData(null)}
        />
      )}

      {toasts.length > 0 && (
        <div className="sf-toast-stack" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`sf-toast sf-toast-${t.type}`}>
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                style={{ background: "none", border: "none", color: "#fff", cursor: "pointer", fontSize: "15px", lineHeight: 1 }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
