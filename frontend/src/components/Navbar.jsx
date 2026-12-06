import { NavLink } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const isDoctor = user?.role === 'doctor';

  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark">S</div>
        <div>
          <h1>Sweety</h1>
          <p>{isDoctor ? 'Doctor workspace' : 'Blood glucose tracker'}</p>
        </div>
      </div>
      <div className="nav-actions">
        {!isDoctor && (
          <>
            <NavLink
              to="/readings"
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              Readings
            </NavLink>
            <NavLink
              to="/reports"
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              Reports
            </NavLink>
          </>
        )}
        {isDoctor && (
          <NavLink
            to="/doctor"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            Patients
          </NavLink>
        )}
        <span className="user-chip">
          {user?.name}
          {isDoctor ? ' · Doctor' : ''}
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>
          Log out
        </button>
      </div>
    </header>
  );
}
