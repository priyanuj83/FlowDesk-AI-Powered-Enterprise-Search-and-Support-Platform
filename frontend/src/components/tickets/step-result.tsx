import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Hash, Cpu } from "lucide-react";
import { ClassificationCard } from "./classification-card";
import { SummarizationCard } from "./summarization-card";
import { ExtractionCard } from "./extraction-card";
import { RoutingCard } from "./routing-card";
import type {
  ClassificationResponse,
  SummarizationResponse,
  ExtractionResponse,
  RoutingResponse,
} from "@/lib/types";

type StepResponse =
  | { step: "classify"; data: ClassificationResponse }
  | { step: "summarize"; data: SummarizationResponse }
  | { step: "extract"; data: ExtractionResponse }
  | { step: "route"; data: RoutingResponse };

export function StepResult(props: StepResponse) {
  const { step, data } = props;

  const meta = (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mb-3">
      <span className="flex items-center gap-1">
        <Hash className="h-3 w-3" />
        <span className="font-mono">{data.run_id.slice(0, 8)}</span>
      </span>
      <span className="flex items-center gap-1">
        <Cpu className="h-3 w-3" />
        {data.model}
      </span>
      <span>
        tokens: {data.tokens_used.input ?? 0} in /{" "}
        {data.tokens_used.output ?? 0} out
      </span>
    </div>
  );

  return (
    <Card className="shadow-none border">
      <CardHeader className="pb-1">
        <CardTitle className="text-sm flex items-center gap-2">
          Step Result
          <Badge variant="outline" className="text-[10px] font-normal">
            {step}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {meta}
        {step === "classify" && (
          <ClassificationCard data={data.classification} />
        )}
        {step === "summarize" && (
          <SummarizationCard data={data.summarization} />
        )}
        {step === "extract" && <ExtractionCard data={data.extraction} />}
        {step === "route" && <RoutingCard data={data.routing} />}
      </CardContent>
    </Card>
  );
}
