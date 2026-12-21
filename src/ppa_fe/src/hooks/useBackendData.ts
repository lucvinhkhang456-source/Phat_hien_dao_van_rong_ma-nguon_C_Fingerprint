// ============================================================================
// HOOK DÙNG CHUNG: tải lịch sử quét + chi tiết một đợt quét từ backend
// ============================================================================
// Mọi trang (Dashboard, Results, Relations, Compare) đều dùng hook này để
// dữ liệu luôn lấy từ SQLite thật, có loading/error/reload thống nhất.
//
// requestedFile: lấy từ query string ?file=... (nếu có). Khi không có hoặc
// không tồn tại trong lịch sử, hook tự chọn đợt quét mới nhất.
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchAnalysis,
  fetchHistory,
  type BackendAnalysis,
  type HistoryItem,
} from "../api/backend";
import {
  buildActivity,
  deriveAnalysis,
  type ActivityItem,
  type DerivedAnalysis,
} from "../data/backendAdapter";

export interface UseBackendDataOptions {
  /**
   * Trang So sánh cần raw code để đối chiếu. Nếu đợt quét mới nhất không lưu
   * mã nguồn (dữ liệu cũ), hook tự lùi về đợt gần nhất có raw code.
   * Chỉ áp dụng khi người dùng KHÔNG chỉ định ?file= rõ ràng.
   */
  requireRawCodes?: boolean;
}

export interface UseBackendDataResult {
  history: HistoryItem[];
  activeFile: string | null;
  analysis: BackendAnalysis | null;
  data: DerivedAnalysis | null;
  activity: ActivityItem[];
  loading: boolean;
  error: string | null;
  /** Tải lại có hiện trạng thái loading (dùng cho nút "Thử lại"). */
  reload: () => void;
  /** Tải lại ngầm, không làm nhấp nháy giao diện (dùng sau khi AI ghi DB). */
  refresh: () => void;
}

export function useBackendData(
  requestedFile?: string,
  options?: UseBackendDataOptions,
): UseBackendDataResult {
  const requireRawCodes = options?.requireRawCodes === true;
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<BackendAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const silentReload = useRef(false);

  const reload = useCallback(() => {
    silentReload.current = false;
    setReloadToken((v) => v + 1);
  }, []);

  const refresh = useCallback(() => {
    silentReload.current = true;
    setReloadToken((v) => v + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!silentReload.current) setLoading(true);
      setError(null);

      try {
        const list = await fetchHistory();
        if (cancelled) return;
        setHistory(list);

        const exists = requestedFile
          ? list.some((h) => h.filename === requestedFile)
          : false;
        let file = exists ? requestedFile : list[0]?.filename;

        if (!file) {
          setActiveFile(null);
          setAnalysis(null);
          setLoading(false);
          return;
        }

        let detail = await fetchAnalysis(file);
        if (cancelled) return;

        // Trang So sánh: nếu đợt mới nhất không có raw code thì tìm đợt gần
        // nhất có raw code, để người dùng mở lên là thấy code thật.
        if (requireRawCodes && !exists) {
          let index = list.findIndex((h) => h.filename === file);
          while (
            Object.keys(detail.raw_codes ?? {}).length === 0 &&
            index >= 0 &&
            index + 1 < list.length
          ) {
            index += 1;
            file = list[index].filename;
            detail = await fetchAnalysis(file);
            if (cancelled) return;
          }
        }

        setActiveFile(file);
        setAnalysis(detail);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setAnalysis(null);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [requestedFile, reloadToken, requireRawCodes]);

  const data = useMemo(
    () => (analysis ? deriveAnalysis(analysis) : null),
    [analysis],
  );

  const activity = useMemo(
    () => buildActivity(history, data?.pairs ?? []),
    [history, data],
  );

  return {
    history,
    activeFile,
    analysis,
    data,
    activity,
    loading,
    error,
    reload,
    refresh,
  };
}
