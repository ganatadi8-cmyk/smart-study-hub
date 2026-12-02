import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/StatusViews';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Signup = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { signup } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || trimmedName.length > 100) {
      setError('Please enter your full name (1–100 characters).');
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setError('');
      setLoading(true);
      await signup(trimmedEmail, password, trimmedName);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Failed to create an account.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-8">
      <div className="glass w-full max-w-md p-6 sm:p-8 rounded-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-pink-500" />

        <h1 className="text-2xl sm:text-3xl font-bold text-center mb-6 text-white">Create Account</h1>

        <div className="mb-5">
          <ErrorBanner message={error} />
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="signup-name" className="block text-slate-200 text-sm font-medium mb-1.5">
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-lg px-4 py-2.5 text-white placeholder-slate-400"
              placeholder="Ganapathi Tadi"
            />
          </div>
          <div>
            <label htmlFor="signup-email" className="block text-slate-200 text-sm font-medium mb-1.5">
              Email
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-lg px-4 py-2.5 text-white placeholder-slate-400"
              placeholder="Enter your email"
            />
          </div>
          <div>
            <label htmlFor="signup-password" className="block text-slate-200 text-sm font-medium mb-1.5">
              Password (minimum 8 characters)
            </label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-lg px-4 py-2.5 text-white placeholder-slate-400"
              placeholder="Create a password"
            />
          </div>
          <div>
            <label htmlFor="signup-confirm" className="block text-slate-200 text-sm font-medium mb-1.5">
              Confirm Password
            </label>
            <input
              id="signup-confirm"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full min-h-[44px] bg-white/5 border border-white/15 rounded-lg px-4 py-2.5 text-white placeholder-slate-400"
              placeholder="Confirm your password"
            />
          </div>
          <p className="text-sm text-slate-300">
            New accounts start as students. Faculty access is assigned by an administrator.
          </p>

          <button
            disabled={loading}
            type="submit"
            className="w-full min-h-[48px] bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold py-3 px-4 rounded-lg transition-all disabled:opacity-50"
          >
            {loading ? 'Creating Account…' : 'Sign Up'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-300">
          Already have an account?{' '}
          <Link to="/login" className="text-purple-400 hover:text-purple-300 underline underline-offset-4 py-2 inline-block">
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Signup;
