import { Prisma } from "@areaforge/db";

/** 知识点允许主科目或关联科目匹配，撤销去重关联时还会重建来源集合。 */
export function knowledgeUndoRelationQueries(): Prisma.Sql[] {
  return [["StudyTask", "StudyTaskKnowledgePoint", "taskId"], ["StudySession", "StudySessionKnowledgePoint", "sessionId"]].map(([table, link, key]) => Prisma.sql`
    (SELECT ${`${table}.knowledgePointLinks`}::text AS field
    FROM ${Prisma.raw(`"${table}"`)} l JOIN ${Prisma.raw(`"${link}"`)} x ON ${Prisma.raw(`x."${key}"`)}=l.id
    JOIN "KnowledgePoint" p ON p.id=x."knowledgePointId"
    LEFT JOIN mapping lm ON lm.kind=${table} AND lm.id=l.id
    LEFT JOIN mapping pm ON pm.kind='KnowledgePoint' AND pm.id=p.id
    WHERE (lm.id IS NOT NULL OR p.id IN (SELECT id FROM changed_points))
      AND (l."subjectId"=p."primarySubjectId" OR EXISTS (
        SELECT 1 FROM "KnowledgePointSubject" s WHERE s."knowledgePointId"=p.id AND s."subjectId"=l."subjectId"))
      AND (COALESCE(lm.subject,l."subjectId")=COALESCE(pm.subject,p."primarySubjectId") OR EXISTS (
        SELECT 1 FROM "KnowledgePointSubject" s LEFT JOIN mapping sm ON sm.kind='KnowledgePointSubject' AND sm.id=s.id
        WHERE s."knowledgePointId"=p.id AND COALESCE(sm.subject,s."subjectId")=COALESCE(lm.subject,l."subjectId")
        UNION ALL SELECT 1 FROM restored_links r WHERE r.point=p.id AND r.subject=COALESCE(lm.subject,l."subjectId"))) IS NOT TRUE LIMIT 1)
  `);
}
