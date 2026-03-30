"use client";

import { useState, useRef } from "react";
import { Upload, File, X, Loader2, CheckCircle2 } from "lucide-react";
import { formatFileSize } from "@/lib/utils";
import { FILE_TYPE_LABELS } from "@/lib/constants";
import type { FileType } from "@/types";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  topicId: string;
  fileType: FileType;
  onSuccess?: (fileUrl: string, fileName: string) => void;
  accept?: string;
  label?: string;
}

export function FileUpload({ topicId, fileType, onSuccess, accept, label }: FileUploadProps) {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const DEFAULT_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.txt";

  function handleFile(f: File) {
    setFile(f);
    setSuccess(false);
    setError("");
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("topic_id", topicId);
      formData.append("file_type", fileType);

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Upload thất bại");
      } else {
        setSuccess(true);
        onSuccess?.(data.fileUrl, data.originalName);
      }
    } catch {
      setError("Lỗi kết nối, vui lòng thử lại");
    } finally {
      setUploading(false);
    }
  }

  function reset() {
    setFile(null);
    setSuccess(false);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-3">
      {label && (
        <p className="text-sm font-medium text-slate-700">
          {label} <span className="text-slate-400 font-normal">({FILE_TYPE_LABELS[fileType]})</span>
        </p>
      )}

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => !file && inputRef.current?.click()}
        className={cn(
          "border-2 border-dashed rounded-xl transition-all",
          file ? "border-slate-200 bg-slate-50 cursor-default" : "border-slate-300 hover:border-blue-400 hover:bg-blue-50/50 cursor-pointer",
          dragging && "border-blue-400 bg-blue-50"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept ?? DEFAULT_ACCEPT}
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />

        {!file ? (
          <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
            <Upload className="w-8 h-8 text-slate-300 mb-3" />
            <p className="text-sm text-slate-500 font-medium">Kéo thả file hoặc click để chọn</p>
            <p className="text-xs text-slate-400 mt-1">PDF, Word, Excel, ảnh — tối đa 50MB</p>
          </div>
        ) : (
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-blue-100 rounded-lg flex items-center justify-center">
                <File className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-800 truncate max-w-[200px]">{file.name}</p>
                <p className="text-xs text-slate-400">{formatFileSize(file.size)}</p>
              </div>
            </div>
            <button type="button" onClick={(e) => { e.stopPropagation(); reset(); }}
              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-200 text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Status messages */}
      {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
      {success && (
        <div className="flex items-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
          <CheckCircle2 className="w-4 h-4" />
          <span className="text-xs font-medium">Upload thành công!</span>
        </div>
      )}

      {/* Upload button */}
      {file && !success && (
        <button
          type="button"
          onClick={handleUpload}
          disabled={uploading}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {uploading ? <><Loader2 className="w-4 h-4 animate-spin" /> Đang upload...</> : <><Upload className="w-4 h-4" /> Upload file</>}
        </button>
      )}
    </div>
  );
}
