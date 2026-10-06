import { MediaLibrary } from "@/components/admin/MediaLibrary";
import { requirePageAuth } from "@/lib/auth";

export default async function MediaPage() {
  await requirePageAuth();

  return (
    <div>
      <div style={{ font: "700 11px var(--font-geist-mono), monospace", letterSpacing: ".08em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>
        Manage
      </div>
      <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-.03em", margin: "0 0 12px" }}>
        Media library
      </h1>
      <p style={{ maxWidth: 640, margin: "0 0 30px", color: "var(--muted)" }}>
        Organize image references used in posts and project case studies.
      </p>
      <MediaLibrary />
    </div>
  );
}
