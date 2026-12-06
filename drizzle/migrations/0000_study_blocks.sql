CREATE TABLE public.study_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  study_id uuid NOT NULL REFERENCES public.studies(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  kind text NOT NULL CHECK (kind IN ('question','card_sort','tree_test','first_click')),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.study_blocks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_blocks TO authenticated;
GRANT ALL ON public.study_blocks TO service_role;
ALTER TABLE public.study_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view study blocks" ON public.study_blocks FOR SELECT USING (true);
CREATE POLICY "Researchers manage own study blocks" ON public.study_blocks FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.studies s WHERE s.id = study_blocks.study_id AND s.researcher_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.studies s WHERE s.id = study_blocks.study_id AND s.researcher_id = auth.uid()));
CREATE INDEX study_blocks_study_id_idx ON public.study_blocks(study_id, position);
COMMENT ON COLUMN public.study_blocks.rules IS 'Reserved for future conditional branching; unused.';

ALTER TABLE public.cards ADD COLUMN block_id uuid REFERENCES public.study_blocks(id) ON DELETE CASCADE;
ALTER TABLE public.categories ADD COLUMN block_id uuid REFERENCES public.study_blocks(id) ON DELETE CASCADE;
ALTER TABLE public.tree_nodes ADD COLUMN block_id uuid REFERENCES public.study_blocks(id) ON DELETE CASCADE;
ALTER TABLE public.responses ADD COLUMN block_id uuid REFERENCES public.study_blocks(id) ON DELETE CASCADE;
CREATE INDEX cards_block_id_idx ON public.cards(block_id);
CREATE INDEX categories_block_id_idx ON public.categories(block_id);
CREATE INDEX tree_nodes_block_id_idx ON public.tree_nodes(block_id);
CREATE INDEX responses_block_id_idx ON public.responses(block_id);

DO $$
DECLARE s record; q jsonb; i integer; bid uuid;
BEGIN
  FOR s IN SELECT * FROM public.studies st WHERE NOT EXISTS (SELECT 1 FROM public.study_blocks b WHERE b.study_id = st.id) LOOP
    IF s.type = 'survey' THEN
      i := 0;
      FOR q IN SELECT * FROM jsonb_array_elements(COALESCE(s.config->'questions','[]'::jsonb)) LOOP
        INSERT INTO public.study_blocks(study_id, position, kind, settings)
        VALUES (s.id, i, 'question', jsonb_build_object('questions', jsonb_build_array(q)));
        i := i + 1;
      END LOOP;
    ELSIF s.type IN ('card_sort','tree_test','first_click') THEN
      INSERT INTO public.study_blocks(study_id, position, kind, settings)
      VALUES (s.id, 0, s.type::text, s.config) RETURNING id INTO bid;
      UPDATE public.cards SET block_id = bid WHERE study_id = s.id AND block_id IS NULL;
      UPDATE public.categories SET block_id = bid WHERE study_id = s.id AND block_id IS NULL;
      UPDATE public.tree_nodes SET block_id = bid WHERE study_id = s.id AND block_id IS NULL;
      UPDATE public.responses SET block_id = bid WHERE study_id = s.id AND block_id IS NULL;
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.studies ALTER COLUMN type SET DEFAULT 'survey';
COMMENT ON COLUMN public.studies.type IS 'DEPRECATED: replaced by study_blocks.kind';
COMMENT ON COLUMN public.studies.config IS 'DEPRECATED: replaced by study_blocks.settings';