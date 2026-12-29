import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, KnowledgeRetest } from "../../types/domain";

const METHODS = [
  { id: "recall_explain", label: "主动回忆 + 讲解" },
  { id: "basic_quiz", label: "基础题检验" },
  { id: "variant_apply", label: "变式应用" },
  { id: "timed_synthesis", label: "限时综合应用" },
] as const;

export function RetestsWorkstation({
  data,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [method, setMethod] = useState("recall_explain");
  const [selectedPoints, setSelectedPoints] = useState<string[]>([]);
  const [selectedNodes, setSelectedNodes] = useState<string[]>([]);
  const [running, setRunning] = useState<KnowledgeRetest | null>(null);
  const [score, setScore] = useState(85);
  const [status, setStatus] = useState<"passed" | "partial" | "failed">("passed");
  const [reflection, setReflection] = useState("");
  const [remedyDraft, setRemedyDraft] = useState(true);

  const pending = data.retests.filter((r) => r.status === "pending");
  const done = data.retests.filter((r) => r.status !== "pending");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await forgeApi.upsertRetest({
      workspaceId: data.workspace.id,
      title: title.trim(),
      method,
      pointIds: selectedPoints,
      nodeIds: selectedNodes,
    });
    setTitle("");
    setSelectedPoints([]);
    setSelectedNodes([]);
    await onRefresh();
    onNotify("已创建专项复测任务");
  }

  async function handleSubmitResult() {
    if (!running) return;
    await forgeApi.submitRetest({
      retestId: running.id,
      status,
      score,
      reflection,
      createRemedyDraft: remedyDraft && status !== "passed",
    });
    setRunning(null);
    setReflection("");
    await onRefresh();
    onNotify("专项复测已完成，已自动更新关联考点与考纲掌握度");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="KNOWLEDGE RETESTS · 专项复测引擎"
        title="跨考纲多选知识点闭卷复测"
        subtitle="专项复测验证单个/一组知识点是否稳定掌握，结果自动回写考点与考纲验证态。"
      />

      <Card className="space-y-3">
        <div className="text-xs font-semibold text-teal-200">新建专项复测</div>
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="复测主题（例：多元极值边界 + 银行家算法讲解）"
              className="sm:col-span-2 h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
            />
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
            >
              {METHODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] text-zinc-400">勾选关联考点（可跨科目多选）：</div>
            <div className="flex flex-wrap gap-1.5">
              {data.knowledgePoints.map((p) => {
                const on = selectedPoints.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setSelectedPoints((prev) => (on ? prev.filter((x) => x !== p.id) : [...prev, p.id]))
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] cursor-pointer ${
                      on ? "bg-teal-400/20 text-teal-200 border border-teal-400/40" : "border border-white/10 text-zinc-400"
                    }`}
                  >
                    {p.title.slice(0, 20)}
                  </button>
                );
              })}
              {data.syllabusNodes.slice(0, 5).map((n) => {
                const on = selectedNodes.includes(n.id);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() =>
                      setSelectedNodes((prev) => (on ? prev.filter((x) => x !== n.id) : [...prev, n.id]))
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] cursor-pointer ${
                      on ? "bg-sky-400/20 text-sky-200 border border-sky-400/40" : "border border-white/10 text-zinc-500"
                    }`}
                  >
                    考纲:{n.title.slice(0, 14)}
                  </button>
                );
              })}
            </div>
          </div>

          <Button type="submit" variant="primary" size="sm">
            <Plus className="size-3.5" /> 创建复测
          </Button>
        </form>
      </Card>

      {running ? (
        <Card className="border-teal-400/35 space-y-3">
          <div className="text-sm font-semibold text-white">执行复测收口：{running.title}</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                ["passed", "稳定通过 (verified)"],
                ["partial", "部分卡壳 (covered)"],
                ["failed", "未能独立完成"],
              ] as const
            ).map(([st, lbl]) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatus(st);
                  setScore(st === "passed" ? 90 : st === "partial" ? 65 : 35);
                }}
                className={`rounded-xl border py-2 text-xs cursor-pointer ${
                  status === st ? "border-teal-400/50 bg-teal-400/15 text-teal-100 font-medium" : "border-white/10 text-zinc-400"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-zinc-400">自评掌握分：{score}</span>
            <input type="range" min={0} max={100} value={score} onChange={(e) => setScore(Number(e.target.value))} className="flex-1 accent-teal-400" />
          </div>
          <input
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="复测结论：哪一步卡壳或已彻底打通..."
            className="w-full h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
          />
          {status !== "passed" ? (
            <label className="flex items-center gap-2 text-xs text-amber-200 cursor-pointer">
              <input type="checkbox" checked={remedyDraft} onChange={(e) => setRemedyDraft(e.target.checked)} />
              自动生成一条补救草稿送入确认中心
            </label>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setRunning(null)}>
              取消
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleSubmitResult()}>
              <CheckCircle2 className="size-3.5" /> 提交复测并更新掌握度
            </Button>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-2.5">
          <h3 className="text-sm font-semibold text-white">待处理复测 ({pending.length})</h3>
          {pending.map((r) => (
            <div key={r.id} className="forge-tile rounded-xl p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-medium text-white truncate">{r.title}</div>
                <div className="text-[11px] text-zinc-500">
                  {METHODS.find((m) => m.id === r.method)?.label} · {r.scheduledDate}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="primary" size="sm" onClick={() => setRunning(r)}>
                  开始检验
                </Button>
                <Button variant="ghost" size="sm" onClick={async () => { await forgeApi.deleteRetest(r.id); await onRefresh(); }}>
                  <Trash2 className="size-3.5 text-zinc-500" />
                </Button>
              </div>
            </div>
          ))}
        </Card>

        <Card className="space-y-2.5">
          <h3 className="text-sm font-semibold text-white">已完成复测 ({done.length})</h3>
          {done.map((r) => (
            <div key={r.id} className="forge-tile rounded-xl p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-100 truncate">{r.title}</span>
                <Badge tone={r.status === "passed" ? "emerald" : r.status === "partial" ? "amber" : "rose"}>
                  {r.score ?? 0} 分 · {r.status === "passed" ? "通过" : r.status === "partial" ? "部分" : "未过"}
                </Badge>
              </div>
              {r.reflection ? <p className="text-[11px] text-zinc-400">{r.reflection}</p> : null}
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
