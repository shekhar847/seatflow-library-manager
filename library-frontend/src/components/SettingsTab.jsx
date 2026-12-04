import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../api";

function BranchSettingsForm({ branch, isStaff, onUpdateBranch, onSaved }) {
  const [name, setName] = useState(branch?.name || "");
  const [address, setAddress] = useState(branch?.address || "");
  const [totalSeats, setTotalSeats] = useState(branch?.totalSeats || 30);
  const [upiId, setUpiId] = useState(branch?.upiId || "");
  const [wifiSsid, setWifiSsid] = useState(branch?.wifiSsid || "");
  const [wifiPassword, setWifiPassword] = useState(branch?.wifiPassword || "");
  const [noticeMessage, setNoticeMessage] = useState(branch?.noticeMessage || "");
  const [seatTagNum, setSeatTagNum] = useState("1");
  const [seatTagType, setSeatTagType] = useState("AC");
  const [saving, setSaving] = useState(false);

  const handleSaveBranch = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onUpdateBranch(branch.id, {
        name,
        address,
        totalSeats: Number(totalSeats),
        upiId,
        wifiSsid,
        wifiPassword,
        noticeMessage,
      });
      onSaved("Branch settings saved!");
    } finally {
      setSaving(false);
    }
  };

  const handleTagSeat = async () => {
    let parsed = {};
    try {
      parsed = branch?.seatCategoriesJson ? JSON.parse(branch.seatCategoriesJson) : {};
    } catch {
      parsed = {};
    }
    if (seatTagType === "STANDARD") {
      delete parsed[String(seatTagNum)];
    } else {
      parsed[String(seatTagNum)] = seatTagType;
    }
    await onUpdateBranch(branch.id, { seatCategoriesJson: JSON.stringify(parsed) });
    onSaved(`Seat #${seatTagNum} set to ${seatTagType}`);
  };

  return (
    <div className="sf-inspector-body">
      <form onSubmit={handleSaveBranch} className="sf-form">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 130px", gap: "10px" }}>
          <label className="sf-field">
            <span className="sf-label">Branch Name</span>
            <input className="sf-input" value={name} onChange={(e) => setName(e.target.value)} disabled={isStaff} required />
          </label>
          <label className="sf-field">
            <span className="sf-label">Total Seats</span>
            <input className="sf-input" type="number" min="1" max="500" value={totalSeats} onChange={(e) => setTotalSeats(e.target.value)} disabled={isStaff} required />
          </label>
        </div>
        <label className="sf-field">
          <span className="sf-label">Library Address</span>
          <input className="sf-input" value={address} onChange={(e) => setAddress(e.target.value)} disabled={isStaff} />
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
          <label className="sf-field">
            <span className="sf-label">UPI ID (for QR)</span>
            <input className="sf-input" value={upiId} onChange={(e) => setUpiId(e.target.value)} disabled={isStaff} />
          </label>
          <label className="sf-field">
            <span className="sf-label">Wi-Fi Name</span>
            <input className="sf-input" value={wifiSsid} onChange={(e) => setWifiSsid(e.target.value)} disabled={isStaff} />
          </label>
          <label className="sf-field">
            <span className="sf-label">Wi-Fi Password</span>
            <input className="sf-input" value={wifiPassword} onChange={(e) => setWifiPassword(e.target.value)} disabled={isStaff} />
          </label>
        </div>
        <label className="sf-field">
          <span className="sf-label">Notice Board Message</span>
          <input className="sf-input" value={noticeMessage} onChange={(e) => setNoticeMessage(e.target.value)} disabled={isStaff} />
        </label>
        {!isStaff && (
          <button type="submit" className="sf-btn sf-btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save Library Settings"}
          </button>
        )}
      </form>

      {!isStaff && (
        <div style={{ marginTop: "18px", paddingTop: "14px", borderTop: "1px dashed #e2e8f0" }}>
          <div className="sf-label" style={{ marginBottom: "8px" }}>Seat Category Tagging (AC / Cabin / Standard)</div>
          <div style={{ display: "flex", gap: "8px" }}>
            <input className="sf-input" type="number" min="1" max={totalSeats} value={seatTagNum} onChange={(e) => setSeatTagNum(e.target.value)} style={{ maxWidth: "110px" }} />
            <select className="sf-select" value={seatTagType} onChange={(e) => setSeatTagType(e.target.value)}>
              <option value="STANDARD">Standard</option>
              <option value="AC">AC Zone</option>
              <option value="CABIN">Private Cabin</option>
            </select>
            <button type="button" onClick={handleTagSeat} className="sf-btn sf-btn-secondary sf-btn-sm">Apply Tag</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SettingsTab({
  branch,
  branches,
  shifts,
  auditLogs,
  isStaff,
  onNotify,
  onUpdateBranch,
  onCreateBranch,
  onSaveShift,
  onDeleteShift,
  onSelectBranch,
}) {
  const [savedNotice, setSavedNotice] = useState("");

  // New Shift form
  const [shiftLabel, setShiftLabel] = useState("");
  const [shiftTiming, setShiftTiming] = useState("");
  const [shiftFee, setShiftFee] = useState(400);
  const [shiftFullDay, setShiftFullDay] = useState(false);

  // New Branch form
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchSeats, setNewBranchSeats] = useState(40);

  // Staff list
  const [staffList, setStaffList] = useState([]);
  const [staffUsername, setStaffUsername] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffFullName, setStaffFullName] = useState("");
  const [staffRole, setStaffRole] = useState("STAFF");

  // Change Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const loadStaff = useCallback(async () => {
    if (isStaff) return;
    try {
      const list = await apiFetch("/staff");
      setStaffList(list);
    } catch {
      // ignore
    }
  }, [isStaff]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (isStaff) return;
      try {
        const list = await apiFetch("/staff");
        if (active) setStaffList(list);
      } catch {
        // ignore
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [isStaff]);

  const showSaved = (msg) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(""), 2500);
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/staff", {
        method: "POST",
        body: JSON.stringify({
          username: staffUsername,
          password: staffPassword,
          fullName: staffFullName,
          role: staffRole,
          branchId: branch.id,
        }),
      });
      setStaffUsername("");
      setStaffPassword("");
      setStaffFullName("");
      onNotify?.(`Added staff user @${staffUsername}`);
      loadStaff();
    } catch (err) {
      onNotify?.(err.message, "error");
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      onNotify?.("Password updated successfully!");
    } catch (err) {
      onNotify?.(err.message, "error");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {isStaff && (
        <div className="sf-error-box" style={{ marginBottom: 0 }}>
          You are logged in with the <strong>STAFF</strong> role. Only the <strong>OWNER</strong> can modify branch settings, shifts, or staff accounts.
        </div>
      )}

      {savedNotice && (
        <div style={{ padding: "10px 14px", background: "var(--emerald-soft)", border: "1px solid var(--emerald-border)", color: "var(--emerald)", borderRadius: "10px", fontWeight: 700 }}>
          {savedNotice}
        </div>
      )}

      <div className="sf-workspace">
        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Library Setup, Seats, UPI &amp; Wi-Fi</h2>
              <p className="sf-card-subtitle">Total seats (30, 50, 100+), UPI QR ID, and student portal details</p>
            </div>
          </div>
          <BranchSettingsForm
            key={branch?.id || "default"}
            branch={branch}
            isStaff={isStaff}
            onUpdateBranch={onUpdateBranch}
            onSaved={showSaved}
          />
        </div>

        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Custom Shifts &amp; Multi-Branch</h2>
              <p className="sf-card-subtitle">Add night shifts or custom hourly slots</p>
            </div>
          </div>
          <div className="sf-inspector-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {shifts.map((s) => (
                <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", background: "var(--bg-subtle)", borderRadius: "8px", border: "1px solid var(--border-subtle)" }}>
                  <div>
                    <strong>{s.label}</strong> <span style={{ fontSize: "12px", color: "#64748b" }}>({s.timing})</span>
                  </div>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <span className="sf-badge sf-badge-brand">₹{s.fee}</span>
                    {!isStaff && shifts.length > 1 && (
                      <button type="button" onClick={() => onDeleteShift(branch.id, s.id)} className="sf-btn sf-btn-danger sf-btn-sm" style={{ padding: "3px 7px" }}>×</button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {!isStaff && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onSaveShift(branch.id, {
                    label: shiftLabel,
                    timing: shiftTiming,
                    fee: Number(shiftFee),
                    fullDay: shiftFullDay,
                  });
                  setShiftLabel("");
                  setShiftTiming("");
                }}
                className="sf-form"
                style={{ padding: "12px", background: "var(--bg-subtle)", borderRadius: "10px", border: "1px solid var(--border-subtle)" }}
              >
                <div className="sf-label">Add Custom Shift (e.g. Night Shift)</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <input className="sf-input" placeholder="Shift Label" value={shiftLabel} onChange={(e) => setShiftLabel(e.target.value)} required />
                  <input className="sf-input" placeholder="Timing" value={shiftTiming} onChange={(e) => setShiftTiming(e.target.value)} required />
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <input className="sf-input" type="number" placeholder="Fee" value={shiftFee} onChange={(e) => setShiftFee(e.target.value)} required style={{ maxWidth: "110px" }} />
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px" }}>
                    <input type="checkbox" checked={shiftFullDay} onChange={(e) => setShiftFullDay(e.target.checked)} />
                    Blocks full day?
                  </label>
                  <button type="submit" className="sf-btn sf-btn-primary sf-btn-sm" style={{ marginLeft: "auto" }}>+ Shift</button>
                </div>
              </form>
            )}

            {!isStaff && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const created = await onCreateBranch({ name: newBranchName, totalSeats: Number(newBranchSeats) });
                  setNewBranchName("");
                  if (created?.id) onSelectBranch(created.id);
                }}
                style={{ paddingTop: "10px", borderTop: "1px dashed #e2e8f0" }}
              >
                <div className="sf-label" style={{ marginBottom: "6px" }}>Create New Branch ({branches.length} active)</div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input className="sf-input" placeholder="Branch Name" value={newBranchName} onChange={(e) => setNewBranchName(e.target.value)} required />
                  <input className="sf-input" type="number" min="5" value={newBranchSeats} onChange={(e) => setNewBranchSeats(e.target.value)} style={{ maxWidth: "80px" }} />
                  <button type="submit" className="sf-btn sf-btn-dark sf-btn-sm">+ Branch</button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Staff Accounts, Change Password & Audit Log */}
      <div className="sf-workspace">
        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Staff Role Management &amp; Security</h2>
              <p className="sf-card-subtitle">Staff can book seats &amp; collect fees — delete/vacate is restricted</p>
            </div>
          </div>
          <div className="sf-inspector-body" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {!isStaff && (
              <form onSubmit={handleAddStaff} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 100px auto", gap: "8px" }}>
                <input className="sf-input" placeholder="Full Name" value={staffFullName} onChange={(e) => setStaffFullName(e.target.value)} required />
                <input className="sf-input" placeholder="Username" value={staffUsername} onChange={(e) => setStaffUsername(e.target.value)} required />
                <input className="sf-input" type="password" placeholder="Password" value={staffPassword} onChange={(e) => setStaffPassword(e.target.value)} required />
                <select className="sf-select" style={{ minWidth: 0 }} value={staffRole} onChange={(e) => setStaffRole(e.target.value)}>
                  <option value="STAFF">STAFF</option>
                  <option value="OWNER">OWNER</option>
                </select>
                <button type="submit" className="sf-btn sf-btn-primary sf-btn-sm">+ Add</button>
              </form>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {staffList.map((u) => (
                <div key={u.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", background: "var(--bg-subtle)", borderRadius: "10px", border: "1px solid var(--border-subtle)" }}>
                  <div>
                    <strong>{u.fullName}</strong> <span style={{ fontSize: "12px", color: "#64748b" }}>@{u.username}</span>
                  </div>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <span className={`sf-badge ${u.role === "OWNER" ? "sf-badge-brand" : "sf-badge-pending"}`}>{u.role}</span>
                    {!isStaff && u.username !== "admin" && (
                      <button
                        type="button"
                        onClick={() => apiFetch(`/staff/${u.id}/toggle`, { method: "PUT" }).then(loadStaff)}
                        className="sf-btn sf-btn-secondary sf-btn-sm"
                      >
                        {u.active ? "Disable" : "Enable"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {isStaff && <div style={{ fontSize: "13px", color: "#64748b" }}>Contact the library owner to manage staff accounts.</div>}
            </div>

            <form onSubmit={handleChangePassword} style={{ paddingTop: "12px", borderTop: "1px dashed var(--border-subtle)" }}>
              <div className="sf-label" style={{ marginBottom: "8px" }}>Change Your Account Password</div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <input className="sf-input" type="password" placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required style={{ flex: 1, minWidth: "150px" }} />
                <input className="sf-input" type="password" minLength={6} placeholder="New password (min 6 chars)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required style={{ flex: 1, minWidth: "160px" }} />
                <button type="submit" className="sf-btn sf-btn-secondary sf-btn-sm">Update Password</button>
              </div>
            </form>
          </div>
        </div>

        <div className="sf-card">
          <div className="sf-card-header">
            <div>
              <h2 className="sf-card-title">Security Audit Log ({auditLogs.length})</h2>
              <p className="sf-card-subtitle">Track who created bookings, renewals, or fee changes</p>
            </div>
          </div>
          <div className="sf-inspector-body" style={{ maxHeight: "340px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px" }}>
            {auditLogs.map((log) => (
              <div key={log.id} style={{ padding: "8px 10px", background: "var(--bg-subtle)", borderRadius: "8px", border: "1px solid var(--border-subtle)", fontSize: "12.5px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                  <span>{log.action} • @{log.actorUsername} ({log.actorRole})</span>
                  <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>{(log.timestamp || "").replace("T", " ").slice(0, 16)}</span>
                </div>
                <div style={{ color: "var(--text-secondary)", marginTop: "2px" }}>{log.details}</div>
              </div>
            ))}
            {auditLogs.length === 0 && <div style={{ color: "#64748b", fontSize: "13px" }}>No audit events recorded yet.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
