import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  FaCodeCompare,
  FaMagnifyingGlass,
  FaSliders,
  FaUpRightAndDownLeftFromCenter,
} from "react-icons/fa6";
import type { Submission } from "../data/mock";
import type { PairFeatures, PairRelation } from "../data/pairRelations";
import {
  findAssessment,
  reviewPriority,
  severityStyle,
  SEVERITY_OPTIONS,
} from "../data/aiAssessment";
import PaginationControl from "../modules/lib/Components/UI/Pagination/PaginationControl";
import ItemsPerPageSelector from "../modules/lib/Components/UI/Selector/ItemsPerPageSelector";
import ScanSelector from "../modules/plagiarism/components/ScanSelector";
import BackendStatus from "../modules/plagiarism/components/BackendStatus";
import ScanSummaryPanel from "../modules/plagiarism/components/ScanSummaryPanel";
import PairEvidenceDrawer from "../modules/plagiarism/components/PairEvidenceDrawer";
import { deleteScan, pruneHistory } from "../api/backend";
import { useBackendData } from "../hooks/useBackendData";

type SortKey = "similarity" | "fileName" | "uploadedAt";
type LabelFilter = "all" | Submission["label"];
type Tab = "submissions" | "pairs";
type KnnFilter = "all" | "flagged" | "clean";
type PairSort = "priority" | "similarity" | "confidence" | "name";

const labelStyle: Record<Submission["label"], { text: string; bg: string; bar: string }> = {
  plagiarism: { text: "text-red-700", bg: "bg-red-50 ring-red-200", bar: "bg-red-600" },
  suspicious: { text: "text-amber-800", bg: "bg-amber-50 ring-amber-200", bar: "bg-amber-500" },
  innocent: { text: "text-stone-700", bg: "bg-stone-100 ring-stone-200", bar: "bg-stone-500" },
};

const labelName = (label: Submission["label"]) =>
  label === "plagiarism" ? "Cần xem lại" : label === "suspicious" ? "Nghi ngờ" : "Không có dấu hiệu";

const clampPercent = (value: number) => Math.min(100, Math.max(0, value));

function FeatureBars({ features }: { features?: PairFeatures }) {
  if (!features) {
    return (
      <p className="text-[11px] text-stone-400">
        Đợt quét cũ chưa lưu phân rã điểm.
      </p>
    );
  }

  const items: Array<[string, number | undefined]> = [
    ["Cosine", features.cosineSimilarity],
    ["Fingerprint", features.fingerprintOverlap],
    ["Token", features.tokenSimilarity],
    ["Cấu trúc", features.structureSimilarity],
  ];

  return (
    <div className="grid gap-2 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label}>
          <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wide text-stone-400">
            <span>{label}</span>
            <span className="text-stone-600">{value === undefined ? "—" : `${value}%`}</span>
          </div>
          <div className="h-1.5 overflow-hidden bg-stone-100" style={{ borderRadius: 999 }}>
            <div
              className="h-full bg-stone-600"
              style={{ width: `${value ?? 0}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ResultsPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("file") ?? undefined;
  const { history, activeFile, analysis, data, loading, error, reload, refresh } =
    useBackendData(requested);

  const tab: Tab = params.get("tab") === "pairs" ? "pairs" : "submissions";

  const query = params.get("q") ?? "";
  const label = (params.get("label") as LabelFilter | null) ?? "all";
  const sort = (params.get("sort") as SortKey | null) ?? "similarity";

  const pairQuery = params.get("pq") ?? "";
  const knn = (params.get("knn") as KnnFilter | null) ?? "all";
  const severityFilter = params.get("sev") ?? "all";
  const minSim = clampPercent(Number(params.get("min") ?? 50));
  const pairSort = (params.get("psort") as PairSort | null) ?? "priority";

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);
  const [pairPage, setPairPage] = useState(1);
  const [pairPerPage, setPairPerPage] = useState(10);
  const [evidencePair, setEvidencePair] = useState<PairRelation | null>(null);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyMessage, setHistoryMessage] = useState<string | null>(null);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value === "") next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const switchTab = (next: Tab) => {
    setParam("tab", next === "pairs" ? "pairs" : "submissions");
  };

  const submissions = useMemo(() => data?.submissions ?? [], [data]);
  const pairs = useMemo(() => data?.pairs ?? [], [data]);
  const rawCodes = useMemo(() => analysis?.raw_codes ?? {}, [analysis]);

  // Cặp có tương đồng cao nhất của từng bài (pairs đã sắp giảm dần).
  const partnerOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of pairs) {
      if (!map.has(p.aId)) map.set(p.aId, p.bId);
      if (!map.has(p.bId)) map.set(p.bId, p.aId);
    }
    return map;
  }, [pairs]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return submissions
      .filter((s) => label === "all" || s.label === label)
      .filter(
        (s) =>
          !q ||
          s.fileName.toLowerCase().includes(q) ||
          s.studentName.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q),
      )
      .sort((a, b) =>
        sort === "similarity"
          ? b.similarity - a.similarity
          : sort === "fileName"
            ? a.fileName.localeCompare(b.fileName)
            : b.uploadedAt.localeCompare(a.uploadedAt),
      );
  }, [submissions, query, label, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  // Gắn nhận định AI vào từng cặp để lọc/sắp xếp theo mức độ.
  const enrichedPairs = useMemo(() => {
    return pairs.map((p) => {
      const found = findAssessment(analysis?.ai_assessments, p.aId, p.bId);
      const severity = found?.assessment.severity;
      return {
        pair: p,
        severity,
        severityCode: severityStyle(severity).code,
        aiConfidence: found?.assessment.confidence_1_10,
        score: reviewPriority(p.similarity, Boolean(p.isPlagiarism), severity),
      };
    });
  }, [pairs, analysis]);

  const filteredPairs = useMemo(() => {
    const q = pairQuery.trim().toLowerCase();

    return enrichedPairs
      .filter(({ pair, severityCode }) => {
        if (pair.similarity < minSim) return false;
        if (knn === "flagged" && !pair.isPlagiarism) return false;
        if (knn === "clean" && pair.isPlagiarism) return false;
        if (severityFilter === "none" && severityCode !== "UNCLEAR") return false;
        if (
          severityFilter !== "all" &&
          severityFilter !== "none" &&
          severityCode !== severityFilter
        ) {
          return false;
        }
        if (
          q &&
          !pair.aName.toLowerCase().includes(q) &&
          !pair.bName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((x, y) => {
        if (pairSort === "similarity") return y.pair.similarity - x.pair.similarity;
        if (pairSort === "confidence")
          return (y.pair.confidence ?? 0) - (x.pair.confidence ?? 0);
        if (pairSort === "name") return x.pair.aName.localeCompare(y.pair.aName);
        return y.score - x.score;
      });
  }, [enrichedPairs, minSim, knn, severityFilter, pairQuery, pairSort]);

  const pairTotalPages = Math.max(1, Math.ceil(filteredPairs.length / pairPerPage));
  const safePairPage = Math.min(pairPage, pairTotalPages);
  const pagedPairs = filteredPairs.slice(
    (safePairPage - 1) * pairPerPage,
    safePairPage * pairPerPage,
  );

  const stats = data?.stats;
  const knnFlagged = pairs.filter((p) => p.isPlagiarism).length;

  const chooseScan = (filename: string) => {
    const next = new URLSearchParams(params);
    next.set("file", filename);
    setParams(next, { replace: true });
    setPage(1);
    setPairPage(1);
  };

  const selectAfterRemoval = (remaining: typeof history) => {
    const next = new URLSearchParams(params);
    const stillThere = remaining.find((h) => h.filename === activeFile);
    const target = stillThere ?? remaining[0];

    if (target) next.set("file", target.filename);
    else next.delete("file");

    setParams(next, { replace: true });
    setPage(1);
    setPairPage(1);
    reload();
  };

  const removeActiveScan = async () => {
    if (!activeFile || historyBusy) return;
    if (!window.confirm(`Xóa vĩnh viễn đợt quét ${activeFile}?`)) return;

    setHistoryBusy(true);
    setHistoryMessage(null);
    try {
      await deleteScan(activeFile);
      const remaining = history.filter((h) => h.filename !== activeFile);
      setHistoryMessage("Đã xóa đợt quét.");
      selectAfterRemoval(remaining);
    } catch (err) {
      setHistoryMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setHistoryBusy(false);
    }
  };

  const pruneOldScans = async () => {
    if (historyBusy) return;
    const keep = 5;
    if (
      !window.confirm(
        `Chỉ giữ ${keep} đợt quét mới nhất? Các đợt cũ hơn sẽ bị xóa vĩnh viễn.`,
      )
    ) {
      return;
    }

    setHistoryBusy(true);
    setHistoryMessage(null);
    try {
      const res = await pruneHistory(keep);
      const remaining = history.slice(0, keep);
      setHistoryMessage(
        res.count > 0
          ? `Đã xóa ${res.count} đợt cũ, giữ lại ${keep} đợt mới nhất.`
          : `Không có đợt nào cần xóa (đang giữ ${history.length} đợt).`,
      );
      selectAfterRemoval(remaining);
    } catch (err) {
      setHistoryMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setHistoryBusy(false);
    }
  };

  const compareHref = (a: string, b: string) =>
    activeFile
      ? `/compare?file=${encodeURIComponent(activeFile)}&a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`
      : "/compare";

  return (
    <div className="space-y-5">
      <div className="space-y-3 border-b border-stone-200 pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">CodePrint / Kết quả</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900">Kết quả quét đạo văn</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-500">
              Xem theo từng bài nộp hoặc theo cặp bài. Cần xem lại khi KNN kết luận đạo văn;
              Nghi ngờ khi tương đồng ≥ 50%.
            </p>
          </div>
          {activeFile && (
            <p className="text-xs text-stone-500">
              Nguồn: <span className="font-mono text-stone-700">{activeFile}</span>
            </p>
          )}
        </div>
        {history.length > 1 && (
          <ScanSelector history={history} value={activeFile} onChange={chooseScan} />
        )}

        {history.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-stone-400">
              {history.length} đợt đã lưu
            </span>
            <button
              type="button"
              disabled={historyBusy || history.length <= 5}
              onClick={pruneOldScans}
              className="rounded-md border border-stone-300 px-2.5 py-1.5 font-medium text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Dọn lịch sử (giữ 5 mới nhất)
            </button>
            {activeFile && (
              <button
                type="button"
                disabled={historyBusy}
                onClick={removeActiveScan}
                className="rounded-md border border-red-200 px-2.5 py-1.5 font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Xóa đợt này
              </button>
            )}
            {historyMessage && (
              <span className="text-stone-500">{historyMessage}</span>
            )}
          </div>
        )}
      </div>

      <BackendStatus
        loading={loading}
        error={error}
        empty={!loading && !error && !data}
        emptyMessage="Chưa có kết quả quét nào."
        onRetry={reload}
      />

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { k: "Tổng bài nộp", v: `${stats?.total ?? 0} bài` },
              { k: "Cần xem lại", v: `${stats?.plagiarism ?? 0} bài` },
              { k: "Tương đồng trung bình", v: `${stats?.average ?? 0}%` },
              { k: "Cặp đã so sánh", v: `${stats?.pairs ?? 0} cặp` },
            ].map((s) => (
              <div key={s.k} className="border border-stone-200 bg-white p-4" style={{ borderRadius: 10 }}>
                <p className="text-xs font-medium uppercase tracking-wide text-stone-400">{s.k}</p>
                <p className="mt-1 font-serif text-2xl font-semibold text-stone-900">{s.v}</p>
              </div>
            ))}
          </div>

          {data.stats && (
            <ScanSummaryPanel
              activeFile={activeFile}
              analysis={analysis}
              pairs={pairs}
              clusters={data.clusters}
              stats={data.stats}
              onRefresh={refresh}
            />
          )}

          {/* Tabs */}
          <div className="flex items-center gap-1 border-b border-stone-200">
            {([
              ["submissions", "Bài nộp", submissions.length],
              ["pairs", "Cặp bài", pairs.length],
            ] as const).map(([key, text, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => switchTab(key)}
                aria-pressed={tab === key}
                className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                  tab === key
                    ? "border-stone-900 text-stone-900"
                    : "border-transparent text-stone-500 hover:text-stone-800"
                }`}
              >
                {text}
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                  {count}
                </span>
              </button>
            ))}
          </div>

          {tab === "submissions" ? (
            <>
              <div className="flex flex-wrap items-center gap-3 border border-stone-200 bg-white p-4" style={{ borderRadius: 10 }}>
                <div className="relative min-w-[220px] flex-1">
                  <FaMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-400" />
                  <input
                    value={query}
                    onChange={(e) => {
                      setParam("q", e.target.value);
                      setPage(1);
                    }}
                    placeholder="Tìm theo tên file..."
                    className="w-full border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-800 focus:border-stone-900 focus:outline-none"
                    style={{ borderRadius: 7 }}
                  />
                </div>
                <select
                  value={label}
                  onChange={(e) => {
                    setParam("label", e.target.value === "all" ? "" : e.target.value);
                    setPage(1);
                  }}
                  className="border border-stone-300 bg-white px-3 py-2.5 text-sm font-medium text-stone-700"
                  style={{ borderRadius: 7 }}
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="plagiarism">Cần xem lại</option>
                  <option value="suspicious">Nghi ngờ</option>
                  <option value="innocent">Không có dấu hiệu</option>
                </select>
                <label className="flex items-center gap-2 text-sm font-medium text-stone-600">
                  <FaSliders className="text-stone-400" />
                  <select
                    value={sort}
                    onChange={(e) => {
                      setParam("sort", e.target.value === "similarity" ? "" : e.target.value);
                      setPage(1);
                    }}
                    className="border border-stone-300 bg-white px-3 py-2.5 text-sm font-medium text-stone-700"
                    style={{ borderRadius: 7 }}
                  >
                    <option value="similarity">Tương đồng cao nhất</option>
                    <option value="fileName">Tên file A–Z</option>
                    <option value="uploadedAt">Mới nhất</option>
                  </select>
                </label>
                <ItemsPerPageSelector value={perPage} onChange={(v) => { setPerPage(v); setPage(1); }} options={[5, 10, 25]} />
              </div>

              <div className="space-y-3">
                {paged.map((s) => {
                  const st = labelStyle[s.label];
                  const partner = partnerOf.get(s.id);
                  const link = partner
                    ? compareHref(s.id, partner)
                    : compareHref(s.id, s.id);
                  return (
                    <div key={s.id} className="flex flex-wrap items-center gap-4 border border-stone-200 bg-white p-4 transition hover:border-stone-300" style={{ borderRadius: 10 }}>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-stone-900">{s.fileName}</p>
                        <p className="mt-0.5 truncate text-xs text-stone-500">
                          {s.studentCode} · {s.language} · {s.size} · Quét ngày {s.uploadedAt}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${st.bg} ${st.text}`}>
                        {labelName(s.label)}
                      </span>
                      <div className="w-52">
                        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px] font-medium text-stone-500">
                          <span>Tương đồng cao nhất</span>
                          <span className="text-stone-800">{s.similarity}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden bg-stone-100" style={{ borderRadius: 999 }}>
                          <div className={`h-full ${st.bar}`} style={{ width: `${s.similarity}%` }} />
                        </div>
                        <p className="mt-1 truncate text-[11px] text-stone-500">
                          {partner ? (
                            <>
                              với{" "}
                              <Link
                                to={compareHref(s.id, partner)}
                                className="font-medium text-stone-800 underline decoration-stone-300 underline-offset-2 hover:text-stone-950"
                              >
                                {partner}
                              </Link>
                            </>
                          ) : (
                            "chưa có cặp nào"
                          )}
                        </p>
                      </div>
                      <Link
                        to={link}
                        className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        <FaCodeCompare /> So sánh
                      </Link>
                    </div>
                  );
                })}
                {paged.length === 0 && (
                  <div className="border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500" style={{ borderRadius: 10 }}>
                    Không tìm thấy bài nộp nào khớp bộ lọc.
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-stone-500">Hiển thị {paged.length} / {filtered.length} bài nộp</p>
                <PaginationControl currentPage={safePage} totalPages={totalPages} onPageChange={setPage} prevLabel="Trước" nextLabel="Sau" ofPagesLabel="trên {total} trang" />
              </div>
            </>
          ) : (
            <>
              {/* Bộ lọc cặp bài */}
              <div className="space-y-3 border border-stone-200 bg-white p-4" style={{ borderRadius: 10 }}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative min-w-[220px] flex-1">
                    <FaMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-400" />
                    <input
                      value={pairQuery}
                      onChange={(e) => {
                        setParam("pq", e.target.value);
                        setPairPage(1);
                      }}
                      placeholder="Tìm theo tên bài A hoặc B..."
                      className="w-full border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-800 focus:border-stone-900 focus:outline-none"
                      style={{ borderRadius: 7 }}
                    />
                  </div>

                  <select
                    value={knn}
                    onChange={(e) => {
                      setParam("knn", e.target.value === "all" ? "" : e.target.value);
                      setPairPage(1);
                    }}
                    className="border border-stone-300 bg-white px-3 py-2.5 text-sm font-medium text-stone-700"
                    style={{ borderRadius: 7 }}
                  >
                    <option value="all">KNN: tất cả</option>
                    <option value="flagged">KNN: đạo văn ({knnFlagged})</option>
                    <option value="clean">KNN: không đạo văn</option>
                  </select>

                  <select
                    value={severityFilter}
                    onChange={(e) => {
                      setParam("sev", e.target.value === "all" ? "" : e.target.value);
                      setPairPage(1);
                    }}
                    className="border border-stone-300 bg-white px-3 py-2.5 text-sm font-medium text-stone-700"
                    style={{ borderRadius: 7 }}
                  >
                    <option value="all">AI: tất cả mức độ</option>
                    {SEVERITY_OPTIONS.map((s) => (
                      <option key={s.code} value={s.code}>{s.label}</option>
                    ))}
                    <option value="none">AI: chưa chấm</option>
                  </select>

                  <label className="flex items-center gap-2 text-sm font-medium text-stone-600">
                    <FaSliders className="text-stone-400" />
                    <select
                      value={pairSort}
                      onChange={(e) => {
                        setParam("psort", e.target.value === "priority" ? "" : e.target.value);
                        setPairPage(1);
                      }}
                      className="border border-stone-300 bg-white px-3 py-2.5 text-sm font-medium text-stone-700"
                      style={{ borderRadius: 7 }}
                    >
                      <option value="priority">Ưu tiên rà soát</option>
                      <option value="similarity">Tương đồng cao nhất</option>
                      <option value="confidence">KNN tin cậy nhất</option>
                      <option value="name">Tên bài A–Z</option>
                    </select>
                  </label>

                  <ItemsPerPageSelector value={pairPerPage} onChange={(v) => { setPairPerPage(v); setPairPage(1); }} options={[10, 25, 50]} />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex min-w-[240px] flex-1 items-center gap-3 text-sm text-stone-600">
                    <span className="shrink-0 text-xs font-medium text-stone-500">
                      Ngưỡng hiển thị: <strong className="text-stone-900">{minSim}%</strong>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={minSim}
                      onChange={(e) => {
                        setParam("min", e.target.value);
                        setPairPage(1);
                      }}
                      className="w-full accent-stone-900"
                      aria-label="Ngưỡng tương đồng hiển thị"
                    />
                  </label>

                  <div className="flex gap-1">
                    {[50, 70, 80, 90].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => {
                          setParam("min", String(v));
                          setPairPage(1);
                        }}
                        className={`rounded-md border px-2 py-1 text-xs font-medium ${
                          minSim === v
                            ? "border-stone-900 bg-stone-900 text-white"
                            : "border-stone-300 text-stone-600 hover:bg-stone-50"
                        }`}
                      >
                        ≥ {v}%
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-stone-400">
                  Ngưỡng này chỉ lọc danh sách đang xem. Kết luận đạo văn vẫn do KNN quyết định;
                  “Nghi ngờ” là tương đồng ≥ 50%.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <p>
                  Hiển thị <strong className="text-stone-800">{filteredPairs.length}</strong> / {pairs.length} cặp
                  · {knnFlagged} cặp KNN kết luận đạo văn
                </p>
                <p>
                  {minSim > 0 ? `Đang ẩn cặp dưới ${minSim}%` : "Đang hiện tất cả mức tương đồng"}
                </p>
              </div>

              <div className="space-y-3">
                {pagedPairs.map(({ pair, severity, aiConfidence }) => {
                  const ai = severity ? severityStyle(severity) : null;
                  return (
                    <div
                      key={pair.id}
                      className="border border-stone-200 bg-white p-4 transition hover:border-stone-300"
                      style={{ borderRadius: 10 }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono text-sm font-semibold text-stone-900">
                            {pair.aName} <span className="text-stone-400">↔</span> {pair.bName}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ring-1 ${
                                pair.isPlagiarism
                                  ? "bg-red-50 text-red-700 ring-red-200"
                                  : "bg-stone-100 text-stone-600 ring-stone-200"
                              }`}
                            >
                              {pair.isPlagiarism ? "KNN: đạo văn" : "KNN: không đạo văn"}
                            </span>
                            {pair.confidence !== undefined && (
                              <span className="text-stone-500">
                                Tin cậy {Math.round(pair.confidence)}%
                              </span>
                            )}
                            {ai && (
                              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ring-1 ${ai.bg} ${ai.text} ${ai.ring}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${ai.dot}`} />
                                AI: {ai.label}
                                {aiConfidence ? ` (${aiConfidence}/10)` : ""}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="font-serif text-2xl font-semibold text-stone-900">{pair.similarity}%</p>
                          <p className="text-[11px] uppercase tracking-wide text-stone-400">tương đồng</p>
                        </div>
                      </div>

                      <div className="mt-3 border-t border-stone-100 pt-3">
                        <FeatureBars features={pair.features} />
                      </div>

                      <div className="mt-3 flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEvidencePair(pair)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                        >
                          <FaUpRightAndDownLeftFromCenter /> Xem bằng chứng
                        </button>
                        <Link
                          to={compareHref(pair.aId, pair.bId)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                        >
                          <FaCodeCompare /> So sánh
                        </Link>
                      </div>
                    </div>
                  );
                })}

                {pagedPairs.length === 0 && (
                  <div className="border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500" style={{ borderRadius: 10 }}>
                    Không có cặp nào khớp bộ lọc. Hạ ngưỡng hiển thị hoặc bỏ bớt điều kiện.
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-stone-500">
                  Hiển thị {pagedPairs.length} / {filteredPairs.length} cặp
                </p>
                <PaginationControl currentPage={safePairPage} totalPages={pairTotalPages} onPageChange={setPairPage} prevLabel="Trước" nextLabel="Sau" ofPagesLabel="trên {total} trang" />
              </div>
            </>
          )}
        </>
      )}

      <PairEvidenceDrawer
        pair={evidencePair}
        rawCodes={rawCodes}
        compareHref={evidencePair ? compareHref(evidencePair.aId, evidencePair.bId) : "/compare"}
        onClose={() => setEvidencePair(null)}
      />
    </div>
  );
}
