import { useEffect, useState } from "react";
import { api, money } from "../api.js";

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/dashboard").then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading...</p>;

  return (
    <div>
      <h1>Dashboard</h1>

      <div className="cards">
        <div className="card"><span>Total sales</span><b>{money(data.total_sales)}</b></div>
        <div className="card"><span>Total orders</span><b>{data.total_orders}</b></div>
        <div className="card"><span>Completed</span><b>{data.completed}</b></div>
        <div className="card warn"><span>Waiting for approval</span><b>{data.pending}</b></div>
        <div className="card"><span>Rejected</span><b>{data.rejected}</b></div>
        <div className="card"><span>Products</span><b>{data.products}</b></div>
        <div className="card"><span>Customers</span><b>{data.customers}</b></div>
      </div>

      <p className="note">Orders above {money(data.approval_limit)} need manager approval.</p>

      <div className="two-col">
        <div>
          <h3>Recent orders</h3>
          <table>
            <thead><tr><th>#</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              {data.recent_orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.id}</td>
                  <td>{o.customer}</td>
                  <td>{money(o.total)}</td>
                  <td><span className={"badge " + o.status}>{o.status.replace("_", " ")}</span></td>
                </tr>
              ))}
              {data.recent_orders.length === 0 && <tr><td colSpan="4">No orders yet</td></tr>}
            </tbody>
          </table>
        </div>

        <div>
          <h3>Low stock (≤ {data.low_stock_limit})</h3>
          <table>
            <thead><tr><th>Product</th><th>SKU</th><th>Stock</th></tr></thead>
            <tbody>
              {data.low_stock.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.sku}</td>
                  <td className={p.stock === 0 ? "error" : ""}>{p.stock}</td>
                </tr>
              ))}
              {data.low_stock.length === 0 && <tr><td colSpan="3">All products have enough stock</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
