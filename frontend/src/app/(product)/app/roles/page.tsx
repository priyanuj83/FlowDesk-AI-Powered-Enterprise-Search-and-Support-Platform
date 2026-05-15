import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ROLE_MATRIX } from "@/lib/product-demo-data";
import { Check, X } from "lucide-react";

function CellOk({ ok }: { ok: boolean }) {
  return (
    <TableCell className="text-center">
      {ok ? (
        <Check className="inline h-4 w-4 text-primary" aria-label="Yes" />
      ) : (
        <X
          className="inline h-4 w-4 text-muted-foreground/50"
          aria-label="No"
        />
      )}
    </TableCell>
  );
}

export default function ProductRolesPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Roles & permissions
        </h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Admin, Member, and Viewer roles control workspace operations. Support
          tickets often involve “permission denied” or access requests.
        </p>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-[200px]">Capability</TableHead>
            <TableHead className="text-center">Admin</TableHead>
            <TableHead className="text-center">Member</TableHead>
            <TableHead className="text-center">Viewer</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROLE_MATRIX.map((row) => (
            <TableRow key={row.capability}>
              <TableCell className="whitespace-normal">{row.capability}</TableCell>
              <CellOk ok={row.admin} />
              <CellOk ok={row.member} />
              <CellOk ok={row.viewer} />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
