"use client";

import { useSession } from "next-auth/react";
import { Card } from "@/components/ui/index";
import { UserCircle } from "lucide-react";

export default function StudentProfilePage() {
  const { data: session } = useSession();
  const user = session?.user;
  if (!user) return null;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Hồ sơ cá nhân</h1>
        <p className="text-sm text-slate-500 mt-1">Thông tin tài khoản của bạn</p>
      </div>

      <Card title="Thông tin cá nhân">
        <div className="flex items-center gap-5 mb-6">
          {user.image ? (
            <img src={user.image} alt={user.name} className="w-16 h-16 rounded-2xl object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center text-white text-2xl font-bold">
              {user.name?.[0]?.toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="text-lg font-bold text-slate-900">{user.name}</h2>
            <p className="text-sm text-slate-500">{user.email}</p>
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium mt-1 inline-block">
              Đăng nhập qua Google
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-8 gap-y-4 text-sm">
          {[
            { label: "Mã số sinh viên", value: user.student_code || "—" },
            { label: "Email",           value: user.email },
            { label: "Khoa",            value: user.department || "—" },
            { label: "Vai trò",         value: "Sinh viên" },
          ].map((item) => (
            <div key={item.label}>
              <dt className="text-xs text-slate-400 font-medium mb-0.5">{item.label}</dt>
              <dd className="font-medium text-slate-800">{item.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <div className="flex items-start gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-500">
        <UserCircle className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
        <p>Thông tin cá nhân được quản lý bởi tài khoản Google của bạn. Để thay đổi tên hiển thị, hãy cập nhật trong Google Account.</p>
      </div>
    </div>
  );
}
