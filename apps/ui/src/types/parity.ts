import type {
  KnowledgeCard,
  KnowledgePoint,
  StudyResource,
  StudyTask,
  SyllabusNode,
} from "./domain";

export interface SubjectMergeReport {
  sourceId: string;
  targetId: string;
  movedCount: number;
  canUndo: boolean;
}

export interface ArchivedItemsPayload {
  syllabusNodes: SyllabusNode[];
  tasks: StudyTask[];
  cards: KnowledgeCard[];
  knowledgePoints: KnowledgePoint[];
  resources: StudyResource[];
}

export interface TaskRelationMeta {
  prerequisiteIds: string[];
  note: string;
  deferCount: number;
  lastDeferredReason: string | null;
}

export interface CardReviewLog {
  id: string;
  cardId: string;
  rating: string;
  durationMs: number;
  reviewedAt: string;
}

export interface TreePreviewNode {
  title: string;
  parentTitle: string | null;
  depth: number;
  action: "create" | "skip_existing";
}

export interface TreeImportPreview {
  subjectId: string;
  createCount: number;
  skipCount: number;
  nodes: TreePreviewNode[];
}

export interface TreeImportBatch {
  id: string;
  subjectId: string;
  label: string;
  importedAt: string;
  createdIds: string[];
  skippedCount: number;
  rolledBack: boolean;
}

export interface LearningTreeExport {
  subjectId: string | null;
  markdown: string;
  jsonTree: unknown;
}

export interface TableCountStat {
  table: string;
  label: string;
  active: number;
  archived: number;
}

export interface SystemDiagnostics {
  version: string;
  journalMode: string;
  dbSizeBytes: number;
  oplogCount: number;
  attachmentCount: number;
  attachmentBytes: number;
  nodeId: string;
  lastHlc: string;
  lastSyncedHlc: string;
  tables: TableCountStat[];
}

export interface SystemHealthInfo {
  ok: boolean;
  service: string;
  version: string;
  storage: string;
  nodeId: string;
}

export interface AiTestResponse {
  ok: boolean;
  mode: string;
  model: string;
  latencyMs: number;
  message: string;
}
