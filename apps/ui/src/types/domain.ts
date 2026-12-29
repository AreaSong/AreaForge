export * from "./cockpit";
export * from "./parity";

export type ReviewRating = "again" | "hard" | "good" | "easy";
export type DeviceTier = "desktop" | "tablet" | "mobile";
export type WorkbenchId = "focus" | "today" | "knowledge" | "test" | "roadmap" | "settings";

export interface Workspace {
  id: string;
  name: string;
  targetExamDate: string | null;
  dailyGoalMinutes: number;
  recoveryStage: number;
  recoveryStartedAt: string | null;
  updatedHlc: string;
  deleted: boolean;
}

export interface Subject {
  id: string;
  workspaceId: string;
  name: string;
  color: string;
  groupName: string | null;
  weeklyBudgetMinutes: number;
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
  status: "unstarted" | "learning" | "covered" | "verified" | "deferred";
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
  mode: "flow" | "pomo25" | "spec45" | "deep60" | "deep90" | "manual";
  goalMinutes: number;
  accumulatedSecs: number;
  effectiveSecs: number;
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
  masteryState: "understood" | "fuzzy" | "unknown" | "relearn" | "pre_exam" | "suspended";
  revision: number;
  lastPracticePassed: boolean | null;
  practiceCount: number;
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

export interface ExamLossItem {
  id: string;
  subjectId: string | null;
  syllabusNodeId: string | null;
  lostScore: number;
  reasonCategory: string;
  detail: string;
}

export interface ExamRecord {
  id: string;
  workspaceId: string;
  title: string;
  examDate: string;
  totalScore: number;
  fullScore: number;
  targetScore: number;
  status: "draft" | "confirmed";
  durationMinutes: number;
  subjectScores: ExamSubjectScore[];
  weakNodeIds: string[];
  lossItems: ExamLossItem[];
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
  deviationNote: string;
  effectiveAction: string;
  moodTags: string[];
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

export interface UniversalDraftResponse {
  source: string;
  kind: string;
  title: string;
  content: string;
  extra: string | null;
}

export interface UploadResponse {
  sha256: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}
