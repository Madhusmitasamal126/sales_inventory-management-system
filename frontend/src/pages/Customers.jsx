import { useEffect, useState } from "react";
import { api } from "../api.js";
import { getUser } from "../App.jsx";

const emptyForm = { name: "", email: "", phone: "", address: "" };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const user = getUser();

  function load() {
    api("/customers").then(setCustomers).catch((e) => setError(e.message));
  }
  useEffect(load, []);

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    // send empty email as null so the backend does not complain
    const body = { ...form, email: form.email || null };
    try {
      if (editId) await api("/customers/" + editId, "PUT", body);
      else await api("/customers", "POST", body);
      setForm(emptyForm);
      setEditId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function edit(c) {
    setEditId(c.id);
    setForm({ name: c.name, email: c.email || "", phone: c.phone || "", address: c.address || "" });
    window.scrollTo(0, 0);
  }

  async function remove(id) {
    if (!window.confirm("Delete this customer?")) return;
    try {
      await api("/customers/" + id, "DELETE");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <h1>Customers</h1>
      {error && <p className="error">{error}</p>}

      <form className="form-row" onSubmit={save}>
        <input name="name" placeholder="Name" value={form.name} onChange={change} required />
        <input name="email" type="email" placeholder="Email" value={form.email} onChange={change} />
        <input name="phone" placeholder="Phone" value={form.phone} onChange={change} />
        <input name="address" placeholder="Address" value={form.address} onChange={change} />
        <button className="btn" type="submit">{editId ? "Update customer" : "Add customer"}</button>
        {editId && (
          <button type="button" className="btn gray" onClick={() => { setEditId(null); setForm(emptyForm); }}>
            Cancel
          </button>
        )}
      </form>

      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Address</th><th></th></tr></thead>
        <tbody>
          {customers.map((c) => (
            <tr key={c.id}>
              <td>{c.name}</td>
              <td>{c.email}</td>
              <td>{c.phone}</td>
              <td>{c.address}</td>
              <td className="actions">
                <button className="btn small" onClick={() => edit(c)}>Edit</button>
                {user.role === "manager" && (
                  <button className="btn small red" onClick={() => remove(c.id)}>Delete</button>
                )}
              </td>
            </tr>
          ))}
          {customers.length === 0 && <tr><td colSpan="5">No customers yet. Add your first customer above.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
