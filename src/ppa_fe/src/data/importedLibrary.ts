// ============================================================================
// FILE ĐÃ IMPORT — chuyển raw code từ SQLite thành "sample" cho các tính năng
// phân loại AI / clustering.
// ============================================================================
// Các tính năng này trước đây chỉ dùng kho mẫu tĩnh aiSampleLibrary. Giờ dữ
// liệu chính là `raw_codes[item]` của đợt quét đã import, còn kho mẫu chỉ giữ
// làm mẫu tham khảo khi người dùng muốn.
// ============================================================================

import type { LibrarySample } from "./aiSampleLibrary";

/** Tên hiển thị theo stem của file (programA.cpp -> programA). */
const titleOf = (fileName: string) => {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(0, dot) : base;
};

export interface ImportedCode {
  fileName: string;
  title: string;
  code: string;
  codeLineCount: number;
}

/**
 * Chuyển map raw code từ backend thành danh sách file đã import.
 * Kind đặt "mixed" theo nghĩa trung tính: file thật chưa có nhãn AI/người.
 * Hệ thống chỉ chấm bằng 34 chỉ số tĩnh theo chính nội dung file.
 */
export function importedLibrarySamples(
  rawCodes: Record<string, string> | undefined | null,
  uploadedAt = "",
): LibrarySample[] {
  if (!rawCodes) return [];

  return Object.entries(rawCodes)
    .filter(([, code]) => typeof code === "string" && code.trim().length > 0)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([fileName, code]) => ({
      id: `imported:${fileName}`,
      kind: "mixed" as const,
      fileName,
      title: fileName,
      description:
        "File lấy từ raw_codes của đợt quét đã import vào SQLite. Chưa có nhãn AI/người; hệ thống chấm bằng chỉ số tĩnh.",
      author: "Dữ liệu đã import",
      className: "—",
      uploadedAt: uploadedAt || "—",
      code,
    }));
}

export function importedCodes(
  rawCodes: Record<string, string> | undefined | null,
): ImportedCode[] {
  if (!rawCodes) return [];

  return Object.entries(rawCodes)
    .filter(([, code]) => typeof code === "string" && code.trim().length > 0)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([fileName, code]) => ({
      fileName,
      title: titleOf(fileName),
      code,
      codeLineCount: code.replace(/\r\n?/g, "\n").split("\n").length,
    }));
}
