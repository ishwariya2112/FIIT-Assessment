import { Mail } from 'lucide-react';

export function FiitFooter() {
  return (
    <footer className="bg-[#2F2D7D] text-white border-t border-white/15 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/80">
        <div className="flex items-center gap-3">
          <div className="bg-white px-2 py-0.5 rounded-md flex items-center">
            <img
              src="/branding/fiit-logo.jpg"
              alt="FIIT - Create Your Value"
              className="h-6 w-auto object-contain"
            />
          </div>
          <span className="hidden sm:inline text-white/30">|</span>
          <span>© {new Date().getFullYear()} FIIT. All rights reserved.</span>
        </div>

        <div className="flex items-center gap-4 text-white/85">
          <span>FIIT Assessment &amp; Selection Portal</span>
          <span className="hidden sm:inline text-white/30">•</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-white">
            <Mail className="w-3.5 h-3.5" />
            Support: admin@fiit.co.in
          </span>
        </div>
      </div>
    </footer>
  );
}
