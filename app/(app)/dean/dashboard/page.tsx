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
} from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import {
  BookOpen,
  Clock,
  CheckCircle2,
  Users,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";

export default async function DeanDashboard() {
  const session = await getServerSession(authOptions);

  const [allTopics, allUsers] = await Promise.all([
    db.topics.getAll(),
    db.users.getAll(),
  ]);

  const lecturers = allUsers.filter((u) => u.system_role === "LECTURER");
  const students = allUsers.filter((u) => u.system_role === "STUDENT");

  const pending = allTopics.filter(
    (t) => t.current_status === "CHO_TRUONG_KHOA_DUYET",
  );
  const active = allTopics.filter((t) => t.current_status === "DANG_THUC_HIEN");
  const grading = allTopics.filter((t) =>
    [
      "CHO_CHAM_HUONG_DAN",
      "CHO_CHAM_PHAN_BIEN",
      "CHO_HOI_DONG",
      "DANG_CHAM_HOI_DONG",
    ].includes(t.current_status),
  );
  const completed = allTopics.filter((t) => t.current_status === "HOAN_TAT");
  const needReview = allTopics.filter(
    (t) => t.current_status === "CHO_GVHD_DUYET",
  );

  const recentPending = await Promise.all(
    pending.slice(0, 10).map(async (t) => {
      const student = await db.users.findById(t.student_id);
      const supervisor = t.supervisor_id
        ? await db.users.findById(t.supervisor_id)
        : null;
      return { ...t, student, supervisor };
    }),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Dashboard Trưởng khoa
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Xin chào, {session!.user.name} · Tổng quan hệ thống
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Chờ phê duyệt"
          value={pending.length}
          icon={<Clock className="w-5 h-5" />}
          color="amber"
        />
        <StatCard
          label="Đang thực hiện"
          value={active.length}
          icon={<BookOpen className="w-5 h-5" />}
          color="blue"
        />
        <StatCard
          label="Đang chấm điểm"
          value={grading.length}
          icon={<AlertCircle className="w-5 h-5" />}
          color="red"
        />
        <StatCard
          label="Hoàn tất"
          value={completed.length}
          icon={<CheckCircle2 className="w-5 h-5" />}
          color="green"
        />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Tổng đề tài"
          value={allTopics.length}
          icon={<BookOpen className="w-5 h-5" />}
          color="blue"
        />
        <StatCard
          label="Sinh viên"
          value={students.length}
          icon={<Users className="w-5 h-5" />}
          color="blue"
        />
        <StatCard
          label="Giảng viên"
          value={lecturers.length}
          icon={<Users className="w-5 h-5" />}
          color="blue"
        />
        <StatCard
          label="GV chờ xác nhận"
          value={needReview.length}
          icon={<Clock className="w-5 h-5" />}
          color="amber"
        />
      </div>

      {/* Phân bố trạng thái */}
      <Card title="Phân bố trạng thái đề tài">
        <div className="space-y-3">
          {[
            {
              label: "Mới đăng ký / Chờ GVHD",
              count: allTopics.filter((t) =>
                ["MOI_DANG_KY", "CHO_GVHD_DUYET"].includes(t.current_status),
              ).length,
              color: "bg-slate-400",
            },
            {
              label: "Chờ Trưởng khoa duyệt",
              count: pending.length,
              color: "bg-amber-400",
            },
            {
              label: "Đang thực hiện",
              count: active.length,
              color: "bg-blue-500",
            },
            {
              label: "Đang chấm điểm",
              count: grading.length,
              color: "bg-purple-500",
            },
            {
              label: "Cần chỉnh sửa",
              count: allTopics.filter(
                (t) => t.current_status === "CAN_CHINH_SUA",
              ).length,
              color: "bg-orange-400",
            },
            {
              label: "Không đạt",
              count: allTopics.filter((t) =>
                ["KHONG_DAT_HUONG_DAN", "KHONG_DAT_PHAN_BIEN"].includes(
                  t.current_status,
                ),
              ).length,
              color: "bg-red-400",
            },
            {
              label: "Hoàn tất",
              count: completed.length,
              color: "bg-green-500",
            },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3">
              <p className="text-sm text-slate-600 w-48 shrink-0">
                {item.label}
              </p>
              <div className="flex-1 bg-slate-100 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${item.color}`}
                  style={{
                    width: `${allTopics.length ? (item.count / allTopics.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <span className="text-sm font-semibold text-slate-700 w-8 text-right">
                {item.count}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Đề tài chờ phê duyệt */}
      {recentPending.length > 0 && (
        <Card
          title={`Đề tài chờ phê duyệt (${pending.length})`}
          action={
            <Link
              href="/dean/topics"
              className="text-xs text-blue-600 hover:underline"
            >
              Xem tất cả →
            </Link>
          }
        >
          <Table>
            <Thead>
              <tr>
                <Th>Sinh viên</Th>
                <Th>Đề tài</Th>
                <Th>GVHD</Th>
                <Th>Loại</Th>
                <Th>Thao tác</Th>
              </tr>
            </Thead>
            <Tbody>
              {recentPending.map((t) => (
                <Tr key={t.id}>
                  <Td>
                    <p className="font-medium text-slate-800">
                      {t.student?.full_name ?? "—"}
                    </p>
                    <p className="text-xs text-slate-400">
                      {t.student?.student_code}
                    </p>
                  </Td>
                  <Td>
                    <p className="text-slate-700 max-w-xs truncate">
                      {t.title}
                    </p>
                  </Td>
                  <Td>
                    <p className="text-slate-600">
                      {t.supervisor?.full_name ?? "—"}
                    </p>
                  </Td>
                  <Td>
                    <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                      {t.topic_type}
                    </span>
                  </Td>
                  <Td>
                    <Link
                      href={`/dean/topics?approve=${t.id}`}
                      className="text-xs text-blue-600 hover:underline font-medium"
                    >
                      Duyệt →
                    </Link>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}

      {/* Quick links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            title: "Quản lý đề tài",
            desc: "Xem, lọc và duyệt toàn bộ đề tài",
            href: "/dean/topics",
            color: "border-blue-200 hover:border-blue-400",
          },
          {
            title: "Phân công GV",
            desc: "Phân công phản biện và hội đồng",
            href: "/dean/assignments",
            color: "border-purple-200 hover:border-purple-400",
          },
          {
            title: "Hạn mức GV",
            desc: "Quản lý quota hướng dẫn",
            href: "/dean/quotas",
            color: "border-green-200 hover:border-green-400",
          },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`p-5 bg-white rounded-xl border-2 ${item.color} transition-colors`}
          >
            <p className="font-semibold text-slate-800">{item.title}</p>
            <p className="text-sm text-slate-500 mt-1">{item.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
