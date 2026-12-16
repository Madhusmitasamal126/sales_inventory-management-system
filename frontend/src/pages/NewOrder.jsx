import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, money } from "../api.js";

export default function NewOrder() {
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [lines, setLines] = useState([{ product_id: "", quantity: 1 }]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api("/customers").then(setCustomers);
    api("/products").then(setProducts);
  }, []);

  function updateLine(index, field, value) {
    const copy = [...lines];
    copy[index] = { ...copy[index], [field]: value };
    setLines(copy);
  }

  function removeLine(index) {
    setLines(lines.filter((_, i) => i !== index));
  }

  function findProduct(id) {
    return products.find((p) => p.id === Number(id));
  }

  const total = lines.reduce((sum, l) => {
    const p = findProduct(l.product_id);
    return p ? sum + p.price * Number(l.quantity || 0) : sum;
  }, 0);

  async function submit(e) {
    e.preventDefault();
    setError("");

    if (!customerId) return setError("Please choose a customer");
    const items = lines.filter((l) => l.product_id);
    if (items.length === 0) return setError("Add at least one product");

    // check stock on screen first (the server checks again)
    for (const l of items) {
      const p = findProduct(l.product_id);
      if (Number(l.quantity) < 1) return setError("Quantity must be at least 1");
      if (Number(l.quantity) > p.stock) {
        return setError(`Only ${p.stock} of ${p.name} in stock`);
      }
    }

    setSaving(true);
    try {
      const order = await api("/orders", "POST", {
        customer_id: Number(customerId),
        items: items.map((l) => ({
          product_id: Number(l.product_id),
          quantity: Number(l.quantity),
        })),
      });
      alert(
        order.status === "COMPLETED"
          ? `Order #${order.id} completed.`
          : `Order #${order.id} needs manager approval. An email was sent to the manager.`
      );
      navigate("/orders");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1>New order</h1>
      {error && <p className="error">{error}</p>}

      <form onSubmit={submit} className="order-form">
        <label>Customer</label>
        <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
          <option value="">Choose a customer</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <h3>Products</h3>
        {lines.map((line, i) => {
          const p = findProduct(line.product_id);
          return (
            <div className="line" key={i}>
              <select value={line.product_id} onChange={(e) => updateLine(i, "product_id", e.target.value)}>
                <option value="">Choose a product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.stock === 0}>
                    {p.name} ({p.stock} in stock)
                  </option>
                ))}
              </select>
              <input type="number" min="1" value={line.quantity} onChange={(e) => updateLine(i, "quantity", e.target.value)} />
              <span className="line-total">{p ? money(p.price * Number(line.quantity || 0)) : "-"}</span>
              {lines.length > 1 && (
                <button type="button" className="btn small red" onClick={() => removeLine(i)}>Remove</button>
              )}
            </div>
          );
        })}

        <button type="button" className="btn gray" onClick={() => setLines([...lines, { product_id: "", quantity: 1 }])}>
          Add another product
        </button>

        <h2 className="total">Total: {money(total)}</h2>
        <button className="btn" type="submit" disabled={saving}>
          {saving ? "Saving..." : "Create order"}
        </button>
      </form>
    </div>
  );
}
