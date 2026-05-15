import type { Metadata } from "next";
import { ProductShell } from "@/components/layout/product-shell";
import { ProductDemoProvider } from "@/contexts/product-demo-context";

export const metadata: Metadata = {
  title: "FlowDesk — Product",
  description:
    "Simulated FlowDesk collaboration and workflow workspace for team projects, tasks, and automations.",
};

export default function ProductLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProductDemoProvider>
      <ProductShell>{children}</ProductShell>
    </ProductDemoProvider>
  );
}
