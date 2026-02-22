// src/components/UserModal.jsx
import { useState, useEffect } from "react";
import { createUser, updateUser } from "../api/users.api";
import "./Modal.css";

export default function UserModal({ editUser, tenantId, onClose, onSave }) {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "user",
    isActive: true,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (editUser) {
      setForm({
        fullName: editUser.fullName || editUser.name || "",
        email: editUser.email || "",
        password: "",
        role: editUser.role || "user",
        isActive: editUser.isActive ?? true,
      });
    }
  }, [editUser]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.fullName || !form.email || (!editUser && !form.password)) {
      setError("Name, email, and password are required");
      return;
    }

    try {
      setLoading(true);
      if (editUser) {
        await updateUser(editUser.id, form);
      } else {
        await createUser(tenantId, form);
      }
      onSave();
      onClose();
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || "Failed to save user");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-content">
        <h3 className="modal-title">{editUser ? "Edit User" : "Add User"}</h3>
        {error && <p className="modal-error">{error}</p>}
        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <input name="fullName" placeholder="Full Name" value={form.fullName} onChange={handleChange} />
          </div>
          <div className="form-group">
            <input name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} />
          </div>
          {!editUser && (
            <div className="form-group">
              <input name="password" type="password" placeholder="Password" value={form.password} onChange={handleChange} />
            </div>
          )}
          <div className="form-group">
            <select name="role" value={form.role} onChange={handleChange}>
              <option value="user">User</option>
              <option value="tenant_admin">Admin</option>
            </select>
          </div>
          <div className="checkbox-group">
            <input type="checkbox" name="isActive" checked={form.isActive} onChange={handleChange} />
            <label>Active</label>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-muted" onClick={onClose}>Cancel</button>
            <button type="submit">{loading ? "Saving..." : "Save"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
