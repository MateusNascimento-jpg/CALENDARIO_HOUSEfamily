-- ====== Bueno's Dias: fotos das pessoas (Supabase Storage) ======
-- Rodar uma vez no SQL Editor, depois do 002_convites.sql.

-- Bucket público para leitura: o avatar carrega a foto pela URL sem login.
-- Os nomes dos arquivos são aleatórios, então ninguém adivinha a URL de uma foto.
-- Limite de 200 KB e só WebP/JPEG: o app comprime para ~50 KB antes de enviar.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 204800, array['image/webp', 'image/jpeg']);

-- Enviar e apagar: só quem é da família (mesma regra da agenda)
create policy "familia envia fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.eh_da_familia());
create policy "familia apaga fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and public.eh_da_familia());
