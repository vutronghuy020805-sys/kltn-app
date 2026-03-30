"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/sheets/client";
import { requireAdmin, requireDean, requireAuth } from "@/lib/permissions";
import { generateId, nowISO, writeAuditLog, ok, err, type ActionResult } from "@/lib/utils";
import type { SystemRole } from "@/types";

// ============================================================
// QUẢN LÝ TÀI KHOẢN (Admin)
// Lưu ý: Hệ thống dùng Google OAuth nên không có password.
// Admin chỉ cần tạo record với email Google của user.
// ============================================================

export async function createUserAction(data: {
  email: string;
  full_name: string;
  system_role: SystemRole;
  student_code?: string;
  phone?: string;
  department?: string;
  major?: string;
}): Promise<ActionResult<{ userId: string }>> {
  try {
    const admin = await requireAdmin();

    const existing = await db.users.findByEmail(data.email);
    if (existing) return err("Email này đã được đăng ký trong hệ thống");

    const userId = generateId();
    const now = nowISO();

    await db.users.create({
      id: userId,
      email: data.email,
      password_hash: "GOOGLE_AUTH", // Không dùng password — đăng nhập qua Google
      full_name: data.full_name,
      system_role: data.system_role,
      student_code: data.student_code ?? "",
      phone: data.phone ?? "",
      department: data.department ?? "",
      major: data.major ?? "",
      is_active: true,
      created_at: now,
      updated_at: now,
    });

    await writeAuditLog(admin.id, "CREATE_USER", "users", userId, {
      email: data.email,
      role: data.system_role,
    });

    revalidatePath("/admin/users");
    return ok({ userId }, "Tạo tài khoản thành công. User đăng nhập bằng Google với email này.");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

export async function updateUserAction(
  userId: string,
  data: {
    full_name?: string;
    phone?: string;
    department?: string;
    major?: string;
    system_role?: SystemRole;
  }
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await db.users.update(userId, { ...data, updated_at: nowISO() });
    await writeAuditLog(admin.id, "UPDATE_USER", "users", userId, data);
    revalidatePath("/admin/users");
    return ok(undefined, "Cập nhật tài khoản thành công");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

export async function toggleUserActiveAction(userId: string): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();

    const user = await db.users.findById(userId);
    if (!user) return err("Không tìm thấy tài khoản");
    if (userId === admin.id) return err("Không thể vô hiệu hóa tài khoản của chính mình");

    const newActive = user.is_active !== "true";
    await db.users.update(userId, { is_active: newActive, updated_at: nowISO() });
    await writeAuditLog(admin.id, newActive ? "ACTIVATE_USER" : "DEACTIVATE_USER", "users", userId);

    revalidatePath("/admin/users");
    return ok(undefined, newActive ? "Đã kích hoạt tài khoản" : "Đã vô hiệu hóa tài khoản");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

// ============================================================
// QUẢN LÝ QUOTA (Trưởng khoa + Admin)
// ============================================================

export async function updateQuotaAction(
  lecturerId: string,
  quota: number,
  academicYear: string,
  semester: string,
  batch: string
): Promise<ActionResult> {
  try {
    const user = await requireDean();

    const existing = await db.quotas.findByLecturer(lecturerId, academicYear, semester);
    if (existing) {
      await db.quotas.update(existing.id, { quota, updated_at: nowISO() });
    } else {
      await db.quotas.create({
        id: generateId(),
        lecturer_id: lecturerId,
        quota,
        current_count: 0,
        academic_year: academicYear,
        semester,
        batch,
        created_at: nowISO(),
        updated_at: nowISO(),
      });
    }

    await writeAuditLog(user.id, "UPDATE_QUOTA", "lecturer_quotas", lecturerId, { quota });
    revalidatePath("/dean/quotas");
    return ok(undefined, "Cập nhật hạn mức thành công");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

// ============================================================
// QUẢN LÝ HỌC KỲ (Admin)
// ============================================================

export async function createTermAction(data: {
  academic_year: string;
  semester: string;
  batch: string;
  is_active: boolean;
}): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const now = nowISO();

    if (data.is_active) {
      const allTerms = await db.terms.getAll();
      for (const term of allTerms) {
        if (term.is_active === "true") {
          await db.terms.update(term.id, { is_active: false, updated_at: now });
        }
      }
    }

    await db.terms.create({
      id: generateId(),
      ...data,
      created_at: now,
      updated_at: now,
    });

    await writeAuditLog(admin.id, "CREATE_TERM", "academic_terms", "new", data);
    revalidatePath("/admin/terms");
    return ok(undefined, "Tạo học kỳ thành công");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

export async function setActiveTermAction(termId: string): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const now = nowISO();

    const allTerms = await db.terms.getAll();
    for (const term of allTerms) {
      await db.terms.update(term.id, {
        is_active: term.id === termId,
        updated_at: now,
      });
    }

    await writeAuditLog(admin.id, "SET_ACTIVE_TERM", "academic_terms", termId);
    revalidatePath("/admin/terms");
    return ok(undefined, "Đã đặt học kỳ đang hoạt động");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}
