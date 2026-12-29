import { ArchiveRestore, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import type { ArchivedItemsPayload } from "../../types/domain";
import { Badge, Button, Card } from "../common/Primitives";

type ArchiveTab = "cards" | "syllabus_nodes" | "tasks" | "knowledge_points" | "study_resources";

const TABS: Array<{ id: ArchiveTab; label: string }> = [
  { id: "cards", label: "闪卡与错题" },
  { id: "syllabus_nodes", label: "考纲节点" },
  { id: "tasks", label: "学习任务" },
  { id: "knowledge_points", label: "独立考点" },
  { id: "study_resources", label: "资料笔记" },
];

interface ArchiveDrawerModalProps {
  open: boolean;
  workspaceId: string;
  initialTab?: ArchiveTab;
  onClose: () => void;
  onRestored: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function ArchiveDrawerModal({
  open,
  workspaceId,
  initialTab = "cards",
  onClose,
  onRestored,
  onNotify,
}: ArchiveDrawerModalProps) {
  const [tab, setTab] = useState<ArchiveTab>(initialTab);
  const [archived, setArchived] = useState<ArchivedItemsPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setArchived(await forgeApi.listArchivedItems(workspaceId));
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      void reload();
    }
  }, [open, initialTab, reload]);

  if (!open) return null;

  const items: Array<{ id: string; title: string; subtitle: string }> = !archived
    ? []
    : tab === "cards"
      ? archived.cards.map((c) => ({
          id: c.id,
          title: c.front.slice(0, 72),
          subtitle: c.kind === "mistake" ? `错题 · ${c.errorTag ?? "未分类"}` : "知识闪卡",
        }))
      : tab === "syllabus_nodes"
        ? archived.syllabusNodes.map((n) => ({
            id: n.id,
            title: n.title,
            subtitle: `状态 ${n.status} · 掌握度 ${n.masteryScore}%`,
          }))
        : tab === "tasks"
          ? archived.tasks.map((t) => ({
              id: t.id,
              title: t.title,
              subtitle: `计划日 ${t.plannedDate} · ${t.estimatedMinutes}m`,
            }))
          : tab === "knowledge_points"
            ? archived.knowledgePoints.map((p) => ({
                id: p.id,
                title: p.title,
                subtitle: p.boundaryNote || `掌握度 ${p.masteryScore}%`,
              }))
            : archived.resources.map((r) => ({
                id: r.id,
                title: r.title,
                subtitle: `资料类型 ${r.kind} · 进度 ${r.progressPercent}%`,
              }));

  async function handleRestore(entityId: string) {
    await forgeApi.restoreArchivedItem(tab, entityId);
    await reload();
    await onRestored();
    onNotify("已恢复该归档记录并写入同步日志");
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-2xl max-h-[82vh] flex flex-col gap-3 border-teal-400/25 bg-[#0d1217] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArchiveRestore className="size-4 text-teal-300" />
            <h3 className="text-sm font-bold text-white">已归档记录与一键恢复</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-2.5 py-1 text-xs cursor-pointer ${
                tab === t.id
                  ? "bg-teal-400/20 text-teal-200 border border-teal-400/40"
                  : "bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[200px]">
          {loading ? (
            <div className="py-10 text-center text-xs text-zinc-500">正在加载归档列表...</div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              当前分类下没有已归档（软删除）记录。
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="forge-tile flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-zinc-100 truncate">{item.title}</div>
                  <div className="text-[11px] text-zinc-500 truncate">{item.subtitle}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone="neutral">已归档</Badge>
                  <Button variant="secondary" size="sm" onClick={() => void handleRestore(item.id)}>
                    <RotateCcw className="size-3" /> 恢复
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
