import { MoreHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function EditorOverflow({ label, deleteLabel, onDelete, children }: {
  label: string;
  deleteLabel: string;
  onDelete: () => void;
  children?: React.ReactNode;
}) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={label} className="shrink-0 text-muted-foreground hover:text-foreground"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {children}
      <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4" />{deleteLabel}</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}