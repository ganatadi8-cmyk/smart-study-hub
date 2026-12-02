import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from '../components/StatusViews';

export default function EmailVerification() {
  const { currentUser, loading, sendVerification, refreshVerification } = useAuth();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setBusy(true);
    try {
      setMessage(await action());
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your account…" />;

  return (
    <section className="max-w-lg mx-auto p-6 sm:p-8 my-10 glass rounded-xl space-y-5">
      <h1 className="text-2xl sm:text-3xl font-bold text-white">Email Verification</h1>
      {!currentUser ? (
        <p className="text-slate-300">
          <Link to="/login" className="underline text-blue-400">Sign in</Link> to check your account status.
        </p>
      ) : (
        <>
          <p className="text-slate-200">
            {currentUser.emailVerified
              ? 'Your account is active and verified.'
              : `Verify ${currentUser.email} to continue.`}
          </p>
          {!currentUser.emailVerified && (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                className="min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-lg disabled:opacity-50"
                onClick={() =>
                  run(async () => {
                    await sendVerification();
                    return 'Verification requested.';
                  })
                }
              >
                Send verification email
              </button>
              <button
                type="button"
                disabled={busy}
                className="min-h-[44px] border border-white/20 px-4 py-2.5 rounded-lg disabled:opacity-50"
                onClick={() =>
                  run(async () =>
                    (await refreshVerification()) ? 'Email verified.' : 'Not verified yet.'
                  )
                }
              >
                Check status
              </button>
            </div>
          )}
          <Link to="/dashboard" className="inline-flex items-center min-h-[44px] underline text-blue-400">
            Go to dashboard
          </Link>
        </>
      )}
      {message && <p role="status" className="text-sm text-slate-200">{message}</p>}
    </section>
  );
}
