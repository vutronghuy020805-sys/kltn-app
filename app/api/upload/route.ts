import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { v2 as cloudinary } from "cloudinary";
import { db } from "@/lib/sheets/client";
import { generateId, nowISO } from "@/lib/utils";
import { writeAuditLog } from "@/lib/server-helpers";
import type { FileType } from "@/types";

const MAX_FILE_SIZE = 50 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
  "image/gif",
  "text/plain",
];

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const topicId = formData.get("topic_id") as string;
    const fileType = formData.get("file_type") as FileType;

    if (!file)
      return NextResponse.json({ error: "Không có file" }, { status: 400 });
    if (!topicId)
      return NextResponse.json({ error: "Thiếu topic_id" }, { status: 400 });
    if (!fileType)
      return NextResponse.json({ error: "Thiếu loại file" }, { status: 400 });

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File quá lớn (tối đa 50MB)" },
        { status: 400 },
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          error:
            "Định dạng file không được hỗ trợ. Chỉ chấp nhận: PDF, Word, Excel, ảnh, text",
        },
        { status: 400 },
      );
    }

    const topic = await db.topics.findById(topicId);
    if (!topic) {
      return NextResponse.json(
        { error: "Đề tài không tồn tại" },
        { status: 404 },
      );
    }

    if (
      session.user.system_role === "STUDENT" &&
      topic.student_id !== session.user.id
    ) {
      return NextResponse.json(
        { error: "Không có quyền upload file cho đề tài này" },
        { status: 403 },
      );
    }

    if (
      session.user.system_role === "LECTURER" &&
      topic.supervisor_id !== session.user.id
    ) {
      return NextResponse.json(
        { error: "Không có quyền upload file cho đề tài này" },
        { status: 403 },
      );
    }

    // Upload lên Cloudinary
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadResult = await new Promise<{
      secure_url: string;
      public_id: string;
    }>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `kltn/${topicId}/${fileType}`,
          resource_type: "raw",
          public_id: `${fileType}_${Date.now()}`,
          use_filename: true,
          unique_filename: true,
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result as { secure_url: string; public_id: string });
        },
      );
      uploadStream.end(buffer);
    });

    const fileUrl = uploadResult.secure_url;
    const fileId = generateId();

    await db.files.create({
      id: fileId,
      topic_id: topicId,
      uploaded_by: session.user.id,
      file_type: fileType,
      original_name: file.name,
      stored_name: uploadResult.public_id,
      file_url: fileUrl,
      mime_type: file.type,
      file_size: file.size,
      uploaded_at: nowISO(),
    });

    if (fileType === "KHOA_LUAN" && session.user.system_role === "STUDENT") {
      await db.topics.update(topicId, {
        current_status: "CHO_CHAM_HUONG_DAN",
        updated_at: nowISO(),
      });

      if (topic.supervisor_id) {
        await db.notifications.create({
          id: generateId(),
          user_id: topic.supervisor_id,
          title: "Sinh viên đã nộp bài khóa luận",
          content: `${session.user.name} đã nộp bài khóa luận "${topic.title}". Vui lòng kiểm tra và chấm điểm.`,
          is_read: false,
          created_at: nowISO(),
        });
      }
    }

    await writeAuditLog(session.user.id, "UPLOAD_FILE", "files", fileId, {
      topicId,
      fileType,
      fileName: file.name,
      fileSize: file.size,
    });

    return NextResponse.json({
      success: true,
      fileId,
      fileUrl,
      originalName: file.name,
      message: "Upload file thành công",
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Lỗi khi upload file" },
      { status: 500 },
    );
  }
}
