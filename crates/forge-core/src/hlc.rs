use chrono::Utc;

/// 混合逻辑时钟（HLC）：格式 `"{unix_ms:015}-{counter:04}-{node_id}"`，
/// 字符串字典序严格等价于因果偏序，可在多设备轻微时钟漂移下提供确定性 LWW 合并。
#[derive(Debug, Clone)]
pub struct HlcClock {
    node_id: String,
    last_ms: i64,
    counter: u32,
}

impl HlcClock {
    pub fn new(node_id: String, initial_hlc: Option<&str>) -> Self {
        let mut clock = Self {
            node_id,
            last_ms: 0,
            counter: 0,
        };
        if let Some(hlc) = initial_hlc {
            clock.observe(hlc);
        }
        clock
    }

    pub fn node_id(&self) -> &str {
        &self.node_id
    }

    pub fn tick(&mut self) -> String {
        let now_ms = Utc::now().timestamp_millis().max(0);
        if now_ms > self.last_ms {
            self.last_ms = now_ms;
            self.counter = 0;
        } else {
            self.counter = self.counter.saturating_add(1);
        }
        format!("{:015}-{:04}-{}", self.last_ms, self.counter, self.node_id)
    }

    pub fn observe(&mut self, remote_hlc: &str) {
        let Some((remote_ms, remote_counter)) = parse_hlc_prefix(remote_hlc) else {
            return;
        };
        let now_ms = Utc::now().timestamp_millis().max(0);
        let max_ms = self.last_ms.max(remote_ms).max(now_ms);
        if max_ms == self.last_ms && max_ms == remote_ms {
            self.counter = self.counter.max(remote_counter).saturating_add(1);
        } else if max_ms == self.last_ms {
            self.counter = self.counter.saturating_add(1);
        } else if max_ms == remote_ms {
            self.counter = remote_counter.saturating_add(1);
        } else {
            self.counter = 0;
        }
        self.last_ms = max_ms;
    }

    pub fn current_string(&self) -> String {
        if self.last_ms == 0 && self.counter == 0 {
            return String::new();
        }
        format!("{:015}-{:04}-{}", self.last_ms, self.counter, self.node_id)
    }
}

fn parse_hlc_prefix(hlc: &str) -> Option<(i64, u32)> {
    let mut parts = hlc.splitn(3, '-');
    let ms = parts.next()?.parse::<i64>().ok()?;
    let counter = parts.next()?.parse::<u32>().ok()?;
    Some((ms, counter))
}
