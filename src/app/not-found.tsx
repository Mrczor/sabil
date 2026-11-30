import { NotFoundOrPlace } from "@/components/not-found-or-place";
import { routing } from "@/i18n/routing";
import { inter } from "@/lib/fonts";

// Exported as out/404.html. Cloudflare Pages serves it for every unknown URL,
// including /{locale}/place/{id}-{slug} pages added after the last build (SPEC 2.1).
export default function NotFound() {
  return (
    <html
      lang={routing.defaultLocale}
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <NotFoundOrPlace />
      </body>
    </html>
  );
}
