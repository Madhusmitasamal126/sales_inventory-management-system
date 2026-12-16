import { useEffect, useState } from "react";
import { api, money } from "../api.js";
import { getUser } from "../App.jsx";

// pendingOnly = true is used by the Approvals page
export default function Orders({ pendingOnly = false }) {
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState(pendingOnly ? "PENDING_APPROVAL" : "");
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");
  const user = getUser();

  function load() {
    const query = status ? "?status=" + status : "";
    api("/orders" + query).then(setOrders).catch((e) => setError(e.message));
  }
  useEffect(load, [status]);

  async function approve(id) {
    if (!window.confirm("Approve order #" + id + "?")) return;
    setError("");
    try {
      await api(`/orders/${id}/approve`, "POST");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function reject(id) {
    const reason = window.prompt("Why are you rejecting order #" + id + "?");
    if (!reason) return;
    setError("");
    try {
      await api(`/orders/${id}/reject`, "POST", { reason });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <h1>{pendingOnly ? "Approvals" : "Orders"}</h1>
      {error && <p className="error">{error}</p>}

      {!pendingOnly && (
        <div className="filter">
          <label>Status: </label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="PENDING_APPROVAL">Waiting for approval</option>
            <option value="COMPLETED">Completed</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      )}

      <table>
        <thead>
          <tr><th>#</th><th>Customer</th><th>Created by</th><th>Date</th><th>Total</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <>
              <tr key={o.id}>
                <td>{o.id}</td>
                <td>{o.customer}</td>
                <td>{o.created_by}</td>
                <td>{new Date(o.created_at + "Z").toLocaleDateString()}</td>
                <td>{money(o.total)}</td>
                <td><span className={"badge " + o.status}>{o.status.replace("_", " ")}</span></td>
                <td className="actions">
                  <button className="btn small gray" onClick={() => setOpen(open === o.id ? null : o.id)}>
                    {open === o.id ? "Hide" : "Details"}
                  </button>
                  {user.role === "manager" && o.status === "PENDING_APPROVAL" && (
                    <>
                      <button className="btn small green" onClick={() => approve(o.id)}>Approve</button>
                      <button className="btn small red" onClick={() => reject(o.id)}>Reject</button>
                    </>
                  )}
                </td>
              </tr>
              {open === o.id && (
                <tr key={o.id + "d"} className="details">
                  <td colSpan="7">
                    {o.items.map((i, idx) => (
                      <div key={idx}>{i.product} × {i.quantity} @ {money(i.price)}</div>
                    ))}
                    {o.reject_reason && <p className="error">Rejected: {o.reject_reason}</p>}
                  </td>
                </tr>
              )}
            </>
          ))}
          {orders.length === 0 && <tr><td colSpan="7">No orders found</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
