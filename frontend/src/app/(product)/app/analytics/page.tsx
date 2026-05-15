import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ANALYTICS_KPIS } from "@/lib/product-demo-data";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";

function TrendIcon({ trend }: { trend: "up" | "down" | "flat" }) {
  if (trend === "up") return <TrendingUp className="h-4 w-4 text-primary" />;
  if (trend === "down")
    return <TrendingDown className="h-4 w-4 text-muted-foreground" />;
  return <Minus className="h-4 w-4 text-muted-foreground" />;
}

export default function ProductAnalyticsPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Productivity and workflow metrics for workspace leads. Useful context
          when customers report “dashboard lag” or inconsistent numbers.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {ANALYTICS_KPIS.map((k) => (
          <Card key={k.id} className="shadow-none border">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {k.label}
              </CardTitle>
              <TrendIcon trend={k.trend} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight">
                {k.value}
              </div>
              <CardDescription className="mt-1">{k.delta}</CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-none border bg-muted/30">
        <CardHeader>
          <CardTitle className="text-base">Workflow completion</CardTitle>
          <CardDescription>
            Demo narrative: completion rate for multi-step workflows increased
            week over week as teams adopted automation templates. Data is static
            for this simulation.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>
            In a full implementation, this section would chart task throughput,
            SLA adherence, and integration-driven events over time.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
