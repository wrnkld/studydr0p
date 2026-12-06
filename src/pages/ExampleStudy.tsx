// Renders the canned example studies using the EXACT SAME participant
// and results components used by real studies. The only difference is
// the data is in-memory (seeded). See mem://index.md core rule:
// "Canned example studies MUST render the real participant + results
// components with seeded data — never parallel implementations."

import { useState } from "react";
import BlockRunner from "@/components/study/BlockRunner";
import { BlockResults, type BlockResponseRow } from "@/components/study/BlockResults";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  EXAMPLE_STUDIES,
  ExampleResponseRow,
  type ExampleUnified,
  getExampleStudy,
  makeUserCardSortResponse,
  makeUserFirstClickResponse,
  makeUserSurveyResponse,
  makeUserTreeTestResponse,
} from "@/lib/exampleStudies";
import { PageContainer, PageHeader } from "@/components/study/primitives";
import { ParticipantShell } from "@/components/study/ParticipantShell";
import { StudyPageHeader } from "@/components/study/StudyPageHeader";
import { cn } from "@/lib/utils";
import CardSortParticipant from "@/pages/participant/CardSortParticipant";
import SurveyParticipant from "@/pages/participant/SurveyParticipant";
import TreeTestParticipant from "@/pages/participant/TreeTestParticipant";
import FirstClickParticipant from "@/pages/participant/FirstClickParticipant";
import CardSortResults from "@/pages/results/CardSortResults";
import SurveyResults from "@/pages/results/SurveyResults";
import TreeTestResults from "@/pages/results/TreeTestResults";
import FirstClickResults from "@/pages/results/FirstClickResults";

export default function ExampleStudy() {
  const { id } = useParams();
  const study = id ? getExampleStudy(id) : null;
  const [tab, setTab] = useState<"preview" | "results">("results");
  const [userResponse, setUserResponse] = useState<ExampleResponseRow | null>(
    null,
  );

  // Tabs are rendered inside the local StudyPageHeader (see below).

  if (!study) {
    return (
      <PageContainer space="sm">
        <PageHeader title="Example not found" />
        <Link to="/" className="underline">
          Back home
        </Link>
      </PageContainer>
    );
  }

  if (study.type === "unified") return <UnifiedExample study={study} />;

  const allResponses = userResponse
    ? [userResponse, ...study.seedResponses]
    : study.seedResponses;

  return (
    <>
    <StudyPageHeader
      type={study.type}
      backTo="/studies"
      tabs={[
        { value: "preview", label: "Preview" },
        { value: "results", label: "Responses" },
      ]}
      activeTab={tab}
      onTabChange={(v) => setTab(v)}
    />
    <PageContainer width="wide" space="md">
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "preview" | "results")}
      >
        <ParticipantShell title={study.title} description={study.description}>
        <div className="space-y-6">
          <TabsContent value="preview" className="mt-0">
            {study.type === "card_sort" ? (
              <CardSortParticipant
                study={{
                  id: study.id,
                  title: study.title,
                  description: study.description,
                  config: study.config,
                }}
                sessionId="example"
                startedAt={Date.now()}
                inMemory
                initialCards={study.cards}
                initialCategories={study.categories}
                onSubmitInMemory={(data) => {
                  setUserResponse(makeUserCardSortResponse(data));
                  toast.success("Thank you");
                  setTab("results");
                }}
                onDone={() => {}}
              />
            ) : study.type === "tree_test" ? (
              <TreeTestParticipant
                study={{
                  id: study.id,
                  title: study.title,
                  description: study.description,
                  config: study.config,
                }}
                sessionId="example"
                startedAt={Date.now()}
                inMemory
                initialNodes={study.nodes}
                onSubmitInMemory={(data) => {
                  setUserResponse(makeUserTreeTestResponse(data));
                  toast.success("Thank you");
                  setTab("results");
                }}
                onDone={() => {}}
              />
            ) : study.type === "first_click" ? (
              <FirstClickParticipant
                study={{
                  id: study.id,
                  title: study.title,
                  description: study.description,
                  config: study.config,
                }}
                sessionId="example"
                startedAt={Date.now()}
                inMemory
                onSubmitInMemory={(data) => {
                  setUserResponse(makeUserFirstClickResponse(data));
                  toast.success("Thank you");
                  setTab("results");
                }}
                onDone={() => {}}
              />
            ) : (
              <SurveyParticipant
                study={{
                  id: study.id,
                  title: study.title,
                  description: study.description,
                  config: study.config,
                }}
                sessionId="example"
                startedAt={Date.now()}
                inMemory
                onSubmitInMemory={(answers) => {
                  setUserResponse(makeUserSurveyResponse(answers));
                  toast.success("Thank you");
                  setTab("results");
                }}
                onDone={() => {}}
              />
            )}
          </TabsContent>

          <TabsContent value="results" className="mt-0 space-y-4">
            {study.type === "card_sort" ? (
              <CardSortResults
                studyId={study.id}
                cards={study.cards}
                responses={allResponses}
              />
            ) : study.type === "tree_test" ? (
              <TreeTestResults
                studyId={study.id}
                initialNodes={study.nodes}
                config={study.config}
                responses={allResponses}
              />
            ) : study.type === "first_click" ? (
              <FirstClickResults
                config={study.config}
                responses={allResponses}
              />
            ) : (
              <SurveyResults
                studyId={study.id}
                config={study.config}
                responses={allResponses}
              />
            )}
          </TabsContent>
        </div>
        </ParticipantShell>
      </Tabs>
    </PageContainer>
    </>
  );
}

// Re-export so existing imports continue to work.
export { EXAMPLE_STUDIES };

/** The multi-block example: the real BlockRunner and block results, with in-memory data. */
function UnifiedExample({ study }: { study: ExampleUnified }) {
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
        onTabChange={(v) => {
          if (v === "preview") setRun((r) => r + 1);
          setTab(v);
        }}
      />
      <PageContainer width="wide" space="md">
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
