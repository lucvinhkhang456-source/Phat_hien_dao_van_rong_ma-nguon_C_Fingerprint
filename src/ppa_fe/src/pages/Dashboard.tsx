import { useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FaArrowRight, FaClock, FaCodeCompare, FaUpload } from "react-icons/fa6";
import type { Submission } from "../data/mock";
import InfoCard from "../modules/lib/Components/UI/cart/InfoCard";
import ClustersCard from "../modules/lib/Components/UI/cart/ClustersCard";
import SubmissionsList from "../modules/lib/Components/UI/list/submitlist";
import ExportButtons from "../modules/plagiarism/components/ExportButtons";
import ScanSelector from "../modules/plagiarism/components/ScanSelector";
import BackendStatus from "../modules/plagiarism/components/BackendStatus";
import { useBackendData } from "../hooks/useBackendData";
import { exportExcel, exportPdf, nowLabel, safeFileName } from "../modules/plagiarism/utils/export";

const levelDot: Record<string, string> = {
  high: "bg-red-600",
  warn: "bg-amber-500",
  ok: "bg-emerald-600",
};

const labelName = (label: Submission["label"]) =>
  label === "plagiarism" ? "Cần xem lại" : label === "suspicious" ? "Nghi ngờ" : "Không có dấu hiệu";

export default function Dashboard() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requested = params.get("file") ?? undefined;

  const { history, activeFile, data, activity, loading, error, reload } =
    useBackendData(requested);

  const submissions = useMemo(() => data?.submissions ?? [], [data]);
  const pairs = useMemo(() => data?.pairs ?? [], [data]);
  const clusters = useMemo(() => data?.clusters ?? [], [data]);
  const stats = data?.stats;

  const sorted = useMemo(
    () => [...submissions].sort((a, b) => b.similarity - a.similarity),
    [submissions],
  );

  const chooseScan = (filename: string) => {
    const next = new URLSearchParams(params);
    next.set("file", filename);
    setParams(next, { replace: true });
  };

  const plag = stats?.plagiarism ?? 0;
  const suspicious = stats?.suspicious ?? 0;
  const innocent = stats?.innocent ?? 0;
  const highest = stats?.highest ?? 0;
  const average = stats?.average ?? 0;

  const resultsLink = activeFile
    ? `/results?file=${encodeURIComponent(activeFile)}`
    : "/results";

  const handleExcel = async () => {
    if (!data) return;

    await exportExcel(safeFileName("codeprint-bao-cao-tong-quan", "xlsx"), [
      {
        name: "Tong quan",
        columns: [
          { header: "Chỉ số", key: "k", width: 28 },
          { header: "Giá trị", key: "v", width: 34 },
        ],
        rows: [
          { k: "Đợt quét", v: activeFile ?? "—" },
          { k: "Tổng bài nộp", v: data.stats.total },
          { k: "Cần xem lại", v: plag },
          { k: "Nghi ngờ", v: suspicious },
          { k: "Không có dấu hiệu", v: innocent },
          { k: "Tương đồng trung bình (%)", v: average },
          { k: "Tương đồng cao nhất (%)", v: highest },
          { k: "Số cặp đã so sánh", v: pairs.length },
          { k: "Xuất lúc", v: nowLabel() },
        ],
      },
      {
        name: "Bai nop",
        columns: [
          { header: "STT", key: "stt", width: 6 },
          { header: "Tệp", key: "file", width: 20 },
          { header: "Mã bài", key: "studentCode", width: 18 },
          { header: "Lớp", key: "className", width: 10 },
          { header: "Ngôn ngữ", key: "language", width: 11 },
          { header: "Trạng thái", key: "status", width: 18 },
          { header: "Tương đồng (%)", key: "similarity", width: 15 },
          { header: "Ngày quét", key: "uploadedAt", width: 12 },
          { header: "Kích thước", key: "size", width: 11 },
        ],
        rows: sorted.map((s, i) => ({
          stt: i + 1,
          file: s.fileName,
          studentCode: s.studentCode,
          className: s.className,
          language: s.language,
          status: labelName(s.label),
          similarity: s.similarity,
          uploadedAt: s.uploadedAt,
          size: s.size,
        })),
      },
      {
        name: "Cap tuong dong",
        columns: [
          { header: "STT", key: "stt", width: 6 },
          { header: "Bài A", key: "aName", width: 20 },
          { header: "Bài B", key: "bName", width: 20 },
          { header: "Tương đồng (%)", key: "similarity", width: 15 },
          { header: "KNN", key: "knn", width: 22 },
          { header: "Độ tin cậy (%)", key: "confidence", width: 15 },
        ],
        rows: pairs.map((p, i) => ({
          stt: i + 1,
          aName: p.aName,
          bName: p.bName,
          similarity: p.similarity,
          knn: p.isPlagiarism ? "Đạo văn" : "Không đạo văn",
          confidence: Math.round(p.confidence ?? 0),
        })),
      },
    ]);
  };

  const handlePdf = () => {
    if (!data) return;

    const ok = exportPdf({
      fileName: safeFileName("codeprint-bao-cao-tong-quan", "pdf"),
      title: "Báo cáo tổng quan đợt quét đạo văn",
      subtitle: activeFile
        ? `Đợt quét ${activeFile}. Tổng hợp kết quả và các cặp bài có mức tương đồng cao.`
        : "Tổng hợp kết quả quét và các cặp bài có mức tương đồng cao.",
      meta: [
        { label: "Phạm vi", value: `${data.stats.total} bài nộp` },
        { label: "Cách phân loại", value: "KNN kết luận + tương đồng ≥ 50%" },
      ],
      summary: [
        { label: "Tổng bài nộp", value: `${data.stats.total}` },
        { label: "Cần xem lại", value: `${plag}`, tone: "danger" },
        { label: "Nghi ngờ", value: `${suspicious}`, tone: "warn" },
        { label: "Không dấu hiệu", value: `${innocent}`, tone: "ok" },
        { label: "Tương đồng TB", value: `${average}%` },
        { label: "Cao nhất", value: `${highest}%` },
      ],
      tables: [
        {
          title: "Các cặp KNN kết luận đạo văn",
          columns: ["STT", "Bài A", "Bài B", "Tương đồng", "KNN"],
          align: ["right", "left", "left", "right", "left"],
          rows: pairs.filter((p) => p.isPlagiarism).map((p, i) => [
            String(i + 1),
            p.aName,
            p.bName,
            `${p.similarity}%`,
            p.isPlagiarism ? "Đạo văn" : "Không đạo văn",
          ]),
          note: "Chỉ gồm cặp KNN kết luận đạo văn, sắp xếp theo mức tương đồng giảm dần.",
        },
        {
          title: "Danh sách bài nộp",
          columns: ["STT", "Tệp", "Mã bài", "Lớp", "Tương đồng", "Trạng thái"],
          align: ["right", "left", "left", "left", "right", "left"],
          rows: sorted.map((s, i) => [
            String(i + 1),
            s.fileName,
            s.studentCode,
            s.className,
            `${s.similarity}%`,
            labelName(s.label),
          ]),
        },
      ],
      footerNote: "CodePrint · Báo cáo tổng quan đợt quét",
    });

    if (!ok) {
      window.alert("Trình duyệt đã chặn cửa sổ in. Hãy cho phép popup của trang rồi thử lại.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3 border-b border-stone-200 pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">CodePrint / Tổng quan</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900">Tổng quan đợt quét</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-500">
              Theo dõi số bài nộp, mức tương đồng cao nhất và các nhóm bài cần xem lại trước khi chấm.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ExportButtons onExcel={handleExcel} onPdf={handlePdf} />
            <Link
              to="/upload"
              className="inline-flex items-center gap-2 rounded-md bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800"
            >
              <FaUpload /> Nạp bài nộp
            </Link>
            <Link
              to={resultsLink}
              className="inline-flex items-center gap-2 rounded-md border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              <FaCodeCompare /> So sánh
            </Link>
          </div>
        </div>
        {history.length > 1 && (
          <ScanSelector history={history} value={activeFile} onChange={chooseScan} />
        )}
      </div>

      <BackendStatus
        loading={loading}
        error={error}
        empty={!loading && !error && !data}
        emptyMessage="Chưa có đợt quét nào trong cơ sở dữ liệu."
        onRetry={reload}
      />

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <InfoCard title="Tổng bài nộp" value={data.stats.total} valueSuffix="bài" icon={<span className="font-serif text-3xl font-semibold text-stone-900">{data.stats.total}</span>} iconBgColor="bg-white" valueColor="text-stone-900" showLink={false} />
            <InfoCard title="Cần xem lại" value={plag} valueSuffix="bài" icon={<span className="font-serif text-3xl font-semibold text-red-700">{plag}</span>} iconBgColor="bg-white" valueColor="text-red-700" showLink={false} />
            <InfoCard title="Tương đồng cao nhất" value={highest} valueSuffix="%" icon={<span className="font-serif text-3xl font-semibold text-stone-900">{highest}%</span>} iconBgColor="bg-white" valueColor="text-stone-900" showLink={false} />
            <InfoCard title="Cặp tương đồng" value={pairs.length} valueSuffix="cặp" icon={<span className="font-serif text-3xl font-semibold text-stone-900">{pairs.length}</span>} iconBgColor="bg-white" valueColor="text-stone-900" showLink={false} />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <SubmissionsList
                title="Bài nộp gần đây"
                description="Các bài nộp có mức tương đồng cao nhất trong đợt quét đang xem."
                submissions={sorted.map((s) => ({ id: s.id, fileName: s.fileName, label: s.label, similarity: s.similarity }))}
                maxDisplayItems={6}
                viewAllText="Xem tất cả"
                viewAllCount={sorted.length}
                plagiarismColor="text-red-700"
                innocentColor="text-stone-700"
                customLabels={{
                  suspicious: { color: "text-amber-800", bgColor: "bg-amber-500" },
                }}
                cardBgColor="bg-white"
                onViewAllClick={() => navigate(resultsLink)}
              />
            </div>
            <div className="space-y-6">
              {clusters.length > 0 ? (
                <ClustersCard
                  title="Cụm liên kết"
                  description="Các bài nộp được gom theo mức tương đồng từ 50% trở lên."
                  submissionsLabel="Số bài trong cụm"
                  clusters={clusters}
                  maxDisplayClusters={4}
                  cardBgColor="bg-white"
                  clusterBgColor="bg-stone-900"
                  showViewAll={false}
                  onClusterClick={() =>
                    navigate(
                      activeFile
                        ? `/relations?file=${encodeURIComponent(activeFile)}`
                        : "/relations",
                    )
                  }
                />
              ) : (
                <div className="border border-stone-200 bg-white p-5" style={{ borderRadius: 10 }}>
                  <h3 className="text-sm font-semibold text-stone-900">Cụm liên kết</h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-500">
                    Chưa có cặp bài nào đạt ngưỡng 50% để tạo thành cụm.
                  </p>
                </div>
              )}
              <div className="border border-stone-200 bg-white p-5" style={{ borderRadius: 10 }}>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                  <FaClock className="text-stone-400" /> Hoạt động gần đây
                </h3>
                <ul className="mt-4 space-y-4">
                  {activity.map((a) => (
                    <li key={a.id} className="flex gap-3 text-sm">
                      <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${levelDot[a.level]}`} />
                      <span>
                        <span className="block leading-relaxed text-stone-700">{a.text}</span>
                        <span className="mt-0.5 block text-xs text-stone-400">{a.time}</span>
                      </span>
                    </li>
                  ))}
                  {activity.length === 0 && (
                    <li className="text-sm text-stone-500">Chưa có hoạt động nào được ghi nhận.</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { to: "/upload", title: "Nạp bài nộp mới", desc: "Tải lên file, thư mục hoặc zip để chạy một đợt quét." },
          { to: "/compare", title: "So sánh hai đoạn code", desc: "Đối chiếu trực tiếp và xem chỗ giống, chỗ khác." },
          { to: "/clusters", title: "Mô hình cụm", desc: "Gom các file đã import thành nhóm theo đặc điểm viết code." },
          { to: resultsLink, title: "Xem kết quả chi tiết", desc: "Lọc theo nhãn, tìm kiếm và sắp xếp theo mức tương đồng." },
        ].map((c) => (
          <Link key={c.to} to={c.to} className="group border border-stone-200 bg-white p-5 transition hover:border-stone-300" style={{ borderRadius: 10 }}>
            <h3 className="font-semibold text-stone-900">{c.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-500">{c.desc}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-stone-900">
              Mở <FaArrowRight className="text-xs transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
