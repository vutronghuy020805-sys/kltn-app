"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, Button, Input, Select, Textarea } from "@/components/ui/index";
import { toast, ToastContainer } from "@/components/ui/index";
import { registerTopicAction } from "@/app/actions/topic.actions";
import { AlertCircle, Info } from "lucide-react";
import { useEffect } from "react";

interface Lecturer {
  id: string;
  full_name: string;
  email: string;
  current_count?: string;
  quota?: string;
}

export default function RegisterTopicPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [lecturers, setLecturers] = useState<Lecturer[]>([]);
  const [form, setForm] = useState({
    title: "",
    field: "",
    topic_type: "KLTN" as "KLTN" | "BCTT",
    supervisor_id: "",
    company_name: "",
    summary: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    // Fetch danh sách giảng viên có quota
    fetch("/api/lecturers")
      .then((r) => r.json())
      .then((data) => setLecturers(data.lecturers ?? []))
      .catch(() => {});
  }, []);

  function validate() {
    const errs: Record<string, string> = {};
    if (!form.title.trim()) errs.title = "Vui lòng nhập tên đề tài";
    if (form.title.length > 200) errs.title = "Tên đề tài tối đa 200 ký tự";
    if (!form.field.trim()) errs.field = "Vui lòng nhập lĩnh vực";
    if (!form.supervisor_id) errs.supervisor_id = "Vui lòng chọn giảng viên hướng dẫn";
    if (form.topic_type === "BCTT" && !form.company_name.trim()) {
      errs.company_name = "Vui lòng nhập tên công ty thực tập";
    }
    return errs;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    const result = await registerTopicAction(form);
    setLoading(false);

    if (result.success) {
      toast(result.message ?? "Đăng ký thành công!", "success");
      setTimeout(() => router.push(`/student/topics/${result.data?.topicId}`), 1500);
    } else {
      toast(result.error, "error");
    }
  }

  const topicTypeOptions = [
    { value: "KLTN", label: "Khóa luận tốt nghiệp (KLTN)" },
    { value: "BCTT", label: "Báo cáo thực tập (BCTT)" },
  ];

  const fieldOptions = [
    { value: "Công nghệ phần mềm", label: "Công nghệ phần mềm" },
    { value: "Trí tuệ nhân tạo", label: "Trí tuệ nhân tạo" },
    { value: "Hệ thống thông tin", label: "Hệ thống thông tin" },
    { value: "An toàn thông tin", label: "An toàn thông tin" },
    { value: "Mạng máy tính", label: "Mạng máy tính" },
    { value: "Khoa học dữ liệu", label: "Khoa học dữ liệu" },
    { value: "Khác", label: "Khác" },
  ];

  const lecturerOptions = lecturers.map((l) => ({
    value: l.id,
    label: `${l.full_name} ${l.quota ? `(${l.current_count ?? 0}/${l.quota} SV)` : ""}`,
  }));

  return (
    <>
      <ToastContainer />
      <div className="max-w-2xl">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-slate-900">Đăng ký đề tài</h1>
          <p className="text-sm text-slate-500 mt-1">
            Điền đầy đủ thông tin và chọn giảng viên hướng dẫn phù hợp
          </p>
        </div>

        {/* Info banner */}
        <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 mb-5 text-sm text-blue-700">
          <Info className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Lưu ý trước khi đăng ký</p>
            <ul className="mt-1 space-y-0.5 text-blue-600 text-xs list-disc list-inside">
              <li>Mỗi sinh viên chỉ được có một đề tài đang hoạt động</li>
              <li>Sau khi gửi, GVHD sẽ xem xét và xác nhận hướng dẫn</li>
              <li>Nếu GVHD từ chối, bạn có thể chọn lại giảng viên khác</li>
            </ul>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <Card title="Thông tin đề tài">
            <div className="space-y-4">
              <Select
                label="Loại đề tài *"
                value={form.topic_type}
                onChange={(e) => setForm({ ...form, topic_type: e.target.value as "KLTN" | "BCTT" })}
                options={topicTypeOptions}
                error={errors.topic_type}
              />

              <Input
                label="Tên đề tài *"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ví dụ: Xây dựng hệ thống quản lý sinh viên..."
                error={errors.title}
                hint={`${form.title.length}/200 ký tự`}
              />

              <Select
                label="Lĩnh vực *"
                value={form.field}
                onChange={(e) => setForm({ ...form, field: e.target.value })}
                options={fieldOptions}
                placeholder="-- Chọn lĩnh vực --"
                error={errors.field}
              />

              {form.topic_type === "BCTT" && (
                <Input
                  label="Tên công ty thực tập *"
                  value={form.company_name}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                  placeholder="Ví dụ: Công ty TNHH ABC Technology"
                  error={errors.company_name}
                />
              )}

              <Textarea
                label="Mô tả sơ lược đề tài"
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                rows={3}
                placeholder="Mô tả ngắn gọn về mục tiêu và nội dung đề tài..."
              />
            </div>
          </Card>

          <Card title="Chọn giảng viên hướng dẫn" className="mt-4">
            <div className="space-y-3">
              <Select
                label="Giảng viên hướng dẫn *"
                value={form.supervisor_id}
                onChange={(e) => setForm({ ...form, supervisor_id: e.target.value })}
                options={lecturerOptions}
                placeholder="-- Chọn giảng viên --"
                error={errors.supervisor_id}
              />

              {form.supervisor_id && (
                <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>Sau khi gửi, giảng viên sẽ nhận thông báo và xem xét xác nhận hướng dẫn. Bạn không thể thay đổi GVHD sau khi gửi.</span>
                </div>
              )}
            </div>
          </Card>

          <div className="flex gap-3 mt-5">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={loading}
            >
              Hủy
            </Button>
            <Button type="submit" loading={loading} className="flex-1">
              Gửi đăng ký
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
