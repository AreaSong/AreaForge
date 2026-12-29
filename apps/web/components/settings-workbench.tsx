"use client";

import { CheckCircle2, ExternalLink, Server, ShieldCheck, Terminal } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, SectionCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/feedback";
import { SectionHeader } from "@/components/ui/page";

export interface SystemRuntimeInfo {
  appVersion: string;
  appEnv: string;
  appUrl: string;
  gitCommit: string | null;
  aiEnabled: boolean;
  uploadDirConfigured: boolean;
}

interface SettingsWorkbenchProps {
  userEmail: string;
  runtime: SystemRuntimeInfo;
}

const RELEASES_URL = "https://github.com/AreaSong/AreaForge/releases";

export function SettingsWorkbench({ userEmail, runtime }: SettingsWorkbenchProps) {
  const shortCommit = runtime.gitCommit ? runtime.gitCommit.slice(0, 8) : "local";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr] xl:grid-cols-[320px_1fr]">
      <aside className="space-y-5">
        <Card variant="master" className="space-y-4">
          <CardHeader className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">当前账号</span>
              <Badge tone="success">有效会话</Badge>
            </div>
            <CardTitle className="text-base truncate" title={userEmail}>
              {userEmail}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <KeyValue label="应用版本" value={`v${runtime.appVersion}`} />
            <KeyValue label="构建提交" value={shortCommit} />
            <KeyValue label="运行环境" value={runtime.appEnv} />
            <KeyValue label="访问地址" value={runtime.appUrl} />
          </CardContent>
        </Card>

        <Card variant="subtle" className="p-4 space-y-2 text-xs text-zinc-400">
          <div className="flex items-center gap-2 text-zinc-200 font-medium">
            <ShieldCheck className="size-4 text-teal-300" aria-hidden="true" />
            <span>安全运行边界</span>
          </div>
          <p>Web 进程仅处理业务请求，不直接执行 Docker、备份、恢复或数据库迁移命令。</p>
        </Card>
      </aside>

      <main className="space-y-6 min-w-0">
        <SectionCard className="space-y-5">
          <SectionHeader
            title="运行状态概览"
            description="只读展示当前实例的核心配置与隔离状态。"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatusTile
              icon={CheckCircle2}
              label="健康检查"
              value="正常"
              sub="GET /api/health"
            />
            <StatusTile
              icon={Server}
              label="AI 服务端闸门"
              value={runtime.aiEnabled ? "已允许" : "默认关闭"}
              sub="需浏览器在 /settings/ai 单独开启"
            />
            <StatusTile
              icon={ShieldCheck}
              label="私有附件存储"
              value={runtime.uploadDirConfigured ? "已隔离配置" : "默认路径"}
              sub="独立于 public/ 并经鉴权接口访问"
            />
          </div>
        </SectionCard>

        <SectionCard className="space-y-4">
          <SectionHeader
            title="服务器侧更新与备份"
            description="通过服务器侧脚本完成数据库备份、Prisma 迁移与容器切换。"
          />

          <div className="rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs text-zinc-200 space-y-1.5 overflow-x-auto">
            <div className="flex items-center gap-2 text-zinc-400 mb-2">
              <Terminal className="size-3.5 text-teal-300" aria-hidden="true" />
              <span>服务器更新命令示例</span>
            </div>
            <p>./ops/deploy/update.sh v{runtime.appVersion}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 text-sm font-medium text-zinc-100 hover:bg-white/10 transition-colors"
              href={RELEASES_URL}
              rel="noreferrer"
              target="_blank"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              查看 GitHub Releases
            </a>
          </div>
        </SectionCard>
      </main>
    </div>
  );
}

function StatusTile({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Server;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <Card variant="subtle" className="p-3.5 space-y-1">
      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
        <Icon className="size-3.5 text-teal-300" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <p className="text-lg font-bold tracking-tight text-white">{value}</p>
      <p className="text-[11px] text-zinc-500 truncate">{sub}</p>
    </Card>
  );
}

function KeyValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
      <span className="text-zinc-500">{label}</span>
      <span className="truncate text-right font-medium text-zinc-200">{value}</span>
    </div>
  );
}
