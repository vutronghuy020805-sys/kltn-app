"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useSession } from "next-auth/react";
import {
  LayoutDashboard, Users, BookOpen, ClipboardList, Star,
  LogOut, ChevronRight, UserCircle,
  GraduationCap, Award, FileText, BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SYSTEM_ROLE_LABELS } from "@/lib/constants";
import type { SystemRole } from "@/types";

interface NavItem { href: string; label: string; icon: React.ElementType }

const NAV_BY_ROLE: Record<SystemRole, NavItem[]> = {
  STUDENT: [
    { href: "/student/dashboard",       label: "Tổng quan",       icon: LayoutDashboard },
    { href: "/student/topics",          label: "Đề tài của tôi",  icon: BookOpen },
    { href: "/student/topics/register", label: "Đăng ký đề tài",  icon: ClipboardList },
    { href: "/student/profile",         label: "Hồ sơ cá nhân",   icon: UserCircle },
  ],
  LECTURER: [
    { href: "/supervisor/dashboard", label: "Tổng quan (GVHD)",    icon: LayoutDashboard },
    { href: "/supervisor/students",  label: "Sinh viên hướng dẫn", icon: Users },
    { href: "/reviewer/dashboard",   label: "Phản biện của tôi",   icon: Star },
    { href: "/council/dashboard",    label: "Hội đồng của tôi",    icon: Award },
    { href: "/council/summary",      label: "Tổng hợp (Thư ký)",   icon: BarChart3 },
  ],
  DEAN: [
    { href: "/dean/dashboard",   label: "Tổng quan",      icon: LayoutDashboard },
    { href: "/dean/topics",      label: "Quản lý đề tài", icon: BookOpen },
    { href: "/dean/assignments", label: "Phân công GV",   icon: ClipboardList },
    { href: "/dean/quotas",      label: "Hạn mức GV",     icon: Users },
  ],
  ADMIN: [
    { href: "/admin/dashboard",  label: "Tổng quan",        icon: LayoutDashboard },
    { href: "/admin/users",      label: "Tài khoản",        icon: Users },
    { href: "/admin/terms",      label: "Học kỳ / Đợt",     icon: GraduationCap },
    { href: "/admin/audit-logs", label: "Nhật ký hệ thống", icon: FileText },
  ],
};

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  if (!session?.user) return null;
  const role = session.user.system_role;
  const navItems = NAV_BY_ROLE[role] ?? [];

  return (
    <aside className="w-64 min-h-screen bg-white border-r border-slate-200 flex flex-col fixed left-0 top-0 z-40">
      <div className="h-16 flex items-center px-6 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 leading-none">KLTN</p>
            <p className="text-[10px] text-slate-400 leading-none mt-0.5">Quản lý khóa luận</p>
          </div>
        </div>
      </div>
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{SYSTEM_ROLE_LABELS[role]}</p>
        <p className="text-sm font-medium text-slate-800 mt-0.5 truncate">{session.user.name}</p>
        <p className="text-xs text-slate-400 truncate">{session.user.email}</p>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href.split("/").length > 2 && pathname.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                isActive ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}>
              <Icon className={cn("w-4 h-4 shrink-0", isActive ? "text-blue-600" : "text-slate-400")} />
              <span className="truncate">{item.label}</span>
              {isActive && <ChevronRight className="w-3 h-3 ml-auto text-blue-400" />}
            </Link>
          );
        })}
      </nav>
      <div className="px-3 py-4 border-t border-slate-100">
        <button onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-all">
          <LogOut className="w-4 h-4" />
          Đăng xuất
        </button>
      </div>
    </aside>
  );
}
