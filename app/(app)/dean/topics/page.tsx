import { db } from "@/lib/sheets/client";
import { Card, Table, Thead, Tbody, Th, Td, Tr, EmptyState, Badge } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import { BookOpen } from "lucide-react";
import { DeanApproveButton } from "./dean-approve-button";
import { TOPIC_TYPE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export default async function DeanTopicsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; type?: string }>;
}) {
  const { status, type } = await searchParams;

  let allTopics = await db.topics.getAll();

  if (status) allTopics = allTopics.filter((t) => t.current_status === status);
  if (type) allTopics = allTopics.filter((t) => t.topic_type === type);

  // Sắp xếp: mới nhất trước
  allTopics.sort((a, b) => b.created_at.localeCompare(a.created_at));

  const topicsWithDetails = await Promise.all(
    allTopics.map(async (t) => {
      const [student, supervisor] = await Promise.all([
        db.users.findById(t.student_id),
        t.supervisor_id ? db.users.findById(t.supervisor_id) : null,
      ]);
      return { ...t, student, supervisor };
    })
  );

  const statusOptions = [
    { value: "", label: "Tất cả trạng thái" },
    { value: "CHO_TRUONG_KHOA_DUYET", label: "Chờ phê duyệt" },
    { value: "DANG_THUC_HIEN", label: "Đang thực hiện" },
    { value: "CHO_CHAM_HUONG_DAN", label: "Chờ chấm GVHD" },
    { value: "DA_CHAM_HUONG_DAN", label: "Đã thông qua GVHD" },
    { value: "CHO_CHAM_PHAN_BIEN", label: "Chờ phản biện" },
    { value: "CHO_HOI_DONG", label: "Chờ hội đồng" },
    { value: "HOAN_TAT", label: "Hoàn tất" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Quản lý đề tài</h1>
          <p className="text-sm text-slate-500 mt-1">Tổng: {allTopics.length} đề tài</p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex gap-3 flex-wrap">
        {statusOptions.map((opt) => (
          <a
            key={opt.value}
            href={opt.value ? `/dean/topics?status=${opt.value}` : "/dean/topics"}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              status === opt.value || (!status && !opt.value)
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
            }`}
          >
            {opt.label}
          </a>
        ))}
      </div>

      <Card>
        {topicsWithDetails.length === 0 ? (
          <EmptyState icon={BookOpen} title="Không có đề tài nào" description="Thử thay đổi bộ lọc" />
        ) : (
          <Table>
            <Thead>
              <tr>
                <Th>Sinh viên</Th>
                <Th>Đề tài</Th>
                <Th>GVHD</Th>
                <Th>Loại</Th>
                <Th>Trạng thái</Th>
                <Th>Ngày đăng ký</Th>
                <Th>Thao tác</Th>
              </tr>
            </Thead>
            <Tbody>
              {topicsWithDetails.map((t) => (
                <Tr key={t.id}>
                  <Td>
                    <p className="font-medium text-slate-800">{t.student?.full_name ?? "—"}</p>
                    <p className="text-xs text-slate-400">{t.student?.student_code}</p>
                  </Td>
                  <Td>
                    <p className="text-slate-700 max-w-[220px] truncate font-medium">{t.title}</p>
                    <p className="text-xs text-slate-400 truncate">{t.field}</p>
                  </Td>
                  <Td>
                    <p className="text-slate-600">{t.supervisor?.full_name ?? "—"}</p>
                  </Td>
                  <Td>
                    <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                      {TOPIC_TYPE_LABELS[t.topic_type as "KLTN" | "BCTT"]}
                    </span>
                  </Td>
                  <Td>
                    <TopicStatusBadge status={t.current_status} type={t.topic_type as "KLTN" | "BCTT"} />
                  </Td>
                  <Td>
                    <span className="text-xs text-slate-400">{formatDate(t.created_at)}</span>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      {t.current_status === "CHO_TRUONG_KHOA_DUYET" && (
                        <DeanApproveButton topicId={t.id} topicTitle={t.title} />
                      )}
                      {t.current_status === "DA_CHAM_HUONG_DAN" && (
                        <a href={`/dean/assignments?topic=${t.id}`}
                          className="text-xs text-purple-600 hover:underline font-medium">
                          Phân công PB
                        </a>
                      )}
                      {t.current_status === "DA_CHAM_PHAN_BIEN" && (
                        <a href={`/dean/assignments?topic=${t.id}&type=council`}
                          className="text-xs text-purple-600 hover:underline font-medium">
                          Phân công HĐ
                        </a>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
