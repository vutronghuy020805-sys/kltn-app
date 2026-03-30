"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Select, Button } from "@/components/ui/index";
import { Input } from "@/components/ui/index";
import { toast } from "@/components/ui/index";
import { assignReviewerAction, assignCommitteeAction } from "@/app/actions/topic.actions";
import { UserCheck, Users } from "lucide-react";

interface LecturerOption { value: string; label: string }

// ─── Phân công GVPB ──────────────────────────────────────────
export function AssignReviewerForm({
  topicId,
  supervisorId,
  lecturers,
}: {
  topicId: string;
  supervisorId: string;
  lecturers: LecturerOption[];
}) {
  const router = useRouter();
  const [reviewerId, setReviewerId] = useState("");
  const [loading, setLoading] = useState(false);

  // Loại trừ GVHD khỏi danh sách GVPB
  const eligibleLecturers = lecturers.filter((l) => l.value !== supervisorId);

  async function handleAssign() {
    if (!reviewerId) { toast("Vui lòng chọn giảng viên phản biện", "error"); return; }
    setLoading(true);
    const result = await assignReviewerAction(topicId, reviewerId);
    setLoading(false);
    if (result.success) {
      toast("Đã phân công giảng viên phản biện!", "success");
      router.refresh();
    } else {
      toast(result.error, "error");
    }
  }

  return (
    <div className="flex items-end gap-3">
      <div className="flex-1">
        <Select
          label="Chọn Giảng viên phản biện"
          value={reviewerId}
          onChange={(e) => setReviewerId(e.target.value)}
          options={eligibleLecturers}
          placeholder="-- Chọn giảng viên --"
        />
      </div>
      <Button
        leftIcon={UserCheck}
        onClick={handleAssign}
        loading={loading}
        disabled={!reviewerId}
      >
        Phân công
      </Button>
    </div>
  );
}

// ─── Phân công Hội đồng ──────────────────────────────────────
export function AssignCommitteeForm({
  topicId,
  lecturers,
}: {
  topicId: string;
  lecturers: LecturerOption[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    committee_name: "",
    secretary_id: "",
    chair_id: "",
    member_1_id: "",
    member_2_id: "",
  });

  async function handleAssign() {
    if (!form.committee_name.trim()) { toast("Vui lòng nhập tên hội đồng", "error"); return; }
    if (!form.secretary_id) { toast("Vui lòng chọn thư ký", "error"); return; }

    setLoading(true);
    const result = await assignCommitteeAction(topicId, {
      committee_name: form.committee_name,
      secretary_id: form.secretary_id,
      chair_id: form.chair_id || undefined,
      member_1_id: form.member_1_id || undefined,
      member_2_id: form.member_2_id || undefined,
    });
    setLoading(false);

    if (result.success) {
      toast("Đã phân công hội đồng!", "success");
      router.refresh();
    } else {
      toast(result.error, "error");
    }
  }

  const f = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  return (
    <div className="space-y-3 bg-slate-50 rounded-lg p-4 border border-slate-200">
      <Input
        label="Tên hội đồng *"
        value={form.committee_name}
        onChange={f("committee_name")}
        placeholder="Ví dụ: Hội đồng KLTN - Đợt 1/2025"
      />
      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Thư ký hội đồng *"
          value={form.secretary_id}
          onChange={f("secretary_id")}
          options={lecturers}
          placeholder="-- Chọn thư ký --"
        />
        <Select
          label="Chủ tịch hội đồng"
          value={form.chair_id}
          onChange={f("chair_id")}
          options={lecturers}
          placeholder="-- Chọn chủ tịch --"
        />
        <Select
          label="Thành viên 1"
          value={form.member_1_id}
          onChange={f("member_1_id")}
          options={lecturers}
          placeholder="-- Chọn thành viên --"
        />
        <Select
          label="Thành viên 2"
          value={form.member_2_id}
          onChange={f("member_2_id")}
          options={lecturers}
          placeholder="-- Chọn thành viên --"
        />
      </div>
      <Button
        leftIcon={Users}
        onClick={handleAssign}
        loading={loading}
        className="w-full"
      >
        Thành lập hội đồng
      </Button>
    </div>
  );
}
