import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  formatQueuePriority,
  queuePriorityBadgeVariant,
} from "@/lib/priority";
import type { RoutingResult } from "@/lib/types";

export function RoutingCard({ data }: { data: RoutingResult }) {
  return (
    <Card className="shadow-none border">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Routing</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Team:</span>
          <Badge variant="outline">{data.team}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Queue priority:</span>
          <Badge variant={queuePriorityBadgeVariant(data.priority)}>
            {formatQueuePriority(data.priority)}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Escalation:</span>
          <Badge variant={data.escalation_needed ? "destructive" : "outline"}>
            {data.escalation_needed ? "Yes" : "No"}
          </Badge>
        </div>
        <div>
          <span className="text-muted-foreground">Reasoning:</span>
          <p className="mt-0.5 text-foreground/80">
            {data.routing_reasoning}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
