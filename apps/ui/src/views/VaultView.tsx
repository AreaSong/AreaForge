import { BookOpen, Edit3, FolderPlus, Play, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { forgeApi } from "../bridge/transport";
import { LatexBlock } from "../components/common/LatexBlock";
import { Badge, Button, Card, ProgressBar } from "../components/common/Primitives";
import type { BootstrapPayload, DeviceTier, KnowledgeCard } from "../types/domain";
import { VaultCardEditor } from "./VaultCardEditor";
import { VaultReviewer } from "./VaultReviewer";

interface VaultViewProps {
  data: BootstrapPayload;
  tier: DeviceTier;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function VaultView({ data, tier, onRefresh, onNotify }: VaultViewProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<"all" | "mistake" | "flashcard">("all");
  const [search, setSearch] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<KnowledgeCard | null>(null);
  const [newNodeTitle, setNewNodeTitle] = useState("");

  const dueSet = useMemo(() => new Set(data.dueCardIds), [data.dueCardIds]);

  const visibleNodes = useMemo(() => {
    return data.syllabusNodes.filter(
      (n) => selectedSubjectId === "all" || n.subjectId === selectedSubjectId,
    );
  }, [data.syllabusNodes, selectedSubjectId]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.cards.filter((c) => {
      if (selectedSubjectId !== "all" && c.subjectId !== selectedSubjectId) return false;
      if (selectedNodeId && c.syllabusNodeId !== selectedNodeId) return false;
      if (kindFilter !== "all" && c.kind !== kindFilter) return false;
      if (q && !`${c.front} ${c.back} ${c.errorTag ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.cards, selectedSubjectId, selectedNodeId, kindFilter, search]);

  const reviewQueue = useMemo(() => {
    const due = filteredCards.filter((c) => dueSet.has(c.id));
    return due.length > 0 ? due : filteredCards;
  }, [filteredCards, dueSet]);

  async function handleAddNode(e: React.FormEvent) {
    e.preventDefault();
    const targetSubject = selectedSubjectId === "all" ? data.subjects[0]?.id : selectedSubjectId;
    if (!newNodeTitle.trim() || !targetSubject) return;
    await forgeApi.upsertSyllabus({
      subjectId: targetSubject,
      title: newNodeTitle.trim(),
      importance: 4,
      masteryScore: 45,
    });
    setNewNodeTitle("");
    await onRefresh();
    onNotify("已新增考纲节点");
  }

  if (reviewing) {
    return (
      <VaultReviewer
        cards={reviewQueue}
        subjects={data.subjects}
        serverBaseUrl={data.settings.syncServerUrl}
        onRate={async (cardId, rating, durationMs) => {
          await forgeApi.reviewCard(cardId, rating, durationMs);
          await onRefresh();
        }}
        onClose={() => setReviewing(false)}
      />
    );
  }

  const defaultSubject = selectedSubjectId === "all" ? (data.subjects[0]?.id ?? "") : selectedSubjectId;

  return (
    <div className="space-y-4">
      {/* Subject Filter Bar & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedSubjectId("all");
              setSelectedNodeId(null);
            }}
            className={`rounded-xl px-3 py-1.5 text-xs cursor-pointer ${
              selectedSubjectId === "all"
                ? "bg-teal-400/20 text-teal-200 border border-teal-400/35 font-medium"
                : "border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
            }`}
          >
            全部科目
          </button>
          {data.subjects.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSelectedSubjectId(s.id);
                setSelectedNodeId(null);
              }}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs cursor-pointer ${
                selectedSubjectId === s.id
                  ? "bg-teal-400/20 text-white border border-teal-400/35 font-medium"
                  : "border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            disabled={reviewQueue.length === 0}
            onClick={() => setReviewing(true)}
          >
            <Play className="size-3.5" />
            开始 FSRS 刷卡 ({data.dueCardIds.length > 0 ? `${data.dueCardIds.length} 到期` : `${reviewQueue.length} 张`})
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditingCard(null);
              setEditorOpen(true);
            }}
          >
            <Plus className="size-3.5" /> 新建错题/闪卡
          </Button>
        </div>
      </div>

      {editorOpen ? (
        <VaultCardEditor
          workspaceId={data.workspace.id}
          subjects={data.subjects}
          syllabusNodes={data.syllabusNodes}
          initialCard={editingCard}
          defaultSubjectId={defaultSubject}
          defaultNodeId={selectedNodeId}
          serverBaseUrl={data.settings.syncServerUrl}
          syncToken={data.settings.syncToken}
          onSaved={async () => {
            setEditorOpen(false);
            setEditingCard(null);
            await onRefresh();
          }}
          onCancel={() => {
            setEditorOpen(false);
            setEditingCard(null);
          }}
          onNotify={onNotify}
        />
      ) : null}

      {/* Desktop & iPad Split-View / Mobile Stacked Layout */}
      <div className={`grid gap-4 ${tier === "mobile" ? "grid-cols-1" : "grid-cols-12"}`}>
        {/* Left: Syllabus Tree */}
        <Card className={`${tier === "mobile" ? "" : "col-span-4"} space-y-3`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">考纲知识树</h3>
            <span className="font-mono-num text-[11px] text-zinc-500">{visibleNodes.length} 考点</span>
          </div>

          <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
            <button
              type="button"
              onClick={() => setSelectedNodeId(null)}
              className={`w-full rounded-xl px-3 py-2 text-left text-xs cursor-pointer ${
                selectedNodeId === null
                  ? "bg-teal-400/15 text-teal-200 border border-teal-400/25"
                  : "bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05]"
              }`}
            >
              全部考点卡片（{filteredCards.length}）
            </button>
            {visibleNodes.map((node) => {
              const subj = data.subjects.find((s) => s.id === node.subjectId);
              const active = selectedNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(active ? null : node.id)}
                  className={`w-full rounded-xl border p-2.5 text-left transition-colors cursor-pointer space-y-1.5 ${
                    active
                      ? "border-teal-400/40 bg-teal-400/10"
                      : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-zinc-100">{node.title}</span>
                    <span className="font-mono-num text-[11px] text-teal-300">
                      {Math.round(node.masteryScore)}%
                    </span>
                  </div>
                  <ProgressBar percent={node.masteryScore} color={subj?.color ?? "#2dd4bf"} />
                </button>
              );
            })}
          </div>

          <form onSubmit={handleAddNode} className="flex gap-1.5 pt-2 border-t border-white/[0.06]">
            <input
              value={newNodeTitle}
              onChange={(e) => setNewNodeTitle(e.target.value)}
              placeholder="新增考点章节..."
              className="h-8 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/35 px-2.5 text-xs text-zinc-100 placeholder:text-zinc-500"
            />
            <Button type="submit" variant="secondary" size="sm" title="新增考点">
              <FolderPlus className="size-3.5" />
            </Button>
          </form>
        </Card>

        {/* Right: Flashcards & Mistakes List */}
        <div className={`${tier === "mobile" ? "" : "col-span-8"} space-y-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-3.5 text-zinc-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="检索公式、题干或错因标签..."
                className="h-8 w-full rounded-xl border border-white/10 bg-black/35 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-teal-400/50 focus:outline-none"
              />
            </div>
            {(["all", "mistake", "flashcard"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`h-8 rounded-xl px-2.5 text-xs cursor-pointer ${
                  kindFilter === k
                    ? "bg-white/15 text-white font-medium"
                    : "bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {k === "all" ? "全部" : k === "mistake" ? "错题" : "闪卡"}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredCards.map((card) => {
              const subj = data.subjects.find((s) => s.id === card.subjectId);
              const isDue = dueSet.has(card.id);
              return (
                <Card key={card.id} className="space-y-2.5 hover:border-white/15 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={card.kind === "mistake" ? "rose" : "teal"}>
                        {card.kind === "mistake" ? "错题" : "闪卡"}
                      </Badge>
                      {subj ? <Badge tone="neutral">{subj.name}</Badge> : null}
                      {card.errorTag ? <Badge tone="amber">{card.errorTag}</Badge> : null}
                      {isDue ? <Badge tone="amber">到期</Badge> : null}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="mr-1 font-mono-num text-[11px] text-zinc-500">
                        S={card.stability.toFixed(1)}d
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="编辑"
                        onClick={() => {
                          setEditingCard(card);
                          setEditorOpen(true);
                        }}
                      >
                        <Edit3 className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="删除"
                        onClick={async () => {
                          await forgeApi.deleteCard(card.id);
                          await onRefresh();
                          onNotify("已删除卡片");
                        }}
                      >
                        <Trash2 className="size-3.5 text-zinc-500 hover:text-rose-300" />
                      </Button>
                    </div>
                  </div>

                  <LatexBlock text={card.front} className="text-sm text-zinc-100" />
                  <div className="rounded-xl bg-black/25 border border-white/[0.05] px-3 py-2">
                    <LatexBlock text={card.back} className="text-xs text-zinc-300" />
                  </div>
                </Card>
              );
            })}

            {filteredCards.length === 0 ? (
              <Card className="py-10 text-center space-y-2">
                <BookOpen className="mx-auto size-7 text-zinc-600" />
                <p className="text-xs text-zinc-500">当前筛选条件下暂无错题或闪卡。</p>
              </Card>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
