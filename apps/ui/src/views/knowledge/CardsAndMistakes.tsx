import { ArchiveRestore, CheckCircle2, Edit3, Eye, History, Play, Plus, Trash2, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { LatexBlock } from "../../components/common/LatexBlock";
import { Badge, Button, Card, KpiTile, PageHeader } from "../../components/common/Primitives";
import { ArchiveDrawerModal } from "../../components/overlays/ArchiveDrawerModal";
import type { BootstrapPayload, KnowledgeCard } from "../../types/domain";
import { VaultCardEditor } from "../VaultCardEditor";
import { CardDetailModal } from "./CardDetailModal";

const MASTERY_STATES: Record<string, string> = {
  understood: "理解了",
  fuzzy: "似懂非懂",
  unknown: "不会",
  relearn: "需要重学",
  pre_exam: "考前再看",
  suspended: "已暂停排期",
};

const ERROR_TAGS = ["概念混淆", "公式不熟", "方法错误", "计算粗心", "时间压力", "题型陌生", "未分类"];

export function CardsWorkstation({
  data,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [subjectId, setSubjectId] = useState("all");
  const [mastery, setMastery] = useState("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<KnowledgeCard | null>(null);
  const [detailCard, setDetailCard] = useState<KnowledgeCard | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const dueSet = useMemo(() => new Set(data.dueCardIds), [data.dueCardIds]);
  const cards = data.cards.filter((c) => {
    if (subjectId !== "all" && c.subjectId !== subjectId) return false;
    if (mastery !== "all" && c.masteryState !== mastery) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="KNOWLEDGE CARDS · 知识卡片库"
        title="双列高密度 LaTeX 卡片库与历史评分流水"
        subtitle="支持掌握 5 态 + 暂停排期筛选、点开卡片查看完整 FSRS 复习历史与一键转正式任务。"
        actions={
          <div className="flex gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => setArchiveOpen(true)}>
              <ArchiveRestore className="size-3.5" /> 已归档恢复
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditing(null);
                setEditorOpen(true);
              }}
            >
              <Plus className="size-3.5" /> 新建卡片
            </Button>
          </div>
        }
      />

      {editorOpen ? (
        <VaultCardEditor
          workspaceId={data.workspace.id}
          subjects={data.subjects}
          syllabusNodes={data.syllabusNodes}
          initialCard={editing}
          defaultSubjectId={subjectId === "all" ? (data.subjects[0]?.id ?? "") : subjectId}
          defaultNodeId={null}
          serverBaseUrl={data.settings.syncServerUrl}
          syncToken={data.settings.syncToken}
          onSaved={async () => {
            setEditorOpen(false);
            setEditing(null);
            await onRefresh();
          }}
          onCancel={() => {
            setEditorOpen(false);
            setEditing(null);
          }}
          onNotify={onNotify}
        />
      ) : null}

      <div className="flex flex-wrap gap-2">
        <select
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          className="h-8 rounded-lg border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
        >
          <option value="all">全部科目</option>
          {data.subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={mastery}
          onChange={(e) => setMastery(e.target.value)}
          className="h-8 rounded-lg border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
        >
          <option value="all">全部掌握状态</option>
          {Object.entries(MASTERY_STATES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {cards.map((c) => {
          const subj = data.subjects.find((s) => s.id === c.subjectId);
          return (
            <Card key={c.id} className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={c.kind === "mistake" ? "rose" : "teal"}>
                    {c.kind === "mistake" ? "错题" : "闪卡"}
                  </Badge>
                  {subj ? <Badge tone="neutral">{subj.name}</Badge> : null}
                  <Badge tone={c.masteryState === "suspended" ? "amber" : "sky"}>
                    {MASTERY_STATES[c.masteryState] ?? c.masteryState}
                  </Badge>
                  <span className="font-mono-num text-[10px] text-zinc-500">r{c.revision}</span>
                  {dueSet.has(c.id) ? <Badge tone="amber">到期</Badge> : null}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setDetailCard(c)} title="详情与评分流水">
                    <History className="size-3.5 text-teal-300" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(c);
                      setEditorOpen(true);
                    }}
                  >
                    <Edit3 className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await forgeApi.deleteCard(c.id);
                      await onRefresh();
                      onNotify("已归档该卡片（可在已归档恢复）");
                    }}
                  >
                    <Trash2 className="size-3.5 text-zinc-500" />
                  </Button>
                </div>
              </div>
              <LatexBlock text={c.front} className="text-sm text-white" />
              <div className="rounded-xl bg-black/25 border border-white/[0.05] p-2.5">
                <LatexBlock text={c.back} className="text-xs text-zinc-300" />
              </div>
            </Card>
          );
        })}
      </div>

      <CardDetailModal
        card={detailCard}
        subjects={data.subjects}
        syllabusNodes={data.syllabusNodes}
        serverBaseUrl={data.settings.syncServerUrl}
        syncToken={data.settings.syncToken}
        onClose={() => setDetailCard(null)}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />

      <ArchiveDrawerModal
        open={archiveOpen}
        workspaceId={data.workspace.id}
        initialTab="cards"
        onClose={() => setArchiveOpen(false)}
        onRestored={onRefresh}
        onNotify={onNotify}
      />
    </div>
  );
}

export function MistakesWorkstation({
  data,
  initialPractice = false,
  onRefresh,
  onNavigate,
  onNotify,
}: {
  data: BootstrapPayload;
  initialPractice?: boolean;
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onNotify: (msg: string) => void;
}) {
  const [errorTag, setErrorTag] = useState("all");
  const [practicing, setPracticing] = useState(initialPractice);
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(false);
  const [detailCard, setDetailCard] = useState<KnowledgeCard | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);

  useEffect(() => {
    setPracticing(initialPractice);
  }, [initialPractice]);

  const mistakes = data.cards.filter((c) => c.kind === "mistake");
  const filtered = mistakes.filter((m) => errorTag === "all" || (m.errorTag ?? "未分类") === errorTag);
  const dueCount = mistakes.filter((m) => data.dueCardIds.includes(m.id)).length;
  const passedCount = mistakes.filter((m) => m.lastPracticePassed === true).length;
  const failedCount = mistakes.filter((m) => m.lastPracticePassed === false).length;

  const current = filtered[idx] ?? null;

  async function recordPractice(passed: boolean) {
    if (!current) return;
    await forgeApi.practiceMistake(current.id, passed);
    await onRefresh();
    setShown(false);
    setIdx((i) => i + 1);
    onNotify(passed ? "练习通过（未篡改 FSRS 复习排期）" : "已记为最近失败，优先二刷");
  }

  if (practicing) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <PageHeader
          eyebrow="MISTAKE PRACTICE · 错题专项闭卷练习"
          title="独立练习模式（绝不污染 FSRS 遗忘曲线排期）"
          subtitle="先独立闭卷作答再揭示答案；每题通过/失败独立保存，不影响间隔复习排期。"
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPracticing(false);
                onNavigate("/knowledge/mistakes");
              }}
            >
              结束练习返回
            </Button>
          }
        />
        {current ? (
          <Card className="space-y-4 p-6 border-rose-400/25">
            <div className="flex justify-between text-xs text-zinc-400 font-mono-num">
              <span>第 {idx + 1} / {filtered.length} 题</span>
              <span>历史练习 {current.practiceCount} 次</span>
            </div>
            <LatexBlock text={current.front} className="text-base text-white" />
            {shown ? (
              <div className="rounded-xl border border-teal-400/20 bg-teal-950/20 p-4">
                <LatexBlock text={current.back} className="text-sm text-zinc-100" />
              </div>
            ) : null}
            {!shown ? (
              <Button variant="primary" className="w-full" onClick={() => setShown(true)}>
                <Eye className="size-4" /> 揭示答案核对
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Button variant="danger" onClick={() => void recordPractice(false)}>
                  <XCircle className="size-4" /> 仍未做对（标记失败）
                </Button>
                <Button variant="primary" onClick={() => void recordPractice(true)}>
                  <CheckCircle2 className="size-4" /> 独立解出（标记通过）
                </Button>
              </div>
            )}
          </Card>
        ) : (
          <Card className="py-10 text-center space-y-3">
            <p className="text-sm text-teal-200">本轮错题专项练习已全部完成！</p>
            <Button
              variant="primary"
              onClick={() => {
                setPracticing(false);
                setIdx(0);
                onNavigate("/knowledge/mistakes");
              }}
            >
              返回错题本
            </Button>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="MISTAKE LIBRARY · 错题证据库"
        title="7 类错因归因与不污染排期的专项练习"
        subtitle="区分正式 FSRS 复习与专项抽题训练，保留每次练习通过/失败记录与详情流水。"
        actions={
          <div className="flex gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => setArchiveOpen(true)}>
              <ArchiveRestore className="size-3.5" /> 已归档
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={filtered.length === 0}
              onClick={() => {
                setIdx(0);
                setShown(false);
                setPracticing(true);
                onNavigate("/knowledge/mistakes/practice");
              }}
            >
              <Play className="size-3.5" /> 开始专项练习 ({filtered.length})
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiTile label="错题总数" value={mistakes.length} unit="道" />
        <KpiTile label="今日到期" value={dueCount} unit="道" tone="text-amber-300" />
        <KpiTile label="最近练习通过" value={passedCount} unit="道" tone="text-emerald-300" />
        <KpiTile label="最近练习失败" value={failedCount} unit="道" tone="text-rose-300" />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setErrorTag("all")}
          className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
            errorTag === "all" ? "bg-rose-500/20 text-rose-200 border border-rose-400/35" : "bg-white/[0.03] text-zinc-400"
          }`}
        >
          全部错因
        </button>
        {ERROR_TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setErrorTag(tag)}
            className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
              errorTag === tag ? "bg-rose-500/20 text-rose-200 border border-rose-400/35" : "bg-white/[0.03] text-zinc-400"
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtered.map((m) => (
          <Card key={m.id} className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Badge tone="rose">{m.errorTag ?? "未分类"}</Badge>
                {m.lastPracticePassed === true ? <Badge tone="emerald">最近通过</Badge> : null}
                {m.lastPracticePassed === false ? <Badge tone="rose">最近失败</Badge> : null}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[11px] text-zinc-500">已练 {m.practiceCount} 次</span>
                <Button variant="ghost" size="sm" onClick={() => setDetailCard(m)}>
                  <History className="size-3.5 text-teal-300" /> 详情
                </Button>
              </div>
            </div>
            <LatexBlock text={m.front} className="text-sm text-white" />
            <div className="rounded-xl bg-black/25 p-2.5">
              <LatexBlock text={m.back} className="text-xs text-zinc-300" />
            </div>
          </Card>
        ))}
      </div>

      <CardDetailModal
        card={detailCard}
        subjects={data.subjects}
        syllabusNodes={data.syllabusNodes}
        serverBaseUrl={data.settings.syncServerUrl}
        syncToken={data.settings.syncToken}
        onClose={() => setDetailCard(null)}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />

      <ArchiveDrawerModal
        open={archiveOpen}
        workspaceId={data.workspace.id}
        initialTab="cards"
        onClose={() => setArchiveOpen(false)}
        onRestored={onRefresh}
        onNotify={onNotify}
      />
    </div>
  );
}
