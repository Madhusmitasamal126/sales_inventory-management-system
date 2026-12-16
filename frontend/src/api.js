// One small helper for all API calls

export async function api(path, method = "GET", body = null) {
  const token = localStorage.getItem("token");
  const res = await fetch("/api" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : null,
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && path !== "/login") {
    localStorage.clear();
    window.location.href = "/login";
  }

  if (!res.ok) {
    // FastAPI sends errors as { detail: "..." } or { detail: [ {msg} ] }
    let message = "Something went wrong";
    if (typeof data.detail === "string") message = data.detail;
    else if (Array.isArray(data.detail)) message = data.detail.map((d) => d.msg).join(", ");
    throw new Error(message);
  }
  return data;
}

export const money = (n) =>
  Number(n).toLocaleString("en-IN", { style: "currency", currency: "INR" });
