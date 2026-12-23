-- Private candidate document storage for CVs, cover letters and supporting files.
-- Each user's objects are isolated in a folder named with their auth user ID.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('candidate-documents','candidate-documents',false,15728640,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain'])
on conflict (id) do update set public=false,file_size_limit=15728640,allowed_mime_types=excluded.allowed_mime_types;

create policy "candidate_documents_upload_own" on storage.objects for insert to authenticated
with check (bucket_id='candidate-documents' and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy "candidate_documents_read_own" on storage.objects for select to authenticated
using (bucket_id='candidate-documents' and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy "candidate_documents_update_own" on storage.objects for update to authenticated
using (bucket_id='candidate-documents' and (storage.foldername(name))[1]=(select auth.uid()::text))
with check (bucket_id='candidate-documents' and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy "candidate_documents_delete_own" on storage.objects for delete to authenticated
using (bucket_id='candidate-documents' and (storage.foldername(name))[1]=(select auth.uid()::text));
