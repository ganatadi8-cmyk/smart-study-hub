import { apiUrl } from '../services/api';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';

const Discussion = () => {
  const { currentUser } = useAuth();
  const [discussions, setDiscussions] = useState([]);
  const [newQuestion, setNewQuestion] = useState('');
  const [replyText, setReplyText] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDiscussions = async () => {
    try {
      setError('');
      const response = await fetch(apiUrl('/discussions'));
      if (!response.ok) throw new Error('Failed to load discussions.');
      const data = await response.json();
      setDiscussions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching discussions', err);
      setError(err.message || 'Unable to load discussions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiscussions();
  }, []);

  const handlePostQuestion = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      setError('Please sign in to post questions.');
      return;
    }
    const trimmed = newQuestion.trim();
    if (!trimmed) {
      setError('Please enter a question before posting.');
      return;
    }

    setError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl('/discussions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question: trimmed }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to post question.');
      setNewQuestion('');
      fetchDiscussions();
    } catch (err) {
      console.error('Error posting question:', err);
      setError(err.message || 'Failed to post question.');
    }
  };

  const handlePostReply = async (e, discussionId) => {
    e.preventDefault();
    if (!currentUser) {
      setError('Please sign in to reply.');
      return;
    }
    const message = (replyText[discussionId] || '').trim();
    if (!message) {
      setError('Please write a reply before submitting.');
      return;
    }

    setError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl(`/discussions/${discussionId}/reply`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to post reply.');
      setReplyText((prev) => ({ ...prev, [discussionId]: '' }));
      fetchDiscussions();
    } catch (err) {
      console.error('Error posting reply:', err);
      setError(err.message || 'Failed to post reply.');
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading forum discussions…" />;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[calc(100vh-140px)]">
      <div className="mb-8 text-center">
        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Community Forum</h1>
        <p className="text-slate-300">Ask questions, share knowledge, and discuss topics with peers and faculty.</p>
      </div>

      <div className="mb-6">
        <ErrorBanner message={error} onRetry={discussions.length === 0 ? fetchDiscussions : undefined} />
      </div>

      <div className="glass p-5 sm:p-6 rounded-2xl mb-8 border border-white/15">
        <form onSubmit={handlePostQuestion} noValidate>
          <label htmlFor="forum-new-question" className="block text-sm font-medium text-slate-200 mb-2">
            Start a new discussion
          </label>
          <textarea
            id="forum-new-question"
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            maxLength={4000}
            className="w-full bg-white/5 border border-white/15 rounded-xl p-4 text-white placeholder-slate-400 min-h-[100px]"
            placeholder={currentUser ? "What's your question?" : 'Sign in to ask a question…'}
          />
          <div className="flex justify-end mt-3">
            <button
              type="submit"
              disabled={!newQuestion.trim()}
              className="min-h-[44px] bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:text-slate-400 text-white px-6 py-2.5 rounded-lg font-semibold transition-colors"
            >
              Post Question
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-6">
        {discussions.map((discussion) => (
          <article key={discussion.id} className="glass rounded-2xl border border-white/15 overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-white/10 bg-white/5">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 shrink-0 rounded-full bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center text-white font-bold text-lg">
                  {(discussion.user || 'A').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="text-white font-semibold truncate">{discussion.user || 'Anonymous'}</h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${
                        discussion.role === 'Admin'
                          ? 'bg-red-500/20 text-red-300'
                          : discussion.role === 'Faculty'
                            ? 'bg-yellow-500/20 text-yellow-300'
                            : 'bg-blue-500/20 text-blue-300'
                      }`}
                    >
                      {discussion.role}
                    </span>
                    <span className="text-slate-300">• {new Date(discussion.timestamp).toLocaleString()}</span>
                  </div>
                </div>
              </div>
              <p className="text-slate-100 text-base sm:text-lg leading-relaxed whitespace-pre-line">
                {discussion.question}
              </p>
            </div>

            <div className="p-5 sm:p-6 bg-black/20">
              {discussion.replies?.length > 0 && (
                <div className="space-y-3 mb-5 ml-2 sm:ml-6 pl-3 sm:pl-5 border-l-2 border-white/15">
                  {discussion.replies.map((reply, index) => (
                    <div key={reply.id || index} className="bg-white/5 p-3.5 sm:p-4 rounded-xl border border-white/10">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="text-white font-medium text-sm">{reply.user || 'Anonymous'}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            reply.role === 'Admin'
                              ? 'bg-red-500/20 text-red-300'
                              : reply.role === 'Faculty'
                                ? 'bg-yellow-500/20 text-yellow-300'
                                : 'bg-blue-500/20 text-blue-300'
                          }`}
                        >
                          {reply.role}
                        </span>
                        <span className="text-slate-300 text-xs">• {new Date(reply.timestamp).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-200 text-sm whitespace-pre-line">{reply.message}</p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={(e) => handlePostReply(e, discussion.id)} className="flex flex-col sm:flex-row gap-2.5 sm:ml-6">
                <label htmlFor={`reply-${discussion.id}`} className="sr-only">
                  Reply to {discussion.user || 'Anonymous'}
                </label>
                <input
                  id={`reply-${discussion.id}`}
                  type="text"
                  value={replyText[discussion.id] || ''}
                  onChange={(e) => setReplyText({ ...replyText, [discussion.id]: e.target.value })}
                  placeholder={currentUser ? 'Write a reply...' : 'Please login to reply'}
                  disabled={!currentUser}
                  maxLength={4000}
                  className="flex-1 min-h-[44px] bg-white/5 border border-white/15 rounded-lg px-4 py-2 text-sm text-white placeholder-slate-400"
                />
                <button
                  type="submit"
                  disabled={!replyText[discussion.id]?.trim() || !currentUser}
                  className="min-h-[44px] bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 disabled:text-slate-400 text-white px-5 py-2 rounded-lg text-sm font-semibold transition-colors shrink-0"
                >
                  Reply
                </button>
              </form>
            </div>
          </article>
        ))}

        {discussions.length === 0 && (
          <EmptyState
            icon="💬"
            title="No discussions yet"
            description="Be the first to ask a question or start a study thread."
          />
        )}
      </div>
    </div>
  );
};

export default Discussion;
