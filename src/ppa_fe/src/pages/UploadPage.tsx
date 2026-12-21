import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaCheck, FaSpinner, FaTriangleExclamation } from "react-icons/fa6";
import UploadDropzone, { type UploadedFile } from "../modules/plagiarism/components/UploadDropzone";
import { uploadFiles, waitForJob } from "../api/backend";

const steps = ["Chọn file", "Đang quét", "Hoàn tất"];

/** Gộp các entry cùng nguồn (các file trong một zip) thành đúng file gốc để gửi. */
function collectRawFiles(entries: UploadedFile[]): File[] {
  const unique = new Map<string, File>();
  for (const entry of entries) {
    const file = entry.rawFile;
    if (!file) continue;
    const key = `${file.name}::${file.size}::${file.lastModified}`;
    if (!unique.has(key)) unique.set(key, file);
  }
  return [...unique.values()];
}

export default function UploadPage() {
  const navigate = useNavigate();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [resultFile, setResultFile] = useState<string | null>(null);

  const startScan = async () => {
    const rawFiles = collectRawFiles(files);
    if (rawFiles.length === 0) {
      setError("Không tìm thấy file gốc để gửi lên backend. Hãy chọn lại file.");
      return;
    }

    setScanning(true);
    setError(null);
    setProgress(5);
    setStep(1);

    try {
      const upload = await uploadFiles(rawFiles);
      setProgress(20);

      const job = await waitForJob(upload.job_id, (status) => {
        if (status.status === "running") {
          setProgress((p) => Math.min(90, Math.max(p + 4, 28)));
        }
      });

      setProgress(100);
      setScanning(false);
      setStep(2);
      setResultFile(job.filename ?? null);

      const target = job.filename
        ? `/results?file=${encodeURIComponent(job.filename)}`
        : "/results";
      window.setTimeout(() => navigate(target), 900);
    } catch (err) {
      setScanning(false);
      setProgress(0);
      setStep(0);
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="border-b border-stone-200 pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">CodePrint / Bài nộp</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900">Nạp bài nộp để quét</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-500">
          Có thể nạp nhiều file code, cả thư mục hoặc file zip. Hệ thống tự tách nội dung zip
          thành danh sách file riêng và tự đổi tên nếu hai file trùng tên. Mỗi lần quét mới
          sẽ tự dọn bớt lịch sử cũ (giữ 10 đợt gần nhất).
        </p>
      </div>

      {/* Steps */}
      <ol className="flex items-center gap-3">
        {steps.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2.5">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                i < step
                  ? "border-stone-900 bg-stone-900 text-white"
                  : i === step
                    ? "border-stone-900 bg-white text-stone-900"
                    : "border-stone-300 bg-white text-stone-400"
              }`}
            >
              {i < step ? <FaCheck className="h-3 w-3" /> : i + 1}
            </span>
            <span className={`hidden text-[13px] font-medium sm:block ${i === step ? "text-stone-900" : "text-stone-400"}`}>{s}</span>
            {i < steps.length - 1 && <span className="mx-1 h-px flex-1 bg-stone-200" />}
          </li>
        ))}
      </ol>

      <section className="border border-stone-200 bg-white p-5 sm:p-8" style={{ borderRadius: 10 }}>
        {step === 0 && (
          <>
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-stone-900">Chọn file</h2>
                <p className="mt-1 text-sm text-stone-500">Kéo thả vào ô bên dưới, hoặc nhấn để duyệt từ máy.</p>
              </div>
              <p className="text-xs text-stone-500">.c .cpp .h .hpp .zip · tối đa 100 MB</p>
            </div>
            <UploadDropzone files={files} onFilesChange={setFiles} />

            {error && (
              <div className="mt-4 flex items-start gap-2 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" style={{ borderRadius: 8 }}>
                <FaTriangleExclamation className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-7 flex items-center justify-between border-t border-stone-100 pt-5">
              <p className="text-xs text-stone-500">{files.length ? `Đã có ${files.length} file sẵn sàng` : "Chưa chọn file nào"}</p>
              <button
                disabled={files.length === 0 || scanning}
                onClick={startScan}
                className="inline-flex items-center gap-2 rounded-md bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {scanning ? <FaSpinner className="animate-spin" /> : null} Bắt đầu quét
              </button>
            </div>
          </>
        )}

        {step >= 1 && (
          <div className="py-10 text-center">
            {scanning ? (
              <>
                <FaSpinner className="mx-auto h-8 w-8 animate-spin text-stone-700" />
                <h2 className="mt-4 text-base font-semibold text-stone-900">Đang quét {files.length} bài nộp</h2>
                <p className="mt-1 text-sm text-stone-500">Đang gửi file lên backend, phân tích cấu trúc và tính mức tương đồng.</p>
                <div className="mx-auto mt-6 h-1.5 w-full max-w-sm overflow-hidden bg-stone-100" style={{ borderRadius: 999 }}>
                  <div className="h-full bg-stone-900 transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
                <p className="mt-2 text-sm font-medium text-stone-600">{progress}%</p>
              </>
            ) : (
              <>
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                  <FaCheck className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-base font-semibold text-stone-900">Đã quét xong</h2>
                <p className="mt-1 text-sm text-stone-500">
                  {resultFile ? `Kết quả đã lưu: ${resultFile}. Đang mở trang kết quả…` : "Đang mở trang kết quả…"}
                </p>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
