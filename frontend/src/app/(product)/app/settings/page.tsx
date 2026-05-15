"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BILLING_STUB } from "@/lib/product-demo-data";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { useProductDemo } from "@/contexts/product-demo-context";
import { toast } from "sonner";

export default function ProductSettingsPage() {
  const { currentWorkspace, resetProductDemo } = useProductDemo();
  const ws = currentWorkspace;

  const handleReset = () => {
    resetProductDemo();
    toast.success("Product demo data reset to defaults");
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Workspace preferences and subscription details (simulated).
        </p>
      </div>

      <Card className="shadow-none border">
        <CardHeader>
          <CardTitle className="text-base">Workspace</CardTitle>
          <CardDescription>Active workspace for this demo session.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          {ws ? (
            <>
              <p>
                <span className="text-muted-foreground">Name:</span>{" "}
                <span className="font-medium">{ws.name}</span>
              </p>
              <p className="text-muted-foreground">
                Rename, archive, and export options would live here in production.
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">No workspace selected.</p>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none border">
        <CardHeader>
          <CardTitle className="text-base">Billing & plan</CardTitle>
          <CardDescription>
            Team-based pricing and invoices — aligned with FlowDesk Business
            scenarios in support docs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wider">
                Plan
              </p>
              <p className="font-medium">{BILLING_STUB.planName}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wider">
                Seats
              </p>
              <p className="font-medium">{BILLING_STUB.seats} included</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wider">
                Amount
              </p>
              <p className="font-medium">{BILLING_STUB.monthlyAmount}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs uppercase tracking-wider">
                Renewal
              </p>
              <p className="font-medium">{BILLING_STUB.renewalLabel}</p>
            </div>
          </div>
          <Separator />
          <p className="text-muted-foreground">
            Invoices, payment method, and seat purchases are not functional in
            this demo. Support tickets may still reference billing questions.
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-none border border-dashed">
        <CardHeader>
          <CardTitle className="text-base">Demo data</CardTitle>
          <CardDescription>
            Clear locally stored product state and restore the original sample
            workspaces, tasks, and integrations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="destructive" onClick={handleReset}>
            Reset product demo data
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
