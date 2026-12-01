import { useContext, useEffect, useState } from "react";
import { DocsContext, Primary, Source, Stories, Unstyled } from "@storybook/addon-docs/blocks";
import { GLOBALS_UPDATED, SET_GLOBALS } from "storybook/internal/core-events";
import { addons } from "storybook/preview-api";
import { DOCS_COPY, type Locale, PROP_DOCS, REF_DOCS, resolveLocale } from "./i18n.ts";

const UNCONTROLLED_CODE = `import { ClothPullRefresh } from "cloth-pull-refresh";

export function FeedList() {
  const handleRefresh = async () => {
    await fetch("/api/feed");
  };

  return (
    <ClothPullRefresh onRefresh={handleRefresh}>
      <div className="feed-items">...</div>
    </ClothPullRefresh>
  );
}`;

const CONTROLLED_CODE = `import { useState } from "react";
import { ClothPullRefresh } from "cloth-pull-refresh";

export function ControlledFeed() {
  const [loading, setLoading] = useState(false);

  const handleRefresh = () => {
    setLoading(true);
    setTimeout(() => setLoading(false), 1500);
  };

  return (
    <ClothPullRefresh
      loading={loading}
      onLoadingChange={setLoading}
      onRefresh={handleRefresh}
    >
      <div className="feed-items">...</div>
    </ClothPullRefresh>
  );
}`;

function readInitialLocale(docsContext: unknown): Locale {
  try {
    const ctx = docsContext as {
      store?: { userGlobals?: { get?: () => Record<string, unknown> } };
    };
    const fromStore = ctx?.store?.userGlobals?.get?.()?.locale;
    if (fromStore) return resolveLocale(fromStore);

    const channel = addons.getChannel();
    const lastUpdated = channel.last(GLOBALS_UPDATED)?.[0] as
      | { globals?: Record<string, unknown> }
      | undefined;
    if (lastUpdated?.globals?.locale) {
      return resolveLocale(lastUpdated.globals.locale);
    }

    const lastSet = channel.last(SET_GLOBALS)?.[0] as
      | { globals?: Record<string, unknown> }
      | undefined;
    if (lastSet?.globals?.locale) {
      return resolveLocale(lastSet.globals.locale);
    }
  } catch {
    // Fallback to default English locale
  }
  return "en";
}

export function BilingualDocsPage() {
  const docsContext = useContext(DocsContext);
  const [locale, setLocale] = useState<Locale>(() => readInitialLocale(docsContext));

  useEffect(() => {
    const channel = addons.getChannel();
    const handleGlobals = (payload: { globals?: Record<string, unknown> }) => {
      if (payload?.globals && "locale" in payload.globals) {
        setLocale(resolveLocale(payload.globals.locale));
      }
    };

    channel.on(GLOBALS_UPDATED, handleGlobals);
    channel.on(SET_GLOBALS, handleGlobals);
    return () => {
      channel.off(GLOBALS_UPDATED, handleGlobals);
      channel.off(SET_GLOBALS, handleGlobals);
    };
  }, []);

  const t = DOCS_COPY[locale];

  return (
    <div style={{ maxWidth: 1020, margin: "0 auto", paddingBottom: 48 }}>
      <Unstyled>
        <div
          style={{
            marginBottom: 20,
            paddingBottom: 16,
            borderBottom: "1px solid #e5e7eb",
          }}
        >
          <h1 style={{ margin: "0 0 8px", fontSize: 32, fontWeight: 700, color: "#111827" }}>
            {t.title}
          </h1>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: "#4b5563", maxWidth: 780 }}>
            {t.subtitle}
          </p>
        </div>

        <section style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#111827", margin: "0 0 10px" }}>
            {t.installHeading}
          </h2>
          <Source language="bash" code="pnpm add cloth-pull-refresh" />
        </section>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
            gap: 18,
            marginBottom: 32,
          }}
        >
          <div
            style={{
              border: "1px solid #e5e7eb",
              borderRadius: 12,
              padding: 16,
              background: "#fafafa",
            }}
          >
            <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 700, color: "#111827" }}>
              {t.uncontrolledHeading}
            </h3>
            <p style={{ margin: "0 0 12px", fontSize: 13.5, lineHeight: 1.5, color: "#4b5563" }}>
              {t.uncontrolledDesc}
            </p>
            <Source language="tsx" code={UNCONTROLLED_CODE} />
          </div>

          <div
            style={{
              border: "1px solid #e5e7eb",
              borderRadius: 12,
              padding: 16,
              background: "#fafafa",
            }}
          >
            <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 700, color: "#111827" }}>
              {t.controlledHeading}
            </h3>
            <p style={{ margin: "0 0 12px", fontSize: 13.5, lineHeight: 1.5, color: "#4b5563" }}>
              {t.controlledDesc}
            </p>
            <Source language="tsx" code={CONTROLLED_CODE} />
          </div>
        </section>

        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#111827", margin: "0 0 12px" }}>
          {t.interactiveHeading}
        </h2>
      </Unstyled>

      <Primary />

      <Unstyled>
        <section style={{ marginTop: 32, marginBottom: 28 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#111827", margin: "0 0 12px" }}>
            {t.apiHeading}
          </h2>
          <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
              <thead>
                <tr
                  style={{
                    background: "#f9fafb",
                    textAlign: "left",
                    borderBottom: "1px solid #e5e7eb",
                  }}
                >
                  <th style={{ padding: "10px 12px", fontWeight: 600 }}>{t.colProp}</th>
                  <th style={{ padding: "10px 12px", fontWeight: 600 }}>{t.colType}</th>
                  <th style={{ padding: "10px 12px", fontWeight: 600 }}>{t.colDefault}</th>
                  <th style={{ padding: "10px 12px", fontWeight: 600 }}>{t.colDesc}</th>
                </tr>
              </thead>
              <tbody>
                {PROP_DOCS.map((row) => (
                  <tr key={row.name} style={{ borderBottom: "1px solid #f3f4f6" }}>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontFamily: "monospace",
                        fontWeight: 600,
                        color: "#111827",
                      }}
                    >
                      {row.name}
                    </td>
                    <td style={{ padding: "10px 12px", fontFamily: "monospace", color: "#6d28d9" }}>
                      {row.type}
                    </td>
                    <td style={{ padding: "10px 12px", fontFamily: "monospace", color: "#4b5563" }}>
                      {row.defaultVal}
                    </td>
                    <td style={{ padding: "10px 12px", color: "#374151", lineHeight: 1.5 }}>
                      {row.description[locale]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "#111827", margin: "0 0 12px" }}>
            {t.refHeading}
          </h2>
          <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 10 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
              <thead>
                <tr
                  style={{
                    background: "#f9fafb",
                    textAlign: "left",
                    borderBottom: "1px solid #e5e7eb",
                  }}
                >
                  <th style={{ padding: "10px 12px", fontWeight: 600 }}>{t.colMethod}</th>
                  <th style={{ padding: "10px 12px", fontWeight: 600 }}>{t.colType}</th>
                  <th style={{ padding: "10px 12px", fontWeight: 600 }}>{t.colDesc}</th>
                </tr>
              </thead>
              <tbody>
                {REF_DOCS.map((row) => (
                  <tr key={row.name} style={{ borderBottom: "1px solid #f3f4f6" }}>
                    <td
                      style={{
                        padding: "10px 12px",
                        fontFamily: "monospace",
                        fontWeight: 600,
                        color: "#111827",
                      }}
                    >
                      {row.name}
                    </td>
                    <td style={{ padding: "10px 12px", fontFamily: "monospace", color: "#6d28d9" }}>
                      {row.type}
                    </td>
                    <td style={{ padding: "10px 12px", color: "#374151", lineHeight: 1.5 }}>
                      {row.description[locale]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p
            style={{
              marginTop: 14,
              padding: "12px 14px",
              borderRadius: 10,
              background: "#f3f4f6",
              fontSize: 13,
              lineHeight: 1.55,
              color: "#374151",
            }}
          >
            {t.riveNote}
          </p>
        </section>

        <h2 style={{ fontSize: 20, fontWeight: 700, color: "#111827", margin: "28px 0 12px" }}>
          {t.storiesHeading}
        </h2>
      </Unstyled>

      <Stories includePrimary={false} title="" />
    </div>
  );
}
