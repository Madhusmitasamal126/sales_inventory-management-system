import { Routes, Route, Navigate, NavLink, useNavigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Products from "./pages/Products.jsx";
import Customers from "./pages/Customers.jsx";
import Orders from "./pages/Orders.jsx";
import NewOrder from "./pages/NewOrder.jsx";

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

function Layout({ children }) {
  const user = getUser();
  const navigate = useNavigate();

  function logout() {
    localStorage.clear();
    navigate("/login");
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>Sales & Stock</h2>
        <nav>
          <NavLink to="/">Dashboard</NavLink>
          <NavLink to="/orders/new">New order</NavLink>
          <NavLink to="/orders" end>Orders</NavLink>
          {user.role === "manager" && <NavLink to="/approvals">Approvals</NavLink>}
          <NavLink to="/products">Products</NavLink>
          <NavLink to="/customers">Customers</NavLink>
        </nav>
        <div className="user-box">
          <div>{user.name}</div>
          <small>{user.role}</small>
          <button onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

// Only logged-in users can open these pages
function Protected({ children }) {
  if (!localStorage.getItem("token") || !getUser()) return <Navigate to="/login" />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/products" element={<Protected><Products /></Protected>} />
      <Route path="/customers" element={<Protected><Customers /></Protected>} />
      <Route path="/orders" element={<Protected><Orders /></Protected>} />
      <Route path="/orders/new" element={<Protected><NewOrder /></Protected>} />
      <Route path="/approvals" element={<Protected><Orders pendingOnly /></Protected>} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
