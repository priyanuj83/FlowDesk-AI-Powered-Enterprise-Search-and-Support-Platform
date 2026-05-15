"use client";

import { Check, ChevronDown, Mail } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/contexts/workspace-context";

type Props = {
  docCount: number | null;
  ticketTotal: number;
};

export function OnboardingChecklist({ docCount, ticketTotal }: Props) {
  const { state, setOnboarding } = useWorkspace();
  const { onboarding } = state;
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (docCount !== null && docCount > 0) {
      setOnboarding({ uploadedDocs: true });
    }
  }, [docCount, setOnboarding]);

  useEffect(() => {
    if (ticketTotal > 0) {
      setOnboarding({ ranFirstTicket: true });
    }
  }, [ticketTotal, setOnboarding]);

  const steps = [
    {
      id: "workspace" as const,
      done: onboarding.createdWorkspace,
      title: "Create a workspace",
      description: "Use the workspace switcher above to organize work by team.",
      action: null,
    },
    {
      id: "invite" as const,
      done: onboarding.invitedTeam,
      title: "Invite your team",
      description: "Share FlowDesk with support and operations colleagues.",
      action: (
        <a
          href="mailto:?subject=Join%20me%20on%20FlowDesk&body=We%27re%20using%20FlowDesk%20for%20knowledge%20and%20tickets."
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
        >
          <Mail className="h-3.5 w-3.5 mr-1" />
          Email invite
        </a>
      ),
    },
    {
      id: "docs" as const,
      done: onboarding.uploadedDocs,
      title: "Upload knowledge documents",
      description: "Index product docs and playbooks for RAG.",
      action: (
        <Link
          href="/workspace/documents"
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
        >
          Open Documents
        </Link>
      ),
    },
    {
      id: "ticket" as const,
      done: onboarding.ranFirstTicket,
      title: "Run a ticket through the pipeline",
      description: "Submit from the portal, then triage in Tickets.",
      action: (
        <Link
          href="/portal/tickets/new"
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
        >
          Submit in portal
        </Link>
      ),
    },
  ];

  const completed = steps.filter((s) => s.done).length;

  return (
    <section className="rounded-lg border bg-card text-card-foreground">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-muted/40 rounded-t-lg"
      >
        <div>
          <h2 className="text-sm font-medium text-foreground">
            Get started
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {completed}/{steps.length} complete
          </p>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted-foreground transition-transform shrink-0",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <ul className="border-t divide-y px-4 py-2">
          {steps.map((step) => (
            <li key={step.id} className="flex gap-3 py-3 first:pt-2 last:pb-3">
              <span
                className={cn(
                  "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px]",
                  step.done
                    ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-600"
                    : "border-muted-foreground/30 text-muted-foreground",
                )}
              >
                {step.done ? <Check className="h-3 w-3" /> : ""}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-medium">{step.title}</p>
                <p className="text-xs text-muted-foreground">
                  {step.description}
                </p>
                {step.action && !step.done && (
                  <div className="pt-1 flex flex-wrap gap-2">
                    {step.action}
                    {step.id === "invite" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8"
                        onClick={() =>
                          setOnboarding({ invitedTeam: true })
                        }
                      >
                        Mark done
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
