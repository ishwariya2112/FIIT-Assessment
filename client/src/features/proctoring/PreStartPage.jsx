import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import {
  Camera,
  Maximize2,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Clock,
  FileQuestion,
  Award,
  Layers,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api, getApiErrorMessage } from '../../services/api.js';
import { FiitHeader } from '../../components/FiitHeader.jsx';
import { FiitFooter } from '../../components/FiitFooter.jsx';

export function PreStartPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const subjectId = searchParams.get('subjectId');
  const roundNumber = searchParams.get('roundNumber');
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['assessment', id, 'instructions', subjectId, roundNumber],
    queryFn: async () =>
      (
        await api.get(`/assessments/${id}/instructions`, {
          params: {
            ...(subjectId ? { subjectId } : {}),
            ...(roundNumber ? { roundNumber } : {}),
          },
        })
      ).data,
  });

  const assessment = data?.assessment;
  const accommodated = data?.accommodatedProctoring;
  const requireWebcam = assessment?.proctoringConfig?.requireWebcam && !accommodated;

  useEffect(() => {
    let mounted = true;
    async function initCamera() {
      if (!assessment) return;
      if (!requireWebcam) {
        setCameraReady(true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraReady(true);
        setCameraError('');
      } catch {
        setCameraReady(false);
        setCameraError(
          'Camera permission denied or no webcam detected. Please allow camera access to proceed.'
        );
      }
    }
    initCamera();
    return () => {
      mounted = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [assessment, requireWebcam]);

  const handleStart = async () => {
    setStartError('');
    setStarting(true);
    try {
      if (assessment?.proctoringConfig?.requireFullscreen && !accommodated) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
      }
      const res = await api.post('/attempts/start', {
        assessmentId: id,
        subjectId: subjectId || undefined,
        roundNumber: roundNumber ? Number(roundNumber) : undefined,
      });
      navigate(`/attempt/${res.data.attempt.id}`, { replace: true });
    } catch (err) {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      setStartError(getApiErrorMessage(err, 'Unable to start assessment'));
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FD] flex flex-col">
      <FiitHeader />
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1 animate-fiit-enter">
        <Link
          to="/dashboard"
          state={{ assessmentId: id, subjectId: subjectId || 'all' }}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#667085] hover:text-[#2F2D7D] mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Rounds</span>
        </Link>

        {isLoading ? (
          <div className="fiit-card p-10 text-center text-sm text-[#667085]">Loading instructions...</div>
        ) : error || !assessment ? (
          <div className="fiit-card p-6 text-sm text-[#C62828]">
            {getApiErrorMessage(error, 'Assessment instructions unavailable')}
          </div>
        ) : (
          <div className="fiit-card overflow-hidden">
            {/* Top Banner */}
            <div className="bg-[#2F2D7D] px-6 sm:px-8 py-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold uppercase tracking-wider">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Pre-Start Readiness {assessment.subjectName ? `• ${assessment.subjectName}` : ''}
                  {roundNumber ? ` • Round ${roundNumber}` : ''}
                </span>
                <h1 className="text-2xl font-bold mt-2">{assessment.title}</h1>
                <p className="text-sm text-white/80 mt-1">
                  {assessment.instructions || assessment.description}
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {/* 4 Stat Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] text-[#667085] font-medium">Duration</p>
                    <p className="text-sm font-bold text-[#2F2D7D]">{assessment.durationMinutes} mins</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center shrink-0">
                    <FileQuestion className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] text-[#667085] font-medium">Questions</p>
                    <p className="text-sm font-bold text-[#2F2D7D]">{assessment.questionCount}</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] text-[#667085] font-medium">Format</p>
                    <p className="text-sm font-bold text-[#2F2D7D]">{assessment.type}</p>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] text-[#667085] font-medium">Pass Mark</p>
                    <p className="text-sm font-bold text-[#2F2D7D]">
                      {assessment.passRule?.value}
                      {assessment.passRule?.type === 'PERCENTAGE' ? '%' : ' Marks'}
                    </p>
                  </div>
                </div>
              </div>

              {/* 2-Column Rules & Webcam Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
                <div className="lg:col-span-3 space-y-3">
                  <h2 className="text-sm font-bold text-[#2F2D7D] uppercase tracking-wider">
                    Proctoring &amp; Anti-Cheat Rules
                  </h2>
                  <div className="space-y-2.5">
                    {[
                      {
                        icon: Lock,
                        title: 'Single-Attempt Rule',
                        text: 'Strictly one attempt for this round. Once started, you cannot restart.',
                      },
                      {
                        icon: Camera,
                        title: '1-Minute Setup (Yellow → Green)',
                        text: 'Webcam starts with a Yellow border for 60s. Click "I am Ready" or it turns Green automatically.',
                      },
                      {
                        icon: AlertTriangle,
                        title: 'AI Head-Turn & Phone Detection (Red Alert)',
                        text: 'Turning your head left/right, leaving the frame, or showing a mobile phone turns the border Red and adds a warning.',
                      },
                      {
                        icon: Maximize2,
                        title: 'Fullscreen & 3-Warning Limit',
                        text: 'Strikes 1–3 show progressive warnings; the 4th violation disqualifies and exits immediately.',
                      },
                    ].map((r) => {
                      const RIcon = r.icon;
                      return (
                        <div
                          key={r.title}
                          className="p-3.5 rounded-xl border border-[#E3E7EF] bg-[#F8F9FD] flex items-start gap-3"
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center shrink-0 mt-0.5">
                            <RIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[#273247]">{r.title}</p>
                            <p className="text-xs text-[#667085] mt-0.5 leading-relaxed">{r.text}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-2 p-5 rounded-2xl border border-[#E3E7EF] bg-[#F8F9FD] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#2F2D7D] flex items-center gap-2">
                      <Camera className="w-4 h-4" /> Webcam Preview
                    </span>
                    {accommodated ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#0F8A63] text-xs font-bold">
                        Accommodated
                      </span>
                    ) : cameraReady ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#0F8A63] text-xs font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-[#C62828] text-xs font-bold">
                        Required
                      </span>
                    )}
                  </div>

                  {requireWebcam ? (
                    <div className="aspect-video bg-slate-900 rounded-xl overflow-hidden border-2 border-[#2F2D7D]/20">
                      <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="aspect-video bg-white border border-[#E3E7EF] rounded-xl flex items-center justify-center text-xs text-[#667085]">
                      Webcam proctoring waived / accommodated
                    </div>
                  )}

                  {cameraError && (
                    <p className="text-xs text-[#C62828] flex items-start gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{cameraError}</span>
                    </p>
                  )}
                </div>
              </div>

              {startError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-sm text-[#C62828]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{startError}</span>
                </div>
              )}

              <label className="flex items-start gap-3 p-4 rounded-xl bg-[#2F2D7D]/5 border border-[#2F2D7D]/20 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-[#E3E7EF] text-[#2F2D7D]"
                />
                <span className="text-sm font-medium text-[#273247]">
                  I consent to webcam video proctoring (no audio recorded) and fullscreen monitoring, and I am ready to begin my single attempt.
                </span>
              </label>

              <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#E3E7EF]">
                <Link
                  to="/dashboard"
                  state={{ assessmentId: id, subjectId: subjectId || 'all' }}
                  className="px-5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm font-semibold text-[#667085] hover:bg-slate-50"
                >
                  Cancel &amp; Return
                </Link>
                <button
                  type="button"
                  disabled={!consentChecked || !cameraReady || starting}
                  onClick={handleStart}
                  className="fiit-btn-primary px-6 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                  <span>{starting ? 'Starting Attempt...' : 'Accept & Enter Fullscreen'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
      <FiitFooter />
    </div>
  );
}
