import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Lock,
  Mail,
  AlertCircle,
  GraduationCap,
  Briefcase,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api.js';
import { useAuth } from '../../app/AuthContext.jsx';
import { getPostAuthRoute } from '../../app/RouteGuards.jsx';
import { AuthSplitLayout } from '../../components/AuthSplitLayout.jsx';

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { refetchAuth } = useAuth();

  const successMessage = location.state?.registeredMessage || '';
  const initialPortal = location.state?.portalType || (successMessage ? 'student' : null); // null = Portal Selection screen first

  const [portalType, setPortalType] = useState(initialPortal);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let res = null;
      let lastErr = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          res = await api.post('/auth/login', { email, password });
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          const isTransientProxyErr =
            !err?.response ||
            (err.response.status >= 500 && !err.response.data?.error?.message);
          if (!isTransientProxyErr || attempt === 2) break;
          await new Promise((r) => setTimeout(r, 1200));
        }
      }
      if (lastErr) throw lastErr;
      await refetchAuth();
      const target = getPostAuthRoute(res.data.user, res.data.onboarding);
      navigate(target, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout>
      {!portalType ? (
        /* Step 1: Only Student / Trainer Selection */
        <div key="portal-select" className="space-y-6 animate-fiit-enter">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2F2D7D]">
              <ShieldCheck className="w-4 h-4" /> Get Started
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#2F2D7D] mt-1">
              Choose Your Portal
            </h2>
            <p className="text-sm text-[#667085] mt-1">
              Select your role below to continue to the login screen.
            </p>
          </div>

          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setPortalType('student');
                setError('');
              }}
              className="group w-full text-left fiit-card p-5 sm:p-6 border-2 border-[#E3E7EF] hover:border-[#2F2D7D] hover:-translate-y-1 hover:shadow-lg transition-all duration-200 cursor-pointer flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#2F2D7D]/10 group-hover:bg-[#2F2D7D] text-[#2F2D7D] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#273247] group-hover:text-[#2F2D7D] transition-colors">
                    Student
                  </h3>
                  <p className="text-xs sm:text-sm text-[#667085] mt-0.5">
                    Login or register as a new student to take your assessment
                  </p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-[#667085] group-hover:text-[#2F2D7D] group-hover:translate-x-1 transition-all shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPortalType('trainer');
                setError('');
              }}
              className="group w-full text-left fiit-card p-5 sm:p-6 border-2 border-[#E3E7EF] hover:border-[#2F2D7D] hover:-translate-y-1 hover:shadow-lg transition-all duration-200 cursor-pointer flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#2F2D7D]/10 group-hover:bg-[#2F2D7D] text-[#2F2D7D] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                  <Briefcase className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#273247] group-hover:text-[#2F2D7D] transition-colors">
                    Trainer
                  </h3>
                  <p className="text-xs sm:text-sm text-[#667085] mt-0.5">
                    Sign in using your Admin-provided trainer email &amp; password
                  </p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-[#667085] group-hover:text-[#2F2D7D] group-hover:translate-x-1 transition-all shrink-0" />
            </button>
          </div>

          <p className="text-center text-xs text-[#667085] pt-2">
            Protected by FIIT Single-Attempt &amp; Proctoring Policy
          </p>
        </div>
      ) : (
        /* Step 2: Role-Specific Login Screen */
        <div key={`login-${portalType}`} className="animate-fiit-enter">
          <button
            type="button"
            onClick={() => {
              setPortalType(null);
              setError('');
              setEmail('');
              setPassword('');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#667085] hover:text-[#2F2D7D] mb-4 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Portal Selection</span>
          </button>

          <div className="fiit-card p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#2F2D7D] text-white flex items-center justify-center shrink-0">
                {portalType === 'trainer' ? (
                  <Briefcase className="w-5 h-5" />
                ) : (
                  <GraduationCap className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2 className="text-2xl font-bold text-[#2F2D7D]">
                  {portalType === 'trainer' ? 'Trainer Login' : 'Student Login'}
                </h2>
                <p className="text-xs sm:text-sm text-[#667085]">
                  {portalType === 'trainer'
                    ? 'Enter your trainer email and password'
                    : 'Sign in to access your assigned assessment'}
                </p>
              </div>
            </div>

            {successMessage && portalType === 'student' && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-sm text-[#0F8A63]">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </div>
            )}

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#C62828]">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#273247] mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    name="fiit_login_email"
                    autoComplete="off"
                    readOnly
                    onFocus={(e) => e.target.removeAttribute('readonly')}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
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
                    name="fiit_login_password"
                    autoComplete="new-password"
                    readOnly
                    onFocus={(e) => e.target.removeAttribute('readonly')}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E3E7EF] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="fiit-btn-primary w-full py-2.5 text-sm cursor-pointer"
              >
                {loading ? 'Signing in...' : 'Login'}
              </button>
            </form>

            {/* Register link ONLY for Student */}
            {portalType === 'student' && (
              <div className="pt-5 border-t border-[#E3E7EF] text-center text-sm text-[#667085]">
                New student?{' '}
                <Link to="/register" className="font-semibold text-[#2F2D7D] hover:underline">
                  Register here
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </AuthSplitLayout>
  );
}
