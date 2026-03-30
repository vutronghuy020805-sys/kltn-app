import { db } from "@/lib/sheets/client";
import { Card, Table, Thead, Tbody, Th, Td, Tr } from "@/components/ui/index";
import { formatDate } from "@/lib/utils";
import { CreateTermButton } from "./create-term-button";
import { SetActiveButton } from "./set-active-button";

export default async function AdminTermsPage() {
  const terms = await db.terms.getAll();
  terms.sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Quản lý học kỳ / Đợt</h1>
          <p className="text-sm text-slate-500 mt-1">Học kỳ đang hoạt động xác định kỳ đăng ký mặc định</p>
        </div>
        <CreateTermButton />
      </div>

      <Card>
        <Table>
          <Thead>
            <tr>
              <Th>Năm học</Th>
              <Th>Học kỳ</Th>
              <Th>Đợt</Th>
              <Th>Trạng thái</Th>
              <Th>Ngày tạo</Th>
              <Th>Thao tác</Th>
            </tr>
          </Thead>
          <Tbody>
            {terms.map((t) => (
              <Tr key={t.id}>
                <Td><p className="font-semibold text-slate-800">{t.academic_year}</p></Td>
                <Td><p className="text-slate-700">Học kỳ {t.semester}</p></Td>
                <Td><p className="text-slate-700">Đợt {t.batch}</p></Td>
                <Td>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                    t.is_active === "true"
                      ? "bg-green-100 text-green-700"
                      : "bg-slate-100 text-slate-500"
                  }`}>
                    {t.is_active === "true" ? "✓ Đang hoạt động" : "Không hoạt động"}
                  </span>
                </Td>
                <Td><span className="text-xs text-slate-400">{formatDate(t.created_at)}</span></Td>
                <Td>
                  {t.is_active !== "true" && <SetActiveButton termId={t.id} />}
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </Card>
    </div>
  );
}
