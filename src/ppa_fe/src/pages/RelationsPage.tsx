import { useMemo, useRef, useState } from "react";
import {
  FaArrowRight,
  FaChartSimple,
  FaCodeCompare,
  FaMagnifyingGlass,
  FaRotateRight,
} from "react-icons/fa6";
import { Link, useSearchParams } from "react-router-dom";
import type { Submission } from "../data/mock";
import type { PairRelation } from "../data/pairRelations";
import ScanSelector from "../modules/plagiarism/components/ScanSelector";
import BackendStatus from "../modules/plagiarism/components/BackendStatus";
import { useBackendData } from "../hooks/useBackendData";

// ---------------------------------------------------------------------------
// Biểu đồ quan hệ kiểu DOLOS: node tròn màu theo nhãn (innocent/plagiarism),
// đường nối mảnh, cụm nhỏ dày đặc, nền trắng tối giản.
// ---------------------------------------------------------------------------

type Tone = "innocent" | "plagiarism";

interface Node {
  id: string;
  fileName: string;
  studentCode: string;
  studentName: string;
  className: string;
  language: string;
  label: string;
  best: number;
  degree: number;
  tone: Tone;
}

const W = 960;
const H = 660;

const toneFill: Record<Tone, string> = {
  innocent: "#1976b8",
  plagiarism: "#f59e0b",
};

const toneSoft: Record<Tone, string> = {
  innocent: "rgba(25,118,184,0.12)",
  plagiarism: "rgba(245,158,11,0.16)",
};

function buildNodes(submissions: Submission[], pairs: PairRelation[]): Node[] {
  const best = new Map<string, number>();
  const degree = new Map<string, number>();

  for (const p of pairs) {
    best.set(p.aId, Math.max(best.get(p.aId) ?? 0, p.similarity));
    best.set(p.bId, Math.max(best.get(p.bId) ?? 0, p.similarity));
    degree.set(p.aId, (degree.get(p.aId) ?? 0) + 1);
    degree.set(p.bId, (degree.get(p.bId) ?? 0) + 1);
  }

  return submissions.map((s) => {
    const b = Math.max(s.similarity, best.get(s.id) ?? 0);
    return {
      id: s.id,
      fileName: s.fileName,
      studentCode: s.studentCode,
      studentName: s.studentName,
      className: s.className,
      language: s.language,
      label: s.label,
      best: b,
      degree: degree.get(s.id) ?? 0,
      tone: s.label === "innocent" ? "innocent" : "plagiarism",
    };
  });
}

function buildClusters(nodes: Node[], pairs: PairRelation[]) {
  const parent = new Map(nodes.map((n) => [n.id, n.id]));
  const find = (x: string): string => {
    const p = parent.get(x) ?? x;
    return p === x ? x : (parent.set(x, find(p)), parent.get(x) ?? x);
  };
  for (const p of pairs) {
    if (!parent.has(p.aId) || !parent.has(p.bId)) continue;
    parent.set(find(p.aId), find(p.bId));
  }

  const groups = new Map<string, string[]>();
  for (const n of nodes) {
    const root = find(n.id);
    const arr = groups.get(root) ?? [];
    arr.push(n.id);
    groups.set(root, arr);
  }

  const clusters = [...groups.values()]
    .filter((g) => g.length > 1)
    .sort((a, b) => b.length - a.length);

  const meta = clusters.map((ids) => {
    const maxSim = Math.max(
      ...ids.flatMap((id) =>
        pairs.filter((p) => p.aId === id || p.bId === id).map((p) => p.similarity),
      ),
    );
    return { ids, maxSim };
  });

  return meta;
}

// ---------------------------------------------------------------------------
// Layout lực: cụm tự hình thành theo cạnh nối, có chống chồng lấn cho cả nhãn.
// ---------------------------------------------------------------------------

interface Placed {
  x: number;
  y: number;
  r: number;
}

function shortLabel(fileName: string) {
  const base = fileName.replace(/\.\w+$/, "");
  return base.length > 22 ? `${base.slice(0, 21)}…` : base;
}

function labelHalfWidth(fileName: string) {
  return Math.min(86, Math.max(24, shortLabel(fileName).length * 3.55 + 3));
}

function buildComponents(nodes: Node[], pairs: PairRelation[]) {
  const parent = new Map(nodes.map((n) => [n.id, n.id]));
  const find = (x: string): string => {
    const p = parent.get(x) ?? x;
    if (p === x) return x;
    const root = find(p);
    parent.set(x, root);
    return root;
  };
  for (const p of pairs) {
    if (!parent.has(p.aId) || !parent.has(p.bId)) continue;
    parent.set(find(p.aId), find(p.bId));
  }

  const groups = new Map<string, string[]>();
  for (const n of nodes) {
    const root = find(n.id);
    const arr = groups.get(root) ?? [];
    arr.push(n.id);
    groups.set(root, arr);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length);
}

/**
 * Với đợt quét nhiều bài, xếp thành lưới theo cụm để nhãn không bao giờ đè
 * lên nhau. Các bài cùng cụm nằm cạnh nhau, cạnh nối vẫn giữ nguyên.
 */
function gridLayout(nodes: Node[], pairs: PairRelation[]) {
  const clusters = buildClusters(nodes, pairs);
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const degree = new Map<string, number>();
  for (const p of pairs) {
    degree.set(p.aId, (degree.get(p.aId) ?? 0) + 1);
    degree.set(p.bId, (degree.get(p.bId) ?? 0) + 1);
  }

  const radiusOf = (n: Node) =>
    8.5 + Math.min(6, Math.sqrt(degree.get(n.id) ?? 0) * 2.4);
  const gapOf = (n: Node) =>
    Math.max(radiusOf(n) + 8, labelHalfWidth(n.fileName) + 4);

  const ordered: Node[] = [];
  for (const ids of buildComponents(nodes, pairs)) {
    const members = ids
      .map((id) => nodeById.get(id))
      .filter((n): n is Node => Boolean(n))
      .sort(
        (a, b) =>
          (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0) ||
          a.fileName.localeCompare(b.fileName),
      );
    ordered.push(...members);
  }

  const PAD = 18;
  const maxGap = Math.max(24, ...ordered.map(gapOf));
  const cols = Math.max(
    1,
    Math.min(ordered.length, Math.floor((W - PAD * 2) / (maxGap * 2))),
  );
  const rows = Math.ceil(ordered.length / cols);
  const cellW = (W - PAD * 2) / cols;
  const cellH = (H - PAD * 2) / rows;

  const placed = new Map<string, Placed>();
  ordered.forEach((n, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const itemsInRow = Math.min(cols, ordered.length - row * cols);
    const rowWidth = itemsInRow * cellW;
    const startX = (W - rowWidth) / 2;
    placed.set(n.id, {
      x: startX + (col + 0.5) * cellW,
      y: PAD + (row + 0.5) * cellH,
      r: radiusOf(n),
    });
  });

  return { clusters, placed };
}

function computeLayout(nodes: Node[], pairs: PairRelation[]) {
  // Đồ thị lớn: lưới theo cụm đọc được hơn lực đẩy vì nhãn dày đặc.
  if (nodes.length > 18) return gridLayout(nodes, pairs);

  const clusters = buildClusters(nodes, pairs);
  const count = nodes.length;
  const index = new Map(nodes.map((n, i) => [n.id, i]));

  const degree = new Map<string, number>();
  for (const p of pairs) {
    degree.set(p.aId, (degree.get(p.aId) ?? 0) + 1);
    degree.set(p.bId, (degree.get(p.bId) ?? 0) + 1);
  }

  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const r = new Float64Array(count);
  const gap = new Float64Array(count);

  const cx = W / 2;
  const cy = H / 2;

  nodes.forEach((n, i) => {
    const d = degree.get(n.id) ?? 0;
    r[i] = 8.5 + Math.min(6, Math.sqrt(d) * 2.4);
    gap[i] = Math.max(r[i] + 8, labelHalfWidth(n.fileName) + 4);
    // Khởi tạo theo góc vàng để bố cục ổn định giữa các lần render.
    const angle = i * 2.399963229728653;
    const radius = 26 * Math.sqrt(i + 0.5);
    x[i] = cx + radius * Math.cos(angle);
    y[i] = cy + radius * Math.sin(angle);
  });

  const edges = pairs
    .map((p) => ({ a: index.get(p.aId), b: index.get(p.bId), sim: p.similarity }))
    .filter(
      (e): e is { a: number; b: number; sim: number } =>
        e.a !== undefined && e.b !== undefined,
    );

  const separate = (i: number, j: number, strength: number) => {
    const dx = x[j] - x[i];
    const dy = y[j] - y[i];
    const minX = gap[i] + gap[j];
    const minY = r[i] + r[j] + 20;
    const overlapX = minX - Math.abs(dx);
    const overlapY = minY - Math.abs(dy);
    if (overlapX <= 0 || overlapY <= 0) return;

    // Đẩy theo trục ít chồng lấn hơn để nhãn không đè lên nhau.
    if (overlapX / minX < overlapY / minY) {
      const push = (dx >= 0 ? 1 : -1) * overlapX * strength;
      x[i] -= push;
      x[j] += push;
    } else {
      const push = (dy >= 0 ? 1 : -1) * overlapY * strength;
      y[i] -= push;
      y[j] += push;
    }
  };

  const iterations = 460;
  for (let step = 0; step < iterations; step++) {
    const cooling = 1 - step / iterations;

    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        let dx = x[j] - x[i];
        let dy = y[j] - y[i];
        let dist = Math.hypot(dx, dy);
        if (dist < 0.01) {
          dx = Math.cos(i * 7 + j * 13);
          dy = Math.sin(i * 7 + j * 13);
          dist = 1;
        }
        const rep = (4200 / (dist * dist)) * cooling;
        const ux = dx / dist;
        const uy = dy / dist;
        x[i] -= ux * rep;
        y[i] -= uy * rep;
        x[j] += ux * rep;
        y[j] += uy * rep;
        separate(i, j, 0.45);
      }
    }

    // Lò xo theo cạnh: tương đồng càng cao thì hai bài càng gần.
    for (const e of edges) {
      const dx = x[e.b] - x[e.a];
      const dy = y[e.b] - y[e.a];
      const dist = Math.hypot(dx, dy) || 0.01;
      const rest = 72 + (100 - e.sim) * 0.5;
      const strength = 0.014 + (e.sim / 100) * 0.032;
      const force = (dist - rest) * strength;
      const ux = dx / dist;
      const uy = dy / dist;
      x[e.a] += ux * force;
      y[e.a] += uy * force;
      x[e.b] -= ux * force;
      y[e.b] -= uy * force;
    }

    // Lực hút nhẹ về giữa để biểu đồ không dạt ra mép.
    for (let i = 0; i < count; i++) {
      x[i] += (cx - x[i]) * 0.0022;
      y[i] += (cy - y[i]) * 0.0022;
      x[i] = Math.max(gap[i] + 4, Math.min(W - gap[i] - 4, x[i]));
      y[i] = Math.max(r[i] + 22, Math.min(H - r[i] - 22, y[i]));
    }
  }

  // Tinh chỉnh lần cuối: chỉ tách chồng lấn, không kéo cạnh.
  for (let step = 0; step < 160; step++) {
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        separate(i, j, 0.55);
      }
    }
    for (let i = 0; i < count; i++) {
      x[i] = Math.max(gap[i] + 4, Math.min(W - gap[i] - 4, x[i]));
      y[i] = Math.max(r[i] + 22, Math.min(H - r[i] - 22, y[i]));
    }
  }

  const placed = new Map<string, Placed>();
  nodes.forEach((n, i) => placed.set(n.id, { x: x[i], y: y[i], r: r[i] }));
  return { clusters, placed };
}

export default function RelationsPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("file") ?? undefined;
  const { history, activeFile, data, loading, error, reload } = useBackendData(requested);

  const [threshold, setThreshold] = useState(50);
  const [showSingletons, setShowSingletons] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [, setDragTick] = useState(0);
  const [query, setQuery] = useState("");
  const dragRef = useRef<string | null>(null);
  const movedRef = useRef(false);

  const submissions = useMemo(() => data?.submissions ?? [], [data]);
  const pairs = useMemo(() => data?.pairs ?? [], [data]);

  const nodes = useMemo(() => buildNodes(submissions, pairs), [submissions, pairs]);
  const nodeOf = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const { placed, clusters } = useMemo(
    () => {
      // layoutVersion chỉ dùng để buộc dựng lại layout khi người dùng bấm
      // "Đặt lại bố cục"; giá trị của nó không ảnh hưởng công thức.
      void layoutVersion;
      return computeLayout(nodes, pairs);
    },
    [nodes, pairs, layoutVersion],
  );

  const visibleEdges = pairs.filter((p) => p.similarity >= threshold);
  const visibleIds = new Set(visibleEdges.flatMap((p) => [p.aId, p.bId]));
  const visibleNodes = nodes.filter(
    (n) => showSingletons || visibleIds.has(n.id) || active === n.id,
  );

  const activeNode = active ? nodeOf.get(active) : null;
  const activeEdges = active
    ? visibleEdges.filter((p) => p.aId === active || p.bId === active)
    : [];
  const partnerIds = new Set(activeEdges.map((e) => (e.aId === active ? e.bId : e.aId)));

  const searchHits = query
    ? nodes.filter((s) =>
        [s.fileName, s.studentName, s.studentCode].some((v) =>
          v.toLowerCase().includes(query.toLowerCase()),
        ),
      )
    : [];

  const stats = [
    { k: "Cặp trên ngưỡng", v: `${visibleEdges.length}` },
    { k: "Bài có liên hệ", v: `${visibleIds.size}` },
    { k: "Cụm liên kết", v: `${clusters.filter((c) => c.maxSim >= threshold).length}` },
  ];

  const chooseScan = (filename: string) => {
    const next = new URLSearchParams(params);
    next.set("file", filename);
    setParams(next, { replace: true });
    setActive(null);
  };

  const onNodeStart = (id: string) => {
    dragRef.current = id;
    movedRef.current = false;
    setActive(id);
  };

  const onMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    movedRef.current = true;
    const svg = (e.currentTarget as unknown as { closest: (s: string) => HTMLElement | null }).closest("svg");
    const rect = svg?.getBoundingClientRect();
    if (!rect) return;
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const p = placed.get(dragRef.current);
    if (!p) return;
    p.x = Math.max(18, Math.min(W - 18, x));
    p.y = Math.max(18, Math.min(H - 18, y));
    // placed là dữ liệu layout dùng cho SVG; đổi toạ độ xong cần một nhịp
    // render để React vẽ lại vị trí mới.
    setDragTick((v) => v + 1);
  };

  const onUp = () => {
    dragRef.current = null;
  };

  const resetLayout = () => {
    setLayoutVersion((v) => v + 1);
  };

  const compareLink = (a: string, b: string) =>
    activeFile
      ? `/compare?file=${encodeURIComponent(activeFile)}&a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`
      : "/compare";

  return (
    <div className="space-y-5">
      <div className="space-y-3 border-b border-stone-200 pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">CodePrint / Quan hệ</p>
            <h1 className="mt-2 flex items-center gap-2 font-serif text-3xl font-semibold tracking-tight text-stone-900">
              <FaChartSimple className="text-stone-500" /> Biểu đồ quan hệ bài đạo văn
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-500">
              Nền trắng tối giản như DOLOS: chấm xanh là bài sạch, chấm cam là bài đạo văn.
              Kéo một chấm để sắp xếp, nhấn để xem các bài liên hệ.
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
      </div>

      <BackendStatus
        loading={loading}
        error={error}
        empty={!loading && !error && !data}
        emptyMessage="Chưa có dữ liệu để dựng biểu đồ quan hệ."
        onRetry={reload}
      />

      {data && (
        <div className="grid gap-6 xl:grid-cols-3">
          <section className="border border-stone-200 bg-white p-4 xl:col-span-2" style={{ borderRadius: 10 }}>
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <label className="flex min-w-[200px] flex-1 items-center gap-2 text-sm text-stone-600">
                <span className="shrink-0 text-xs font-medium text-stone-500">
                  Ngưỡng hiển thị: <strong className="text-stone-900">{threshold}%</strong>
                </span>
                <input
                  type="range"
                  min={40}
                  max={100}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="w-full accent-stone-900"
                  aria-label="Ngưỡng tương đồng"
                />
              </label>

              <div className="relative min-w-[180px] flex-1">
                <FaMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-stone-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm bài nộp…"
                  className="w-full border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-stone-800 focus:border-stone-900 focus:outline-none"
                  style={{ borderRadius: 7 }}
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-stone-600">
                <input
                  type="checkbox"
                  checked={showSingletons}
                  onChange={(e) => setShowSingletons(e.target.checked)}
                  className="h-4 w-4 accent-stone-900"
                />
                Hiện bài lẻ
              </label>

              <button
                type="button"
                onClick={resetLayout}
                title="Đặt lại bố cục"
                className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-2.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <FaRotateRight className="text-sm" /> Đặt lại
              </button>

              <div className="flex gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5" style={{ background: toneFill.innocent }} />
                  Bài sạch
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5" style={{ background: toneFill.plagiarism }} />
                  Đạo văn
                </span>
              </div>
            </div>

            {searchHits.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {searchHits.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActive(s.id)}
                    className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-200"
                  >
                    {s.fileName} — {s.studentName}
                  </button>
                ))}
              </div>
            )}

            <div className="relative overflow-hidden bg-white" style={{ minHeight: 420 }}>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="block w-full select-none"
                role="img"
                aria-label="Biểu đồ quan hệ các bài nộp"
                onMouseMove={onMove}
                onMouseUp={onUp}
                onMouseLeave={onUp}
              >
                {visibleEdges.map((e) => {
                  const a = placed.get(e.aId);
                  const b = placed.get(e.bId);
                  if (!a || !b) return null;
                  const focused = active === e.aId || active === e.bId;
                  const dim = active !== null && !focused;
                  const col = toneFill[nodeOf.get(e.aId)?.tone ?? "innocent"];
                  return (
                    <g
                      key={e.id}
                      opacity={dim ? 0.15 : focused ? 1 : 0.5}
                      className="transition-opacity duration-150"
                    >
                      <line
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={focused ? "#0c0a09" : "#c4c1bd"}
                        strokeWidth={focused ? 2 : 1 + (e.similarity / 100) * 0.8}
                      />
                      {focused && (
                        <text
                          x={(a.x + b.x) / 2}
                          y={(a.y + b.y) / 2 - 6}
                          textAnchor="middle"
                          fontSize="11"
                          fill={col}
                          fontWeight={700}
                          stroke="#ffffff"
                          strokeWidth={3}
                          paintOrder="stroke"
                          strokeLinejoin="round"
                          style={{ pointerEvents: "none" }}
                        >
                          {e.similarity}%
                        </text>
                      )}
                    </g>
                  );
                })}

                {visibleNodes.map((n) => {
                  const p = placed.get(n.id)!;
                  const selected = active === n.id;
                  const linked = partnerIds.has(n.id);
                  const dim = active !== null && !selected && !linked;
                  return (
                    <g
                      key={n.id}
                      opacity={dim ? 0.4 : 1}
                      className="transition-opacity duration-150"
                      style={{ cursor: "grab" }}
                      onMouseDown={() => onNodeStart(n.id)}
                      onClick={() => {
                        if (!movedRef.current) setActive(selected ? null : n.id);
                        movedRef.current = false;
                      }}
                    >
                      {(selected || linked) && (
                        <circle cx={p.x} cy={p.y} r={p.r + 10} fill={toneSoft[n.tone]} />
                      )}
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={p.r}
                        fill={toneFill[n.tone]}
                        stroke={selected ? "#0c0a09" : "#ffffff"}
                        strokeWidth={selected ? 2 : 1.5}
                      />
                      <text
                        x={p.x}
                        y={p.y + p.r + 16}
                        textAnchor="middle"
                        fontSize="12.5"
                        fontWeight={selected ? 700 : 500}
                        fill="#292524"
                        stroke="#ffffff"
                        strokeWidth={3}
                        paintOrder="stroke"
                        strokeLinejoin="round"
                        style={{ pointerEvents: "none" }}
                      >
                        {shortLabel(n.fileName)}
                      </text>
                      <title>{`${n.fileName} — ${n.studentName} · cao nhất ${n.best}%`}</title>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          <aside className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {stats.map((s) => (
                <div key={s.k} className="border border-stone-200 bg-white p-3 text-center" style={{ borderRadius: 10 }}>
                  <p className="font-serif text-2xl font-semibold text-stone-900">{s.v}</p>
                  <p className="mt-0.5 text-[11px] leading-tight text-stone-500">{s.k}</p>
                </div>
              ))}
            </div>

            <div className="border border-stone-200 bg-white p-4" style={{ borderRadius: 10 }}>
              <h2 className="text-sm font-semibold text-stone-900">
                {activeNode ? `${activeNode.fileName} — ${activeNode.studentName}` : "Chưa chọn bài nào"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-500">
                {activeNode
                  ? `Tương đồng cao nhất ${activeNode.best}% · có ${activeEdges.length} cặp trên ngưỡng ${threshold}%.`
                  : "Nhấn vào một chấm để xem các bài liên hệ với nó."}
              </p>

              <ul className="mt-3 space-y-2">
                {activeEdges.map((e) => {
                  const otherId = e.aId === active ? e.bId : e.aId;
                  const other = nodeOf.get(otherId);
                  if (!other) return null;
                  return (
                    <li key={e.id}>
                      <div
                        className="flex w-full items-center gap-3 border border-stone-200 px-3 py-2"
                        style={{ borderRadius: 8 }}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-stone-800">
                            {other.fileName} — {other.studentName}
                          </span>
                          <span className="block truncate text-xs text-stone-400">
                            {other.studentCode} · {other.className} · {other.language}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-bold" style={{ color: toneFill[other.tone] }}>
                          {e.similarity}%
                        </span>
                        <Link
                          to={compareLink(active ?? e.aId, otherId)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-stone-300 px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
                          title="So sánh hai bài này"
                        >
                          <FaCodeCompare /> So sánh
                          <FaArrowRight className="text-[10px]" />
                        </Link>
                      </div>
                    </li>
                  );
                })}
                {activeNode && activeEdges.length === 0 && (
                  <li
                    className="border border-dashed border-stone-300 px-3 py-4 text-center text-xs text-stone-500"
                    style={{ borderRadius: 8 }}
                  >
                    Bài này không còn cặp nào ở ngưỡng {threshold}% — hãy hạ ngưỡng xuống để xem thêm.
                  </li>
                )}
              </ul>
            </div>

            <div className="border border-stone-200 bg-white p-4" style={{ borderRadius: 10 }}>
              <h2 className="text-sm font-semibold text-stone-900">Các cặp tương đồng cao nhất</h2>
              <ul className="mt-3 space-y-2">
                {pairs.slice(0, 6).map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 border-b border-stone-100 pb-2 text-xs last:border-0 last:pb-0"
                  >
                    <Link
                      to={compareLink(p.aId, p.bId)}
                      className="min-w-0 flex-1 truncate text-stone-700 hover:text-stone-900 hover:underline"
                    >
                      {p.aName} ↔ {p.bName}
                    </Link>
                    <span className="shrink-0 font-bold" style={{ color: toneFill[nodeOf.get(p.aId)?.tone ?? "innocent"] }}>
                      {p.similarity}%
                    </span>
                  </li>
                ))}
                {pairs.length === 0 && (
                  <li className="text-xs text-stone-500">Chưa có cặp nào được so sánh.</li>
                )}
              </ul>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
