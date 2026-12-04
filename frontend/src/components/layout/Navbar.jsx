import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Brain, Sun, Moon, LogOut, LayoutDashboard, GitCompare, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuthStore } from '../../context/authStore';
import { useTheme } from '../../hooks/useTheme';

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navLinks = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/compare', label: 'Compare', icon: GitCompare },
  ];

  return (
    <nav className="sticky top-0 z-50 bg-surface/90 backdrop-blur-md border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
        {/* Logo */}
        <Link to="/dashboard" className="flex items-center gap-2">
          <div className="w-7 h-7 bg-brand-600 rounded-lg flex items-center justify-center shadow-glow">
            <Brain size={15} className="text-white" />
          </div>
          <span className="font-semibold text-white text-sm hidden sm:block">ResearchAI</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden sm:flex items-center gap-1">
          {navLinks.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                location.pathname === to
                  ? 'bg-brand-600/15 text-brand-400'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-surface-100'
              }`}
            >
              <Icon size={15} />
              {label}
            </Link>
          ))}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggle}
            className="btn-ghost p-2"
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {user && (
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-brand-600 flex items-center justify-center text-xs font-bold text-white">
                {user.name?.[0]?.toUpperCase()}
              </div>
              <span className="text-sm text-gray-300 max-w-[120px] truncate">{user.name}</span>
            </div>
          )}

          <button onClick={handleLogout} className="btn-ghost p-2 text-gray-500 hover:text-red-400">
            <LogOut size={15} />
          </button>

          {/* Mobile menu */}
          <button
            className="sm:hidden btn-ghost p-2"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="sm:hidden border-t border-white/5 bg-surface-50 px-4 py-3 space-y-1">
          {navLinks.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMenuOpen(false)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
                location.pathname === to ? 'text-brand-400 bg-brand-600/10' : 'text-gray-400'
              }`}
            >
              <Icon size={15} />
              {label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}
