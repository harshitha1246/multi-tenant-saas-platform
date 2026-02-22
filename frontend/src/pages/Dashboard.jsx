import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getProjects } from "../api/projects.api";
import { getTasks } from "../api/tasks.api";
import "./Dashboard.css";

export default function Dashboard() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const projectsData = await getProjects();
        const normalizedProjects = Array.isArray(projectsData)
          ? projectsData
          : Array.isArray(projectsData?.projects)
            ? projectsData.projects
            : [];
        setProjects(normalizedProjects);

        const tasksData = await getTasks({ assignedTo: "currentUserId" });
        const normalizedTasks = Array.isArray(tasksData)
          ? tasksData
          : Array.isArray(tasksData?.tasks)
            ? tasksData.tasks
            : [];
        setTasks(normalizedTasks);
      } catch (err) {
        console.error("Error fetching dashboard data:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  const safeProjects = Array.isArray(projects) ? projects : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const completedTaskCount = safeTasks.filter((task) => task?.status === "completed").length;
  const pendingTaskCount = safeTasks.length - completedTaskCount;

  return (
    <div className="dashboard-wrapper">
      {/* Navigation buttons */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "20px" }}>
        <button onClick={() => navigate("/projects")}>Projects</button>
        <button onClick={() => navigate("/users")}>Users</button>
      </div>

      <h1>Dashboard</h1>

      {loading ? (
        <p>Loading...</p>
      ) : (
        <>
          {/* Stats Cards */}
          <div className="stats-cards">
            <div className="card">Total Projects: {safeProjects.length}</div>
            <div className="card">Total Tasks: {safeTasks.length}</div>
            <div className="card">Completed Tasks: {completedTaskCount}</div>
            <div className="card">Pending Tasks: {pendingTaskCount}</div>
          </div>

          {/* Recent Projects */}
          <h2>Recent Projects</h2>
          <ul className="recent-projects">
            {safeProjects.slice(0, 5).map((project) => (
              <li key={project?.id || project?.name}>
                {project?.name || "Untitled"} - {project?.status || "unknown"} - {project?.taskCount || 0} tasks
              </li>
            ))}
          </ul>

          {/* My Tasks */}
          <h2>My Tasks</h2>
          <ul className="my-tasks">
            {safeTasks.map((task) => (
              <li key={task?.id || `${task?.title}-${task?.dueDate}`}>
                {task?.title || "Untitled"} ({task?.projectName || "Unknown Project"}) - {task?.priority || "medium"} - Due: {task?.dueDate || "N/A"}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
