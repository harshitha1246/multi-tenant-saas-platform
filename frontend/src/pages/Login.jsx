import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "../api/auth.api";
import "./Register.css";

export default function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "", tenantSubdomain: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.email || !form.password) {
      setError("Email and password are required");
      return;
    }

    try {
      setLoading(true);
      const payload = {
        email: form.email.trim().toLowerCase(),
        password: form.password,
      };

      const normalizedSubdomain = form.tenantSubdomain.trim().toLowerCase();
      if (normalizedSubdomain) {
        payload.tenantSubdomain = normalizedSubdomain;
      }

      const data = await login(payload);
      console.log("Login success:", data);

      const token = data?.data?.token;
      const user = data?.data?.user;
      if (!token || !user) {
        throw new Error("Invalid login response");
      }

      localStorage.setItem("token", String(token));
      localStorage.setItem("user", JSON.stringify(user));
      localStorage.setItem("tenantId", user.tenantId ? String(user.tenantId) : "");
      localStorage.setItem("role", user.role ? String(user.role) : "");

      navigate("/dashboard", { replace: true });
      window.location.assign("/dashboard");
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-wrapper">
      <div className="register-card">
        <h2>Login</h2>
        <p className="auth-subtitle">Sign in with credentials. Tenant users/admins must provide subdomain; super admin can leave it empty.</p>
        {error && <p className="error">{error}</p>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <input
              name="tenantSubdomain"
              placeholder="Subdomain (optional for super admin)"
              value={form.tenantSubdomain}
              onChange={handleChange}
            />
          </div>
          <div className="form-group">
            <input
              type="email"
              name="email"
              placeholder="Email"
              value={form.email}
              onChange={handleChange}
            />
          </div>
          <div className="form-group">
            <input
              type="password"
              name="password"
              placeholder="Password"
              value={form.password}
              onChange={handleChange}
            />
          </div>
          <button type="submit">{loading ? "Logging in..." : "Login"}</button>
        </form>
        <div className="login-link">
          New organization?{" "}
          <span className="switch-link" onClick={() => navigate("/register")}>Create tenant account</span>
        </div>
      </div>
    </div>
  );
}
