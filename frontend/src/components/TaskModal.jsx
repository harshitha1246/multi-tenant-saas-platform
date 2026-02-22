// src/components/TaskModal.jsx

import { useState, useEffect } from "react";
import {
  createTask,
  updateTask,
} from "../api/tasks.api"; // make sure this API file exists
import "./Modal.css";

export default function TaskModal({ editTask, projectId, onClose, onSave }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    status: "todo",
    priority: "medium",
    assignedUser: "",
    dueDate: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Populate form if editing
  useEffect(() => {
    if (editTask) {
      setForm({
        title: editTask.title || "",
        description: editTask.description || "",
        status: editTask.status || "todo",
        priority: editTask.priority || "medium",
        assignedUser: editTask.assignedTo?.id || "",
        dueDate: editTask.dueDate ? editTask.dueDate.split("T")[0] : "",
      });
    }
  }, [editTask]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError("Task title is required");
      return;
    }

    setLoading(true);
    setError("");

    const payload = {
      title: form.title,
      description: form.description,
      status: form.status,
      priority: form.priority,
      assignedTo: form.assignedUser || null,
      dueDate: form.dueDate || null,
    };

    try {
      if (editTask) {
        await updateTask(editTask.id, payload);
      } else {
        await createTask(projectId, payload);
      }
      onSave(); // refresh tasks in ProjectDetails
      onClose();
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || "Failed to save task");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <h3 className="modal-title">{editTask ? "Edit Task" : "Add Task"}</h3>
        {error && <p className="modal-error">{error}</p>}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
          <input
            name="title"
            placeholder="Title"
            value={form.title}
            onChange={handleChange}
          />
          </div>
          <div className="form-group">
          <textarea
            name="description"
            placeholder="Description"
            value={form.description}
            onChange={handleChange}
          />
          </div>
          <div className="form-group">
          <select name="status" value={form.status} onChange={handleChange}>
            <option value="todo">Todo</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
          </div>
          <div className="form-group">
          <select name="priority" value={form.priority} onChange={handleChange}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
          </div>
          <div className="form-group">
          <input
            name="assignedUser"
            placeholder="Assigned User ID"
            value={form.assignedUser}
            onChange={handleChange}
          />
          </div>
          <div className="form-group">
          <input
            type="date"
            name="dueDate"
            value={form.dueDate}
            onChange={handleChange}
          />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-muted" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
