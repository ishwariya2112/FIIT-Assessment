import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Clock,
  FileQuestion,
  Award,
  AlertTriangle,
  Play,
  Lock,
  Eye,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
  FolderOpen,
  ChevronRight,
  ArrowLeft,
  Layers,
  ListChecks,
  FileText,
  Code2,
  XCircle,
} from 'lucide-react';
import { api } from '../../services/api.js';
import { useAuth } from '../../app/AuthContext.jsx';
import { FiitHeader } from '../../components/FiitHeader.jsx';
import { FiitFooter } from '../../components/FiitFooter.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';

export function DashboardPage() {
  const { user } = useAuth();
  const isTrainer = user?.role === 'trainer';
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [banner, setBanner] = useState(location.state?.banner || null);

  const [selectedAsmtId, setSelectedAsmtId] = useState(location.state?.assessmentId || null);
  const [selectedSubjectKey, setSelectedSubjectKey] = useState(location.state?.subjectId || null);

  useEffect(() => {
    if (location.state?.banner) {
      setBanner(location.state.banner);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, location.state, navigate]);
  const [requestMsg, setRequestMsg] = useState('');
  const [requestingRound, setRequestingRound] = useState(null);

  const handleRequestAttempt = async (assessmentId, subjectId, roundNumber) => {
    setRequestMsg('');
    setRequestingRound(roundNumber);
    try {
      const res = await api.post(`/assessments/${assessmentId}/request-attempt`, {
        subjectId: subjectId || null,
        roundNumber,
      });
      setRequestMsg(res.data?.message || 'Attempt request sent to admin.');
      queryClient.invalidateQueries({ queryKey: ['assessments', 'assigned'] });
    } catch (err) {
      setRequestMsg(err?.response?.data?.message || 'Failed to send attempt request.');
    } finally {
      setRequestingRound(null);
    }
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ['assessments', 'assigned'],
    queryFn: async () => (await api.get('/assessments/assigned')).data,
  });

  const items = data?.assessments || [];

  // Group assigned items by assessmentId
  const groupedAssessments = [];
  const groupMap = new Map();
  for (const item of items) {
    const id = item.assessmentId;
    if (!groupMap.has(id)) {
      const group = {
        assessmentId: id,
        title: item.title,
        description: item.description,
        passRule: item.passRule,
        subjects: [],
      };
      groupMap.set(id, group);
      groupedAssessments.push(group);
    }
    groupMap.get(id).subjects.push(item);
  }

  const activeAsmt = groupedAssessments.find((g) => g.assessmentId === selectedAsmtId) || null;
  const activeSubject = activeAsmt
    ? activeAsmt.subjects.find((s) => (s.subjectId || 'all') === selectedSubjectKey) || null
    : null;

  const totalSubjects = items.length;
  const readyRounds = items.reduce(
    (sum, it) => sum + (it.rounds || []).filter((r) => r.status === 'READY').length,
    0
  );
  const clearedRounds = items.reduce(
    (sum, it) => sum + (it.rounds || []).filter((r) => r.status === 'CLEARED').length,
    0
  );
  const submittedRounds = items.reduce(
    (sum, it) => sum + (it.rounds || []).filter((r) => r.status === 'SUBMITTED').length,
    0
  );
  const notClearedRounds = items.reduce(
    (sum, it) => sum + (it.rounds || []).filter((r) => r.status === 'NOT_CLEARED').length,
    0
  );
  const disqualifiedRounds = items.reduce(
    (sum, it) => sum + (it.rounds || []).filter((r) => r.status === 'DISQUALIFIED').length,
    0
  );

  const ROUND_ICONS = {
    1: ListChecks,
    2: FileText,
    3: Code2,
  };

  return (
    <div className="min-h-screen bg-[#F8F9FD] flex flex-col">
      <FiitHeader />
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 flex-1">
        {banner && !(banner.type === 'danger' && !isLoading && disqualifiedRounds === 0) && (
          <div
            className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-xs sm:text-sm font-medium ${
              banner.type === 'danger'
                ? 'bg-red-50 border-red-200 text-[#C62828]'
                : banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-[#0F8A63]'
                : 'bg-amber-50 border-amber-200 text-[#B7791F]'
            }`}
          >
            <div className="flex items-center gap-3">
              {banner.type === 'danger' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-bold opacity-70 hover:opacity-100 px-1.5 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Hero Welcome Banner */}
        <section className="rounded-2xl p-6 sm:p-7 bg-[#2F2D7D] text-white shadow-md">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold tracking-wide uppercase">
                <ShieldCheck className="w-3.5 h-3.5" />
                Welcome to FIIT
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold">Welcome to FIIT, {user?.fullName}</h1>
              <p className="text-sm text-white/85 max-w-xl leading-relaxed">
                {isTrainer
                  ? 'Select an assigned assessment, open a subject, and complete your 2 rounds (MCQ → Subjective).'
                  : 'Select an assigned assessment, open a subject, and attend all 3 rounds (MCQ, Subjective, Programs).'}
              </p>
              <p className="text-xs text-white/75">
                {user?.domain ? `Specialization: ${user.domain}` : 'Proctored Assessment Portal'}
                {user?.cohort ? ` • Batch: ${user.cohort}` : ''}
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-xl px-5 py-4 border border-white/20 max-w-sm shrink-0">
              <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />{' '}
                {isTrainer ? '2-Round Trainer Policy' : '3-Round Student Policy'}
              </p>
              <p className="text-xs text-white/85 mt-1.5 leading-relaxed">
                {isTrainer
                  ? 'Clear Round 1 to unlock Round 2. Up to 3 attempts per round; Attempts 2 & 3 require admin approval.'
                  : 'All 3 rounds are open to attend. Strictly one attempt per round — your scored marks are displayed upon completion.'}
              </p>
            </div>
          </div>
        </section>

        {/* Summary KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="fiit-card p-5 flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-md hover:border-[#2F2D7D]/40 transition-all duration-200">
            <div className="w-11 h-11 rounded-xl bg-[#2F2D7D]/10 flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5 text-[#2F2D7D]" />
            </div>
            <div>
              <p className="text-xs text-[#667085] font-medium">Assigned Assessments &amp; Subjects</p>
              <p className="text-xl font-bold text-[#2F2D7D] mt-0.5">
                {groupedAssessments.length} <span className="text-xs font-medium text-[#667085]">Assessments</span> • {totalSubjects}{' '}
                <span className="text-xs font-medium text-[#667085]">Subjects</span>
              </p>
            </div>
          </div>
          {isTrainer ? (
            <div className="fiit-card p-5 flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-md hover:border-[#0F8A63]/40 transition-all duration-200">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-[#0F8A63]" />
              </div>
              <div>
                <p className="text-xs text-[#667085] font-medium">Rounds Cleared / Ready</p>
                <p className="text-2xl font-bold text-[#2F2D7D]">
                  {clearedRounds} <span className="text-sm font-medium text-[#667085]">/ {readyRounds} ready</span>
                </p>
              </div>
            </div>
          ) : (
            <div className="fiit-card p-5 flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-md hover:border-[#0F8A63]/40 transition-all duration-200">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-[#0F8A63]" />
              </div>
              <div>
                <p className="text-xs text-[#667085] font-medium">Rounds Submitted / Ready</p>
                <p className="text-2xl font-bold text-[#2F2D7D]">
                  {submittedRounds} <span className="text-sm font-medium text-[#667085]">/ {readyRounds} ready</span>
                </p>
              </div>
            </div>
          )}
          <div className="fiit-card p-5 flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-md hover:border-[#C62828]/40 transition-all duration-200">
            <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-[#C62828]" />
            </div>
            <div>
              <p className="text-xs text-[#667085] font-medium">Disqualified Rounds</p>
              <p className="text-2xl font-bold text-[#C62828]">{disqualifiedRounds}</p>
            </div>
          </div>
        </section>

        <div>

        {isLoading ? (
          <div className="fiit-card p-10 text-center text-sm text-[#667085]">
            Loading your assigned assessments...
          </div>
        ) : error ? (
          <div className="fiit-card p-6 text-sm text-[#C62828]">
            Failed to load assigned assessments. Please refresh the page.
          </div>
        ) : groupedAssessments.length === 0 ? (
          <div className="fiit-card p-10 text-center text-sm text-[#667085]">
            No assessments are currently assigned to your account.
          </div>
        ) : activeAsmt && activeSubject ? (
          /* LEVEL 3: 3 Rounds inside Selected Subject */
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E3E7EF]">
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedSubjectKey(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#667085] hover:text-[#2F2D7D] mb-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Subjects ({activeAsmt.title})
                </button>
                <h2 className="text-xl font-bold text-[#2F2D7D]">
                  {activeAsmt.title} → {activeSubject.subjectName}
                </h2>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#2F2D7D]/10 text-[#2F2D7D] text-xs font-bold">
                {isTrainer ? '2 Progressive Rounds' : '3 Progressive Rounds'}
              </span>
            </div>

            {requestMsg && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#0F8A63]">
                {requestMsg}
              </div>
            )}

            <div className={`grid grid-cols-1 ${isTrainer ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-5`}>
              {(activeSubject.rounds || []).map((r) => {
                const Icon = ROUND_ICONS[r.roundNumber] || ListChecks;
                const isReady = r.status === 'READY' && r.questionCount > 0;
                const isInProgress = r.status === 'IN_PROGRESS' && Boolean(r.attempt?.id);
                const isLocked = r.status === 'LOCKED';
                const isPendingReview = r.status === 'SUBMITTED' && isTrainer;
                const r2Pending = (activeSubject.rounds || []).find((x) => x.roundNumber === 2)?.status === 'SUBMITTED';
                const canViewResult =
                  (['CLEARED', 'NOT_CLEARED', 'DISQUALIFIED'].includes(r.status) ||
                    (!isTrainer && r.status === 'SUBMITTED')) &&
                  r.attempt?.id;

                return (
                  <div
                    key={r.roundNumber}
                    className={`fiit-card p-6 flex flex-col justify-between gap-4 ${
                      isLocked ? 'opacity-75 bg-slate-50/70' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-10 h-10 rounded-xl bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="flex items-center gap-2">
                          {isTrainer && r.maxAttempts && (
                            <span className="px-2 py-0.5 rounded-full bg-[#F8F9FD] border border-[#E3E7EF] text-[10px] font-bold text-[#2F2D7D]">
                              Attempt{' '}
                              {r.status === 'READY' && r.attemptsUsed > 0
                                ? Math.min(r.maxAttempts, r.attemptsUsed + 1)
                                : r.attemptNumber || 1}
                              /{r.maxAttempts}
                            </span>
                          )}
                          <StatusBadge status={r.status} />
                        </div>
                      </div>

                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#2F2D7D]/75">
                          Type: {r.type}
                        </span>
                        <h3 className="text-lg font-bold text-[#2F2D7D] mt-0.5">{r.title}</h3>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#E3E7EF] text-xs">
                        <div className="flex items-center gap-1.5 text-[#273247] font-medium">
                          <Clock className="w-3.5 h-3.5 text-[#2F2D7D] shrink-0" />
                          <span>{r.durationMinutes} mins</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[#273247] font-medium">
                          <FileQuestion className="w-3.5 h-3.5 text-[#2F2D7D] shrink-0" />
                          <span>{r.questionCount} Qs</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[#273247] font-medium">
                          <Award className="w-3.5 h-3.5 text-[#2F2D7D] shrink-0" />
                          <span>{r.totalMarks} Marks</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[#273247] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#0F8A63] shrink-0" />
                          {isTrainer ? (
                            <span>
                              Pass: {r.passMark > 0 ? `${r.passMark} Marks` : `${r.fallbackPassPercentage ?? 60}%`}
                            </span>
                          ) : (
                            <span>
                              Score:{' '}
                              {r.attempt && r.attempt.score !== null && r.attempt.score !== undefined
                                ? `${r.attempt.score} / ${r.attempt.maxScore || r.totalMarks}`
                                : '—'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 space-y-2">
                      {isInProgress ? (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              if (!document.fullscreenElement) {
                                await document.documentElement.requestFullscreen?.();
                              }
                            } catch {
                              // Ignore if browser blocks fullscreen
                            }
                            navigate(`/attempt/${r.attempt.id}`);
                          }}
                          className="fiit-btn-primary w-full py-2.5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                          <span>Resume Round {r.roundNumber}</span>
                        </button>
                      ) : isReady ? (
                        <Link
                          to={`/assessments/${activeSubject.assessmentId}/instructions?subjectId=${
                            activeSubject.subjectId || ''
                          }&roundNumber=${r.roundNumber}`}
                          className="fiit-btn-primary w-full py-2.5 text-sm inline-flex items-center justify-center gap-2"
                        >
                          <Play className="w-4 h-4" />
                          <span>
                            {isTrainer && r.attemptsUsed > 0
                              ? `Start Round ${r.roundNumber} (Attempt ${r.attemptsUsed + 1})`
                              : `Start Round ${r.roundNumber}`}
                          </span>
                        </Link>
                      ) : r.status === 'READY' && r.questionCount === 0 ? (
                        <button
                          disabled
                          className="w-full py-2.5 text-xs font-semibold rounded-xl bg-slate-100 text-[#667085] border border-[#E3E7EF] cursor-not-allowed"
                        >
                          No Questions Added Yet
                        </button>
                      ) : isPendingReview ? (
                        <button
                          disabled
                          className="w-full py-2.5 text-xs font-semibold rounded-xl bg-amber-50 text-[#B7791F] border border-amber-200 cursor-not-allowed"
                        >
                          Under Review • Wait 10 mins for Instructions
                        </button>
                      ) : canViewResult ? (
                        <>
                          <Link
                            to={`/results/${r.attempt.id}`}
                            state={{
                              assessmentId: activeSubject.assessmentId,
                              subjectId: activeSubject.subjectId || 'all',
                            }}
                            className="w-full py-2.5 text-sm font-semibold rounded-xl border border-[#2F2D7D] text-[#2F2D7D] hover:bg-[#2F2D7D]/5 inline-flex items-center justify-center gap-2"
                          >
                            <Eye className="w-4 h-4" />
                            <span>View Result</span>
                          </Link>
                          {isTrainer && r.status === 'NOT_CLEARED' && r.pendingRequest ? (
                            <div className="w-full py-2 px-3 text-center text-xs font-semibold rounded-xl bg-amber-50 text-[#B7791F] border border-amber-200">
                              Attempt {r.pendingRequest.attemptNumber} Request Pending Admin Approval
                            </div>
                          ) : isTrainer && r.status === 'NOT_CLEARED' && r.canRequestNextAttempt ? (
                            <button
                              type="button"
                              disabled={requestingRound === r.roundNumber}
                              onClick={() =>
                                handleRequestAttempt(
                                  activeSubject.assessmentId,
                                  activeSubject.subjectId,
                                  r.roundNumber
                                )
                              }
                              className="w-full py-2 text-xs font-bold rounded-xl bg-[#2F2D7D] text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
                            >
                              {requestingRound === r.roundNumber
                                ? 'Sending Request...'
                                : `Request Attempt ${r.nextAttemptNumber}`}
                            </button>
                          ) : null}
                        </>
                      ) : (
                        <button
                          disabled
                          className="w-full py-2.5 text-xs font-semibold rounded-xl bg-slate-100 text-[#667085] border border-[#E3E7EF] inline-flex items-center justify-center gap-1.5 cursor-not-allowed"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {isLocked
                              ? r.roundNumber === 3 && r2Pending
                                ? 'Waiting for Admin Approval (Round 2)'
                                : `Clear Round ${r.roundNumber - 1} to Unlock`
                              : 'Attempt Locked'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : activeAsmt ? (
          /* LEVEL 2: Subjects inside Selected Assessment */
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E3E7EF]">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAsmtId(null);
                    setSelectedSubjectKey(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#667085] hover:text-[#2F2D7D] mb-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Assigned Assessments
                </button>
                <h2 className="text-xl font-bold text-[#2F2D7D]">
                  {activeAsmt.title} — Assigned Subjects
                </h2>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#2F2D7D]/10 text-[#2F2D7D] text-xs font-bold">
                {activeAsmt.subjects.length} Subject(s)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {activeAsmt.subjects.map((subj) => (
                <div
                  key={subj.subjectId || 'all'}
                  onClick={() => setSelectedSubjectKey(subj.subjectId || 'all')}
                  className="fiit-card p-6 hover:border-[#2F2D7D] hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-4"
                >
                  <div className="space-y-2">
                    <span className="text-xs font-bold uppercase text-[#2F2D7D]/75">
                      {isTrainer
                        ? '2 Rounds (MCQ • Subjective)'
                        : '3 Rounds (MCQ • Subjective • Programs)'}
                    </span>
                    <h3 className="text-lg font-bold text-[#2F2D7D]">{subj.subjectName}</h3>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#2F2D7D] shrink-0" />
                </div>
              ))}
            </div>
          </section>
        ) : (
          /* LEVEL 1: Assigned Assessments List */
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E3E7EF]">
              <h2 className="text-xl font-bold text-[#2F2D7D]">Assigned Assessments</h2>
              <span className="px-3 py-1 rounded-full bg-[#2F2D7D]/10 text-[#2F2D7D] text-xs font-bold">
                {groupedAssessments.length} Assessment(s)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {groupedAssessments.map((asmt) => (
                <div
                  key={asmt.assessmentId}
                  onClick={() => {
                    setSelectedAsmtId(asmt.assessmentId);
                    setSelectedSubjectKey(null);
                  }}
                  className="fiit-card p-6 hover:border-[#2F2D7D] hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center shrink-0">
                      <FolderOpen className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-[#2F2D7D]">{asmt.title}</h3>
                      <p className="text-xs text-[#667085] mt-1">
                        {asmt.subjects.length} Subject{asmt.subjects.length !== 1 ? 's' : ''} Assigned • Click to view subjects
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-[#2F2D7D] shrink-0" />
                </div>
              ))}
            </div>
          </section>
        )}
        </div>
      </main>
      <FiitFooter />
    </div>
  );
}
