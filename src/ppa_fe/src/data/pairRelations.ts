// Kiểu dữ liệu cạnh nối giữa hai bài nộp.
// Dữ liệu thật được dựng trong src/data/backendAdapter.ts từ pair_results.

/** Phân rã điểm của một cặp (%), để giảng viên hiểu vì sao bị gắn nhãn. */
export interface PairFeatures {
  /** Tương đồng vector token (cosine) — cũng là "similarity" hiển thị. */
  cosineSimilarity: number;
  /** Tỉ lệ trùng fingerprint 5-gram. */
  fingerprintOverlap: number;
  /** Tương đồng chuỗi token. */
  tokenSimilarity: number;
  /** Tương đồng cấu trúc (kết quả cũ có thể không có). */
  structureSimilarity?: number;
}

export interface PairRelation {
  id: string;
  aId: string;
  bId: string;
  aName: string;
  bName: string;
  aStudent: string;
  bStudent: string;
  /** Tương đồng hiển thị (%), lấy từ cosine_similarity * 100. */
  similarity: number;
  /** KNN kết luận cặp này là đạo văn. */
  isPlagiarism?: boolean;
  /** Độ tin cậy của KNN (0..100). */
  confidence?: number;
  /** Phân rã điểm chi tiết (nếu backend trả về). */
  features?: PairFeatures;
}
