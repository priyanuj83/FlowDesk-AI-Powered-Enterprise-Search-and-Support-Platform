"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IntegrationHealthBadge } from "@/components/product/integration-health-badge";
import { IntegrationLogo } from "@/components/product/integration-logo";
import { useProductDemo } from "@/contexts/product-demo-context";
function supportTicketHref(integrationId: string, name: string) {
  const params = new URLSearchParams({
    integration: integrationId,
    template: "integration_issue",
    subject: `[FlowDesk] ${name} integration`,
    body: `I need help with the ${name} integration in FlowDesk.\n\nWhat I tried:\n\nWhat I expected:\n\n`,
  });
  return `/portal/tickets/new?${params.toString()}`;
}

export default function ProductIntegrationsPage() {
  const {
    integrations,
    reconnectIntegration,
    disconnectIntegration,
    setIntegrationHealth,
  } = useProductDemo();

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Integrations</h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Connect FlowDesk to your stack. Status shown here matches common
          support themes: Slack sync, Drive delays, Jira auth.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {integrations.map((i) => (
          <Card key={i.id} className="shadow-none border overflow-hidden">
            <CardHeader className="pb-3">
              <div className="flex items-start gap-3">
                <IntegrationLogo integrationId={i.id} size="lg" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base leading-snug">{i.name}</CardTitle>
                    <IntegrationHealthBadge health={i.health} />
                  </div>
                  <CardDescription className="text-pretty">
                    {i.description}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{i.detail}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  onClick={() => reconnectIntegration(i.id)}
                >
                  Reconnect
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => disconnectIntegration(i.id)}
                >
                  Disconnect
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setIntegrationHealth(i.id, "error")}
                >
                  Simulate error
                </Button>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm border-t pt-3">
                <Link
                  href={supportTicketHref(i.id, i.name)}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  Report issue
                </Link>
                <Link
                  href="/portal/help"
                  className="text-muted-foreground underline-offset-4 hover:underline hover:text-foreground"
                >
                  Help center
                </Link>
                <Link
                  href="/portal/contact"
                  className="text-muted-foreground underline-offset-4 hover:underline hover:text-foreground"
                >
                  Contact support
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-none border">
        <CardHeader>
          <CardTitle className="text-base">API & webhooks</CardTitle>
          <CardDescription>
            Programmatic access for custom workflows (demo stub).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            <span className="text-foreground font-medium">API base:</span>{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">
              https://api.flowdesk.example/v1
            </code>
          </p>
          <p>
            <span className="text-foreground font-medium">Webhooks:</span>{" "}
            Configure signing secret and event subscriptions in production;
            this demo does not expose keys.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
