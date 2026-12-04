const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080/api";

export const getAuthSession = () => {
  try {
    const raw = localStorage.getItem("seatflow_session");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.token) return parsed;
    }
  } catch {
    // ignore invalid storage
  }
  return null;
};

export const setAuthSession = (session) => {
  if (!session) {
    localStorage.removeItem("seatflow_session");
    localStorage.removeItem("seatflow_admin");
    return;
  }
  localStorage.setItem("seatflow_session", JSON.stringify(session));
  localStorage.setItem("seatflow_admin", "true");
};

export async function apiFetch(path, options = {}) {
  const session = getAuthSession();
  const headers = {
    "Content-Type": "application/json",
    ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && !path.startsWith("/auth/login")) {
    setAuthSession(null);
    window.dispatchEvent(new Event("seatflow:unauthorized"));
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed (${res.status})`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return res.json();
  }
  return res.text();
}

export const formatCurrency = (val) => `₹${Number(val || 0).toLocaleString("en-IN")}`;

export const downloadCSV = (filename, headers, rows) => {
  const escapeCell = (cell) => {
    const str = String(cell ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
