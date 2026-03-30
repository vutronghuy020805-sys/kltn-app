"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Select, Button, Input } from "@/components/ui/index";
import { toast } from "@/components/ui/index";
import { assignCommitteeAction } from "@/app/actions/topic.actions";
import { Users } from "lucide-react";

interface LecturerOption { value: string; label: string }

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
    if (!form.secretary_id) { toast("Vui lòng chọn thư ký hội đồng", "error"); return; }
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

  const f = (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) =>
      setForm({ ...form, [key]: e.target.value });

  return (
    <div className="space-y-3 bg-slate-50 rounded-lg p-4 border border-slate-200">
      <Input label="Tên hội đồng *" value={form.committee_name} onChange={f("committee_name")}
        placeholder="Ví dụ: Hội đồng KLTN - Đợt 1/2025" />
      <div className="grid grid-cols-2 gap-3">
        <Select label="Thư ký hội đồng *" value={form.secretary_id} onChange={f("secretary_id")}
          options={lecturers} placeholder="-- Chọn thư ký --" />
        <Select label="Chủ tịch hội đồng" value={form.chair_id} onChange={f("chair_id")}
          options={lecturers} placeholder="-- Chọn chủ tịch --" />
        <Select label="Thành viên 1" value={form.member_1_id} onChange={f("member_1_id")}
          options={lecturers} placeholder="-- Chọn thành viên --" />
        <Select label="Thành viên 2" value={form.member_2_id} onChange={f("member_2_id")}
          options={lecturers} placeholder="-- Chọn thành viên --" />
      </div>
      <Button leftIcon={Users} onClick={handleAssign} loading={loading} className="w-full">
        Thành lập hội đồng
      </Button>
    </div>
  );
}
