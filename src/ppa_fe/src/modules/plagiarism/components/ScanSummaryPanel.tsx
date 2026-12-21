// ============================================================================
// PANEL "TÓM TẮT ĐỢT QUÉT" + XẾP HẠNG ƯU TIÊN RÀ SOÁT
// ============================================================================
// - Số liệu tất định lấy từ kết quả detector (không nhờ AI tính).
// - Phần văn bản tóm tắt do AI sinh (POST /api/ai/summary) và lưu vào
//   bảng ai_summaries; nếu chưa có hoặc gọi lỗi, backend trả bản máy tổng hợp.
// - Danh sách ưu tiên: KNN kết luận -> mức độ AI -> cosine.
// ============================================================================

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowRight,
  FaListCheck,
  FaRobot,
  FaSpinner,
  FaTriangleExclamation,
} from "react-icons/fa6";
import {
  requestAiSummary,
  waitForJob,
  type BackendAiSummary,
  type BackendAnalysis,
  type JobStatus,
} from "../../../api/backend";
import type { PairRelation } from "../../../data/pairRelations";
import type { ClusterInfo, DerivedStats } from "../../../data/backendAdapter";
import {
  findAssessment,
  reviewPriority,
  severityStyle,
} from "../../../data/aiAssessment";

interface Props {
  activeFile: string | null;
  analysis: BackendAnalysis | null;
  pairs: PairRelation[];
  clusters: ClusterInfo[];
  stats: DerivedStats;
  onRefresh: () => void;
}

export default function ScanSummaryPanel({
  activeFile,
  analysis,
  pairs,
  clusters,
  stats,
  onRefresh,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Kết quả vừa tạo chỉ dùng cho đúng đợt quét đã tạo ra nó. Sau này đổi
  // đợt thì panel tự quay về ai_summary trong DB thay vì reset state.
  const [liveSummary, setLiveSummary] = useState<{
    file: string;
    value: BackendAiSummary;
  } | null>(null);

  const assessments = analysis?.ai_assessments;
  const summary =
    liveSummary?.file === activeFile
      ? liveSummary.value
      : (analysis?.ai_summary ?? null);

  const plagPairs = pairs.filter((p) => p.isPlagiarism).length;
  const suspiciousPairs = pairs.filter((p) => p.similarity >= 50).length;
  const largestCluster = clusters.reduce((m, c) => Math.max(m, c.count), 0);

  // Đếm phân bố mức độ AI đã chấm (nếu có).
  const severityCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const value of Object.values(assessments ?? {})) {
      const style = severityStyle(value.severity);
      counts.set(style.code, (counts.get(style.code) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([code, count]) => ({ style: severityStyle(code), count }))
      .sort((x, y) => y.style.rank - x.style.rank);
  }, [assessments]);

  const assessedCount = Object.keys(assessments ?? {}).length;

  // Xếp hạng cặp nên xem trước.
  const ranked = useMemo(() => {
    return pairs
      .map((p) => {
        const found = findAssessment(assessments, p.aId, p.bId);
        const severity = found?.assessment.severity;
        return {
          pair: p,
          severity,
          score: reviewPriority(p.similarity, Boolean(p.isPlagiarism), severity),
        };
      })
      .sort((x, y) => y.score - x.score)
      .slice(0, 5);
  }, [pairs, assessments]);

  const runSummary = async (force: boolean) => {
    if (!activeFile || busy) return;

    setBusy(true);
    setError(null);
    setMessage("Đang tổng hợp số liệu đợt quét…");

    try {
      const { job_id } = await requestAiSummary(activeFile, force);
      const job = await waitForJob(job_id, (status: JobStatus) => {
        if (status.message) setMessage(status.message);
      });

      if (job.summary) setLiveSummary({ file: activeFile, value: job.summary });
      setMessage(job.message ?? "Đã lưu bản tóm tắt.");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setMessage(null);
    } finally {
      setBusy(false);
    }
  };

  const sourceIsAi = (summary?.source ?? "ai") === "ai";

  return (
    <section
      className="border border-stone-200 bg-white"
      style={{ borderRadius: 10 }}
      aria-label="Tóm tắt đợt quét"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
          <FaListCheck className="text-stone-500" /> Tóm tắt đợt quét
        </h2>
        {summary && (
          <span className="flex flex-wrap items-center gap-2 text-[11px] text-stone-400">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ring-1 ${
                sourceIsAi
                  ? "bg-violet-50 text-violet-700 ring-violet-200"
                  : "bg-stone-100 text-stone-600 ring-stone-200"
              }`}
            >
              {sourceIsAi ? <FaRobot /> : null}
              {sourceIsAi ? "AI tổng hợp" : "Máy tổng hợp"}
            </span>
            {summary.created_at && <span>· {summary.created_at}</span>}
          </span>
        )}
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-[1.1fr_1fr]">
        {/* Số liệu tất định + văn bản tóm tắt */}
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              { k: "Cặp cần xem lại", v: `${plagPairs}`, accent: "text-red-700" },
              { k: "Cặp tương đồng ≥50%", v: `${suspiciousPairs}`, accent: "text-amber-700" },
              { k: "Cặp đã chấm AI", v: `${assessedCount}/${pairs.length}`, accent: "text-stone-900" },
              { k: "Tương đồng cao nhất", v: `${stats.highest}%`, accent: "text-stone-900" },
              { k: "Trung bình", v: `${stats.average}%`, accent: "text-stone-900" },
              {
                k: "Cụm liên kết",
                v: clusters.length ? `${clusters.length} (lớn nhất ${largestCluster})` : "0",
                accent: "text-stone-900",
              },
            ].map((item) => (
              <div key={item.k} className="border border-stone-100 bg-stone-50 px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-stone-400">
                  {item.k}
                </p>
                <p className={`mt-0.5 font-serif text-lg font-semibold ${item.accent}`}>
                  {item.v}
                </p>
              </div>
            ))}
          </div>

          {severityCounts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-stone-500">Mức độ AI:</span>
              {severityCounts.map(({ style, count }) => (
                <span
                  key={style.code}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${style.bg} ${style.text} ${style.ring}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                  {style.label} · {count}
                </span>
              ))}
            </div>
          )}

          {summary?.summary ? (
            <div className="border-l-2 border-stone-300 pl-3">
              <p className="text-sm leading-relaxed text-stone-700">{summary.summary}</p>
              <p className="mt-1.5 text-[11px] text-stone-400">
                Gợi ý hỗ trợ rà soát, không thay thế kết luận của giảng viên.
              </p>
            </div>
          ) : (
            <p className="text-sm text-stone-500">
              Chưa có bản tóm tắt cho đợt quét này. Bấm nút để hệ thống tổng hợp
              số liệu và viết nhận xét ngắn.
            </p>
          )}

          {busy && message && (
            <p className="flex items-center gap-2 text-xs text-stone-600">
              <FaSpinner className="animate-spin text-stone-400" /> {message}
            </p>
          )}

          {!busy && message && !error && (
            <p className="text-xs text-emerald-700">{message}</p>
          )}

          {error && (
            <div className="flex items-start gap-2 border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <FaTriangleExclamation className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!activeFile || busy}
              onClick={() => runSummary(Boolean(summary))}
              title={summary ? "Ghi đè bản tóm tắt đã lưu" : undefined}
              className="inline-flex items-center gap-2 rounded-md bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-40"
            >
              {busy ? (
                <>
                  <FaSpinner className="animate-spin" /> Đang tóm tắt…
                </>
              ) : (
                <>
                  <FaRobot /> {summary ? "Tạo lại tóm tắt" : "AI tóm tắt đợt quét"}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Ưu tiên rà soát */}
        <div className="min-w-0">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-stone-900">Ưu tiên rà soát</h3>
            <span className="text-[10px] text-stone-400">KNN → mức độ AI → tương đồng</span>
          </div>

          <ol className="space-y-1.5">
            {ranked.map(({ pair, severity }, index) => {
              const style = severity ? severityStyle(severity) : null;
              const href = activeFile
                ? `/compare?file=${encodeURIComponent(activeFile)}&a=${encodeURIComponent(pair.aId)}&b=${encodeURIComponent(pair.bId)}`
                : "/compare";
              return (
                <li key={pair.id}>
                  <Link
                    to={href}
                    className="group flex items-center gap-3 border border-stone-200 bg-white px-3 py-2 transition hover:border-stone-400 hover:bg-stone-50"
                    style={{ borderRadius: 8 }}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-stone-900 text-[11px] font-semibold text-white">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-stone-900">
                        {pair.aName} ↔ {pair.bName}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-stone-500">
                        <span className="font-semibold text-stone-700">{pair.similarity}%</span>
                        {pair.isPlagiarism && (
                          <span className="rounded-full bg-red-50 px-1.5 py-0.5 font-semibold text-red-700 ring-1 ring-red-200">
                            KNN: đạo văn
                          </span>
                        )}
                        {style && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 font-semibold ring-1 ${style.bg} ${style.text} ${style.ring}`}
                          >
                            {style.label}
                          </span>
                        )}
                      </span>
                    </span>
                    <FaArrowRight className="shrink-0 text-xs text-stone-300 group-hover:text-stone-600" />
                  </Link>
                </li>
              );
            })}

            {ranked.length === 0 && (
              <li className="border border-dashed border-stone-200 px-3 py-6 text-center text-xs text-stone-500">
                Chưa có cặp nào để xếp hạng.
              </li>
            )}
          </ol>
        </div>
      </div>
    </section>
  );
}
