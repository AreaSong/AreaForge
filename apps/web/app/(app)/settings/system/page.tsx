import { redirect } from "next/navigation";
import { SettingsWorkbench } from "@/components/settings-workbench";
import { PageFrame, PageHeader } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/session";
import { getRouteMetadata } from "@/lib/navigation/app-navigation";

export const dynamic = "force-dynamic";
export const metadata = getRouteMetadata("/settings/system");

export default async function SettingsSystemPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const runtimeInfo = {
    appVersion: process.env.APP_VERSION ?? "1.3.0",
    appEnv: process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
    appUrl: process.env.APP_URL ?? "http://127.0.0.1:3000",
    gitCommit: process.env.AREAFORGE_GIT_COMMIT ?? null,
    aiEnabled: process.env.AI_ENABLED === "true",
    uploadDirConfigured: Boolean(process.env.UPLOAD_DIR?.trim()),
  };

  return (
    <PageFrame variant="dashboard-wide" className="space-y-6">
      <PageHeader
        eyebrow="设置 / 系统"
        title="系统信息"
        description="查看当前版本、运行环境与安全边界。更新与备份统一在服务器侧执行。"
      />
      <SettingsWorkbench userEmail={user.email} runtime={runtimeInfo} />
    </PageFrame>
  );
}
