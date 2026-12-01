import type { CSSProperties } from "react";
import { useCallback, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  ClothPullRefresh,
  type ClothPullRefreshProps,
  type ClothPullRefreshRef,
  type RefreshTelemetry,
} from "../src/index.ts";
import { type Locale, resolveLocale, SHOWCASE_COPY } from "./i18n.ts";
import "./mobile-showcase.css";

interface FoodItem {
  name: string;
  price: number;
  rating: string;
  emoji: string;
}

const FOOD_SETS: FoodItem[][] = [
  [
    { name: "Ichiraku Ramen", price: 15.0, rating: "4.5", emoji: "🍜" },
    { name: "Philadelphia roll", price: 9.5, rating: "4.8", emoji: "🍣" },
    { name: "Salmon sushi", price: 7.0, rating: "5.0", emoji: "🍤" },
    { name: "Miso soup", price: 4.5, rating: "4.3", emoji: "🍲" },
    { name: "Matcha Mochi", price: 6.0, rating: "4.9", emoji: "🍡" },
    { name: "Crispy Tempura", price: 11.5, rating: "4.7", emoji: "🍤" },
  ],
  [
    { name: "Tonkotsu Ramen", price: 14.5, rating: "4.9", emoji: "🍜" },
    { name: "Dragon Roll", price: 11.0, rating: "4.7", emoji: "🍣" },
    { name: "Tuna Nigiri", price: 8.5, rating: "4.8", emoji: "🐟" },
    { name: "Yuzu Udon", price: 12.0, rating: "4.6", emoji: "🥣" },
    { name: "Takoyaki (6pcs)", price: 7.5, rating: "4.8", emoji: "🧆" },
    { name: "Onigiri Set", price: 6.5, rating: "4.5", emoji: "🍙" },
  ],
];

const CATEGORIES = ["🍜 Ramen", "🍣 Sushi", "🍱 Rolls", "🍲 Soup"];

const INITIAL_TELEMETRY: RefreshTelemetry = {
  state: "idle",
  pullProgress: 0,
  isLoading: false,
  contentOffsetY: 0,
  grabProgress: 0,
};

const meta: Meta<typeof ClothPullRefresh> = {
  title: "Components/ClothPullRefresh",
  component: ClothPullRefresh,
  tags: ["autodocs"],
  args: {
    headHeight: 144,
    pullDistance: 128,
    clothOpacity: 1,
    topInset: 0,
    disabled: false,
    renderer: "sequence",
  },
  argTypes: {
    loading: {
      control: "boolean",
      description: "Controlled loading state.",
    },
    disabled: {
      control: "boolean",
    },
    headHeight: {
      control: { type: "range", min: 80, max: 220, step: 4 },
    },
    pullDistance: {
      control: { type: "range", min: 64, max: 220, step: 4 },
    },
    clothOpacity: {
      control: { type: "range", min: 0, max: 1, step: 0.05 },
    },
    topInset: {
      control: { type: "range", min: 0, max: 80, step: 2 },
    },
    renderer: {
      control: "select",
      options: ["sequence", "rive"],
    },
    onRefresh: { control: false },
    onLoadingChange: { control: false },
    onStateChange: { control: false },
    riveOptions: { control: false },
    children: { control: false },
    className: { control: false },
    style: { control: false },
  },
};

export default meta;
type Story = StoryObj<typeof ClothPullRefresh>;

/* -------------------------------------------------------------------------- */
/* 1. MobileShowcase — Faithful React migration of the original demo/         */
/* -------------------------------------------------------------------------- */
function MobileShowcaseDemo({ locale }: { locale: Locale }) {
  const pullRef = useRef<ClothPullRefreshRef | null>(null);
  const [latencyMs, setLatencyMs] = useState(1800);
  const [screenBg, setScreenBg] = useState("#f5f5f5");
  const [clothOpacity, setClothOpacity] = useState(1);
  const [refreshCount, setRefreshCount] = useState(0);
  const [activeCategory, setActiveCategory] = useState(0);
  const [telemetry, setTelemetry] = useState<RefreshTelemetry>(INITIAL_TELEMETRY);

  const t = SHOWCASE_COPY[locale];
  const foodItems = FOOD_SETS[refreshCount % FOOD_SETS.length];

  const handleRefresh = useCallback(async () => {
    await new Promise((resolve) => setTimeout(resolve, latencyMs));
    setRefreshCount((prev) => prev + 1);
  }, [latencyMs]);

  const bgChoices =
    locale === "zh"
      ? [
          { bg: "#f5f5f5", label: "原版浅灰" },
          { bg: "#f7efea", label: "暖米色" },
          { bg: "#ecf2f8", label: "浅冰蓝" },
        ]
      : [
          { bg: "#f5f5f5", label: "Light Gray" },
          { bg: "#f7efea", label: "Warm Cream" },
          { bg: "#ecf2f8", label: "Ice Blue" },
        ];

  return (
    <div className="cpr-showcase-stage">
      <section className="cpr-device-column">
        <div className="cpr-phone-frame" style={{ "--screen-bg": screenBg } as CSSProperties}>
          {/* Fixed iOS Status Bar + Dynamic Island (occludes wrist & top cloth edge) */}
          <header className="cpr-status-bar" aria-hidden="true">
            <span className="cpr-status-time">9:41</span>
            <div className="cpr-dynamic-island">
              <span className="cpr-island-camera" />
            </div>
            <div className="cpr-status-icons">
              <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor">
                <rect x="0" y="7" width="3" height="4" rx="1" />
                <rect x="4.5" y="5" width="3" height="6" rx="1" />
                <rect x="9" y="2.5" width="3" height="8.5" rx="1" />
                <rect x="13.5" y="0" width="3" height="11" rx="1" />
              </svg>
              <svg width="15" height="11" viewBox="0 0 15 11" fill="currentColor">
                <path d="M7.5 8.8a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zm-3.2-2.2a4.6 4.6 0 0 1 6.4 0 .75.75 0 1 1-1.06 1.06 3.1 3.1 0 0 0-4.28 0 .75.75 0 0 1-1.06-1.06zm-2.6-2.6a8.3 8.3 0 0 1 11.6 0 .75.75 0 1 1-1.06 1.06 6.8 6.8 0 0 0-9.48 0A.75.75 0 0 1 1.7 4z" />
              </svg>
              <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
                <rect
                  x="0.75"
                  y="0.75"
                  width="20"
                  height="10.5"
                  rx="3"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeOpacity="0.4"
                />
                <rect x="2.2" y="2.2" width="17" height="7.6" rx="1.6" fill="currentColor" />
                <path d="M22 4.2v3.6a1.4 1.4 0 0 0 0-3.6z" fill="currentColor" fillOpacity="0.45" />
              </svg>
            </div>
          </header>

          {/* Nearest scrollable parent detected automatically by ClothPullRefresh */}
          <div className="cpr-phone-scroll">
            <ClothPullRefresh
              ref={pullRef}
              className="cpr-phone-screen"
              topInset={46}
              pullDistance={128}
              headHeight={144}
              clothOpacity={clothOpacity}
              onRefresh={handleRefresh}
              onStateChange={setTelemetry}
            >
              <div className="cpr-app-scroll-body">
                <div className="cpr-top-header">
                  <button className="cpr-icon-btn" type="button" aria-label="Search">
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    >
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-3.5-3.5" />
                    </svg>
                  </button>
                  <div className="cpr-location-block">
                    <span className="cpr-location-label">{t.locationLabel}</span>
                    <span className="cpr-location-city">New York</span>
                  </div>
                  <div className="cpr-avatar-wrap">
                    <div className="cpr-avatar-circle">TY</div>
                    <span className="cpr-avatar-dot" />
                  </div>
                </div>

                <div className="cpr-section-row">
                  <h2>{t.popularFood}</h2>
                  <span className="cpr-view-all">
                    {refreshCount > 0 ? `${t.updatedPrefix}${refreshCount}` : t.viewAll}
                  </span>
                </div>

                <div className="cpr-category-pills">
                  {CATEGORIES.map((cat, idx) => (
                    <button
                      key={cat}
                      type="button"
                      className={`cpr-pill ${activeCategory === idx ? "active" : ""}`}
                      onClick={() => setActiveCategory(idx)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="cpr-promo-banner">
                  <div className="cpr-promo-art" aria-hidden="true">
                    <div className="cpr-chopstick c1" />
                    <div className="cpr-chopstick c2" />
                    <div className="cpr-sushi-row">
                      <span>🍣</span>
                      <span>🍙</span>
                      <span>🍥</span>
                    </div>
                  </div>
                  <div className="cpr-promo-copy">
                    <div className="cpr-promo-title">Discount 50%</div>
                    <div className="cpr-promo-sub">learn more...</div>
                  </div>
                </div>

                <div className="cpr-food-grid">
                  {foodItems.map((item) => (
                    <article key={item.name} className="cpr-food-card">
                      <div className="cpr-food-card-top">♡</div>
                      <div className="cpr-food-thumb">{item.emoji}</div>
                      <div className="cpr-food-name">{item.name}</div>
                      <div className="cpr-food-meta">
                        <span className="cpr-food-price">$ {item.price.toFixed(2)}</span>
                        <span className="cpr-food-rating">
                          <span>★</span> {item.rating}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </ClothPullRefresh>
          </div>

          <div className="cpr-home-indicator" aria-hidden="true" />
        </div>
      </section>

      <aside className="cpr-control-panel">
        <div className="cpr-panel-header">
          <span className="cpr-badge">{t.badge}</span>
          <h2>{t.heading}</h2>
          <p>{t.desc}</p>
        </div>

        <div className="cpr-action-group">
          <button
            type="button"
            className="cpr-btn-primary"
            onClick={() =>
              void pullRef.current?.simulatePull({ pullDistance: 250, pullDurationMs: 520 })
            }
          >
            {t.btnSimulate}
          </button>
          <button
            type="button"
            className="cpr-btn-secondary"
            onClick={() => void pullRef.current?.triggerRefresh()}
          >
            {t.btnLoading}
          </button>
        </div>

        <div className="cpr-setting-card">
          <div className="cpr-setting-row">
            <label>{t.latencyLabel}</label>
            <div className="cpr-segmented">
              {[600, 1800, 3200].map((ms) => (
                <button
                  key={ms}
                  type="button"
                  className={latencyMs === ms ? "active" : ""}
                  onClick={() => setLatencyMs(ms)}
                >
                  {(ms / 1000).toFixed(1)}s
                </button>
              ))}
            </div>
          </div>

          <div className="cpr-setting-row">
            <label>{t.bgLabel}</label>
            <div className="cpr-segmented">
              {bgChoices.map((choice) => (
                <button
                  key={choice.bg}
                  type="button"
                  className={screenBg === choice.bg ? "active" : ""}
                  onClick={() => setScreenBg(choice.bg)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </div>

          <div className="cpr-setting-row">
            <div className="cpr-slider-label">
              <label htmlFor="cpr-showcase-opacity">{t.opacityLabel}</label>
              <span>{Math.round(clothOpacity * 100)}%</span>
            </div>
            <input
              id="cpr-showcase-opacity"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={clothOpacity}
              onChange={(e) => setClothOpacity(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="cpr-telemetry-card">
          <div className="cpr-telemetry-title">{t.telemetryTitle}</div>
          <div className="cpr-telemetry-grid">
            <div className="cpr-metric">
              <span className="k">state</span>
              <code className="v">{telemetry.state}</code>
            </div>
            <div className="cpr-metric">
              <span className="k">isLoading</span>
              <code className="v">{String(telemetry.isLoading)}</code>
            </div>
            <div className="cpr-metric">
              <span className="k">pullProgress</span>
              <code className="v">{telemetry.pullProgress.toFixed(2)}</code>
            </div>
            <div className="cpr-metric">
              <span className="k">contentOffsetY</span>
              <code className="v">{telemetry.contentOffsetY.toFixed(1)} px</code>
            </div>
            <div className="cpr-metric">
              <span className="k">grabProgress</span>
              <code className="v">{telemetry.grabProgress.toFixed(2)}</code>
            </div>
            <div className="cpr-metric">
              <span className="k">{t.refreshes}</span>
              <code className="v">{refreshCount}</code>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

export const MobileShowcase: Story = {
  parameters: {
    layout: "padded",
    controls: { disable: true },
  },
  render: (_args, context) => <MobileShowcaseDemo locale={resolveLocale(context.globals.locale)} />,
};

/* -------------------------------------------------------------------------- */
/* 2. Playground — Interactive Controls bound to component props              */
/* -------------------------------------------------------------------------- */
function PlaygroundDemo(props: ClothPullRefreshProps & { locale: Locale }) {
  const { locale, ...componentProps } = props;
  const pullRef = useRef<ClothPullRefreshRef | null>(null);
  const [count, setCount] = useState(0);
  const [telemetry, setTelemetry] = useState<RefreshTelemetry>(INITIAL_TELEMETRY);

  const isZh = locale === "zh";

  const handleRefresh = useCallback(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1400));
    setCount((c) => c + 1);
  }, []);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 14,
        padding: 16,
        fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button
          type="button"
          onClick={() => void pullRef.current?.simulatePull()}
          style={{
            border: "none",
            borderRadius: 10,
            padding: "8px 14px",
            background: "#18181b",
            color: "#fff",
            fontWeight: 600,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          {isZh ? "▶ 模拟下拉刷新" : "▶ Simulate Pull"}
        </button>
        <span style={{ fontSize: 12.5, color: "#52525b" }}>
          state: <strong>{telemetry.state}</strong> · refreshes: <strong>{count}</strong>
        </span>
      </div>

      <div
        style={{
          width: 360,
          height: 520,
          borderRadius: 28,
          background: "#f5f5f5",
          border: "1px solid #e4e4e7",
          boxShadow: "0 18px 40px rgba(0,0,0,0.08)",
          overflowY: "auto",
          overflowX: "hidden",
          cursor: "grab",
        }}
      >
        <ClothPullRefresh
          {...componentProps}
          ref={pullRef}
          onRefresh={handleRefresh}
          onStateChange={setTelemetry}
        >
          <div style={{ padding: 18 }}>
            <div
              style={{
                borderRadius: 16,
                background: "#fff",
                padding: 16,
                marginBottom: 12,
                boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>
                {isZh ? "向下拖拽体验 3D 抓布回弹" : "Drag down to test 3D cloth refresh"}
              </div>
              <div style={{ fontSize: 13, color: "#71717a" }}>
                {isZh
                  ? `pullDistance=${componentProps.pullDistance ?? 128}px · headHeight=${componentProps.headHeight ?? 144}px`
                  : `pullDistance=${componentProps.pullDistance ?? 128}px · headHeight=${componentProps.headHeight ?? 144}px`}
              </div>
            </div>

            {Array.from({ length: 6 }, (_, idx) => (
              <div
                key={idx}
                style={{
                  borderRadius: 14,
                  background: "#fff",
                  padding: "14px 16px",
                  marginBottom: 10,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
                }}
              >
                <span style={{ fontWeight: 600, fontSize: 14 }}>
                  {isZh ? `列表项 #${idx + 1}` : `Feed Item #${idx + 1}`}
                </span>
                <span style={{ fontSize: 12, color: "#71717a" }}>
                  {isZh ? `批次 ${count + 1}` : `Batch ${count + 1}`}
                </span>
              </div>
            ))}
          </div>
        </ClothPullRefresh>
      </div>
    </div>
  );
}

export const Playground: Story = {
  render: (args, context) => (
    <PlaygroundDemo {...args} locale={resolveLocale(context.globals.locale)} />
  ),
};

/* -------------------------------------------------------------------------- */
/* 3. ControlledLoading — Controlled loading + onLoadingChange              */
/* -------------------------------------------------------------------------- */
function ControlledLoadingDemo({ locale }: { locale: Locale }) {
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState(0);
  const isZh = locale === "zh";

  const handleRefresh = useCallback(() => {
    setLoading(true);
    setTimeout(() => {
      setCount((c) => c + 1);
      setLoading(false);
    }, 1500);
  }, []);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 14,
        padding: 16,
        fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <button
          type="button"
          onClick={() => setLoading(true)}
          disabled={loading}
          style={{
            border: "none",
            borderRadius: 10,
            padding: "8px 12px",
            background: loading ? "#a1a1aa" : "#18181b",
            color: "#fff",
            fontWeight: 600,
            fontSize: 12.5,
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          {isZh ? "设为 loading = true" : "Set loading = true"}
        </button>
        <button
          type="button"
          onClick={() => {
            setCount((c) => c + 1);
            setLoading(false);
          }}
          disabled={!loading}
          style={{
            border: "1px solid #d4d4d8",
            borderRadius: 10,
            padding: "8px 12px",
            background: "#fff",
            color: loading ? "#18181b" : "#a1a1aa",
            fontWeight: 600,
            fontSize: 12.5,
            cursor: loading ? "pointer" : "not-allowed",
          }}
        >
          {isZh ? "设为 false（触发抓布收起）" : "Set false (Trigger Cloth Grab)"}
        </button>
        <span style={{ fontSize: 12.5, color: "#52525b" }}>
          loading: <strong>{String(loading)}</strong> · count: <strong>{count}</strong>
        </span>
      </div>

      <div
        style={{
          width: 360,
          height: 460,
          borderRadius: 28,
          background: "#f7efea",
          border: "1px solid #e7ddd7",
          overflowY: "auto",
          cursor: "grab",
        }}
      >
        <ClothPullRefresh loading={loading} onLoadingChange={setLoading} onRefresh={handleRefresh}>
          <div style={{ padding: 18 }}>
            <div style={{ borderRadius: 16, background: "#fff", padding: 16, marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>
                {isZh ? "受控模式" : "Controlled Mode"}
              </div>
              <p style={{ margin: 0, fontSize: 13, color: "#71717a", lineHeight: 1.5 }}>
                {isZh
                  ? "下拉松手会自动同步 loading=true 并在 1.5 秒后置为 false；也可通过上方按钮手动控制。"
                  : "Pulling sets loading=true via onLoadingChange and resets after 1.5s, or toggle loading manually above."}
              </p>
            </div>
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                style={{
                  borderRadius: 14,
                  background: "#fff",
                  padding: 14,
                  marginBottom: 10,
                  fontSize: 13.5,
                  fontWeight: 500,
                }}
              >
                {isZh
                  ? `受控数据行 #${n}（第 ${count} 次更新）`
                  : `Controlled Row #${n} (Update #${count})`}
              </div>
            ))}
          </div>
        </ClothPullRefresh>
      </div>
    </div>
  );
}

export const ControlledLoading: Story = {
  render: (_args, context) => (
    <ControlledLoadingDemo locale={resolveLocale(context.globals.locale)} />
  ),
};

/* -------------------------------------------------------------------------- */
/* 4. DisabledAndTopInset — Sticky header occlusion + disabled state          */
/* -------------------------------------------------------------------------- */
function DisabledAndTopInsetDemo({ locale }: { locale: Locale }) {
  const [disabled, setDisabled] = useState(false);
  const [topInset, setTopInset] = useState(56);
  const isZh = locale === "zh";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 14,
        padding: 16,
        fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <label
          style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600 }}
        >
          <input
            type="checkbox"
            checked={disabled}
            onChange={(e) => setDisabled(e.target.checked)}
          />
          {isZh ? "禁用下拉 (disabled)" : "disabled"}
        </label>
        <label
          style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }}
        >
          topInset: {topInset}px
          <input
            type="range"
            min={0}
            max={72}
            step={4}
            value={topInset}
            onChange={(e) => setTopInset(Number(e.target.value))}
          />
        </label>
      </div>

      <div
        style={{
          position: "relative",
          width: 360,
          height: 460,
          borderRadius: 28,
          background: "#ecf2f8",
          border: "1px solid #d5e1ed",
          overflow: "hidden",
        }}
      >
        <header
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 56,
            background: "rgba(255,255,255,0.92)",
            backdropFilter: "blur(10px)",
            borderBottom: "1px solid rgba(0,0,0,0.06)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 700,
            fontSize: 14,
            zIndex: 20,
          }}
        >
          {isZh ? "固定导航栏 (56px 遮挡手腕)" : "Sticky App Bar (56px Wrist Occlusion)"}
        </header>

        <div style={{ position: "absolute", inset: 0, overflowY: "auto", cursor: "grab" }}>
          <ClothPullRefresh
            disabled={disabled}
            topInset={topInset}
            onRefresh={() => new Promise((r) => setTimeout(r, 1200))}
          >
            <div style={{ padding: "72px 18px 20px" }}>
              <div style={{ borderRadius: 16, background: "#fff", padding: 16, marginBottom: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
                  {disabled
                    ? isZh
                      ? "当前已禁用下拉刷新"
                      : "Pull-to-refresh is disabled"
                    : isZh
                      ? "从导航栏下方开始露手"
                      : "Hand emerges from beneath the sticky bar"}
                </div>
                <div style={{ fontSize: 12.5, color: "#64748b" }}>
                  {isZh
                    ? "调整 topInset 可适配状态栏、灵动岛或吸顶 Header。"
                    : "Adjust topInset to align beneath status bars or sticky headers."}
                </div>
              </div>
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  style={{
                    borderRadius: 14,
                    background: "#fff",
                    padding: 14,
                    marginBottom: 10,
                    fontSize: 13.5,
                  }}
                >
                  {isZh ? `内容卡片 #${i}` : `Content Card #${i}`}
                </div>
              ))}
            </div>
          </ClothPullRefresh>
        </div>
      </div>
    </div>
  );
}

export const DisabledAndTopInset: Story = {
  render: (_args, context) => (
    <DisabledAndTopInsetDemo locale={resolveLocale(context.globals.locale)} />
  ),
};

/* -------------------------------------------------------------------------- */
/* 5. CustomClothOpacity — Background tint & cloth shadow intensity tuning    */
/* -------------------------------------------------------------------------- */
function CustomClothOpacityDemo({ locale }: { locale: Locale }) {
  const pullRef = useRef<ClothPullRefreshRef | null>(null);
  const [bg, setBg] = useState("#f7efea");
  const [opacity, setOpacity] = useState(0.75);
  const isZh = locale === "zh";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 14,
        padding: 16,
        fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        {["#f5f5f5", "#f7efea", "#ecf2f8", "#f2f6ee"].map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => setBg(color)}
            style={{
              width: 26,
              height: 26,
              borderRadius: "50%",
              border: bg === color ? "2px solid #18181b" : "1px solid #d4d4d8",
              background: color,
              cursor: "pointer",
            }}
            aria-label={`Select background ${color}`}
          />
        ))}
        {[0, 0.5, 1].map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => setOpacity(val)}
            style={{
              border: "1px solid #d4d4d8",
              borderRadius: 8,
              padding: "5px 10px",
              background: opacity === val ? "#18181b" : "#fff",
              color: opacity === val ? "#fff" : "#18181b",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {Math.round(val * 100)}%
          </button>
        ))}
        <button
          type="button"
          onClick={() => void pullRef.current?.simulatePull()}
          style={{
            border: "none",
            borderRadius: 8,
            padding: "6px 12px",
            background: "#18181b",
            color: "#fff",
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {isZh ? "▶ 测试褶皱融合" : "▶ Preview Blend"}
        </button>
      </div>

      <div
        style={{
          width: 360,
          height: 440,
          borderRadius: 28,
          background: bg,
          border: "1px solid rgba(0,0,0,0.08)",
          overflowY: "auto",
          transition: "background-color 200ms ease",
          cursor: "grab",
        }}
      >
        <ClothPullRefresh
          ref={pullRef}
          clothOpacity={opacity}
          onRefresh={() => new Promise((r) => setTimeout(r, 1100))}
        >
          <div style={{ padding: 20 }}>
            <div style={{ borderRadius: 16, background: "#fff", padding: 16, marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 4 }}>
                clothOpacity = {opacity}
              </div>
              <div style={{ fontSize: 12.5, color: "#71717a" }}>
                {isZh
                  ? "灰阶褶皱图层会动态转换为透明通道阴影，自动适应不同页面底色。"
                  : "Grayscale cloth folds convert to alpha shadows with feathered edges to blend over any backdrop tint."}
              </div>
            </div>
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                style={{
                  borderRadius: 14,
                  background: "rgba(255,255,255,0.88)",
                  padding: 14,
                  marginBottom: 10,
                  fontSize: 13,
                }}
              >
                {isZh ? `透明混合卡片 #${i}` : `Blended Surface Card #${i}`}
              </div>
            ))}
          </div>
        </ClothPullRefresh>
      </div>
    </div>
  );
}

export const CustomClothOpacity: Story = {
  render: (_args, context) => (
    <CustomClothOpacityDemo locale={resolveLocale(context.globals.locale)} />
  ),
};

/* -------------------------------------------------------------------------- */
/* 6. PageScroll — Outer/window scroll-top detection                          */
/* -------------------------------------------------------------------------- */
function PageScrollDemo({ locale }: { locale: Locale }) {
  const [count, setCount] = useState(0);
  const isZh = locale === "zh";

  return (
    <div style={{ background: "#f5f5f5", minHeight: "100vh" }}>
      <ClothPullRefresh
        onRefresh={async () => {
          await new Promise((r) => setTimeout(r, 1200));
          setCount((c) => c + 1);
        }}
      >
        <div
          style={{
            maxWidth: 520,
            margin: "0 auto",
            padding: "24px 16px 48px",
            fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
          }}
        >
          <div style={{ borderRadius: 18, background: "#fff", padding: 18, marginBottom: 14 }}>
            <h3 style={{ margin: "0 0 6px", fontSize: 18 }}>
              {isZh ? "整页滚动模式 (Window / Outer Scroll)" : "Page Scroll Mode (No Fixed Height)"}
            </h3>
            <p style={{ margin: 0, fontSize: 13.5, color: "#52525b", lineHeight: 1.5 }}>
              {isZh
                ? `无需给 ClothPullRefresh 设置固定高度，组件会自动检测最近可滚动父级或 window 是否回到顶部。刷新次数：${count}`
                : `No fixed-height container needed: ClothPullRefresh automatically tracks the nearest scrollable ancestor or window scrollTop. Refreshes: ${count}`}
            </p>
          </div>
          {Array.from({ length: 12 }, (_, idx) => (
            <div
              key={idx}
              style={{
                borderRadius: 14,
                background: "#fff",
                padding: "14px 16px",
                marginBottom: 10,
                boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
              }}
            >
              {isZh ? `页面长列表项 #${idx + 1}` : `Page Feed Article #${idx + 1}`}
            </div>
          ))}
        </div>
      </ClothPullRefresh>
    </div>
  );
}

export const PageScroll: Story = {
  parameters: {
    layout: "fullscreen",
  },
  render: (_args, context) => <PageScrollDemo locale={resolveLocale(context.globals.locale)} />,
};
