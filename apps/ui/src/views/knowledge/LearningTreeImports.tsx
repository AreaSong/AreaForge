import { CheckCircle2, Download, FileCode2, History, RotateCcw, SearchCheck, Upload } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, TreeImportPreview } from "../../types/domain";

const BUILTIN_TEMPLATES: Array<{ label: string; outline: string }> = [
  {
    label: "408 数据结构标准大纲",
    outline: [
      "- 线性表",
      "  - 顺序表与链表对比",
      "  - 栈、队列与双端队列",
      "- 树与二叉树",
      "  - 二叉树遍历与线索化",
      "  - 平衡二叉树 AVL 与红黑树",
      "  - 哈夫曼树与并查集",
      "- 图论与查找排序",
      "  - 最短路径 Dijkstra / Floyd",
      "  - B 树、B+ 树与散列表",
      "  - 内部排序稳定性与复杂度",
    ].join("\n"),
  },
  {
    label: "408 操作系统核心大纲",
    outline: [
      "- 进程与线程管理",
      "  - CPU 调度算法对比",
      "  - 信号量与经典同步问题",
      "  - 死锁预防与银行家算法",
      "- 内存管理",
      "  - 分页、分段与段页式",
      "  - 虚拟内存与页面置换算法",
      "- 文件与 I/O 管理",
      "  - 索引节点与目录结构",
      "  - 磁盘调度与缓冲池",
    ].join("\n"),
  },
  {
    label: "408 计算机网络高频大纲",
    outline: [
      "- 数据链路层",
      "  - 滑动窗口与 CSMA/CD",
      "  - 交换机自学习与 VLAN",
      "- 网络层",
      "  - IPv4 子网划分与 CIDR",
      "  - 路由协议 RIP / OSPF / BGP",
      "- 传输层与应用层",
      "  - TCP 三次握手与拥塞控制",
      "  - DNS 与 HTTP/HTTPS 机制",
    ].join("\n"),
  },
  {
    label: "考研数学高频骨架",
    outline: [
      "- 一元微积分",
      "  - 极限与泰勒展开",
      "  - 中值定理与不等式证明",
      "- 多元微积分",
      "  - 条件极值与拉格朗日乘数法",
      "  - 二重积分与曲面积分",
      "- 线性代数",
      "  - 秩、线性相关与方程组解结构",
      "  - 特征值、相似对角化与二次型",
    ].join("\n"),
  },
];

export function LearningTreeImports({
  data,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [subjectId, setSubjectId] = useState(data.subjects[0]?.id ?? "");
  const [label, setLabel] = useState("");
  const [outline, setOutline] = useState(BUILTIN_TEMPLATES[0].outline);
  const [preview, setPreview] = useState<TreeImportPreview | null>(null);
  const [busy, setBusy] = useState(false);

  async function handlePreview() {
    if (!subjectId || !outline.trim()) return;
    setBusy(true);
    try {
      const res = await forgeApi.previewLearningTree(subjectId, outline);
      setPreview(res);
      onNotify(`差异分析完成：将新增 ${res.createCount} 节点，跳过 ${res.skipCount} 个同名节点`);
    } finally {
      setBusy(false);
    }
  }

  async function handleCommit() {
    if (!subjectId || !outline.trim()) return;
    setBusy(true);
    try {
      const batch = await forgeApi.commitLearningTree({
        workspaceId: data.workspace.id,
        subjectId,
        label: label.trim() || undefined,
        markdownOutline: outline,
      });
      setPreview(null);
      await onRefresh();
      onNotify(`导入成功：新增 ${batch.createdIds.length} 个考纲节点，跳过 ${batch.skippedCount} 个`);
    } finally {
      setBusy(false);
    }
  }

  async function handleRollback(batchId: string) {
    const res = await forgeApi.rollbackLearningTreeBatch(data.workspace.id, batchId);
    await onRefresh();
    onNotify(`已回滚该导入批次（归档 ${res.rolledBack} 个节点）`);
  }

  async function handleExport(format: "md" | "json", onlyCurrentSubject: boolean) {
    const exported = await forgeApi.exportLearningTree(
      data.workspace.id,
      onlyCurrentSubject ? subjectId : undefined,
    );
    const content = format === "md" ? exported.markdown : JSON.stringify(exported.jsonTree, null, 2);
    const mime = format === "md" ? "text/markdown;charset=utf-8" : "application/json";
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `areaforge-learning-tree-${new Date().toISOString().slice(0, 10)}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`已导出标准学习树 (${format.toUpperCase()})`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="LEARNING TREE IMPORTS · 学习树导入导出工作台"
        title="模板载入 · 导入前差异预览 · 批次可回滚 · 标准学习树导出"
        subtitle="每次导入先比对已有章节树（按父子路径去重），确认后写入并保留可回滚批次日志。"
        actions={
          <div className="flex flex-wrap gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => void handleExport("md", false)}>
              <Download className="size-3.5 text-teal-300" /> 导出全库 Markdown
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleExport("json", false)}>
              <FileCode2 className="size-3.5 text-sky-300" /> 导出标准 JSON 树
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7 space-y-3 border-teal-400/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">1. 选择目标科目与内置大纲模板</span>
            <div className="flex flex-wrap gap-1.5">
              {BUILTIN_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setOutline(tpl.outline);
                    setLabel(tpl.label);
                    setPreview(null);
                  }}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] text-zinc-300 hover:border-teal-400/40 hover:text-teal-200 cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setPreview(null);
              }}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-100"
            >
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  目标科目：{s.name}
                </option>
              ))}
            </select>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="导入批次备注（可选，例：408 官网考纲）"
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
            />
          </div>

          <textarea
            rows={10}
            value={outline}
            onChange={(e) => {
              setOutline(e.target.value);
              setPreview(null);
            }}
            className="w-full rounded-xl border border-white/10 bg-black/45 p-3 font-mono-num text-xs text-zinc-100"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="ghost" size="sm" onClick={() => void handleExport("md", true)}>
              仅导出当前科目 Markdown
            </Button>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => void handlePreview()}>
                <SearchCheck className="size-3.5 text-teal-300" /> 生成导入前差异预览
              </Button>
              <Button variant="primary" size="sm" disabled={busy} onClick={() => void handleCommit()}>
                <Upload className="size-3.5" /> 确认写入考纲树
              </Button>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">2. 导入差异预览 (Diff Preview)</h3>
            {preview ? (
              <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                <Badge tone="emerald">+{preview.createCount} 新增</Badge>
                <Badge tone="neutral">{preview.skipCount} 跳过</Badge>
              </div>
            ) : null}
          </div>

          {preview ? (
            <div className="max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
              {preview.nodes.map((node, idx) => (
                <div
                  key={`${node.title}-${idx}`}
                  style={{ marginLeft: `${Math.min(node.depth, 4) * 14}px` }}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                    node.action === "create"
                      ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-100"
                      : "border-white/[0.06] bg-white/[0.02] text-zinc-500"
                  }`}
                >
                  <span className="truncate">{node.title}</span>
                  <span className="shrink-0 text-[10px]">
                    {node.action === "create" ? "新增" : "跳过"}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/10 py-12 text-center text-xs text-zinc-500">
              点击左侧「生成导入前差异预览」，先检查哪些章节会被新增、哪些已存在跳过。
            </div>
          )}
        </Card>
      </div>

      {/* Import Batch History */}
      <Card className="space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <History className="size-4 text-teal-300" /> 历史导入批次 ({data.treeImportBatches.length})
        </div>
        {data.treeImportBatches.length === 0 ? (
          <p className="text-xs text-zinc-500">暂无通过本工作台导入的批次记录。</p>
        ) : (
          <div className="space-y-2">
            {data.treeImportBatches.map((batch) => {
              const subj = data.subjects.find((s) => s.id === batch.subjectId);
              return (
                <div
                  key={batch.id}
                  className="forge-tile flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white">{batch.label}</span>
                      {subj ? <Badge tone="neutral">{subj.name}</Badge> : null}
                      {batch.rolledBack ? (
                        <Badge tone="amber">已回滚</Badge>
                      ) : (
                        <Badge tone="emerald">
                          <CheckCircle2 className="size-3" /> 新增 {batch.createdIds.length} · 跳过 {batch.skippedCount}
                        </Badge>
                      )}
                    </div>
                    <div className="font-mono-num text-[10px] text-zinc-500">
                      {batch.importedAt.slice(0, 19).replace("T", " ")}
                    </div>
                  </div>
                  {!batch.rolledBack && batch.createdIds.length > 0 ? (
                    <Button variant="ghost" size="sm" onClick={() => void handleRollback(batch.id)}>
                      <RotateCcw className="size-3.5 text-amber-300" /> 回滚本批次
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
