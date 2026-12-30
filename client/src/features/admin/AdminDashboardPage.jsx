import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ExcelJS from 'exceljs';
import {
  LayoutDashboard,
  Users,
  Clock,
  HelpCircle,
  ShieldAlert,
  Download,
  ScrollText,
  Settings,
  Plus,
  RefreshCw,
  LogOut,
  Award,
  CheckCircle2,
  Ban,
  BarChart3,
  Activity,
  ExternalLink,
  Eye,
  Pencil,
  Trash2,
  X,
  UserPlus,
  Search,
  Send,
  ArrowLeft,
  ChevronRight,
  FolderOpen,
  ListChecks,
  Code2,
  FileText,
  Upload,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { api, getApiErrorMessage } from '../../services/api.js';
import { useAuth } from '../../app/AuthContext.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';

export function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('overview');
  const [userRoleTab, setUserRoleTab] = useState('student');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [viewUserId, setViewUserId] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [assignUser, setAssignUser] = useState(null);
  const [assignAssessmentId, setAssignAssessmentId] = useState('');
  const [assignSubjectId, setAssignSubjectId] = useState('');
  const [newSubjectByAssessment, setNewSubjectByAssessment] = useState({});
  const [subjectDurationsEdit, setSubjectDurationsEdit] = useState({});
  const [subjectPassMarksEdit, setSubjectPassMarksEdit] = useState({});
  const [subjectQCountsEdit, setSubjectQCountsEdit] = useState({});
  const [newQuestion, setNewQuestion] = useState({
    assessmentId: '',
    subjectId: '',
    roundNumber: 1,
    title: '',
    prompt: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correctAnswer: 'A',
    questionSubType: 'NORMAL',
    subjectiveGuideline: '',
    keywords: '',
    programMode: 'WRITE',
    language: 'javascript',
    starterCode: '',
    starterCodeJs: '',
    starterCodePython: '',
    starterCodeJava: '',
    starterCodeC: '',
    starterCodeCpp: '',
    constraints: '',
    sampleInput: '',
    sampleOutput: '',
    marks: 1,
  });
  const TRAINER_DOMAINS = ['Software Trainer', 'Networking Trainer', 'Finance Trainer'];
  const TRAINER_BRANCHES = [
    'Avadi',
    'Ambattur',
    'Redhills',
    'Vellore',
    'Iyyappanthangal',
    'Kelambakkam',
    'Tiruvannamalai',
    'Tambaram',
    'Chengalpet',
  ];
  const [showCreateTrainer, setShowCreateTrainer] = useState(false);
  const [trainerForm, setTrainerForm] = useState({
    fullName: '',
    email: '',
    password: '',
    domain: 'Software Trainer',
    skills: '',
    phone: '',
    branch: 'Avadi',
  });
  const [selectedAttemptId, setSelectedAttemptId] = useState(null);
  const [gradeScoreInputs, setGradeScoreInputs] = useState({});
  const [attemptUserId, setAttemptUserId] = useState(null);
  const [attemptAsmtId, setAttemptAsmtId] = useState(null);
  const [asmtRoleTab, setAsmtRoleTab] = useState('student');
  const [attemptsRoleTab, setAttemptsRoleTab] = useState('student');
  const [viewSubjectAttempt, setViewSubjectAttempt] = useState(null);
  const [round2ReviewSubject, setRound2ReviewSubject] = useState(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideStatus, setOverrideStatus] = useState('CLEARED');
  const [adminMessage, setAdminMessage] = useState('');

  useEffect(() => {
    if (!adminMessage) return;
    const t = setTimeout(() => setAdminMessage(''), 3500);
    return () => clearTimeout(t);
  }, [adminMessage]);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState(null);
  const [newAsmtTitle, setNewAsmtTitle] = useState('');
  const [selectedAsmtId, setSelectedAsmtId] = useState(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [selectedRound, setSelectedRound] = useState(null);
  const [viewQuestion, setViewQuestion] = useState(null);
  const [editQuestion, setEditQuestion] = useState(null);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [settingOverrides, setSettingOverrides] = useState({});

  const { data: overview, refetch: refetchOverview, isFetching: refreshing } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard')).data,
  });

  const { data: usersData } = useQuery({
    queryKey: ['admin', 'users', search, userRoleTab, userStatusFilter],
    queryFn: async () =>
      (
        await api.get('/admin/users', {
          params: {
            search,
            role: userRoleTab,
            status: userStatusFilter || undefined,
          },
        })
      ).data,
    enabled: tab === 'users',
  });

  const { data: viewUserData, isLoading: viewUserLoading } = useQuery({
    queryKey: ['admin', 'user-detail', viewUserId],
    queryFn: async () => (await api.get(`/admin/users/${viewUserId}`)).data,
    enabled: Boolean(viewUserId),
  });

  const { data: assessmentsData } = useQuery({
    queryKey: ['admin', 'assessments'],
    queryFn: async () => (await api.get('/admin/assessments')).data,
    enabled: tab === 'assessments' || tab === 'questions' || Boolean(assignUser),
  });

  const { data: subjectsData } = useQuery({
    queryKey: ['admin', 'subjects'],
    queryFn: async () => (await api.get('/admin/subjects')).data,
    enabled: tab === 'assessments' || tab === 'questions' || Boolean(assignUser),
  });

  const { data: userAssignmentsData } = useQuery({
    queryKey: ['admin', 'user-assignments', assignUser?._id],
    queryFn: async () => (await api.get('/admin/assignments', { params: { userId: assignUser._id } })).data,
    enabled: Boolean(assignUser?._id),
  });

  const { data: questionsData } = useQuery({
    queryKey: ['admin', 'questions'],
    queryFn: async () => (await api.get('/admin/questions')).data,
    enabled: tab === 'assessments' || tab === 'questions',
  });

  const { data: attemptsData } = useQuery({
    queryKey: ['admin', 'attempts'],
    queryFn: async () => (await api.get('/admin/attempts')).data,
    enabled: tab === 'attempts',
  });

  const { data: attemptEventsData } = useQuery({
    queryKey: ['admin', 'attempt-events', selectedAttemptId],
    queryFn: async () => (await api.get(`/admin/attempts/${selectedAttemptId}/events`)).data,
    enabled: Boolean(selectedAttemptId),
  });

  const { data: auditData } = useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: async () => (await api.get('/admin/audit-logs')).data,
    enabled: tab === 'audit',
  });

  const { data: settingsData } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: async () => (await api.get('/admin/settings')).data,
    enabled: tab === 'settings',
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const toggleUserStatus = async (u) => {
    const nextStatus = u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    await api.patch(`/admin/users/${u._id}`, { status: nextStatus });
    queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    refetchOverview();
  };

  const toggleAccommodation = async (u) => {
    await api.patch(`/admin/users/${u._id}`, { accommodatedProctoring: !u.accommodatedProctoring });
    queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    if (!editUser) return;
    setAdminMessage('');
    try {
      await api.patch(`/admin/users/${editUser._id}`, {
        fullName: editUser.fullName,
        cohort: editUser.cohort,
        domain: editUser.domain,
        status: editUser.status,
        accommodatedProctoring: editUser.accommodatedProctoring,
        ...(editUser.role === 'trainer'
          ? {
              phone: editUser.phone || '',
              branch: editUser.branch || editUser.location || '',
              skills: Array.isArray(editUser.skills)
                ? editUser.skills.join(', ')
                : editUser.skills || '',
            }
          : {}),
      });
      setEditUser(null);
      setAdminMessage('Account updated successfully');
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete ${u.fullName} (${u.email})? This cannot be undone.`)) return;
    setAdminMessage('');
    try {
      await api.delete(`/admin/users/${u._id}`);
      setAdminMessage(`${u.fullName} deleted successfully`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleCreateTrainer = async (e) => {
    e.preventDefault();
    setAdminMessage('');
    try {
      await api.post('/admin/users/trainer', trainerForm);
      setTrainerForm({
        fullName: '',
        email: '',
        password: '',
        domain: 'Software Trainer',
        skills: '',
        phone: '',
        branch: 'Avadi',
      });
      setShowCreateTrainer(false);
      setUserRoleTab('trainer');
      setAdminMessage('Trainer account created successfully');
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleRevokeAssignment = async (assignmentId) => {
    try {
      await api.patch(`/admin/assignments/${assignmentId}`, { status: 'REVOKED' });
      setAdminMessage('Assignment removed');
      queryClient.invalidateQueries({ queryKey: ['admin', 'user-assignments', assignUser?._id] });
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignUser || !assignAssessmentId || !assignSubjectId) return;
    setAdminMessage('');
    try {
      await api.post('/admin/assignments', {
        userId: assignUser._id,
        assessmentId: assignAssessmentId,
        subjectId: assignSubjectId,
      });
      setAdminMessage(`Assigned subject to ${assignUser.fullName}`);
      setAssignSubjectId('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'user-assignments', assignUser._id] });
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleCreateSubject = async (assessmentId) => {
    const name = (newSubjectByAssessment[assessmentId] || '').trim();
    if (!name) return;
    setAdminMessage('');
    try {
      await api.post('/admin/subjects', { assessmentId, name });
      setNewSubjectByAssessment((prev) => ({ ...prev, [assessmentId]: '' }));
      setAdminMessage(`Subject "${name}" added`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'subjects'] });
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleDeleteSubject = async (subjectId) => {
    await api.delete(`/admin/subjects/${subjectId}`);
    queryClient.invalidateQueries({ queryKey: ['admin', 'subjects'] });
  };

  const handleSaveEditQuestion = async (e) => {
    e.preventDefault();
    if (!editQuestion) return;
    setAdminMessage('');
    const payload = {
      title: editQuestion.title || '',
      prompt: editQuestion.prompt,
      marks: Number(editQuestion.marks) || 1,
    };
    if (editQuestion.type === 'MCQ') {
      payload.options = [
        { id: 'A', text: editQuestion.optA },
        { id: 'B', text: editQuestion.optB },
        { id: 'C', text: editQuestion.optC },
        { id: 'D', text: editQuestion.optD },
      ];
      payload.correctAnswer = editQuestion.correctAnswer;
    } else if (editQuestion.type === 'SUBJECTIVE') {
      payload.questionSubType = editQuestion.questionSubType || 'NORMAL';
      payload.subjectiveGuideline = editQuestion.subjectiveGuideline;
      payload.keywords = editQuestion.keywords || '';
    } else if (editQuestion.type === 'CODING') {
      payload.codingConfig = {
        mode: editQuestion.programMode || 'WRITE',
        language: editQuestion.language,
        constraints: editQuestion.constraints,
        starterCode:
          editQuestion.starterCodeJs ||
          editQuestion.starterCodePython ||
          editQuestion.starterCodeJava ||
          editQuestion.starterCodeC ||
          editQuestion.starterCodeCpp ||
          editQuestion.starterCode ||
          '',
        starterCodes: {
          javascript: editQuestion.starterCodeJs || '',
          python: editQuestion.starterCodePython || '',
          java: editQuestion.starterCodeJava || '',
          c: editQuestion.starterCodeC || '',
          cpp: editQuestion.starterCodeCpp || '',
        },
        sampleTests: editQuestion.sampleInput
          ? [{ input: editQuestion.sampleInput, expectedOutput: editQuestion.sampleOutput }]
          : [],
      };
    }

    try {
      await api.put(`/admin/questions/${editQuestion._id}`, payload);
      setEditQuestion(null);
      setAdminMessage('Question updated successfully');
      queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] });
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleDeleteQuestion = async (questionId) => {
    setAdminMessage('');
    try {
      await api.delete(`/admin/questions/${questionId}`);
      setAdminMessage('Question deleted');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'assessments'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err, 'Failed to delete question'));
    }
  };

  const handleDeleteAllRoundQuestions = async (subjectId, roundNum) => {
    if (!window.confirm(`Delete ALL questions in Round ${roundNum}?`)) return;
    setAdminMessage('');
    try {
      await api.delete(`/admin/subjects/${subjectId}/rounds/${roundNum}/questions`);
      setAdminMessage(`All Round ${roundNum} questions deleted`);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'assessments'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err, 'Failed to delete questions'));
    }
  };

  const handleDownloadSampleExcel = async (roundNum) => {
    let headers = [];
    let filename = 'sample-questions.xlsx';
    if (roundNum === 1) {
      filename = 'round1-mcq-sample.xlsx';
      headers = ['prompt', 'optA', 'optB', 'optC', 'optD', 'correctAnswer', 'marks'];
    } else if (roundNum === 2) {
      if (asmtRoleTab === 'trainer') {
        filename = 'trainer-round2-questions-sample.xlsx';
        headers = ['question', 'type', 'marks'];
      } else {
        filename = 'student-round2-questions-sample.xlsx';
        headers = ['question', 'marks'];
      }
    } else {
      filename = 'round3-programs-sample.xlsx';
      headers = [
        'title',
        'prompt',
        'programMode',
        'constraints',
        'starterCodeJs',
        'starterCodePython',
        'starterCodeJava',
        'starterCodeC',
        'starterCodeC++',
        'sampleInput',
        'sampleOutput',
        'marks',
      ];
    }

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(`Round_${roundNum}`);

    ws.columns = headers.map((h) => ({
      header: h,
      key: h,
      width:
        h === 'prompt' || h === 'question'
          ? 48
          : h === 'starterCode' || h === 'subjectiveGuideline' || h === 'keywords'
          ? 32
          : 20,
    }));

    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF2F2D7D' },
    };

    // Add native Excel dropdowns for Round 1 (correctAnswer) & Round 3 (programMode)
    if (roundNum === 1) {
      for (let r = 2; r <= 500; r++) {
        ws.getCell(`F${r}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: ['"A,B,C,D"'],
          showErrorMessage: true,
          errorTitle: 'Invalid Answer',
          error: 'Please select A, B, C, or D from the dropdown.',
        };
      }
    } else if (roundNum === 2 && asmtRoleTab === 'trainer') {
      for (let r = 2; r <= 500; r++) {
        ws.getCell(`B${r}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: ['"NORMAL,SCENARIO,CODING"'],
          showErrorMessage: true,
          errorTitle: 'Invalid Question Type',
          error: 'Please select NORMAL, SCENARIO, or CODING from the dropdown.',
        };
      }
    } else if (roundNum === 3) {
      for (let r = 2; r <= 500; r++) {
        ws.getCell(`C${r}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: ['"WRITE,DEBUG"'],
          showErrorMessage: true,
          errorTitle: 'Invalid Program Mode',
          error: 'Please select WRITE or DEBUG from the dropdown.',
        };
      }
    }

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleBulkUploadExcel = async (e, assessmentId, subjectId, roundNum) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAdminMessage('');
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);
      if (!rows.length) {
        setAdminMessage('Excel file has no data rows');
        e.target.value = '';
        return;
      }
      const res = await api.post('/admin/questions/bulk', {
        assessmentId,
        subjectId,
        roundNumber: roundNum,
        questions: rows,
      });
      setAdminMessage(
        res.data.skippedCount > 0
          ? `Uploaded ${res.data.insertedCount} new question(s) (${res.data.skippedCount} duplicate(s) skipped)`
          : `Uploaded ${res.data.insertedCount} questions to Round ${roundNum}`
      );
      queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'assessments'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err, 'Failed to upload Excel file'));
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateQuestion = async (e) => {
    e.preventDefault();
    if (!newQuestion.assessmentId || !newQuestion.subjectId || !newQuestion.prompt.trim()) return;
    setAdminMessage('');
    const roundNum = Number(newQuestion.roundNumber) || 1;
    const qType = roundNum === 1 ? 'MCQ' : roundNum === 2 ? 'SUBJECTIVE' : 'CODING';

    const payload = {
      assessmentId: newQuestion.assessmentId,
      subjectId: newQuestion.subjectId,
      roundNumber: roundNum,
      type: qType,
      title: newQuestion.title?.trim() || '',
      prompt: newQuestion.prompt.trim(),
      marks: Number(newQuestion.marks) || 1,
    };

    if (qType === 'MCQ') {
      payload.options = [
        { id: 'A', text: newQuestion.optA },
        { id: 'B', text: newQuestion.optB },
        { id: 'C', text: newQuestion.optC },
        { id: 'D', text: newQuestion.optD },
      ];
      payload.correctAnswer = newQuestion.correctAnswer;
    } else if (qType === 'SUBJECTIVE') {
      if (asmtRoleTab === 'trainer') {
        payload.questionSubType = newQuestion.questionSubType || 'NORMAL';
      }
      payload.subjectiveGuideline = '';
      payload.keywords = '';
    } else if (qType === 'CODING') {
      payload.codingConfig = {
        mode: newQuestion.programMode || 'WRITE',
        language: newQuestion.language,
        starterCode:
          newQuestion.starterCodeJs ||
          newQuestion.starterCodePython ||
          newQuestion.starterCodeJava ||
          newQuestion.starterCodeC ||
          newQuestion.starterCodeCpp ||
          newQuestion.starterCode ||
          '',
        starterCodes: {
          javascript: newQuestion.starterCodeJs || '',
          python: newQuestion.starterCodePython || '',
          java: newQuestion.starterCodeJava || '',
          c: newQuestion.starterCodeC || '',
          cpp: newQuestion.starterCodeCpp || '',
        },
        constraints: newQuestion.constraints,
        sampleTests: newQuestion.sampleInput
          ? [{ input: newQuestion.sampleInput, expectedOutput: newQuestion.sampleOutput }]
          : [],
      };
    }

    try {
      await api.post('/admin/questions', payload);
      setNewQuestion((prev) => ({
        ...prev,
        title: '',
        prompt: '',
        optA: '',
        optB: '',
        optC: '',
        optD: '',
        subjectiveGuideline: '',
        keywords: '',
        starterCode: '',
        starterCodeJs: '',
        starterCodePython: '',
        starterCodeJava: '',
        starterCodeC: '',
        starterCodeCpp: '',
        constraints: '',
        sampleInput: '',
        sampleOutput: '',
      }));
      setAdminMessage(`Round ${roundNum} (${qType}) question added to subject`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'assessments'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleCreateAssessment = async (e) => {
    e.preventDefault();
    if (!newAsmtTitle.trim()) return;
    setAdminMessage('');
    try {
      await api.post('/admin/assessments', {
        title: newAsmtTitle.trim(),
        allowedRoles: [asmtRoleTab],
      });
      setNewAsmtTitle('');
      setAdminMessage(`${asmtRoleTab === 'trainer' ? 'Trainer' : 'Student'} assessment created successfully`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'assessments'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleSaveSubjectDurations = async (subject) => {
    const edited = subjectDurationsEdit[subject._id] || subject.roundDurations || { round1: 20, round2: 20, round3: 30 };
    const editedPassMarks = subjectPassMarksEdit[subject._id] || subject.roundPassMarks || { round1: 60, round2: 60, round3: 60 };
    const editedQCounts = subjectQCountsEdit[subject._id] || subject.roundQuestionCounts || { round1: 0, round2: 0, round3: 0 };
    setAdminMessage('');
    try {
      await api.patch(`/admin/subjects/${subject._id}`, {
        roundDurations: edited,
        roundPassMarks: editedPassMarks,
        roundQuestionCounts: editedQCounts,
      });
      setAdminMessage(`Updated 3-round settings (timings, pass marks & question counts) for ${subject.name}`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'subjects'] });
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleResetAttempt = async (at) => {
    const activeIds = (at.activeAttempts || []).map((a) => a._id);
    const targetId = at.latestAttemptId || activeIds[0];
    if (!targetId) {
      setAdminMessage('No active attempt to reset');
      return;
    }
    if (!window.confirm(`Reset attempt for ${at.userId?.fullName} (${at.subjectId?.name || at.assessmentId?.title})? They will be able to retake.`)) return;
    setAdminMessage('');
    try {
      for (const aid of activeIds.length > 0 ? activeIds : [targetId]) {
        await api.post(`/admin/attempts/${aid}/reset`);
      }
      if (selectedAttemptId === targetId) setSelectedAttemptId(null);
      setAdminMessage(`Attempt reset for ${at.userId?.fullName}. History preserved.`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempts'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleBlockAttempt = async (at) => {
    const targetId = at.latestAttemptId || at.activeAttempts?.[0]?._id;
    if (!targetId) {
      setAdminMessage('No active attempt to block');
      return;
    }
    if (!window.confirm(`Block ${at.userId?.fullName} and lock their attempt?`)) return;
    setAdminMessage('');
    try {
      await api.post(`/admin/attempts/${targetId}/block`);
      setAdminMessage(`${at.userId?.fullName} blocked and attempt locked`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleDeleteAuditLog = async (logId) => {
    try {
      await api.delete(`/admin/audit-logs/${logId}`);
      setAdminMessage('Audit log deleted');
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleDeleteAllAuditLogs = async () => {
    if (!window.confirm('Delete ALL audit logs? This action cannot be undone.')) return;
    try {
      await api.delete('/admin/audit-logs');
      setAdminMessage('All audit logs cleared');
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleDeleteAssessment = async (asmt) => {
    if (!window.confirm(`Delete "${asmt.title}" and all its subjects & questions?`)) return;
    setAdminMessage('');
    try {
      await api.delete(`/admin/assessments/${asmt._id}`);
      if (selectedAsmtId === asmt._id) {
        setSelectedAsmtId(null);
        setSelectedSubjectId(null);
        setSelectedRound(null);
      }
      setAdminMessage(`Assessment "${asmt.title}" deleted`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'assessments'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'subjects'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setAdminMessage('New password and confirm password do not match');
      return;
    }
    setAdminMessage('');
    try {
      const res = await api.post('/admin/settings/change-password', passwordForm);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setAdminMessage(res.data.message || 'Password updated successfully');
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleSaveSettingFlag = async (key, value) => {
    setAdminMessage('');
    try {
      await api.put('/admin/settings/flag', { key, value });
      setAdminMessage(`Updated setting: ${key}`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleResetSingleRound = async (attemptId, roundNum) => {
    if (!attemptId) return;
    if (!window.confirm(`Reset warnings for Round ${roundNum}? This will clear strikes/warnings without changing the attempt count.`)) return;
    setAdminMessage('');
    try {
      await api.post(`/admin/attempts/${attemptId}/reset`);
      setAdminMessage(`Round ${roundNum} warnings reset successfully`);
      if (selectedAttemptId === attemptId) setSelectedAttemptId(null);
      setViewSubjectAttempt(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempts'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleGradeQuestion = async (attemptId, questionId, payload) => {
    try {
      await api.post(`/admin/attempts/${attemptId}/questions/${questionId}/grade`, payload);
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempt-events', selectedAttemptId] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempts'] });
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleGradeAnswer = async (attemptId, answerId, verdict) => {
    try {
      await api.patch(`/admin/attempts/${attemptId}/answers/${answerId}/grade`, { verdict });
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempt-events', selectedAttemptId] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempts'] });
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleApproveRetakeRequest = async (reqId, attemptNumber) => {
    setAdminMessage('');
    try {
      await api.post(`/admin/retake-requests/${reqId}/approve`);
      setAdminMessage(`Attempt ${attemptNumber} approved for trainer!`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempts'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleApproveRound = async (attemptId, newStatus) => {
    setAdminMessage('');
    try {
      await api.post(`/admin/attempts/${attemptId}/review`, {
        action: 'APPROVE_ROUND',
        newStatus,
      });
      setViewSubjectAttempt((prev) => {
        if (!prev) return prev;
        const nextDetails = { ...(prev.roundDetails || {}) };
        for (const key of ['round1', 'round2', 'round3']) {
          if (nextDetails[key]?.attemptId === attemptId) {
            nextDetails[key] = { ...nextDetails[key], status: newStatus };
          }
        }
        return { ...prev, roundDetails: nextDetails };
      });
      const isTrainerReview = round2ReviewSubject?.userId?.role === 'trainer';
      setAdminMessage(
        newStatus === 'CLEARED'
          ? isTrainerReview
            ? 'Round 2 approved & marked Cleared for trainer!'
            : 'Round 2 approved & Round 3 unlocked for candidate!'
          : 'Round 2 marked Not Cleared.'
      );
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempt-events', selectedAttemptId] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempts'] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const handleOverride = async (e) => {
    e.preventDefault();
    if (!selectedAttemptId) return;
    setAdminMessage('');
    try {
      await api.post(`/admin/attempts/${selectedAttemptId}/review`, {
        action: 'OVERRIDE_STATUS',
        newStatus: overrideStatus,
        reason: overrideReason,
      });
      setOverrideReason('');
      setAdminMessage('Attempt status overridden and logged.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempts'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'attempt-events', selectedAttemptId] });
      refetchOverview();
    } catch (err) {
      setAdminMessage(getApiErrorMessage(err));
    }
  };

  const kpis = overview?.kpis || {};
  const totalUsers = kpis.totalUsers ?? 0;
  const studentsCount = kpis.studentsCount ?? 0;
  const trainersCount = kpis.trainersCount ?? 0;
  const clearedCount = kpis.clearedAttempts ?? 0;
  const inProgressCount = kpis.attemptsInProgress ?? 0;
  const disqCount = kpis.disqualifiedAttempts ?? 0;
  const r1ClearedKpi = kpis.round1Cleared || { total: 0, student: 0, trainer: 0 };
  const r2ClearedKpi = kpis.round2Cleared || { total: 0, student: 0, trainer: 0 };
  const r3ClearedKpi = kpis.round3Cleared || { total: 0, student: 0, trainer: 0 };
  const notClearedKpi = kpis.notCleared || { total: 0, student: 0, trainer: 0 };
  const blockedKpi = kpis.reEntryBlocked || { total: 0, student: 0, trainer: 0 };
  const allThreeRoundsCleared = r3ClearedKpi.student + r2ClearedKpi.trainer;
  const clearPercent = totalUsers > 0 ? Math.round((allThreeRoundsCleared / totalUsers) * 100) : 0;

  const assessmentCounts = overview?.assessmentCounts || { student: 0, trainer: 0, total: 0 };
  const maxAsmtRoleCount = Math.max(1, assessmentCounts.student, assessmentCounts.trainer);

  const monthly = overview?.monthlyActivity || [];
  const maxMonthly = Math.max(3, ...monthly.map((m) => m.registrations || 0));

  const buildSmoothWavePath = (points) => {
    if (!points.length) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const chartW = 860;
  const chartBaseY = 185;
  const chartTopY = 25;
  const regPoints = monthly.map((m, idx) => ({
    x: monthly.length > 1 ? 55 + (idx * (chartW - 95)) / (monthly.length - 1) : chartW / 2,
    y: chartBaseY - (m.registrations / maxMonthly) * (chartBaseY - chartTopY),
    value: m.registrations,
    label: m.label,
    year: m.year,
  }));
  const regWavePath = buildSmoothWavePath(regPoints);
  const regAreaPath =
    regPoints.length > 0
      ? `${regWavePath} L ${regPoints[regPoints.length - 1].x} ${chartBaseY} L ${regPoints[0].x} ${chartBaseY} Z`
      : '';

  const pendingRetakeCount = (attemptsData?.pendingRetakeRequests || []).length;

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'Candidates', icon: Users, badge: totalUsers },
    { id: 'assessments', label: 'Assessments & Cutoffs', icon: Clock },
    {
      id: 'attempts',
      label: 'Attempts & Violations',
      icon: ShieldAlert,
      badge: pendingRetakeCount > 0 ? pendingRetakeCount : undefined,
    },
    { id: 'audit', label: 'Admin Security', icon: ScrollText },
    { id: 'settings', label: 'Settings & Policies', icon: Settings },
  ];

  const adminInitial = (user?.fullName || 'A').charAt(0).toUpperCase();

  return (
    <div className="h-screen overflow-hidden bg-[#F8F9FD] flex flex-col">
      {/* Top Executive Header (#2F2D7D) */}
      <header className="bg-[#2F2D7D] text-white border-b border-white/15 h-16 px-4 sm:px-6 flex items-center justify-between shrink-0 z-30 shadow-md">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="bg-white px-2.5 py-1 rounded-lg flex items-center shadow-xs">
            <img src="/branding/fiit-logo.jpg" alt="FIIT" className="h-7 w-auto object-contain" />
          </div>

          <div className="hidden sm:flex items-center gap-2.5 pl-4 border-l border-white/20">
            <span className="px-2.5 py-0.5 rounded-full bg-white text-[#2F2D7D] text-[10px] font-bold tracking-wider uppercase">
              Admin Portal
            </span>
            <span className="text-xs text-white/85 font-medium">Assessment Control Center</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 pr-3 border-r border-white/20">
            <div className="w-8 h-8 rounded-full bg-white text-[#2F2D7D] text-xs font-bold flex items-center justify-center">
              {adminInitial}
            </div>
            <div className="hidden md:block text-left">
              <p className="text-xs font-bold text-white leading-tight">{user?.fullName}</p>
              <p className="text-[11px] text-white/75 leading-tight">
                {user?.adminLevel?.replace('_', ' ') || 'Administrator'}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Logout"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Navigation Sidebar (White, Fixed) */}
        <aside className="w-64 h-full overflow-y-auto bg-white text-[#273247] border-r border-[#E3E7EF] hidden lg:flex flex-col justify-between p-4 shrink-0">
          <div className="space-y-4">
            <div className="flex items-center justify-between px-2 pt-1">
              <span className="text-[11px] font-bold tracking-wider text-[#667085] uppercase">
                Admin Navigation
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0F8A63]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0F8A63]" />
                ACTIVE
              </span>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#2F2D7D] text-white shadow-sm'
                        : 'text-[#667085] hover:bg-[#F8F9FD] hover:text-[#2F2D7D]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#667085]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <a
              href="/api/admin/reports?format=csv"
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#0F8A63] bg-emerald-50/70 border border-emerald-200 hover:bg-emerald-50 transition-colors"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Export CSV Report</span>
            </a>
          </div>

          {/* Bottom Admin Card */}
          <div className="pt-4 border-t border-[#E3E7EF] space-y-2.5">
            <div className="flex items-center gap-2.5 px-2">
              <div className="w-9 h-9 rounded-full bg-[#2F2D7D] text-white text-sm font-bold flex items-center justify-center shrink-0">
                {adminInitial}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#273247] truncate">{user?.fullName}</p>
                <p className="text-[11px] text-[#667085] truncate">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full py-2 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-[#C62828] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Logout Administrator</span>
            </button>
          </div>
        </aside>

        {/* Main Content (Independently Scrollable) */}
        <main className="flex-1 h-full overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6">
          <div className="flex lg:hidden gap-2 overflow-x-auto pb-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  tab === item.id ? 'bg-[#2F2D7D] text-white' : 'bg-white border border-[#E3E7EF] text-[#667085]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {adminMessage && (
            <div className="p-3.5 rounded-xl bg-[#2F2D7D]/10 border border-[#2F2D7D]/20 text-sm text-[#2F2D7D] flex items-center justify-between gap-3">
              <span>{adminMessage}</span>
              <button
                type="button"
                onClick={() => setAdminMessage('')}
                className="p-1 text-[#2F2D7D]/70 hover:text-[#2F2D7D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Overview Header Banner */}
              <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-[#667085] uppercase">
                    Admin Control Center / Overview
                  </p>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#273247] mt-1">
                    Executive Assessment Dashboard & Visual Analytics
                  </h1>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => refetchOverview()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E3E7EF] bg-white hover:bg-slate-50 text-xs font-semibold text-[#273247] cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    <span>Refresh Data</span>
                  </button>
                </div>
              </div>

              {/* 6 KPI Cards with Student & Trainer Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                <div className="bg-white border border-[#E3E7EF] rounded-2xl p-4 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#667085]">Total Candidates</span>
                    <span className="w-8 h-8 rounded-lg bg-[#2F2D7D]/10 flex items-center justify-center">
                      <Users className="w-4 h-4 text-[#2F2D7D]" />
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-[#273247] mt-2">{totalUsers}</p>
                  <p className="text-[11px] font-medium text-[#667085] mt-1">
                    Students: {studentsCount} • Trainers: {trainersCount}
                  </p>
                </div>

                <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F8A63]">Round 1 Cleared</span>
                    <span className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                      <Award className="w-4 h-4 text-[#0F8A63]" />
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-[#0F8A63] mt-2">{r1ClearedKpi.total}</p>
                  <p className="text-[11px] font-medium text-[#0F8A63] mt-1">
                    Students: {r1ClearedKpi.student} • Trainers: {r1ClearedKpi.trainer}
                  </p>
                </div>

                <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F8A63]">Round 2 Cleared</span>
                    <span className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4 text-[#0F8A63]" />
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-[#0F8A63] mt-2">{r2ClearedKpi.total}</p>
                  <p className="text-[11px] font-medium text-[#0F8A63] mt-1">
                    Students: {r2ClearedKpi.student} • Trainers: {r2ClearedKpi.trainer}
                  </p>
                </div>

                <div className="bg-[#2F2D7D]/5 border border-[#2F2D7D]/20 rounded-2xl p-4 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#2F2D7D]">Round 3 Cleared</span>
                    <span className="w-8 h-8 rounded-lg bg-[#2F2D7D]/10 flex items-center justify-center">
                      <Award className="w-4 h-4 text-[#2F2D7D]" />
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-[#2F2D7D] mt-2">{r3ClearedKpi.student}</p>
                  <p className="text-[11px] font-medium text-[#2F2D7D] mt-1">
                    Students Only (3 Rounds)
                  </p>
                </div>

                <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#B7791F]">Not Cleared</span>
                    <span className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
                      <Clock className="w-4 h-4 text-[#B7791F]" />
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-[#B7791F] mt-2">{notClearedKpi.total}</p>
                  <p className="text-[11px] font-medium text-[#B7791F] mt-1">
                    Students: {notClearedKpi.student} • Trainers: {notClearedKpi.trainer}
                  </p>
                </div>

                <div className="bg-red-50/70 border border-red-200 rounded-2xl p-4 flex flex-col justify-between shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#C62828]">Re-entry Blocked</span>
                    <span className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center">
                      <Ban className="w-4 h-4 text-[#C62828]" />
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-[#C62828] mt-2">{blockedKpi.total}</p>
                  <p className="text-[11px] font-medium text-[#C62828] mt-1">
                    Students: {blockedKpi.student} • Trainers: {blockedKpi.trainer}
                  </p>
                </div>
              </div>

              {/* 2-Column Visual Analytics */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Assessments Created (Students vs Trainers) Horizontal Comparison Graph */}
                <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 shadow-xs flex flex-col justify-between">
                  <div className="flex items-start justify-between mb-5">
                    <div>
                      <h2 className="text-base font-bold text-[#273247]">
                        Assessments Created (Students vs Trainers)
                      </h2>
                      <p className="text-xs text-[#667085] mt-0.5">
                        Separate assessment tracks provisioned for students and trainers
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#2F2D7D]/10 text-[#2F2D7D] text-xs font-bold">
                      Total: {assessmentCounts.total}
                    </span>
                  </div>

                  <div className="space-y-5 my-auto py-2">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-[#2F2D7D]">Student Assessments</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#2F2D7D] text-white">
                          {assessmentCounts.student}
                        </span>
                      </div>
                      <div className="h-5 w-full rounded-full bg-[#F8F9FD] border border-[#E3E7EF] overflow-hidden p-0.5">
                        <div
                          className="h-full rounded-full bg-[#2F2D7D] transition-all duration-500"
                          style={{
                            width: `${
                              assessmentCounts.student > 0
                                ? Math.max(8, Math.round((assessmentCounts.student / maxAsmtRoleCount) * 100))
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-[#0F8A63]">Trainer Assessments</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#0F8A63] text-white">
                          {assessmentCounts.trainer}
                        </span>
                      </div>
                      <div className="h-5 w-full rounded-full bg-[#F8F9FD] border border-[#E3E7EF] overflow-hidden p-0.5">
                        <div
                          className="h-full rounded-full bg-[#0F8A63] transition-all duration-500"
                          style={{
                            width: `${
                              assessmentCounts.trainer > 0
                                ? Math.max(8, Math.round((assessmentCounts.trainer / maxAsmtRoleCount) * 100))
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#E3E7EF] flex items-center justify-between text-xs text-[#667085]">
                    <span>Active Assessments by Role</span>
                    <span className="font-semibold text-[#273247]">
                      Students: {assessmentCounts.student} • Trainers: {assessmentCounts.trainer}
                    </span>
                  </div>
                </div>

                {/* Donut Ring Chart */}
                <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 shadow-xs flex flex-col justify-between">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h2 className="text-base font-bold text-[#273247]">
                        Assessment Completion & Pass Rate
                      </h2>
                      <p className="text-xs text-[#667085] mt-0.5">
                        Ratio of cleared, in-progress, and disqualified attempts
                      </p>
                    </div>
                    <span className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                      <Activity className="w-4 h-4 text-[#0F8A63]" />
                    </span>
                  </div>

                  <div className="flex flex-col items-center justify-center py-4">
                    <div className="relative w-40 h-40">
                      {(() => {
                        const r = 15.5;
                        const circ = 2 * Math.PI * r;
                        const ringTotal = Math.max(
                          1,
                          allThreeRoundsCleared + inProgressCount + disqCount,
                          totalUsers
                        );
                        const clearedLen = (allThreeRoundsCleared / ringTotal) * circ;
                        const inProgLen = (inProgressCount / ringTotal) * circ;
                        const disqLen = (disqCount / ringTotal) * circ;
                        return (
                          <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                            <circle
                              cx="18"
                              cy="18"
                              r={r}
                              fill="none"
                              stroke="#EEF2F6"
                              strokeWidth="3.2"
                            />
                            {clearedLen > 0 && (
                              <circle
                                cx="18"
                                cy="18"
                                r={r}
                                fill="none"
                                stroke="#0F8A63"
                                strokeWidth="3.2"
                                strokeDasharray={`${clearedLen} ${circ}`}
                                strokeDashoffset={0}
                              />
                            )}
                            {inProgLen > 0 && (
                              <circle
                                cx="18"
                                cy="18"
                                r={r}
                                fill="none"
                                stroke="#2F2D7D"
                                strokeWidth="3.2"
                                strokeDasharray={`${inProgLen} ${circ}`}
                                strokeDashoffset={-clearedLen}
                              />
                            )}
                            {disqLen > 0 && (
                              <circle
                                cx="18"
                                cy="18"
                                r={r}
                                fill="none"
                                stroke="#C62828"
                                strokeWidth="3.2"
                                strokeDasharray={`${disqLen} ${circ}`}
                                strokeDashoffset={-(clearedLen + inProgLen)}
                              />
                            )}
                          </svg>
                        );
                      })()}
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-2xl font-bold text-[#273247]">{clearPercent}%</span>
                        <span className="text-[10px] font-bold text-[#0F8A63] uppercase">Cleared</span>
                        <span className="text-[10px] text-[#667085]">
                          {allThreeRoundsCleared} of {totalUsers} Users
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-xs text-[#667085]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#0F8A63]" /> Cleared ({allThreeRoundsCleared})
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#2F2D7D]" /> In Progress ({inProgressCount})
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#C62828]" /> Disqualified ({disqCount})
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Operational Activity (Last 6 Months) */}
              <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                  <div>
                    <h2 className="text-base font-bold text-[#273247]">
                      System Operational Activity (Last 6 Months)
                    </h2>
                    <p className="text-xs text-[#667085]">
                      Monthly candidate &amp; trainer registrations trend
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-medium text-[#667085]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#2F2D7D]" /> Registrations
                    </span>
                  </div>
                </div>

                <div className="relative h-64 w-full">
                  <svg viewBox="0 0 860 220" className="w-full h-full overflow-visible">
                    <defs>
                      <linearGradient id="regWaveGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2F2D7D" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#2F2D7D" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>

                    {[0, 1, 2, 3].map((step) => {
                      const y = chartBaseY - (step * (chartBaseY - chartTopY)) / 3;
                      return (
                        <g key={step}>
                          <line x1="40" y1={y} x2="835" y2={y} stroke="#E3E7EF" strokeDasharray="4 4" />
                          <text x="12" y={y + 4} fontSize="11" fill="#667085" fontWeight="500">
                            {Math.round((maxMonthly / 3) * step)}
                          </text>
                        </g>
                      );
                    })}

                    {regAreaPath && <path d={regAreaPath} fill="url(#regWaveGrad)" />}
                    {regWavePath && (
                      <path d={regWavePath} fill="none" stroke="#2F2D7D" strokeWidth="3" strokeLinecap="round" />
                    )}

                    {regPoints.map((pt, idx) => {
                      const isHovered = hoveredMonthIdx === idx;
                      return (
                        <g
                          key={monthly[idx].key}
                          onMouseEnter={() => setHoveredMonthIdx(idx)}
                          onMouseLeave={() => setHoveredMonthIdx(null)}
                          className="cursor-pointer"
                        >
                          {isHovered && (
                            <line
                              x1={pt.x}
                              y1={chartTopY - 8}
                              x2={pt.x}
                              y2={chartBaseY}
                              stroke="#2F2D7D"
                              strokeOpacity="0.25"
                              strokeWidth="1.5"
                              strokeDasharray="3 3"
                            />
                          )}
                          <rect x={pt.x - 35} y={chartTopY - 10} width="70" height={chartBaseY - chartTopY + 35} fill="transparent" />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 6.5 : 4.5}
                            fill="#FFFFFF"
                            stroke="#2F2D7D"
                            strokeWidth="2.5"
                          />
                          {pt.value > 0 && (
                            <text
                              x={pt.x}
                              y={pt.y - 10}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="700"
                              fill="#2F2D7D"
                            >
                              {pt.value}
                            </text>
                          )}
                          <text
                            x={pt.x}
                            y="208"
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight={isHovered ? '700' : '500'}
                            fill={isHovered ? '#2F2D7D' : '#667085'}
                          >
                            {pt.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {hoveredMonthIdx !== null && monthly[hoveredMonthIdx] && (
                    <div className="absolute top-1 left-1/2 -translate-x-1/2 bg-[#2F2D7D] text-white rounded-xl px-4 py-2.5 text-xs shadow-lg pointer-events-none flex items-center gap-4">
                      <span className="font-bold">
                        {monthly[hoveredMonthIdx].label} {monthly[hoveredMonthIdx].year}
                      </span>
                      <span className="text-white/90">
                        Registrations: <strong>{monthly[hoveredMonthIdx].registrations}</strong>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Recently Registered Users (Last 5 Accounts) */}
              <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-base font-bold text-[#273247]">
                      Recently Registered Users (Last 5 Accounts)
                    </h2>
                    <p className="text-xs text-[#667085]">
                      Latest user accounts provisioned in the system database
                    </p>
                  </div>
                  <button
                    onClick={() => setTab('users')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2F2D7D] hover:underline cursor-pointer"
                  >
                    <span>View All {totalUsers} Accounts</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-[11px] font-bold uppercase text-[#667085] border-b border-[#E3E7EF]">
                      <tr>
                        <th className="py-3 pr-4">User</th>
                        <th className="py-3 pr-4">Batch</th>
                        <th className="py-3 pr-4">Domain / Specialty</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4">Registered Date</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E7EF]">
                      {(overview?.recentUsers || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-xs text-[#667085]">
                            No users found in database.
                          </td>
                        </tr>
                      ) : (
                        overview.recentUsers.map((u) => (
                          <tr key={u._id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-4">
                              <p className="font-semibold text-[#273247]">{u.fullName}</p>
                              <p className="text-xs text-[#667085]">{u.email}</p>
                            </td>
                            <td className="py-3 pr-4 text-xs text-[#667085]">{u.cohort || '—'}</td>
                            <td className="py-3 pr-4 text-xs text-[#273247]">{u.domain || 'General'}</td>
                            <td className="py-3 pr-4">
                              <StatusBadge status={u.status} />
                            </td>
                            <td className="py-3 pr-4 text-xs text-[#667085]">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                onClick={() => setTab('users')}
                                className="text-xs font-semibold text-[#2F2D7D] hover:underline cursor-pointer"
                              >
                                Manage
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="space-y-5">
              {/* Top Bar: Segmented Student/Trainer Tabs + Create Trainer */}
              <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-[#667085] uppercase">
                    Candidate & Trainer Directory
                  </p>
                  <h2 className="text-xl font-bold text-[#273247] mt-0.5">
                    {userRoleTab === 'student' ? 'Registered Students' : 'Admin-Managed Trainers'}
                  </h2>
                </div>

                <div className="inline-flex p-1 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] self-start md:self-auto">
                  <button
                    type="button"
                    onClick={() => setUserRoleTab('student')}
                    className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      userRoleTab === 'student'
                        ? 'bg-[#2F2D7D] text-white shadow-xs'
                        : 'text-[#667085] hover:text-[#2F2D7D]'
                    }`}
                  >
                    Students ({kpis.studentsCount ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserRoleTab('trainer')}
                    className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      userRoleTab === 'trainer'
                        ? 'bg-[#2F2D7D] text-white shadow-xs'
                        : 'text-[#667085] hover:text-[#2F2D7D]'
                    }`}
                  >
                    Trainers ({kpis.trainersCount ?? 0})
                  </button>
                </div>
              </div>

              {/* Search & Filter Toolbar */}
              <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={`Search ${userRoleTab}s by name, email, batch or domain...`}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm focus:outline-none focus:border-[#2F2D7D]"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <select
                      value={userStatusFilter}
                      onChange={(e) => setUserStatusFilter(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm bg-white focus:outline-none focus:border-[#2F2D7D]"
                    >
                      <option value="">All Statuses</option>
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>

                    {userRoleTab === 'trainer' && (
                      <button
                        type="button"
                        onClick={() => setShowCreateTrainer(true)}
                        className="fiit-btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Create Trainer</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Line-by-Line Table */}
                {(usersData?.users || []).length === 0 ? (
                  <div className="py-12 text-center text-sm text-[#667085]">
                    No {userRoleTab} accounts found matching your filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="text-[11px] font-bold uppercase text-[#667085] border-b border-[#E3E7EF] bg-[#F8F9FD]">
                        <tr>
                          <th className="py-3 px-3">Name & Email</th>
                          <th className="py-3 px-3">
                            {userRoleTab === 'student' ? 'Batch' : 'Domain'}
                          </th>
                          <th className="py-3 px-3">Phone Number</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3">
                            {userRoleTab === 'student' ? 'Location' : 'Branch'}
                          </th>
                          <th className="py-3 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E7EF]">
                        {(usersData?.users || []).map((u) => {
                          const initials = (u.fullName || 'U')
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase();
                          return (
                            <tr key={u._id} className="hover:bg-[#F8F9FD]/80 transition-colors">
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-full bg-[#2F2D7D] text-white text-xs font-bold flex items-center justify-center shrink-0">
                                    {initials}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#273247] truncate">{u.fullName}</p>
                                    <p className="text-xs text-[#667085] truncate">{u.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3 text-xs text-[#273247]">
                                {userRoleTab === 'student'
                                  ? u.cohort || '—'
                                  : u.domain || '—'}
                              </td>
                              <td className="py-3 px-3 text-xs font-medium text-[#2F2D7D]">
                                {u.phone || '—'}
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-1.5">
                                  <StatusBadge status={u.status} />
                                  {u.accommodatedProctoring && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-[#0F8A63]">
                                      Accom.
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-xs text-[#667085]">
                                {userRoleTab === 'student'
                                  ? u.location || '—'
                                  : u.branch || u.location || '—'}
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAssignUser(u);
                                      setAssignAssessmentId('');
                                      setAssignSubjectId('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2F2D7D] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                                  >
                                    <Send className="w-3.5 h-3.5" /> Assign
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setViewUserId(u._id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E3E7EF] text-xs font-semibold text-[#2F2D7D] hover:bg-[#2F2D7D]/5 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" /> View
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditUser({ ...u })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E3E7EF] text-xs font-semibold text-[#273247] hover:bg-slate-100 cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(u)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-[#C62828] hover:bg-red-100 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* View User Modal */}
              {viewUserId && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                      <h3 className="text-base font-bold text-[#2F2D7D]">Account & Profile Details</h3>
                      <button onClick={() => setViewUserId(null)} className="p-1 text-[#667085] hover:text-[#273247] cursor-pointer">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    {viewUserLoading ? (
                      <p className="text-sm text-[#667085] py-6 text-center">Loading details...</p>
                    ) : viewUserData?.user ? (
                      <div className="space-y-3 text-sm">
                        <div className="grid grid-cols-2 gap-3 bg-[#F8F9FD] p-3.5 rounded-xl border border-[#E3E7EF]">
                          <div>
                            <p className="text-xs text-[#667085]">Full Name</p>
                            <p className="font-semibold">{viewUserData.user.fullName}</p>
                          </div>
                          <div>
                            <p className="text-xs text-[#667085]">Email</p>
                            <p className="font-semibold break-all">{viewUserData.user.email}</p>
                          </div>
                          <div>
                            <p className="text-xs text-[#667085]">Role</p>
                            <p className="font-semibold capitalize">{viewUserData.user.role}</p>
                          </div>
                          <div>
                            <p className="text-xs text-[#667085]">Status</p>
                            <StatusBadge status={viewUserData.user.status} />
                          </div>
                        </div>

                        {viewUserData.profile ? (
                          viewUserData.user.role === 'trainer' ? (
                            <div className="grid grid-cols-2 gap-3 text-xs border border-[#E3E7EF] p-3.5 rounded-xl">
                              <div>
                                <p className="text-[#667085]">Domain</p>
                                <p className="font-semibold text-[#273247]">
                                  {viewUserData.profile.domain || viewUserData.user.domain || '—'}
                                </p>
                              </div>
                              <div>
                                <p className="text-[#667085]">Skills</p>
                                <p className="font-semibold text-[#273247]">
                                  {Array.isArray(viewUserData.profile.skills) && viewUserData.profile.skills.length > 0
                                    ? viewUserData.profile.skills.join(', ')
                                    : '—'}
                                </p>
                              </div>
                              <div>
                                <p className="text-[#667085]">Mobile Number</p>
                                <p className="font-semibold text-[#273247]">
                                  {viewUserData.profile.phone || '—'}
                                </p>
                              </div>
                              <div>
                                <p className="text-[#667085]">Branch</p>
                                <p className="font-semibold text-[#273247]">
                                  {viewUserData.profile.branch || viewUserData.profile.location || viewUserData.profile.city || '—'}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-3 text-xs border border-[#E3E7EF] p-3.5 rounded-xl">
                              {Object.entries(viewUserData.profile)
                                .filter(([k]) => !['_id', 'userId', '__v', 'createdAt', 'updatedAt'].includes(k))
                                .map(([k, v]) => (
                                  <div key={k}>
                                    <p className="text-[#667085] capitalize">{k.replace(/([A-Z])/g, ' $1')}</p>
                                    <p className="font-semibold text-[#273247]">
                                      {Array.isArray(v) ? v.join(', ') : String(v || '—')}
                                    </p>
                                  </div>
                                ))}
                            </div>
                          )
                        ) : (
                          <p className="text-xs text-[#667085]">Profile not completed yet.</p>
                        )}

                        <div className="border border-[#E3E7EF] p-3.5 rounded-xl space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold uppercase text-[#667085]">
                              Assessment Progress
                            </p>
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#0F8A63]">
                              {viewUserData.clearedRoundsCount ?? 0} Round(s) Cleared
                            </span>
                          </div>
                          {(viewUserData.attempts || []).length === 0 ? (
                            <p className="text-xs text-[#667085]">No rounds attempted yet.</p>
                          ) : (
                            <div className="space-y-1.5 max-h-36 overflow-y-auto">
                              {viewUserData.attempts.map((at) => (
                                <div
                                  key={at._id}
                                  className="px-3 py-2 rounded-lg bg-[#F8F9FD] border border-[#E3E7EF] text-xs flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#2F2D7D] truncate">
                                      {at.assessmentId?.title || 'Assessment'}
                                      {at.subjectId?.name ? ` • ${at.subjectId.name}` : ''}
                                      {at.roundNumber ? ` • Round ${at.roundNumber}` : ''}
                                    </p>
                                    <p className="text-[11px] text-[#667085]">
                                      Score: {at.score ?? 0}/{at.maxScore ?? 0}
                                    </p>
                                  </div>
                                  <StatusBadge status={at.status} />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Edit User Modal */}
              {editUser && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                  <form onSubmit={handleSaveEditUser} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                      <h3 className="text-base font-bold text-[#2F2D7D]">Edit {editUser.fullName}</h3>
                      <button type="button" onClick={() => setEditUser(null)} className="p-1 text-[#667085] cursor-pointer">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="space-y-3 text-sm">
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">Full Name</label>
                        <input
                          type="text"
                          required
                          value={editUser.fullName || ''}
                          onChange={(e) => setEditUser({ ...editUser, fullName: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                        />
                      </div>
                      {editUser.role === 'trainer' ? (
                        <>
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">Domain</label>
                            <select
                              value={editUser.domain || 'Software Trainer'}
                              onChange={(e) => setEditUser({ ...editUser, domain: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] bg-white"
                            >
                              {!TRAINER_DOMAINS.includes(editUser.domain) && editUser.domain && (
                                <option value={editUser.domain}>{editUser.domain}</option>
                              )}
                              {TRAINER_DOMAINS.map((d) => (
                                <option key={d} value={d}>{d}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">Skills (comma-separated)</label>
                            <input
                              type="text"
                              value={Array.isArray(editUser.skills) ? editUser.skills.join(', ') : editUser.skills || ''}
                              onChange={(e) => setEditUser({ ...editUser, skills: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">Mobile Number</label>
                            <input
                              type="tel"
                              maxLength={10}
                              value={editUser.phone || ''}
                              onChange={(e) => setEditUser({ ...editUser, phone: e.target.value.replace(/\D/g, '') })}
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">Branch</label>
                            <select
                              value={editUser.branch || editUser.location || 'Avadi'}
                              onChange={(e) => setEditUser({ ...editUser, branch: e.target.value, location: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] bg-white"
                            >
                              {!TRAINER_BRANCHES.includes(editUser.branch || editUser.location) && (editUser.branch || editUser.location) && (
                                <option value={editUser.branch || editUser.location}>{editUser.branch || editUser.location}</option>
                              )}
                              {TRAINER_BRANCHES.map((b) => (
                                <option key={b} value={b}>{b}</option>
                              ))}
                            </select>
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">Batch / Cohort</label>
                            <input
                              type="text"
                              value={editUser.cohort || ''}
                              onChange={(e) => setEditUser({ ...editUser, cohort: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">Domain / Specialization</label>
                            <input
                              type="text"
                              value={editUser.domain || ''}
                              onChange={(e) => setEditUser({ ...editUser, domain: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                            />
                          </div>
                        </>
                      )}
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">Status</label>
                        <select
                          value={editUser.status}
                          onChange={(e) => setEditUser({ ...editUser, status: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] bg-white"
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                        </select>
                      </div>
                      <label className="flex items-center gap-2 text-xs font-medium text-[#273247] pt-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editUser.accommodatedProctoring)}
                          onChange={(e) => setEditUser({ ...editUser, accommodatedProctoring: e.target.checked })}
                        />
                        <span>Accommodated Proctoring (waive webcam/fullscreen)</span>
                      </label>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditUser(null)}
                        className="px-4 py-2 rounded-xl border border-[#E3E7EF] text-xs font-semibold text-[#667085] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button type="submit" className="fiit-btn-primary px-5 py-2 text-xs cursor-pointer">
                        Save Changes
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Create Trainer Modal */}
              {showCreateTrainer && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                  <form onSubmit={handleCreateTrainer} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
                    <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                      <h3 className="text-base font-bold text-[#2F2D7D]">Create Trainer Account</h3>
                      <button type="button" onClick={() => setShowCreateTrainer(false)} className="p-1 text-[#667085] cursor-pointer">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="space-y-3 text-sm">
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={trainerForm.fullName}
                          onChange={(e) => setTrainerForm({ ...trainerForm, fullName: e.target.value })}
                          placeholder="Enter trainer name"
                          className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">Email Address *</label>
                        <input
                          type="email"
                          required
                          value={trainerForm.email}
                          onChange={(e) => setTrainerForm({ ...trainerForm, email: e.target.value })}
                          placeholder="trainer@fiit.co.in"
                          className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">Password (min 8 chars) *</label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={trainerForm.password}
                          onChange={(e) => setTrainerForm({ ...trainerForm, password: e.target.value })}
                          placeholder="Create password"
                          className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">Domain *</label>
                        <select
                          required
                          value={trainerForm.domain}
                          onChange={(e) => setTrainerForm({ ...trainerForm, domain: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] bg-white"
                        >
                          {TRAINER_DOMAINS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">
                          Skills (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={trainerForm.skills}
                          onChange={(e) => setTrainerForm({ ...trainerForm, skills: e.target.value })}
                          placeholder="e.g. React, Node.js, MongoDB"
                          className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">Mobile Number *</label>
                        <input
                          type="tel"
                          required
                          maxLength={10}
                          pattern="\d{10}"
                          value={trainerForm.phone}
                          onChange={(e) =>
                            setTrainerForm({ ...trainerForm, phone: e.target.value.replace(/\D/g, '') })
                          }
                          placeholder="10-digit mobile number"
                          className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">Branch *</label>
                        <select
                          required
                          value={trainerForm.branch}
                          onChange={(e) => setTrainerForm({ ...trainerForm, branch: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] bg-white"
                        >
                          {TRAINER_BRANCHES.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowCreateTrainer(false)}
                        className="px-4 py-2 rounded-xl border border-[#E3E7EF] text-xs font-semibold text-[#667085] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button type="submit" className="fiit-btn-primary px-5 py-2 text-xs cursor-pointer">
                        Create Trainer
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Assign Assessment & Subject Modal */}
              {assignUser && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                  <form onSubmit={handleAssignSubmit} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                      <div>
                        <h3 className="text-base font-bold text-[#2F2D7D]">
                          Assign Assessment &amp; Subject
                        </h3>
                        <p className="text-xs text-[#667085]">
                          {assignUser.fullName} ({assignUser.email})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAssignUser(null)}
                        className="p-1 text-[#667085] cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="space-y-3 text-sm">
                      <div>
                        <label className="block text-xs font-semibold text-[#273247] mb-1">
                          1. Select Assignment / Assessment *
                        </label>
                        <select
                          required
                          value={assignAssessmentId}
                          onChange={(e) => {
                            setAssignAssessmentId(e.target.value);
                            setAssignSubjectId('');
                          }}
                          className="w-full px-3 py-2.5 rounded-xl border border-[#E3E7EF] bg-white"
                        >
                          <option value="">Choose an assessment</option>
                          {(assessmentsData?.assessments || [])
                            .filter((a) => {
                              if (a.status !== 'PUBLISHED') return false;
                              const roles = a.allowedRoles || ['student'];
                              if (assignUser.role === 'trainer') {
                                return roles.includes('trainer') && !roles.includes('student');
                              }
                              return roles.includes('student');
                            })
                            .map((a) => (
                              <option key={a._id} value={a._id}>
                                {a.title}
                              </option>
                            ))}
                        </select>
                      </div>

                      {assignAssessmentId && (
                        <div>
                          <label className="block text-xs font-semibold text-[#273247] mb-1">
                            2. Select Subject *
                          </label>
                          <select
                            required
                            value={assignSubjectId}
                            onChange={(e) => setAssignSubjectId(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl border border-[#E3E7EF] bg-white"
                          >
                            <option value="">Choose a subject</option>
                            {(subjectsData?.subjects || [])
                              .filter(
                                (s) =>
                                  (s.assessmentId?._id || s.assessmentId) === assignAssessmentId
                              )
                              .map((s) => {
                                const alreadyAssigned = (userAssignmentsData?.assignments || []).some(
                                  (a) =>
                                    a.status === 'ACTIVE' &&
                                    (a.assessmentId?._id || a.assessmentId) === assignAssessmentId &&
                                    (a.subjectId?._id || a.subjectId) === s._id
                                );
                                return (
                                  <option key={s._id} value={s._id} disabled={alreadyAssigned}>
                                    {s.name}
                                    {alreadyAssigned ? ' (Already Assigned)' : ''}
                                  </option>
                                );
                              })}
                          </select>
                        </div>
                      )}

                      <div className="pt-2 border-t border-[#E3E7EF]">
                        <p className="text-xs font-bold text-[#667085] uppercase mb-2">
                          Currently Assigned
                        </p>
                        {(userAssignmentsData?.assignments || []).filter((a) => a.status === 'ACTIVE').length === 0 ? (
                          <p className="text-xs text-[#667085]">No assessments assigned yet.</p>
                        ) : (
                          <div className="space-y-1.5 max-h-32 overflow-y-auto">
                            {userAssignmentsData.assignments
                              .filter((a) => a.status === 'ACTIVE')
                              .map((a) => (
                                <div
                                  key={a._id}
                                  className="px-3 py-2 rounded-lg bg-[#F8F9FD] border border-[#E3E7EF] text-xs flex items-center justify-between gap-2"
                                >
                                  <span className="font-semibold text-[#2F2D7D] truncate">
                                    {a.assessmentId?.title}
                                  </span>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="px-2 py-0.5 rounded-full bg-white border border-[#E3E7EF] font-medium text-[#273247]">
                                      {a.subjectId?.name || 'All Subjects'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleRevokeAssignment(a._id)}
                                      className="text-[#667085] hover:text-[#C62828] cursor-pointer"
                                      title="Remove assignment"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setAssignUser(null)}
                        className="px-4 py-2 rounded-xl border border-[#E3E7EF] text-xs font-semibold text-[#667085] cursor-pointer"
                      >
                        Close
                      </button>
                      <button
                        type="submit"
                        disabled={!assignAssessmentId || !assignSubjectId}
                        className="fiit-btn-primary px-5 py-2 text-xs cursor-pointer"
                      >
                        Assign Subject
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {tab === 'assessments' && (() => {
            const allAssessments = assessmentsData?.assessments || [];
            const allSubjects = subjectsData?.subjects || [];
            const allQuestions = questionsData?.questions || [];

            const activeAsmt = allAssessments.find((a) => a._id === selectedAsmtId) || null;
            const activeSubj = allSubjects.find((s) => s._id === selectedSubjectId) || null;
            const asmtSubjects = activeAsmt
              ? allSubjects.filter((s) => (s.assessmentId?._id || s.assessmentId) === activeAsmt._id)
              : [];

            // Level 4: Round Questions List + Add Question
            if (activeAsmt && activeSubj && selectedRound) {
              const roundQuestions = allQuestions.filter(
                (q) =>
                  (q.assessmentId?._id || q.assessmentId) === activeAsmt._id &&
                  (q.subjectId?._id || q.subjectId) === activeSubj._id &&
                  (q.roundNumber || 1) === selectedRound
              );
              const roundMeta =
                selectedRound === 1
                  ? { name: 'Round 1 – MCQ Questions', badge: 'MCQ' }
                  : selectedRound === 2
                  ? { name: 'Round 2 – Subjective Questions', badge: 'SUBJECTIVE' }
                  : { name: 'Round 3 – Programs (Coding)', badge: 'PROGRAMS' };

              return (
                <div className="space-y-6">
                  <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedRound(null)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#667085] hover:text-[#2F2D7D] mb-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to 3 Rounds ({activeSubj.name})
                      </button>
                      <h2 className="text-lg font-extrabold text-[#2F2D7D]">
                        {activeAsmt.title} → {activeSubj.name} → {roundMeta.name}
                      </h2>
                    </div>
                    <span className="px-3.5 py-1.5 rounded-full bg-[#2F2D7D] text-white text-xs font-bold">
                      {roundQuestions.length} Questions
                    </span>
                  </div>

                  {['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                    <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                      <div>
                        <h3 className="text-sm font-bold text-[#2F2D7D] flex items-center gap-2">
                          <FileSpreadsheet className="w-4 h-4" /> Bulk Upload Questions (Excel / CSV)
                        </h3>
                        <p className="text-xs text-[#667085] mt-0.5">
                          Download the sample Excel template, fill in your questions, and upload to add them to this round.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleDownloadSampleExcel(selectedRound)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2F2D7D] text-[#2F2D7D] text-xs font-bold hover:bg-[#2F2D7D]/5 cursor-pointer"
                        >
                          <Download className="w-4 h-4" /> Download Sample Excel
                        </button>
                        <label className="fiit-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer">
                          <Upload className="w-4 h-4" />
                          <span>Upload Excel</span>
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={(e) =>
                              handleBulkUploadExcel(e, activeAsmt._id, activeSubj._id, selectedRound)
                            }
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                    <form
                      onSubmit={(e) => {
                        newQuestion.assessmentId = activeAsmt._id;
                        newQuestion.subjectId = activeSubj._id;
                        newQuestion.roundNumber = selectedRound;
                        return handleCreateQuestion(e);
                      }}
                      className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-4 shadow-xs"
                    >
                      <h3 className="text-base font-bold text-[#2F2D7D] flex items-center gap-2">
                        <Plus className="w-4 h-4" /> Add {roundMeta.badge} Question
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedRound === 3 && (
                          <input
                            type="text"
                            required
                            placeholder="Program Title * (e.g. Two Sum, Reverse String)"
                            value={newQuestion.title}
                            onChange={(e) => setNewQuestion({ ...newQuestion, title: e.target.value })}
                            className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm sm:col-span-2"
                          />
                        )}
                        <textarea
                          required
                          rows={selectedRound === 2 ? 5 : 2}
                          placeholder={
                            selectedRound === 1
                              ? 'MCQ Question prompt *'
                              : selectedRound === 2
                              ? asmtRoleTab === 'trainer'
                                ? 'Enter Question (Normal, Scenario, or Code snippet — any length) *'
                                : 'Enter Subjective Question *'
                              : 'Programming Problem statement *'
                          }
                          value={newQuestion.prompt}
                          onChange={(e) => setNewQuestion({ ...newQuestion, prompt: e.target.value })}
                          className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm sm:col-span-2 resize-y"
                        />

                        {selectedRound === 1 && (
                          <>
                            <input
                              type="text"
                              required
                              placeholder="Option A *"
                              value={newQuestion.optA}
                              onChange={(e) => setNewQuestion({ ...newQuestion, optA: e.target.value })}
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                            />
                            <input
                              type="text"
                              required
                              placeholder="Option B *"
                              value={newQuestion.optB}
                              onChange={(e) => setNewQuestion({ ...newQuestion, optB: e.target.value })}
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                            />
                            <input
                              type="text"
                              required
                              placeholder="Option C *"
                              value={newQuestion.optC}
                              onChange={(e) => setNewQuestion({ ...newQuestion, optC: e.target.value })}
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                            />
                            <input
                              type="text"
                              required
                              placeholder="Option D *"
                              value={newQuestion.optD}
                              onChange={(e) => setNewQuestion({ ...newQuestion, optD: e.target.value })}
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                            />
                            <div>
                              <label className="block text-xs font-semibold text-[#273247] mb-1">
                                Correct Answer *
                              </label>
                              <select
                                value={newQuestion.correctAnswer}
                                onChange={(e) =>
                                  setNewQuestion({ ...newQuestion, correctAnswer: e.target.value })
                                }
                                className="w-full px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm bg-white"
                              >
                                <option value="A">Correct Answer: A</option>
                                <option value="B">Correct Answer: B</option>
                                <option value="C">Correct Answer: C</option>
                                <option value="D">Correct Answer: D</option>
                              </select>
                            </div>
                          </>
                        )}

                        {selectedRound === 2 && asmtRoleTab === 'trainer' && (
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">
                              Question Type *
                            </label>
                            <select
                              value={newQuestion.questionSubType || 'NORMAL'}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, questionSubType: e.target.value })
                              }
                              className="w-full px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm bg-white"
                            >
                              <option value="NORMAL">Normal</option>
                              <option value="SCENARIO">Scenario</option>
                              <option value="CODING">Coding</option>
                            </select>
                          </div>
                        )}

                        {selectedRound === 3 && (
                          <>
                            <select
                              value={newQuestion.programMode}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, programMode: e.target.value })
                              }
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm bg-white font-semibold text-[#2F2D7D]"
                            >
                              <option value="WRITE">Mode: Write Code (Q1 Pool)</option>
                              <option value="DEBUG">Mode: Debug Buggy Code (Q2 Pool)</option>
                            </select>
                            <input
                              type="text"
                              placeholder="Constraints (e.g. O(n) time)"
                              value={newQuestion.constraints}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, constraints: e.target.value })
                              }
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                            />
                            <textarea
                              rows={3}
                              placeholder={
                                newQuestion.programMode === 'DEBUG'
                                  ? 'JavaScript Buggy Code (with error for student to fix) *'
                                  : 'JavaScript Starter / Format Code (Optional)'
                              }
                              value={newQuestion.starterCodeJs}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, starterCodeJs: e.target.value })
                              }
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] font-mono text-xs sm:col-span-2"
                            />
                            <textarea
                              rows={3}
                              placeholder={
                                newQuestion.programMode === 'DEBUG'
                                  ? 'Python Buggy Code (with error for student to fix) *'
                                  : 'Python Starter / Format Code (Optional)'
                              }
                              value={newQuestion.starterCodePython}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, starterCodePython: e.target.value })
                              }
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] font-mono text-xs sm:col-span-2"
                            />
                            <textarea
                              rows={3}
                              placeholder={
                                newQuestion.programMode === 'DEBUG'
                                  ? 'Java Buggy Code (with error for student to fix) *'
                                  : 'Java Starter / Format Code (Optional)'
                              }
                              value={newQuestion.starterCodeJava}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, starterCodeJava: e.target.value })
                              }
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] font-mono text-xs sm:col-span-2"
                            />
                            <textarea
                              rows={3}
                              placeholder={
                                newQuestion.programMode === 'DEBUG'
                                  ? 'C Buggy Code (with error for student to fix) *'
                                  : 'C Starter / Format Code (Optional)'
                              }
                              value={newQuestion.starterCodeC}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, starterCodeC: e.target.value })
                              }
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] font-mono text-xs sm:col-span-2"
                            />
                            <textarea
                              rows={3}
                              placeholder={
                                newQuestion.programMode === 'DEBUG'
                                  ? 'C++ Buggy Code (with error for student to fix) *'
                                  : 'C++ Starter / Format Code (Optional)'
                              }
                              value={newQuestion.starterCodeCpp}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, starterCodeCpp: e.target.value })
                              }
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] font-mono text-xs sm:col-span-2"
                            />
                            <input
                              type="text"
                              placeholder="Sample Test Input"
                              value={newQuestion.sampleInput}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, sampleInput: e.target.value })
                              }
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                            />
                            <input
                              type="text"
                              placeholder="Expected Output"
                              value={newQuestion.sampleOutput}
                              onChange={(e) =>
                                setNewQuestion({ ...newQuestion, sampleOutput: e.target.value })
                              }
                              className="px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                            />
                          </>
                        )}

                        <div>
                          <label className="block text-xs font-semibold text-[#273247] mb-1">
                            Marks *
                          </label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={newQuestion.marks}
                            onChange={(e) => setNewQuestion({ ...newQuestion, marks: e.target.value })}
                            placeholder="Enter marks (e.g. 1)"
                            className="w-full px-3.5 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                          />
                        </div>
                      </div>

                      <button type="submit" className="fiit-btn-primary px-5 py-2 text-sm cursor-pointer">
                        + Add Question
                      </button>
                    </form>
                  )}

                  <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-base font-bold text-[#2F2D7D]">
                        Questions List ({roundQuestions.length})
                      </h3>
                      {roundQuestions.length > 0 &&
                        ['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAllRoundQuestions(activeSubj._id, selectedRound)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-[#C62828] hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete All
                          </button>
                        )}
                    </div>
                    {roundQuestions.length === 0 ? (
                      <p className="text-sm text-[#667085] py-6 text-center">
                        No questions added to this round yet. Use the form above to add questions.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E3E7EF] text-sm">
                        {roundQuestions.map((q, i) => (
                          <div key={q._id} className="py-3 flex items-start justify-between gap-4">
                            <div>
                              <p className="font-medium text-[#273247]">
                                {i + 1}. {q.title ? <span className="font-bold text-[#2F2D7D]">{q.title} — </span> : null}
                                {q.prompt}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] mt-1">
                                {q.type === 'CODING' ? (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                      q.codingConfig?.mode === 'DEBUG' || /^debug\b/i.test(q.title || '')
                                        ? 'bg-amber-50 text-[#B7791F] border border-amber-200'
                                        : 'bg-[#2F2D7D]/10 text-[#2F2D7D]'
                                    }`}
                                  >
                                    {q.codingConfig?.mode === 'DEBUG' || /^debug\b/i.test(q.title || '')
                                      ? 'Debugging'
                                      : 'Coding'}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5">
                                    <span>{q.type}</span>
                                    {q.type === 'SUBJECTIVE' && q.questionSubType && (
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          q.questionSubType === 'CODING'
                                            ? 'bg-purple-50 text-[#2F2D7D] border border-[#2F2D7D]/20'
                                            : q.questionSubType === 'SCENARIO'
                                            ? 'bg-amber-50 text-[#B7791F] border border-amber-200'
                                            : 'bg-slate-100 text-[#273247] border border-[#E3E7EF]'
                                        }`}
                                      >
                                        {q.questionSubType === 'CODING'
                                          ? 'Coding'
                                          : q.questionSubType === 'SCENARIO'
                                          ? 'Scenario'
                                          : 'Normal'}
                                      </span>
                                    )}
                                  </span>
                                )}
                                <span>• {q.marks} mark(s)</span>
                                {q.type === 'MCQ' && q.correctAnswer ? <span>• Answer: {q.correctAnswer}</span> : null}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setViewQuestion(q)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E3E7EF] text-xs font-semibold text-[#2F2D7D] hover:bg-[#2F2D7D]/5 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" /> View
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditQuestion({
                                    _id: q._id,
                                    type: q.type,
                                    title: q.title || '',
                                    prompt: q.prompt,
                                    marks: q.marks || 1,
                                    optA: q.options?.find((o) => o.id === 'A')?.text || '',
                                    optB: q.options?.find((o) => o.id === 'B')?.text || '',
                                    optC: q.options?.find((o) => o.id === 'C')?.text || '',
                                    optD: q.options?.find((o) => o.id === 'D')?.text || '',
                                    correctAnswer: q.correctAnswer || 'A',
                                    subjectiveGuideline: q.subjectiveGuideline || '',
                                    questionSubType: q.questionSubType || 'NORMAL',
                                    keywords: Array.isArray(q.keywords) ? q.keywords.join(', ') : q.keywords || '',
                                    programMode: q.codingConfig?.mode || 'WRITE',
                                    language: q.codingConfig?.language || 'javascript',
                                    constraints: q.codingConfig?.constraints || '',
                                    starterCode: q.codingConfig?.starterCode || '',
                                    starterCodeJs: q.codingConfig?.starterCodes?.javascript || '',
                                    starterCodePython: q.codingConfig?.starterCodes?.python || '',
                                    starterCodeJava: q.codingConfig?.starterCodes?.java || '',
                                    starterCodeC: q.codingConfig?.starterCodes?.c || '',
                                    starterCodeCpp: q.codingConfig?.starterCodes?.cpp || '',
                                    sampleInput: q.codingConfig?.sampleTests?.[0]?.input || '',
                                    sampleOutput: q.codingConfig?.sampleTests?.[0]?.expectedOutput || '',
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E3E7EF] text-xs font-semibold text-[#273247] hover:bg-slate-100 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteQuestion(q._id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-[#C62828] hover:bg-red-100 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* View Question Modal */}
                  {viewQuestion && (
                    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                      <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
                        <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                          <h3 className="text-base font-bold text-[#2F2D7D]">
                            Question Details ({viewQuestion.type})
                          </h3>
                          <button
                            type="button"
                            onClick={() => setViewQuestion(null)}
                            className="p-1 text-[#667085] cursor-pointer"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="space-y-3 text-sm">
                          <p className="font-semibold text-[#273247] whitespace-pre-line">
                            {viewQuestion.prompt}
                          </p>
                          {viewQuestion.type === 'MCQ' && (
                            <div className="space-y-1.5">
                              {(viewQuestion.options || []).map((o) => (
                                <div
                                  key={o.id}
                                  className={`px-3 py-2 rounded-lg border text-xs ${
                                    o.id === viewQuestion.correctAnswer
                                      ? 'bg-emerald-50 border-emerald-200 text-[#0F8A63] font-bold'
                                      : 'bg-[#F8F9FD] border-[#E3E7EF] text-[#273247]'
                                  }`}
                                >
                                  {o.id}. {o.text}
                                  {o.id === viewQuestion.correctAnswer && ' ✓ (Correct)'}
                                </div>
                              ))}
                            </div>
                          )}
                          {viewQuestion.type === 'SUBJECTIVE' && viewQuestion.subjectiveGuideline && (
                            <div className="p-3 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] text-xs">
                              <strong className="text-[#2F2D7D]">Guideline:</strong>{' '}
                              {viewQuestion.subjectiveGuideline}
                            </div>
                          )}
                          {viewQuestion.type === 'CODING' && viewQuestion.codingConfig && (
                            <div className="p-3 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] text-xs space-y-1">
                              <div>
                                <strong>Language:</strong> {viewQuestion.codingConfig.language}
                              </div>
                              {viewQuestion.codingConfig.constraints && (
                                <div>
                                  <strong>Constraints:</strong> {viewQuestion.codingConfig.constraints}
                                </div>
                              )}
                              {viewQuestion.codingConfig.sampleTests?.[0] && (
                                <div>
                                  <strong>Sample:</strong> {viewQuestion.codingConfig.sampleTests[0].input}{' '}
                                  → {viewQuestion.codingConfig.sampleTests[0].expectedOutput}
                                </div>
                              )}
                            </div>
                          )}
                          <p className="text-xs text-[#667085]">
                            Marks: <strong>{viewQuestion.marks}</strong>
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Edit Question Modal */}
                  {editQuestion && (
                    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                      <form
                        onSubmit={handleSaveEditQuestion}
                        className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
                      >
                        <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                          <h3 className="text-base font-bold text-[#2F2D7D]">
                            Edit Question ({editQuestion.type})
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditQuestion(null)}
                            className="p-1 text-[#667085] cursor-pointer"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="space-y-3 text-sm">
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">
                              Question Prompt *
                            </label>
                            <textarea
                              required
                              rows={3}
                              value={editQuestion.prompt}
                              onChange={(e) =>
                                setEditQuestion({ ...editQuestion, prompt: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                            />
                          </div>
                          {editQuestion.type === 'MCQ' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {['A', 'B', 'C', 'D'].map((optKey) => (
                                <input
                                  key={optKey}
                                  type="text"
                                  required
                                  placeholder={`Option ${optKey}`}
                                  value={editQuestion[`opt${optKey}`]}
                                  onChange={(e) =>
                                    setEditQuestion({
                                      ...editQuestion,
                                      [`opt${optKey}`]: e.target.value,
                                    })
                                  }
                                  className="px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                                />
                              ))}
                              <select
                                value={editQuestion.correctAnswer}
                                onChange={(e) =>
                                  setEditQuestion({
                                    ...editQuestion,
                                    correctAnswer: e.target.value,
                                  })
                                }
                                className="px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs bg-white sm:col-span-2"
                              >
                                <option value="A">Correct Answer: A</option>
                                <option value="B">Correct Answer: B</option>
                                <option value="C">Correct Answer: C</option>
                                <option value="D">Correct Answer: D</option>
                              </select>
                            </div>
                          )}
                          {editQuestion.type === 'SUBJECTIVE' && (
                            <div className="space-y-2">
                              <textarea
                                rows={2}
                                placeholder="Evaluation Guideline"
                                value={editQuestion.subjectiveGuideline}
                                onChange={(e) =>
                                  setEditQuestion({
                                    ...editQuestion,
                                    subjectiveGuideline: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Keywords (comma-separated)"
                                value={editQuestion.keywords || ''}
                                onChange={(e) =>
                                  setEditQuestion({
                                    ...editQuestion,
                                    keywords: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                              />
                            </div>
                          )}
                          {editQuestion.type === 'CODING' && (
                            <div className="space-y-2">
                              <input
                                type="text"
                                placeholder="Constraints"
                                value={editQuestion.constraints}
                                onChange={(e) =>
                                  setEditQuestion({ ...editQuestion, constraints: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                              />
                              <textarea
                                rows={3}
                                placeholder="Starter Code"
                                value={editQuestion.starterCode}
                                onChange={(e) =>
                                  setEditQuestion({ ...editQuestion, starterCode: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] font-mono text-xs"
                              />
                            </div>
                          )}
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">
                              Marks *
                            </label>
                            <input
                              type="number"
                              min={1}
                              required
                              value={editQuestion.marks}
                              onChange={(e) =>
                                setEditQuestion({ ...editQuestion, marks: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setEditQuestion(null)}
                            className="px-4 py-2 rounded-xl border border-[#E3E7EF] text-xs font-semibold text-[#667085] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button type="submit" className="fiit-btn-primary px-5 py-2 text-xs cursor-pointer">
                            Save Changes
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              );
            }

            // Level 3: 3 Rounds inside Selected Subject
            if (activeAsmt && activeSubj) {
              const d = subjectDurationsEdit[activeSubj._id] ||
                activeSubj.roundDurations || { round1: 20, round2: 20, round3: 30 };
              const pm = subjectPassMarksEdit[activeSubj._id] ||
                activeSubj.roundPassMarks || { round1: 0, round2: 0, round3: 0 };
              const qc = subjectQCountsEdit[activeSubj._id] ||
                activeSubj.roundQuestionCounts || { round1: 0, round2: 0, round3: 0 };

              const isTrainerAsmt = asmtRoleTab === 'trainer';
              const allRounds = [
                {
                  num: 1,
                  title: 'Round 1 – MCQ Questions',
                  desc: 'Multiple-choice questions with auto-scoring',
                  icon: ListChecks,
                  key: 'round1',
                },
                {
                  num: 2,
                  title: 'Round 2 – Subjective Questions',
                  desc: 'Written descriptive questions for evaluation',
                  icon: FileText,
                  key: 'round2',
                },
                {
                  num: 3,
                  title: 'Round 3 – Programs (Coding)',
                  desc: 'Coding problems with starter code & sample tests',
                  icon: Code2,
                  key: 'round3',
                },
              ];
              const rounds = isTrainerAsmt ? allRounds.slice(0, 2) : allRounds;

              return (
                <div className="space-y-6">
                  <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSubjectId(null);
                          setSelectedRound(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#667085] hover:text-[#2F2D7D] mb-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Subjects ({activeAsmt.title})
                      </button>
                      <h2 className="text-lg font-extrabold text-[#2F2D7D]">
                        {activeAsmt.title} → {activeSubj.name} ({isTrainerAsmt ? '2 Rounds' : '3 Rounds'})
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSaveSubjectDurations(activeSubj)}
                      className="fiit-btn-primary px-4 py-2 text-xs cursor-pointer"
                    >
                      Save All Round Settings
                    </button>
                  </div>

                  <div className={`grid grid-cols-1 ${isTrainerAsmt ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-5`}>
                    {rounds.map((r) => {
                      const Icon = r.icon;
                      const qCount = allQuestions.filter(
                        (q) =>
                          (q.assessmentId?._id || q.assessmentId) === activeAsmt._id &&
                          (q.subjectId?._id || q.subjectId) === activeSubj._id &&
                          (q.roundNumber || 1) === r.num
                      ).length;
                      return (
                        <div
                          key={r.num}
                          className="bg-white border border-[#E3E7EF] rounded-2xl p-6 shadow-xs flex flex-col justify-between gap-4 hover:border-[#2F2D7D] transition-colors"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="w-10 h-10 rounded-xl bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center">
                                <Icon className="w-5 h-5" />
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-[#F8F9FD] border border-[#E3E7EF] text-xs font-bold text-[#2F2D7D]">
                                {qCount} Questions
                              </span>
                            </div>
                            <div>
                              <h3 className="text-base font-bold text-[#2F2D7D]">{r.title}</h3>
                              <p className="text-xs text-[#667085] mt-1">{r.desc}</p>
                            </div>
                            <div className="pt-2 space-y-3">
                              <div>
                                <label className="block text-xs font-semibold text-[#273247] mb-1">
                                  Round Duration (Minutes)
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={d[r.key]}
                                  onChange={(e) =>
                                    setSubjectDurationsEdit((prev) => ({
                                      ...prev,
                                      [activeSubj._id]: { ...d, [r.key]: Number(e.target.value) },
                                    }))
                                  }
                                  className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                                />
                              </div>

                              <div className={`grid ${isTrainerAsmt ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
                                {isTrainerAsmt && (
                                  <div>
                                    <label className="block text-xs font-semibold text-[#273247] mb-1">
                                      Pass Mark
                                    </label>
                                    <input
                                      type="number"
                                      min={0}
                                      value={pm[r.key]}
                                      onChange={(e) =>
                                        setSubjectPassMarksEdit((prev) => ({
                                          ...prev,
                                          [activeSubj._id]: { ...pm, [r.key]: Number(e.target.value) },
                                        }))
                                      }
                                      placeholder="e.g. 20"
                                      className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                                    />
                                  </div>
                                )}
                                <div>
                                  <label className="block text-xs font-semibold text-[#273247] mb-1">
                                    Attend Qs
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    value={qc[r.key]}
                                    onChange={(e) =>
                                      setSubjectQCountsEdit((prev) => ({
                                        ...prev,
                                        [activeSubj._id]: { ...qc, [r.key]: Number(e.target.value) },
                                      }))
                                    }
                                    placeholder="0 = all"
                                    className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-sm"
                                  />
                                </div>
                              </div>
                              <p className="text-[11px] text-[#667085]">
                                {qc[r.key] > 0
                                  ? `Each student gets ${Math.min(qc[r.key], qCount || qc[r.key])} shuffled Qs out of ${qCount} uploaded.`
                                  : `0 = attend all ${qCount} uploaded questions.`}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setNewQuestion((prev) => ({
                                ...prev,
                                assessmentId: activeAsmt._id,
                                subjectId: activeSubj._id,
                                roundNumber: r.num,
                              }));
                              setSelectedRound(r.num);
                            }}
                            className="fiit-btn-primary w-full py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <span>Open Round {r.num} Questions</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* View Question Modal */}
                  {viewQuestion && (
                    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                      <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
                        <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                          <h3 className="text-base font-bold text-[#2F2D7D]">
                            Question Details ({viewQuestion.type})
                          </h3>
                          <button
                            type="button"
                            onClick={() => setViewQuestion(null)}
                            className="p-1 text-[#667085] cursor-pointer"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="space-y-3 text-sm">
                          <p className="font-semibold text-[#273247] whitespace-pre-line">
                            {viewQuestion.prompt}
                          </p>
                          {viewQuestion.type === 'MCQ' && (
                            <div className="space-y-1.5">
                              {(viewQuestion.options || []).map((o) => (
                                <div
                                  key={o.id}
                                  className={`px-3 py-2 rounded-lg border text-xs ${
                                    o.id === viewQuestion.correctAnswer
                                      ? 'bg-emerald-50 border-emerald-200 text-[#0F8A63] font-bold'
                                      : 'bg-[#F8F9FD] border-[#E3E7EF] text-[#273247]'
                                  }`}
                                >
                                  {o.id}. {o.text}
                                  {o.id === viewQuestion.correctAnswer && ' ✓ (Correct)'}
                                </div>
                              ))}
                            </div>
                          )}
                          {viewQuestion.type === 'SUBJECTIVE' && viewQuestion.subjectiveGuideline && (
                            <div className="p-3 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] text-xs">
                              <strong className="text-[#2F2D7D]">Guideline:</strong>{' '}
                              {viewQuestion.subjectiveGuideline}
                            </div>
                          )}
                          {viewQuestion.type === 'CODING' && viewQuestion.codingConfig && (
                            <div className="p-3 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] text-xs space-y-1">
                              <div>
                                <strong>Language:</strong> {viewQuestion.codingConfig.language}
                              </div>
                              {viewQuestion.codingConfig.constraints && (
                                <div>
                                  <strong>Constraints:</strong> {viewQuestion.codingConfig.constraints}
                                </div>
                              )}
                              {viewQuestion.codingConfig.sampleTests?.[0] && (
                                <div>
                                  <strong>Sample:</strong> {viewQuestion.codingConfig.sampleTests[0].input}{' '}
                                  → {viewQuestion.codingConfig.sampleTests[0].expectedOutput}
                                </div>
                              )}
                            </div>
                          )}
                          <p className="text-xs text-[#667085]">
                            Marks: <strong>{viewQuestion.marks}</strong>
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Edit Question Modal */}
                  {editQuestion && (
                    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                      <form
                        onSubmit={handleSaveEditQuestion}
                        className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
                      >
                        <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                          <h3 className="text-base font-bold text-[#2F2D7D]">
                            Edit Question ({editQuestion.type})
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditQuestion(null)}
                            className="p-1 text-[#667085] cursor-pointer"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="space-y-3 text-sm">
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">
                              Question Prompt *
                            </label>
                            <textarea
                              required
                              rows={3}
                              value={editQuestion.prompt}
                              onChange={(e) =>
                                setEditQuestion({ ...editQuestion, prompt: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                            />
                          </div>
                          {editQuestion.type === 'MCQ' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {['A', 'B', 'C', 'D'].map((optKey) => (
                                <input
                                  key={optKey}
                                  type="text"
                                  required
                                  placeholder={`Option ${optKey}`}
                                  value={editQuestion[`opt${optKey}`]}
                                  onChange={(e) =>
                                    setEditQuestion({
                                      ...editQuestion,
                                      [`opt${optKey}`]: e.target.value,
                                    })
                                  }
                                  className="px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                                />
                              ))}
                              <select
                                value={editQuestion.correctAnswer}
                                onChange={(e) =>
                                  setEditQuestion({
                                    ...editQuestion,
                                    correctAnswer: e.target.value,
                                  })
                                }
                                className="px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs bg-white sm:col-span-2"
                              >
                                <option value="A">Correct Answer: A</option>
                                <option value="B">Correct Answer: B</option>
                                <option value="C">Correct Answer: C</option>
                                <option value="D">Correct Answer: D</option>
                              </select>
                            </div>
                          )}
                          {editQuestion.type === 'SUBJECTIVE' && (
                            <div className="space-y-2">
                              <textarea
                                rows={2}
                                placeholder="Evaluation Guideline"
                                value={editQuestion.subjectiveGuideline}
                                onChange={(e) =>
                                  setEditQuestion({
                                    ...editQuestion,
                                    subjectiveGuideline: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Keywords (comma-separated)"
                                value={editQuestion.keywords || ''}
                                onChange={(e) =>
                                  setEditQuestion({
                                    ...editQuestion,
                                    keywords: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                              />
                            </div>
                          )}
                          {editQuestion.type === 'CODING' && (
                            <div className="space-y-2">
                              <input
                                type="text"
                                placeholder="Constraints"
                                value={editQuestion.constraints}
                                onChange={(e) =>
                                  setEditQuestion({ ...editQuestion, constraints: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                              />
                              <textarea
                                rows={3}
                                placeholder="Starter Code"
                                value={editQuestion.starterCode}
                                onChange={(e) =>
                                  setEditQuestion({ ...editQuestion, starterCode: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] font-mono text-xs"
                              />
                            </div>
                          )}
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">
                              Marks *
                            </label>
                            <input
                              type="number"
                              min={1}
                              required
                              value={editQuestion.marks}
                              onChange={(e) =>
                                setEditQuestion({ ...editQuestion, marks: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setEditQuestion(null)}
                            className="px-4 py-2 rounded-xl border border-[#E3E7EF] text-xs font-semibold text-[#667085] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button type="submit" className="fiit-btn-primary px-5 py-2 text-xs cursor-pointer">
                            Save Changes
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              );
            }

            // Level 2: Subjects inside Selected Assessment
            if (activeAsmt) {
              return (
                <div className="space-y-6">
                  <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAsmtId(null);
                          setSelectedSubjectId(null);
                          setSelectedRound(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#667085] hover:text-[#2F2D7D] mb-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Assessments
                      </button>
                      <h2 className="text-lg font-extrabold text-[#2F2D7D]">
                        {activeAsmt.title} — Subjects
                      </h2>
                    </div>
                    <StatusBadge status={activeAsmt.status} />
                  </div>

                  {['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                    <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-3 shadow-xs">
                      <h3 className="text-base font-bold text-[#2F2D7D] flex items-center gap-2">
                        <Plus className="w-4 h-4" /> Create Subject in {activeAsmt.title}
                      </h3>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="text"
                          placeholder="Enter Subject Name (e.g. Core Java, React.js, SQL)"
                          value={newSubjectByAssessment[activeAsmt._id] || ''}
                          onChange={(e) =>
                            setNewSubjectByAssessment((prev) => ({
                              ...prev,
                              [activeAsmt._id]: e.target.value,
                            }))
                          }
                          className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => handleCreateSubject(activeAsmt._id)}
                          className="fiit-btn-primary px-6 py-2.5 text-sm cursor-pointer shrink-0"
                        >
                          + Add Subject
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-4 shadow-xs">
                    <h3 className="text-base font-bold text-[#2F2D7D]">
                      Subjects ({asmtSubjects.length}) — Click a subject to open its {asmtRoleTab === 'trainer' ? '2 rounds' : '3 rounds'}
                    </h3>
                    {asmtSubjects.length === 0 ? (
                      <p className="text-sm text-[#667085] py-8 text-center">
                        No subjects created yet. Add a subject above to configure its 3 rounds.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {asmtSubjects.map((s) => {
                          const subjQCount = allQuestions.filter(
                            (q) => (q.subjectId?._id || q.subjectId) === s._id
                          ).length;
                          const d = s.roundDurations || { round1: 20, round2: 20, round3: 30 };
                          return (
                            <div
                              key={s._id}
                              onClick={() => setSelectedSubjectId(s._id)}
                              className="p-5 rounded-2xl border border-[#E3E7EF] bg-[#F8F9FD]/60 hover:bg-white hover:border-[#2F2D7D] hover:shadow-sm transition-all cursor-pointer flex items-center justify-between gap-4"
                            >
                              <div className="space-y-1">
                                <p className="text-base font-bold text-[#2F2D7D]">{s.name}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteSubject(s._id);
                                  }}
                                  className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-[#C62828] hover:bg-red-100 cursor-pointer"
                                  title="Delete subject"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                                <ChevronRight className="w-5 h-5 text-[#2F2D7D]" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* View Question Modal */}
                  {viewQuestion && (
                    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                      <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
                        <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                          <h3 className="text-base font-bold text-[#2F2D7D]">
                            Question Details ({viewQuestion.type})
                          </h3>
                          <button
                            type="button"
                            onClick={() => setViewQuestion(null)}
                            className="p-1 text-[#667085] cursor-pointer"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="space-y-3 text-sm">
                          <p className="font-semibold text-[#273247] whitespace-pre-line">
                            {viewQuestion.prompt}
                          </p>
                          {viewQuestion.type === 'MCQ' && (
                            <div className="space-y-1.5">
                              {(viewQuestion.options || []).map((o) => (
                                <div
                                  key={o.id}
                                  className={`px-3 py-2 rounded-lg border text-xs ${
                                    o.id === viewQuestion.correctAnswer
                                      ? 'bg-emerald-50 border-emerald-200 text-[#0F8A63] font-bold'
                                      : 'bg-[#F8F9FD] border-[#E3E7EF] text-[#273247]'
                                  }`}
                                >
                                  {o.id}. {o.text}
                                  {o.id === viewQuestion.correctAnswer && ' ✓ (Correct)'}
                                </div>
                              ))}
                            </div>
                          )}
                          {viewQuestion.type === 'SUBJECTIVE' && viewQuestion.subjectiveGuideline && (
                            <div className="p-3 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] text-xs">
                              <strong className="text-[#2F2D7D]">Guideline:</strong>{' '}
                              {viewQuestion.subjectiveGuideline}
                            </div>
                          )}
                          {viewQuestion.type === 'CODING' && viewQuestion.codingConfig && (
                            <div className="p-3 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] text-xs space-y-1">
                              <div>
                                <strong>Language:</strong> {viewQuestion.codingConfig.language}
                              </div>
                              {viewQuestion.codingConfig.constraints && (
                                <div>
                                  <strong>Constraints:</strong> {viewQuestion.codingConfig.constraints}
                                </div>
                              )}
                              {viewQuestion.codingConfig.sampleTests?.[0] && (
                                <div>
                                  <strong>Sample:</strong> {viewQuestion.codingConfig.sampleTests[0].input}{' '}
                                  → {viewQuestion.codingConfig.sampleTests[0].expectedOutput}
                                </div>
                              )}
                            </div>
                          )}
                          <p className="text-xs text-[#667085]">
                            Marks: <strong>{viewQuestion.marks}</strong>
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Edit Question Modal */}
                  {editQuestion && (
                    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                      <form
                        onSubmit={handleSaveEditQuestion}
                        className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
                      >
                        <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                          <h3 className="text-base font-bold text-[#2F2D7D]">
                            Edit Question ({editQuestion.type})
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditQuestion(null)}
                            className="p-1 text-[#667085] cursor-pointer"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                        <div className="space-y-3 text-sm">
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">
                              Question Prompt *
                            </label>
                            <textarea
                              required
                              rows={3}
                              value={editQuestion.prompt}
                              onChange={(e) =>
                                setEditQuestion({ ...editQuestion, prompt: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF]"
                            />
                          </div>
                          {editQuestion.type === 'MCQ' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {['A', 'B', 'C', 'D'].map((optKey) => (
                                <input
                                  key={optKey}
                                  type="text"
                                  required
                                  placeholder={`Option ${optKey}`}
                                  value={editQuestion[`opt${optKey}`]}
                                  onChange={(e) =>
                                    setEditQuestion({
                                      ...editQuestion,
                                      [`opt${optKey}`]: e.target.value,
                                    })
                                  }
                                  className="px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                                />
                              ))}
                              <select
                                value={editQuestion.correctAnswer}
                                onChange={(e) =>
                                  setEditQuestion({
                                    ...editQuestion,
                                    correctAnswer: e.target.value,
                                  })
                                }
                                className="px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs bg-white sm:col-span-2"
                              >
                                <option value="A">Correct Answer: A</option>
                                <option value="B">Correct Answer: B</option>
                                <option value="C">Correct Answer: C</option>
                                <option value="D">Correct Answer: D</option>
                              </select>
                            </div>
                          )}
                          {editQuestion.type === 'SUBJECTIVE' && (
                            <div className="space-y-2">
                              <textarea
                                rows={2}
                                placeholder="Evaluation Guideline"
                                value={editQuestion.subjectiveGuideline}
                                onChange={(e) =>
                                  setEditQuestion({
                                    ...editQuestion,
                                    subjectiveGuideline: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Keywords (comma-separated)"
                                value={editQuestion.keywords || ''}
                                onChange={(e) =>
                                  setEditQuestion({
                                    ...editQuestion,
                                    keywords: e.target.value,
                                  })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                              />
                            </div>
                          )}
                          {editQuestion.type === 'CODING' && (
                            <div className="space-y-2">
                              <input
                                type="text"
                                placeholder="Constraints"
                                value={editQuestion.constraints}
                                onChange={(e) =>
                                  setEditQuestion({ ...editQuestion, constraints: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                              />
                              <textarea
                                rows={3}
                                placeholder="Starter Code"
                                value={editQuestion.starterCode}
                                onChange={(e) =>
                                  setEditQuestion({ ...editQuestion, starterCode: e.target.value })
                                }
                                className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] font-mono text-xs"
                              />
                            </div>
                          )}
                          <div>
                            <label className="block text-xs font-semibold text-[#273247] mb-1">
                              Marks *
                            </label>
                            <input
                              type="number"
                              min={1}
                              required
                              value={editQuestion.marks}
                              onChange={(e) =>
                                setEditQuestion({ ...editQuestion, marks: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-[#E3E7EF] text-xs"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setEditQuestion(null)}
                            className="px-4 py-2 rounded-xl border border-[#E3E7EF] text-xs font-semibold text-[#667085] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button type="submit" className="fiit-btn-primary px-5 py-2 text-xs cursor-pointer">
                            Save Changes
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              );
            }

            // Level 1: Create Assessment + Clickable Assessments List
            const roleAssessments = allAssessments.filter((a) => {
              const roles = a.allowedRoles || ['student'];
              if (asmtRoleTab === 'trainer') {
                return roles.includes('trainer') && !roles.includes('student');
              }
              return roles.includes('student');
            });
            return (
              <div className="space-y-6">
                <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                      Assessment Architecture
                    </p>
                    <h2 className="text-xl font-extrabold text-[#273247] mt-0.5">
                      {asmtRoleTab === 'trainer' ? 'Trainer Assessments' : 'Student Assessments'} ({roleAssessments.length})
                    </h2>
                  </div>
                  <div className="inline-flex rounded-xl bg-[#F8F9FD] p-1 border border-[#E3E7EF] self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setAsmtRoleTab('student');
                        setSelectedAsmtId(null);
                        setSelectedSubjectId(null);
                        setSelectedRound(null);
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        asmtRoleTab === 'student'
                          ? 'bg-[#2F2D7D] text-white'
                          : 'text-[#667085] hover:text-[#2F2D7D]'
                      }`}
                    >
                      Students
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAsmtRoleTab('trainer');
                        setSelectedAsmtId(null);
                        setSelectedSubjectId(null);
                        setSelectedRound(null);
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        asmtRoleTab === 'trainer'
                          ? 'bg-[#2F2D7D] text-white'
                          : 'text-[#667085] hover:text-[#2F2D7D]'
                      }`}
                    >
                      Trainers
                    </button>
                  </div>
                </div>

                {['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                  <form
                    onSubmit={handleCreateAssessment}
                    className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-4 shadow-xs"
                  >
                    <h2 className="text-base font-bold text-[#2F2D7D] flex items-center gap-2">
                      <Plus className="w-4 h-4" /> Create {asmtRoleTab === 'trainer' ? 'Trainer' : 'Student'} Assessment
                    </h2>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        required
                        placeholder={
                          asmtRoleTab === 'trainer'
                            ? 'Enter Trainer Assessment Title'
                            : 'Enter Student Assessment Title (e.g. Java Full Stack Assessment)'
                        }
                        value={newAsmtTitle}
                        onChange={(e) => setNewAsmtTitle(e.target.value)}
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm"
                      />
                      <button
                        type="submit"
                        className="fiit-btn-primary px-6 py-2.5 text-sm cursor-pointer shrink-0"
                      >
                        Create Assessment
                      </button>
                    </div>
                  </form>
                )}

                <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-4 shadow-xs">
                  <h2 className="text-base font-bold text-[#2F2D7D]">
                    {asmtRoleTab === 'trainer' ? 'Trainer' : 'Student'} Assessments ({roleAssessments.length}) — Click an assessment to manage subjects
                  </h2>
                  {roleAssessments.length === 0 ? (
                    <p className="text-sm text-[#667085] py-8 text-center">
                      No {asmtRoleTab} assessments created yet. Create one above.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {roleAssessments.map((a) => {
                        const subjCount = allSubjects.filter(
                          (s) => (s.assessmentId?._id || s.assessmentId) === a._id
                        ).length;
                        return (
                          <div
                            key={a._id}
                            onClick={() => {
                              setSelectedAsmtId(a._id);
                              setSelectedSubjectId(null);
                              setSelectedRound(null);
                            }}
                            className="p-4 rounded-2xl border border-[#E3E7EF] bg-[#F8F9FD]/60 hover:bg-white hover:border-[#2F2D7D] hover:shadow-sm transition-all cursor-pointer flex items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-3.5">
                              <div className="w-10 h-10 rounded-xl bg-[#2F2D7D]/10 text-[#2F2D7D] flex items-center justify-center shrink-0">
                                <FolderOpen className="w-5 h-5" />
                              </div>
                              <div>
                                <p className="font-bold text-[#2F2D7D]">{a.title}</p>
                                <p className="text-xs text-[#667085]">
                                  {subjCount} subject(s)
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <StatusBadge status={a.status} />
                              {['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteAssessment(a);
                                  }}
                                  className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-[#C62828] hover:bg-red-100 cursor-pointer"
                                  title="Delete assessment"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                              <ChevronRight className="w-5 h-5 text-[#2F2D7D]" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {tab === 'attempts' && (() => {
            const allRows = attemptsData?.attempts || [];

            // Group by userId -> assessmentId -> subjects
            const userMap = new Map();
            for (const row of allRows) {
              const uid = row.userId?._id;
              if (!uid) continue;
              if (!userMap.has(uid)) {
                userMap.set(uid, {
                  user: row.userId,
                  phone: row.phone,
                  assessments: new Map(),
                  totalResets: 0,
                  totalStrikes: 0,
                  latestStatus: row.status,
                });
              }
              const uEntry = userMap.get(uid);
              uEntry.totalResets += row.resetCount || 0;
              uEntry.totalStrikes += row.strikeCount || 0;

              const aid = row.assessmentId?._id;
              if (!uEntry.assessments.has(aid)) {
                uEntry.assessments.set(aid, {
                  assessment: row.assessmentId,
                  subjects: [],
                });
              }
              uEntry.assessments.get(aid).subjects.push(row);
            }

            const allAttemptUsers = Array.from(userMap.values());
            const userList = allAttemptUsers.filter((uEntry) => uEntry.user.role === attemptsRoleTab);
            const activeUserEntry = attemptUserId ? userMap.get(attemptUserId) : null;
            const activeAsmtEntry =
              activeUserEntry && attemptAsmtId
                ? activeUserEntry.assessments.get(attemptAsmtId)
                : null;

            return (
              <div className="space-y-6">
                <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                      Proctoring &amp; Evaluation Monitor
                    </p>
                    <h2 className="text-xl font-extrabold text-[#273247] mt-0.5">
                      {attemptsRoleTab === 'trainer' ? 'Trainer' : 'Student'} Attempts, Strikes &amp; Reset History
                    </h2>
                  </div>
                  <div className="inline-flex rounded-xl bg-[#F8F9FD] p-1 border border-[#E3E7EF] self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setAttemptsRoleTab('student');
                        setAttemptUserId(null);
                        setAttemptAsmtId(null);
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        attemptsRoleTab === 'student'
                          ? 'bg-[#2F2D7D] text-white'
                          : 'text-[#667085] hover:text-[#2F2D7D]'
                      }`}
                    >
                      Students ({allAttemptUsers.filter((u) => u.user.role === 'student').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttemptsRoleTab('trainer');
                        setAttemptUserId(null);
                        setAttemptAsmtId(null);
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        attemptsRoleTab === 'trainer'
                          ? 'bg-[#2F2D7D] text-white'
                          : 'text-[#667085] hover:text-[#2F2D7D]'
                      }`}
                    >
                      Trainers ({allAttemptUsers.filter((u) => u.user.role === 'trainer').length})
                    </button>
                  </div>
                </div>

                {/* Pending Trainer Attempt Requests Notification Banner */}
                {attemptsRoleTab === 'trainer' &&
                  (attemptsData?.attempts || []).some((a) => (a.pendingRetakeRequests || []).length > 0) && (
                    <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 space-y-2.5 shadow-xs">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#B7791F] flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4" />
                        Pending Trainer Attempt Requests
                      </p>
                      <div className="space-y-2">
                        {(attemptsData?.attempts || []).flatMap((at) =>
                          (at.pendingRetakeRequests || []).map((rq) => (
                            <div
                              key={rq._id}
                              className="bg-white border border-amber-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                            >
                              <div>
                                <span className="font-bold text-[#2F2D7D]">
                                  {at.userId?.fullName || 'Trainer'}
                                </span>
                                {at.userId?.email && (
                                  <span className="text-[#667085] font-medium">
                                    {' '}({at.userId.email})
                                  </span>
                                )}{' '}
                                <span className="text-[#667085]">
                                  requested <strong>Attempt {rq.attemptNumber}</strong> for{' '}
                                  {at.assessmentId?.title} → {at.subjectId?.name || 'General'} (Round{' '}
                                  {rq.roundNumber})
                                </span>
                              </div>
                              {['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                                <button
                                  type="button"
                                  onClick={() => handleApproveRetakeRequest(rq._id, rq.attemptNumber)}
                                  className="px-3.5 py-1.5 rounded-lg bg-[#0F8A63] text-white font-bold hover:bg-[#0c7453] cursor-pointer"
                                >
                                  Approve Attempt {rq.attemptNumber}
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                {/* Level 3: Subjects inside Selected Candidate + Assessment */}
                {activeUserEntry && activeAsmtEntry ? (
                  <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-4 shadow-xs">
                    <div>
                      <button
                        type="button"
                        onClick={() => setAttemptAsmtId(null)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#667085] hover:text-[#2F2D7D] cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Assessments
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="text-[11px] font-bold uppercase text-[#667085] border-b border-[#E3E7EF] bg-[#F8F9FD]">
                          <tr>
                            <th className="py-3 px-3">Subject</th>
                            <th className="py-3 px-3 text-center">Round 1</th>
                            <th className="py-3 px-3 text-center">Round 2</th>
                            {attemptsRoleTab !== 'trainer' && (
                              <th className="py-3 px-3 text-center">Round 3</th>
                            )}
                            <th className="py-3 px-3 text-center">Strike</th>
                            <th className="py-3 px-3 text-center">Resets</th>
                            <th className="py-3 px-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3E7EF]">
                          {activeAsmtEntry.subjects.map((at) => {
                            const r2Attempt = (at.activeAttempts || []).find((aa) => aa.roundNumber === 2);
                            const visibleRounds = attemptsRoleTab === 'trainer' ? [1, 2] : [1, 2, 3];
                            return (
                            <tr key={at.key} className="hover:bg-[#F8F9FD]/70">
                              <td className="py-3 px-3 font-bold text-[#2F2D7D]">
                                {at.subjectId?.name || 'General'}
                              </td>
                              {visibleRounds.map((rNum) => {
                                const rd = at.roundDetails?.[`round${rNum}`];
                                const st = rd?.status || 'NOT_STARTED';
                                const roundAttempt = (at.activeAttempts || []).find(
                                  (aa) => (aa.roundNumber || 1) === rNum
                                );
                                const pendingReq = (at.pendingRetakeRequests || []).find(
                                  (rq) => rq.roundNumber === rNum
                                );
                                return (
                                  <td key={rNum} className="py-3 px-3 text-center">
                                    <div className="inline-flex flex-col items-center gap-1">
                                      <span className="font-bold text-xs text-[#2F2D7D]">
                                        {rd ? `${rd.score}/${rd.maxMarks}` : '0/0'}
                                      </span>
                                      <span className="text-[10px] text-[#667085]">
                                        {st === 'SUBMITTED'
                                          ? 'Awaiting Review'
                                          : rd
                                          ? `${rd.correctCount}/${rd.totalQuestions} Qs`
                                          : '0/0 Qs'}
                                      </span>
                                      {attemptsRoleTab === 'trainer' && (
                                        <span className="text-[10px] font-semibold text-[#2F2D7D] bg-[#2F2D7D]/5 border border-[#2F2D7D]/15 px-1.5 py-0.5 rounded-full">
                                          Attempt {rd?.attemptsCount ?? 0}/3
                                        </span>
                                      )}
                                      <span
                                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                          st === 'CLEARED'
                                            ? 'bg-emerald-50 text-[#0F8A63]'
                                            : st === 'DISQUALIFIED' || st === 'NOT_CLEARED'
                                            ? 'bg-red-50 text-[#C62828]'
                                            : st === 'SUBMITTED'
                                            ? 'bg-amber-50 text-[#B7791F]'
                                            : 'bg-slate-100 text-[#667085]'
                                        }`}
                                      >
                                        {st === 'NOT_STARTED' ? 'Not Taken' : st}
                                      </span>
                                      {pendingReq &&
                                        ['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleApproveRetakeRequest(pendingReq._id, pendingReq.attemptNumber)
                                            }
                                            className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-300 text-[10px] font-bold text-[#0F8A63] hover:bg-emerald-100 cursor-pointer"
                                          >
                                            Approve Attempt {pendingReq.attemptNumber}
                                          </button>
                                        )}
                                      {roundAttempt &&
                                        ['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                                          <button
                                            type="button"
                                            onClick={() => handleResetSingleRound(roundAttempt._id, rNum)}
                                            className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-[10px] font-bold text-[#B7791F] hover:bg-amber-100 cursor-pointer"
                                          >
                                            <RefreshCw className="w-2.5 h-2.5" /> Reset R{rNum}
                                          </button>
                                        )}
                                    </div>
                                  </td>
                                );
                              })}
                              <td className="py-3 px-3 text-center">
                                <span
                                  className={`inline-flex items-center justify-center min-w-[24px] px-2 py-0.5 rounded-full text-xs font-bold ${
                                    at.strikeCount > 0
                                      ? 'bg-red-50 text-[#C62828] border border-red-200'
                                      : 'bg-slate-100 text-[#667085]'
                                  }`}
                                >
                                  {at.strikeCount ?? 0}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span className="inline-flex items-center justify-center min-w-[24px] px-2 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-[#B7791F] border border-amber-200">
                                  {at.resetCount ?? 0}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                  {r2Attempt && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRound2ReviewSubject(at);
                                        setSelectedAttemptId(r2Attempt._id);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2F2D7D] text-white text-xs font-semibold hover:bg-[#242263] cursor-pointer"
                                    >
                                      <FileText className="w-3.5 h-3.5" /> View Round 2 Answers
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setViewSubjectAttempt(at);
                                      setSelectedAttemptId(at.latestAttemptId || null);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E3E7EF] text-xs font-semibold text-[#2F2D7D] hover:bg-[#2F2D7D]/5 cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" /> View
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleBlockAttempt(at)}
                                    disabled={!at.latestAttemptId}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-[#C62828] hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                                  >
                                    <Ban className="w-3.5 h-3.5" /> Block
                                  </button>
                                </div>
                              </td>
                            </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : activeUserEntry ? (
                  /* Level 2: Assessments inside Selected Candidate */
                  <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-4 shadow-xs">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setAttemptUserId(null);
                          setAttemptAsmtId(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#667085] hover:text-[#2F2D7D] mb-1 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Candidates
                      </button>
                      <h2 className="text-base font-bold text-[#2F2D7D]">
                        {activeUserEntry.user.fullName} — Assessments ({activeUserEntry.assessments.size})
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {Array.from(activeUserEntry.assessments.values()).map((aEntry) => {
                        const totalResets = aEntry.subjects.reduce((s, x) => s + (x.resetCount || 0), 0);
                        const allCleared =
                          aEntry.subjects.length > 0 &&
                          aEntry.subjects.every((x) => x.status === 'CLEARED');
                        return (
                          <div
                            key={aEntry.assessment._id}
                            onClick={() => setAttemptAsmtId(aEntry.assessment._id)}
                            className="p-5 rounded-2xl border border-[#E3E7EF] bg-[#F8F9FD]/60 hover:bg-white hover:border-[#2F2D7D] hover:shadow-sm transition-all cursor-pointer flex items-center justify-between gap-4"
                          >
                            <div>
                              <p className="font-bold text-[#2F2D7D]">{aEntry.assessment.title}</p>
                              <p className="text-xs text-[#667085] mt-1">
                                {aEntry.subjects.length} subject(s) • {totalResets} reset(s)
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <StatusBadge status={allCleared ? 'CLEARED' : 'IN_PROGRESS'} />
                              <ChevronRight className="w-5 h-5 text-[#2F2D7D]" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* Level 1: Candidates List */
                  <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-4 shadow-xs">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-base font-bold text-[#2F2D7D]">
                        Candidate Attempts — Click a candidate to view assessments &amp; history
                      </h3>
                    </div>
                    {userList.length === 0 ? (
                      <p className="py-10 text-center text-xs text-[#667085]">No attempts recorded yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="text-[11px] font-bold uppercase text-[#667085] border-b border-[#E3E7EF] bg-[#F8F9FD]">
                            <tr>
                              <th className="py-3 px-3">Candidate Name</th>
                              <th className="py-3 px-3">Phone Number</th>
                              <th className="py-3 px-3 text-center">Assessments</th>
                              <th className="py-3 px-3 text-center">Strikes</th>
                              <th className="py-3 px-3 text-center">Total Resets</th>
                              <th className="py-3 px-3 text-right">Open</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E3E7EF]">
                            {userList.map((uEntry) => (
                              <tr
                                key={uEntry.user._id}
                                onClick={() => setAttemptUserId(uEntry.user._id)}
                                className="hover:bg-[#F8F9FD] cursor-pointer transition-colors"
                              >
                                <td className="py-3 px-3">
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-[#2F2D7D] text-white text-xs font-bold flex items-center justify-center shrink-0">
                                      {(uEntry.user.fullName || 'C').charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                      <p className="font-semibold text-[#273247]">{uEntry.user.fullName}</p>
                                      <p className="text-xs text-[#667085]">{uEntry.user.email}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-xs font-medium text-[#273247]">
                                  {uEntry.phone || '—'}
                                </td>
                                <td className="py-3 px-3 text-center font-semibold text-[#2F2D7D]">
                                  {uEntry.assessments.size}
                                </td>
                                <td className="py-3 px-3 text-center font-semibold text-[#C62828]">
                                  {uEntry.totalStrikes}
                                </td>
                                <td className="py-3 px-3 text-center">
                                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-[#B7791F] border border-amber-200">
                                    {uEntry.totalResets}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-right">
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2F2D7D]">
                                    View <ChevronRight className="w-4 h-4" />
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* View Subject History, Active Rounds & Reset History Modal */}
                {viewSubjectAttempt && (
                  <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
                      <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                        <div>
                          <h3 className="text-base font-bold text-[#2F2D7D]">
                            Attempt &amp; Strike Violation Details
                          </h3>
                          <p className="text-xs text-[#667085]">
                            {viewSubjectAttempt.userId?.fullName} • {viewSubjectAttempt.assessmentId?.title} →{' '}
                            {viewSubjectAttempt.subjectId?.name || 'General'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setViewSubjectAttempt(null);
                            setSelectedAttemptId(null);
                          }}
                          className="p-1 text-[#667085] hover:text-[#273247] cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div
                        className={`grid ${
                          viewSubjectAttempt.userId?.role === 'trainer' ? 'grid-cols-2' : 'grid-cols-3'
                        } gap-3 text-xs`}
                      >
                        {(viewSubjectAttempt.userId?.role === 'trainer' ? [1, 2] : [1, 2, 3]).map((rNum) => {
                          const rd = viewSubjectAttempt.roundDetails?.[`round${rNum}`];
                          const roundAttempt = (viewSubjectAttempt.activeAttempts || []).find(
                            (aa) => (aa.roundNumber || 1) === rNum
                          );
                          return (
                            <div
                              key={rNum}
                              className="p-3 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <p className="font-bold text-[#2F2D7D]">Round {rNum}</p>
                                {roundAttempt &&
                                  ['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) && (
                                    <button
                                      type="button"
                                      onClick={() => handleResetSingleRound(roundAttempt._id, rNum)}
                                      className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-[#B7791F] text-[10px] font-bold hover:bg-amber-200 cursor-pointer"
                                    >
                                      Reset R{rNum}
                                    </button>
                                  )}
                              </div>
                              <p className="text-[#273247] font-semibold">
                                Score: {rd?.score ?? 0}/{rd?.maxMarks ?? 0}
                              </p>
                              <p className="text-[#667085]">
                                {rd?.correctCount ?? 0}/{rd?.totalQuestions ?? 0} Qs
                                {viewSubjectAttempt.userId?.role === 'trainer' && (
                                  <span className="ml-2 font-semibold text-[#2F2D7D]">
                                    • Attempt {rd?.attemptsCount ?? 0}/3
                                  </span>
                                )}
                              </p>
                              <StatusBadge status={rd?.status || 'NOT_STARTED'} />
                              {viewSubjectAttempt.userId?.role === 'student' &&
                                roundAttempt &&
                                ['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) &&
                                rd?.status === 'SUBMITTED' && (
                                  <div className="flex items-center gap-1 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => handleApproveRound(roundAttempt._id, 'CLEARED')}
                                      className="flex-1 px-2 py-1 rounded-md bg-[#0F8A63] text-white text-[10px] font-bold hover:bg-[#0c7453] cursor-pointer"
                                    >
                                      Cleared
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleApproveRound(roundAttempt._id, 'NOT_CLEARED')}
                                      className="flex-1 px-2 py-1 rounded-md bg-red-50 border border-red-200 text-[#C62828] text-[10px] font-bold hover:bg-red-100 cursor-pointer"
                                    >
                                      Not Cleared
                                    </button>
                                  </div>
                                )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Strike & Violation Reasons (Round-Wise) */}
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase text-[#C62828]">
                            Strike &amp; Violation Reasons
                          </p>
                          {(viewSubjectAttempt.activeAttempts || []).length > 0 && (
                            <div className="flex items-center gap-1.5">
                              {[...(viewSubjectAttempt.activeAttempts || [])]
                                .sort((a, b) => (a.roundNumber || 1) - (b.roundNumber || 1))
                                .map((aa) => (
                                  <button
                                    key={aa._id}
                                    type="button"
                                    onClick={() => setSelectedAttemptId(aa._id)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                                      selectedAttemptId === aa._id
                                        ? 'bg-[#2F2D7D] text-white border-[#2F2D7D]'
                                        : 'bg-[#F8F9FD] text-[#273247] border-[#E3E7EF]'
                                    }`}
                                  >
                                    Round {aa.roundNumber || 1} ({Math.min(3, aa.strikeCount || 0)}/3)
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                        {!selectedAttemptId ? (
                          <p className="text-xs text-[#667085]">No active attempt currently.</p>
                        ) : (attemptEventsData?.events || []).length === 0 ? (
                          <p className="text-xs text-[#667085]">No proctoring violations recorded.</p>
                        ) : (
                          (attemptEventsData?.events || []).map((ev, idx) => {
                            const reasonLabels = {
                              COPY_PASTE: 'Copy / Paste Attempt',
                              CLIPBOARD_ATTEMPT: 'Copy / Paste Attempt',
                              PRINT_SCREEN: 'Screenshot Attempt',
                              SCREENSHOT_ATTEMPT: 'Screenshot Attempt',
                              CONTEXT_MENU: 'Right-Click Blocked',
                              CAMERA_LOST: 'Webcam Off / Camera Lost',
                              HEAD_TURN_LEFT: 'Turned Left',
                              HEAD_TURN_RIGHT: 'Turned Right',
                              LOOKING_AWAY: 'Turned Left or Right',
                              GAZE_AWAY:
                                ev.metadata?.offsetRatio > 0
                                  ? 'Turned Left'
                                  : ev.metadata?.offsetRatio < 0
                                  ? 'Turned Right'
                                  : 'Turned Left or Right',
                              FACE_ABSENT: 'Face Not Found',
                              MULTIPLE_FACES: 'Multiple Faces Detected',
                              PHONE_DETECTED: 'Phone Detection',
                              FULLSCREEN_EXIT: 'Exited Fullscreen',
                              WINDOW_BLUR: 'Window Focus Lost',
                              TAB_SWITCH: 'Tab Switch',
                              DEVTOOLS_OPEN: 'Developer Tools Opened',
                            };
                            const actionLabels = {
                              WARNING_ISSUED: 'Warning Issued',
                              DISQUALIFIED: 'Disqualified',
                              LOGGED: 'Logged',
                            };
                            const readable =
                              reasonLabels[ev.eventType] ||
                              String(ev.eventType || '').replace(/_/g, ' ');
                            const readableAction =
                              actionLabels[ev.action] ||
                              String(ev.action || '').replace(/_/g, ' ');
                            return (
                              <div
                                key={ev._id}
                                className="p-3 rounded-xl bg-red-50/50 border border-red-200 flex items-center justify-between text-xs"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2 py-0.5 rounded-full bg-red-100 text-[#C62828] font-bold">
                                    Strike #{ev.strikeNumber || idx + 1}
                                  </span>
                                  <span className="font-bold text-[#273247]">{readable}</span>
                                  <span className="text-[#667085]">• {readableAction}</span>
                                </div>
                                <span className="text-[#667085] shrink-0">
                                  {new Date(ev.occurredAt).toLocaleString()}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Dedicated Round 2 Answers & Evaluation Modal */}
                {round2ReviewSubject && (
                  <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
                      <div className="flex items-center justify-between border-b border-[#E3E7EF] pb-3">
                        <div>
                          <h3 className="text-base font-bold text-[#2F2D7D]">
                            Round 2 – Subjective Answers &amp; Evaluation
                          </h3>
                          <p className="text-xs text-[#667085]">
                            {round2ReviewSubject.userId?.fullName} • {round2ReviewSubject.assessmentId?.title} →{' '}
                            {round2ReviewSubject.subjectId?.name || 'General'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setRound2ReviewSubject(null);
                            setSelectedAttemptId(null);
                          }}
                          className="p-1 text-[#667085] hover:text-[#273247] cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF]">
                        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#2F2D7D]">
                          <span>
                            Total Score:{' '}
                            <span className="text-[#2F2D7D] text-sm">
                              {attemptEventsData?.attempt?.score ?? 0} /{' '}
                              {attemptEventsData?.attempt?.maxScore ?? 0}
                            </span>
                          </span>
                          <span>•</span>
                          <span>
                            Correct Answers:{' '}
                            <span className="text-[#0F8A63] text-sm">
                              {(attemptEventsData?.questionsWithAnswers || []).filter(
                                (it) => it.adminVerdict === 'CORRECT'
                              ).length}{' '}
                              / {(attemptEventsData?.questionsWithAnswers || []).length}
                            </span>
                          </span>
                          <StatusBadge status={attemptEventsData?.attempt?.status || 'SUBMITTED'} />
                        </div>

                        {['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) &&
                          selectedAttemptId &&
                          !['CLEARED', 'NOT_CLEARED', 'DISQUALIFIED'].includes(
                            attemptEventsData?.attempt?.status
                          ) && (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleApproveRound(selectedAttemptId, 'CLEARED')}
                                className="px-3.5 py-1.5 rounded-lg bg-[#0F8A63] text-white text-xs font-bold hover:bg-[#0c7453] cursor-pointer"
                              >
                                Cleared
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApproveRound(selectedAttemptId, 'NOT_CLEARED')}
                                className="px-3.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-[#C62828] text-xs font-bold hover:bg-red-100 cursor-pointer"
                              >
                                Not Cleared
                              </button>
                            </div>
                          )}
                      </div>

                      {(attemptEventsData?.questionsWithAnswers || []).length === 0 ? (
                        <p className="text-xs text-[#667085] py-6 text-center">
                          Loading Round 2 questions &amp; answers...
                        </p>
                      ) : (
                        <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                          {(attemptEventsData?.questionsWithAnswers || []).map((item, idx) => {
                            const q = item.question;
                            const maxM = q?.marks || 1;
                            const awarded = Number(item.marksAwarded) || 0;
                            const verdict = item.adminVerdict || 'PENDING';
                            return (
                              <div
                                key={q._id}
                                className="p-4 rounded-xl bg-[#F8F9FD] border border-[#E3E7EF] space-y-2 text-xs"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="font-bold text-[#273247] text-sm">
                                        Q{idx + 1}. {q.prompt}
                                      </p>
                                      {q.questionSubType && (
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            q.questionSubType === 'CODING'
                                              ? 'bg-[#2F2D7D]/10 text-[#2F2D7D] border border-[#2F2D7D]/20'
                                              : q.questionSubType === 'SCENARIO'
                                              ? 'bg-amber-50 text-[#B7791F] border border-amber-200'
                                              : 'bg-slate-100 text-[#273247] border border-[#E3E7EF]'
                                          }`}
                                        >
                                          {q.questionSubType === 'CODING'
                                            ? 'Coding'
                                            : q.questionSubType === 'SCENARIO'
                                            ? 'Scenario'
                                            : 'Normal'}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[#273247] whitespace-pre-wrap bg-white p-2.5 rounded-lg border border-[#E3E7EF]">
                                      <strong className="text-[#2F2D7D]">
                                        {round2ReviewSubject?.userId?.role === 'trainer'
                                          ? 'Trainer Answer:'
                                          : 'Student Answer:'}
                                      </strong>{' '}
                                      {typeof item.answer === 'string'
                                        ? item.answer || '(Not answered)'
                                        : item.answer
                                        ? JSON.stringify(item.answer)
                                        : '(Not answered)'}
                                    </div>
                                    {round2ReviewSubject?.userId?.role !== 'trainer' && q.subjectiveGuideline && (
                                      <p className="text-[11px] text-[#667085]">
                                        <strong>Expected Answer / Guideline:</strong> {q.subjectiveGuideline}
                                      </p>
                                    )}
                                    {round2ReviewSubject?.userId?.role !== 'trainer' && q.keywords?.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                        <span className="text-[11px] font-semibold text-[#667085]">Keywords:</span>
                                        {q.keywords.map((kw) => {
                                          const matched = (item.matchedKeywords || []).includes(kw);
                                          return (
                                            <span
                                              key={kw}
                                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                matched
                                                  ? 'bg-emerald-50 text-[#0F8A63] border border-emerald-200'
                                                  : 'bg-slate-100 text-[#667085] border border-[#E3E7EF]'
                                              }`}
                                            >
                                              {kw} {matched ? '✓' : ''}
                                            </span>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                                    <span className="font-bold text-[#2F2D7D]">
                                      {awarded}/{maxM} Marks
                                    </span>
                                    {['CLEARED', 'NOT_CLEARED', 'DISQUALIFIED'].includes(
                                      attemptEventsData?.attempt?.status
                                    ) ? (
                                      <span
                                        className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${
                                          awarded > 0
                                            ? 'bg-emerald-50 border-emerald-200 text-[#0F8A63]'
                                            : 'bg-red-50 border-red-200 text-[#C62828]'
                                        }`}
                                      >
                                        {awarded > 0 ? `${awarded} Marks` : '0 Marks'}
                                      </span>
                                    ) : ['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(user?.adminLevel) ? (
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="number"
                                          min={0}
                                          max={maxM}
                                          step="0.5"
                                          value={
                                            gradeScoreInputs[q._id] !== undefined
                                              ? gradeScoreInputs[q._id]
                                              : awarded
                                          }
                                          onChange={(e) =>
                                            setGradeScoreInputs((prev) => ({
                                              ...prev,
                                              [q._id]: e.target.value,
                                            }))
                                          }
                                          className="w-16 px-2 py-1 rounded-md border border-[#E3E7EF] bg-white text-xs font-bold text-[#273247] focus:outline-none focus:border-[#2F2D7D]"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const val =
                                              gradeScoreInputs[q._id] !== undefined
                                                ? gradeScoreInputs[q._id]
                                                : awarded;
                                            handleGradeQuestion(selectedAttemptId, q._id, {
                                              marksAwarded: Number(val),
                                            });
                                          }}
                                          className="px-2.5 py-1 rounded-md bg-[#2F2D7D] text-white text-[11px] font-bold hover:opacity-90 cursor-pointer"
                                        >
                                          Save
                                        </button>
                                      </div>
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {tab === 'audit' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                    Security &amp; Compliance
                  </p>
                  <h2 className="text-xl font-extrabold text-[#273247] mt-0.5">
                    Admin Security &amp; Audit Logs
                  </h2>
                </div>
                <div className="flex items-center gap-3 self-start sm:self-auto">
                  <span className="px-3.5 py-1.5 rounded-full bg-[#2F2D7D]/10 text-[#2F2D7D] text-xs font-bold">
                    {(auditData?.logs || []).length} Entries
                  </span>
                  {user?.adminLevel === 'SUPER_ADMIN' && (auditData?.logs || []).length > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteAllAuditLogs}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-[#C62828] hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete All
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-4 shadow-xs">
                {(auditData?.logs || []).length === 0 ? (
                  <p className="text-sm text-[#667085] py-8 text-center">No audit logs found.</p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {(auditData?.logs || []).map((log) => (
                      <div
                        key={log._id}
                        className="p-3.5 rounded-xl border border-[#E3E7EF] bg-[#F8F9FD]/60 hover:bg-white flex items-center justify-between gap-4 transition-colors"
                      >
                        <div className="min-w-0 flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#2F2D7D]/10 text-[#2F2D7D] font-bold">
                            {String(log.action || '').replace(/_/g, ' ')}
                          </span>
                          <span className="text-[#273247] font-semibold">
                            {log.targetType}: <span className="text-[#2F2D7D]">{log.targetLabel || log.targetId}</span>
                          </span>
                          {log.actorId && (
                            <span className="text-[#667085] font-medium">
                              • By {log.actorId.fullName ? `${log.actorId.fullName} (${log.actorId.email})` : log.actorId.email}
                            </span>
                          )}
                          {log.reason && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[#B7791F] font-medium">
                              Reason: {log.reason}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[#667085]">
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                          {user?.adminLevel === 'SUPER_ADMIN' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAuditLog(log._id)}
                              className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-[#C62828] hover:bg-red-100 cursor-pointer"
                              title="Delete log"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'settings' && (() => {
            const getFlagVal = (key, fallback) => {
              if (settingOverrides[key] !== undefined) return settingOverrides[key];
              const found = (settingsData?.settings || []).find((s) => s.key === key);
              return found !== undefined ? found.value : fallback;
            };
            const warningThresh = getFlagVal('warningThreshold', 3);
            const graceSec = getFlagVal('gracePeriodSeconds', 60);
            const retentionDays = getFlagVal('auditRetentionDays', 90);
            const trainerApproval = Boolean(getFlagVal('requireTrainerApproval', false));

            return (
              <div className="space-y-6">
                <div className="bg-white border border-[#E3E7EF] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                      Portal Governance
                    </p>
                    <h2 className="text-xl font-extrabold text-[#273247] mt-0.5">
                      Settings, Proctoring Policies &amp; Security
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#2F2D7D]/10 text-[#2F2D7D] text-xs font-bold self-start sm:self-auto">
                    <Settings className="w-4 h-4" /> System Active
                  </span>
                </div>

                {/* System Feature Flags & Proctoring Thresholds */}
                <div className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-5 shadow-xs">
                  <div>
                    <h2 className="text-base font-bold text-[#2F2D7D]">
                      Proctoring &amp; System Configuration
                    </h2>
                    <p className="text-xs text-[#667085] mt-0.5">
                      Configure warning thresholds, webcam setup grace period, and portal rules
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-[#E3E7EF] bg-[#F8F9FD] flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#273247]">Max Warnings (Strikes)</p>
                        <p className="text-xs text-[#667085]">Disqualify on next violation after threshold</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={warningThresh}
                          onChange={(e) =>
                            setSettingOverrides((p) => ({
                              ...p,
                              warningThreshold: Number(e.target.value),
                            }))
                          }
                          className="w-16 px-2.5 py-1.5 rounded-lg border border-[#E3E7EF] bg-white text-sm text-center"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSettingFlag('warningThreshold', warningThresh)}
                          className="px-3 py-1.5 rounded-lg bg-[#2F2D7D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-[#E3E7EF] bg-[#F8F9FD] flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#273247]">Webcam Setup Grace (sec)</p>
                        <p className="text-xs text-[#667085]">Yellow calibration window before monitoring</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={10}
                          max={300}
                          value={graceSec}
                          onChange={(e) =>
                            setSettingOverrides((p) => ({
                              ...p,
                              gracePeriodSeconds: Number(e.target.value),
                            }))
                          }
                          className="w-16 px-2.5 py-1.5 rounded-lg border border-[#E3E7EF] bg-white text-sm text-center"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSettingFlag('gracePeriodSeconds', graceSec)}
                          className="px-3 py-1.5 rounded-lg bg-[#2F2D7D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-[#E3E7EF] bg-[#F8F9FD] flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#273247]">Audit Log Retention (Days)</p>
                        <p className="text-xs text-[#667085]">Retention window for security &amp; proctoring logs</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={7}
                          max={365}
                          value={retentionDays}
                          onChange={(e) =>
                            setSettingOverrides((p) => ({
                              ...p,
                              auditRetentionDays: Number(e.target.value),
                            }))
                          }
                          className="w-16 px-2.5 py-1.5 rounded-lg border border-[#E3E7EF] bg-white text-sm text-center"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSettingFlag('auditRetentionDays', retentionDays)}
                          className="px-3 py-1.5 rounded-lg bg-[#2F2D7D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-[#E3E7EF] bg-[#F8F9FD] flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#273247]">Trainer Admin Approval</p>
                        <p className="text-xs text-[#667085]">Require approval if trainer self-registration enabled</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextVal = !trainerApproval;
                          setSettingOverrides((p) => ({ ...p, requireTrainerApproval: nextVal }));
                          handleSaveSettingFlag('requireTrainerApproval', nextVal);
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          trainerApproval
                            ? 'bg-[#0F8A63] text-white'
                            : 'bg-white border border-[#E3E7EF] text-[#667085]'
                        }`}
                      >
                        {trainerApproval ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Admin Change Password */}
                <form
                  onSubmit={handleChangePassword}
                  autoComplete="off"
                  className="bg-white border border-[#E3E7EF] rounded-2xl p-6 space-y-4 shadow-xs"
                >
                  <div>
                    <h2 className="text-base font-bold text-[#2F2D7D]">Change Admin Password</h2>
                    <p className="text-xs text-[#667085] mt-0.5">
                      Update your administrator login password
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#273247] mb-1.5">
                        Current Password *
                      </label>
                      <input
                        type="password"
                        required
                        autoComplete="new-password"
                        value={passwordForm.currentPassword}
                        onChange={(e) =>
                          setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                        }
                        placeholder="Enter current password"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#273247] mb-1.5">
                        New Password *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                        }
                        placeholder="Min 8 chars, letters & numbers"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#273247] mb-1.5">
                        Confirm Password *
                      </label>
                      <input
                        type="password"
                        required
                        autoComplete="new-password"
                        value={passwordForm.confirmPassword}
                        onChange={(e) =>
                          setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                        }
                        placeholder="Re-enter new password"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm"
                      />
                    </div>
                  </div>

                  <button type="submit" className="fiit-btn-primary px-5 py-2.5 text-sm cursor-pointer">
                    Update Password
                  </button>
                </form>
              </div>
            );
          })()}
        </main>
      </div>
    </div>
  );
}
