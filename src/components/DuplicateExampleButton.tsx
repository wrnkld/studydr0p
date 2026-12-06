import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { duplicateExample } from "@/lib/duplicateExample";
import { IconButton } from "@/components/ui/icon-button";
import AuthDialog from "@/components/AuthDialog";

export function DuplicateExampleButton() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [authOpen, setAuthOpen] = useState(false);
  const [copying, setCopying] = useState(false);
  const busy = useRef(false);
  const copy = async (userId: string) => {
    if (busy.current) return;
    busy.current = true;
    setCopying(true);
    try { navigate(`/studies/${await duplicateExample(userId)}`); }
    catch { toast.error("Couldn't duplicate example. Please try again."); }
    finally { busy.current = false; setCopying(false); }
  };
  return <>
    <IconButton label="Duplicate example" disabled={copying}
      onClick={() => user ? void copy(user.id) : setAuthOpen(true)}>
      <Copy className="h-4 w-4" />
    </IconButton>
    <AuthDialog open={authOpen} onOpenChange={setAuthOpen} onAuthed={account => void copy(account.id)} />
  </>;
}