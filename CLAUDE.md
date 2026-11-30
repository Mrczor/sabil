# CLAUDE.md — Çalışma kuralları

Bu proje **Sabil** adlı, topluluk tabanlı bir namaz yeri haritasıdır. **Tüm gereksinimler `SPEC.md` dosyasındadır. Her oturumun başında onu oku.**

## Proje sahibi hakkında
- HTML, CSS, Python ve C# biliyor; TypeScript/React/Next.js konusunda yeni. Kısa ve anlaşılır açıklama yap. Yeni bir kavram kullanırsan bir cümleyle ne olduğunu söyle.
- Benimle **Türkçe** konuş. Kod, değişken adları, commit mesajları ve kod yorumları **İngilizce** olsun.

## Nasıl çalışırsın
- `SPEC.md` Bölüm 14'teki **fazları sırayla** uygula. Bir fazı bitirince **dur**, şunları yaz:
  1. Ne yaptığını (kısa madde listesi)
  2. Benim adım adım nasıl test edeceğimi (hangi komut, hangi sayfa, neye bakmalı)
  3. Varsa açık sorular
  Sonra onayımı bekle.
- SPEC ile çelişen veya SPEC'te olmayan bir karar gerekiyorsa önce bana sor. Kararı aldıktan sonra SPEC.md'yi güncelle.
- Bölüm 1.3'teki ilkeleri asla çiğneme: reklam yok, takip/analitik SDK'sı yok, konum sunucuda saklanmaz.

## Teknik kurallar
- Paket yöneticisi: `pnpm`. Yeni bağımlılık eklemeden önce gerekçesini söyle.
- TypeScript `strict`. `any` kullanma.
- Next.js **statik dışa aktarım** (`output: 'export'`) ile çalışır. API rotaları, Server Actions, middleware ve ISR **yasaktır** (SPEC 2.1). Sunucu gerektiren işler Supabase Edge Function veya RPC ile yapılır. Hedef ücretsiz plan: Cloudflare Pages + Supabase Free. Ücretli bir servis gerektiren bir öneri yapacaksan önce bana sor.
- Veritabanı değişiklikleri yalnızca `supabase/migrations/` altında migration ile yapılır. Her tabloda RLS açık olmalı.
- Arayüzde sabit metin yazma. Tüm metinler `messages/{fr,tr,en}.json` dosyalarında olmalı ve üç dil her zaman eksiksiz tutulmalı.
- CSS'te mantıksal özellikler kullan (`ms-*`, `me-*`, `ps-*`, `pe-*`), sol/sağ kullanma.
- Gizli anahtarlar yalnızca `.env.local` dosyasında durur. `SUPABASE_SERVICE_ROLE_KEY` istemci koduna asla girmez.
- Her özellik için test yaz: mantık için Vitest, kullanıcı akışları için Playwright (mobil görünüm dahil).
- Commit'ten önce şunlar geçmeli: `pnpm lint && pnpm typecheck && pnpm test`.

## Komutlar (Faz 0'da oluşturulacak)
- `pnpm dev`: geliştirme sunucusu
- `pnpm test` / `pnpm test:e2e`: testler
- `pnpm lint`, `pnpm typecheck`
- `supabase start` / `supabase db reset`: yerel veritabanı (seed verisiyle)
