import { GOOGLE_LISTING_URL, GOOGLE_REVIEWS } from "@/data/googleReviews";

export function GoogleReviews() {
  const n = GOOGLE_REVIEWS.length;
  return (
    <section
      aria-labelledby="google-reviews-heading"
      className="mx-auto max-w-[var(--container-max)] px-6 py-12 text-center"
    >
      <h2
        id="google-reviews-heading"
        className="text-2xl font-bold md:text-3xl"
        style={{ fontFamily: "var(--font-display)" }}
      >
        On Google
      </h2>
      {n > 0 && (
        <>
          <p className="mt-3 text-sm text-[var(--color-text-muted)]">
            {n} Google review{n === 1 ? "" : "s"}
          </p>
          <div className="mt-8 grid grid-cols-1 gap-6 text-left md:grid-cols-2">
            {GOOGLE_REVIEWS.map((r, i) => (
              <figure
                key={`${r.author}-${i}`}
                className="rounded-lg border border-[var(--color-border)] p-6"
              >
                <blockquote>{r.text}</blockquote>
                <figcaption className="mt-4 text-sm text-[var(--color-text-muted)]">
                  {r.author}
                  {r.date ? `, ${r.date}` : ""}
                  {" · "}
                  <a
                    href={GOOGLE_LISTING_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center underline"
                  >
                    via Google
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>
        </>
      )}
      <a
        href={GOOGLE_LISTING_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-8 inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--color-border)] px-6 font-semibold underline-offset-4 hover:underline"
      >
        Leave a Google review
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </section>
  );
}
