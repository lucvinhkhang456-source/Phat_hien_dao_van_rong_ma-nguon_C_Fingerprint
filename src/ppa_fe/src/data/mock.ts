// Kiểu dữ liệu dùng chung cho các trang kết quả.
// Dữ liệu thật được dựng trong src/data/backendAdapter.ts từ backend SQLite.
export interface Submission {
  id: string;
  fileName: string;
  studentCode: string;
  studentName: string;
  className: string;
  language: string;
  label: "plagiarism" | "innocent" | "suspicious";
  similarity: number;
  size: string;
  uploadedAt: string;
  status: "done" | "processing" | "pending";
}

export const languages = [
  { id: "c", label: "C" },
  { id: "cpp", label: "C++" },
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
];
