import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, CheckCircle2, Save, UserCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api.js';
import { useAuth } from '../../app/AuthContext.jsx';
import { FiitHeader } from '../../components/FiitHeader.jsx';
import { FiitFooter } from '../../components/FiitFooter.jsx';

const DEGREE_SPECIALIZATIONS = {
  'B.E / B.Tech': [
    'Computer Science & Engineering',
    'Information Technology',
    'Artificial Intelligence & Data Science',
    'Electronics & Communication',
    'Electrical & Electronics',
    'Mechanical Engineering',
    'Civil Engineering',
    'Other',
  ],
  'B.C.A': [
    'Computer Applications',
    'Software Development',
    'Cloud Computing & Cyber Security',
    'Data Science & Analytics',
    'Web & Mobile App Development',
    'Other',
  ],
  'B.Sc': [
    'Computer Science',
    'Information Technology',
    'Data Science',
    'Mathematics',
    'Electronics',
    'Physics',
    'Other',
  ],
  'B.Com': [
    'General',
    'Accounting & Finance',
    'Computer Applications',
    'Corporate Secretaryship',
    'Banking & Insurance',
    'Other',
  ],
  'B.A': ['English', 'Economics', 'Business Economics', 'Public Administration', 'Other'],
  'M.E / M.Tech': [
    'Computer Science & Engineering',
    'Software Engineering',
    'Data Science & AI',
    'VLSI & Embedded Systems',
    'Structural Engineering',
    'Other',
  ],
  'M.Sc': ['Computer Science', 'Information Technology', 'Data Science', 'Mathematics', 'Other'],
  'M.C.A': [
    'Computer Applications',
    'Full Stack Development',
    'Cloud & DevOps',
    'Artificial Intelligence',
    'Other',
  ],
  'M.B.A': [
    'Human Resources',
    'Finance',
    'Marketing',
    'Business Analytics',
    'Operations Management',
    'Other',
  ],
  Diploma: [
    'Computer Engineering',
    'Information Technology',
    'Electronics & Communication',
    'Mechanical Engineering',
    'Electrical Engineering',
    'Other',
  ],
  Other: ['General', 'Full Stack Development', 'Data Science & Analytics', 'Other'],
};

const DEGREE_OPTIONS = Object.keys(DEGREE_SPECIALIZATIONS);

const COURSE_COMPLETION_OPTIONS = ['25%', '50%', '75%', '90%', '100% (Completed)'];

export function ProfilePage() {
  const navigate = useNavigate();
  const { user, onboarding, refetchAuth } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => (await api.get('/profile')).data,
  });

  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: '',
    registrationNumber: '',
    batch: '',
    courseCompletion: '',
    college: '',
    location: '',
    passedOutYear: '',
    degree: '',
    specialization: '',
  });

  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) {
      const p = data.profile || {};
      setForm((prev) => ({
        ...prev,
        fullName: data.fullName || prev.fullName,
        phone: p.phone || '',
        registrationNumber: p.registrationNumber || '',
        batch: p.batch || '',
        courseCompletion: p.courseCompletion || '',
        college: p.college || '',
        location: p.location || '',
        passedOutYear: p.passedOutYear || '',
        degree: p.degree || '',
        specialization: p.specialization || '',
      }));
    }
  }, [data]);

  const allSpecializations = Array.from(new Set(Object.values(DEGREE_SPECIALIZATIONS).flat()));
  const availableSpecializations = form.degree
    ? DEGREE_SPECIALIZATIONS[form.degree] || allSpecializations
    : allSpecializations;

  const handleDegreeChange = (selectedDegree) => {
    const allowed = DEGREE_SPECIALIZATIONS[selectedDegree] || [];
    setForm((prev) => ({
      ...prev,
      degree: selectedDegree,
      specialization: allowed.includes(prev.specialization) ? prev.specialization : '',
    }));
  };

  const isTrainer = user?.role === 'trainer';

  const isValid =
    form.fullName.trim().length >= 2 &&
    /^\d{10}$/.test(form.phone.trim()) &&
    (isTrainer ||
      (form.registrationNumber.trim().length >= 2 &&
        form.batch.trim().length >= 1 &&
        form.courseCompletion.trim().length >= 1)) &&
    form.college.trim().length >= 2 &&
    form.location.trim().length >= 2 &&
    /^\d{4}$/.test(form.passedOutYear.trim()) &&
    form.degree.trim().length >= 2 &&
    form.specialization.trim().length >= 2;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      await api.put('/profile', form);
      await refetchAuth();
      setSavedMsg('Profile saved successfully');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save profile'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FD] flex flex-col">
      <FiitHeader />
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1 animate-fiit-enter">
        <button
          type="button"
          onClick={() => navigate(onboarding?.profileCompleted ? '/dashboard' : '/terms')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#667085] hover:text-[#2F2D7D] mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{onboarding?.profileCompleted ? 'Back to Dashboard' : 'Back to Instructions'}</span>
        </button>

        <div className="fiit-card overflow-hidden">
          <div className="bg-[#2F2D7D] px-6 py-5 text-white flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <UserCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold">Complete Your Profile</h1>
              <p className="text-xs text-white/80 mt-0.5">
                All fields are mandatory before accessing your assigned assessment.
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-sm text-[#C62828]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {savedMsg && (
              <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-sm text-[#0F8A63]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{savedMsg}</span>
              </div>
            )}

            {isLoading ? (
              <div className="py-10 text-center text-sm text-[#667085]">Loading profile...</div>
            ) : (
              <form onSubmit={handleSubmit} autoComplete="off" className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-[#273247] mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Enter your full name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#273247] mb-1.5">
                    Email ID (Read-only)
                  </label>
                  <input
                    type="email"
                    readOnly
                    disabled
                    value={user?.email || ''}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] bg-slate-100 text-[#667085] text-sm cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#273247] mb-1.5">
                    Phone Number (10 Digits) *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })}
                    placeholder="9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                  />
                </div>

                {!isTrainer && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-[#273247] mb-1.5">
                        Registration Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.registrationNumber}
                        onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                        placeholder="e.g. FIIT-2026-001"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#273247] mb-1.5">Batch *</label>
                      <input
                        type="text"
                        required
                        value={form.batch}
                        onChange={(e) => setForm({ ...form, batch: e.target.value })}
                        placeholder="e.g. Java Full Stack"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-[#273247] mb-1.5">
                        Course Completion *
                      </label>
                      <select
                        required
                        value={form.courseCompletion}
                        onChange={(e) => setForm({ ...form, courseCompletion: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                      >
                        <option value="">Select course completion</option>
                        {COURSE_COMPLETION_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-sm font-medium text-[#273247] mb-1.5">College Name *</label>
                  <input
                    type="text"
                    required
                    value={form.college}
                    onChange={(e) => setForm({ ...form, college: e.target.value })}
                    placeholder="Enter your college name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#273247] mb-1.5">Location *</label>
                  <input
                    type="text"
                    required
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="e.g. Chennai, Tamil Nadu"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#273247] mb-1.5">
                    Year of Passed Out *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={4}
                    value={form.passedOutYear}
                    onChange={(e) => setForm({ ...form, passedOutYear: e.target.value.replace(/\D/g, '') })}
                    placeholder="e.g. 2025"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#273247] mb-1.5">Degree *</label>
                  <select
                    required
                    value={form.degree}
                    onChange={(e) => handleDegreeChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                  >
                    <option value="">Select degree</option>
                    {DEGREE_OPTIONS.map((deg) => (
                      <option key={deg} value={deg}>
                        {deg}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-[#273247] mb-1.5">Specialization *</label>
                  <select
                    required
                    value={form.specialization}
                    onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2F2D7D]/20 focus:border-[#2F2D7D]"
                  >
                    <option value="">Select specialization</option>
                    {availableSpecializations.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 flex items-center justify-between pt-4 border-t border-[#E3E7EF]">
                  <button
                    type="button"
                    onClick={() => navigate(onboarding?.profileCompleted ? '/dashboard' : '/terms')}
                    className="px-5 py-2.5 rounded-xl border border-[#E3E7EF] text-sm font-semibold text-[#667085] hover:bg-[#F8F9FD] cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={!isValid || saving}
                    className="fiit-btn-primary px-6 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save Profile and Continue'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>
      <FiitFooter />
    </div>
  );
}
