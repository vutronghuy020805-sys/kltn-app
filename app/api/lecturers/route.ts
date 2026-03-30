import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const [lecturers, activeTerm, allQuotas] = await Promise.all([
      db.users.filter({ system_role: "LECTURER" }),
      db.terms.getActive(),
      db.quotas.getAll(),
    ]);

    // FIX 1: So sánh is_active không phân biệt hoa/thường (TRUE / true / True)
    const activeOnly = lecturers.filter(
      (l) => l.is_active?.toString().toUpperCase() === "TRUE",
    );

    const withQuota = activeOnly.map((l) => {
      const quota = allQuotas.find(
        (q) =>
          q.lecturer_id === l.id &&
          q.academic_year === activeTerm?.academic_year &&
          q.semester === activeTerm?.semester,
      );

      // FIX 2: Nếu không có quota hoặc không có academic_term
      // thì vẫn hiển thị giảng viên (quota mặc định = 999 = không giới hạn)
      const quotaNum = quota ? Number(quota.quota) : 999;
      const countNum = quota ? Number(quota.current_count) : 0;

      return {
        id: l.id,
        full_name: l.full_name,
        email: l.email,
        department: l.department,
        quota: quotaNum,
        current_count: countNum,
        is_full: quotaNum !== 999 && countNum >= quotaNum,
      };
    });

    withQuota.sort((a, b) => {
      if (a.is_full && !b.is_full) return 1;
      if (!a.is_full && b.is_full) return -1;
      return a.full_name.localeCompare(b.full_name, "vi");
    });

    return NextResponse.json({ lecturers: withQuota });
  } catch (error) {
    console.error("Error fetching lecturers:", error);
    return NextResponse.json({ error: "Lỗi server" }, { status: 500 });
  }
}
