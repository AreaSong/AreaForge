import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Focus, List, Maximize2, Pin, ZoomIn, ZoomOut } from "lucide-react";
import { useMemo, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload } from "../../types/domain";

type GraphKind =
  | "workspace"
  | "group"
  | "subject"
  | "stage"
  | "syllabus"
  | "point"
  | "resource"
  | "card"
  | "task"
  | "retest";

interface GraphNode {
  key: string;
  kind: GraphKind;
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

const KIND_LABELS: Record<GraphKind, string> = {
  workspace: "工作区",
  group: "科目分组",
  subject: "科目",
  stage: "路线阶段",
  syllabus: "考纲",
  point: "考点",
  resource: "资料笔记",
  card: "错题/闪卡",
  task: "任务",
  retest: "专项复测",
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
  const [neighborOnly, setNeighborOnly] = useState(false);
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
    nList.push({ key: wsKey, kind: "workspace", label: data.workspace.name.slice(0, 10), color: "#2dd4bf", ...pos(wsKey, 470, 42) });

    // Distinct subject groups
    const groups = Array.from(new Set(data.subjects.map((s) => s.groupName).filter((x): x is string => Boolean(x))));
    groups.forEach((g, i) => {
      const gk = `grp:${g}`;
      nList.push({ key: gk, kind: "group", label: g.slice(0, 9), color: "#f59e0b", ...pos(gk, 260 + i * 200, 110) });
      eList.push({ from: wsKey, to: gk, relation: "分组" });
    });

    // Stages on the right flank of workspace
    data.stages.slice(0, 4).forEach((st, i) => {
      const sk = `stg:${st.id}`;
      nList.push({ key: sk, kind: "stage", label: st.name.slice(0, 9), color: "#ec4899", ...pos(sk, 690 + (i % 2) * 145, 95 + Math.floor(i / 2) * 48) });
      eList.push({ from: wsKey, to: sk, relation: "阶段" });
    });

    data.subjects.forEach((s, i) => {
      const k = `subj:${s.id}`;
      const x = 90 + (i * 760) / Math.max(1, data.subjects.length - 1);
      nList.push({ key: k, kind: "subject", label: s.name.slice(0, 9), color: s.color, ...pos(k, x, 185) });
      eList.push({ from: s.groupName ? `grp:${s.groupName}` : wsKey, to: k, relation: "包含" });
    });

    data.syllabusNodes.slice(0, 10).forEach((n, i) => {
      const k = `syl:${n.id}`;
      nList.push({ key: k, kind: "syllabus", label: n.title.slice(0, 9), color: "#38bdf8", ...pos(k, 100 + (i % 5) * 185, 275 + Math.floor(i / 5) * 58) });
      eList.push({ from: `subj:${n.subjectId}`, to: k, relation: "考纲" });
    });

    data.knowledgePoints.slice(0, 6).forEach((p, i) => {
      const k = `pt:${p.id}`;
      nList.push({ key: k, kind: "point", label: p.title.slice(0, 9), color: "#a78bfa", ...pos(k, 110 + i * 145, 395) });
      eList.push({ from: p.syllabusNodeId ? `syl:${p.syllabusNodeId}` : `subj:${p.subjectId}`, to: k, relation: "考点" });
    });

    data.resources.slice(0, 5).forEach((r, i) => {
      const k = `res:${r.id}`;
      nList.push({ key: k, kind: "resource", label: r.title.slice(0, 9), color: "#22d3ee", ...pos(k, 125 + i * 175, 455) });
      eList.push({ from: r.syllabusNodeId ? `syl:${r.syllabusNodeId}` : `subj:${r.subjectId}`, to: k, relation: "资料" });
    });

    data.cards.slice(0, 6).forEach((c, i) => {
      const k = `card:${c.id}`;
      nList.push({ key: k, kind: "card", label: c.front.slice(0, 9), color: c.kind === "mistake" ? "#fb7185" : "#34d399", ...pos(k, 110 + i * 145, 515) });
      eList.push({ from: c.syllabusNodeId ? `syl:${c.syllabusNodeId}` : `subj:${c.subjectId}`, to: k, relation: "证据" });
    });

    data.tasks.filter((t) => !t.completed).slice(0, 5).forEach((t, i) => {
      const k = `task:${t.id}`;
      nList.push({ key: k, kind: "task", label: t.title.slice(0, 9), color: "#facc15", ...pos(k, 125 + i * 175, 575) });
      eList.push({ from: t.syllabusNodeId ? `syl:${t.syllabusNodeId}` : `subj:${t.subjectId}`, to: k, relation: "行动" });
    });

    data.retests.slice(0, 4).forEach((rt, i) => {
      const k = `rt:${rt.id}`;
      nList.push({ key: k, kind: "retest", label: rt.title.slice(0, 9), color: "#fb923c", ...pos(k, 180 + i * 195, 632) });
      const firstNode = rt.nodeIds[0];
      if (firstNode) eList.push({ from: `syl:${firstNode}`, to: k, relation: "复测" });
    });

    return { nodes: nList, edges: eList };
  }, [data, layoutMap, overrides]);

  const visibleNodes = useMemo(() => {
    let base = kindFilter === "all" ? nodes : nodes.filter((n) => n.kind === kindFilter);
    if (neighborOnly && selectedKey) {
      const keep = new Set<string>([selectedKey]);
      for (const e of edges) {
        if (e.from === selectedKey) keep.add(e.to);
        if (e.to === selectedKey) keep.add(e.from);
      }
      base = base.filter((n) => keep.has(n.key));
    }
    return base;
  }, [nodes, edges, kindFilter, neighborOnly, selectedKey]);

  const nodeMap = new Map(visibleNodes.map((n) => [n.key, n]));
  const visibleEdges = edges.filter((e) => nodeMap.has(e.from) && nodeMap.has(e.to));
  const focused = selectedKey ? nodes.find((n) => n.key === selectedKey) ?? null : null;

  function nudgeSelected(dx: number, dy: number) {
    if (!focused) return;
    setOverrides((prev) => ({
      ...prev,
      [focused.key]: { x: Math.max(60, Math.min(880, focused.x + dx)), y: Math.max(30, Math.min(650, focused.y + dy)) },
    }));
  }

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
        eyebrow="KNOWLEDGE CANVAS · 全域 10 实体关联图谱画布"
        title="工作区 · 分组 · 阶段 · 科目 · 考纲 · 考点 · 资料 · 错题 · 任务 · 复测"
        subtitle="支持拖拽定位、选中节点「展开 1 层邻居」聚焦、方向键微调坐标并跨端同步。"
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant={neighborOnly ? "primary" : "secondary"}
              size="sm"
              disabled={!selectedKey}
              onClick={() => setNeighborOnly((v) => !v)}
            >
              <Focus className="size-3.5" /> {neighborOnly ? "显示全图" : "仅看 1 层邻居"}
            </Button>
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
        {(Object.entries(KIND_LABELS) as Array<[GraphKind, string]>).map(([k, lbl]) => (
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
        <Card
          className="p-0 overflow-hidden relative focus:outline-none focus:ring-1 focus:ring-teal-400/50"
          tabIndex={0}
          onKeyDown={(e) => {
            if (!focused) return;
            const step = e.shiftKey ? 32 : 12;
            if (e.key === "ArrowUp") { e.preventDefault(); nudgeSelected(0, -step); }
            else if (e.key === "ArrowDown") { e.preventDefault(); nudgeSelected(0, step); }
            else if (e.key === "ArrowLeft") { e.preventDefault(); nudgeSelected(-step, 0); }
            else if (e.key === "ArrowRight") { e.preventDefault(); nudgeSelected(step, 0); }
          }}
        >
          <svg
            viewBox="0 0 940 675"
            className="h-[510px] w-full bg-[#070b0f] select-none"
            onMouseMove={(e) => {
              if (!draggingKey) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = (((e.clientX - rect.left) / rect.width) * 940) / zoom;
              const y = (((e.clientY - rect.top) / rect.height) * 675) / zoom;
              setOverrides((prev) => ({ ...prev, [draggingKey]: { x, y } }));
            }}
            onMouseUp={() => setDraggingKey(null)}
            onMouseLeave={() => setDraggingKey(null)}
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
            <div className="absolute bottom-3 left-3 forge-glass rounded-xl px-3 py-2 text-xs flex flex-wrap items-center gap-2">
              <div>
                <span className="text-zinc-400">{KIND_LABELS[focused.kind]}：</span>
                <strong className="text-white">{focused.label}</strong>
              </div>
              <div className="flex items-center gap-0.5">
                <Button variant="ghost" size="sm" className="!px-1" onClick={() => nudgeSelected(-12, 0)} title="左移">
                  <ArrowLeft className="size-3" />
                </Button>
                <Button variant="ghost" size="sm" className="!px-1" onClick={() => nudgeSelected(0, -12)} title="上移">
                  <ArrowUp className="size-3" />
                </Button>
                <Button variant="ghost" size="sm" className="!px-1" onClick={() => nudgeSelected(0, 12)} title="下移">
                  <ArrowDown className="size-3" />
                </Button>
                <Button variant="ghost" size="sm" className="!px-1" onClick={() => nudgeSelected(12, 0)} title="右移">
                  <ArrowRight className="size-3" />
                </Button>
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
