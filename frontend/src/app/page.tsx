import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Headphones,
  Layers,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function ModeLandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-4xl space-y-10 text-center">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">
              FlowDesk
            </h1>
            <p className="text-muted-foreground text-sm max-w-lg mx-auto">
              Pick the product experience, customer support, or internal
              operations. Each area is separate so the demo story stays clear.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-left">
            <Card className="shadow-none border">
              <CardHeader>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted mb-1">
                  <Layers className="h-5 w-5 text-muted-foreground" />
                </div>
                <CardTitle className="text-lg">FlowDesk app</CardTitle>
                <CardDescription>
                  The collaboration and workflow product teams use day to day:
                  workspaces, tasks, automations, integrations, and analytics.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  href="/app"
                  className={cn(buttonVariants(), "w-full inline-flex")}
                >
                  Open product
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </CardContent>
            </Card>

            <Card className="shadow-none border">
              <CardHeader>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted mb-1">
                  <Headphones className="h-5 w-5 text-muted-foreground" />
                </div>
                <CardTitle className="text-lg">Support portal</CardTitle>
                <CardDescription>
                  Submit requests, track tickets, and search help articles—for
                  customers who need help with the product.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  href="/portal"
                  className={cn(
                    buttonVariants({ variant: "secondary" }),
                    "w-full inline-flex",
                  )}
                >
                  Open portal
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </CardContent>
            </Card>

            <Card className="shadow-none border sm:col-span-2 lg:col-span-1">
              <CardHeader>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted mb-1">
                  <Building2 className="h-5 w-5 text-muted-foreground" />
                </div>
                <CardTitle className="text-lg">Support workspace</CardTitle>
                <CardDescription>
                  Triage queues, manage knowledge, run the ticket pipeline, and
                  use the internal copilot. For operations teams.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  href="/workspace"
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "w-full inline-flex",
                  )}
                >
                  Open workspace
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </CardContent>
            </Card>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Demo: no login. The support portal uses a simulated customer ID you can
            change in the header.
          </p>
        </div>
      </div>
    </div>
  );
}
