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

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UniversalDraftRequest {
    pub kind: String,
    pub context: String,
    pub subject_name: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UniversalDraftResponse {
    pub source: String,
    pub kind: String,
    pub title: String,
    pub content: String,
    pub extra: Option<String>,
}

pub async fn generate_universal_draft(
    State(state): State<AppState>,
    Json(input): Json<UniversalDraftRequest>,
) -> Json<UniversalDraftResponse> {
    let ctx = input.context.trim();
    let subj = input.subject_name.as_deref().unwrap_or("核心科目");
    if let Ok(settings) = state.store.get_settings() {
        let (base, key, model) = resolve_ai_creds(&settings, &state.ai_env);
        let prompt = format!(
            "你是考研学习督战助手，请基于白名单上下文生成类型为 `{}` 的草稿（严禁编造事实），返回 JSON：{{\"title\":\"...\",\"content\":\"...\",\"extra\":\"可选补充\"}}。\n科目：{subj}\n上下文：{ctx}",
            input.kind
        );
        if let Some(raw) = call_openai_compatible(base, key, model, &prompt).await {
            if let Ok(v) = serde_json::from_str::<serde_json::Value>(&raw) {
                let title = v["title"].as_str().unwrap_or("").trim().to_string();
                let content = v["content"].as_str().unwrap_or("").trim().to_string();
                if !title.is_empty() && !content.is_empty() {
                    return Json(UniversalDraftResponse {
                        source: "openai_compatible".into(),
                        kind: input.kind,
                        title,
                        content,
                        extra: v["extra"].as_str().map(String::from),
                    });
                }
            }
        }
    }
    Json(local_universal_fallback(&input.kind, subj, ctx))
}

fn local_universal_fallback(kind: &str, subj: &str, ctx: &str) -> UniversalDraftResponse {
    let first = ctx.lines().next().unwrap_or("核心薄弱环节").trim();
    let (title, content, extra) = match kind {
        "learning_tree" => (
            format!("{subj} 建议考纲树"),
            format!("- {first}\n  - 基础定义与核心定理\n  - 高频题型与边界陷阱\n  - 真题闭卷验证"),
            Some("可直接粘贴至考纲批量导入".into()),
        ),
        "plan_draft" => (
            format!("【{subj}】专项突破：{first}"),
            format!("建议先安排 1 轮 45 分钟专项专注，完成后整理 1 张核心错题卡。依据：{ctx}"),
            Some("45".into()),
        ),
        "motivation" => (
            "低能量重启锚点".into(),
            format!("此刻不需要赢下整个备考季，只需要按下 5 分钟计时器，把「{first}」写下第一行。"),
            Some("quote".into()),
        ),
        _ => (
            format!("【{subj}】如何辨析并掌握：{first}？"),
            format!("核心解析：\n{ctx}\n\n建议 24 小时内独立闭卷复述一遍。"),
            Some("待巩固考点".into()),
        ),
    };
    UniversalDraftResponse {
        source: "local_rule_fallback".into(),
        kind: kind.into(),
        title,
        content,
        extra,
    }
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

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiTestRequest {
    pub base_url: Option<String>,
    pub api_key: Option<String>,
    pub model: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiTestResponse {
    pub ok: bool,
    pub mode: String,
    pub model: String,
    pub latency_ms: u64,
    pub message: String,
}

pub async fn test_ai_provider(
    State(state): State<AppState>,
    Json(input): Json<AiTestRequest>,
) -> Json<AiTestResponse> {
    let (base, key, model) = resolve_test_creds(&state, &input);
    if base.is_empty() || key.is_empty() {
        return Json(AiTestResponse {
            ok: true,
            mode: "local_rule_fallback".into(),
            model: "builtin-rule-engine".into(),
            latency_ms: 1,
            message: "未配置外部 API 密钥，当前已启用零外发本地规则引擎回退。".into(),
        });
    }
    let started = std::time::Instant::now();
    let ping = call_openai_compatible(&base, &key, &model, "请仅返回 JSON：{\"ok\":true}").await;
    let latency_ms = started.elapsed().as_millis().max(1) as u64;
    if ping.is_some() {
        return Json(AiTestResponse {
            ok: true,
            mode: "openai_compatible".into(),
            model: model.clone(),
            latency_ms,
            message: format!("远端模型「{model}」连通正常（耗时 {latency_ms} ms）。"),
        });
    }
    Json(AiTestResponse {
        ok: false,
        mode: "openai_compatible".into(),
        model,
        latency_ms,
        message: "远端 AI 接口连接失败，请核对 Base URL、API Key 与模型名称；未连通时系统仍自动回退本地规则引擎。".into(),
    })
}

fn resolve_test_creds(state: &AppState, input: &AiTestRequest) -> (String, String, String) {
    let saved = state.store.get_settings().ok();
    let (sb, sk, sm) = saved
        .as_ref()
        .map(|s| resolve_ai_creds(s, &state.ai_env))
        .unwrap_or((
            state.ai_env.base_url.as_str(),
            state.ai_env.api_key.as_str(),
            state.ai_env.model.as_str(),
        ));
    let pick = |opt: &Option<String>, fallback: &str| {
        opt.as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(fallback)
            .to_string()
    };
    let model = pick(&input.model, if sm.is_empty() { "gpt-4o-mini" } else { sm });
    (pick(&input.base_url, sb), pick(&input.api_key, sk), model)
}
