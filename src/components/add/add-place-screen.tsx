"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { HandHeart } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Controller, useForm, type FieldError } from "react-hook-form";
import { CategoryIcon } from "@/components/places/category-icon";
import { PageShell } from "@/components/page-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { useAuth } from "@/lib/auth/auth-provider";
import { clearDraft, loadDraft, saveDraft } from "@/lib/draft-store";
import { reverseGeocode } from "@/lib/geocode";
import {
  CreatePlaceError,
  draftSchema,
  emptyDraft,
  findDuplicates,
  STEP_FIELDS,
  createPlace,
  type CreateErrorKey,
  type PlaceDraft,
} from "@/lib/places/create";
import { placePath } from "@/lib/places/api";
import {
  CAPACITY_TYPES,
  PLACE_CATEGORIES,
  WOMEN_TYPES,
  WUDU_TYPES,
} from "@/lib/places/schema";
import { cn } from "@/lib/utils";
import { HoursEditor } from "./hours-editor";
import { OptionGroup } from "./option-group";

const LocationPicker = dynamic(
  () =>
    import("@/components/map/location-picker").then((m) => m.LocationPicker),
  {
    ssr: false,
    loading: () => <div className="h-[50dvh] min-h-72 rounded-xl bg-muted" />,
  },
);

const DRAFT_KEY = "sabil.add-place-draft";
const STEP_NAMES = ["location", "basics", "facilities", "details"] as const;

interface StoredDraft {
  values: PlaceDraft;
  step: number;
}
type Duplicates = Awaited<ReturnType<typeof findDuplicates>>;

const fieldClass =
  "border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-lg border px-3 text-base outline-none focus-visible:ring-3 aria-invalid:border-destructive";

export function AddPlaceScreen() {
  const t = useTranslations("Auth");
  const tAdd = useTranslations("Add");
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <PageShell title={tAdd("title")}>
        <p className="text-muted-foreground">{t("callbackWorking")}</p>
      </PageShell>
    );
  }
  if (!user) {
    return (
      <PageShell title={tAdd("title")}>
        <p>{t("requiredToAdd")}</p>
        <Link
          href={{ pathname: "/login", query: { next: "/add" } }}
          className={cn(buttonVariants(), "h-11 self-start px-6")}
        >
          {t("title")}
        </Link>
      </PageShell>
    );
  }
  return <AddPlaceWizard />;
}

function AddPlaceWizard() {
  const t = useTranslations("Add");
  const tAuth = useTranslations("Auth");
  const tErr = useTranslations("AddErrors");
  const tCat = useTranslations("Categories");
  const tWudu = useTranslations("Wudu");
  const tWomen = useTranslations("Women");
  const tCap = useTranslations("Capacity");
  const tOpen = useTranslations("Open");
  const tLocale = useTranslations("LocaleSwitcher");
  const locale = useLocale();
  const queryClient = useQueryClient();

  const form = useForm<PlaceDraft>({
    resolver: zodResolver(draftSchema),
    defaultValues: emptyDraft(),
    mode: "onTouched",
  });
  const { register, control, formState, setValue, watch } = form;
  const errors = formState.errors;

  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const [duplicates, setDuplicates] = useState<Duplicates | null>(null);
  const [duplicatesAccepted, setDuplicatesAccepted] = useState(false);
  const [showOtherLanguages, setShowOtherLanguages] = useState(false);
  const [submitError, setSubmitError] = useState<CreateErrorKey | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const addressEdited = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Restore a draft saved in IndexedDB (SPEC 8.5).
  useEffect(() => {
    loadDraft<StoredDraft>(DRAFT_KEY).then((stored) => {
      if (stored) {
        form.reset({ ...emptyDraft(), ...stored.values });
        setStep(Math.min(Math.max(stored.step, 0), STEP_NAMES.length - 1));
        setRestored(true);
        addressEdited.current = stored.values.address !== "";
      }
      setReady(true);
    });
  }, [form]);

  // Save the draft after every change (debounced).
  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () =>
      saveDraft<StoredDraft>(DRAFT_KEY, { values: form.getValues(), step });
    const subscription = watch(() => {
      clearTimeout(timer);
      timer = setTimeout(save, 400);
    });
    save();
    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [ready, step, watch, form]);

  const lng = watch("lng");
  const lat = watch("lat");
  const hoursType = watch("hours_type");

  // Suggest an address for the chosen point (not for the user's own position).
  useEffect(() => {
    if (!ready || step !== 0 || addressEdited.current) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      reverseGeocode({ lng, lat }, locale, controller.signal)
        .then((suggestion) => {
          if (!suggestion || addressEdited.current) return;
          setValue("address", suggestion.address);
          setValue("city", suggestion.city);
          setValue("country_code", suggestion.countryCode);
        })
        .catch(() => {});
    }, 800);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [ready, step, lng, lat, locale, setValue]);

  const goTo = useCallback((next: number) => {
    setStep(next);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => headingRef.current?.focus());
  }, []);

  async function next() {
    const valid = await form.trigger([...STEP_FIELDS[step]]);
    if (!valid) return;
    if (step === 1 && !duplicatesAccepted) {
      const category = form.getValues("category");
      if (category) {
        try {
          const found = await findDuplicates(lat, lng, category);
          if (found.length > 0) {
            setDuplicates(found);
            return;
          }
        } catch {
          // The check is only a hint: continue if it fails.
        }
      }
    }
    goTo(step + 1);
  }

  async function startOver() {
    await clearDraft(DRAFT_KEY);
    form.reset(emptyDraft());
    addressEdited.current = false;
    setRestored(false);
    setDuplicates(null);
    setDuplicatesAccepted(false);
    goTo(0);
  }

  const submit = form.handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const id = await createPlace(values);
      await clearDraft(DRAFT_KEY);
      await queryClient.invalidateQueries({ queryKey: ["places"] });
      setSavedId(id);
    } catch (error) {
      setSubmitError(error instanceof CreatePlaceError ? error.key : "generic");
    }
  });

  /** Validation messages are keys, e.g. "tooLong:500". */
  const message = (error: FieldError | undefined) => {
    if (!error?.message) return undefined;
    const [key, max] = error.message.split(":");
    return t(`validation.${key}` as "validation.nameLength", {
      max: Number(max),
    });
  };

  if (savedId) {
    return (
      <PageShell>
        <div className="flex flex-col items-start gap-4 py-6">
          <HandHeart aria-hidden="true" className="size-12 text-primary" />
          <h1 className="text-2xl font-semibold">{t("thanks.title")}</h1>
          <p>{t("thanks.body")}</p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={{ pathname: "/", query: { place: savedId } }}
              className={cn(buttonVariants(), "h-11 px-4")}
            >
              {t("thanks.viewPlace")}
            </Link>
            <Button
              variant="outline"
              className="h-11 px-4"
              onClick={() => {
                setSavedId(null);
                void startOver();
              }}
            >
              {t("thanks.addAnother")}
            </Button>
          </div>
        </div>
      </PageShell>
    );
  }

  const otherLocales = routing.locales.filter((l) => l !== locale);
  const wuduOptions = WUDU_TYPES.map((v) => ({
    value: v,
    label: v === "unknown" ? t("facilities.unknown") : tWudu(v),
  }));
  const womenOptions = WOMEN_TYPES.map((v) => ({
    value: v,
    label: v === "unknown" ? t("facilities.unknown") : tWomen(v),
  }));
  const capacityOptions = CAPACITY_TYPES.map((v) => ({
    value: v,
    label: v === "unknown" ? t("facilities.unknown") : tCap(v),
  }));

  return (
    <PageShell>
      <form onSubmit={submit} noValidate className="flex flex-col gap-6 pb-24">
        <header className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            {t("stepOf", { current: step + 1, total: STEP_NAMES.length })}
          </p>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${((step + 1) / STEP_NAMES.length) * 100}%` }}
            />
          </div>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight outline-none"
          >
            {t("title")} · {t(`steps.${STEP_NAMES[step]}`)}
          </h1>
          {restored && (
            <p
              role="status"
              className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm"
            >
              {t("draftRestored")}
              <Button
                type="button"
                variant="ghost"
                className="h-9"
                onClick={startOver}
              >
                {t("startOver")}
              </Button>
            </p>
          )}
        </header>

        {step === 0 && (
          <section className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              {t("location.help")}
            </p>
            {ready && (
              <LocationPicker
                value={{ lng, lat }}
                onChange={(point) => {
                  setValue("lng", point.lng);
                  setValue("lat", point.lat);
                }}
                label={t("location.pin")}
                locateLabel={t("location.useMine")}
                autoLocate={!restored}
              />
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="address" className="text-sm font-medium">
                {t("location.address")}
              </label>
              <input
                id="address"
                className={cn(fieldClass, "h-11")}
                aria-invalid={errors.address ? true : undefined}
                aria-describedby="address-hint"
                {...register("address", {
                  onChange: () => (addressEdited.current = true),
                })}
              />
              <p id="address-hint" className="text-xs text-muted-foreground">
                {message(errors.address) ?? t("location.addressHint")}
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="city" className="text-sm font-medium">
                {t("location.city")}
              </label>
              <input
                id="city"
                className={cn(fieldClass, "h-11")}
                {...register("city", {
                  onChange: () => (addressEdited.current = true),
                })}
              />
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="name" className="text-sm font-medium">
                {t("basics.name")}
              </label>
              <input
                id="name"
                className={cn(fieldClass, "h-11")}
                placeholder={t("basics.namePlaceholder")}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "name-error" : undefined}
                {...register("name")}
              />
              {errors.name && (
                <p
                  id="name-error"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {message(errors.name)}
                </p>
              )}
            </div>

            <OptionGroup
              legend={t("basics.category")}
              registration={register("category")}
              error={message(errors.category as FieldError | undefined)}
              options={PLACE_CATEGORIES.map((c) => ({
                value: c,
                label: tCat(c),
                icon: <CategoryIcon category={c} />,
              }))}
            />

            <div className="flex flex-col gap-1">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border p-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  {...register("not_private_home")}
                />
                <span className="font-medium">
                  {t("basics.notPrivateHome")}
                </span>
              </label>
              <p className="text-xs text-muted-foreground">
                {t("basics.notPrivateHomeHint")}
              </p>
              {errors.not_private_home && (
                <p role="alert" className="text-sm text-destructive">
                  {message(errors.not_private_home)}
                </p>
              )}
            </div>

            {duplicates && (
              <div
                role="alertdialog"
                aria-labelledby="dup-title"
                className="flex flex-col gap-3 rounded-xl border border-orange-600/40 bg-orange-600/5 p-4"
              >
                <h2 id="dup-title" className="font-semibold">
                  {t("duplicates.title")}
                </h2>
                <p className="text-sm">{t("duplicates.body")}</p>
                <ul className="flex flex-col gap-1">
                  {duplicates.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="truncate">{d.name}</span>
                      <a
                        href={`/${locale}${placePath(d)}`}
                        target="_blank"
                        rel="noopener"
                        className={cn(
                          buttonVariants({ variant: "outline" }),
                          "h-11 shrink-0 px-3",
                        )}
                      >
                        {t("duplicates.open")}
                      </a>
                    </li>
                  ))}
                </ul>
                <Button
                  type="button"
                  className="h-11"
                  onClick={() => {
                    setDuplicatesAccepted(true);
                    setDuplicates(null);
                    goTo(2);
                  }}
                >
                  {t("duplicates.continue")}
                </Button>
              </div>
            )}
          </section>
        )}

        {step === 2 && (
          <section className="flex flex-col gap-6">
            <OptionGroup
              legend={t("facilities.wudu")}
              registration={register("wudu")}
              options={wuduOptions}
            />
            <OptionGroup
              legend={t("facilities.women")}
              registration={register("women_section")}
              options={womenOptions}
            />
            <OptionGroup
              legend={t("facilities.capacity")}
              registration={register("capacity")}
              options={capacityOptions}
            />
            <OptionGroup
              legend={t("facilities.hours")}
              registration={register("hours_type")}
              columns={1}
              options={[
                { value: "always", label: tOpen("always") },
                { value: "custom", label: t("hours.custom") },
                { value: "unknown", label: t("facilities.unknown") },
              ]}
            />
            {hoursType === "custom" && (
              <Controller
                control={control}
                name="hours"
                render={({ field }) => (
                  <HoursEditor value={field.value} onChange={field.onChange} />
                )}
              />
            )}
            {errors.hours && (
              <p role="alert" className="text-sm text-destructive">
                {message(errors.hours as FieldError)}
              </p>
            )}
          </section>
        )}

        {step === 3 && (
          <section className="flex flex-col gap-5">
            {[locale, ...(showOtherLanguages ? otherLocales : [])].map((l) => {
              const key = `directions.${l}` as const;
              const error = errors.directions?.[l as "fr" | "tr" | "en"];
              return (
                <div key={l} className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`directions-${l}`}
                    className="text-sm font-medium"
                  >
                    {l === locale
                      ? t("details.directions")
                      : t("details.inLanguage", {
                          language: tLocale(`names.${l}`),
                        })}
                  </label>
                  <textarea
                    id={`directions-${l}`}
                    lang={l}
                    rows={3}
                    maxLength={520}
                    placeholder={
                      l === locale
                        ? t("details.directionsPlaceholder")
                        : undefined
                    }
                    className={cn(fieldClass, "py-2")}
                    aria-invalid={error ? true : undefined}
                    {...register(key)}
                  />
                  {error && (
                    <p role="alert" className="text-sm text-destructive">
                      {message(error)}
                    </p>
                  )}
                </div>
              );
            })}
            {!showOtherLanguages && (
              <Button
                type="button"
                variant="ghost"
                className="h-11 self-start"
                onClick={() => setShowOtherLanguages(true)}
              >
                {t("details.otherLanguages")}
              </Button>
            )}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="notes" className="text-sm font-medium">
                {t("details.notes")}
              </label>
              <textarea
                id="notes"
                rows={3}
                maxLength={1020}
                className={cn(fieldClass, "py-2")}
                aria-invalid={errors.notes ? true : undefined}
                {...register("notes")}
              />
              {errors.notes && (
                <p role="alert" className="text-sm text-destructive">
                  {message(errors.notes)}
                </p>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {t("details.photosLater")}
            </p>
            {submitError && (
              <div role="alert" className="flex flex-col gap-2">
                <p className="text-sm text-destructive">{tErr(submitError)}</p>
                {submitError === "not_authenticated" && (
                  <Link
                    href={{ pathname: "/login", query: { next: "/add" } }}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "h-11 self-start px-4",
                    )}
                  >
                    {tAuth("title")}
                  </Link>
                )}
              </div>
            )}
          </section>
        )}

        {/* Main actions in the lower half of the screen (SPEC 13). */}
        <div className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-xl gap-2">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                className="h-12 flex-1"
                onClick={() => goTo(step - 1)}
              >
                {t("back")}
              </Button>
            ) : (
              <Link
                href="/"
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-12 flex-1",
                )}
              >
                {t("cancel")}
              </Link>
            )}
            {step < STEP_NAMES.length - 1 ? (
              // Separate keys: React must not turn this button into the submit button
              // during the click, or the same click would also submit the form.
              <Button
                key="next"
                type="button"
                className="h-12 flex-1"
                onClick={next}
                disabled={duplicates !== null}
              >
                {t("next")}
              </Button>
            ) : (
              <Button
                key="save"
                type="submit"
                className="h-12 flex-1"
                disabled={formState.isSubmitting}
              >
                {formState.isSubmitting ? t("saving") : t("save")}
              </Button>
            )}
          </div>
        </div>
      </form>
    </PageShell>
  );
}
