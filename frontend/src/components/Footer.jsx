import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => (
  <footer className="border-t border-white/10 mt-16 py-8 px-4 sm:px-6">
    <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-300">
      <div className="text-center sm:text-left">
        <span className="font-bold text-white">Smart Study Hub</span>
        <span className="mx-2" aria-hidden="true">·</span>
        <span>Built for engineering students</span>
      </div>
      <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
        <Link to="/" className="py-2 min-h-[44px] inline-flex items-center hover:text-blue-400 transition-colors">
          Home
        </Link>
        <Link to="/branches" className="py-2 min-h-[44px] inline-flex items-center hover:text-blue-400 transition-colors">
          Branches
        </Link>
        <Link to="/library" className="py-2 min-h-[44px] inline-flex items-center hover:text-blue-400 transition-colors">
          Library
        </Link>
        <Link to="/planner" className="py-2 min-h-[44px] inline-flex items-center hover:text-blue-400 transition-colors">
          Planner
        </Link>
        <Link to="/discussion" className="py-2 min-h-[44px] inline-flex items-center hover:text-blue-400 transition-colors">
          Forum
        </Link>
      </nav>
    </div>
  </footer>
);

export default Footer;
