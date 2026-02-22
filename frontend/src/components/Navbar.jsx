import { useEffect, useState, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import "./Navbar.css";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef();

  // Hide navbar on login/register
  const hideNavbarRoutes = ["/login", "/register"];
  if (hideNavbarRoutes.includes(location.pathname)) return null;

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      setUser(null);
      return;
    }

    try {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser && typeof parsedUser === "object" ? parsedUser : null);
    } catch {
      localStorage.removeItem("user");
      setUser(null);
    }
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("tenantId");
    localStorage.removeItem("role");
    setUser(null);
    navigate("/login", { replace: true });
    window.location.assign("/login");
  };

  if (!user) return null;

  const isTenantAdmin = user.role === "tenant_admin";

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        {/* LEFT */}
        <div className="navbar-left">
          <Link to="/dashboard" className="nav-brand">Partnr</Link>
          <Link to="/dashboard" className="nav-link">Dashboard</Link>
          <Link to="/projects" className="nav-link">Projects</Link>
          {isTenantAdmin && <Link to="/users" className="nav-link">Users</Link>}
        </div>

        {/* RIGHT */}
        <div ref={dropdownRef} className="navbar-right">
          <span className="user-chip" onClick={() => setDropdownOpen(!dropdownOpen)}>
            {user.fullName} ▾
          </span>

          {dropdownOpen && (
            <ul className="dropdown-menu">
              <li onClick={() => { navigate("/profile"); setDropdownOpen(false); }}>Profile</li>
              <li onClick={() => { navigate("/settings"); setDropdownOpen(false); }}>Settings</li>
              <li onClick={() => { handleLogout(); setDropdownOpen(false); }}>Logout</li>
            </ul>
          )}
        </div>
      </div>
    </nav>
  );
}
