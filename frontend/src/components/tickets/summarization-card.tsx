import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { SummarizationResult } from "@/lib/types";

export function SummarizationCard({ data }: { data: SummarizationResult }) {
  return (
    <Card className="shadow-none border">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Summarization</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="text-foreground/90">{data.summary}</p>

        {data.key_points.length > 0 && (
          <div>
            <span className="text-muted-foreground text-xs font-medium">
              Key Points
            </span>
            <ul className="mt-1 list-disc list-inside space-y-0.5 text-foreground/80">
              {data.key_points.map((kp, i) => (
                <li key={i}>{kp}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{data.customer_sentiment}</Badge>
          <Badge variant="outline">{data.action_required}</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
