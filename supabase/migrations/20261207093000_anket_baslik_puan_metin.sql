-- Anket sorularına bölüm başlığı ve metinli puanlama tipi.

alter table public.anket_sorulari drop constraint if exists anket_sorulari_tip;

alter table public.anket_sorulari
  add constraint anket_sorulari_tip
  check (tip in ('tek_secim', 'coklu_secim', 'evet_hayir', 'puan', 'puan_metin', 'metin', 'baslik'));
