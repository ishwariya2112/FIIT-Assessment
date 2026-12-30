import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  FileCheck2,
  Maximize2,
  Camera,
  AlertTriangle,
  Lock,
  Ban,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api.js';
import { useAuth } from '../../app/AuthContext.jsx';
import { FiitHeader } from '../../components/FiitHeader.jsx';
import { FiitFooter } from '../../components/FiitFooter.jsx';

const RULE_HIGHLIGHTS = [
  {
    icon: Lock,
    title: 'Single-Attempt Policy',
    desc: 'Strictly one attempt per assessment. Once started, you cannot restart or retake.',
  },
  {
    icon: Maximize2,
    title: 'Fullscreen & Focus Lock',
    desc: 'Remain in fullscreen mode. Exiting fullscreen or switching tabs logs a violation.',
  },
  {
    icon: AlertTriangle,
    title: 'Three-Warnings Maximum',
    desc: 'Strikes 1–3 issue progressive warnings. A 4th violation disqualifies and locks the attempt.',
  },
  {
    icon: Camera,
    title: 'AI Webcam & Device Check',
    desc: 'Keep your face centered. Head turns, missing face, or mobile phones trigger alerts.',
  },
  {
    icon: Ban,
    title: 'Restricted Shortcuts',
    desc: 'Copy, paste, cut, right-click context menu, and screenshot shortcuts are monitored.',
  },
];

export function TermsPage() {
  const navigate = useNavigate();
  const { user, refetchAuth, onboarding, logout } = useAuth();
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['policies', 'active'],
    queryFn: async () => (await api.get('/policies/active')).data,
  });

  const handleBack = async () => {
    if (onboarding?.termsAccepted && onboarding?.profileCompleted) {
      navigate('/dashboard');
    } else {
      await logout();
      navigate('/login', { replace: true, state: { portalType: 'student' } });
    }
  };

  const handleAccept = async (e) => {
    e.preventDefault();
    if (!checked || !data?.policy) return;
    setError('');
    setSubmitting(true);
    try {
      await api.post('/policies/accept', {
        policyVersionId: data.policy.id,
        accepted: true,
      });
      await refetchAuth();
      navigate(user?.role === 'trainer' || onboarding?.profileCompleted ? '/dashboard' : '/profile', {
        replace: true,
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to record acceptance'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FD] flex flex-col">
      <FiitHeader />
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1 animate-fiit-enter">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#667085] hover:text-[#2F2D7D] cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{onboarding?.profileCompleted ? 'Back to Dashboard' : 'Back to Login'}</span>
          </button>

          {/* Onboarding Stepper */}
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="px-3 py-1 rounded-full bg-[#2F2D7D] text-white">1. Instructions</span>
            {user?.role !== 'trainer' && (
              <>
                <span className="text-[#667085]">→</span>
                <span className="px-3 py-1 rounded-full bg-white border border-[#E3E7EF] text-[#667085]">
                  2. Profile
                </span>
              </>
            )}
            <span className="text-[#667085]">→</span>
            <span className="px-3 py-1 rounded-full bg-white border border-[#E3E7EF] text-[#667085]">
              {user?.role === 'trainer' ? '2. Assessment' : '3. Assessment'}
            </span>
          </div>
        </div>

        <div className="fiit-card overflow-hidden">
          <div className="bg-[#2F2D7D] px-6 py-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold">
                  {data?.policy?.title || 'Assessment Instructions & Code of Conduct'}
                </h1>
                <p className="text-xs text-white/80 mt-0.5">
                  Policy Version: {data?.policy?.version || '1.0'} • Mandatory Acknowledgement
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 text-xs font-semibold self-start sm:self-center">
              <FileCheck2 className="w-4 h-4" /> Single-Round Evaluation
            </span>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Key Rules Grid */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#667085] mb-3">
                Key Assessment &amp; Proctoring Guidelines
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {RULE_HIGHLIGHTS.map((rule) => {
                  const Icon = rule.icon;
                  return (
                    <div
                      key={rule.title}
                      className="p-4 rounded-xl border border-[#E3E7EF] bg-[#F8F9FD] hover:bg-white hover:-translate-y-0.5 hover:shadow-md hover:border-[#2F2D7D]/40 transition-all duration-200"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center mb-2.5">
                        <Icon className="w-4 h-4" />
                      </div>
                      <p className="text-sm font-bold text-[#273247]">{rule.title}</p>
                      <p className="text-xs text-[#667085] mt-1 leading-relaxed">{rule.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Official Policy Document */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#667085] mb-2">
                Official Policy Terms
              </h2>
              {isLoading ? (
                <div className="py-10 text-center text-sm text-[#667085]">Loading policy...</div>
              ) : (
                <div className="p-4 sm:p-5 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] text-sm text-[#273247] whitespace-pre-line leading-relaxed max-h-56 overflow-y-auto">
                  {data?.policy?.content}
                </div>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-sm text-[#C62828]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAccept} className="space-y-5 pt-4 border-t border-[#E3E7EF]">
              <label
                className={`flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer select-none ${
                  checked
                    ? 'bg-[#2F2D7D]/10 border-[#2F2D7D]/40 shadow-xs'
                    : 'bg-[#2F2D7D]/5 border-[#2F2D7D]/20 hover:border-[#2F2D7D]/40'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-[#E3E7EF] text-[#2F2D7D] focus:ring-[#2F2D7D]"
                />
                <span className="text-sm font-medium text-[#273247]">
                  I have read and understood the Assessment Instructions, Single-Attempt Policy, and Proctoring Code of Conduct, and I agree to abide by all rules.
                </span>
              </label>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleBack}
                  className="px-5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm font-semibold text-[#667085] hover:bg-[#F8F9FD] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={!checked || submitting}
                  className="fiit-btn-primary px-6 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Saving...'
                      : user?.role === 'trainer'
                      ? 'Proceed to Assessments'
                      : 'Proceed to Profile Update'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
      <FiitFooter />
    </div>
  );
}
