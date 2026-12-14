ALTER TABLE public.patients
ADD COLUMN IF NOT EXISTS consumes_creatine boolean DEFAULT false;

DROP POLICY IF EXISTS "Patients can update their own record" ON public.patients;
CREATE POLICY "Patients can update their own record" ON public.patients
FOR UPDATE
TO authenticated
USING (
  profile_id IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  )
)
WITH CHECK (
  profile_id IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  )
);