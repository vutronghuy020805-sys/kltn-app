"use client";

import { useState } from "react";
import {
  approveSupervisorAction,
  rejectSupervisorAction,
} from "@/app/actions/topic.actions";
import { toast } from "@/components/ui/index";
import { useRouter } from "next/navigation";

export function ApproveRejectButtons({ topicId }: { topicId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState<"approve" | "reject" | null>(null);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [reason, setReason] = useState("");

  async function handleApprove() {
    setLoading("approve");
    const result = await approveSupervisorAction(topicId);
    setLoading(null);
    if (result.success) {
      toast(result.message ?? "Đã xác nhận hướng dẫn", "success");
      router.refresh();
    } else {
      toast(result.error, "error");
    }
  }

  async function handleReject() {
    if (!reason.trim()) {
      toast("Vui lòng nhập lý do từ chối", "error");
      return;
    }
    setLoading("reject");
    const result = await rejectSupervisorAction(topicId, reason);
    setLoading(null);
    if (result.success) {
      toast("Đã từ chối hướng dẫn", "success");
      router.refresh();
    } else {
      toast(result.error, "error");
    }
  }

  if (showRejectForm) {
    return (
      <div className="flex flex-col gap-2 min-w-[220px]">
        <textarea
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs resize-none focus:outline-none focus:ring-2 focus:ring-red-400"
          rows={3}
          placeholder="Nhập lý do từ chối..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="flex gap-2">
          <button
            onClick={handleReject}
            disabled={loading === "reject"}
            className="flex-1 px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            {loading === "reject" ? "Đang xử lý..." : "Xác nhận từ chối"}
          </button>
          <button
            onClick={() => {
              setShowRejectForm(false);
              setReason("");
            }}
            className="px-3 py-1.5 border border-slate-300 text-slate-600 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
          >
            Hủy
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2 shrink-0">
      <button
        onClick={handleApprove}
        disabled={loading !== null}
        className="px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
      >
        {loading === "approve" ? "Đang xử lý..." : "Đồng ý"}
      </button>
      <button
        onClick={() => setShowRejectForm(true)}
        disabled={loading !== null}
        className="px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 text-xs font-medium rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors"
      >
        Từ chối
      </button>
    </div>
  );
}
