import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Mail, User } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api.js';
import { AuthSplitLayout } from '../../components/AuthSplitLayout.jsx';

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        fullName: form.fullName,
        email: form.email,
        password: form.password,
      });
      navigate('/login', {
        replace: true,
        state: {
          registeredMessage: res.data.message || 'Registration successful. Please log in.',
        },
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="fiit-card p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-[#2F2D7D]">Student Registration</h2>
          <p className="text-sm text-[#667085] mt-1">Create your account for the FIIT Assessment Portal</p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#C62828]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#273247] mb-1.5">Full Name</label>
            <div className="relative">
              <User className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                name="fiit_reg_name"
                autoComplete="off"
                readOnly
                onFocus={(e) => e.target.removeAttribute('readonly')}
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Enter your full name"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E3E7EF] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#273247] mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                name="fiit_reg_email"
                autoComplete="off"
                readOnly
                onFocus={(e) => e.target.removeAttribute('readonly')}
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Enter your email"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E3E7EF] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#273247] mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                name="fiit_reg_password"
                autoComplete="new-password"
                readOnly
                onFocus={(e) => e.target.removeAttribute('readonly')}
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 8 chars, letters & numbers"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E3E7EF] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#273247] mb-1.5">Confirm Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                name="fiit_reg_confirm"
                autoComplete="new-password"
                readOnly
                onFocus={(e) => e.target.removeAttribute('readonly')}
                required
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="Re-enter password"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E3E7EF] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="fiit-btn-primary w-full py-2.5 text-sm cursor-pointer"
          >
            {loading ? 'Creating Account...' : 'Register'}
          </button>
        </form>

        <div className="pt-5 border-t border-[#E3E7EF] text-center text-sm text-[#667085]">
          Already registered?{' '}
          <Link
            to="/login"
            state={{ portalType: 'student' }}
            className="font-semibold text-[#2F2D7D] hover:underline"
          >
            Login here
          </Link>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
