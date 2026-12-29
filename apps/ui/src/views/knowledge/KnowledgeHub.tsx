import { forgeApi } from "../../bridge/transport";
import { PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../../types/domain";
import { VaultReviewer } from "../VaultReviewer";
import { CardsWorkstation, MistakesWorkstation } from "./CardsAndMistakes";
import { KnowledgeCanvas } from "./KnowledgeCanvas";
import { KnowledgeOverview } from "./KnowledgeOverview";
import { LearningTreeImports } from "./LearningTreeImports";
import { PointsWorkstation, ResourcesWorkstation } from "./PointsAndResources";
import { SyllabiWorkstation } from "./SyllabiWorkstation";

interface KnowledgeHubProps {
  route: string;
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onNotify: (msg: string) => void;
}

export function KnowledgeHub({
  route,
  data,
  insights,
  onRefresh,
  onNavigate,
  onNotify,
}: KnowledgeHubProps) {
  if (route === "/knowledge/points") {
    return (
      <PointsWorkstation
        data={data}
        onRefresh={onRefresh}
        onNavigate={onNavigate}
        onNotify={onNotify}
      />
    );
  }
  if (route === "/knowledge/syllabi") {
    return (
      <SyllabiWorkstation
        data={data}
        onRefresh={onRefresh}
        onNavigate={onNavigate}
        onNotify={onNotify}
      />
    );
  }
  if (route === "/knowledge/imports") {
    return <LearningTreeImports data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/knowledge/resources") {
    return <ResourcesWorkstation data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/knowledge/cards") {
    return <CardsWorkstation data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/knowledge/mistakes" || route === "/knowledge/mistakes/practice") {
    return (
      <MistakesWorkstation
        data={data}
        initialPractice={route === "/knowledge/mistakes/practice"}
        onRefresh={onRefresh}
        onNavigate={onNavigate}
        onNotify={onNotify}
      />
    );
  }
  if (route === "/knowledge/canvas") {
    return <KnowledgeCanvas data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/knowledge/reviews") {
    const dueSet = new Set(data.dueCardIds);
    const activeCards = data.cards.filter((c) => c.masteryState !== "suspended");
    const dueCards = activeCards.filter((c) => dueSet.has(c.id));
    const queue = dueCards.length > 0 ? dueCards : activeCards;
    return (
      <div className="space-y-4">
        <PageHeader
          eyebrow="UNIFIED FSRS REVIEW · 统一间隔复习流"
          title="一次只处理一个到期对象"
          subtitle={`今日待复习 ${dueCards.length} 项（预计 ${dueCards.length * 3} 分钟），支持 Space 翻面、1~4 快速评分、撤销误评、暂停排期与难卡转任务。`}
        />
        <VaultReviewer
          cards={queue}
          allCards={data.cards}
          subjects={data.subjects}
          serverBaseUrl={data.settings.syncServerUrl}
          syncToken={data.settings.syncToken}
          onRate={async (cardId, rating, durationMs) => {
            await forgeApi.reviewCard(cardId, rating, durationMs);
            await onRefresh();
          }}
          onUndoSnapshot={async (card) => {
            await forgeApi.restoreCardSnapshot({
              cardId: card.id,
              stability: card.stability,
              difficulty: card.difficulty,
              reps: card.reps,
              lapses: card.lapses,
              dueAt: card.dueAt,
              masteryState: card.masteryState,
            });
            await onRefresh();
            onNotify("已撤销上一题评分，可重新作答评级");
          }}
          onSuspendCard={async (card) => {
            await forgeApi.upsertCard({
              id: card.id,
              workspaceId: card.workspaceId,
              subjectId: card.subjectId,
              syllabusNodeId: card.syllabusNodeId,
              kind: card.kind,
              front: card.front,
              back: card.back,
              errorTag: card.errorTag,
              masteryState: "suspended",
              attachments: card.attachments,
            });
            await onRefresh();
            onNotify("已暂停该卡片复习排期");
          }}
          onConvertToTask={async (card) => {
            await forgeApi.upsertTask({
              workspaceId: card.workspaceId,
              subjectId: card.subjectId,
              syllabusNodeId: card.syllabusNodeId,
              title: `攻克难点卡片：${card.front.slice(0, 38)}`,
              plannedDate: new Date().toISOString().slice(0, 10),
              priority: 3,
              estimatedMinutes: 30,
            });
            await onRefresh();
            onNotify("已将该难点一键排入今日正式学习任务");
          }}
          onClose={() => onNavigate("/knowledge")}
        />
      </div>
    );
  }

  return <KnowledgeOverview data={data} insights={insights} onNavigate={onNavigate} />;
}
