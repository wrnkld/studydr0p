import { PageContainer, PageHeader } from "@/components/study/primitives";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export default function Legal({ type }: { type: "privacy" | "terms" }) {
  const title = type === "privacy" ? "Privacy" : "Terms";
  useDocumentTitle(`${title} · StudyDrop`);
  return <PageContainer width="wide" space="md">
    <PageHeader title={title} />
    <div className="space-y-4 text-base leading-relaxed text-muted-foreground">
      {type === "privacy" ? <>
        <p>We collect your email, the studies you create, and the responses they receive. We use this only to run StudyDrop and show your results.</p>
        <p>We do not sell data or run ads.</p>
        <p>You can delete your studies and account at any time.</p>
      </> : <>
        <p>StudyDrop is for creating and sharing unmoderated UX studies. You own your studies and responses. You are responsible for what you ask participants and how you use their answers.</p>
        <p>Do not use StudyDrop for illegal, harmful, or abusive purposes. We may suspend accounts that violate these rules.</p>
      </>}
    </div>
  </PageContainer>;
}
