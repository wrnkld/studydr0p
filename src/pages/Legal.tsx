import { PageContainer, PageHeader } from "@/components/study/primitives";
import { LegalContent } from "@/components/legal/LegalContent";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export default function Legal({ type }: { type: "privacy" | "terms" }) {
  const title = type === "privacy" ? "Privacy" : "Terms";
  useDocumentTitle(`${title} · StudyDrop`);
  return <PageContainer space="md">
    <PageHeader title={title} />
    <LegalContent type={type} />
  </PageContainer>;
}
