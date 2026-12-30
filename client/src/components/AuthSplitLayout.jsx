import { ShieldCheck, CheckCircle2, MonitorCheck } from 'lucide-react';

export function AuthSplitLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col lg:flex-row overflow-hidden">
      {/* Left Brand Intro Panel (#2F2D7D) */}
      <div className="lg:w-1/2 bg-[#2F2D7D] text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        {/* Subtle decorative ambient circles */}
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute -bottom-28 -left-20 w-80 h-80 rounded-full bg-white/5 pointer-events-none" />

        <div className="space-y-8 relative z-10 animate-fiit-enter">
          <div className="inline-flex bg-white px-3.5 py-2 rounded-xl shadow-md">
            <img
              src="/branding/fiit-logo.jpg"
              alt="FIIT - Create Your Value"
              className="h-10 w-auto object-contain"
            />
          </div>

          <div className="space-y-3 max-w-lg">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold tracking-wide uppercase">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              FIIT Assessment &amp; Selection Portal
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight">
              Create Your Value with Verified Skill Assessments
            </h1>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed">
              Welcome to FIIT&apos;s official online evaluation platform. Complete your single-round proctored assessment in a secure, fair, and transparent environment.
            </p>
          </div>

          {/* Animated Assessment Workspace Illustration */}
          <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-6 max-w-lg animate-fiit-float shadow-xl">
            <svg
              viewBox="0 0 420 190"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-auto"
              role="img"
              aria-label="Online Assessment Illustration"
            >
              {/* Monitor / Laptop */}
              <rect x="45" y="20" width="240" height="135" rx="12" fill="#FFFFFF" fillOpacity="0.96" />
              <rect x="57" y="32" width="216" height="105" rx="6" fill="#F8F9FD" />
              <rect x="67" y="42" width="90" height="10" rx="4" fill="#2F2D7D" />
              <rect x="215" y="42" width="48" height="10" rx="4" fill="#2F2D7D" fillOpacity="0.2" />
              {/* MCQ Options */}
              <rect x="67" y="64" width="196" height="16" rx="5" fill="#FFFFFF" stroke="#E3E7EF" />
              <circle cx="78" cy="72" r="4" fill="#2F2D7D" />
              <rect x="88" y="69" width="110" height="6" rx="3" fill="#273247" fillOpacity="0.5" />

              <rect x="67" y="86" width="196" height="16" rx="5" fill="#2F2D7D" fillOpacity="0.08" stroke="#2F2D7D" />
              <circle cx="78" cy="94" r="4" fill="#0F8A63" />
              <rect x="88" y="91" width="130" height="6" rx="3" fill="#2F2D7D" />

              <rect x="67" y="108" width="196" height="16" rx="5" fill="#FFFFFF" stroke="#E3E7EF" />
              <circle cx="78" cy="116" r="4" stroke="#667085" strokeWidth="1.5" />
              <rect x="88" y="113" width="95" height="6" rx="3" fill="#273247" fillOpacity="0.35" />

              {/* Laptop base */}
              <path d="M25 158H305L318 172H12L25 158Z" fill="#FFFFFF" fillOpacity="0.88" />

              {/* Webcam Proctoring Card */}
              <rect x="298" y="34" width="96" height="96" rx="12" fill="#FFFFFF" />
              <circle cx="346" cy="70" r="18" fill="#2F2D7D" fillOpacity="0.12" />
              <circle cx="346" cy="66" r="7" fill="#2F2D7D" />
              <path d="M332 84C332 77.5 338 74 346 74C354 74 360 77.5 360 84" fill="#2F2D7D" />
              <rect x="314" y="102" width="64" height="14" rx="7" fill="#0F8A63" fillOpacity="0.15" />
              <circle cx="324" cy="109" r="3" fill="#0F8A63" />
              <rect x="331" y="107" width="38" height="4" rx="2" fill="#0F8A63" />
            </svg>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-white/85 relative z-10">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>Single-Attempt Proctored Evaluation</span>
          </div>
          <div className="flex items-center gap-2">
            <MonitorCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>AI Face &amp; Device Monitoring</span>
          </div>
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="lg:w-1/2 flex flex-col justify-center items-center px-6 py-10 sm:px-12 bg-[#F8F9FD]">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
