// ============================================================================
// NHẬN ĐỊNH AI: nhãn mức độ + tra cứu assessment cho một cặp bài
// ============================================================================
// Backend lưu severity dạng COPY_EXACT / RENAME_ONLY / ... (xem SEVERITY_GUIDE
// trong src/app.py). File này giữ phần hiển thị dùng chung cho ComparePage và
// ResultsPage, để hai trang không tự định nghĩa màu/nhãn khác nhau.
// ============================================================================

import type { BackendAiAssessment } from "../api/backend";

export interface SeverityStyle {
  /** Nhãn tiếng Việt hiển thị cho giảng viên. */
  label: string;
  /** Mã gốc backend trả về. */
  code: string;
  /** 0..5 — càng cao càng nghiêm trọng, dùng để xếp hạng ưu tiên. */
  rank: number;
  text: string;
  bg: string;
  ring: string;
  dot: string;
}

const UNCLEAR_STYLE: SeverityStyle = {
  label: "Chưa đủ rõ",
  code: "UNCLEAR",
  rank: 0,
  text: "text-stone-700",
  bg: "bg-stone-100",
  ring: "ring-stone-200",
  dot: "bg-stone-400",
};

const SEVERITY_STYLES: Record<string, SeverityStyle> = {
  COPY_EXACT: {
    label: "Chép nguyên bản",
    code: "COPY_EXACT",
    rank: 5,
    text: "text-red-700",
    bg: "bg-red-50",
    ring: "ring-red-200",
    dot: "bg-red-600",
  },
  RENAME_ONLY: {
    label: "Chỉ đổi tên biến/hàm",
    code: "RENAME_ONLY",
    rank: 4,
    text: "text-orange-700",
    bg: "bg-orange-50",
    ring: "ring-orange-200",
    dot: "bg-orange-500",
  },
  LOCAL_EDIT: {
    label: "Sửa cục bộ",
    code: "LOCAL_EDIT",
    rank: 3,
    text: "text-amber-800",
    bg: "bg-amber-50",
    ring: "ring-amber-200",
    dot: "bg-amber-500",
  },
  RESTRUCTURED: {
    label: "Viết lại cấu trúc",
    code: "RESTRUCTURED",
    rank: 2,
    text: "text-sky-700",
    bg: "bg-sky-50",
    ring: "ring-sky-200",
    dot: "bg-sky-500",
  },
  SIMILAR_TEMPLATE: {
    label: "Giống khuôn mẫu bài giảng",
    code: "SIMILAR_TEMPLATE",
    rank: 1,
    text: "text-emerald-700",
    bg: "bg-emerald-50",
    ring: "ring-emerald-200",
    dot: "bg-emerald-600",
  },
};

export function severityStyle(severity?: string | null): SeverityStyle {
  const code = (severity ?? "").trim().toUpperCase();
  return SEVERITY_STYLES[code] ?? UNCLEAR_STYLE;
}

/** Danh sách mức độ để dựng bộ lọc, xếp từ nghiêm trọng nhất. */
export const SEVERITY_OPTIONS: SeverityStyle[] = Object.values(SEVERITY_STYLES).sort(
  (a, b) => b.rank - a.rank,
);

/** Khoá cặp đúng như backend ghi vào bảng ai_assessments. */
export function pairKeyOf(a: string, b: string): string {
  return `${a}_vs_${b}`;
}

export interface FoundAssessment {
  key: string;
  assessment: BackendAiAssessment;
}

/**
 * Backend lưu cặp theo thứ tự program_a/program_b của kết quả quét, còn UI
 * có thể đang hiển thị đảo thứ tự. Tra cả hai chiều để không bỏ sót.
 */
export function findAssessment(
  map: Record<string, BackendAiAssessment> | undefined | null,
  a: string,
  b: string,
): FoundAssessment | null {
  if (!map) return null;

  const direct = map[pairKeyOf(a, b)];
  if (direct) return { key: pairKeyOf(a, b), assessment: direct };

  const reversed = map[pairKeyOf(b, a)];
  if (reversed) return { key: pairKeyOf(b, a), assessment: reversed };

  return null;
}

/** Điểm ưu tiên rà soát: KNN -> mức độ AI -> tương đồng. */
export function reviewPriority(
  similarity: number,
  isPlagiarism: boolean,
  severity?: string | null,
): number {
  const base = isPlagiarism ? 1000 : 0;
  return base + severityStyle(severity).rank * 100 + similarity;
}

export function formatAssessedAt(value?: string): string {
  if (!value) return "";
  // Backend lưu "YYYYMMDD_HHMMSS".
  const match = /^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})$/.exec(value);
  if (!match) return value;
  const [, y, m, d, hh, mm, ss] = match;
  return `${hh}:${mm}:${ss} ${d}/${m}/${y}`;
}
