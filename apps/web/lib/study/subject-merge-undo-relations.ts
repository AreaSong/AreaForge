import { Prisma } from "@areaforge/db";
import { ApiError } from "@/lib/api/responses";
import type { SubjectMergeScope } from "./subject-merge-support";
import { knowledgeUndoRelationQueries } from "./subject-merge-undo-knowledge-relations";

type Edge = { field: string; left: string; right: string; from: string; nullable?: "right" | "both" };

// SQL 标识符只来自本文件的固定关系目录；记录 ID/科目映射始终作为参数传递。
const edges: Edge[] = [
  { field: "notes.taskId", left: "Note", right: "StudyTask", from: '"Note" l JOIN "StudyTask" r ON r.id=l."taskId"' },
  { field: "studySessions.taskId", left: "StudySession", right: "StudyTask", from: '"StudySession" l JOIN "StudyTask" r ON r.id=l."taskId"' },
  { field: "syllabusNodes.parentId", left: "SyllabusNode", right: "SyllabusNode", from: '"SyllabusNode" l JOIN "SyllabusNode" r ON r.id=l."parentId"' },
  ...["StudyTask", "StudySession", "Note", "Mistake"].map(left => ({
    field: `${left}.syllabusNodeId`, left, right: "SyllabusNode", from: `"${left}" l JOIN "SyllabusNode" r ON r.id=l."syllabusNodeId"`,
  })),
  { field: "studyTasks.relatedNodes", left: "StudyTask", right: "SyllabusNode", from: '"StudyTask" l JOIN "StudyTaskRelatedSyllabusNode" x ON x."taskId"=l.id JOIN "SyllabusNode" r ON r.id=x."syllabusNodeId"' },
  { field: "notes.relatedNodes", left: "Note", right: "SyllabusNode", from: '"Note" l JOIN "NoteRelatedSyllabusNode" x ON x."noteId"=l.id JOIN "SyllabusNode" r ON r.id=x."syllabusNodeId"' },
  { field: "studyTasks.planMilestoneId", left: "StudyTask", right: "PlanMilestone", nullable: "right", from: '"StudyTask" l JOIN "PlanMilestone" r ON r.id=l."planMilestoneId"' },
  { field: "planInboxItems.planMilestoneId", left: "PlanInboxItem", right: "PlanMilestone", nullable: "both", from: '"PlanInboxItem" l JOIN "PlanMilestone" r ON r.id=l."planMilestoneId"' },
  { field: "planInboxItems.primaryNodeId", left: "PlanInboxItem", right: "SyllabusNode", from: '"PlanInboxItem" l JOIN "SyllabusNode" r ON r.id=l."primaryNodeId"' },
  { field: "planInboxItems.relatedNodeIds", left: "PlanInboxItem", right: "SyllabusNode", from: `"PlanInboxItem" l
    JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(l."relatedNodeIds")='array' THEN l."relatedNodeIds" ELSE '[]'::jsonb END) x(id) ON true
    JOIN "SyllabusNode" r ON r.id=x.id` },
  ...[["SyllabusNode", "syllabusNodeId"], ["Mistake", "mistakeId"]].map(([right, key]) => ({
    field: `simulationLossItems.${key}`, left: "SimulationSubjectResult", right,
    from: `"SimulationSubjectResult" l JOIN "SimulationLossItem" x ON x."simulationSubjectResultId"=l.id JOIN "${right}" r ON r.id=x."${key}"`,
  })),
  ...[["Note", "noteId"], ["Mistake", "mistakeId"], ["StudyResource", "studyResourceId"], ["SyllabusNode", "syllabusNodeId"]].map(([right, key]) => ({
    field: `studyTasks.reviewSchedule.${key}`, left: "StudyTask", right,
    from: `"StudyTask" l JOIN "ReviewSchedule" x ON x.id=l."reviewScheduleId" JOIN "${right}" r ON r.id=x."${key}"`,
  })),
  ...[["Note", "note"], ["Mistake", "mistake"]].map(([right, kind]) => ({
    field: `studySessions.evidence.${kind}`, left: "StudySession", right,
    from: `"StudySession" l JOIN "AuditEvent" x ON x."entityId"=l.id AND x."actorId"=l."userId"
      AND x.action='STUDY_SESSION_EVIDENCE_LINKED' AND x."entityType"='StudySession' AND x.metadata->>'evidenceType'='${kind}'
      JOIN "${right}" r ON r.id=x.metadata->>'evidenceId'`,
  })),
  { field: "studySessions.evidence.retest", left: "StudySession", right: "SyllabusNode", from: `"StudySession" l
    JOIN "AuditEvent" x ON x."entityId"=l.id AND x."actorId"=l."userId" AND x.action='STUDY_SESSION_EVIDENCE_LINKED'
      AND x."entityType"='StudySession' AND x.metadata->>'evidenceType'='retest'
    JOIN "MasteryRetest" t ON t.id=x.metadata->>'evidenceId' JOIN "SyllabusNode" r ON r.id=t."syllabusNodeId"` },
];

export async function assertSubjectMergeUndoRelations(tx: Prisma.TransactionClient, scope: SubjectMergeScope): Promise<void> {
  const mappings = [
    ["StudyTask", scope.studyTasks], ["StudySession", scope.studySessions], ["SyllabusNode", scope.syllabusNodes],
    ["Note", scope.notes], ["Mistake", scope.mistakes], ["SimulationSubjectResult", scope.simulationSubjectResults],
    ["PlanMilestone", scope.planMilestones], ["PlanInboxItem", scope.planInboxItems], ["StudyResource", scope.studyResources],
    ["KnowledgePoint", scope.primaryKnowledgePoints], ["KnowledgePointSubject", scope.relatedKnowledgePointLinks],
  ] as const;
  const mapping = mappings.flatMap(([kind, rows]) => rows.map(row => ({ kind, id: row.id, subject: row.sourceSubjectId })));
  const removedLinks = scope.relatedKnowledgePointLinks.filter(row => row.disposition === "deleted")
    .map(row => ({ point: row.knowledgePointId, subject: row.sourceSubjectId }));
  const changedPoints = [...new Set([...scope.primaryKnowledgePoints.map(row => row.id), ...scope.relatedKnowledgePointLinks.map(row => row.knowledgePointId)])];
  const kinds: ReadonlySet<string> = new Set(mapping.map(row => row.kind));
  const queries = edges.filter(edge => kinds.has(edge.left) || kinds.has(edge.right)).map(edgeQuery);
  if (changedPoints.length || kinds.has("StudyTask") || kinds.has("StudySession")) queries.push(...knowledgeUndoRelationQueries());
  if (!queries.length) return;
  const conflicts = await tx.$queryRaw<Array<{ field: string }>>(Prisma.sql`
    WITH mapping AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(mapping)}::jsonb) AS m(kind text,id text,subject text)),
    restored_links AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(removedLinks)}::jsonb) AS r(point text,subject text)),
    changed_points AS (SELECT jsonb_array_elements_text(${JSON.stringify(changedPoints)}::jsonb) AS id)
    SELECT DISTINCT field FROM (${Prisma.join(queries, " UNION ALL ")}) conflicts
    ORDER BY field
  `);
  if (conflicts.length) throw new ApiError("SUBJECT_MERGE_UNDO_SCOPE_CHANGED", 409, {
    conflictFields: conflicts.map(row => row.field), workbench: "/settings/exams",
  });
}

function edgeQuery(edge: Edge): Prisma.Sql {
  const before = nullableMatch(Prisma.sql`l."subjectId"`, Prisma.sql`r."subjectId"`, edge.nullable);
  const after = nullableMatch(Prisma.sql`COALESCE(lm.subject,l."subjectId")`, Prisma.sql`COALESCE(rm.subject,r."subjectId")`, edge.nullable);
  // 只检查触及原映射的关系；保留历史无关异常，不把合法跨科目弱关联改成强约束。
  return Prisma.sql`(SELECT ${edge.field}::text AS field FROM ${Prisma.raw(edge.from)}
    LEFT JOIN mapping lm ON lm.kind=${edge.left} AND lm.id=l.id
    LEFT JOIN mapping rm ON rm.kind=${edge.right} AND rm.id=r.id
    WHERE (lm.id IS NOT NULL OR rm.id IS NOT NULL) AND (${before}) IS TRUE AND (${after}) IS NOT TRUE LIMIT 1)`;
}

function nullableMatch(left: Prisma.Sql, right: Prisma.Sql, nullable?: Edge["nullable"]): Prisma.Sql {
  if (nullable === "both") return Prisma.sql`${left} IS NULL OR ${right} IS NULL OR ${left}=${right}`;
  if (nullable === "right") return Prisma.sql`${right} IS NULL OR ${left}=${right}`;
  return Prisma.sql`${left}=${right}`;
}
