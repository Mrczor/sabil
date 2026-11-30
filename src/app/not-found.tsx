import { routing } from "@/i18n/routing";
import { inter } from "@/lib/fonts";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import tr from "../../messages/tr.json";

const messages = { fr, tr, en } as const;

// Exported as out/404.html. The locale is unknown here, so every language is shown.
export default function NotFound() {
  return (
    <html
      lang={routing.defaultLocale}
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col items-center justify-center gap-6 p-6">
        {routing.locales.map((locale) => (
          <section key={locale} lang={locale} className="text-center">
            <h1 className="text-2xl font-semibold">
              {messages[locale].NotFound.title}
            </h1>
            <a
              className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
              href={`/${locale}`}
            >
              {messages[locale].NotFound.back}
            </a>
          </section>
        ))}
      </body>
    </html>
  );
}
