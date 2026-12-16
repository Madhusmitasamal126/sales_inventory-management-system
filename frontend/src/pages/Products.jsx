import { useEffect, useState } from "react";
import { api, money } from "../api.js";
import { getUser } from "../App.jsx";

const emptyForm = { sku: "", name: "", price: "", stock: "" };

export default function Products() {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const user = getUser();

  function load() {
    api("/products").then(setProducts).catch((e) => setError(e.message));
  }
  useEffect(load, []);

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    const body = {
      sku: form.sku.trim(),
      name: form.name.trim(),
      price: Number(form.price),
      stock: Number(form.stock),
    };
    try {
      if (editId) await api("/products/" + editId, "PUT", body);
      else await api("/products", "POST", body);
      setForm(emptyForm);
      setEditId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function edit(p) {
    setEditId(p.id);
    setForm({ sku: p.sku, name: p.name, price: p.price, stock: p.stock });
    window.scrollTo(0, 0);
  }

  async function remove(id) {
    if (!window.confirm("Delete this product?")) return;
    try {
      await api("/products/" + id, "DELETE");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <h1>Products</h1>
      {error && <p className="error">{error}</p>}

      <form className="form-row" onSubmit={save}>
        <input name="sku" placeholder="SKU" value={form.sku} onChange={change} required />
        <input name="name" placeholder="Product name" value={form.name} onChange={change} required />
        <input name="price" type="number" step="0.01" min="0.01" placeholder="Price" value={form.price} onChange={change} required />
        <input name="stock" type="number" min="0" placeholder="Stock" value={form.stock} onChange={change} required />
        <button className="btn" type="submit">{editId ? "Update product" : "Add product"}</button>
        {editId && (
          <button type="button" className="btn gray" onClick={() => { setEditId(null); setForm(emptyForm); }}>
            Cancel
          </button>
        )}
      </form>

      <table>
        <thead><tr><th>SKU</th><th>Name</th><th>Price</th><th>Stock</th><th></th></tr></thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>{p.sku}</td>
              <td>{p.name}</td>
              <td>{money(p.price)}</td>
              <td className={p.stock === 0 ? "error" : ""}>{p.stock}</td>
              <td className="actions">
                <button className="btn small" onClick={() => edit(p)}>Edit</button>
                {user.role === "manager" && (
                  <button className="btn small red" onClick={() => remove(p.id)}>Delete</button>
                )}
              </td>
            </tr>
          ))}
          {products.length === 0 && <tr><td colSpan="5">No products yet. Add your first product above.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
