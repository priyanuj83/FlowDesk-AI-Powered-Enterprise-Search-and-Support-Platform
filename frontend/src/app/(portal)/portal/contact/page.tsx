import Link from "next/link";
import { Mail, MessageSquare } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function PortalContactPage() {
  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Contact</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Choose how you want to reach us. For product issues, submitting a ticket
          is usually fastest.
        </p>
      </div>

      <div className="grid gap-4">
        <Card className="shadow-none border">
          <CardHeader>
            <MessageSquare className="h-5 w-5 text-muted-foreground mb-1" />
            <CardTitle className="text-base">Submit a ticket</CardTitle>
            <CardDescription>
              Trackable requests with status updates in My tickets.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/portal/tickets/new"
              className={cn(buttonVariants(), "inline-flex")}
            >
              Submit a ticket
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-none border">
          <CardHeader>
            <Mail className="h-5 w-5 text-muted-foreground mb-1" />
            <CardTitle className="text-base">Email</CardTitle>
            <CardDescription>
              Demo placeholder—wire to your support inbox in production.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <a
              href="mailto:support@example.com"
              className="text-sm text-primary underline-offset-4 hover:underline"
            >
              support@example.com
            </a>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
