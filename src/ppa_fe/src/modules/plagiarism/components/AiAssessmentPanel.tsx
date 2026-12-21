// ============================================================================
// PANEL "NHẬN ĐỊNH AI" CHO MỘT CẶP BÀI
// ============================================================================
// - Hiển thị ai_assessments đã lưu trong SQLite (severity + giải thích).
// - Nút gọi POST /api/ai/assess cho đúng cặp đang xem, poll job, rồi báo
//   trang cha tải lại dữ liệu.
// - AI chỉ DIỄN GIẢI bằng chứng; con số vẫn do detector/KNN quyết định.
// ============================================================================

import { useState } from "react";
import { FaRobot, FaSpinner, FaTriangleExclamation } from "react-icons/fa6";
import {
  requestAiAssess,
  waitForJob,
  type BackendAiAssessment,
  type JobStatus,
} from "../../../api/backend";
import {
  findAssessment,
  formatAssessedAt,
  severityStyle,
} from "../../../data/aiAssessment";

interface Props {
  /** File đợt quét đang xem (khoá trong SQLite). */
  file: string | null;
  aName: string;
  bName: string;
  /** Assessment đã có trong DB cho cặp này (nếu có). */
  assessment: BackendAiAssessment | null;
  /** Gọi sau khi backend đã ghi kết quả mới. */
  onSaved: () => void;
}

export default function AiAssessmentPanel({
  file,
  aName,
  bName,
  assessment,
  onSaved,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Kết quả vừa chấm chỉ dùng cho đúng cặp + đợt quét đã tạo ra nó.
  // Sau này đổi cặp/đợt thì panel tự quay về assessment trong DB thay vì
  // phải reset state trong effect.
  const [live, setLive] = useState<{
    key: string;
    value: BackendAiAssessment;
  } | null>(null);

  const liveKey = `${file ?? ""}|${aName}|${bName}`;
  const effective = live?.key === liveKey ? live.value : assessment;
  const style = severityStyle(effective?.severity);
  const confidence = effective?.confidence_1_10 ?? 0;
  const assessedAt = formatAssessedAt(effective?.assessed_at);

  const run = async (force: boolean) => {
    if (!file || busy) return;

    setBusy(true);
    setError(null);
    setMessage("Đang gửi yêu cầu tới AI…");
    setLive(null);

    try {
      const { job_id } = await requestAiAssess({
        file,
        a: aName,
        b: bName,
        force,
      });

      const job = await waitForJob(job_id, (status: JobStatus) => {
        if (status.message) setMessage(status.message);
      });

      const found = findAssessment(job.assessments, aName, bName);
      if (found) setLive({ key: liveKey, value: found.assessment });

      setMessage(job.message ?? "Đã lưu kết quả vào database.");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setMessage(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="border border-stone-200 bg-white p-4"
      style={{ borderRadius: 10 }}
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
          <FaRobot className="text-stone-500" /> Nhận định AI
        </h2>

        {effective && (
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ring-1 ${style.bg} ${style.text} ${style.ring}`}
              title={style.code}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
              {style.label}
            </span>
            <span className="text-stone-500">
              Tin cậy {confidence}/10
            </span>
            {assessedAt && (
              <span className="text-stone-400">· chấm {assessedAt}</span>
            )}
          </div>
        )}
      </div>

      {effective ? (
        <div className="mt-3 space-y-2.5">
          {effective.explanation && (
            <p className="text-sm leading-relaxed text-stone-700">
              {effective.explanation}
            </p>
          )}
          {effective.evidence_summary && (
            <p className="border-l-2 border-stone-200 pl-3 text-xs leading-relaxed text-stone-500">
              <span className="font-semibold text-stone-600">Bằng chứng: </span>
              {effective.evidence_summary}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-stone-500">
          Cặp này chưa có nhận định AI. Bấm nút bên dưới để AI đọc bằng chứng
          trùng lặp và giải thích mức độ nghiêm trọng.
        </p>
      )}

      {busy && message && (
        <p className="mt-3 flex items-center gap-2 text-xs text-stone-600">
          <FaSpinner className="animate-spin text-stone-400" /> {message}
        </p>
      )}

      {!busy && message && !error && (
        <p className="mt-3 text-xs text-emerald-700">{message}</p>
      )}

      {error && (
        <div className="mt-3 flex items-start gap-2 border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <FaTriangleExclamation className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!file || busy}
          onClick={() => run(Boolean(effective))}
          className="inline-flex items-center gap-2 rounded-md bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-40"
          title={effective ? "Gọi AI lại và ghi đè kết quả đã lưu" : undefined}
        >
          {busy ? (
            <>
              <FaSpinner className="animate-spin" /> Đang chấm…
            </>
          ) : (
            <>
              <FaRobot /> {effective ? "Chấm lại bằng AI" : "AI giải thích cặp này"}
            </>
          )}
        </button>

        {!file && (
          <span className="text-xs text-stone-500">
            Chưa xác định được đợt quét nên không gọi AI được.
          </span>
        )}

        <span className="ml-auto text-[11px] text-stone-400">
          AI chỉ hỗ trợ diễn giải. Kết luận đạo văn vẫn do giảng viên quyết định.
        </span>
      </div>
    </section>
  );
}
