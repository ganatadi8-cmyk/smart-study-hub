import { apiUrl } from '../services/api';
import React, { useState, useEffect } from 'react';
import ResourceCard from '../components/ResourceCard';
import SearchBar from '../components/SearchBar';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';

const Library = () => {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  const categories = ['All', 'Notes', 'PPT', 'Video', 'Previous Paper'];

  const fetchResources = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(apiUrl('/resources'));
      if (!response.ok) throw new Error('Failed to fetch resources.');
      const data = await response.json();
      setResources(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching resources:', err);
      setError('Failed to load resources. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, []);

  const term = searchTerm.trim().toLowerCase();
  const filteredResources = resources.filter((res) => {
    const matchesCategory = activeFilter === 'All' || res.type === activeFilter;
    if (!term) return matchesCategory;
    const matchesSearch =
      (res.title || '').toLowerCase().includes(term) ||
      (res.subject || '').toLowerCase().includes(term) ||
      (res.description || '').toLowerCase().includes(term);
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="text-center mb-10">
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white mb-6">
          Resource Library
        </h1>
        <SearchBar onSearch={setSearchTerm} />
      </div>

      <div className="flex flex-wrap justify-center gap-2.5 mb-10" role="group" aria-label="Filter by resource type">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setActiveFilter(category)}
            aria-pressed={activeFilter === category}
            className={`min-h-[44px] px-5 py-2 rounded-full text-sm font-semibold transition-all ${
              activeFilter === category
                ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.45)]'
                : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/15'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading study resources…" />
      ) : error ? (
        <div className="max-w-2xl mx-auto">
          <ErrorBanner message={error} onRetry={fetchResources} />
        </div>
      ) : filteredResources.length === 0 ? (
        <div className="max-w-2xl mx-auto">
          <EmptyState
            title="No matching resources"
            description="No resources matched your search or category filter."
            action={
              (term || activeFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setActiveFilter('All');
                  }}
                  className="min-h-[44px] px-6 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg border border-white/15 font-medium"
                >
                  Reset Filters
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredResources.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      )}
    </div>
  );
};

export default Library;
