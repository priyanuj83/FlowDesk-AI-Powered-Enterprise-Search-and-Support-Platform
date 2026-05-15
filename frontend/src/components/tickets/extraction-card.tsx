import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ExtractionResult } from "@/lib/types";

const URGENCY_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  critical: "destructive",
  high: "destructive",
  medium: "secondary",
  low: "outline",
};

export function ExtractionCard({ data }: { data: ExtractionResult }) {
  return (
    <Card className="shadow-none border">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Extraction</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <Row label="Issue Type" value={data.issue_type} />
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Urgency:</span>
          <Badge variant={URGENCY_VARIANT[data.urgency] ?? "outline"}>
            {data.urgency}
          </Badge>
        </div>
        {data.affected_feature && (
          <Row label="Affected Feature" value={data.affected_feature} />
        )}
        <Row label="Customer Impact" value={data.customer_impact} />
        {data.requested_action && (
          <Row label="Requested Action" value={data.requested_action} />
        )}
        {data.deadlines && <Row label="Deadlines" value={data.deadlines} />}
        {data.risk_indicators.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <span className="text-muted-foreground mr-1">Risks:</span>
            {data.risk_indicators.map((r, i) => (
              <Badge key={i} variant="outline" className="text-[10px]">
                {r}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-muted-foreground">{label}:</span>{" "}
      <span className="text-foreground/80">{value}</span>
    </div>
  );
}
