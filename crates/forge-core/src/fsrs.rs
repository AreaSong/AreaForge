use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ReviewRating {
    Again,
    Hard,
    Good,
    Easy,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FsrsState {
    pub stability: f64,
    pub difficulty: f64,
    pub reps: i64,
    pub lapses: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FsrsScheduleResult {
    pub state: FsrsState,
    pub interval_days: f64,
    pub due_at: String,
}

/// FSRS 简化确定性记忆调度器（目标保留率 R = 0.90）：
/// 根据当前稳定性（天）与难度（1.0~10.0）计算四种评分后的下次复习间隔。
pub fn schedule_review(
    current: FsrsState,
    rating: ReviewRating,
    now: DateTime<Utc>,
) -> FsrsScheduleResult {
    let is_first = current.reps <= 0 || current.stability <= 0.0;
    let (next_stability, next_difficulty, next_reps, next_lapses) = if is_first {
        initial_state(rating)
    } else {
        subsequent_state(current, rating)
    };

    let interval_days = match rating {
        ReviewRating::Again => 0.04, // ~1 小时后再次复测
        _ => next_stability.clamp(0.5, 365.0),
    };
    let offset_secs = (interval_days * 86_400.0).round() as i64;
    let due_at = (now + Duration::seconds(offset_secs.max(600))).to_rfc3339();

    FsrsScheduleResult {
        state: FsrsState {
            stability: round2(next_stability),
            difficulty: round2(next_difficulty.clamp(1.0, 10.0)),
            reps: next_reps,
            lapses: next_lapses,
        },
        interval_days: round2(interval_days),
        due_at,
    }
}

fn initial_state(rating: ReviewRating) -> (f64, f64, i64, i64) {
    match rating {
        ReviewRating::Again => (0.4, 7.2, 1, 1),
        ReviewRating::Hard => (1.2, 6.2, 1, 0),
        ReviewRating::Good => (3.0, 5.0, 1, 0),
        ReviewRating::Easy => (7.0, 3.6, 1, 0),
    }
}

fn subsequent_state(current: FsrsState, rating: ReviewRating) -> (f64, f64, i64, i64) {
    let difficulty_delta = match rating {
        ReviewRating::Again => 1.15,
        ReviewRating::Hard => 0.45,
        ReviewRating::Good => -0.15,
        ReviewRating::Easy => -0.75,
    };
    let next_difficulty = (current.difficulty + difficulty_delta).clamp(1.0, 10.0);
    let ease_factor = (11.0 - next_difficulty) / 5.0;

    let next_stability = match rating {
        ReviewRating::Again => (current.stability * 0.25).max(0.4),
        ReviewRating::Hard => (current.stability * 1.25).max(1.0),
        ReviewRating::Good => current.stability * (1.7 + 0.45 * ease_factor),
        ReviewRating::Easy => current.stability * (2.35 + 0.65 * ease_factor),
    };
    let next_lapses = if matches!(rating, ReviewRating::Again) {
        current.lapses + 1
    } else {
        current.lapses
    };
    (
        next_stability.min(365.0),
        next_difficulty,
        current.reps + 1,
        next_lapses,
    )
}

fn round2(value: f64) -> f64 {
    (value * 100.0).round() / 100.0
}
