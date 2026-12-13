import { Toaster as Sonner } from "sonner";
import { Check, X, AlertTriangle, Info, LoaderCircle } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      position="bottom-center"
      visibleToasts={1}
      offset={24}
      mobileOffset={16}
      icons={{
        success: <Check className="h-4 w-4" strokeWidth={1.5} />,
        error: <X className="h-4 w-4" strokeWidth={1.5} />,
        warning: <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />,
        info: <Info className="h-4 w-4" strokeWidth={1.5} />,
        loading: <LoaderCircle className="h-4 w-4 animate-spin" strokeWidth={1.5} />,
      }}
      theme="system"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-primary-foreground group-[.toaster]:border group-[.toaster]:shadow-small group-[.toaster]:rounded-none group-[.toaster]:font-sans group-[.toaster]:text-body group-[.toaster]:!font-normal",
          title: "text-body !font-normal",
          description: "text-body !font-normal text-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
