export const dynamic = 'force-dynamic'; // Next 14 pins GET route handlers in the persistent .next cache — engine-truth proxies must re-fetch per request (2026-10-31 sync fix)
export const fetchCache = 'force-no-store'; // hard-ban the upstream fetch cache too — dashboard always renders engine truth
import { NextRequest } from "next/server";
import { Pool } from "pg";

/* ─────────────────────────────────────────────
   Whitelist assets — XRP-normalized only
   ───────────────────────────────────────────── */

interface WhitelistAsset {
  currency: string;
  issuer: string;
  label: string;
}

const WHITELIST: WhitelistAsset[] = [
  { currency: "$TRUMP", issuer: "r3iM2Ffe9Krgn6n3qhHj2oe8kiJMKB63s7", label: "TRUMP" },
  { currency: "MELANIA", issuer: "rsqo1sPRFE2uXgAWWzoXiD35ZwRmHv78dC", label: "MELANIA" },
  { currency: "404", issuer: "raHJ4Jz9PYk356wWaDMYw79B17iWtfsSMi", label: "404" },
  { currency: "X", issuer: "ruxT12tH2mrccHFDjnjqWyGfAxYxYMHLA", label: "X" },
  { currency: "BEAR", issuer: "rBEARGUAsyu7tUw53rufQzFdWmJHpJEqFW", label: "BEAR" },
  { currency: "ATM", issuer: "raDZ4t8WPXkmDfJWMLBcNZmmSHmBC523NZ", label: "ATM" },
  { currency: "BARRONTRUMP", issuer: "rLQjAd5o5XrzLTW1SxHDLL9pwLTyti159E", label: "BARRON" },
  { currency: "LEDGERGUY", issuer: "rEUo2P65TfnhksXuietsjxUFCyYiiK83F5", label: "LEDGERGUY" },
  { currency: "Hand", issuer: "rssZy6J98oa9iYatGx5CcoTJPCnWTvL5Bg", label: "HAND" },
  { currency: "LedgerGirl", issuer: "r4h8BcTV9WkLWd1PqeHEhwPfHdBm7DinJ4", label: "LEDGERGIRL" },
  { currency: "XAH", issuer: "rswh1fvyLqHizBS2awu1vs6QcmwTBd9qiv", label: "XAH" },
  { currency: "SGB", issuer: "rctArjqVvTHihekzDeecKo6mkTYTUSBNc", label: "SGB" },
  { currency: "FLR", issuer: "rcxJwVnftZzXqyH9YheB8TgeiZUhNo1Eu", label: "FLR" },
];

/* ─────────────────────────────────────────────
   QuestDB connection pool
   ───────────────────────────────────────────── */

const pool = new Pool({
  host: process.env.QUESTDB_HOST ?? "questdb",
  port: Number(process.env.QUESTDB_PORT ?? 8812),
  database: process.env.QUESTDB_DB ?? "qdb",
  user: process.env.QUESTDB_USER ?? "admin",
  password: process.env.QUESTDB_PASSWORD ?? "quest",
});

/* ─────────────────────────────────────────────
   Types
   ───────────────────────────────────────────── */

interface RatioPoint {
  time: number;   // epoch ms
  value: number;  // XRP-normalized ratio
}

interface AssetRatioStream {
  pair: string;
  base: string;
  quote: string;
  history: RatioPoint[];
}

/* ─────────────────────────────────────────────
   Query: rolling 24h of XRP-priced trades
   We pull from the `trades` table which stores
   every AMM swap with base/quote amounts.
   ───────────────────────────────────────────── */

async function fetch24hRatios(): Promise<AssetRatioStream[]> {
  const client = await pool.connect();
  try {
    const streams: AssetRatioStream[] = [];

    for (const asset of WHITELIST) {
      // Build a query that fetches the XRP-normalized rate for this asset
      // over the last 24 hours, sampled at ~5-minute intervals.
      // The trades table has columns:
      //   ts (timestamp), base_currency, base_issuer, quote_currency, quote_issuer,
      //   base_amount, quote_amount
      //
      // We look for trades where either:
      //   (base = asset AND quote = XRP) → rate = base_amount / quote_amount
      //   (base = XRP AND quote = asset) → rate = quote_amount / base_amount
      //
      // We bucket into 5-minute windows and take the VWAP (volume-weighted avg price).

      const query = `
        WITH raw AS (
          SELECT
            ts,
            CASE
              WHEN base_currency = $1 AND base_issuer = $2 AND quote_currency = 'XRP' AND quote_issuer = ''
                THEN base_amount / NULLIF(quote_amount, 0)
              WHEN base_currency = 'XRP' AND base_issuer = '' AND quote_currency = $1 AND quote_issuer = $2
                THEN quote_amount / NULLIF(base_amount, 0)
              ELSE NULL
            END AS xrp_rate,
            CASE
              WHEN base_currency = $1 AND base_issuer = $2 THEN base_amount
              WHEN quote_currency = $1 AND quote_issuer = $2 THEN quote_amount
              ELSE 0
            END AS asset_volume
          FROM trades
          WHERE ts >= dateadd('h', -24, now())
            AND (
              (base_currency = $1 AND base_issuer = $2 AND quote_currency = 'XRP' AND quote_issuer = '')
              OR
              (base_currency = 'XRP' AND base_issuer = '' AND quote_currency = $1 AND quote_issuer = $2)
            )
        ),
        bucketed AS (
          SELECT
            timestamp_floor('m', 5, ts) AS bucket_ts,
            SUM(xrp_rate * asset_volume) / NULLIF(SUM(asset_volume), 0) AS vwap,
            SUM(asset_volume) AS total_volume
          FROM raw
          WHERE xrp_rate IS NOT NULL AND xrp_rate > 0
          GROUP BY bucket_ts
          ORDER BY bucket_ts ASC
        )
        SELECT
          bucket_ts,
          vwap,
          total_volume
        FROM bucketed
        WHERE total_volume > 0
        ORDER BY bucket_ts ASC
      `;

      const result = await client.query(query, [asset.currency, asset.issuer]);

      const history: RatioPoint[] = result.rows.map((row) => ({
        time: new Date(row.bucket_ts).getTime(),
        value: Number(row.vwap),
      }));

      streams.push({
        pair: `${asset.currency}/XRP`,
        base: asset.currency,
        quote: "XRP",
        history,
      });
    }

    return streams;
  } finally {
    client.release();
  }
}

/* ─────────────────────────────────────────────
   SSE streaming handler
   ───────────────────────────────────────────── */

export async function GET(_req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      // Send initial data immediately
      try {
        const initial = await fetch24hRatios();
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "ratios", data: initial })}\n\n`
          )
        );
      } catch (err) {
        console.error("[pi/whitelist-ratios] initial fetch failed:", err);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "error", message: "QuestDB unreachable" })}\n\n`
          )
        );
      }

      // Refresh every 30 seconds
      const interval = setInterval(async () => {
        try {
          const data = await fetch24hRatios();
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "ratios", data })}\n\n`
            )
          );
        } catch (err) {
          console.error("[pi/whitelist-ratios] refresh failed:", err);
          // Send keepalive comment so SSE doesn't timeout
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        }
      }, 30_000);

      // Cleanup on abort
      _req.signal.addEventListener("abort", () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}