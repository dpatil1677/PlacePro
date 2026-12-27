import { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FileText, BookOpen, Code2, MessageSquare,
  Building2, TrendingUp, LogOut, Menu, X, UserCircle,
} from 'lucide-react';
import PlaceProLogo from './PlaceProLogo';
import NotificationBell from './NotificationBell';
import { authService } from '../services/authService';
import '../styles/dashboard.css';

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/student/dashboard' },
  { id: 'resume',    label: 'Resume',    icon: FileText,        path: '/student/resume' },
  { id: 'aptitude',  label: 'Aptitude',  icon: BookOpen,        path: '/student/aptitude' },
  { id: 'coding',    label: 'Coding',    icon: Code2,           path: '/student/coding' },
  { id: 'interview', label: 'Interview', icon: MessageSquare,   path: '/student/interview' },
  { id: 'companies', label: 'Companies', icon: Building2,       path: '/student/companies' },
  { id: 'progress',  label: 'Progress',  icon: TrendingUp,      path: '/student/progress' },
  { id: 'profile',   label: 'Profile',   icon: UserCircle,      path: '/student/profile' },
];

function getInitials(name = '') {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

export default function StudentLayout({ children }) {
  const navigate = useNavigate();
  const user = authService.getUser();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Re-read the stored user when the profile page changes it.
  const [, refreshUser] = useState(0);
  useEffect(() => {
    const onUserUpdated = () => refreshUser((n) => n + 1);
    window.addEventListener('pp-user-updated', onUserUpdated);
    return () => window.removeEventListener('pp-user-updated', onUserUpdated);
  }, []);

  const handleLogout = () => {
    authService.clearSession();
    navigate('/login');
  };

  // Lock body scroll when mobile sidebar is open
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="dashboard-layout">
      {/* Mobile header bar */}
      <div className="mobile-header">
        <button
          className="sidebar-toggle"
          onClick={() => setSidebarOpen(prev => !prev)}
          aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
        >
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className="mobile-header-logo">
          <PlaceProLogo size="sm" dark />
        </div>
        <div className="mobile-header-bell">
          <NotificationBell />
        </div>
      </div>

      {/* Overlay */}
      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={closeSidebar} aria-hidden="true" />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <Link to="/" onClick={closeSidebar}>
            <PlaceProLogo size="sm" dark />
          </Link>
          {/* Close button visible only on mobile inside sidebar */}
          <button
            className="sidebar-close-btn"
            onClick={closeSidebar}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(({ id, label, icon: Icon, path }) => (
            <NavLink
              key={id}
              to={path}
              className={({ isActive }) =>
                `sidebar-nav-item${isActive ? ' active' : ''}`
              }
              onClick={closeSidebar}
            >
              <Icon size={17} className="sidebar-nav-icon" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <Link to="/student/profile" className="sidebar-user-link" onClick={closeSidebar} title="My profile">
            <div className="sidebar-avatar">
              {getInitials(user?.name || 'Student')}
            </div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user?.name || 'Student'}</div>
              <div className="sidebar-user-email">{user?.email || ''}</div>
            </div>
          </Link>
          <button onClick={handleLogout} title="Logout" className="sidebar-logout-btn">
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="dashboard-main">
        <header className="dashboard-header">
          <div className="dashboard-header-spacer" />
          <div className="dashboard-header-actions">
            <NotificationBell />
          </div>
        </header>
        <div className="dashboard-content">
          <div className="dashboard-content-inner">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
