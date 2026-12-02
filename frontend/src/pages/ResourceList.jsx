import { apiUrl } from '../services/api';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ResourceCard from '../components/ResourceCard';
import SearchBar from '../components/SearchBar';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';

const Resources = () => {
  const { branchId, typeId } = useParams();
  const navigate = useNavigate();

  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchResources = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        branch: branchId.toUpperCase(),
        type: typeId,
      });

      const response = await fetch(apiUrl(`/resources?${params.toString()}`));
      if (!response.ok) throw new Error('Network response was not ok');

      const fetchedResources = await response.json();
      setResources(fetchedResources);
      const uniqueSubjects = ['All', ...new Set(fetchedResources.map((r) => r.subject).filter(Boolean))];
      setSubjects(uniqueSubjects);
    } catch (err) {
      console.error('Error fetching resources:', err);
      setError('Failed to load resources. Please try again later.');
    } finally {
      setLoading(false);
    }
  }, [branchId, typeId]);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  const filteredResources = resources.filter((res) => {
    const matchesSubject = selectedSubject === 'All' || res.subject === selectedSubject;
    const term = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !term ||
      (res.title || '').toLowerCase().includes(term) ||
      (res.subject || '').toLowerCase().includes(term);
    return matchesSubject && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 pb-6 border-b border-white/10 gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="min-h-[44px] px-2 inline-flex items-center text-slate-300 hover:text-white transition-colors text-sm mb-3"
          >
            <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Categories
          </button>

          <div className="flex items-center gap-3 text-sm text-slate-300">
            <span className="bg-blue-500/15 text-blue-300 px-3 py-1 rounded-full border border-blue-500/30 font-semibold">
              {branchId.toUpperCase()}
            </span>
            <span aria-hidden="true">&bull;</span>
            <span className="text-white font-medium">{typeId === 'PPT' ? 'Presentations' : typeId}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold mt-2 text-white">Resource Archive</h1>
        </div>

        <div className="w-full md:w-96">
          <SearchBar onSearch={setSearchQuery} placeholder="Search title or subject..." />
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading resources…" />
      ) : error ? (
        <ErrorBanner message={error} onRetry={fetchResources} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <aside className="lg:col-span-1" aria-label="Subject filters">
            <div className="glass rounded-xl p-5 lg:sticky lg:top-24">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center">
                <svg className="w-5 h-5 mr-2 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                Filter by Subject
              </h2>

              <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                {subjects.map((subject) => (
                  <button
                    key={subject}
                    type="button"
                    onClick={() => setSelectedSubject(subject)}
                    aria-pressed={selectedSubject === subject}
                    className={`w-full min-h-[44px] text-left px-4 py-2 rounded-lg text-sm transition-all ${
                      selectedSubject === subject
                        ? 'bg-gradient-to-r from-blue-500/25 to-purple-500/25 border border-blue-500/40 text-white font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    {subject}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <div className="lg:col-span-3">
            {filteredResources.length === 0 ? (
              <EmptyState
                title="No resources found"
                description={
                  searchQuery || selectedSubject !== 'All'
                    ? "We couldn't find any resources matching your current filters."
                    : 'There are currently no resources available in this category for this branch.'
                }
                action={
                  (searchQuery || selectedSubject !== 'All') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedSubject('All');
                      }}
                      className="min-h-[44px] px-6 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors border border-white/15 font-medium"
                    >
                      Clear Filters
                    </button>
                  )
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredResources.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Resources;
