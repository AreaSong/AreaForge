import { FolderPlus, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, KpiTile, PageHeader, ProgressBar } from "../../components/common/Primitives";
import type { BootstrapPayload } from "../../types/domain";

const STATUS_META: Record<string, { label: string; tone: "neutral" | "sky" | "teal" | "emerald" | "amber" }> = {
  unstarted: { label: "未开始", tone: "neutral" },
  learning: { label: "学习中", tone: "amber" },
  covered: { label: "已覆盖", tone: "sky" },
  verified: { label: "已验证", tone: "emerald" },
  deferred: { label: "暂缓", tone: "neutral" },
};

interface SyllabiWorkstationProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function SyllabiWorkstation({ data, onRefresh, onNotify }: SyllabiWorkstationProps) {
  const [subjectId, setSubjectId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [riskOnly, setRiskOnly] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [outline, setOutline] = useState("- 第一章 核心概念\n  - 1.1 定义与边界\n  - 1.2 高频题型与反例");

  const nodes = useMemo(() => {
    return data.syllabusNodes.filter((n) => {
      if (subjectId !== "all" && n.subjectId !== subjectId) return false;
      if (statusFilter !== "all" && n.status !== statusFilter) return false;
      if (riskOnly && n.masteryScore >= 60) return false;
      return true;
    });
  }, [data.syllabusNodes, subjectId, statusFilter, riskOnly]);

  const total = Math.max(1, data.syllabusNodes.length);
  const coveredPct = Math.round(
    (data.syllabusNodes.filter((n) => n.status !== "unstarted").length / total) * 100,
  );
  const verifiedPct = Math.round(
    (data.syllabusNodes.filter((n) => n.status === "verified").length / total) * 100,
  );
  const weakCount = data.syllabusNodes.filter((n) => n.masteryScore < 60).length;

  async function handleAddNode(e: React.FormEvent) {
    e.preventDefault();
    const targetSubj = subjectId === "all" ? data.subjects[0]?.id : subjectId;
    if (!newTitle.trim() || !targetSubj) return;
    await forgeApi.upsertSyllabus({
      subjectId: targetSubj,
      title: newTitle.trim(),
      status: "learning",
      importance: 4,
      masteryScore: 40,
    });
    setNewTitle("");
    await onRefresh();
    onNotify("已新增考纲章节节点");
  }

  async function handleImport() {
    const targetSubj = subjectId === "all" ? data.subjects[0]?.id : subjectId;
    if (!targetSubj || !outline.trim()) return;
    const res = await forgeApi.importLearningTree(targetSubj, outline);
    setImportOpen(false);
    await onRefresh();
    onNotify(`已批量导入 ${res.length} 个考纲章节节点`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SYLLABI BATTLE MAP · 考纲作战地图"
        title="多级考纲知识树与风险筛选"
        subtitle="支持缩进 Markdown 批量导入整本大纲，按覆盖率、复测验证率与薄弱风险精准推进。"
        actions={
          <Button variant="primary" size="sm" onClick={() => setImportOpen((v) => !v)}>
            <Upload className="size-3.5" /> 批量导入学习树
          </Button>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        <KpiTile label="考纲覆盖率" value={coveredPct} unit="%" tone="text-sky-300" />
        <KpiTile label="复测验证率" value={verifiedPct} unit="%" tone="text-emerald-300" />
        <KpiTile label="薄弱风险节点" value={weakCount} unit="个" tone="text-rose-300" hint="掌握度 < 60%" />
      </div>

      {importOpen ? (
        <Card className="border-teal-400/30 space-y-3">
          <div className="text-xs font-semibold text-teal-200">
            粘贴缩进 Markdown 大纲（按 2 空格缩进自动构建父子章节树）
          </div>
          <textarea
            rows={5}
            value={outline}
            onChange={(e) => setOutline(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-black/40 p-3 font-mono-num text-xs text-zinc-100"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setImportOpen(false)}>
              取消
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleImport()}>
              解析并导入至当前科目
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Dual-Layer Filters */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubjectId("all")}
            className={`rounded-lg px-2.5 py-1 text-xs cursor-pointer ${
              subjectId === "all" ? "bg-teal-400/20 text-teal-200 border border-teal-400/35" : "bg-white/[0.03] text-zinc-400"
            }`}
          >
            全部科目
          </button>
          {data.subjects.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSubjectId(s.id)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs cursor-pointer ${
                subjectId === s.id ? "bg-teal-400/20 text-white border border-teal-400/35" : "bg-white/[0.03] text-zinc-400"
              }`}
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
          <div className="flex flex-wrap gap-1.5">
            {(["all", "unstarted", "learning", "covered", "verified", "deferred"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] cursor-pointer ${
                  statusFilter === st ? "bg-white/15 text-white font-medium" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {st === "all" ? "全部状态" : STATUS_META[st].label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-xs text-rose-200 cursor-pointer">
            <input type="checkbox" checked={riskOnly} onChange={(e) => setRiskOnly(e.target.checked)} />
            仅看薄弱风险节点 (&lt;60%)
          </label>
        </div>
      </Card>

      {/* Quick Inline Add Node */}
      <form onSubmit={handleAddNode} className="flex gap-2">
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="新增考纲节点标题..."
          className="h-9 flex-1 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-zinc-100"
        />
        <Button type="submit" variant="secondary" size="sm">
          <FolderPlus className="size-3.5" /> 新增节点
        </Button>
      </form>

      {/* Node List */}
      <div className="space-y-2">
        {nodes.map((node) => {
          const subj = data.subjects.find((s) => s.id === node.subjectId);
          const meta = STATUS_META[node.status] ?? STATUS_META.learning;
          return (
            <Card key={node.id} className={`space-y-2 ${node.parentId ? "ml-6 border-l-2 border-l-teal-400/30" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: subj?.color ?? "#2dd4bf" }} />
                  <span className="text-sm font-medium text-white truncate">{node.title}</span>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                  {subj ? <span className="text-[11px] text-zinc-500">{subj.name}</span> : null}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={node.status}
                    onChange={async (e) => {
                      await forgeApi.upsertSyllabus({
                        id: node.id,
                        subjectId: node.subjectId,
                        parentId: node.parentId,
                        title: node.title,
                        status: e.target.value,
                        importance: node.importance,
                        masteryScore: node.masteryScore,
                      });
                      await onRefresh();
                    }}
                    className="h-7 rounded-lg border border-white/10 bg-black/40 px-2 text-[11px] text-zinc-200"
                  >
                    {Object.entries(STATUS_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <span className="font-mono-num text-xs font-semibold text-teal-300 w-10 text-right">
                    {node.masteryScore}%
                  </span>
                </div>
              </div>
              <ProgressBar percent={node.masteryScore} color={subj?.color ?? "#2dd4bf"} />
            </Card>
          );
        })}
      </div>
    </div>
  );
}
