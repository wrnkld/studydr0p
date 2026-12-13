ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = '';
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = '';
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = '';
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = '';

DROP POLICY "Public can view studies" ON public.studies;
CREATE POLICY "Public can view shared studies" ON public.studies
  FOR SELECT USING (slug IS NOT NULL);

DROP POLICY "Public can view study blocks" ON public.study_blocks;
CREATE POLICY "Public can view blocks of shared studies" ON public.study_blocks
  FOR SELECT USING (
    study_id IN (SELECT s.id FROM public.studies s WHERE s.slug IS NOT NULL)
  );

DROP POLICY "Anyone can create session" ON public.sessions;
CREATE POLICY "Sessions only for shared or own studies" ON public.sessions
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.studies s
      WHERE s.id = sessions.study_id
        AND (s.slug IS NOT NULL OR s.researcher_id = (SELECT auth.uid()))
    )
  );

DROP POLICY "Anyone can insert response" ON public.responses;
CREATE POLICY "Responses must match their session and study" ON public.responses
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sessions se
      WHERE se.id = responses.session_id AND se.study_id = responses.study_id
    )
    AND (
      responses.block_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.study_blocks b
        WHERE b.id = responses.block_id AND b.study_id = responses.study_id
      )
    )
  );

DROP POLICY "Signed in users can upload study assets" ON storage.objects;
DROP POLICY "Signed in users can update study assets" ON storage.objects;
DROP POLICY "Signed in users can delete study assets" ON storage.objects;

CREATE POLICY "Researchers upload assets for own studies" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'study-assets'
    AND EXISTS (
      SELECT 1 FROM public.studies s
      WHERE s.id::text = (storage.foldername(name))[1]
        AND s.researcher_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Researchers update assets for own studies" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'study-assets'
    AND EXISTS (
      SELECT 1 FROM public.studies s
      WHERE s.id::text = (storage.foldername(name))[1]
        AND s.researcher_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    bucket_id = 'study-assets'
    AND EXISTS (
      SELECT 1 FROM public.studies s
      WHERE s.id::text = (storage.foldername(name))[1]
        AND s.researcher_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Researchers delete assets for own studies" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'study-assets'
    AND EXISTS (
      SELECT 1 FROM public.studies s
      WHERE s.id::text = (storage.foldername(name))[1]
        AND s.researcher_id = (SELECT auth.uid())
    )
  );