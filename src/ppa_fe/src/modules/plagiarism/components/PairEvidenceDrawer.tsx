// ============================================================================
// DRAWER BẰNG CHỨNG: xem nhanh các khối dòng trùng nhau của một cặp bài
// ============================================================================
// Dùng POST /api/evidence với raw code đã lưu trong đợt quét. Không cần
// chuyển sang trang So sánh nếu chỉ muốn kiểm tra nhanh một cặp.
// ============================================================================

import { useEffect, useState } from "react";
import {
  FaArrowUpRightFromSquare,
  FaCodeCompare,
  FaSpinner,
  FaTriangleExclamation,
  FaXmark,
} from "react-icons/fa6";
import { Link } from "react-router-dom";
import {
  fetchEvidence,
  type EvidenceBlock,
  type EvidenceResponse,
} from "../../../api/backend";
import type { PairRelation } from "../../../data/pairRelations";

interface Props {
  pair: PairRelation | null;
  rawCodes: Record<string, string>;
  compareHref: string;
  onClose: () => void;
}

export default function PairEvidenceDrawer({
  pair,
  rawCodes,
  compareHref,
  onClose,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<EvidenceResponse | null>(null);

  useEffect(() => {
    if (!pair) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);

    const codeA = rawCodes[pair.aId];
    const codeB = rawCodes[pair.bId];

    if (!codeA || !codeB) {
      setError(
        "Đợt quét này không lưu mã nguồn nên không trích được bằng chứng. Hãy quét lại hoặc mở trang So sánh.",
      );
      setLoading(false);
      return;
    }

    fetchEvidence(codeA, codeB)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pair, rawCodes]);

  useEffect(() => {
    if (!pair) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pair, onClose]);

  if (!pair) return null;

  const blocks: EvidenceBlock[] = data?.blocks ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Đóng bằng chứng"
        onClick={onClose}
        className="absolute inset-0 bg-stone-900/30 backdrop-blur-[1px]"
      />

      <aside
        className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl"
        aria-label="Bằng chứng trùng lặp"
      >
        <header className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
              Bằng chứng trùng lặp
            </p>
            <h2 className="mt-1 truncate font-serif text-xl font-semibold text-stone-900">
              {pair.aName} ↔ {pair.bName}
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Tương đồng {pair.similarity}% ·{" "}
              {pair.isPlagiarism ? "KNN: đạo văn" : "KNN: không kết luận đạo văn"}
              {pair.confidence ? ` · tin cậy ${Math.round(pair.confidence)}%` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="shrink-0 rounded-md p-2 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
          >
            <FaXmark />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {pair.features && (
            <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Cosine", pair.features.cosineSimilarity],
                ["Fingerprint", pair.features.fingerprintOverlap],
                ["Token", pair.features.tokenSimilarity],
                ["Cấu trúc", pair.features.structureSimilarity],
              ].map(([label, value]) => (
                <div
                  key={String(label)}
                  className="border border-stone-200 bg-stone-50 px-3 py-2"
                  style={{ borderRadius: 8 }}
                >
                  <p className="text-[10px] font-medium uppercase tracking-wide text-stone-400">
                    {label}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-stone-800">
                    {value === undefined ? "—" : `${value}%`}
                  </p>
                </div>
              ))}
            </div>
          )}

          {loading && (
            <p className="flex items-center gap-2 py-8 text-sm text-stone-500">
              <FaSpinner className="animate-spin" /> Đang trích các khối dòng trùng nhau…
            </p>
          )}

          {error && (
            <div
              className="flex items-start gap-2 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
              style={{ borderRadius: 8 }}
            >
              <FaTriangleExclamation className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!loading && !error && data && (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                <span>
                  Trùng theo dòng: <strong className="text-stone-800">{Math.round(data.similarity_ratio * 100)}%</strong>
                </span>
                <span>· {blocks.length} khối ≥ 3 dòng</span>
              </div>

              {blocks.length === 0 && (
                <p className="border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500" style={{ borderRadius: 8 }}>
                  Không tìm thấy khối dòng giống nhau đủ dài. Hai bài có thể giống về cấu trúc
                  nhưng khác cách trình bày.
                </p>
              )}

              <div className="space-y-3">
                {blocks.map((block, index) => (
                  <div key={`${block.line_a}-${block.line_b}-${index}`} className="border border-stone-200" style={{ borderRadius: 8 }}>
                    <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 bg-stone-50 px-3 py-2 text-[11px] font-medium text-stone-600">
                      <span className="text-stone-900">Khối {index + 1}</span>
                      <span>· {block.length} dòng</span>
                      <span className="ml-auto font-mono text-stone-500">
                        A: {block.line_a}–{block.line_a + block.length - 1} · B: {block.line_b}–
                        {block.line_b + block.length - 1}
                      </span>
                    </div>
                    <pre className="max-h-64 overflow-auto px-3 py-2 text-xs leading-relaxed text-stone-800">
                      {block.code}
                    </pre>
                    {block.truncated_hint && (
                      <p className="border-t border-stone-100 px-3 py-1.5 text-[11px] text-stone-400">
                        Khối dài đã được rút gọn.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 px-5 py-3">
          <p className="text-[11px] text-stone-400">
            Bằng chứng chỉ để tham khảo; kết luận cuối cùng do giảng viên.
          </p>
          <div className="flex gap-2">
            <Link
              to={compareHref}
              className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <FaCodeCompare /> So sánh đầy đủ
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-md bg-stone-900 px-3 py-2 text-xs font-semibold text-white hover:bg-stone-800"
            >
              <FaArrowUpRightFromSquare /> Đóng
            </button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
