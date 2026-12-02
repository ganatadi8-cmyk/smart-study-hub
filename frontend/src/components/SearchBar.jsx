import React, { useId, useState } from 'react';
import { FiSearch, FiX } from 'react-icons/fi';

const SearchBar = ({ onSearch, placeholder = 'Search for notes, PPTs, videos, past papers...' }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const inputId = useId();

  const handleChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    if (onSearch) onSearch(value);
  };

  const handleClear = () => {
    setSearchTerm('');
    if (onSearch) onSearch('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSearch) {
      onSearch(searchTerm);
    }
  };

  return (
    <form onSubmit={handleSubmit} role="search" className="w-full max-w-2xl mx-auto relative group">
      <label htmlFor={inputId} className="sr-only">
        Search study resources
      </label>
      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
        <FiSearch className="text-slate-400 group-focus-within:text-blue-400 transition-colors text-xl" aria-hidden="true" />
      </div>
      <input
        id={inputId}
        type="search"
        className="block w-full min-h-[48px] pl-12 pr-36 py-3.5 bg-white/5 border border-white/15 rounded-2xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/60 transition-all shadow-lg backdrop-blur-sm"
        placeholder={placeholder}
        value={searchTerm}
        onChange={handleChange}
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
        {searchTerm && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-300 hover:text-white rounded-lg"
          >
            <FiX size={18} aria-hidden="true" />
          </button>
        )}
        <button
          type="submit"
          className="min-h-[44px] px-4 sm:px-5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl transition-colors"
        >
          Search
        </button>
      </div>
    </form>
  );
};

export default SearchBar;
