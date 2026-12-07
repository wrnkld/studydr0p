import { useState } from "react";
import { toast } from "sonner";
import BlockRunner from "@/components/study/BlockRunner";
import { BlockResults, type BlockResponseRow } from "@/components/study/BlockResults";
import { WEEKNIGHT_STUDY } from "@/lib/exampleStudies";
import { PageContainer } from "@/components/study/primitives";
import { ParticipantShell } from "@/components/study/ParticipantShell";
import { StudyPageHeader } from "@/components/study/StudyPageHeader";
import { DuplicateExampleButton } from "@/components/DuplicateExampleButton";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export default function ExampleStudy() {
  const study = WEEKNIGHT_STUDY;
  useDocumentTitle(`${study.title} · StudyDrop`);
  const [tab, setTab] = useState<"preview" | "results">("results");
  const [mine, setMine] = useState<BlockResponseRow[]>([]);
  const [run, setRun] = useState(0);
  const responses: BlockResponseRow[] = [...mine, ...study.seedResponses];

  return (
    <>
      <StudyPageHeader
        backTo="/studies"
        tabs={[
          { value: "preview", label: "Preview" },
          { value: "results", label: "Responses" },
        ]}
        activeTab={tab}
        actions={<DuplicateExampleButton />}
        onTabChange={(v) => {
          if (v === "preview") setRun((r) => r + 1);
          setTab(v);
        }}
      />
      <PageContainer space="md" className={tab === "preview" ? "pt-6 sm:pt-8" : undefined}>
        <ParticipantShell title={study.title} description={study.description}>
          {tab === "preview" ? (
            <BlockRunner
              key={run}
              study={{ id: study.id, title: study.title, description: study.description }}
              blocks={study.blocks}
              sessionId={`you-${run}`}
              startedAt={Date.now()}
              memory={{
                cards: study.cards,
                categories: study.categories,
                nodes: study.nodes,
                onResponse: (blockId, data) =>
                  setMine((rows) => [
                    { id: `you-${run}-${blockId}`, session_id: `you-${run}`, block_id: blockId, data, created_at: new Date().toISOString() },
                    ...rows,
                  ]),
              }}
              onDone={() => {
                toast.success("Thank you");
                setTab("results");
              }}
            />
          ) : (
            <BlockResults
              studyId={study.id}
              blocks={study.blocks}
              responses={responses}
              cardsFor={(b) => study.cards[b.id] ?? []}
              nodesFor={(b) => study.nodes[b.id] ?? []}
            />
          )}
        </ParticipantShell>
      </PageContainer>
    </>
  );
}
