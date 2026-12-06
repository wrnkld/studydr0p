import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";
import { Check, X, AlertTriangle, Info, LoaderCircle } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      icons={{
        success: <Check className="h-4 w-4" strokeWidth={1.5} />,
        error: <X className="h-4 w-4" strokeWidth={1.5} />,
        warning: <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />,
        info: <Info className="h-4 w-4" strokeWidth={1.5} />,
        loading: <LoaderCircle className="h-4 w-4 animate-spin" strokeWidth={1.5} />,
      }}
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-none group-[.toaster]:rounded-lg group-[.toaster]:font-sans group-[.toaster]:text-base group-[.toaster]:!font-normal",
          title: "text-base !font-normal",
          description: "text-base !font-normal text-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
