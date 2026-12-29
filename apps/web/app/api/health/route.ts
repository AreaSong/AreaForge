export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    ok: true,
    service: "AreaForge",
    version: process.env.APP_VERSION ?? "1.2.0",
    commit: process.env.AREAFORGE_GIT_COMMIT ?? null,
    environment: process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
  });
}
