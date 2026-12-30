import { useParams, useLocation, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Award, CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../app/AuthContext.jsx';
import { FiitHeader } from '../../components/FiitHeader.jsx';
import { FiitFooter } from '../../components/FiitFooter.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';

export function ResultPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';
  const { attemptId } = useParams();
  const location = useLocation();
  const { data, isLoading, error } = useQuery({
    queryKey: ['result', attemptId],
    queryFn: async () => (await api.get(`/results/${attemptId}`)).data,
  });

  const result = data?.result;
  const returnState = {
    assessmentId: location.state?.assessmentId || result?.assessmentId || null,
    subjectId: location.state?.subjectId || result?.subjectId || 'all',
  };

  return (
    <div className="min-h-screen bg-[#F8F9FD] flex flex-col">
      <FiitHeader />
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1 animate-fiit-enter">
        <Link
          to="/dashboard"
          state={returnState}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#667085] hover:text-[#2F2D7D] mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>

        {isLoading ? (
          <div className="fiit-card p-10 text-center text-sm text-[#667085]">Loading result...</div>
        ) : error || !result ? (
          <div className="fiit-card p-6 text-sm text-[#C62828]">Unable to load result.</div>
        ) : (
          <div className="fiit-card overflow-hidden">
            <div className="bg-[#2F2D7D] px-6 py-5 text-white text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-white/75">
                {result.roundNumber ? `Round ${result.roundNumber} Summary` : 'Assessment Summary'}
              </p>
              <h1 className="text-xl font-bold mt-1">{result.assessmentTitle}</h1>
            </div>

            <div className="p-6 sm:p-8 text-center space-y-5">
              <div className="flex justify-center">
                {result.status === 'CLEARED' ? (
                  <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                    <CheckCircle2 className="w-9 h-9 text-[#0F8A63]" />
                  </div>
                ) : result.status === 'DISQUALIFIED' ? (
                  <div className="w-16 h-16 rounded-full bg-red-50 border border-red-200 flex items-center justify-center">
                    <ShieldAlert className="w-9 h-9 text-[#C62828]" />
                  </div>
                ) : result.status === 'NOT_CLEARED' ? (
                  <div className="w-16 h-16 rounded-full bg-orange-50 border border-orange-200 flex items-center justify-center">
                    <XCircle className="w-9 h-9 text-[#B7791F]" />
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#2F2D7D]/10 flex items-center justify-center">
                    <Award className="w-9 h-9 text-[#2F2D7D]" />
                  </div>
                )}
              </div>

              <div>
                <StatusBadge status={result.status} />
                <p className="text-sm text-[#667085] mt-3 max-w-md mx-auto">
                  {result.status === 'DISQUALIFIED'
                    ? 'Disqualified – Your attempt was locked due to policy violations. You cannot retake this round.'
                    : isStudent || result.status === 'SUBMITTED'
                    ? 'Your submission and score have been recorded.'
                    : result.status === 'CLEARED'
                    ? 'Congratulations! You have cleared this round and unlocked the next stage.'
                    : result.resultReleased
                    ? 'Round Completed – Not Cleared.'
                    : 'Your submission has been recorded and is awaiting Admin result release.'}
                </p>
              </div>

              {result.score !== null && (
                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#E3E7EF]">
                  <div className="p-3.5 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF]">
                    <p className="text-xs text-[#667085]">Score</p>
                    <p className="text-lg font-bold text-[#2F2D7D] mt-0.5">
                      {result.score} / {result.maxScore}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF]">
                    <p className="text-xs text-[#667085]">Percentage</p>
                    <p className="text-lg font-bold text-[#2F2D7D] mt-0.5">{result.percentage}%</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF]">
                    <p className="text-xs text-[#667085]">Warnings</p>
                    <p className="text-lg font-bold text-[#C62828] mt-0.5">{result.strikeCount}</p>
                  </div>
                </div>
              )}

              <div className="pt-2">
                <Link
                  to="/dashboard"
                  state={returnState}
                  className="fiit-btn-primary px-6 py-2.5 text-sm inline-block"
                >
                  Return to Dashboard
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>
      <FiitFooter />
    </div>
  );
}
