"use client";

import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import { OfflineBanner } from "@/components/pwa/offline";
import { Link } from "@/i18n/navigation";
import { APP_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** Simple page frame for non-map pages: logo + back to map + content. */
export function PageShell({
  title,
  children,
  backHref = "/",
}: {
  title?: string;
  children: React.ReactNode;
  backHref?: string;
}) {
  const t = useTranslations("PlaceDetail");
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-4">
      <nav className="flex items-center justify-between gap-2">
        <Link
          href="/"
          aria-label={APP_NAME}
          className="flex min-h-11 items-center"
        >
          <Logo />
        </Link>
        <Link
          href={backHref}
          className={cn(buttonVariants({ variant: "ghost" }), "h-11 px-3")}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t("backToMap")}
        </Link>
      </nav>
      <OfflineBanner />
      <main className="flex flex-col gap-6">
        {title && (
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        )}
        {children}
      </main>
    </div>
  );
}
