import { forgeApi } from "../../bridge/transport";
import { PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../../types/domain";
import { VaultReviewer } from "../VaultReviewer";
import { CardsWorkstation, MistakesWorkstation } from "./CardsAndMistakes";
import { KnowledgeCanvas } from "./KnowledgeCanvas";
import { KnowledgeOverview } from "./KnowledgeOverview";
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
    return <SyllabiWorkstation data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/knowledge/resources") {
    return <ResourcesWorkstation data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/knowledge/cards") {
    return <CardsWorkstation data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/knowledge/mistakes") {
    return <MistakesWorkstation data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/knowledge/canvas") {
    return <KnowledgeCanvas data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/knowledge/reviews") {
    const dueSet = new Set(data.dueCardIds);
    const dueCards = data.cards.filter((c) => dueSet.has(c.id));
    const queue = dueCards.length > 0 ? dueCards : data.cards;
    return (
      <div className="space-y-4">
        <PageHeader
          eyebrow="UNIFIED FSRS REVIEW · 统一间隔复习流"
          title="一次只处理一个到期对象"
          subtitle={`今日待复习 ${dueCards.length} 项（预计 ${dueCards.length * 3} 分钟），支持 Space 翻面、1~4 快速评分。`}
        />
        <VaultReviewer
          cards={queue}
          subjects={data.subjects}
          serverBaseUrl={data.settings.syncServerUrl}
          onRate={async (cardId, rating, durationMs) => {
            await forgeApi.reviewCard(cardId, rating, durationMs);
            await onRefresh();
          }}
          onClose={() => onNavigate("/knowledge")}
        />
      </div>
    );
  }

  return <KnowledgeOverview data={data} insights={insights} onNavigate={onNavigate} />;
}
