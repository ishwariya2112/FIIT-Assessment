import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
  Moon,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sun,
  Terminal,
  XCircle,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api.js';
import { useAuth } from '../../app/AuthContext.jsx';

export function LiveAssessmentPage() {
  const { user } = useAuth();
  const isTrainer = user?.role === 'trainer';
  const { id: attemptId } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(null);
  const [assessment, setAssessment] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [savedAnsweredIds, setSavedAnsweredIds] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [strikeCount, setStrikeCount] = useState(0);
  const [warningThreshold, setWarningThreshold] = useState(3);
  const [warningBanner, setWarningBanner] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [runningCode, setRunningCode] = useState(false);
  const [editorTheme, setEditorTheme] = useState('dark');

  // Webcam state machine: 'YELLOW' (1-min setup) -> 'GREEN' (active) -> 'RED' (violation flash)
  const [webcamStatus, setWebcamStatus] = useState('YELLOW');
  const [graceSeconds, setGraceSeconds] = useState(60);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [cvNotice, setCvNotice] = useState('Loading AI proctoring...');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const lastStrikeAtRef = useRef(0);
  const isEndingRef = useRef(false);
  const webcamStatusRef = useRef('YELLOW');
  const redTimerRef = useRef(null);
  const cocoModelRef = useRef(false);
  const faceDetectorRef = useRef(false);
  const workerRef = useRef(null);
  const awayStreakRef = useRef(0);
  const absentStreakRef = useRef(0);
  const readyAtRef = useRef(0);
  const cvTickRef = useRef(0);
  const isDetectingRef = useRef(false);
  const cvCanvasRef = useRef(null);
  const expiresAtMsRef = useRef(0);
  const reportEventRef = useRef(null);
  const attemptMetaRef = useRef({ assessmentId: null, subjectId: 'all' });

  useEffect(() => {
    webcamStatusRef.current = webcamStatus;
  }, [webcamStatus]);

  const exitFullscreenSafely = () => {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Load attempt state
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get(`/attempts/${attemptId}`);
        if (!active) return;
        const data = res.data;
        if (data.attempt.status !== 'IN_PROGRESS') {
          exitFullscreenSafely();
          navigate(`/results/${attemptId}`, { replace: true });
          return;
        }
        setAttempt(data.attempt);
        setAssessment(data.assessment);
        attemptMetaRef.current = {
          assessmentId: data.attempt.assessmentId || data.assessment?.id || null,
          subjectId: data.attempt.subjectId || 'all',
        };
        setQuestions(data.questions || []);
        expiresAtMsRef.current = Date.now() + (data.attempt.remainingSeconds || 0) * 1000;
        setRemainingSeconds(data.attempt.remainingSeconds);
        setStrikeCount(data.attempt.strikeCount || 0);
        setWarningThreshold(data.attempt.warningThreshold || 3);

        if (data.attempt.accommodated) {
          setWebcamStatus('GREEN');
          setGraceSeconds(0);
        }

        const ansMap = {};
        const initSaved = {};
        for (const a of data.answers || []) {
          ansMap[a.questionId] = a.answer;
          if (a.answer && typeof a.answer === 'object') {
            if (a.answer.allPassed || (Array.isArray(a.answer.testResults) && a.answer.testResults.length > 0)) {
              initSaved[a.questionId] = true;
            }
          } else if (String(a.answer || '').trim().length > 0) {
            initSaved[a.questionId] = true;
          }
        }
        setAnswers(ansMap);
        setSavedAnsweredIds(initSaved);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to load assessment session'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [attemptId, navigate]);

  const handleSubmit = useCallback(
    async (isAuto = false) => {
      if (isEndingRef.current) return;
      isEndingRef.current = true;
      setSubmitting(true);
      try {
        const res = await api.post(`/attempts/${attemptId}/submit`);
        exitFullscreenSafely();
        const st = res.data.attempt.status;
        const rn = res.data.attempt.roundNumber || attempt?.roundNumber || 1;
        navigate('/dashboard', {
          replace: true,
          state: {
            assessmentId: attemptMetaRef.current.assessmentId,
            subjectId: attemptMetaRef.current.subjectId,
            banner: {
              type: st === 'CLEARED' ? 'success' : 'warning',
              message:
                st === 'CLEARED'
                  ? `Round ${rn} Cleared! Your submission has been recorded.`
                  : st === 'SUBMITTED'
                  ? isTrainer
                    ? `Round ${rn} submitted! Results are under review — please wait for admin evaluation.`
                    : `Round ${rn} submitted successfully! Your score has been recorded.`
                  : st === 'NOT_CLEARED'
                  ? `Round ${rn} Completed – Not Cleared.`
                  : isAuto
                  ? 'Time expired. Your saved answers were auto-submitted.'
                  : 'Assessment submitted successfully.',
            },
          },
        });
      } catch (err) {
        isEndingRef.current = false;
        setSubmitting(false);
        setError(getApiErrorMessage(err, 'Failed to submit assessment'));
      }
    },
    [attempt?.roundNumber, attemptId, isTrainer, navigate]
  );

  // Wall-clock server-authoritative countdown timer (immune to UI stalls or tab throttling)
  useEffect(() => {
    if (loading || !attempt || attempt.status !== 'IN_PROGRESS') return;
    const tick = () => {
      const left = Math.max(0, Math.round((expiresAtMsRef.current - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left <= 0) {
        clearInterval(timer);
        handleSubmit(true);
      }
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [loading, attempt, handleSubmit]);

  // 1-minute Yellow setup grace period -> automatic Green transition (interval-based so it starts immediately)
  useEffect(() => {
    if (loading || !attempt || attempt.accommodated || webcamStatus !== 'YELLOW') return;
    const interval = setInterval(() => {
      setGraceSeconds((s) => {
        if (s <= 1) {
          clearInterval(interval);
          setWebcamStatus('GREEN');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [loading, attempt, webcamStatus]);

  const handleReadyClick = () => {
    readyAtRef.current = Date.now();
    setGraceSeconds(0);
    setWebcamStatus('GREEN');
  };

  const flashRedBorder = useCallback(() => {
    setWebcamStatus('RED');
    if (redTimerRef.current) clearTimeout(redTimerRef.current);
    redTimerRef.current = setTimeout(() => {
      if (!isEndingRef.current) {
        setWebcamStatus('GREEN');
      }
    }, 3500);
  }, []);

  const reportEvent = useCallback(
    async (eventType, metadata = {}, label = '') => {
      if (isEndingRef.current || !attempt || attempt.accommodated) return;
      // Do not penalize during initial 1-minute Yellow calibration
      if (webcamStatusRef.current === 'YELLOW') return;

      const now = Date.now();
      // Global 4-second strike cooldown so one action (e.g. screenshot + blur) never double-counts
      if (now - lastStrikeAtRef.current < 4000) return;
      lastStrikeAtRef.current = now;

      flashRedBorder();

      try {
        const res = await api.post(`/attempts/${attemptId}/events`, {
          eventType,
          idempotencyKey: `${eventType}-${now}`,
          metadata,
        });
        const data = res.data;
        setStrikeCount(data.strikeCount);

        if (data.disqualified) {
          isEndingRef.current = true;
          exitFullscreenSafely();
          navigate('/dashboard', {
            replace: true,
            state: {
              assessmentId: attemptMetaRef.current.assessmentId,
              subjectId: attemptMetaRef.current.subjectId,
              banner: {
                type: 'danger',
                message: 'Disqualified – You cannot retake this round. (4th violation detected)',
              },
            },
          });
          return;
        }

        if (data.action === 'WARNING_ISSUED') {
          const reasonText = label || eventType.replace(/_/g, ' ');
          const remainingWarnings = warningThreshold - data.strikeCount;
          setWarningBanner(
            data.strikeCount >= warningThreshold
              ? `FINAL WARNING (${data.strikeCount}/${warningThreshold} — ${reasonText}): Next violation will immediately exit and disqualify your assessment!`
              : `Warning ${data.strikeCount}/${warningThreshold} (${reasonText}): ${remainingWarnings} warning(s) remaining.`
          );
        }
      } catch {
        // Ignore transient network errors
      }
    },
    [attempt, attemptId, flashRedBorder, navigate, warningThreshold]
  );

  useEffect(() => {
    reportEventRef.current = reportEvent;
  }, [reportEvent]);

  // Webcam initialization & CV models loading (coco-ssd + blazeface)
  useEffect(() => {
    if (loading || !assessment || attempt?.accommodated || !assessment.proctoringConfig?.requireWebcam) return;
    let mounted = true;

    async function setupWebcamAndModels() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' },
          audio: false,
        });
        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        const track = stream.getVideoTracks()[0];
        if (track) {
          track.onended = () => reportEventRef.current?.('CAMERA_LOST', {}, 'Camera stream lost');
          track.onmute = () => reportEventRef.current?.('CAMERA_LOST', {}, 'Camera muted');
        }
      } catch {
        reportEventRef.current?.('CAMERA_LOST', {}, 'Camera unavailable');
        return;
      }

      try {
        const worker = new Worker(new URL('./proctoringWorker.js', import.meta.url), {
          type: 'module',
        });
        workerRef.current = worker;
        worker.onmessage = (ev) => {
          if (!mounted) return;
          const msg = ev.data || {};
          if (msg.type === 'STATUS') {
            faceDetectorRef.current = Boolean(msg.hasFace);
            cocoModelRef.current = Boolean(msg.hasPhone);
            if (msg.hasFace || msg.hasPhone) {
              setModelsLoaded(true);
              const parts = [];
              if (msg.hasFace) parts.push('Face & Head-Turn');
              if (msg.hasPhone) parts.push('Phone');
              setCvNotice(`AI ${parts.join(' + ')} Proctoring Active`);
            } else {
              setCvNotice('Browser Proctoring Active (AI models unavailable)');
            }
          } else if (msg.type === 'RESULT') {
            isDetectingRef.current = false;
            if (msg.kind === 'PHONE') {
              absentStreakRef.current = 0;
              awayStreakRef.current = 0;
              reportEventRef.current?.('PHONE_DETECTED', { score: msg.score }, 'Mobile phone detected');
            } else if (msg.kind === 'FACE_ABSENT') {
              absentStreakRef.current += 1;
              if (absentStreakRef.current >= 2) {
                absentStreakRef.current = 0;
                reportEventRef.current?.('FACE_ABSENT', {}, 'Face not visible in frame');
              }
            } else if (msg.kind === 'MULTIPLE_FACES') {
              absentStreakRef.current = 0;
              reportEventRef.current?.('MULTIPLE_FACES', { count: msg.count }, 'Multiple faces detected');
            } else if (msg.kind === 'GAZE_AWAY') {
              absentStreakRef.current = 0;
              awayStreakRef.current += 1;
              if (awayStreakRef.current >= 2) {
                awayStreakRef.current = 0;
                const dir = msg.offsetRatio > 0 ? 'turned left' : 'turned right';
                reportEventRef.current?.('GAZE_AWAY', { offsetRatio: msg.offsetRatio }, `Head ${dir}`);
              }
            } else if (msg.kind === 'OK') {
              absentStreakRef.current = 0;
              awayStreakRef.current = 0;
            }
          }
        };
        worker.postMessage({ type: 'INIT' });
      } catch {
        if (mounted) setCvNotice('Browser Proctoring Active');
      }
    }

    setupWebcamAndModels();

    return () => {
      mounted = false;
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      if (redTimerRef.current) clearTimeout(redTimerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [loading, assessment, attempt?.accommodated]);

  // Real-time CV loop: sends lightweight 320x240 ImageBitmap to Web Worker (0ms main-thread block)
  useEffect(() => {
    if (!modelsLoaded || !attempt || attempt.accommodated || attempt.status !== 'IN_PROGRESS') return;
    let cancelled = false;
    let timerId = null;

    const scheduleNext = (delay = 250) => {
      if (cancelled) return;
      timerId = setTimeout(runStep, delay);
    };

    const runStep = async () => {
      if (cancelled || isEndingRef.current || webcamStatusRef.current === 'YELLOW') {
        scheduleNext(300);
        return;
      }
      if (Date.now() - readyAtRef.current < 200 || isDetectingRef.current || !workerRef.current) {
        scheduleNext(150);
        return;
      }
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) {
        scheduleNext(300);
        return;
      }

      if (!cvCanvasRef.current) {
        const c = document.createElement('canvas');
        c.width = 400;
        c.height = 300;
        cvCanvasRef.current = c;
      }
      const canvas = cvCanvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: false });
      if (!ctx) {
        scheduleNext(1000);
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const tick = cvTickRef.current++;
      const runPhone = Boolean(cocoModelRef.current) && (tick % 2 === 1 || !faceDetectorRef.current);
      const runFace = Boolean(faceDetectorRef.current) && !runPhone;

      try {
        const bitmap = await createImageBitmap(canvas);
        isDetectingRef.current = true;
        workerRef.current.postMessage({ type: 'FRAME', bitmap, runPhone, runFace }, [bitmap]);
      } catch {
        isDetectingRef.current = false;
      } finally {
        scheduleNext(250);
      }
    };

    scheduleNext(250);
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [modelsLoaded, attempt]);

  // Browser proctoring listeners (fullscreen, tab switch, copy/paste, context menu, PrintScreen)
  useEffect(() => {
    if (!attempt || attempt.status !== 'IN_PROGRESS' || attempt.accommodated) return;

    let blurTimer = null;
    let lastScreenshotAt = 0;

    const onFullscreenChange = () => {
      if (!document.fullscreenElement && assessment?.proctoringConfig?.requireFullscreen) {
        reportEvent('FULLSCREEN_EXIT', {}, 'Exited fullscreen');
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        if (blurTimer) {
          clearTimeout(blurTimer);
          blurTimer = null;
        }
        if (Date.now() - lastScreenshotAt < 500) return;
        reportEvent('TAB_SWITCH', {}, 'Switched tab');
      }
    };
    const onBlur = () => {
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (Date.now() - lastScreenshotAt < 600) return;
        if (document.hidden) return;
        reportEvent('WINDOW_BLUR', {}, 'Window focus lost');
      }, 180);
    };
    const onClipboard = (e) => {
      e.preventDefault();
      reportEvent('COPY_PASTE', { type: e.type }, 'Copy/Paste blocked');
    };
    const onContextMenu = (e) => {
      e.preventDefault();
      reportEvent('CONTEXT_MENU', {}, 'Right-click blocked');
    };
    const handleScreenshotKey = (e) => {
      const k = String(e.key || '').toLowerCase();
      const isPrintScreen = e.key === 'PrintScreen' || e.code === 'PrintScreen';
      const isSnipShortcut = (e.metaKey || e.ctrlKey) && e.shiftKey && ['s', '3', '4', '5'].includes(k);
      if (isPrintScreen || isSnipShortcut) {
        e.preventDefault?.();
        lastScreenshotAt = Date.now();
        if (blurTimer) {
          clearTimeout(blurTimer);
          blurTimer = null;
        }
        reportEvent('PRINT_SCREEN', {}, 'Screenshot attempt');
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    document.addEventListener('copy', onClipboard);
    document.addEventListener('paste', onClipboard);
    document.addEventListener('cut', onClipboard);
    document.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', handleScreenshotKey, true);
    window.addEventListener('keyup', handleScreenshotKey, true);

    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('copy', onClipboard);
      document.removeEventListener('paste', onClipboard);
      document.removeEventListener('cut', onClipboard);
      document.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', handleScreenshotKey, true);
      window.removeEventListener('keyup', handleScreenshotKey, true);
    };
  }, [attempt, assessment, reportEvent]);

  const saveAnswer = async (questionId, value) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    setSavingId(questionId);
    try {
      await api.put(`/attempts/${attemptId}/answers/${questionId}`, { answer: value });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save answer'));
    } finally {
      setSavingId(null);
    }
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const detectStarterLang = (q) => {
    const sc = q.codingConfig?.starterCodes || {};
    if (sc.javascript?.trim()) return 'javascript';
    if (sc.python?.trim()) return 'python';
    if (sc.java?.trim()) return 'java';
    if (sc.c?.trim()) return 'c';
    if (sc.cpp?.trim()) return 'cpp';
    const legacy = q.codingConfig?.starterCode || '';
    if (/import\s+java\.|public\s+static\s+void\s+main|class\s+Main/i.test(legacy)) return 'java';
    if (/#include\s*<iostream>|using\s+namespace\s+std|std::/i.test(legacy)) return 'cpp';
    if (/#include\s*<stdio\.h>|printf\s*\(|scanf\s*\(/i.test(legacy)) return 'c';
    if (/def\s+\w+\(|input\(\)|print\(/i.test(legacy) && !/console\.log/.test(legacy)) return 'python';
    return q.codingConfig?.language || 'javascript';
  };

  const formatStarterSnippet = (rawCode, lang) => {
    const s = String(rawCode || '');
    if (!s.trim()) return s;
    // Split multiple statements on the same line (e.g. `Scanner sc=...; int n=...;`) without breaking `for (...)`
    if (lang === 'python') return s;
    return s
      .split('\n')
      .map((line) => {
        if (/^\s*for\s*\(/.test(line)) return line;
        const indentMatch = line.match(/^(\s*)/);
        const indent = indentMatch ? indentMatch[1] : '';
        return line.replace(/;\s+(?=[A-Za-z_])/g, `;\n${indent}`);
      })
      .join('\n');
  };

  const getStarterForLang = (q, lang) => {
    const sc = q.codingConfig?.starterCodes || {};
    if (sc[lang]?.trim()) return formatStarterSnippet(sc[lang], lang);
    const legacy = q.codingConfig?.starterCode || '';
    if (!legacy.trim()) return '';
    const detected = detectStarterLang(q);
    return detected === lang ? formatStarterSnippet(legacy, lang) : '';
  };

  const getCodingAnswer = (q) => {
    const raw = answers[q.id];
    const defaultLang = detectStarterLang(q);
    if (raw && typeof raw === 'object') {
      const activeLang = raw.language || defaultLang;
      const codeByLang = raw.codeByLang || {};
      const activeCode =
        raw.code !== undefined
          ? raw.code
          : codeByLang[activeLang] !== undefined
          ? codeByLang[activeLang]
          : getStarterForLang(q, activeLang);
      return {
        language: activeLang,
        code: activeCode,
        codeByLang: { ...codeByLang, [activeLang]: activeCode },
        testResults: raw.testResults || null,
        allPassed: Boolean(raw.allPassed),
      };
    }
    const initCode = typeof raw === 'string' ? raw : getStarterForLang(q, defaultLang);
    return {
      language: defaultLang,
      code: initCode,
      codeByLang: { [defaultLang]: initCode },
      testResults: null,
      allPassed: false,
    };
  };

  const isQuestionAnswered = (q) => {
    if (!q) return false;
    const raw = answers[q.id];
    if (q.type === 'CODING') {
      return Boolean(savedAnsweredIds[q.id]);
    }
    return Boolean(savedAnsweredIds[q.id]) && String(raw || '').trim().length > 0;
  };

  const answeredCount = questions.filter(isQuestionAnswered).length;

  const handleRunCode = async (q) => {
    const cur = getCodingAnswer(q);
    setRunningCode(true);
    try {
      const res = await api.post(`/attempts/${attemptId}/run-code`, {
        questionId: q.id,
        language: cur.language,
        code: cur.code,
      });
      const updated = {
        language: cur.language,
        code: cur.code,
        codeByLang: {
          ...(cur.codeByLang || {}),
          [cur.language]: cur.code,
        },
        testResults: res.data.results || [],
        allPassed: Boolean(res.data.allPassed),
      };
      setAnswers((prev) => ({ ...prev, [q.id]: updated }));
    } catch (err) {
      setWarningBanner(getApiErrorMessage(err, 'Failed to run code'));
    } finally {
      setRunningCode(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFFFFF]">
        <p className="text-sm text-[#667085]">Initializing secure assessment session...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFFFFF] px-4">
        <div className="fiit-card p-6 max-w-md text-center space-y-4">
          <p className="text-sm text-[#C62828]">{error}</p>
          <button
            onClick={() => navigate('/dashboard')}
            className="fiit-btn-primary px-5 py-2 text-sm cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIdx];

  const borderClass =
    webcamStatus === 'RED'
      ? 'border-4 border-[#C62828] shadow-lg shadow-red-200'
      : webcamStatus === 'YELLOW'
      ? 'border-4 border-amber-400 shadow-lg shadow-amber-100'
      : 'border-4 border-[#0F8A63] shadow-lg shadow-emerald-100';

  return (
    <div className="min-h-screen bg-[#F8F9FD] flex flex-col select-none">
      {/* Main Content (Full-Page Width, No Top Header Bar) */}
      <div className="w-full px-4 sm:px-6 py-4 flex-1 flex flex-col gap-4">
        {/* Soft Proctoring Warning Pill */}
        {warningBanner && (
          <div className="shrink-0 rounded-xl bg-amber-50 border border-amber-300 text-[#92400E] px-4 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B7791F] shrink-0" />
              <span>{warningBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setWarningBanner('')}
              className="text-xs font-bold text-[#92400E]/70 hover:text-[#92400E] px-1.5 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Top Assessment Session Strip */}
        <div className="shrink-0 bg-[#2F2D7D] text-white rounded-2xl px-5 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-3 py-1 rounded-xl bg-white/15 text-xs font-extrabold tracking-wide shrink-0">
              Round {currentQ?.roundNumber || 1} • {currentQ?.type || 'MCQ'}
            </span>
            <div className="min-w-0">
              <p className="text-xs text-white/75 truncate">{assessment?.title}</p>
              <p className="text-sm font-bold">
                Question {currentIdx + 1} of {questions.length}
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2.5 flex-1 max-w-xs">
            <div className="flex-1 h-2 bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F8A63] rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round(((currentIdx + 1) / Math.max(1, questions.length)) * 100)}%`,
                }}
              />
            </div>
            <span className="text-xs font-bold shrink-0">
              {Math.round(((currentIdx + 1) / Math.max(1, questions.length)) * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            {!attempt?.accommodated && !document.fullscreenElement && (
              <button
                type="button"
                onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
                className="inline-flex items-center gap-1 font-semibold px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
              </button>
            )}
            <div
              className={`px-3 py-1.5 rounded-xl font-mono text-sm font-bold flex items-center gap-1.5 ${
                remainingSeconds < 120 ? 'bg-red-500 text-white' : 'bg-white text-[#2F2D7D]'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatTime(remainingSeconds)}</span>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
              className="px-4 py-2 rounded-xl bg-[#0F8A63] hover:bg-[#0c7453] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit'}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Question Area */}
          <div className={`${currentQ?.type === 'CODING' ? 'lg:col-span-9' : 'lg:col-span-8'} flex flex-col gap-4 h-full`}>
            {currentQ ? (
              <>
                {/* Question & Options Card */}
                <div className="flex-1 bg-white border border-[#E3E7EF] rounded-2xl shadow-xs flex flex-col justify-between overflow-hidden">
                  {currentQ.type === 'CODING' ? (
                    (() => {
                      const codingAns = getCodingAnswer(currentQ);
                      const isDebug = currentQ.codingConfig?.mode === 'DEBUG';
                      const sampleTests = currentQ.codingConfig?.sampleTests || [];
                      return (
                        <div className="flex-1 min-h-[520px] grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E3E7EF]">
                          {/* Left Side: Problem, Sample Output Scenarios & Test Case Results */}
                          <div className="lg:col-span-5 p-5 overflow-y-auto max-h-[580px] space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                                    isDebug
                                      ? 'bg-amber-50 text-[#B7791F] border border-amber-200'
                                      : 'bg-[#2F2D7D]/10 text-[#2F2D7D]'
                                  }`}
                                >
                                  <Terminal className="w-3.5 h-3.5" />
                                  {isDebug ? 'Debug & Fix Error (Question 2)' : 'Write Code (Question 1)'}
                                </span>
                                <span className="px-2.5 py-1 rounded-full bg-[#F8F9FD] border border-[#E3E7EF] text-xs font-semibold text-[#273247]">
                                  {currentQ.marks} Mark{currentQ.marks !== 1 ? 's' : ''}
                                </span>
                                <span
                                  className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                    isQuestionAnswered(currentQ)
                                      ? 'bg-emerald-50 text-[#0F8A63]'
                                      : 'bg-[#F8F9FD] text-[#667085]'
                                  }`}
                                >
                                  {isQuestionAnswered(currentQ) ? 'Answered' : 'Not Answered'}
                                </span>
                              </div>
                              {codingAns.testResults && (
                                <span
                                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                    codingAns.allPassed
                                      ? 'bg-emerald-50 text-[#0F8A63] border border-emerald-200'
                                      : 'bg-red-50 text-[#C62828] border border-red-200'
                                  }`}
                                >
                                  {codingAns.allPassed ? 'All Test Cases Passed' : 'Some Test Cases Failed'}
                                </span>
                              )}
                            </div>

                            <div className="p-4 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] space-y-1.5">
                              {currentQ.title && (
                                <h3 className="text-base sm:text-lg font-extrabold text-[#2F2D7D]">
                                  {currentQ.title}
                                </h3>
                              )}
                              <p className="text-sm sm:text-base font-semibold text-[#273247] leading-relaxed whitespace-pre-line">
                                {currentQ.prompt}
                              </p>
                            </div>

                            {currentQ.codingConfig?.constraints && (
                              <div className="p-3 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] text-xs text-[#667085]">
                                <strong className="text-[#2F2D7D]">Constraints:</strong>{' '}
                                {currentQ.codingConfig.constraints}
                              </div>
                            )}

                            {/* Sample Input / Output Scenarios */}
                            <div className="space-y-2">
                              <p className="text-xs font-bold uppercase tracking-wider text-[#2F2D7D]">
                                Sample Output Scenarios
                              </p>
                              {sampleTests.length === 0 ? (
                                <p className="text-xs text-[#667085]">
                                  No sample test cases configured. Click Run Code to verify execution.
                                </p>
                              ) : (
                                sampleTests.map((tc, i) => (
                                  <div
                                    key={i}
                                    className="p-3 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] text-xs space-y-1 font-mono"
                                  >
                                    <div>
                                      <span className="font-bold text-[#2F2D7D]">Scenario {i + 1} Input:</span>{' '}
                                      <span className="text-[#273247] whitespace-pre-wrap">{tc.input || '(none)'}</span>
                                    </div>
                                    <div>
                                      <span className="font-bold text-[#0F8A63]">Expected Output:</span>{' '}
                                      <span className="text-[#273247]">{tc.expectedOutput}</span>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>

                            {/* Live Test Case Execution Results */}
                            {codingAns.testResults && (
                              <div className="space-y-2">
                                <p className="text-xs font-bold uppercase tracking-wider text-[#2F2D7D]">
                                  Test Case Results
                                </p>
                                {codingAns.testResults.map((tr) => (
                                  <div
                                    key={tr.index}
                                    className={`p-3 rounded-xl border text-xs space-y-1 font-mono ${
                                      tr.passed
                                        ? 'bg-emerald-50 border-emerald-300 text-[#0F8A63]'
                                        : 'bg-red-50 border-red-200 text-[#C62828]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between font-sans font-bold">
                                      <span className="inline-flex items-center gap-1.5">
                                        {tr.passed ? (
                                          <CheckCircle2 className="w-4 h-4 text-[#0F8A63]" />
                                        ) : (
                                          <XCircle className="w-4 h-4 text-[#C62828]" />
                                        )}
                                        Test Case #{tr.index} — {tr.passed ? 'PASSED' : 'FAILED'}
                                      </span>
                                    </div>
                                    <div>Expected: {tr.expectedOutput || '(non-empty output)'}</div>
                                    <div>Your Output: {tr.actualOutput || '(empty)'}</div>
                                    {tr.error && <div className="text-[#C62828]">Error: {tr.error}</div>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Right Side: Language Selector + Theme Toggle + Code Editor + Run Code */}
                          <div
                            className={`lg:col-span-7 flex flex-col min-h-[520px] ${
                              editorTheme === 'light' ? 'bg-white' : 'bg-slate-950'
                            }`}
                          >
                            <div
                              className={`shrink-0 px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
                                editorTheme === 'light'
                                  ? 'bg-[#F8F9FD] border-[#E3E7EF]'
                                  : 'bg-slate-900 border-slate-800'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-[11px] font-semibold ${
                                    editorTheme === 'light' ? 'text-[#667085]' : 'text-slate-400'
                                  }`}
                                >
                                  Language:
                                </span>
                                <select
                                  value={codingAns.language}
                                  onChange={(e) => {
                                    const nextLang = e.target.value;
                                    const updatedByLang = {
                                      ...(codingAns.codeByLang || {}),
                                      [codingAns.language]: codingAns.code,
                                    };
                                    const nextCode =
                                      updatedByLang[nextLang] !== undefined
                                        ? updatedByLang[nextLang]
                                        : getStarterForLang(currentQ, nextLang);
                                    saveAnswer(currentQ.id, {
                                      ...codingAns,
                                      language: nextLang,
                                      code: nextCode,
                                      codeByLang: { ...updatedByLang, [nextLang]: nextCode },
                                      testResults: null,
                                      allPassed: false,
                                    });
                                  }}
                                  className={`px-2.5 py-1 rounded-lg border text-xs font-semibold focus:outline-none ${
                                    editorTheme === 'light'
                                      ? 'bg-white border-[#E3E7EF] text-[#2F2D7D]'
                                      : 'bg-slate-800 border-slate-700 text-white'
                                  }`}
                                >
                                  <option value="javascript">JavaScript (Node.js)</option>
                                  <option value="python">Python 3</option>
                                  <option value="java">Java 17</option>
                                  <option value="c">C</option>
                                  <option value="cpp">C++</option>
                                </select>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditorTheme((t) => (t === 'dark' ? 'light' : 'dark'))
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                                    editorTheme === 'light'
                                      ? 'bg-white border-[#E3E7EF] text-[#273247] hover:bg-slate-100'
                                      : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                                  }`}
                                  title="Toggle Editor Theme"
                                >
                                  {editorTheme === 'light' ? (
                                    <>
                                      <Moon className="w-3.5 h-3.5" /> Dark
                                    </>
                                  ) : (
                                    <>
                                      <Sun className="w-3.5 h-3.5" /> White
                                    </>
                                  )}
                                </button>
                                {!isDebug && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const fresh = getStarterForLang(currentQ, codingAns.language);
                                      saveAnswer(currentQ.id, {
                                        ...codingAns,
                                        code: fresh,
                                        codeByLang: {
                                          ...(codingAns.codeByLang || {}),
                                          [codingAns.language]: fresh,
                                        },
                                        testResults: null,
                                        allPassed: false,
                                      });
                                      setSavedAnsweredIds((prev) => ({
                                        ...prev,
                                        [currentQ.id]: false,
                                      }));
                                    }}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                                      editorTheme === 'light'
                                        ? 'bg-white border-[#E3E7EF] text-[#273247] hover:bg-slate-100'
                                        : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                                    }`}
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={runningCode}
                                  onClick={() => handleRunCode(currentQ)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F8A63] hover:bg-[#0c7453] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                  <span>{runningCode ? 'Running...' : 'Run Code'}</span>
                                </button>
                              </div>
                            </div>

                            <textarea
                              spellCheck={false}
                              autoComplete="off"
                              value={codingAns.code}
                              onChange={(e) =>
                                saveAnswer(currentQ.id, {
                                  ...codingAns,
                                  code: e.target.value,
                                  codeByLang: {
                                    ...(codingAns.codeByLang || {}),
                                    [codingAns.language]: e.target.value,
                                  },
                                  testResults: null,
                                  allPassed: false,
                                })
                              }
                              className={`flex-1 min-h-[460px] w-full p-5 font-mono text-sm focus:outline-none resize-none leading-relaxed ${
                                editorTheme === 'light'
                                  ? 'bg-white text-[#273247]'
                                  : 'bg-slate-950 text-slate-100'
                              }`}
                              placeholder={
                                isDebug
                                  ? 'Find and fix the error in the code above, then click Run Code...'
                                  : 'Write your solution here, then click Run Code...'
                              }
                            />
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                  <div className="p-5 sm:p-6 space-y-5">
                    {/* Question Header + Prompt */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2F2D7D]/10 text-[#2F2D7D] text-xs font-bold">
                            Question {currentIdx + 1} • {currentQ.type}
                          </span>
                          {currentQ.type === 'SUBJECTIVE' && currentQ.questionSubType && (
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                                currentQ.questionSubType === 'CODING'
                                  ? 'bg-[#2F2D7D]/10 text-[#2F2D7D] border-[#2F2D7D]/25'
                                  : currentQ.questionSubType === 'SCENARIO'
                                  ? 'bg-amber-50 text-[#B7791F] border-amber-200'
                                  : 'bg-slate-100 text-[#273247] border-[#E3E7EF]'
                              }`}
                            >
                              {currentQ.questionSubType === 'CODING'
                                ? 'Coding'
                                : currentQ.questionSubType === 'SCENARIO'
                                ? 'Scenario'
                                : 'Normal'}
                            </span>
                          )}
                          <span className="px-2.5 py-1 rounded-full bg-[#F8F9FD] border border-[#E3E7EF] text-xs font-semibold text-[#273247]">
                            {currentQ.marks} Mark{currentQ.marks !== 1 ? 's' : ''}
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                              isQuestionAnswered(currentQ)
                                ? 'bg-emerald-50 text-[#0F8A63]'
                                : 'bg-[#F8F9FD] text-[#667085]'
                            }`}
                          >
                            {isQuestionAnswered(currentQ) ? 'Answered' : 'Not Answered'}
                          </span>
                        </div>
                        {answers[currentQ.id] && currentQ.type === 'MCQ' && (
                          <button
                            type="button"
                            onClick={() => {
                              saveAnswer(currentQ.id, '');
                              setSavedAnsweredIds((prev) => ({ ...prev, [currentQ.id]: false }));
                            }}
                            className="text-xs font-semibold text-[#667085] hover:text-[#2F2D7D] cursor-pointer"
                          >
                            Clear Selection
                          </button>
                        )}
                      </div>

                      <div className="p-4 sm:p-5 rounded-2xl bg-[#F8F9FD] border border-[#E3E7EF] max-h-[240px] overflow-y-auto">
                        <p
                          className={`${
                            currentQ.questionSubType === 'CODING'
                              ? 'text-sm font-mono font-semibold'
                              : 'text-base sm:text-lg font-bold'
                          } text-[#273247] leading-relaxed whitespace-pre-line`}
                        >
                          {currentQ.prompt}
                        </p>
                      </div>
                    </div>

                    {/* Options / Answer Input */}
                    {currentQ.type === 'MCQ' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {currentQ.options.map((opt) => {
                          const selected = answers[currentQ.id] === opt.id;
                          return (
                            <label
                              key={opt.id}
                              className={`flex items-center justify-between gap-3.5 px-4 py-4 rounded-xl border-2 cursor-pointer transition-all ${
                                selected
                                  ? 'border-[#2F2D7D] bg-[#2F2D7D]/5 shadow-xs'
                                  : 'border-[#E3E7EF] bg-white hover:border-[#2F2D7D]/40 hover:bg-[#F8F9FD]/60'
                              }`}
                            >
                              <div className="flex items-center gap-3.5 min-w-0">
                                <input
                                  type="radio"
                                  name={`q-${currentQ.id}`}
                                  checked={selected}
                                  onChange={() => saveAnswer(currentQ.id, opt.id)}
                                  className="sr-only"
                                />
                                <span
                                  className={`w-8 h-8 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 transition-colors ${
                                    selected
                                      ? 'bg-[#2F2D7D] text-white'
                                      : 'bg-[#F8F9FD] border border-[#E3E7EF] text-[#2F2D7D]'
                                  }`}
                                >
                                  {opt.id}
                                </span>
                                <span className="text-sm font-semibold text-[#273247]">{opt.text}</span>
                              </div>
                              {selected && (
                                <CheckCircle2 className="w-5 h-5 text-[#2F2D7D] shrink-0" />
                              )}
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {currentQ.questionSubType === 'CODING' && (
                          <div className="px-3.5 py-2 rounded-xl bg-[#2F2D7D]/5 border border-[#2F2D7D]/20 text-xs font-bold text-[#2F2D7D]">
                            Answer the expected output
                          </div>
                        )}
                        <textarea
                          rows={currentQ.questionSubType === 'CODING' ? 4 : 6}
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          data-ms-editor="false"
                          data-gramm="false"
                          value={answers[currentQ.id] ?? ''}
                          onChange={(e) => saveAnswer(currentQ.id, e.target.value)}
                          className="w-full p-4 rounded-xl border border-[#E3E7EF] bg-[#F8F9FD] text-sm text-[#273247] focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                          placeholder={
                            currentQ.questionSubType === 'CODING'
                              ? 'Enter the expected output here...'
                              : 'Type your detailed subjective answer here...'
                          }
                        />
                        <div className="flex justify-between text-xs text-[#667085]">
                          <span>Write your answer clearly in the box above.</span>
                          <span>{String(answers[currentQ.id] || '').length} characters</span>
                        </div>
                      </div>
                    )}
                  </div>
                  )}

                  {/* Pinned Navigation Footer (Always Visible) */}
                  <div className="shrink-0 flex items-center justify-between px-6 py-3.5 bg-[#F8F9FD] border-t border-[#E3E7EF]">
                    <button
                      type="button"
                      disabled={currentIdx === 0}
                      onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                      className="px-4 py-2 rounded-xl bg-white border border-[#E3E7EF] text-sm font-semibold text-[#273247] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </button>

                    <span className="text-xs font-semibold text-[#667085] hidden sm:inline">
                      {answeredCount} of {questions.length} answered
                    </span>

                    {currentIdx >= questions.length - 1 ? (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSubmit(false)}
                        className="fiit-btn-primary px-6 py-2 text-sm inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>{submitting ? 'Submitting...' : 'Submit Assessment'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (currentQ) {
                            if (currentQ.type === 'CODING') {
                              const cur = getCodingAnswer(currentQ);
                              const starter = getStarterForLang(currentQ, cur.language).trim();
                              const hasCode =
                                Boolean(cur.allPassed) ||
                                (Array.isArray(cur.testResults) && cur.testResults.length > 0) ||
                                (String(cur.code || '').trim().length > 0 &&
                                  String(cur.code || '').trim() !== starter);
                              setSavedAnsweredIds((prev) => ({ ...prev, [currentQ.id]: hasCode }));
                            } else {
                              const hasVal = String(answers[currentQ.id] || '').trim().length > 0;
                              setSavedAnsweredIds((prev) => ({ ...prev, [currentQ.id]: hasVal }));
                            }
                          }
                          setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
                        }}
                        className="fiit-btn-primary px-6 py-2 text-sm inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        Save &amp; Next <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Summary & Proctoring Guidelines Strip (Balances Left Column Height) */}
                <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 shadow-xs space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] hover:bg-white hover:-translate-y-0.5 hover:shadow-md hover:border-[#0F8A63]/40 transition-all duration-200 cursor-default">
                      <p className="text-[11px] font-semibold text-[#667085] uppercase">Answered</p>
                      <p className="text-lg font-extrabold text-[#0F8A63] mt-0.5">
                        {answeredCount} / {questions.length}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] hover:bg-white hover:-translate-y-0.5 hover:shadow-md hover:border-[#2F2D7D]/40 transition-all duration-200 cursor-default">
                      <p className="text-[11px] font-semibold text-[#667085] uppercase">Remaining</p>
                      <p className="text-lg font-extrabold text-[#2F2D7D] mt-0.5">
                        {Math.max(0, questions.length - answeredCount)}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] hover:bg-white hover:-translate-y-0.5 hover:shadow-md hover:border-[#B7791F]/40 transition-all duration-200 cursor-default">
                      <p className="text-[11px] font-semibold text-[#667085] uppercase">Warnings</p>
                      <p className={`text-lg font-extrabold mt-0.5 ${strikeCount > 0 ? 'text-[#B7791F]' : 'text-[#0F8A63]'}`}>
                        {strikeCount} / {warningThreshold}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E3E7EF] flex flex-wrap items-center justify-between gap-3 text-xs text-[#667085]">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#2F2D7D]" />
                      Keep your face centered, stay in fullscreen, and avoid switching tabs or using mobile devices.
                    </span>
                    <span className="font-semibold text-[#2F2D7D]">
                      Auto-submit on 4th violation
                    </span>
                  </div>
                </div>
              </>
            ) : null}
          </div>

          {/* Sidebar: Webcam (Yellow/Green/Red) & Compact Palette */}
          <aside className={`${currentQ?.type === 'CODING' ? 'lg:col-span-3' : 'lg:col-span-4'} flex flex-col gap-4 lg:sticky lg:top-4 self-start`}>

            {!attempt?.accommodated && assessment?.proctoringConfig?.requireWebcam && (
              <div className="fiit-card p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-[#2F2D7D]">
                    <Camera className="w-4 h-4" />
                    {webcamStatus === 'YELLOW'
                      ? `Setup (${graceSeconds}s)`
                      : webcamStatus === 'RED'
                      ? 'Violation Detected'
                      : 'Monitoring Active'}
                  </span>
                  <span className={strikeCount > 0 ? 'text-[#B7791F] font-bold' : 'text-[#0F8A63]'}>
                    Warnings: {strikeCount}/{warningThreshold}
                  </span>
                </div>

                <div className={`aspect-video bg-slate-900 rounded-xl overflow-hidden transition-all ${borderClass}`}>
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                </div>

                {webcamStatus === 'YELLOW' ? (
                  <button
                    type="button"
                    onClick={handleReadyClick}
                    className="w-full py-2 rounded-xl bg-[#0F8A63] hover:bg-[#0c7453] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>I am Ready ({graceSeconds}s)</span>
                  </button>
                ) : (
                  <p className="text-[11px] text-[#667085] text-center truncate">{cvNotice}</p>
                )}
              </div>
            )}

            <div className="fiit-card p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#2F2D7D]">Question Palette</h2>
                <span className="text-xs font-semibold text-[#667085]">
                  {answeredCount}/{questions.length}
                </span>
              </div>
              <div className="max-h-56 overflow-y-auto pr-1">
                <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-6 gap-1.5">
                  {questions.map((q, idx) => {
                    const answered = isQuestionAnswered(q);
                    const active = idx === currentIdx;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={`h-8 rounded-lg text-xs font-bold cursor-pointer border transition-colors ${
                          active
                            ? 'bg-[#2F2D7D] text-white border-[#2F2D7D]'
                            : answered
                            ? 'bg-emerald-50 text-[#0F8A63] border-emerald-200'
                            : 'bg-white text-[#667085] border-[#E3E7EF] hover:bg-slate-50'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="shrink-0 flex items-center justify-between text-[11px] text-[#667085] pt-2 border-t border-[#E3E7EF]">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0F8A63]" /> Answered
                </span>
                <span>Click a number to jump</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
