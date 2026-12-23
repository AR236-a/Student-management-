import {
  BookOpen,
  CalendarCheck,
  FileBarChart2,
  Globe,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Users,
  X,
} from 'lucide-react';
import type { AppSection, UserProfile } from '../types.ts';

interface SidebarProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  isPreviewMode: boolean;
  profile: UserProfile | null;
  onSignOut: () => void;
  onGoogleSignIn: () => void;
  counts: {
    students: number;
    courses: number;
  };
}

const NAV_ITEMS: Array<{ id: AppSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'courses', label: 'Courses', icon: BookOpen },
  { id: 'grades', label: 'Grades', icon: GraduationCap },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'portal', label: 'SRM Portal', icon: Globe },
];

export function Sidebar({
  activeSection,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  isPreviewMode,
  profile,
  onSignOut,
  onGoogleSignIn,
  counts,
}: SidebarProps) {
  const initials = isPreviewMode
    ? 'SP'
    : (profile?.displayName || 'SRM University')
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

  const content = (
    <div className="h-full flex flex-col bg-white border-t-2 border-t-[#B45309] border-r border-r-[#E2E5EB]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#EDF0F4]">
        <button
          type="button"
          onClick={() => {
            onNavigate('overview');
            onCloseMobile();
          }}
          className="inline-flex items-center gap-2 font-display text-base font-bold tracking-tight text-[#16324F] whitespace-nowrap cursor-pointer"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path d="M12 3L4 9v12h16V9l-8-6z" stroke="#16324F" strokeWidth="1.75" strokeLinejoin="round" />
            <path d="M9 21v-6a3 3 0 0 1 6 0v6" stroke="#B45309" strokeWidth="1.75" />
          </svg>
          SRM University
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const count =
            item.id === 'students'
              ? counts.students
              : item.id === 'courses'
              ? counts.courses
              : null;

          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#F2F5F9] text-[#16324F]'
                  : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-[#16324F]' : 'text-[#64748B]'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {count !== null && (
                <span className="font-mono text-xs tabular-nums text-[#64748B]">{count}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#EDF0F4] space-y-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-md bg-[#16324F] text-white text-xs font-semibold flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#0F172A] truncate">
              {isPreviewMode ? 'Sandbox Preview' : profile?.displayName || 'Registrar Staff'}
            </p>
            <p className="text-xs text-[#64748B] truncate">
              {isPreviewMode
                ? 'Local session only'
                : `${profile?.role === 'admin' ? 'Administrator' : 'Staff'} · ${profile?.email || ''}`}
            </p>
          </div>
        </div>

        {isPreviewMode ? (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="w-full px-3 py-2 text-xs font-medium text-white bg-[#16324F] rounded-md hover:bg-[#1E4266] transition-colors whitespace-nowrap cursor-pointer"
            >
              Sign in to save to cloud
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Exit preview
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] border border-[#E2E5EB] rounded-md hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign out
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-60 shrink-0 h-screen sticky top-0 no-print">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">{content}</aside>
        </div>
      )}
    </>
  );
}
