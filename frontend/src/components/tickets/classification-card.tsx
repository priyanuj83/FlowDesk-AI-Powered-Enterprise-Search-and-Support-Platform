import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ClassificationResult } from "@/lib/types";

export function ClassificationCard({ data }: { data: ClassificationResult }) {
  return (
    <Card className="shadow-none border">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Classification</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Category:</span>
          <Badge>{data.category}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Confidence:</span>
          <span className="tabular-nums font-medium">
            {(data.confidence * 100).toFixed(0)}%
          </span>
        </div>
        <div>
          <span className="text-muted-foreground">Reasoning:</span>
          <p className="mt-0.5 text-foreground/80">{data.reasoning}</p>
        </div>
      </CardContent>
    </Card>
  );
}
