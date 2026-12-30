import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, ShieldCheck, UserCircle, X, MapPin, Phone, Briefcase, Wrench, Mail } from 'lucide-react';
import { useAuth } from '../app/AuthContext.jsx';
import { api } from '../services/api.js';

export function FiitHeader({ title = 'Assessment & Selection Portal' }) {
  const { user, onboarding, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showTrainerPopover, setShowTrainerPopover] = useState(false);
  const [trainerProfile, setTrainerProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const popoverRef = useRef(null);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  useEffect(() => {
    if (!showTrainerPopover) return;
    const onDocClick = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setShowTrainerPopover(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [showTrainerPopover]);

  const handleToggleTrainerProfile = async () => {
    const next = !showTrainerPopover;
    setShowTrainerPopover(next);
    if (next && !trainerProfile && !loadingProfile) {
      setLoadingProfile(true);
      try {
        const res = await api.get('/profile');
        setTrainerProfile(res.data?.profile || null);
      } catch {
        // fallback to user object
      } finally {
        setLoadingProfile(false);
      }
    }
  };

  const isOnboarded = Boolean(
    onboarding?.termsAccepted && (user?.role === 'trainer' || onboarding?.profileCompleted)
  );

  return (
    <header className="bg-[#2F2D7D] text-white border-b border-white/15 sticky top-0 z-30 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            to={user?.role === 'admin' ? '/admin' : '/dashboard'}
            className="bg-white px-2.5 py-1 rounded-lg flex items-center shadow-xs"
          >
            <img src="/branding/fiit-logo.jpg" alt="FIIT - Create Your Value" className="h-8 w-auto object-contain" />
          </Link>
          <div className="hidden sm:block h-6 w-px bg-white/20" />
          <span className="hidden sm:inline text-sm font-semibold text-white tracking-wide">
            {title}
          </span>
        </div>

        {user && (
          <div className="flex items-center gap-2 sm:gap-3">
            {user.role === 'admin' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/15 text-white">
                <ShieldCheck className="w-3.5 h-3.5 text-white" />
                {user.adminLevel?.replace('_', ' ')}
              </span>
            )}

            {user.role !== 'admin' && isOnboarded && (
              <Link
                to="/dashboard"
                className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${
                  location.pathname === '/dashboard'
                    ? 'bg-white/20 text-white'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden md:inline">Dashboard</span>
              </Link>
            )}

            {user.role === 'trainer' ? (
              <div className="relative" ref={popoverRef}>
                <button
                  type="button"
                  onClick={handleToggleTrainerProfile}
                  className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    showTrainerPopover
                      ? 'bg-white/20 text-white'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <UserCircle className="w-4 h-4" />
                  <span className="hidden md:inline">{user.fullName}</span>
                </button>

                {showTrainerPopover && (
                  <div className="absolute right-0 mt-2 w-72 bg-white text-[#273247] rounded-2xl shadow-xl border border-[#E3E7EF] p-4 z-50 space-y-3">
                    <div className="flex items-start justify-between border-b border-[#E3E7EF] pb-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-[#2F2D7D] text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {(user.fullName || 'T').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#2F2D7D] truncate">{user.fullName}</p>
                          <span className="inline-block px-2 py-0.5 rounded-full bg-[#2F2D7D]/10 text-[#2F2D7D] text-[10px] font-bold uppercase">
                            Trainer
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowTrainerPopover(false)}
                        className="p-1 text-[#667085] hover:text-[#273247] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {loadingProfile ? (
                      <p className="text-xs text-[#667085] py-2">Loading profile...</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center gap-2 text-[#273247]">
                          <Mail className="w-3.5 h-3.5 text-[#2F2D7D] shrink-0" />
                          <span className="truncate">{user.email}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[#273247]">
                          <Briefcase className="w-3.5 h-3.5 text-[#2F2D7D] shrink-0" />
                          <span>{trainerProfile?.domain || user.domain || '—'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[#273247]">
                          <Phone className="w-3.5 h-3.5 text-[#2F2D7D] shrink-0" />
                          <span>{trainerProfile?.phone || '—'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[#273247]">
                          <MapPin className="w-3.5 h-3.5 text-[#2F2D7D] shrink-0" />
                          <span>{trainerProfile?.branch || trainerProfile?.location || '—'}</span>
                        </div>
                        <div className="flex items-start gap-2 text-[#273247]">
                          <Wrench className="w-3.5 h-3.5 text-[#2F2D7D] shrink-0 mt-0.5" />
                          <span>
                            {Array.isArray(trainerProfile?.skills) && trainerProfile.skills.length > 0
                              ? trainerProfile.skills.join(', ')
                              : '—'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : user.role !== 'admin' ? (
              <Link
                to="/profile"
                className={`inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${
                  location.pathname === '/profile'
                    ? 'bg-white/20 text-white'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <UserCircle className="w-4 h-4" />
                <span className="hidden md:inline">{user.fullName}</span>
              </Link>
            ) : null}

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg border border-white/20 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
