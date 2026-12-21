// ============================================================================
// ADAPTER: dữ liệu backend (SQLite) -> model mà UI đang dùng
// ============================================================================
// Backend chỉ lưu tên chương trình (programA.cpp...), các cặp so sánh và
// raw code. UI (Dashboard/Results/Relations/Compare) lại cần Submission và
// PairRelation. File này chịu trách nhiệm chuyển đổi duy nhất một lần, nhờ đó
// các trang không phải biết chi tiết JSON backend.
//
// Quy ước hiển thị:
//   - similarity (%) = cosine_similarity * 100 (làm tròn)
//   - nhãn "plagiarism" nếu cặp KNN kết luận đạo văn
//   - nhãn "suspicious" nếu cosine >= 0.5
//   - còn lại "innocent"
// ============================================================================

import type {
  BackendAnalysis,
  BackendPairResult,
  HistoryItem,
} from "../api/backend";
import type { Submission } from "./mock";
import type { PairRelation } from "./pairRelations";

export type ActivityLevel = "high" | "warn" | "ok";

export interface ActivityItem {
  id: string;
  text: string;
  time: string;
  level: ActivityLevel;
}

export interface ClusterInfo {
  id: string;
  count: number;
  label?: string;
}

export interface DerivedStats {
  total: number;
  plagiarism: number;
  suspicious: number;
  innocent: number;
  highest: number;
  average: number;
  pairs: number;
}

export interface DerivedAnalysis {
  submissions: Submission[];
  pairs: PairRelation[];
  clusters: ClusterInfo[];
  stats: DerivedStats;
  rawCodes: Record<string, string>;
}

const SUSPICIOUS_RATIO = 0.5;
const CLUSTER_THRESHOLD = 50;

// ---------------------------------------------------------------------------
// Tiện ích nhỏ
// ---------------------------------------------------------------------------

const extensionOf = (name: string) => {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
};

const stemOf = (name: string) => {
  const base = name.split(/[\\/]/).pop() ?? name;
  const i = base.lastIndexOf(".");
  return i > 0 ? base.slice(0, i) : base;
};

const LANGUAGE_BY_EXT: Record<string, string> = {
  ".c": "C",
  ".h": "C/C++",
  ".cc": "C++",
  ".cpp": "C++",
  ".cxx": "C++",
  ".hpp": "C++",
  ".py": "Python",
  ".java": "Java",
  ".js": "JavaScript",
  ".jsx": "JavaScript",
  ".ts": "TypeScript",
  ".tsx": "TypeScript",
  ".go": "Go",
  ".rs": "Rust",
  ".rb": "Ruby",
  ".php": "PHP",
  ".swift": "Swift",
  ".kt": "Kotlin",
  ".cs": "C#",
};

export const languageOf = (name: string) =>
  LANGUAGE_BY_EXT[extensionOf(name)] ?? "Khác";

const formatBytes = (text: string) => {
  const bytes = new TextEncoder().encode(text).length;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const dateOf = (meta: BackendAnalysis["meta"]) => {
  const stamp = meta?.display_time || meta?.created_at || "";
  return stamp.includes(" ") ? stamp.split(" ")[0] : stamp.slice(0, 10);
};

const percent = (ratio: number | undefined | null) =>
  Math.round(Math.max(0, Math.min(1, ratio ?? 0)) * 100);

// ---------------------------------------------------------------------------
// Chuyển đổi chính
// ---------------------------------------------------------------------------

export function deriveAnalysis(analysis: BackendAnalysis): DerivedAnalysis {
  const results: BackendPairResult[] = analysis.results ?? [];
  const rawCodes = analysis.raw_codes ?? {};
  const uploadedAt = dateOf(analysis.meta);

  // Tập tên chương trình: lấy hợp của raw code và các cặp kết quả, phòng khi
  // file không xuất hiện trong cặp nào (ví dụ đợt quét chỉ có 1 bài).
  const names = new Set<string>(Object.keys(rawCodes));
  for (const r of results) {
    names.add(r.program_a);
    names.add(r.program_b);
  }

  // Tập chương trình bị KNN kết luận đạo văn.
  const flagged = new Set<string>();
  const bestRatio = new Map<string, number>();

  for (const r of results) {
    const ratio = r.features?.cosine_similarity ?? 0;
    for (const name of [r.program_a, r.program_b]) {
      bestRatio.set(name, Math.max(bestRatio.get(name) ?? 0, ratio));
      if (r.knn?.is_plagiarism === true) flagged.add(name);
    }
  }

  const submissions: Submission[] = [...names].map((name) => {
    const best = bestRatio.get(name) ?? 0;
    const label: Submission["label"] = flagged.has(name)
      ? "plagiarism"
      : best >= SUSPICIOUS_RATIO
        ? "suspicious"
        : "innocent";

    const stem = stemOf(name);

    return {
      id: name,
      fileName: name,
      // Backend hiện chỉ có tên file, không có hồ sơ sinh viên. Dùng stem làm
      // định danh để giao diện vẫn hiển thị được thay vì bịa dữ liệu.
      studentCode: stem,
      studentName: stem,
      className: "—",
      language: languageOf(name),
      label,
      similarity: percent(best),
      size: rawCodes[name] !== undefined ? formatBytes(rawCodes[name]) : "—",
      uploadedAt,
      status: "done",
    };
  });

  const byId = new Map(submissions.map((s) => [s.id, s]));

  const pairs: PairRelation[] = results
    .map((r) => {
      const a = byId.get(r.program_a);
      const b = byId.get(r.program_b);
      return {
        id: `${r.program_a}::${r.program_b}`,
        aId: r.program_a,
        bId: r.program_b,
        aName: r.program_a,
        bName: r.program_b,
        aStudent: a?.studentName ?? stemOf(r.program_a),
        bStudent: b?.studentName ?? stemOf(r.program_b),
        similarity: percent(r.features?.cosine_similarity),
        isPlagiarism: r.knn?.is_plagiarism === true,
        confidence: r.knn?.confidence ?? 0,
        features: r.features
          ? {
              cosineSimilarity: percent(r.features.cosine_similarity),
              fingerprintOverlap: percent(r.features.fingerprint_overlap),
              tokenSimilarity: percent(r.features.token_similarity),
              structureSimilarity:
                r.features.structure_similarity === undefined
                  ? undefined
                  : percent(r.features.structure_similarity),
            }
          : undefined,
      };
    })
    .sort((x, y) => y.similarity - x.similarity);

  submissions.sort(
    (x, y) =>
      y.similarity - x.similarity || x.fileName.localeCompare(y.fileName),
  );

  const plagiarism = submissions.filter((s) => s.label === "plagiarism").length;
  const suspicious = submissions.filter((s) => s.label === "suspicious").length;
  const innocent = submissions.filter((s) => s.label === "innocent").length;
  const highest = submissions.reduce((m, s) => Math.max(m, s.similarity), 0);
  const average = submissions.length
    ? Math.round(
        submissions.reduce((sum, s) => sum + s.similarity, 0) /
          submissions.length,
      )
    : 0;

  return {
    submissions,
    pairs,
    clusters: buildClusters(submissions, pairs),
    stats: {
      total: submissions.length,
      plagiarism,
      suspicious,
      innocent,
      highest,
      average,
      pairs: pairs.length,
    },
    rawCodes,
  };
}

// ---------------------------------------------------------------------------
// Cụm liên kết (union-find) — dùng cho Dashboard/Relations
// ---------------------------------------------------------------------------

export function buildClusters(
  submissions: Submission[],
  pairs: PairRelation[],
  threshold = CLUSTER_THRESHOLD,
): ClusterInfo[] {
  const parent = new Map(submissions.map((s) => [s.id, s.id]));

  const find = (x: string): string => {
    const p = parent.get(x) ?? x;
    if (p === x) return x;
    const root = find(p);
    parent.set(x, root);
    return root;
  };

  const strongPairs = pairs.filter((p) => p.similarity >= threshold);

  for (const p of strongPairs) {
    if (!parent.has(p.aId) || !parent.has(p.bId)) continue;
    parent.set(find(p.aId), find(p.bId));
  }

  const groups = new Map<string, string[]>();
  for (const s of submissions) {
    const root = find(s.id);
    const arr = groups.get(root) ?? [];
    arr.push(s.id);
    groups.set(root, arr);
  }

  return [...groups.values()]
    .filter((ids) => ids.length > 1)
    .map((ids, index) => {
      const maxSim = strongPairs.reduce((m, p) => {
        const inside = ids.includes(p.aId) && ids.includes(p.bId);
        return inside ? Math.max(m, p.similarity) : m;
      }, 0);
      return {
        id: `cluster-${index + 1}`,
        count: ids.length,
        label: `Cụm ${index + 1} · tương đồng tối đa ${maxSim}%`,
      };
    })
    .sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------------------
// Hoạt động gần đây — suy ra từ lịch sử quét, không dùng dữ liệu cứng
// ---------------------------------------------------------------------------

export function buildActivity(
  history: HistoryItem[],
  pairs: PairRelation[],
): ActivityItem[] {
  const items: ActivityItem[] = [];

  const top = pairs[0];
  if (top && top.similarity >= 80) {
    items.push({
      id: `pair-${top.id}`,
      text: `${top.aName} và ${top.bName} tương đồng ${top.similarity}%${top.isPlagiarism ? " (KNN: đạo văn)" : ""}`,
      time: "Trong đợt quét đang xem",
      level: top.isPlagiarism ? "high" : "warn",
    });
  }

  for (const h of history.slice(0, 3)) {
    items.push({
      id: `history-${h.filename}`,
      text:
        h.plagiarism_pairs > 0
          ? `Đợt quét ${h.display_time}: ${h.total_programs} bài, ${h.plagiarism_pairs} cặp cần xem lại`
          : `Đợt quét ${h.display_time}: ${h.total_programs} bài, không phát hiện cặp đạo văn`,
      time: h.display_time,
      level: h.plagiarism_pairs > 0 ? "warn" : "ok",
    });
  }

  return items.slice(0, 5);
}
