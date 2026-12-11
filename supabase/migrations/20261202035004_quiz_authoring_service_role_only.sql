-- Keep the privileged answer-key write behind the JWT-verified administrator Edge Function.
DROP FUNCTION IF EXISTS public.admin_create_practice_quiz(jsonb);
CREATE OR REPLACE FUNCTION public.admin_create_practice_quiz(p_payload jsonb, p_actor_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private, auth
AS $function$
DECLARE
  v_user_id uuid := p_actor_id; v_role text;
  v_title text := btrim(coalesce(p_payload->>'title',''));
  v_course_id uuid := (p_payload->>'course_id')::uuid;
  v_status public.content_status := CASE WHEN p_payload->>'status'='published' THEN 'published'::public.content_status ELSE 'draft'::public.content_status END;
  v_quiz_id uuid; v_question_id uuid; v_option_id uuid; v_correct_option_id uuid;
  v_question jsonb; v_option jsonb; v_question_index integer := 0; v_option_index integer;
  v_correct_index integer; v_options jsonb; v_question_count integer;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authenticated administrator identity required.' USING ERRCODE='42501'; END IF;
  SELECT role::text INTO v_role FROM public.profiles WHERE id=v_user_id;
  IF v_role IS NULL OR v_role NOT IN ('executive','admin','super_admin') THEN RAISE EXCEPTION 'Administrator access required.' USING ERRCODE='42501'; END IF;
  IF length(v_title)<3 OR length(v_title)>180 THEN RAISE EXCEPTION 'Quiz title must be 3–180 characters.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.courses WHERE id=v_course_id) THEN RAISE EXCEPTION 'Choose an existing course.'; END IF;
  IF jsonb_typeof(p_payload->'questions') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Questions must be an array.'; END IF;
  v_question_count:=jsonb_array_length(p_payload->'questions');
  IF v_question_count<1 OR v_question_count>100 THEN RAISE EXCEPTION 'Add 1–100 questions.'; END IF;
  INSERT INTO public.practice_quizzes(title,instructions,course_id,status,created_by)
  VALUES(v_title,nullif(btrim(p_payload->>'instructions'),''),v_course_id,v_status,v_user_id) RETURNING id INTO v_quiz_id;
  FOR v_question IN SELECT value FROM jsonb_array_elements(p_payload->'questions') LOOP
    v_question_index:=v_question_index+1;v_options:=v_question->'options';v_correct_index:=(v_question->>'correct_index')::integer;
    IF length(btrim(coalesce(v_question->>'prompt','')))<3 OR jsonb_typeof(v_options) IS DISTINCT FROM 'array' OR jsonb_array_length(v_options)<2 OR jsonb_array_length(v_options)>6 OR v_correct_index<0 OR v_correct_index>=jsonb_array_length(v_options) OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(v_options) AS option_value(value) WHERE length(btrim(value))=0) THEN RAISE EXCEPTION 'Question % needs a prompt, 2–6 non-empty options and a correct answer.',v_question_index; END IF;
    INSERT INTO public.quiz_questions(quiz_id,position,prompt,points) VALUES(v_quiz_id,v_question_index,jsonb_build_object('text',btrim(v_question->>'prompt')),greatest(coalesce(nullif(v_question->>'points','')::numeric,1),0.5)) RETURNING id INTO v_question_id;
    v_option_index:=0;v_correct_option_id:=NULL;
    FOR v_option IN SELECT value FROM jsonb_array_elements(v_options) LOOP
      v_option_index:=v_option_index+1;INSERT INTO public.quiz_options(question_id,position,option_content) VALUES(v_question_id,v_option_index,jsonb_build_object('text',btrim(v_option #>> '{}'))) RETURNING id INTO v_option_id;
      IF v_option_index-1=v_correct_index THEN v_correct_option_id:=v_option_id; END IF;
    END LOOP;
    INSERT INTO private.quiz_answer_keys(question_id,correct_option_id,explanation) VALUES(v_question_id,v_correct_option_id,jsonb_build_object('text',btrim(coalesce(v_question->>'explanation',''))));
  END LOOP;
  RETURN jsonb_build_object('success',true,'quiz_id',v_quiz_id,'question_count',v_question_count,'status',v_status::text);
END;$function$;
REVOKE ALL ON FUNCTION public.admin_create_practice_quiz(jsonb,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_practice_quiz(jsonb,uuid) TO service_role;
