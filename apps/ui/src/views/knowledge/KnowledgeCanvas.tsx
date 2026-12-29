import { List, Maximize2, Pin, ZoomIn, ZoomOut } from "lucide-react";
import { useMemo, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload } from "../../types/domain";

interface GraphNode {
  key: string;
  kind: "workspace" | "subject" | "syllabus" | "point" | "card" | "resource" | "stage";
  label: string;
  color: string;
  x: number;
  y: number;
  pinned?: boolean;
}

interface GraphEdge {
  from: string;
  to: string;
  relation: string;
}

const KIND_LABELS: Record<GraphNode["kind"], string> = {
  workspace: "工作区",
  subject: "科目",
  syllabus: "考纲",
  point: "考点",
  card: "错题/闪卡",
  resource: "资料笔记",
  stage: "阶段",
};

export function KnowledgeCanvas({
  data,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [listFallback, setListFallback] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, { x: number; y: number }>>({});

  const layoutMap = useMemo(() => {
    const m = new Map<string, { x: number; y: number; pinned: boolean }>();
    for (const l of data.canvasLayouts) {
      m.set(l.entityKey, { x: l.x, y: l.y, pinned: l.pinned });
    }
    return m;
  }, [data.canvasLayouts]);

  const { nodes, edges } = useMemo(() => {
    const nList: GraphNode[] = [];
    const eList: GraphEdge[] = [];
    const pos = (key: string, dx: number, dy: number) => {
      const ov = overrides[key];
      if (ov) return { x: ov.x, y: ov.y, pinned: true };
      const saved = layoutMap.get(key);
      return saved ? { x: saved.x, y: saved.y, pinned: saved.pinned } : { x: dx, y: dy, pinned: false };
    };

    const wsKey = `ws:${data.workspace.id}`;
    nList.push({ key: wsKey, kind: "workspace", label: data.workspace.name, color: "#2dd4bf", ...pos(wsKey, 460, 50) });

    data.subjects.forEach((s, i) => {
      const k = `subj:${s.id}`;
      const x = 90 + (i * 760) / Math.max(1, data.subjects.length - 1);
      nList.push({ key: k, kind: "subject", label: s.name, color: s.color, ...pos(k, x, 160) });
      eList.push({ from: wsKey, to: k, relation: "包含" });
    });

    data.syllabusNodes.slice(0, 12).forEach((n, i) => {
      const k = `syl:${n.id}`;
      const x = 110 + (i % 6) * 140;
      const y = 275 + Math.floor(i / 6) * 70;
      nList.push({ key: k, kind: "syllabus", label: n.title.slice(0, 9), color: "#38bdf8", ...pos(k, x, y) });
      eList.push({ from: `subj:${n.subjectId}`, to: k, relation: "考纲" });
    });

    data.knowledgePoints.slice(0, 8).forEach((p, i) => {
      const k = `pt:${p.id}`;
      nList.push({ key: k, kind: "point", label: p.title.slice(0, 9), color: "#a78bfa", ...pos(k, 130 + i * 110, 410) });
      if (p.syllabusNodeId) eList.push({ from: `syl:${p.syllabusNodeId}`, to: k, relation: "考点" });
    });

    data.cards.slice(0, 8).forEach((c, i) => {
      const k = `card:${c.id}`;
      nList.push({
        key: k,
        kind: "card",
        label: c.front.slice(0, 9),
        color: c.kind === "mistake" ? "#fb7185" : "#34d399",
        ...pos(k, 120 + i * 110, 505),
      });
      if (c.syllabusNodeId) eList.push({ from: `syl:${c.syllabusNodeId}`, to: k, relation: "证据" });
    });

    return { nodes: nList, edges: eList };
  }, [data, layoutMap, overrides]);

  const visibleNodes = kindFilter === "all" ? nodes : nodes.filter((n) => n.kind === kindFilter);
  const nodeMap = new Map(visibleNodes.map((n) => [n.key, n]));
  const visibleEdges = edges.filter((e) => nodeMap.has(e.from) && nodeMap.has(e.to));
  const focused = selectedKey ? nodeMap.get(selectedKey) : null;

  async function pinNode(node: GraphNode) {
    await forgeApi.saveCanvasLayout({
      entityKey: node.key,
      workspaceId: data.workspace.id,
      x: node.x,
      y: node.y,
      pinned: true,
    });
    await onRefresh();
    onNotify(`已固定节点「${node.label}」坐标并同步`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="KNOWLEDGE CANVAS · 全域关联图谱画布"
        title="工作区 · 科目 · 考纲 · 考点 · 错题证据拓扑"
        subtitle="支持拖拽调整节点位置并持久化同步、类型筛选、缩放及等价无障碍列表视图。"
        actions={
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}>
              <ZoomOut className="size-3.5" />
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setZoom(1)}>
              <Maximize2 className="size-3.5" />
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}>
              <ZoomIn className="size-3.5" />
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setListFallback((v) => !v)}>
              <List className="size-3.5" /> {listFallback ? "图谱视图" : "等价列表"}
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setKindFilter("all")}
          className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
            kindFilter === "all" ? "bg-teal-400/20 text-teal-200 border border-teal-400/35" : "bg-white/[0.03] text-zinc-400"
          }`}
        >
          全部实体 ({nodes.length})
        </button>
        {(Object.entries(KIND_LABELS) as Array<[GraphNode["kind"], string]>).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setKindFilter(k)}
            className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
              kindFilter === k ? "bg-teal-400/20 text-teal-200 border border-teal-400/35" : "bg-white/[0.03] text-zinc-400"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {listFallback ? (
        <Card className="divide-y divide-white/[0.06]">
          {visibleNodes.map((n) => (
            <div key={n.key} className="flex items-center justify-between py-2 text-xs">
              <span className="flex items-center gap-2 text-zinc-100">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: n.color }} />
                {n.label}
              </span>
              <Badge tone="neutral">{KIND_LABELS[n.kind]}</Badge>
            </div>
          ))}
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden relative">
          <svg
            viewBox="0 0 940 560"
            className="h-[460px] w-full bg-[#070b0f] select-none"
            onMouseMove={(e) => {
              if (!draggingKey) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 940;
              const y = ((e.clientY - rect.top) / rect.height) * 560;
              setOverrides((prev) => ({ ...prev, [draggingKey]: { x, y } }));
            }}
            onMouseUp={() => setDraggingKey(null)}
          >
            <g transform={`scale(${zoom})`}>
              {visibleEdges.map((edge, idx) => {
                const a = nodeMap.get(edge.from)!;
                const b = nodeMap.get(edge.to)!;
                const highlight = selectedKey === edge.from || selectedKey === edge.to;
                return (
                  <line
                    key={idx}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={highlight ? "#2dd4bf" : "rgba(255,255,255,0.12)"}
                    strokeWidth={highlight ? 2 : 1.1}
                  />
                );
              })}

              {visibleNodes.map((n) => {
                const active = selectedKey === n.key;
                return (
                  <g
                    key={n.key}
                    transform={`translate(${n.x},${n.y})`}
                    className="cursor-grab active:cursor-grabbing"
                    onMouseDown={() => {
                      setSelectedKey(n.key);
                      setDraggingKey(n.key);
                    }}
                  >
                    <rect
                      x={-64}
                      y={-17}
                      width={128}
                      height={34}
                      rx={10}
                      fill={active ? "#13292d" : "#0e1619"}
                      stroke={active ? "#2dd4bf" : n.color}
                      strokeWidth={active ? 2 : 1.2}
                    />
                    <text y={4} textAnchor="middle" fill="#f4f4f5" fontSize="10.5">
                      {n.label}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {focused ? (
            <div className="absolute bottom-3 left-3 forge-glass rounded-xl px-3 py-2 text-xs flex items-center gap-3">
              <div>
                <span className="text-zinc-400">{KIND_LABELS[focused.kind]}：</span>
                <strong className="text-white">{focused.label}</strong>
              </div>
              <Button variant="secondary" size="sm" onClick={() => void pinNode(focused)}>
                <Pin className="size-3 text-teal-300" /> 固定并同步坐标
              </Button>
            </div>
          ) : null}
        </Card>
      )}
    </div>
  );
}
