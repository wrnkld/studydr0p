import { supabase } from "@/integrations/supabase/client";
import { WEEKNIGHT_STUDY, type ExampleStudyData } from "@/lib/exampleStudies";
import { rulesOf } from "@/lib/branching";
import type { SurveyConfig, TreeTestConfig } from "@/lib/types";

/** Copy content only; every stored identifier is fresh and sample responses stay in memory. */
export function exampleCopyPayload(example: ExampleStudyData, studyId: string, newId: () => string = () => crypto.randomUUID()) {
  const blockIds = new Map(example.blocks.map(b => [b.id, newId()]));
  const questionIds = new Map<string, string>();
  const nodeIds = new Map(Object.values(example.nodes).flat().map(n => [n.id, newId()]));
  for (const block of example.blocks) {
    if (block.kind === "question") {
      for (const question of (block.settings as SurveyConfig).questions) questionIds.set(question.id, newId());
    }
  }
  const blocks = example.blocks.map((block, position) => {
    let settings = structuredClone(block.settings);
    if (block.kind === "question") {
      const config = settings as SurveyConfig;
      settings = { ...config, questions: config.questions.map(q => ({ ...q, id: questionIds.get(q.id) ?? newId() })) };
    } else if (block.kind === "tree_test") {
      const config = settings as TreeTestConfig;
      settings = { ...config, tasks: config.tasks.map(t => ({ ...t, id: newId(), correct_node_id: nodeIds.get(t.correct_node_id) ?? "" })) };
    }
    return {
      id: blockIds.get(block.id) ?? newId(), study_id: studyId, position, kind: block.kind,
      settings,
      rules: rulesOf(block).map(r => ({ ...r, question_id: questionIds.get(r.question_id) ?? r.question_id, goto: blockIds.get(r.goto) ?? r.goto })),
    };
  });
  const cards = Object.entries(example.cards).flatMap(([blockId, rows]) => rows.map(row => ({ ...row, id: newId(), study_id: studyId, block_id: blockIds.get(blockId) })));
  const categories = Object.entries(example.categories).flatMap(([blockId, rows]) => rows.map(row => ({ ...row, id: newId(), study_id: studyId, block_id: blockIds.get(blockId) })));
  const nodes = Object.entries(example.nodes).flatMap(([blockId, rows]) => rows.map(row => ({ ...row, id: nodeIds.get(row.id) ?? newId(), study_id: studyId, block_id: blockIds.get(blockId), parent_id: row.parent_id ? nodeIds.get(row.parent_id) ?? null : null })));
  return { blocks, cards, categories, nodes };
}

export async function duplicateExample(userId: string): Promise<string> {
  const { data: study, error } = await supabase.from("studies").insert({
    researcher_id: userId, title: WEEKNIGHT_STUDY.title, description: WEEKNIGHT_STUDY.description,
    type: "survey", config: {},
  }).select("id").single();
  if (error || !study) throw error ?? new Error("Couldn't duplicate example");
  try {
    const copy = exampleCopyPayload(WEEKNIGHT_STUDY, study.id);
    const { error: blockError } = await supabase.from("study_blocks").insert(copy.blocks as never);
    if (blockError) throw blockError;
    // Keep these sequential so rollback cannot race an unfinished insert.
    if (copy.cards.length) {
      const { error } = await supabase.from("cards").insert(copy.cards);
      if (error) throw error;
    }
    if (copy.categories.length) {
      const { error } = await supabase.from("categories").insert(copy.categories);
      if (error) throw error;
    }
    if (copy.nodes.length) {
      const { error } = await supabase.from("tree_nodes").insert(copy.nodes);
      if (error) throw error;
    }
    return study.id;
  } catch (error) {
    const { error: cleanupError } = await supabase.from("studies").delete().eq("id", study.id).eq("researcher_id", userId);
    if (cleanupError) throw new Error("The copy is incomplete. Remove it from Studies and try again.");
    throw error;
  }
}