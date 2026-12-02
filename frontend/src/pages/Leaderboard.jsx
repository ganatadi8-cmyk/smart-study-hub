import { apiUrl } from '../services/api';
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner, LoadingSpinner } from '../components/StatusViews';

const Leaderboard = () => {
  const { currentUser } = useAuth();
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLeaderboard = useCallback(async () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl('/users/leaderboard'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to load leaderboard.');
      const data = await response.json();
      setLeaders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching leaderboard:', err);
      setError('Failed to load leaderboard. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  if (loading) {
    return <LoadingSpinner label="Loading leaderboard…" />;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[calc(100vh-140px)]">
      <div className="text-center mb-10">
        <h1 className="text-3xl sm:text-5xl font-extrabold text-white mb-3 inline-flex items-center gap-3">
          <span aria-hidden="true">🏆</span> Global Leaderboard
        </h1>
        <p className="text-slate-300 text-base sm:text-lg">
          Ranking the top contributors and highest test scorers across the platform.
        </p>
      </div>

      <div className="mb-6">
        <ErrorBanner message={error} onRetry={fetchLeaderboard} />
      </div>

      <div className="glass rounded-3xl overflow-hidden border border-white/15">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left border-collapse">
            <thead>
              <tr className="bg-white/5 border-b border-white/10">
                <th className="p-4 sm:p-5 text-yellow-400 font-bold uppercase tracking-wider text-xs sm:text-sm">Rank</th>
                <th className="p-4 sm:p-5 text-white font-bold uppercase tracking-wider text-xs sm:text-sm">Student Name</th>
                <th className="p-4 sm:p-5 text-slate-300 font-bold uppercase tracking-wider text-center text-xs sm:text-sm">Contributions</th>
                <th className="p-4 sm:p-5 text-slate-300 font-bold uppercase tracking-wider text-center text-xs sm:text-sm">Test Score</th>
                <th className="p-4 sm:p-5 text-blue-400 font-bold uppercase tracking-wider text-right text-xs sm:text-sm">Reputation</th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((student, index) => (
                <tr
                  key={student.id}
                  className={`border-b border-white/10 hover:bg-white/5 transition-colors ${
                    currentUser?.uid === student.id ? 'bg-blue-500/15' : ''
                  }`}
                >
                  <td className="p-4 sm:p-5 font-bold text-xl">
                    {index === 0 ? (
                      <span aria-label="1st place" className="text-2xl sm:text-3xl">🥇</span>
                    ) : index === 1 ? (
                      <span aria-label="2nd place" className="text-2xl sm:text-3xl">🥈</span>
                    ) : index === 2 ? (
                      <span aria-label="3rd place" className="text-2xl sm:text-3xl">🥉</span>
                    ) : (
                      <span className="text-slate-300 ml-1">#{index + 1}</span>
                    )}
                  </td>
                  <td className="p-4 sm:p-5 font-semibold text-base sm:text-lg text-white">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
                        {(student.name || 'A').charAt(0).toUpperCase()}
                      </div>
                      <span>{student.name || 'Anonymous Student'}</span>
                      {currentUser?.uid === student.id && (
                        <span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded border border-blue-500/30">
                          You
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-200 font-medium">
                    {student.resourcesUploaded} <span className="text-xs text-slate-300">docs</span>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-200 font-medium">
                    {student.testScore} <span className="text-xs text-slate-300">pts</span>
                  </td>
                  <td className="p-4 sm:p-5 text-right font-bold text-xl sm:text-2xl text-blue-400">
                    {student.totalScore}
                  </td>
                </tr>
              ))}

              {leaders.length === 0 && !error && (
                <tr>
                  <td colSpan="5" className="p-10 text-center text-slate-300 font-medium">
                    No active students found yet. Be the first to take a mock test!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;
