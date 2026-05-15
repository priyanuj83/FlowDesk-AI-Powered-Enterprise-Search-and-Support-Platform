import { cn } from "@/lib/utils";

/** Public assets under `/public/integrations/` — Slack (2019), Google Drive (2020), Jira (user-provided). */
const SRC: Record<string, string> = {
  slack: "/integrations/slack.svg",
  drive: "/integrations/google-drive.svg",
  jira: "/integrations/jira.svg",
};

export function IntegrationLogo({
  integrationId,
  className,
  size = "md",
}: {
  integrationId: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const src = SRC[integrationId];
  if (!src) return null;

  const box =
    size === "sm"
      ? "h-8 w-8 min-h-8 min-w-8"
      : size === "lg"
        ? "h-14 w-14 min-h-14 min-w-14"
        : "h-10 w-10 min-h-10 min-w-10";
  const img =
    size === "sm"
      ? "h-5 w-5"
      : size === "lg"
        ? "h-10 w-10"
        : "h-7 w-7";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl border border-border/80 bg-background shadow-sm",
        box,
        className,
      )}
      aria-hidden
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- local static brand SVGs */}
      <img src={src} alt="" className={cn(img, "object-contain")} />
    </span>
  );
}
