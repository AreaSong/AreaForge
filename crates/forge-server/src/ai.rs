use axum::extract::State;
use axum::Json;
use forge_core::models::AppSettings;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::{AiEnvConfig, AppState};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiCoachResponse {
    pub source: String,
    pub headline: String,
    pub actions: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiCardDraftRequest {
    pub note: String,
    pub subject_name: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiCardDraftResponse {
    pub source: String,
    pub front: String,
    pub back: String,
    pub error_tag: Option<String>,
}

fn resolve_ai_creds<'a>(
    settings: &'a AppSettings,
    env: &'a AiEnvConfig,
) -> (&'a str, &'a str, &'a str) {
    let base = if settings.ai_base_url.trim().is_empty() {
        env.base_url.as_str()
    } else {
        settings.ai_base_url.as_str()
    };
    let key = if settings.ai_api_key.trim().is_empty() {
        env.api_key.as_str()
    } else {
        settings.ai_api_key.as_str()
    };
    let model = if settings.ai_model.trim().is_empty() {
        env.model.as_str()
    } else {
        settings.ai_model.as_str()
    };
    (base, key, model)
}

pub async fn generate_coach_brief(State(state): State<AppState>) -> Json<AiCoachResponse> {
    let Ok(boot) = state.store.bootstrap() else {
        return Json(AiCoachResponse {
            source: "local_rule_fallback".into(),
            headline: "保持专注节奏，优先完成当前最高优行动。".into(),
            actions: vec!["打开专注秒表完成一轮 45 分钟有效学习".into()],
        });
    };
    let open_tasks = boot.tasks.iter().filter(|t| !t.completed).count();
    let prompt = format!(
        "请用简洁中文为考研学生生成今日督战建议（返回 JSON：{{\"headline\":\"...\",\"actions\":[\"...\",\"...\",\"...\"]}}）。\n\
         今日已完成专注：{} 分钟（目标 {} 分钟）；待复习到期闪卡/错题：{} 张；未完成任务：{} 项；推荐行动：{}。",
        boot.today_focus_minutes,
        boot.workspace.daily_goal_minutes,
        boot.due_card_ids.len(),
        open_tasks,
        boot.next_action.title
    );

    let (base, key, model) = resolve_ai_creds(&boot.settings, &state.ai_env);
    if let Some(resp) = try_remote_coach(base, key, model, &prompt).await {
        return Json(resp);
    }

    let remaining = (boot.workspace.daily_goal_minutes - boot.today_focus_minutes).max(0);
    Json(AiCoachResponse {
        source: "local_rule_fallback".into(),
        headline: if remaining == 0 {
            "今日有效专注目标已达成，建议用 15 分钟清空到期错题锁住记忆。".into()
        } else {
            format!(
                "距离今日目标还差 {} 分钟，立刻推进「{}」。",
                remaining, boot.next_action.title
            )
        },
        actions: vec![
            format!(
                "优先清空 {} 张到期 FSRS 错题/闪卡，防止遗忘曲线滑坡",
                boot.due_card_ids.len()
            ),
            format!(
                "围绕「{}」开启一轮 45 分钟无打断专注并写一句最小产出",
                boot.next_action.title
            ),
            "晚间睡前 3 分钟完成今日一句话复盘，固定明日第一件事".into(),
        ],
    })
}

async fn try_remote_coach(
    base: &str,
    key: &str,
    model: &str,
    prompt: &str,
) -> Option<AiCoachResponse> {
    let raw = call_openai_compatible(base, key, model, prompt).await?;
    let parsed = serde_json::from_str::<serde_json::Value>(&raw).ok()?;
    let headline = parsed["headline"].as_str()?.trim().to_string();
    let actions: Vec<String> = parsed["actions"]
        .as_array()?
        .iter()
        .filter_map(|v| v.as_str().map(String::from))
        .take(3)
        .collect();
    if headline.is_empty() || actions.is_empty() {
        return None;
    }
    Some(AiCoachResponse {
        source: "openai_compatible".into(),
        headline,
        actions,
    })
}

pub async fn generate_card_draft(
    State(state): State<AppState>,
    Json(input): Json<AiCardDraftRequest>,
) -> Json<AiCardDraftResponse> {
    let note = input.note.trim();
    if note.is_empty() {
        return Json(AiCardDraftResponse {
            source: "local_rule_fallback".into(),
            front: "请先输入题干、错因或知识点摘要".into(),
            back: "系统将自动提炼为支持 LaTeX 公式的正反面记忆卡片。".into(),
            error_tag: None,
        });
    }
    let subj = input.subject_name.as_deref().unwrap_or("核心科目");
    if let Ok(settings) = state.store.get_settings() {
        let (base, key, model) = resolve_ai_creds(&settings, &state.ai_env);
        let prompt = format!(
            "将以下「{subj}」笔记或错题提炼为一张考研间隔重复记忆卡（保留必要 LaTeX 数学公式），严格返回 JSON：{{\"front\":\"提问\",\"back\":\"精炼解析\",\"errorTag\":\"可选错因标签\"}}。\n内容：{note}"
        );
        if let Some(resp) = try_remote_card(base, key, model, &prompt).await {
            return Json(resp);
        }
    }

    let first_line = note.lines().next().unwrap_or(note).trim();
    Json(AiCardDraftResponse {
        source: "local_rule_fallback".into(),
        front: format!("【{subj}】如何准确解答与辨析：{first_line}？"),
        back: format!("**核心要点与避坑：**\n{note}\n\n建议在 24 小时内独立闭卷重做一遍。"),
        error_tag: Some("待巩固考点".into()),
    })
}

async fn try_remote_card(
    base: &str,
    key: &str,
    model: &str,
    prompt: &str,
) -> Option<AiCardDraftResponse> {
    let raw = call_openai_compatible(base, key, model, prompt).await?;
    let parsed = serde_json::from_str::<serde_json::Value>(&raw).ok()?;
    let front = parsed["front"].as_str()?.trim().to_string();
    let back = parsed["back"].as_str()?.trim().to_string();
    if front.is_empty() || back.is_empty() {
        return None;
    }
    Some(AiCardDraftResponse {
        source: "openai_compatible".into(),
        front,
        back,
        error_tag: parsed["errorTag"].as_str().map(String::from),
    })
}

async fn call_openai_compatible(
    base_url: &str,
    api_key: &str,
    model: &str,
    prompt: &str,
) -> Option<String> {
    if base_url.trim().is_empty() || api_key.trim().is_empty() {
        return None;
    }
    let endpoint = format!("{}/chat/completions", base_url.trim_end_matches('/'));
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .ok()?;
    let resp = client
        .post(endpoint)
        .bearer_auth(api_key.trim())
        .json(&json!({
            "model": if model.trim().is_empty() { "gpt-4o-mini" } else { model.trim() },
            "temperature": 0.3,
            "response_format": { "type": "json_object" },
            "messages": [
                { "role": "system", "content": "你是严谨高效的个人考研学习督战助手，只输出合法 JSON。" },
                { "role": "user", "content": prompt }
            ]
        }))
        .send()
        .await
        .ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let body: serde_json::Value = resp.json().await.ok()?;
    body["choices"][0]["message"]["content"]
        .as_str()
        .map(String::from)
}
