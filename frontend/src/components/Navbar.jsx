import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { FiMenu, FiMoon, FiSun, FiX } from 'react-icons/fi';

const Navbar = () => {
  const { currentUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      setMenuOpen(false);
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Failed to log out', error);
    }
  };

  const closeMenu = () => setMenuOpen(false);

  const linkClass =
    'min-h-[44px] px-2 inline-flex items-center hover:text-blue-400 transition-colors';
  const badgeLinkClass =
    'min-h-[44px] px-3 inline-flex items-center hover:text-blue-400 transition-colors border border-white/10 rounded-lg hover:bg-white/5';

  const navLinks = (
    <>
      <Link to="/branches" onClick={closeMenu} className={linkClass}>Branches</Link>
      <Link to="/library" onClick={closeMenu} className={linkClass}>Library</Link>
      <Link to="/discussion" onClick={closeMenu} className="min-h-[44px] px-2 inline-flex items-center hover:text-purple-400 transition-colors">Forum</Link>
      {currentUser && (
        <>
          <Link to="/planner" onClick={closeMenu} className={linkClass}>Planner</Link>
          <Link to="/leaderboard" onClick={closeMenu} className="min-h-[44px] px-2 inline-flex items-center hover:text-yellow-400 text-yellow-400 transition-colors font-medium">
            Leaderboard
          </Link>
        </>
      )}
      {currentUser ? (
        <>
          {currentUser.role === 'Student' && (
            <>
              <Link to="/mock-tests" onClick={closeMenu} className={badgeLinkClass}>Mock Tests</Link>
              <Link to="/dashboard" onClick={closeMenu} className={badgeLinkClass}>Dashboard</Link>
            </>
          )}
          {currentUser.role === 'Faculty' && (
            <>
              <Link to="/faculty-dashboard" onClick={closeMenu} className={badgeLinkClass}>Faculty Dashboard</Link>
              <Link to="/upload" onClick={closeMenu} className={badgeLinkClass}>Upload Resource</Link>
            </>
          )}
          {currentUser.role === 'Admin' && (
            <>
              <Link to="/admin-dashboard" onClick={closeMenu} className={badgeLinkClass}>Admin Panel</Link>
              <Link to="/faculty-dashboard" onClick={closeMenu} className={badgeLinkClass}>Tests</Link>
              <Link to="/upload" onClick={closeMenu} className={badgeLinkClass}>Upload</Link>
            </>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[44px] px-4 py-2 bg-red-500/20 text-red-300 border border-red-500/50 hover:bg-red-500/30 rounded-lg transition-all text-left font-medium"
          >
            Logout
          </button>
        </>
      ) : (
        <>
          <Link to="/login" onClick={closeMenu} className={linkClass}>Login</Link>
          <Link
            to="/signup"
            onClick={closeMenu}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white transition-all font-semibold inline-flex items-center justify-center"
          >
            Sign Up
          </Link>
        </>
      )}
    </>
  );

  return (
    <header className="glass sticky top-0 z-50 rounded-none border-t-0 border-l-0 border-r-0 border-b border-white/10 px-4 sm:px-6 py-3">
      <nav aria-label="Main navigation" className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center gap-3">
          <Link to="/" onClick={closeMenu} className="flex items-center gap-2.5 group min-h-[44px] min-w-0">
            <div className="relative w-11 h-11 shrink-0 rounded-full overflow-hidden border border-white/15 bg-gray-900">
              <img
                src="/logo.webp"
                alt="Smart Study Hub Logo"
                width="44"
                height="44"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="text-lg sm:text-xl lg:text-2xl font-black tracking-tight text-white neon-glow uppercase truncate">
              Smart Study Hub
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <div className="hidden lg:flex gap-3 items-center text-sm font-medium">
              {navLinks}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 transition-colors"
            >
              {theme === 'dark' ? <FiSun size={19} aria-hidden="true" /> : <FiMoon size={19} aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 transition-colors"
            >
              {menuOpen ? <FiX size={22} aria-hidden="true" /> : <FiMenu size={22} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div id="mobile-nav" className="lg:hidden mt-3 pt-3 border-t border-white/10 flex flex-col gap-2">
            {navLinks}
          </div>
        )}
      </nav>
    </header>
  );
};

export default Navbar;
