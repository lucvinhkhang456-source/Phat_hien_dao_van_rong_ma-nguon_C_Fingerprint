// Khối trạng thái dùng chung khi đọc dữ liệu backend.
import { Link } from "react-router-dom";
import { FaRotateRight, FaSpinner, FaTriangleExclamation, FaUpload } from "react-icons/fa6";

interface Props {
  loading: boolean;
  error: string | null;
  empty?: boolean;
  emptyMessage?: string;
  emptyHint?: string;
  onRetry?: () => void;
}

export default function BackendStatus({
  loading,
  error,
  empty = false,
  emptyMessage = "Chưa có dữ liệu quét.",
  emptyHint = "Hãy nạp bài nộp để backend chạy đợt quét đầu tiên.",
  onRetry,
}: Props) {
  if (loading) {
    return (
      <div className="flex items-center gap-3 border border-stone-200 bg-white p-6 text-sm text-stone-600" style={{ borderRadius: 10 }}>
        <FaSpinner className="animate-spin text-stone-500" />
        Đang tải dữ liệu từ backend…
      </div>
    );
  }

  if (error) {
    return (
      <div className="border border-red-200 bg-red-50 p-6" style={{ borderRadius: 10 }}>
        <p className="flex items-center gap-2 text-sm font-semibold text-red-800">
          <FaTriangleExclamation /> Không đọc được dữ liệu backend
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-red-700">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-2 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <FaRotateRight /> Thử lại
          </button>
        )}
      </div>
    );
  }

  if (empty) {
    return (
      <div className="border border-dashed border-stone-300 bg-white p-10 text-center" style={{ borderRadius: 10 }}>
        <p className="text-sm font-semibold text-stone-800">{emptyMessage}</p>
        <p className="mt-1 text-sm text-stone-500">{emptyHint}</p>
        <Link
          to="/upload"
          className="mt-4 inline-flex items-center gap-2 rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          <FaUpload /> Nạp bài nộp
        </Link>
      </div>
    );
  }

  return null;
}
