import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { IntegrationHealth } from "@/lib/product-demo-data";

const LABEL: Record<IntegrationHealth, string> = {
  connected: "Connected",
  degraded: "Degraded",
  error: "Error",
  disconnected: "Disconnected",
};

const VARIANT: Record<
  IntegrationHealth,
  "default" | "secondary" | "destructive" | "outline"
> = {
  connected: "default",
  degraded: "secondary",
  error: "destructive",
  disconnected: "outline",
};

export function IntegrationHealthBadge({
  health,
  className,
}: {
  health: IntegrationHealth;
  className?: string;
}) {
  return (
    <Badge variant={VARIANT[health]} className={cn("capitalize shrink-0", className)}>
      {LABEL[health]}
    </Badge>
  );
}
