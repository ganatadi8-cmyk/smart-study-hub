import { apiUrl } from '../services/api';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/StatusViews';
import { FiClock } from 'react-icons/fi';

function formatClock(totalSeconds) {
  const mins = Math.floor(Math.max(0, totalSeconds) / 60);
  const secs = Math.max(0, totalSeconds) % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const MockTests = () => {
  const { currentUser } = useAuth();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [tests, setTests] = useState([]);
  const [activeTest, setActiveTest] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const fetchTests = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(apiUrl('/tests'));
      if (!response.ok) throw new Error('Unable to load tests. Please try again.');
      const data = await response.json();
      setTests(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTests();
  }, []);

  useEffect(() => {
    if (!activeTest || result) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeTest, result]);

  const handleStartTest = (test) => {
    setActiveTest(test);
    setAnswers({});
    setResult(null);
    setSecondsLeft((Number(test.durationMinutes) || 10) * 60);
    setError('');
  };

  const handleSelectOption = (qIndex, option) => {
    setAnswers((prev) => ({
      ...prev,
      [qIndex]: option,
    }));
  };

  const handleSubmit = async () => {
    if (!currentUser) {
      setError('Please log in to submit tests and save your score.');
      return;
    }

    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const token = await currentUser.getIdToken();
      const response = await fetch(apiUrl(`/tests/${activeTest.id}/submit`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ answers }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to submit test.');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading mock tests…" />;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 min-h-[calc(100vh-140px)]">
      <div className="text-center mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2 flex items-center justify-center gap-3">
          <span aria-hidden="true">📝</span> Mock Tests
        </h1>
        <p className="text-slate-300">Evaluate your knowledge and climb the global leaderboard.</p>
      </div>

      <div className="mb-6">
        <ErrorBanner message={error} onRetry={!activeTest && tests.length === 0 ? fetchTests : undefined} />
      </div>

      {!activeTest ? (
        tests.length === 0 ? (
          <EmptyState
            icon="📝"
            title="No tests available yet"
            description="Practice tests will appear here once added for your branches."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {tests.map((test) => (
              <div key={test.id} className="glass p-6 rounded-2xl border border-white/15 flex flex-col justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white mb-3">{test.subject}</h2>
                  <div className="flex flex-wrap gap-2 text-sm font-medium mb-6">
                    <span className="bg-blue-500/15 text-blue-300 px-3 py-1 rounded-full border border-blue-500/30">
                      {test.branch}
                    </span>
                    <span className="bg-purple-500/15 text-purple-300 px-3 py-1 rounded-full border border-purple-500/30">
                      {test.questions?.length || 0} Questions
                    </span>
                    <span className="bg-amber-500/15 text-amber-300 px-3 py-1 rounded-full border border-amber-500/30 inline-flex items-center gap-1">
                      <FiClock aria-hidden="true" /> {test.durationMinutes || 10} min
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleStartTest(test)}
                  className="w-full min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition-colors"
                >
                  Start Test
                </button>
              </div>
            ))}
          </div>
        )
      ) : result ? (
        <div className="glass p-6 sm:p-8 rounded-2xl border border-white/15 text-center">
          <p className="text-slate-300 mb-4 text-sm">
            {result.alreadySubmitted
              ? 'Showing your saved attempt. No additional points awarded.'
              : 'Your first submission has been saved. Each test awards points once.'}
          </p>
          <div className="text-5xl mb-3" aria-hidden="true">🏆</div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">Test Completed!</h2>
          <p className="text-lg sm:text-xl text-slate-200 mb-8">
            You scored <span className="text-green-400 font-bold">{result.score}</span> out of {result.totalPossible}
          </p>

          <div className="space-y-4 mb-8 text-left">
            {result.results.map((r, i) => (
              <div
                key={i}
                className={`p-4 rounded-xl border ${
                  r.isCorrect ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'
                }`}
              >
                <p className="text-white font-medium mb-2">
                  {i + 1}. {r.question}
                </p>
                <div className="text-sm">
                  <p className="text-slate-300">
                    Your Answer:{' '}
                    <span className={r.isCorrect ? 'text-green-400 font-semibold' : 'text-red-300 font-semibold'}>
                      {r.selected || 'Unanswered'}
                    </span>
                  </p>
                  {!r.isCorrect && <p className="text-green-400 mt-1 font-medium">Correct Answer: {r.correct}</p>}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTest(null);
              setResult(null);
            }}
            className="min-h-[48px] bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-8 rounded-xl transition-colors"
          >
            Return to Tests
          </button>
        </div>
      ) : (
        <div className="glass p-5 sm:p-8 rounded-2xl border border-white/15">
          <div className="flex flex-wrap justify-between items-center mb-6 border-b border-white/10 pb-4 gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white">{activeTest.subject} Test</h2>
              <p className="text-xs text-slate-300 mt-1">
                {Object.keys(answers).length} of {activeTest.questions.length} answered
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div
                className={`min-h-[44px] px-4 py-2 rounded-xl border font-mono font-bold inline-flex items-center gap-2 ${
                  secondsLeft === 0
                    ? 'bg-red-500/20 border-red-500/50 text-red-300'
                    : secondsLeft <= 60
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                      : 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                }`}
                aria-label="Time remaining"
              >
                <FiClock aria-hidden="true" />
                {secondsLeft === 0 ? "Time's up" : formatClock(secondsLeft)}
              </div>
              <button
                type="button"
                onClick={() => setActiveTest(null)}
                className="min-h-[44px] px-4 text-slate-300 hover:text-white rounded-lg border border-white/15"
              >
                Cancel
              </button>
            </div>
          </div>

          {secondsLeft === 0 && (
            <div role="status" className="mb-6 p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-sm">
              Your timer has ended — complete any remaining questions and submit when ready.
            </div>
          )}

          <div className="space-y-6">
            {activeTest.questions.map((q, qIndex) => (
              <fieldset key={qIndex} className="bg-white/5 p-5 rounded-xl border border-white/10">
                <legend className="text-base sm:text-lg font-medium text-white mb-4">
                  <span className="text-blue-400 mr-2">{qIndex + 1}.</span>
                  {q.question}
                </legend>
                <div className="space-y-2.5">
                  {q.options.map((option, oIndex) => (
                    <label
                      key={oIndex}
                      className={`min-h-[48px] flex items-center gap-3 p-3.5 rounded-lg cursor-pointer transition-colors border ${
                        answers[qIndex] === option
                          ? 'bg-blue-500/20 border-blue-500/50 text-white'
                          : 'bg-white/5 border-transparent text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${qIndex}`}
                        value={option}
                        checked={answers[qIndex] === option}
                        onChange={() => handleSelectOption(qIndex, option)}
                        className="w-4 h-4 shrink-0"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 text-right">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={
                submitting ||
                currentUser?.role !== 'Student' ||
                Object.keys(answers).length !== activeTest.questions.length
              }
              className={`min-h-[48px] w-full sm:w-auto font-bold py-3 px-8 rounded-xl transition-all ${
                Object.keys(answers).length === activeTest.questions.length && currentUser?.role === 'Student'
                  ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:scale-[1.02]'
                  : 'bg-slate-700 text-slate-300 cursor-not-allowed'
              }`}
            >
              {submitting
                ? 'Saving…'
                : currentUser?.role !== 'Student'
                  ? 'Only students can submit tests'
                  : 'Submit Responses'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MockTests;
