import { apiUrl } from '../services/api';
import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ResourceCard from '../components/ResourceCard';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';
import { FiPlus, FiTrash2 } from 'react-icons/fi';

const BLANK_QUESTION = () => ({
  question: '',
  options: ['', '', '', ''],
  correctIndex: 0,
});

const FacultyDashboard = () => {
  const { currentUser } = useAuth();
  const [resources, setResources] = useState([]);
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [testNotice, setTestNotice] = useState('');

  const [subject, setSubject] = useState('');
  const [branch, setBranch] = useState('CSE');
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [questions, setQuestions] = useState([BLANK_QUESTION()]);
  const [creatingTest, setCreatingTest] = useState(false);

  const fetchFacultyData = useCallback(async () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [resResponse, testsResponse] = await Promise.all([
        fetch(apiUrl('/resources')),
        fetch(apiUrl('/tests')),
      ]);
      if (!resResponse.ok) throw new Error('Failed to fetch resources.');
      const allData = await resResponse.json();
      setResources(allData.filter((res) => res.uploadedBy === currentUser.uid));

      if (testsResponse.ok) {
        const allTests = await testsResponse.json();
        setTests(
          currentUser.role === 'Admin'
            ? allTests
            : allTests.filter((t) => t.createdBy === currentUser.uid)
        );
      }
    } catch (err) {
      console.error('Error fetching resources:', err);
      setError(err.message || 'Failed to load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchFacultyData();
  }, [fetchFacultyData]);

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this resource?')) {
      try {
        setError('');
        const token = await currentUser.getIdToken();
        const response = await fetch(apiUrl(`/resources/${id}`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error('Failed to delete resource');
        setResources((prev) => prev.filter((res) => res.id !== id));
      } catch (err) {
        console.error('Error deleting document:', err);
        setError(err.message || 'Failed to delete resource.');
      }
    }
  };

  const updateQuestionField = (qIdx, field, value) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === qIdx ? { ...q, [field]: value } : q))
    );
  };

  const updateOption = (qIdx, optIdx, value) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        const nextOptions = [...q.options];
        nextOptions[optIdx] = value;
        return { ...q, options: nextOptions };
      })
    );
  };

  const handleCreateTest = async (e) => {
    e.preventDefault();
    setError('');
    setTestNotice('');

    if (!subject.trim()) {
      setError('Enter a subject name for the mock test.');
      return;
    }

    const formattedQuestions = [];
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      if (!q.question.trim()) {
        setError(`Enter the text for Question ${i + 1}.`);
        return;
      }
      const cleanOptions = q.options.map((o) => o.trim()).filter(Boolean);
      if (cleanOptions.length < 2) {
        setError(`Question ${i + 1} needs at least 2 non-empty options.`);
        return;
      }
      const selected = (q.options[q.correctIndex] || '').trim();
      if (!selected || !cleanOptions.includes(selected)) {
        setError(`Select a valid non-empty correct option for Question ${i + 1}.`);
        return;
      }
      formattedQuestions.push({
        question: q.question.trim(),
        options: cleanOptions,
        correctAnswer: selected,
      });
    }

    setCreatingTest(true);
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl('/tests'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subject: subject.trim(),
          branch,
          durationMinutes: Number(durationMinutes) || 10,
          questions: formattedQuestions,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to create mock test.');

      setTests((prev) => [data.test, ...prev]);
      setSubject('');
      setDurationMinutes(10);
      setQuestions([BLANK_QUESTION()]);
      setTestNotice(`Created mock test "${data.test.subject}" (${data.test.branch}).`);
    } catch (err) {
      setError(err.message || 'Failed to create mock test.');
    } finally {
      setCreatingTest(false);
    }
  };

  const handleDeleteTest = async (testId) => {
    if (!window.confirm('Delete this mock test?')) return;
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl(`/tests/${testId}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to delete mock test.');
      setTests((prev) => prev.filter((t) => t.id !== testId));
    } catch (err) {
      setError(err.message || 'Unable to delete mock test.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[calc(100vh-140px)] space-y-10">
      <div>
        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">Faculty Dashboard</h1>
        <p className="text-slate-300">Manage uploaded course materials and publish timed mock tests.</p>
      </div>

      <ErrorBanner message={error} onRetry={fetchFacultyData} />

      {testNotice && (
        <div role="status" className="bg-green-500/15 text-green-300 p-4 rounded-xl border border-green-500/40 text-sm">
          {testNotice}
        </div>
      )}

      <section className="glass p-6 sm:p-8 rounded-2xl relative" aria-label="My uploads">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <h2 className="text-2xl font-bold text-white">My Uploads</h2>
          <span className="bg-blue-500/20 text-blue-300 px-4 py-1.5 rounded-full text-sm font-medium border border-blue-500/40">
            {resources.length} Resources Active
          </span>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your uploads…" />
        ) : resources.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {resources.map((resource) => (
              <div key={resource.id} className="relative">
                <ResourceCard resource={resource} />
                <button
                  type="button"
                  onClick={() => handleDelete(resource.id)}
                  aria-label={`Delete ${resource.title}`}
                  title="Delete Resource"
                  className="absolute top-3 right-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-red-600 hover:bg-red-500 text-white rounded-lg shadow-lg transition-colors"
                >
                  <FiTrash2 size={18} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="📤"
            title="No uploads yet"
            description="You haven't uploaded any study materials yet."
            action={
              <Link
                to="/upload"
                className="min-h-[48px] inline-flex items-center bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-xl transition-colors"
              >
                Upload Your First Resource
              </Link>
            }
          />
        )}
      </section>

      <section className="glass p-6 sm:p-8 rounded-2xl" aria-label="Create mock test">
        <h2 className="text-2xl font-bold text-white mb-6">Create Mock Test</h2>
        <form onSubmit={handleCreateTest} noValidate className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="test-subject" className="block text-sm font-medium text-slate-200 mb-1.5">
                Subject
              </label>
              <input
                id="test-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Operating Systems"
                className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2 text-white placeholder-slate-400"
              />
            </div>
            <div>
              <label htmlFor="test-branch" className="block text-sm font-medium text-slate-200 mb-1.5">
                Branch
              </label>
              <select
                id="test-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2 text-white [&>option]:bg-slate-900 [&>option]:text-white"
              >
                {['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI', 'AERO', 'CHEM'].map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="test-duration" className="block text-sm font-medium text-slate-200 mb-1.5">
                Duration (minutes)
              </label>
              <input
                id="test-duration"
                type="number"
                min={1}
                max={180}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2 text-white"
              />
            </div>
          </div>

          <div className="space-y-5">
            {questions.map((q, qIdx) => (
              <div key={qIdx} className="bg-white/5 border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor={`q-${qIdx}`} className="font-semibold text-white">
                    Question {qIdx + 1}
                  </label>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))}
                      className="min-h-[44px] px-3 text-sm text-red-300 hover:text-white rounded-lg border border-red-500/30"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <input
                  id={`q-${qIdx}`}
                  type="text"
                  value={q.question}
                  onChange={(e) => updateQuestionField(qIdx, 'question', e.target.value)}
                  placeholder="Enter question prompt"
                  className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-xl px-4 py-2 text-white placeholder-slate-400"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {q.options.map((opt, optIdx) => (
                    <div key={optIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${qIdx}`}
                        aria-label={`Mark option ${optIdx + 1} of question ${qIdx + 1} as correct`}
                        checked={q.correctIndex === optIdx}
                        onChange={() => updateQuestionField(qIdx, 'correctIndex', optIdx)}
                        className="w-4 h-4 shrink-0"
                      />
                      <input
                        type="text"
                        aria-label={`Question ${qIdx + 1} option ${optIdx + 1}`}
                        value={opt}
                        onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                        placeholder={`Option ${optIdx + 1}${optIdx >= 2 ? ' (optional)' : ''}`}
                        className="flex-1 min-h-[44px] bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-400"
                      />
                    </div>
                  ))}
                </div>
                <p className="text-xs text-slate-300">Select the radio circle beside the correct answer.</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              disabled={questions.length >= 25}
              onClick={() => setQuestions((prev) => [...prev, BLANK_QUESTION()])}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-white/20 text-slate-200 hover:bg-white/10 inline-flex items-center gap-2 disabled:opacity-50"
            >
              <FiPlus aria-hidden="true" /> Add Question
            </button>

            <button
              type="submit"
              disabled={creatingTest}
              className="min-h-[48px] px-7 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold rounded-xl disabled:opacity-50"
            >
              {creatingTest ? 'Publishing…' : 'Publish Mock Test'}
            </button>
          </div>
        </form>

        {tests.length > 0 && (
          <div className="mt-8 pt-6 border-t border-white/10">
            <h3 className="text-lg font-bold text-white mb-4">Published Mock Tests ({tests.length})</h3>
            <div className="space-y-3">
              {tests.map((test) => (
                <div
                  key={test.id}
                  className="bg-white/5 border border-white/10 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
                >
                  <div>
                    <p className="font-semibold text-white">{test.subject}</p>
                    <p className="text-xs text-slate-300">
                      {test.branch} • {test.questions?.length || 0} questions • {test.durationMinutes || 10} min
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteTest(test.id)}
                    className="min-h-[44px] px-4 py-2 bg-red-500/15 hover:bg-red-500/30 text-red-300 border border-red-500/35 rounded-lg text-sm font-medium"
                  >
                    Delete Test
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default FacultyDashboard;
