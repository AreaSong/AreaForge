use std::collections::{HashMap, HashSet};

use chrono::{DateTime, Duration, NaiveDate, Timelike, Utc};
use rusqlite::params;

use crate::error::ForgeResult;
use crate::models::{
    DailyHeatPoint, EbbinghausBuckets, ExamRecord, InsightsSummary, KnowledgeCard, KnowledgeRetest,
    LossReasonStat, RadarMetrics, Subject, SubjectInsight, SyllabusNode, WeakNodeInsight,
};
use crate::store::ForgeStore;

struct FocusAgg {
    daily_actual: HashMap<String, i64>,
    daily_effective: HashMap<String, i64>,
    daily_sessions: HashMap<String, i64>,
    subj_7d_actual: HashMap<String, i64>,
    subj_7d_effective: HashMap<String, i64>,
    subj_14d_actual: HashMap<String, i64>,
    subj_daily: HashMap<(String, String), i64>,
    hourly_today: Vec<i64>,
    today_valid: i64,
    today_low_conv: i64,
    avg_understanding: f64,
    active_dates: HashSet<String>,
}

impl ForgeStore {
    pub fn get_insights(&self, workspace_id: &str) -> ForgeResult<InsightsSummary> {
        let subjects = self.list_subjects(workspace_id)?;
        let nodes = self.list_syllabus_nodes(workspace_id)?;
        let cards = self.list_cards(workspace_id)?;
        let exams = self.list_exams(workspace_id)?;
        let retests = self.list_retests(workspace_id)?;

        let today = Utc::now().date_naive();
        let since_30 = (today - Duration::days(29)).format("%Y-%m-%d").to_string();
        let agg = self.aggregate_focus_30d(workspace_id, today, &since_30)?;

        let (daily_heat, total_7d, eff_7d, total_14d) = build_daily_series(today, &agg);
        let subject_insights = build_subject_insights(&subjects, &nodes, &cards, today, &agg);
        let weak_nodes = compute_weak_nodes(&nodes, &cards, &exams);
        let ebbinghaus = compute_ebbinghaus(&cards);
        let retest_pass_rate = compute_retest_pass_rate(&retests);
        let radar = compute_radar(&nodes, &cards, &retests, retest_pass_rate);
        let loss_reasons = compute_loss_reasons(&exams);

        Ok(InsightsSummary {
            total_focus_minutes_7d: total_7d,
            total_effective_minutes_7d: eff_7d,
            total_focus_minutes_14d: total_14d,
            avg_understanding_14d: (agg.avg_understanding * 10.0).round() / 10.0,
            streak_days: compute_streak(today, &agg.active_dates),
            today_valid_sessions: agg.today_valid,
            today_low_conversion_sessions: agg.today_low_conv,
            hourly_minutes: agg.hourly_today,
            mature_cards: cards.iter().filter(|c| c.stability >= 14.0).count() as i64,
            total_cards: cards.len() as i64,
            latest_exam_score: exams.last().map(|e| e.total_score),
            retest_pass_rate,
            ebbinghaus,
            radar,
            loss_reasons,
            daily_heat,
            subject_insights,
            weak_nodes,
        })
    }

    fn aggregate_focus_30d(
        &self,
        workspace_id: &str,
        today: NaiveDate,
        since_30: &str,
    ) -> ForgeResult<FocusAgg> {
        let today_str = today.format("%Y-%m-%d").to_string();
        let since_7 = (today - Duration::days(6)).format("%Y-%m-%d").to_string();
        let since_14 = (today - Duration::days(13)).format("%Y-%m-%d").to_string();
        let guard = self.lock()?;
        let mut stmt = guard.conn.prepare(
            "SELECT started_at, subject_id, accumulated_secs, effective_secs, understanding
             FROM focus_sessions
             WHERE workspace_id = ?1 AND deleted = 0 AND status = 'completed'
               AND substr(started_at, 1, 10) >= ?2",
        )?;
        let rows = stmt.query_map(params![workspace_id, since_30], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, i64>(2)?,
                r.get::<_, i64>(3)?,
                r.get::<_, Option<i64>>(4)?,
            ))
        })?;
        let mut agg = FocusAgg::empty();
        let (mut u_sum, mut u_count) = (0_i64, 0_i64);
        for row in rows {
            let (started, subj, acc_s, eff_s_raw, u) = row?;
            let date = started.get(0..10).unwrap_or("").to_string();
            let mins = acc_s / 60;
            let eff_mins = if eff_s_raw > 0 { eff_s_raw } else { acc_s } / 60;
            agg.record(
                &started, &date, &subj, mins, eff_mins, u, &today_str, &since_7, &since_14,
            );
            if date >= since_14 {
                if let Some(val) = u {
                    u_sum += val;
                    u_count += 1;
                }
            }
        }
        agg.avg_understanding = if u_count > 0 {
            u_sum as f64 / u_count as f64
        } else {
            0.0
        };
        Ok(agg)
    }
}

impl FocusAgg {
    fn empty() -> Self {
        Self {
            daily_actual: HashMap::new(),
            daily_effective: HashMap::new(),
            daily_sessions: HashMap::new(),
            subj_7d_actual: HashMap::new(),
            subj_7d_effective: HashMap::new(),
            subj_14d_actual: HashMap::new(),
            subj_daily: HashMap::new(),
            hourly_today: vec![0; 24],
            today_valid: 0,
            today_low_conv: 0,
            avg_understanding: 0.0,
            active_dates: HashSet::new(),
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn record(
        &mut self,
        started: &str,
        date: &str,
        subj: &str,
        mins: i64,
        eff_mins: i64,
        understanding: Option<i64>,
        today: &str,
        since_7: &str,
        since_14: &str,
    ) {
        if mins > 0 {
            self.active_dates.insert(date.to_string());
        }
        *self.daily_actual.entry(date.to_string()).or_insert(0) += mins;
        *self.daily_effective.entry(date.to_string()).or_insert(0) += eff_mins;
        *self.daily_sessions.entry(date.to_string()).or_insert(0) += 1;
        *self
            .subj_daily
            .entry((subj.to_string(), date.to_string()))
            .or_insert(0) += mins;
        if date >= since_7 {
            *self.subj_7d_actual.entry(subj.to_string()).or_insert(0) += mins;
            *self.subj_7d_effective.entry(subj.to_string()).or_insert(0) += eff_mins;
        }
        if date >= since_14 {
            *self.subj_14d_actual.entry(subj.to_string()).or_insert(0) += mins;
        }
        if date == today {
            if let Ok(dt) = DateTime::parse_from_rfc3339(started) {
                self.hourly_today[dt.hour() as usize] += mins;
            }
            if understanding.unwrap_or(3) >= 3 && eff_mins >= 10 {
                self.today_valid += 1;
            } else {
                self.today_low_conv += 1;
            }
        }
    }
}

fn build_daily_series(today: NaiveDate, agg: &FocusAgg) -> (Vec<DailyHeatPoint>, i64, i64, i64) {
    let since_7 = (today - Duration::days(6)).format("%Y-%m-%d").to_string();
    let since_14 = (today - Duration::days(13)).format("%Y-%m-%d").to_string();
    let mut heat = Vec::with_capacity(30);
    let (mut t7, mut e7, mut t14) = (0_i64, 0_i64, 0_i64);
    for offset in (0..30).rev() {
        let date = (today - Duration::days(offset))
            .format("%Y-%m-%d")
            .to_string();
        let mins = agg.daily_actual.get(&date).copied().unwrap_or(0);
        let eff = agg.daily_effective.get(&date).copied().unwrap_or(0);
        let sess = agg.daily_sessions.get(&date).copied().unwrap_or(0);
        if date >= since_7 {
            t7 += mins;
            e7 += eff;
        }
        if date >= since_14 {
            t14 += mins;
        }
        heat.push(DailyHeatPoint {
            date,
            minutes: mins,
            effective_minutes: eff,
            sessions: sess,
        });
    }
    (heat, t7, e7, t14)
}

fn build_subject_insights(
    subjects: &[Subject],
    nodes: &[SyllabusNode],
    cards: &[KnowledgeCard],
    today: NaiveDate,
    agg: &FocusAgg,
) -> Vec<SubjectInsight> {
    let now_iso = Utc::now().to_rfc3339();
    subjects
        .iter()
        .map(|s| {
            let s_nodes: Vec<_> = nodes.iter().filter(|n| n.subject_id == s.id).collect();
            let mastery = if s_nodes.is_empty() {
                0
            } else {
                s_nodes.iter().map(|n| n.mastery_score).sum::<i64>() / s_nodes.len() as i64
            };
            let s_cards: Vec<_> = cards.iter().filter(|c| c.subject_id == s.id).collect();
            let due = s_cards.iter().filter(|c| c.due_at <= now_iso).count() as i64;
            let act7 = agg.subj_7d_actual.get(&s.id).copied().unwrap_or(0);
            let eff7 = agg.subj_7d_effective.get(&s.id).copied().unwrap_or(0);
            let conv = if act7 > 0 { (eff7 * 100) / act7 } else { 0 };
            let sparkline_7d = (0..7)
                .rev()
                .map(|off| {
                    let d = (today - Duration::days(off)).format("%Y-%m-%d").to_string();
                    agg.subj_daily.get(&(s.id.clone(), d)).copied().unwrap_or(0)
                })
                .collect();
            SubjectInsight {
                subject_id: s.id.clone(),
                name: s.name.clone(),
                color: s.color.clone(),
                group_name: s.group_name.clone(),
                weekly_budget_minutes: s.weekly_budget_minutes,
                focus_minutes_7d: act7,
                effective_minutes_7d: eff7,
                focus_minutes_14d: agg.subj_14d_actual.get(&s.id).copied().unwrap_or(0),
                conversion_percent: conv,
                mastery_percent: mastery,
                due_cards: due,
                total_cards: s_cards.len() as i64,
                sparkline_7d,
            }
        })
        .collect()
}

fn compute_streak(today: NaiveDate, dates: &HashSet<String>) -> i64 {
    let mut streak = 0;
    for off in 0..365 {
        let d = (today - Duration::days(off)).format("%Y-%m-%d").to_string();
        if dates.contains(&d) {
            streak += 1;
        } else if off > 0 {
            break;
        }
    }
    streak
}

fn compute_ebbinghaus(cards: &[KnowledgeCard]) -> EbbinghausBuckets {
    let now = Utc::now();
    let mut b = EbbinghausBuckets {
        overdue: 0,
        d1_2: 0,
        d3_7: 0,
        d8_14: 0,
        d15_30: 0,
        stable_30p: 0,
    };
    for c in cards {
        let days = DateTime::parse_from_rfc3339(&c.due_at)
            .map(|dt| (dt.with_timezone(&Utc) - now).num_hours() as f64 / 24.0)
            .unwrap_or(-1.0);
        if days <= 0.0 {
            b.overdue += 1;
        } else if days <= 2.0 {
            b.d1_2 += 1;
        } else if days <= 7.0 {
            b.d3_7 += 1;
        } else if days <= 14.0 {
            b.d8_14 += 1;
        } else if days <= 30.0 {
            b.d15_30 += 1;
        } else {
            b.stable_30p += 1;
        }
    }
    b
}

fn compute_retest_pass_rate(retests: &[KnowledgeRetest]) -> i64 {
    let done: Vec<_> = retests.iter().filter(|r| r.status != "pending").collect();
    if done.is_empty() {
        return 0;
    }
    let passed = done.iter().filter(|r| r.status == "passed").count() as i64;
    (passed * 100) / done.len() as i64
}

fn compute_radar(
    nodes: &[SyllabusNode],
    cards: &[KnowledgeCard],
    retests: &[KnowledgeRetest],
    retest_pass_rate: i64,
) -> RadarMetrics {
    let n = nodes.len().max(1) as i64;
    let covered = nodes.iter().filter(|x| x.status != "unstarted").count() as i64;
    let verified = nodes.iter().filter(|x| x.status == "verified").count() as i64;
    let avg_m = nodes.iter().map(|x| x.mastery_score).sum::<i64>() / n;
    let c = cards.len().max(1) as i64;
    let retained = cards.iter().filter(|x| x.stability >= 3.0).count() as i64;
    let depth = ((cards.iter().filter(|x| x.reps >= 2).count() as i64 * 100) / c).max(
        if retests.is_empty() {
            25
        } else {
            retest_pass_rate
        },
    );
    RadarMetrics {
        coverage: (covered * 100) / n,
        proficiency: avg_m.clamp(0, 100),
        retention: (retained * 100) / c,
        verification: ((verified * 100) / n).max(retest_pass_rate / 2),
        depth: depth.clamp(0, 100),
    }
}

fn compute_loss_reasons(exams: &[ExamRecord]) -> Vec<LossReasonStat> {
    let mut map: HashMap<String, (f64, i64)> = HashMap::new();
    for exam in exams {
        for item in &exam.loss_items {
            let entry = map.entry(item.reason_category.clone()).or_insert((0.0, 0));
            entry.0 += item.lost_score;
            entry.1 += 1;
        }
    }
    let mut list: Vec<LossReasonStat> = map
        .into_iter()
        .map(|(category, (total_lost, count))| LossReasonStat {
            category,
            total_lost,
            count,
        })
        .collect();
    list.sort_by(|a, b| b.total_lost.total_cmp(&a.total_lost));
    list
}

fn compute_weak_nodes(
    nodes: &[SyllabusNode],
    cards: &[KnowledgeCard],
    exams: &[ExamRecord],
) -> Vec<WeakNodeInsight> {
    let mut exam_hits: HashMap<&str, i64> = HashMap::new();
    for exam in exams {
        for nid in &exam.weak_node_ids {
            *exam_hits.entry(nid.as_str()).or_insert(0) += 1;
        }
        for loss in &exam.loss_items {
            if let Some(nid) = loss.syllabus_node_id.as_deref() {
                *exam_hits.entry(nid).or_insert(0) += 1;
            }
        }
    }
    let mut ranked: Vec<WeakNodeInsight> = nodes
        .iter()
        .map(|node| {
            let mistakes = cards
                .iter()
                .filter(|c| c.kind == "mistake" && c.syllabus_node_id.as_deref() == Some(&node.id))
                .count() as i64;
            WeakNodeInsight {
                node_id: node.id.clone(),
                subject_id: node.subject_id.clone(),
                title: node.title.clone(),
                mastery_score: node.mastery_score,
                loss_hits: exam_hits.get(node.id.as_str()).copied().unwrap_or(0),
                mistake_count: mistakes,
            }
        })
        .collect();
    ranked.sort_by(|a, b| {
        (b.loss_hits * 3 + b.mistake_count * 2)
            .cmp(&(a.loss_hits * 3 + a.mistake_count * 2))
            .then_with(|| a.mastery_score.cmp(&b.mastery_score))
    });
    ranked.truncate(5);
    ranked
}
