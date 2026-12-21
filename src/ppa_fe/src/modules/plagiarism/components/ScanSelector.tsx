// Thanh chọn đợt quét — dùng chung cho các trang đọc dữ liệu backend.
import { FaClockRotateLeft } from "react-icons/fa6";
import type { HistoryItem } from "../../../api/backend";

interface Props {
  history: HistoryItem[];
  value: string | null;
  onChange: (filename: string) => void;
  label?: string;
}

export default function ScanSelector({
  history,
  value,
  onChange,
  label = "Đợt quét",
}: Props) {
  if (history.length === 0) return null;

  return (
    <label className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
      <span className="inline-flex items-center gap-1.5 font-medium">
        <FaClockRotateLeft className="text-stone-400" /> {label}
      </span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-full border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 focus:border-stone-900 focus:outline-none"
        style={{ borderRadius: 7 }}
      >
        {history.map((h) => (
          <option key={h.filename} value={h.filename}>
            {h.display_time} · {h.total_programs} bài · {h.plagiarism_pairs} cặp cần xem lại
          </option>
        ))}
      </select>
    </label>
  );
}
