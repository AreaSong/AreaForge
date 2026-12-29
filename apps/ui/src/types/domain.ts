export type ReviewRating = "again" | "hard" | "good" | "easy";
export type NavTab = "today" | "focus" | "vault" | "insights" | "settings";
export type DeviceTier = "desktop" | "tablet" | "mobile";

export interface Workspace {
  id: string;
  name: string;
  targetExamDate: string | null;
  dailyGoalMinutes: number;
  updatedHlc: string;
  deleted: boolean;
}

export interface Subject {
  id: string;
  workspaceId: string;
  name: string;
  color: string;
  targetWeight: number;
  sortOrder: number;
  updatedHlc: string;
  deleted: boolean;
}

export interface SyllabusNode {
  id: string;
  subjectId: string;
  parentId: string | null;
  title: string;
  importance: number;
  masteryScore: number;
  sortOrder: number;
  updatedHlc: string;
  deleted: boolean;
}

export interface StudyTask {
  id: string;
  workspaceId: string;
  subjectId: string;
  syllabusNodeId: string | null;
  title: string;
  plannedDate: string;
  priority: number;
  estimatedMinutes: number;
  completed: boolean;
  completedAt: string | null;
  updatedHlc: string;
  deleted: boolean;
}

export interface FocusSession {
  id: string;
  workspaceId: string;
  subjectId: string;
  taskId: string | null;
  status: "running" | "paused" | "completed" | "cancelled";
  goalMinutes: number;
  accumulatedSecs: number;
  startedAt: string;
  lastResumedAt: string | null;
  endedAt: string | null;
  understanding: number | null;
  summary: string | null;
  updatedHlc: string;
  deleted: boolean;
}

export interface KnowledgeCard {
  id: string;
  workspaceId: string;
  subjectId: string;
  syllabusNodeId: string | null;
  kind: "flashcard" | "mistake";
  front: string;
  back: string;
  errorTag: string | null;
  attachments: string[];
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  dueAt: string;
  updatedHlc: string;
  deleted: boolean;
}

export interface ExamSubjectScore {
  subjectId: string;
  score: number;
  fullScore: number;
}

export interface ExamRecord {
  id: string;
  workspaceId: string;
  title: string;
  examDate: string;
  totalScore: number;
  fullScore: number;
  subjectScores: ExamSubjectScore[];
  weakNodeIds: string[];
  notes: string | null;
  updatedHlc: string;
  deleted: boolean;
}

export interface DailyReview {
  id: string;
  workspaceId: string;
  reviewDate: string;
  energyScore: number;
  highlight: string;
  nextFocus: string;
  updatedHlc: string;
  deleted: boolean;
}

export interface AppSettings {
  nodeId: string;
  lastHlc: string;
  syncServerUrl: string;
  syncToken: string;
  lastSyncedHlc: string;
  aiBaseUrl: string;
  aiApiKey: string;
  aiModel: string;
}

export interface NextActionSuggestion {
  kind: "resume_focus" | "review_due_cards" | "start_task" | "free_focus";
  title: string;
  reason: string;
  subjectId: string | null;
  taskId: string | null;
  dueCardsCount: number;
}

export interface BootstrapPayload {
  workspace: Workspace;
  subjects: Subject[];
  syllabusNodes: SyllabusNode[];
  tasks: StudyTask[];
  activeFocus: FocusSession | null;
  todayFocusMinutes: number;
  cards: KnowledgeCard[];
  dueCardIds: string[];
  exams: ExamRecord[];
  todayReview: DailyReview | null;
  nextAction: NextActionSuggestion;
  settings: AppSettings;
}

export interface DailyHeatPoint {
  date: string;
  minutes: number;
  sessions: number;
}

export interface SubjectInsight {
  subjectId: string;
  name: string;
  color: string;
  focusMinutes14d: number;
  masteryPercent: number;
  dueCards: number;
  totalCards: number;
}

export interface WeakNodeInsight {
  nodeId: string;
  subjectId: string;
  title: string;
  masteryScore: number;
  lossHits: number;
  mistakeCount: number;
}

export interface InsightsSummary {
  totalFocusMinutes7d: number;
  totalFocusMinutes14d: number;
  avgUnderstanding14d: number;
  matureCards: number;
  totalCards: number;
  latestExamScore: number | null;
  dailyHeat: DailyHeatPoint[];
  subjectInsights: SubjectInsight[];
  weakNodes: WeakNodeInsight[];
}

export interface SyncRecord {
  hlc: string;
  table: string;
  entityId: string;
  payload: unknown;
}

export interface SyncBatch {
  sourceNodeId: string;
  sinceHlc: string;
  latestHlc: string;
  records: SyncRecord[];
}

export interface SyncApplyReport {
  applied: number;
  skipped: number;
  latestHlc: string;
}

export interface AiCoachResponse {
  source: string;
  headline: string;
  actions: string[];
}

export interface AiCardDraftResponse {
  source: string;
  front: string;
  back: string;
  errorTag: string | null;
}

export interface UploadResponse {
  sha256: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}
