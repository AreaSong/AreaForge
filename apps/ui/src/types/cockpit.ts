import type {
  AppSettings,
  DailyReview,
  ExamRecord,
  FocusSession,
  KnowledgeCard,
  NextActionSuggestion,
  StudyTask,
  Subject,
  SyllabusNode,
  TaskRelationMeta,
  TreeImportBatch,
  Workspace,
} from "./domain";

export interface KnowledgePoint {
  id: string;
  workspaceId: string;
  subjectId: string;
  syllabusNodeId: string | null;
  title: string;
  boundaryNote: string;
  status: "untouched" | "learning" | "applicable" | "mastered";
  masteryScore: number;
  updatedHlc: string;
  deleted: boolean;
}

export interface StudyResource {
  id: string;
  workspaceId: string;
  subjectId: string;
  syllabusNodeId: string | null;
  kind: "note" | "book" | "paper" | "video";
  title: string;
  contentMarkdown: string;
  externalUrl: string | null;
  attachments: string[];
  progressPercent: number;
  updatedHlc: string;
  deleted: boolean;
}

export interface KnowledgeRetest {
  id: string;
  workspaceId: string;
  title: string;
  method: "recall_explain" | "basic_quiz" | "variant_apply" | "timed_synthesis";
  pointIds: string[];
  nodeIds: string[];
  status: "pending" | "passed" | "partial" | "failed";
  score: number | null;
  reflection: string;
  scheduledDate: string;
  completedAt: string | null;
  updatedHlc: string;
  deleted: boolean;
}

export interface RoadmapStage {
  id: string;
  workspaceId: string;
  name: string;
  mode: "sustain" | "recover" | "reinforce" | "sprint";
  startDate: string;
  endDate: string;
  targetHours: number;
  milestoneGoal: string;
  sortOrder: number;
  updatedHlc: string;
  deleted: boolean;
}

export interface PlanDraft {
  id: string;
  workspaceId: string;
  source: string;
  category: string;
  subjectId: string | null;
  syllabusNodeId: string | null;
  title: string;
  rationale: string;
  suggestedDate: string | null;
  estimatedMinutes: number;
  status: "pending" | "confirmed" | "dismissed";
  updatedHlc: string;
  deleted: boolean;
}

export interface PeriodReview {
  id: string;
  workspaceId: string;
  periodKind: "weekly" | "monthly";
  periodLabel: string;
  startDate: string;
  endDate: string;
  biggestShortcoming: string;
  singleNextFocus: string;
  facts: Record<string, unknown>;
  status: "draft" | "confirmed" | "rejected";
  updatedHlc: string;
  deleted: boolean;
}

export interface MotivationEntry {
  id: string;
  workspaceId: string;
  kind: "vault_why" | "vault_fear" | "vault_ideal" | "vault_letter" | "quote" | "diary";
  title: string;
  content: string;
  mediaUrl: string | null;
  pinned: boolean;
  updatedHlc: string;
  deleted: boolean;
}

export interface CanvasLayoutNode {
  entityKey: string;
  workspaceId: string;
  x: number;
  y: number;
  pinned: boolean;
  updatedHlc: string;
}

export interface BootstrapPayload {
  workspace: Workspace;
  workspaces: Workspace[];
  subjects: Subject[];
  syllabusNodes: SyllabusNode[];
  tasks: StudyTask[];
  taskMeta: Record<string, TaskRelationMeta>;
  activeFocus: FocusSession | null;
  recentSessions: FocusSession[];
  todayFocusMinutes: number;
  todayEffectiveMinutes: number;
  cards: KnowledgeCard[];
  dueCardIds: string[];
  knowledgePoints: KnowledgePoint[];
  resources: StudyResource[];
  retests: KnowledgeRetest[];
  exams: ExamRecord[];
  stages: RoadmapStage[];
  planDrafts: PlanDraft[];
  periodReviews: PeriodReview[];
  motivations: MotivationEntry[];
  canvasLayouts: CanvasLayoutNode[];
  treeImportBatches: TreeImportBatch[];
  canUndoSubjectMerge: boolean;
  todayReview: DailyReview | null;
  nextAction: NextActionSuggestion;
  settings: AppSettings;
}

export interface DailyHeatPoint {
  date: string;
  minutes: number;
  effectiveMinutes: number;
  sessions: number;
}

export interface SubjectInsight {
  subjectId: string;
  name: string;
  color: string;
  groupName: string | null;
  weeklyBudgetMinutes: number;
  focusMinutes7d: number;
  effectiveMinutes7d: number;
  focusMinutes14d: number;
  conversionPercent: number;
  masteryPercent: number;
  dueCards: number;
  totalCards: number;
  sparkline7d: number[];
}

export interface WeakNodeInsight {
  nodeId: string;
  subjectId: string;
  title: string;
  masteryScore: number;
  lossHits: number;
  mistakeCount: number;
}

export interface EbbinghausBuckets {
  overdue: number;
  d1_2: number;
  d3_7: number;
  d8_14: number;
  d15_30: number;
  stable_30p: number;
}

export interface RadarMetrics {
  coverage: number;
  proficiency: number;
  retention: number;
  verification: number;
  depth: number;
}

export interface LossReasonStat {
  category: string;
  totalLost: number;
  count: number;
}

export interface InsightsSummary {
  totalFocusMinutes7d: number;
  totalEffectiveMinutes7d: number;
  totalFocusMinutes14d: number;
  avgUnderstanding14d: number;
  streakDays: number;
  todayValidSessions: number;
  todayLowConversionSessions: number;
  hourlyMinutes: number[];
  matureCards: number;
  totalCards: number;
  latestExamScore: number | null;
  retestPassRate: number;
  ebbinghaus: EbbinghausBuckets;
  radar: RadarMetrics;
  lossReasons: LossReasonStat[];
  dailyHeat: DailyHeatPoint[];
  subjectInsights: SubjectInsight[];
  weakNodes: WeakNodeInsight[];
}
