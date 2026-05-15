"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IntegrationLogo } from "@/components/product/integration-logo";
import { toast } from "sonner";

const INTEGRATIONS = [
  { id: "slack" as const, label: "Slack", logo: true },
  { id: "email" as const, label: "Email", logo: false },
  { id: "crm" as const, label: "CRM", logo: false },
] as const;

export function IntegrationsRow() {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Integrations
        </h2>
        <Badge variant="secondary" className="text-[10px] font-normal">
          Simulated
        </Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        {INTEGRATIONS.map(({ id, label, logo }) => (
          <Button
            key={id}
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full gap-1.5"
            onClick={() =>
              toast.message("Demo only", {
                description: `${label} connections are not wired in this environment.`,
              })
            }
          >
            {logo ? <IntegrationLogo integrationId="slack" size="sm" /> : null}
            {label}
            <span className="text-muted-foreground ml-0.5 text-[10px]">
              Connect
            </span>
          </Button>
        ))}
      </div>
    </section>
  );
}
