// ============================================================================
// LỚP GỌI BACKEND (Flask) — ppa_fe
// ============================================================================
// Trước đây toàn bộ trang đọc dữ liệu từ src/data/mock.ts (dữ liệu cứng).
// File này là điểm DUY NHẤT biết địa chỉ backend và định dạng JSON trả về.
//
// Backend mặc định: http://localhost:5000 (python src/app.py)
// Có thể đổi khi build/deploy bằng biến môi trường Vite:
//     VITE_API_BASE_URL=http://192.168.1.10:5000 npm run build
// ============================================================================

const ENV_BASE = import.meta.env.VITE_API_BASE_URL as string | undefined;

export const API_BASE_URL = (ENV_BASE && ENV_BASE.trim())
  ? ENV_BASE.replace(/\/+$/, "")
  : "http://localhost:5000";

// ---------------------------------------------------------------------------
// Kiểu dữ liệu khớp với JSON backend (src/app.py + src/database.py)
// ---------------------------------------------------------------------------

export interface BackendFeatures {
  cosine_similarity: number;
  fingerprint_overlap: number;
  token_similarity: number;
  /** Kết quả cũ (3 feature) sẽ không có trường này. */
  structure_similarity?: number;
}

export interface BackendKnn {
  k: number;
  /** JSON rất cũ có thể thiếu; khi đó dựa vào label. */
  is_plagiarism?: boolean;
  label: string;
  confidence: number;
}

export interface BackendPairResult {
  program_a: string;
  program_b: string;
  features: BackendFeatures;
  knn: BackendKnn;
}

export interface BackendAiAssessment {
  severity?: string;
  confidence_1_10?: number;
  explanation?: string;
  evidence_summary?: string;
  features?: BackendFeatures;
  assessed_at?: string;
}

export interface BackendAiSummary {
  summary: string;
  /** "ai" = do LLM viết, "heuristic" = máy tổng hợp từ số liệu. */
  source?: string;
  model?: string;
  created_at?: string;
}

export interface BackendAnalysisMeta {
  filename?: string;
  display_time?: string;
  created_at?: string;
}

export interface BackendAnalysis {
  total_programs?: number;
  results?: BackendPairResult[];
  raw_codes?: Record<string, string>;
  ai_assessments?: Record<string, BackendAiAssessment>;
  ai_summary?: BackendAiSummary | null;
  meta?: BackendAnalysisMeta;
}

export interface HistoryItem {
  filename: string;
  display_time: string;
  created_at?: string;
  total_programs: number;
  total_pairs: number;
  plagiarism_pairs: number;
}

export type JobState = "pending" | "running" | "done" | "error";

export interface JobStatus {
  success: boolean;
  job_id: string;
  status: JobState;
  message?: string | null;
  error?: string | null;
  filename?: string | null;
  /** Chỉ job /api/ai/assess trả về: các assessment vừa tạo. */
  assessments?: Record<string, BackendAiAssessment> | null;
  /** Chỉ job /api/ai/summary trả về. */
  summary?: BackendAiSummary | null;
}

export interface UploadResponse {
  success: boolean;
  job_id: string;
  files_received: number;
}

// ---------------------------------------------------------------------------
// Hàm gọi HTTP dùng chung
// ---------------------------------------------------------------------------

interface BackendErrorBody {
  error?: string;
}

function isBackendErrorBody(value: unknown): value is BackendErrorBody {
  return typeof value === "object" && value !== null && "error" in value;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new Error(
      `Không kết nối được backend tại ${API_BASE_URL}. ` +
        `Hãy chạy "python src/app.py" rồi thử lại.`,
    );
  }

  const rawText = await response.text();
  let payload: unknown = null;

  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message = isBackendErrorBody(payload) && payload.error
      ? payload.error
      : `Backend trả về HTTP ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// API công khai
// ---------------------------------------------------------------------------

/** Danh sách các lần phân tích, mới nhất trước. */
export function fetchHistory(): Promise<HistoryItem[]> {
  return fetchJson<HistoryItem[]>("/api/history");
}

export interface PruneHistoryResponse {
  success: boolean;
  keep: number;
  count: number;
  deleted: string[];
}

/** Xoá vĩnh viễn các đợt cũ, chỉ giữ `keep` đợt mới nhất. */
export function pruneHistory(keep: number): Promise<PruneHistoryResponse> {
  return fetchJson<PruneHistoryResponse>("/api/history/prune", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keep }),
  });
}

/** Xoá một đợt quét theo tên file. */
export function deleteScan(
  filename: string,
): Promise<{ success: boolean; filename: string }> {
  return fetchJson<{ success: boolean; filename: string }>(
    `/api/history/${encodeURIComponent(filename)}`,
    { method: "DELETE" },
  );
}

/** Chi tiết 1 lần phân tích theo tên file (khoá trong SQLite). */
export function fetchAnalysis(filename: string): Promise<BackendAnalysis> {
  return fetchJson<BackendAnalysis>(
    `/api/results?file=${encodeURIComponent(filename)}`,
  );
}

/** Upload các File thật lên backend. Backend tự giải nén .zip. */
export async function uploadFiles(files: File[]): Promise<UploadResponse> {
  if (files.length === 0) {
    throw new Error("Chưa có file nào để gửi lên backend.");
  }

  const form = new FormData();
  files.forEach((file) => form.append("files", file, file.name));

  const result = await fetchJson<UploadResponse>("/api/upload", {
    method: "POST",
    body: form,
  });

  if (!result.success || !result.job_id) {
    throw new Error("Backend không trả về job_id.");
  }

  return result;
}

/** Đọc trạng thái 1 job phân tích. */
export function fetchJob(jobId: string): Promise<JobStatus> {
  return fetchJson<JobStatus>(`/api/job/${encodeURIComponent(jobId)}`);
}

/**
 * Poll job đến khi xong.
 * onUpdate được gọi sau mỗi lần đọc trạng thái để UI cập nhật tiến trình.
 */
export async function waitForJob(
  jobId: string,
  onUpdate?: (job: JobStatus) => void,
  intervalMs = 1200,
  timeoutMs = 10 * 60 * 1000,
): Promise<JobStatus> {
  const startedAt = Date.now();

  for (;;) {
    const job = await fetchJob(jobId);
    onUpdate?.(job);

    if (job.status === "done") return job;
    if (job.status === "error") {
      throw new Error(job.error || "Backend báo phân tích thất bại.");
    }

    if (Date.now() - startedAt > timeoutMs) {
      throw new Error("Phân tích quá lâu (> 10 phút). Hãy kiểm tra backend.");
    }

    await delay(intervalMs);
  }
}

/** Trích các khối dòng trùng nhau (dùng cho trang So sánh nếu cần). */
export interface EvidenceBlock {
  line_a: number;
  line_b: number;
  length: number;
  code: string;
  truncated_hint: boolean;
}

export interface EvidenceResponse {
  success: boolean;
  similarity_ratio: number;
  blocks: EvidenceBlock[];
}

export function fetchEvidence(
  codeA: string,
  codeB: string,
): Promise<EvidenceResponse> {
  return fetchJson<EvidenceResponse>("/api/evidence", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code_a: codeA, code_b: codeB }),
  });
}

// ---------------------------------------------------------------------------
// AI: chấm mức độ 1 cặp + tóm tắt đợt quét
// ---------------------------------------------------------------------------
// Cả hai đều chạy nền và trả job_id; UI dùng waitForJob() để poll.
// Kết quả được backend ghi vào SQLite (ai_assessments / ai_summaries).
// ---------------------------------------------------------------------------

export interface AiChatMessage {
  role: "user" | "assistant";
  content: string;
  /** OpenRouter reasoning detail — gửi lại nguyên vẹn ở lượt sau. */
  reasoning_details?: unknown;
}

export interface AiChatResponse {
  success: boolean;
  answer: string;
  model?: string;
  cached?: boolean;
  reasoning_details?: unknown;
}

export interface AiStatus {
  success: boolean;
  configured: boolean;
  model: string;
  reasoning_enabled: boolean;
  project_context_enabled?: boolean;
}

export interface AiAssessRequest {
  file: string;
  /** Chỉ chấm đúng cặp này. Bỏ trống -> chấm các cặp KNN kết luận đạo văn. */
  a?: string;
  b?: string;
  /** Chấm lại cả khi cặp đã có kết quả. */
  force?: boolean;
}

export function requestAiAssess(
  params: AiAssessRequest,
): Promise<{ success: boolean; job_id: string }> {
  return fetchJson<{ success: boolean; job_id: string }>("/api/ai/assess", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
}

export function requestAiChat(
  messages: AiChatMessage[],
  file?: string | null,
): Promise<AiChatResponse> {
  return fetchJson<AiChatResponse>("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, file: file ?? undefined }),
  });
}

export function fetchAiStatus(): Promise<AiStatus> {
  return fetchJson<AiStatus>("/api/ai/status");
}

export function requestAiSummary(
  file: string,
  force = false,
): Promise<{ success: boolean; job_id: string }> {
  return fetchJson<{ success: boolean; job_id: string }>("/api/ai/summary", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file, force }),
  });
}
