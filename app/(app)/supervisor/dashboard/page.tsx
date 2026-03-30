import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import {
  StatCard,
  Card,
  Table,
  Thead,
  Tbody,
  Th,
  Td,
  Tr,
  EmptyState,
} from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import { Users, Clock, CheckCircle2, BookOpen } from "lucide-react";
import Link from "next/link";
import { ApproveRejectButtons } from "./approve-reject-buttons";

export default async function SupervisorDashboard() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const allTopics = await db.topics.filter({ supervisor_id: userId });
  const pendingTopics = allTopics.filter(
    (t) => t.current_status === "CHO_GVHD_DUYET",
  );
  const activeTopics = allTopics.filter(
    (t) =>
      ![
        "CHO_GVHD_DUYET",
        "GVHD_TU_CHOI",
        "HOAN_TAT",
        "KHONG_DAT_HUONG_DAN",
      ].includes(t.current_status),
  );
  const completedTopics = allTopics.filter(
    (t) => t.current_status === "HOAN_TAT",
  );

  const topicsWithStudents = await Promise.all(
    allTopics.map(async (t) => {
      const student = await db.users.findById(t.student_id);
      return { ...t, student };
    }),
  );

  const pendingWithStudents = topicsWithStudents.filter(
    (t) => t.current_status === "CHO_GVHD_DUYET",
  );
  const activeWithStudents = topicsWithStudents.filter(
    (t) =>
      ![
        "CHO_GVHD_DUYET",
        "GVHD_TU_CHOI",
        "HOAN_TAT",
        "KHONG_DAT_HUONG_DAN",
      ].includes(t.current_status),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Dashboard Giảng viên hướng dẫn
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Xin chào, {session!.user.name}
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Chờ xác nhận"
          value={pendingTopics.length}
          icon={<Clock className="w-5 h-5" />}
          color="amber"
        />
        <StatCard
          label="Đang hướng dẫn"
          value={activeTopics.length}
          icon={<Users className="w-5 h-5" />}
          color="blue"
        />
        <StatCard
          label="Chờ chấm điểm"
          value={
            allTopics.filter((t) => t.current_status === "CHO_CHAM_HUONG_DAN")
              .length
          }
          icon={<BookOpen className="w-5 h-5" />}
          color="red"
        />
        <StatCard
          label="Hoàn tất"
          value={completedTopics.length}
          icon={<CheckCircle2 className="w-5 h-5" />}
          color="green"
        />
      </div>

      {pendingWithStudents.length > 0 && (
        <Card
          title={`Chờ xác nhận hướng dẫn (${pendingWithStudents.length})`}
          description="Sinh viên đang chờ bạn xác nhận hoặc từ chối hướng dẫn"
        >
          <div className="space-y-3">
            {pendingWithStudents.map((topic) => (
              <div
                key={topic.id}
                className="border border-amber-200 bg-amber-50 rounded-xl p-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {topic.title}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                      <span>
                        SV: <strong>{topic.student?.full_name ?? "—"}</strong>
                      </span>
                      {topic.student?.student_code && (
                        <span>MSSV: {topic.student.student_code}</span>
                      )}
                      <span>Khoa: {topic.student?.department ?? "—"}</span>
                      <span>Ngành: {topic.student?.major ?? "—"}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Loại:{" "}
                      {topic.topic_type === "KLTN"
                        ? "Khóa luận tốt nghiệp"
                        : "Báo cáo thực tập"}
                    </p>
                  </div>
                  <ApproveRejectButtons topicId={topic.id} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card title="Sinh viên đang hướng dẫn">
        {activeWithStudents.length === 0 ? (
          <EmptyState
            icon={<Users className="w-7 h-7 text-slate-400" />}
            title="Chưa có sinh viên nào"
            description="Sinh viên sẽ xuất hiện sau khi bạn xác nhận hướng dẫn"
          />
        ) : (
          <Table>
            <Thead>
              <tr>
                <Th>Sinh viên</Th>
                <Th>Đề tài</Th>
                <Th>Loại</Th>
                <Th>Trạng thái</Th>
                <Th>Thao tác</Th>
              </tr>
            </Thead>
            <Tbody>
              {activeWithStudents.map((topic) => (
                <Tr key={topic.id}>
                  <Td>
                    <p className="font-medium text-slate-800">
                      {topic.student?.full_name ?? "—"}
                    </p>
                    <p className="text-xs text-slate-400">
                      {topic.student?.student_code}
                    </p>
                  </Td>
                  <Td>
                    <p className="text-slate-700 truncate max-w-xs">
                      {topic.title}
                    </p>
                  </Td>
                  <Td>
                    <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                      {topic.topic_type}
                    </span>
                  </Td>
                  <Td>
                    <TopicStatusBadge
                      status={topic.current_status}
                      type={topic.topic_type as "KLTN" | "BCTT"}
                    />
                  </Td>
                  <Td>
                    <Link
                      href={`/supervisor/topics/${topic.id}`}
                      className="text-xs text-blue-600 hover:text-blue-700 font-medium hover:underline"
                    >
                      Xem chi tiết →
                    </Link>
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
