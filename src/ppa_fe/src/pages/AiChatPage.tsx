// ============================================================================
// AI CHATBOT — qua OpenRouter
// ============================================================================
// Frontend chỉ gọi POST /api/ai của Flask. API key nằm server-side
// (OPENROUTER_API_KEY), không bao giờ vào bundle React.
// reasoning_details được giữ nguyên trong state và gửi lại cho lượt sau.
// ============================================================================

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FaDatabase,
  FaKey,
  FaPaperPlane,
  FaRobot,
  FaTrashCan,
  FaTriangleExclamation,
  FaUser,
} from "react-icons/fa6";
import ScanSelector from "../modules/plagiarism/components/ScanSelector";
import BackendStatus from "../modules/plagiarism/components/BackendStatus";
import { useBackendData } from "../hooks/useBackendData";
import {
  fetchAiStatus,
  requestAiChat,
  type AiChatMessage,
} from "../api/backend";

const reasoningText = (details: unknown): string => {
  if (!details) return "";

  const readText = (value: unknown): string => {
    if (typeof value === "string") return value;
    if (typeof value !== "object" || value === null) return "";
    const item = value as Record<string, unknown>;
    const candidates = [
      item.text,
      item.summary,
      item.reasoning,
      item.content,
      item.message,
    ];
    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) {
        return candidate;
      }
    }
    return "";
  };

  if (Array.isArray(details)) {
    return details
      .map(readText)
      .filter(Boolean)
      .join("\n") || JSON.stringify(details, null, 2);
  }

  return readText(details) || JSON.stringify(details, null, 2);
};

const buildAssistantMessage = (
  content: string,
  reasoningDetails: unknown,
): AiChatMessage => ({
  role: "assistant",
  content,
  reasoning_details: reasoningDetails ?? undefined,
});

export default function AiChatPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedFile = searchParams.get("file") ?? undefined;
  const {
    history,
    activeFile,
    loading,
    error: backendError,
    reload,
  } = useBackendData(requestedFile, { requireRawCodes: true });

  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      role: "assistant",
      content:
        "Xin chào. Tôi là trợ lý chatbot của CodePrint. Tôi đã được nạp dữ liệu đợt quét đã import, nên bạn có thể hỏi tôi về các file A/B/C/D, cặp đạo văn hoặc mức độ tương đồng.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useState("recursive/flint-v1.0:free");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const shouldFollowRef = useRef(true);

  const scrollToLatest = () => {
    const container = messagesRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  };

  const handleMessagesScroll = () => {
    const container = messagesRef.current;
    if (!container) return;
    const distanceToBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    shouldFollowRef.current = distanceToBottom < 80;
  };

  // Mỗi khi có tin nhắn/trạng thái gửi mới, giữ thanh cuộn theo tin mới nhất.
  // Nếu người dùng đang đọc ở trên và cuộn xem lại, không giật họ xuống.
  useEffect(() => {
    if (!shouldFollowRef.current) return;
    const frame = window.requestAnimationFrame(scrollToLatest);
    return () => window.cancelAnimationFrame(frame);
  }, [messages, busy]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const status = await fetchAiStatus();
        if (cancelled) return;
        setConfigured(status.configured);
        setModel(status.model || model);
      } catch {
        if (!cancelled) setConfigured(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // model chỉ dùng làm giá trị mặc định ban đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const chooseScan = (filename: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("file", filename);
    setSearchParams(next, { replace: true });
    setMessages([
      {
        role: "assistant",
        content: `Đã nạp đợt quét ${filename}. Bạn có thể hỏi trực tiếp: "programA.cpp làm gì?", "programA.cpp giống programB.cpp ở điểm nào?", "Cặp nào nên xem trước?"`,
      },
    ]);
    setDraft("");
    setError(null);
    shouldFollowRef.current = true;
    window.requestAnimationFrame(scrollToLatest);
  };

  const send = async (textOverride?: string) => {
    const text = (textOverride ?? draft).trim();
    if (!text || busy) return;

    const nextHistory: AiChatMessage[] = [
      ...messages,
      { role: "user", content: text },
    ];

    shouldFollowRef.current = true;
    setMessages(nextHistory);
    setDraft("");
    setBusy(true);
    setError(null);
    window.requestAnimationFrame(scrollToLatest);

    try {
      const response = await requestAiChat(nextHistory, activeFile ?? undefined);
      setMessages((current) => [
        ...current,
        buildAssistantMessage(response.answer, response.reasoning_details),
      ]);
      setModel(response.model || model);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const clearChat = () => {
    if (busy) return;
    setMessages([
      {
        role: "assistant",
        content: "Đã xóa hội thoại. Bạn có thể hỏi câu mới.",
      },
    ]);
    setError(null);
    shouldFollowRef.current = true;
    window.requestAnimationFrame(scrollToLatest);
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
            CodePrint / AI Chatbot
          </p>
          <h1 className="mt-2 flex items-center gap-2 font-serif text-3xl font-semibold tracking-tight text-stone-900">
            <FaRobot className="text-stone-500" /> Trợ lý AI
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-500">
            Chatbot đã nạp dữ liệu thật từ SQLite theo đợt quét được chọn. Bạn có thể hỏi
            trực tiếp về các file A/B/C/D, mức tương đồng, cặp đạo văn hoặc ưu tiên rà soát.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full bg-stone-900 px-2.5 py-1 font-semibold text-white">
            {model}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ring-1 ${
              configured === null
                ? "bg-stone-100 text-stone-600 ring-stone-200"
                : configured
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-amber-50 text-amber-800 ring-amber-200"
            }`}
          >
            <FaKey />
            {configured === null
              ? "Đang kiểm tra key…"
              : configured
                ? "API key đã cấu hình"
                : "Chưa cấu hình API key"}
          </span>
        </div>
      </div>

      {!configured && (
        <div className="border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" style={{ borderRadius: 10 }}>
          <p className="font-semibold">Backend chưa cấu hình OPENROUTER_API_KEY.</p>
          <p className="mt-1 leading-relaxed">
            Dán key vào file <code className="font-mono">.env</code> ở thư mục gốc
            project, hoặc set biến môi trường rồi khởi động lại backend:
            <code className="mt-2 block rounded-md bg-white px-3 py-2 font-mono text-xs">python src/app.py</code>
          </p>
        </div>
      )}

      <section className="border border-stone-200 bg-white p-4" style={{ borderRadius: 10 }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
            <FaDatabase className="text-stone-400" /> Nguồn dữ liệu đã nạp vào AI
          </div>
          <ScanSelector history={history} value={activeFile} onChange={chooseScan} />
        </div>
        <BackendStatus
          loading={loading}
          error={backendError}
          empty={!loading && !backendError && history.length === 0}
          emptyMessage="Chưa có đợt quét nào để nạp vào chatbot."
          emptyHint="Nạp bài nộp ở trang Upload trước."
          onRetry={reload}
        />
        {!loading && !backendError && activeFile && (
          <p className="mt-2 text-xs text-stone-500">
            Đợt quét đang dùng: <span className="font-mono font-semibold text-stone-800">{activeFile}</span>
            . Khi gửi tin nhắn, backend tự nạp kết quả của đúng đợt này vào ngữ cảnh.
          </p>
        )}
      </section>

      <section className="overflow-hidden border border-stone-200 bg-white" style={{ borderRadius: 10 }}>
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-stone-900">Hội thoại</h2>
          <button
            type="button"
            onClick={clearChat}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
          >
            <FaTrashCan /> Xóa hội thoại
          </button>
        </div>

        <div
          ref={messagesRef}
          onScroll={handleMessagesScroll}
          className="max-h-[58vh] space-y-4 overflow-y-auto bg-stone-50 p-4"
        >
          {messages.map((message, index) => {
            const isUser = message.role === "user";
            return (
              <div
                key={`${message.role}-${index}`}
                className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
              >
                {!isUser && (
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-900 text-white">
                    <FaRobot size={13} />
                  </span>
                )}
                <div
                  className={`max-w-[78%] px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? "bg-stone-900 text-white"
                      : "border border-stone-200 bg-white text-stone-800"
                  }`}
                  style={{ borderRadius: 10 }}
                >
                  <p className={`mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide ${isUser ? "text-stone-300" : "text-stone-400"}`}>
                    {isUser ? <FaUser /> : <FaRobot />}
                    {isUser ? "Bạn" : "AI"}
                  </p>
                  <p className="whitespace-pre-wrap">{message.content}</p>

                  {!isUser && reasoningText(message.reasoning_details) && (
                    <details className="mt-3 border-t border-stone-100 pt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-stone-500">
                        Chi tiết suy luận
                      </summary>
                      <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap rounded-md bg-stone-50 p-2 font-mono text-[11px] leading-relaxed text-stone-600">
                        {reasoningText(message.reasoning_details)}
                      </pre>
                    </details>
                  )}
                </div>
                {isUser && (
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-200 text-stone-700">
                    <FaUser size={13} />
                  </span>
                )}
              </div>
            );
          })}

          {busy && (
            <div className="flex items-center gap-2 text-xs text-stone-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-stone-400" />
              AI đang suy luận…
            </div>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 border-t border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <FaTriangleExclamation className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="border-t border-stone-100 p-3">
          <div className="mb-3 flex flex-wrap gap-2">
            {[
              "Đợt quét này có bao nhiêu bài và cặp đạo văn?",
              "File programA.cpp thực hiện công việc gì?",
              "programA.cpp giống programB.cpp ở điểm nào?",
              "Cặp nào nên xem trước và vì sao?",
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void send(prompt)}
                disabled={busy || !activeFile}
                className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-[11px] font-medium text-stone-600 hover:border-stone-400 hover:text-stone-900 disabled:opacity-40"
              >
                {prompt}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="sr-only" htmlFor="ai-chat-input">
              Tin nhắn cho AI
            </label>
            <textarea
              id="ai-chat-input"
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
              rows={3}
              maxLength={6000}
              placeholder="Hỏi về file/cặp/đợt quét đã nạp… (Enter để gửi, Shift + Enter để xuống dòng)"
              className="min-h-[76px] flex-1 resize-y rounded-md border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void send()}
              disabled={busy || !draft.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-40"
            >
              <FaPaperPlane /> {busy ? "Đang gửi…" : "Gửi"}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-stone-400">
            Câu trả lời chỉ để hỗ trợ diễn giải; kết luận đạo văn vẫn do detector
            và giảng viên quyết định.
          </p>
        </div>
      </section>
    </div>
  );
}
