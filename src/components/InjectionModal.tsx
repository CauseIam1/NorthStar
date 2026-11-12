'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────

interface InjectionModalProps {
  open: boolean
  onClose: () => void
  /** Backend consuming the injection. Default keeps the bot-page behavior
   *  (/api/trading-bot/inject-swap, autonomous bot execution); Radar passes
   *  /api/manual/inject-swap → TRADING_WALLET Xaman payload funnel. */
  executionEndpoint?: string
}

/** SIMPLIFIED PORTAL (operator, 2026-10-08): size by hand, in RAW units of
 *  the SELL asset — no XRP-budget mode, no hard band, no sizing chips. The
 *  operator manually sizes each first swap per pair from the live charts;
 *  the ≈ XRP value row is a direct sell→XRP pool quote at the typed size.
 *  The est.-impact row and the 3s hold-to-confirm stay. */

interface WhitelistAsset {
  currency: string
  issuer?: string
  isXrp?: boolean
  injectable?: boolean
  key?: string
}

interface InjectionResult {
  success: boolean
  message: string
  txHash?: string
  status?: string
  /** Xaman funnel fields (/api/manual/inject-swap): created payload uuid, its
   *  deep link, and whether the push notification was delivered. */
  xamanUuid?: string
  signUrl?: string
  pushed?: boolean
}

/** Unpushed Xaman payload from GET /api/manual/pending — surfaced so the
 *  operator can sign it via QR scan instead of the JSON import fallback. */
interface UnpushedPendingPayload {
  label: string
  ageSeconds: number
  qrUrl: string
  signUrl?: string
  extra: number
}

interface EstimateResult {
  rawSpend?: number
  xrpValue?: number | null
  estimatedOutput?: number
  /** Quote-tap wall clock (ms) — shipped with the deploy for the server's
   *  fresh-quote staleness gate (no stale transactions, 2026-10-19). */
  estimatedAt?: number
  safetyStatus?: string
  priceSource?: string
  priceImpactPct?: number | null
}

/** Open-mesh venue inventory from POST /api/radar/route-probe (read-only —
 *  the execution funnel's own venue classification for this pair + size). */
interface VenueProbeResult {
  executable: boolean
  venue: string
  quotedCost?: number | null
  ownPoolChains?: number
  cheapestChainCost?: number | null
  defaultPathAvailable?: boolean
  defaultPathCost?: number | null
  xrpFallbackAvailable?: boolean
  xrpFallbackCost?: number | null
  bridgeSynthesised?: boolean
  bridgeSourceCost?: number | null
  pricingSource?: string
  summary?: string
  error?: string | null
}

interface SplitKey {
  currency: string
  issuer: string
}

/**
 * "CURRENCY|ISSUER" option key → { currency, issuer } (XRP is bare).
 * Issuer-aware keys are what let the operator pick the right meme when
 * multiple tokens share a currency code.
 */
const splitAssetKey = (key: string): SplitKey => {
  const s = key || ''
  const pipe = s.indexOf('|')
  return pipe > 0
    ? { currency: s.slice(0, pipe), issuer: s.slice(pipe + 1) }
    : { currency: s, issuer: '' }
}

// 2026-11-10 (freeze lift, operator ruling): XRP rides BOTH funnels'
// dropdowns — bot (MPT_RPN) and Radar (TRADING_WALLET) — so tag the native
// asset to read unmistakably next to issuer-tagged memes.
const formatAssetOption = (a: WhitelistAsset): string =>
  a.issuer
    ? `${a.currency} · ${a.issuer.slice(0, 6)}…`
    : a.isXrp
      ? `${a.currency} · native`
      : a.currency

/** Compact "Hand · 9f00e0…" / "XRP" label for the pre-flight review rows. */
const assetShortLabel = (key: string): string => {
  const { currency, issuer } = splitAssetKey(key || '')
  if (!currency) return '—'
  return issuer ? `${currency} · ${issuer.slice(0, 6)}…` : currency
}

/** Quote formatter that survives the meme coin magnitude spread — unit
 *  prices reach 1e-12 XRP and raw receives reach 1e12+ tokens. Doubles
 *  carry the math (15–17 sig figs, exponents to 1e-308) with full relative
 *  precision; the DISPLAY is what breaks, and toPrecision(6) flips to
 *  exponential at BOTH ends of the scale: below 1e-6 ("1.23457e-12") and —
 *  the sneaky one — at ≥1e6, where any value needing ≥7 integer digits
 *  renders bare "8.00000e+7" (the 80,000,000-404 pile quoted Nov 1 was
 *  unreadable in Est. receive). Rule: ordinary (<1e6) → precision-6 with
 *  trailing zeros trimmed; tiny → full zero-padded expansion with the
 *  scientific form as a compact aside; big (≥1e6) → comma-grouped plain
 *  decimal (≤2 dp — fmtRawAmount's proven ≥1000 band); huge (≥1e9) →
 *  comma-grouped digits with the scientific form aside. */
const formatQuotedValue = (v: number | null | undefined): string => {
  if (v == null || !Number.isFinite(v)) return '—'
  const abs = Math.abs(v)
  if (abs === 0) return '0'
  if (abs < 1e-6) {
    const sci = v.toExponential(6).replace('e+', 'e')
    const [mant, expStr] = sci.split('e')
    const decs = Math.min(
      22,
      Math.abs(parseInt(expStr, 10)) + (mant.split('.')[1]?.length ?? 0),
    )
    return `${v.toFixed(decs).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')} (${sci})`
  }
  if (abs >= 1e9) {
    const sci = v.toExponential(6).replace('e+', 'e')
    return `${v.toLocaleString('en-US', { maximumFractionDigits: 0 })} (${sci})`
  }
  // ≥1e6 would hit toPrecision's silent exponential flip ("8.00000e+7") —
  // never let the ladder fall through past here. Comma-grouped plain
  // decimal at the same honesty the huge band keeps for integers.
  if (abs >= 1e6) {
    return v.toLocaleString('en-US', { maximumFractionDigits: 2 })
  }
  return v.toPrecision(6).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}

// ── Component ──────────────────────────────────────────────────────────────

export default function InjectionModal({
  open,
  onClose,
  executionEndpoint = '/api/trading-bot/inject-swap',
}: InjectionModalProps) {
  // ── Funnel discriminator (freeze lifted 2026-11-10, operator ruling) ──────
  // The 2026-10-08 meme↔meme discipline — held through the Nov-10 morning
  // gate ("Radar stays meme↔meme until after the first Bot-book meme↔XRP
  // receipt") — is LIFTED now that the receipt is in: the XRP→$TRUMP
  // Bot-book seeding (MPT row XRP-TRUMP, rotation watch armed). XRP is a
  // first-class sell/buy leg on BOTH funnels — bot (MPT_RPN,
  // /api/trading-bot/inject-swap) and Radar Xaman (TRADING_WALLET,
  // /api/manual/inject-swap) — single-leg direct swaps only: XRP is native
  // (no trustline), SendMax + tfPartialPayment never over-pay, the route is
  // pathless or probed-only, and the Xaman signature is the sole executor.
  // The backend has handled XRP legs end-to-end all along (validate-swap,
  // inject-swap raw-spend SendMax, MPT entry math, whitelist gates); the
  // Radar funnel's payload now encodes XRP in the ledger's drops-integer
  // wire form (XamanPayloadBuilder, matching the Nov-6 stage-peak funnel).
  const [inputAsset, setInputAsset] = useState('')
  const [outputAsset, setOutputAsset] = useState('')
  const [amount, setAmount] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<InjectionResult | null>(null)
  const [whitelist, setWhitelist] = useState<WhitelistAsset[]>([])
  const [whitelistLoading, setWhitelistLoading] = useState(true)
  const [estimate, setEstimate] = useState<EstimateResult | null>(null)
  const [estimating, setEstimating] = useState(false)
  const [venueProbe, setVenueProbe] = useState<VenueProbeResult | null>(null)
  const [isHolding, setIsHolding] = useState(false)
  const [holdProgress, setHoldProgress] = useState(0)
  // Xaman scan-QR rescue (push undelivered → sign via QR scan, 2026-10-19).
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [pendingQr, setPendingQr] = useState<UnpushedPendingPayload | null>(null)
  // Copy-address beside the scan-QR (AddressRow pattern, lodestone/panels.tsx):
  // when the phone's camera scan fails, the sign URL goes out via clipboard.
  const [qrSignCopied, setQrSignCopied] = useState(false)

  // ── Hold-to-confirm (3s) — mirrors the MPT Opps reverse-swap hold ─────────
  // A live XRPL TES swap must never fire off a stray click; the operator
  // reviews the pre-flight panel, then physically holds the confirm button.
  const HOLD_DURATION_MS = 3000
  const holdStartRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)

  // ── Fetch whitelist on mount ───────────────────────────────────────────
  useEffect(() => {
    if (!open) return
    // Every launch is a fresh free-form portal — the operator picks both legs.
    setInputAsset('')
    setOutputAsset('')
    setAmount('')
    setResult(null)
    setEstimate(null)
    setEstimating(false)
    setVenueProbe(null)
    setQrUrl(null)
    setPendingQr(null)
    // Any in-progress hold dies with the modal.
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    holdStartRef.current = null
    setIsHolding(false)
    setHoldProgress(0)
    fetchWhitelist()
    // Scan-QR rescue: surface any unpushed Xaman payload waiting in the
    // durable queue (e.g. push notifications not delivered).
    fetchUnpushedPending()
  }, [open])

  const fetchWhitelist = async () => {
    setWhitelistLoading(true)
    try {
      const res = await fetch('/api/radar/assets', {
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const data = await res.json()
        const assets: WhitelistAsset[] = data?.assets ?? []
        // Non-injectable fiat/stablecoins are flagged out by the backend
        // (zero-fiat constitution — pass-through routing nodes only).
        // Operator ruling 2026-11-10, second pass (freeze lift): XRP is a
        // first-class sell/buy leg on BOTH funnels — bot (MPT_RPN) and
        // Radar (TRADING_WALLET). One filter for every funnel.
        setWhitelist(assets.filter((a) => a.injectable !== false))
      }
    } catch {
      // NEVER fall back to placeholder assets — a wrong issuer routes funds
      // to an impersonated token. Leave the list empty; the dropdown shows
      // the backend-unreachable state instead.
      setWhitelist([])
    } finally {
      setWhitelistLoading(false)
    }
  }

  /** QR rescue (2026-10-19): when Xaman push isn't delivered (notification
   *  auth off / subscriber missing), the payload is still open on Xaman and
   *  signable via its scan-QR. The platform API serves the QR PNG at
   *  https://xumm.app/sign/<uuid>_q.png with no auth (create-response
   *  refs.qr_png), so the browser loads it directly — no proxy, no key. */
  const fetchUnpushedPending = async () => {
    setPendingQr(null)
    try {
      const res = await fetch('/api/manual/pending', {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      })
      if (!res.ok) return
      const data = await res.json()
      const unpushed: Array<{
        xamanUuid: string
        signUrl?: string
        pairKey?: string
        sourceAsset?: string
        targetAsset?: string
        amount?: number
        ageSeconds?: number
      }> = (data?.payloads ?? [])
        .filter(
          (p: { pushed?: boolean; xamanUuid?: string }) =>
            p.pushed === false && !!p.xamanUuid,
        )
        .sort(
          (a: { ageSeconds?: number }, b: { ageSeconds?: number }) =>
            (a.ageSeconds ?? 0) - (b.ageSeconds ?? 0),
        )
      if (unpushed.length === 0) return
      const newest = unpushed[0]
      setPendingQr({
        label: newest.pairKey ?? `${newest.sourceAsset ?? ''} → ${newest.targetAsset ?? ''}`,
        ageSeconds: newest.ageSeconds ?? 0,
        qrUrl: `https://xumm.app/sign/${newest.xamanUuid}_q.png`,
        signUrl: newest.signUrl,
        extra: unpushed.length - 1,
      })
    } catch {
      // Proxy unreachable — no banner; the funnel still works normally.
    }
  }

  // ── Amount validity helpers ────────────────────────────────────────────
  const amountVal = parseFloat(amount)
  const amountValid = Number.isFinite(amountVal) && amountVal > 0
  const sellCurrency = inputAsset ? splitAssetKey(inputAsset).currency : ''
  const canQuote =
    !!inputAsset && !!outputAsset && amountValid && inputAsset !== outputAsset

  // ── Copy-address beside the scan-QR ─────────────────────────────────────
  // The QR bitmap is the sign URL rendered (<uuid>_q.png); strip the PNG
  // suffix to hand the phone the actual xumm.app/sign/<uuid> deep link when
  // the camera scan fails. Clipboard pattern mirrors lodestone AddressRow.
  const qrSignAddress = qrUrl ? qrUrl.replace(/_q\.png$/, '') : null
  const copyQrSignAddress = async () => {
    if (!qrSignAddress) return
    try {
      await navigator.clipboard.writeText(qrSignAddress)
      setQrSignCopied(true)
      setTimeout(() => setQrSignCopied(false), 1200)
    } catch {
      // Clipboard denied or unavailable — silent no-op; the QR itself
      // remains the primary sign surface.
    }
  }

  // ── Explicit quote fetch (operator request, 2026-10-07) ────────────────
  // No auto-fire on every keystroke: both legs picked, size entered in raw
  // sell-units, THEN the operator taps "Go fetch a quote" — section ③
  // fills from the returned estimate. Any input change resets check-off ②.
  const quoteAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    // In-flight detection reads quoteAbortRef rather than the `estimating`
    // flag: the flag flips true→false the moment a quote lands, and adding
    // it to the dep array would re-run this cleanup on landing and wipe the
    // fresh quote. The ref holds a live AbortController exactly while a
    // quote is in flight (nulled in fetchQuote's finally), so it is stable
    // across renders and semantically equivalent for this abort-and-reset.
    if (quoteAbortRef.current) {
      quoteAbortRef.current.abort()
      quoteAbortRef.current = null
      setEstimating(false)
    }
    setEstimate(null)
    setVenueProbe(null)
    // Staging motion invalidates the previous cycle's artifacts — a stale
    // injection result or scan-QR must never survive into a new quote.
    setResult(null)
    setQrUrl(null)
  }, [inputAsset, outputAsset, amount])

  const fetchQuote = useCallback(async () => {
    if (!open || !canQuote) return
    const input = splitAssetKey(inputAsset)
    const output = splitAssetKey(outputAsset)
    quoteAbortRef.current?.abort()
    const controller = new AbortController()
    quoteAbortRef.current = controller
    setEstimating(true)
    setEstimate(null)
    // Quote refresh = fresh staging cycle: the previous deploy result and any
    // stale scan-QR / pending banner die here so the sign funnel can only
    // ever surface the payload created from THIS quote.
    setResult(null)
    setQrUrl(null)
    setPendingQr(null)
    try {
      const quote = async (body: Record<string, unknown>) => {
        const res = await fetch('/api/radar/validate-swap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        })
        return res.ok ? await res.json() : null
      }

      // Pair quote AT the operator-chosen size — swapAmount is RAW units of
      // the sell asset (validate-swap has no amountType); estimatedOutput
      // comes back in units of the buy asset.
      const pairQuote = await quote({
        inputCurrency: input.currency,
        inputIssuer: input.issuer,
        outputCurrency: output.currency,
        outputIssuer: output.issuer,
        swapAmount: amountVal,
      })

      // ── Price-impact probe (estimate-only) ─────────────────────────────
      // Quote the SAME pair at 0.1% of the size as a marginal-rate
      // reference — effective-vs-marginal approximates the price impact
      // of the actual size. Both quotes share amountVal's scale, so the
      // rate ratio cancels the units.
      const probeRawSpend = amountVal * 0.001
      let priceImpactPct: number | null = null
      if (Number.isFinite(probeRawSpend) && probeRawSpend > 0) {
        const probeQuote = await quote({
          inputCurrency: input.currency,
          inputIssuer: input.issuer,
          outputCurrency: output.currency,
          outputIssuer: output.issuer,
          swapAmount: probeRawSpend,
        })
        const effRate = Number(pairQuote?.estimatedOutput) / amountVal
        const margRate = Number(probeQuote?.estimatedOutput) / probeRawSpend
        if (effRate > 0 && margRate > 0) {
          const impact = (1 - effRate / margRate) * 100
          // Negative impact would be a pricing glitch (the probe rate can
          // never be worse than the effective rate on one pool).
          if (Number.isFinite(impact) && impact >= 0) priceImpactPct = impact
        }
      }

      // XRP value of the full spend — direct sell→XRP quote at the same
      //    raw size (display only; never gates the quote or the deploy).
      //    2026-11-10 XRP-side legs: when the SELL asset IS XRP the
      //    sell→XRP quote is identity — pin the row to the typed amount
      //    instead of round-tripping an XRP→XRP request the backend
      //    400-refuses ("XRP->XRP is not an executable pair").
      let xrpValue: number | null = null
      if (input.currency.trim().toUpperCase() === 'XRP') {
        xrpValue = amountVal
      } else {
        const xrpQuote = await quote({
          inputCurrency: input.currency,
          inputIssuer: input.issuer,
          outputCurrency: 'XRP',
          outputIssuer: '',
          swapAmount: amountVal,
        })
        if (xrpQuote?.pairExists && Number(xrpQuote?.estimatedOutput) > 0) {
          xrpValue = Number(xrpQuote.estimatedOutput)
        }
      }

      // ── Open-mesh venue probe (Oct 9, 2026) — which venue would execute? ──
      // Read-only classification from the bot's own pathfind (own-pool chains /
      // direct book / XRP bridge): the row tells the operator what the
      // execution pre-flight would pick, and flags a pair that would strand.
      let probe: VenueProbeResult | null = null
      try {
        const probeRes = await fetch('/api/radar/route-probe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inputCurrency: input.currency,
            inputIssuer: input.issuer,
            outputCurrency: output.currency,
            outputIssuer: output.issuer,
            swapAmount: amountVal,
            deliverAmount:
              pairQuote && Number(pairQuote.estimatedOutput) > 0
                ? Number(pairQuote.estimatedOutput)
                : undefined,
          }),
          signal: controller.signal,
        })
        probe = probeRes.ok ? await probeRes.json() : null
      } catch {
        probe = null // aborted or transient — the row renders '—' until re-fetch
      }

      if (controller.signal.aborted) return
      setVenueProbe(probe)
      if (pairQuote) {
        const estOut = Number(pairQuote.estimatedOutput)
        setEstimate({
          rawSpend: amountVal,
          xrpValue,
          estimatedOutput:
            Number.isFinite(estOut) && estOut > 0 ? estOut : undefined,
          estimatedAt: Date.now(),
          priceSource: pairQuote.priceSource as string | undefined,
          safetyStatus: (pairQuote.safetyStatus as string | undefined) ?? 'VALID',
          priceImpactPct,
        })
      } else {
        // Backend unreachable / 400: surface a non-VALID marker so the
        // review panel explains why check-off ② stays dark.
        setEstimate({
          rawSpend: amountVal,
          xrpValue,
          safetyStatus: 'NO_QUOTE',
          priceSource: 'NONE',
        })
      }
    } catch {
      // aborted or transient failure — drop silently; the operator re-fetches
    } finally {
      quoteAbortRef.current = null
      if (!controller.signal.aborted) setEstimating(false)
    }
  }, [open, canQuote, inputAsset, outputAsset, amountVal])

  // ── Submit injection ───────────────────────────────────────────────────
  const handleDeploy = useCallback(async () => {
    if (!inputAsset || !outputAsset || !amount) return

    setSubmitting(true)
    setResult(null)

    try {
      // Issuer-aware compact keys → canonical camelCase for the backend.
      // swapAmount is RAW units of the sell asset (amountType 'raw').
      const input = splitAssetKey(inputAsset)
      const output = splitAssetKey(outputAsset)
      const payload: Record<string, unknown> = {
        inputCurrency: input.currency,
        inputIssuer: input.issuer,
        outputCurrency: output.currency,
        outputIssuer: output.issuer,
        swapAmount: amountVal,
        amountType: 'raw',
        // Bot-mirror inject contract: the fresh quote travels with the deploy
        // — the engine derives the deliver ceiling (est × 2.0) and refuses
        // stale/missing quotes instead of building an un-quoted tx.
        estimatedOutput: estimate?.estimatedOutput,
        estimatedAt: estimate?.estimatedAt,
      }

      const res = await fetch(executionEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
      })

      const data = await res.json()

      if (res.ok && data.success) {
        setResult({
          success: true,
          message: data.message ?? 'Swap executed and registered',
          txHash: data.txHash ?? data.transaction_hash ?? data.ledgerHash,
          xamanUuid: data.xamanUuid,
          signUrl: data.signUrl,
          pushed: data.pushed,
        })
        // Scan-to-sign (silent staging, 2026-10-21): EVERY staged injection
        // created on Xaman renders its scan-QR immediately — push delivery
        // is a bonus channel on the operator's phone, never a gate on the
        // portal QR. The pending banner covers re-opening the portal later.
        if (data.xamanUuid) {
          setQrUrl(`https://xumm.app/sign/${data.xamanUuid}_q.png`)
          setPendingQr(null)
        } else {
          setQrUrl(null)
          // Import-only deploy (no uuid): an older pending row in the bay is
          // unrelated to this deploy and stays honestly rescuable.
        }
        // Signed success SPENDS the staged quote: staging state dies so a
        // follow-up injection must re-fetch a fresh quote (the engine refuses
        // un-quoted deploys — estimatedOutput/estimatedAt travel per-deploy).
        // The result card + fresh scan-QR above stay on screen. Bay cleanup
        // stays backend-owned (sweepExpired TTL / clear-matched) — the modal
        // never duplicates it.
        setEstimate(null)
        setVenueProbe(null)
      } else {
        setResult({
          success: false,
          status: data.status,
          message: data.message ?? data.error ?? 'Injection failed',
        })
      }
    } catch (err: unknown) {
      setResult({
        success: false,
        message: err instanceof Error ? err.message : 'Network error',
      })
    } finally {
      setSubmitting(false)
      // Hold state is spent once the execution lands/aborts.
      setIsHolding(false)
      setHoldProgress(0)
      holdStartRef.current = null
    }
  }, [inputAsset, outputAsset, amount, executionEndpoint, estimate, amountVal])

  // ── Hold-to-confirm logic (3s) ────────────────────────────────────────────
  // The retired Ctrl+Enter shortcut used to bypass review entirely; the swap
  // now requires a deliberate 3s press AFTER the pre-flight review renders.
  const startHold = useCallback(() => {
    if (!inputAsset || !outputAsset || !amount || submitting) return
    if (inputAsset === outputAsset) return
    // Live-quote check-off: the hold never arms without a fetched quote —
    // and an estimate with no positive estimatedOutput (e.g. NO_QUOTE from
    // an unreachable backend) is not a deployable quote (check-off ② dark).
    if (!estimate?.estimatedOutput) return

    setIsHolding(true)
    holdStartRef.current = Date.now()
    setHoldProgress(0)

    const animate = () => {
      if (holdStartRef.current) {
        const elapsed = Date.now() - holdStartRef.current
        const progress = Math.min((elapsed / HOLD_DURATION_MS) * 100, 100)
        setHoldProgress(progress)

        if (progress < 100) {
          rafRef.current = requestAnimationFrame(animate)
        } else {
          // Hold complete — execute the live injection swap
          console.log('[InjectionModal] hold complete — executing injection')
          handleDeploy()
        }
      }
    }

    rafRef.current = requestAnimationFrame(animate)
  }, [inputAsset, outputAsset, amount, submitting, handleDeploy, estimate])

  const cancelHold = useCallback(() => {
    setIsHolding(false)
    setHoldProgress(0)
    holdStartRef.current = null
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [])

  // Every launch resets state above, so no pinned options are ever needed.

  // ── Check-offs gate the hold ────────────────────────────────────────────
  // ① Pair & Amount — both legs picked (meme↔meme or meme↔XRP — XRP rides
  //                    both funnels per the 2026-11-10 freeze lift) + raw units
  // ② Live Quote — the "Go fetch a quote" tap landed a pool quote
  // ③ Position Preview — the review rows carry real numbers (= ②)
  const checkOff1 =
    !!inputAsset && !!outputAsset && inputAsset !== outputAsset && amountValid
  const checkOff2 = !!estimate && !estimating
  const allChecks = checkOff1 && checkOff2

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center
                  bg-black/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {/* ── Glassmorphic Modal Card ──────────────────────────────────────── */}
      <div
        className="w-[480px] max-h-[85vh] overflow-y-auto
                    border border-cyan-900/40 rounded-xl
                    bg-zinc-950/95 backdrop-blur-xl
                    shadow-2xl shadow-cyan-500/10
                    animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3
                      border-b border-zinc-800/60 bg-zinc-900/60"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse
                            shadow-[0_0_8px_rgba(34,211,238,0.6)]" />
            <span className="text-[11px] font-mono text-cyan-400/90 tracking-[0.15em] uppercase">
              Bot Trade Injection Portal
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-300 text-sm
                       px-1.5 py-0.5 rounded hover:bg-zinc-800/50
                       transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* ── ① Pair & Direction ─────────────────────────────────────── */}
          <div className="flex items-center">
            <span className="text-[9px] font-mono tracking-[0.15em] uppercase text-zinc-400">
              <span className={checkOff1 ? 'text-emerald-400' : 'text-zinc-600'}>
                {checkOff1 ? '✓' : '○'}
              </span>{' '}
              ① Pair &amp; Direction
            </span>
          </div>

          {/* ── Input Asset ──────────────────────────────────────────────── */}
          <div>
            <label className="block text-[10px] font-mono text-zinc-500
                              tracking-wider mb-1.5 uppercase">
              Input Asset (Sell)
            </label>
            {whitelistLoading ? (
              <div className="h-9 bg-zinc-900/60 border border-zinc-800/50
                              rounded-lg animate-pulse" />
            ) : (
              <select
                value={inputAsset}
                onChange={(e) => setInputAsset(e.target.value)}
                className="w-full h-9 px-3 bg-zinc-900/80 border border-zinc-700/50
                           rounded-lg text-xs font-mono text-zinc-200
                           focus:outline-none focus:border-cyan-700/70
                           focus:ring-1 focus:ring-cyan-500/30
                           appearance-none cursor-pointer
                           [&>option]:bg-zinc-900 [&>option]:text-zinc-200"
              >
                <option value="" className="text-zinc-600">
                  — Select sell asset —
                </option>
                {whitelist.map((a) => (
                  <option key={a.key ?? a.currency} value={a.key ?? a.currency}>
                    {formatAssetOption(a)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* ── Direction: which asset swaps into which (operator choice) ──
              The ⇅ flip re-swaps the sell/buy sides in one tap — the
              operator reads the charts and picks the BEST injection
              direction; the Pre-Flight Review always mirrors the choice. */}
          <div className="flex items-center justify-between bg-zinc-900/60
                          border border-cyan-900/30 rounded-lg px-3 py-2">
            <span className="text-[9px] font-mono text-zinc-400 tracking-wider">
              SWAPPING{' '}
              <span className="text-amber-400">
                {inputAsset ? assetShortLabel(inputAsset) : '—'}
              </span>
              {' '}INTO{' '}
              <span className="text-cyan-400">
                {outputAsset ? assetShortLabel(outputAsset) : '—'}
              </span>
            </span>
            <button
              onClick={() => {
                const inKey = inputAsset
                setInputAsset(outputAsset)
                setOutputAsset(inKey)
              }}
              disabled={(!inputAsset && !outputAsset) || whitelistLoading}
              className="px-2 py-1 rounded border border-cyan-800/50 text-[9px] font-mono
                         text-cyan-400 bg-cyan-900/20 hover:bg-cyan-900/40
                         hover:border-cyan-600/60 transition-colors
                         disabled:opacity-40 disabled:cursor-not-allowed"
              title="Flip swap direction"
            >
              ⇅ Flip
            </button>
          </div>

          {/* ── Output Asset ────────────────────────────────────────────── */}
          <div>
            <label className="block text-[10px] font-mono text-zinc-500
                              tracking-wider mb-1.5 uppercase">
              Output Asset (Buy)
            </label>
            {whitelistLoading ? (
              <div className="h-9 bg-zinc-900/60 border border-zinc-800/50
                              rounded-lg animate-pulse" />
            ) : (
              <select
                value={outputAsset}
                onChange={(e) => setOutputAsset(e.target.value)}
                className="w-full h-9 px-3 bg-zinc-900/80 border border-zinc-700/50
                           rounded-lg text-xs font-mono text-zinc-200
                           focus:outline-none focus:border-cyan-700/70
                           focus:ring-1 focus:ring-cyan-500/30
                           appearance-none cursor-pointer
                           [&>option]:bg-zinc-900 [&>option]:text-zinc-200"
              >
                <option value="" className="text-zinc-600">
                  — Select buy asset —
                </option>
                {whitelist
                  .filter((a) => (a.key ?? a.currency) !== inputAsset)
                  .map((a) => (
                    <option key={a.key ?? a.currency} value={a.key ?? a.currency}>
                      {formatAssetOption(a)}
                    </option>
                  ))}
              </select>
            )}
          </div>

          {/* ── ② Amount + explicit Quote fetch ─────────────────────────── */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-mono text-zinc-500
                                tracking-wider uppercase">
                Amount (raw units of the sell asset)
              </label>
              <span className="text-[8px] font-mono text-zinc-600">
                sized by hand per pair
              </span>
            </div>
            <div className="relative">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={sellCurrency ? `amount of ${sellCurrency}` : 'pick a sell asset first'}
                step="any"
                min="0"
                className="w-full h-9 px-3 pr-16 bg-zinc-900/80
                           border border-zinc-700/50 rounded-lg
                           text-xs font-mono text-zinc-200
                           placeholder:text-zinc-600
                           focus:outline-none focus:border-cyan-700/70
                           focus:ring-1 focus:ring-cyan-500/30"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2
                               text-[10px] font-mono text-zinc-500">
                {sellCurrency || 'units'}
              </span>
            </div>
            <button
              onClick={fetchQuote}
              disabled={!canQuote || estimating}
              className={`w-full py-2 mt-2 rounded-lg border font-mono text-[10px]
                          uppercase tracking-widest transition-all ${
                            estimating
                              ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                              : 'bg-cyan-900/40 border-cyan-700/50 text-cyan-300 hover:bg-cyan-900/60 hover:border-cyan-500/60'
                          } disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              {estimating ? 'Quoting pool…' : 'Go fetch a quote'}
            </button>
            {estimate && !estimating && (
              <p className="text-[9px] font-mono mt-1.5">
                check-off ②:{' '}
                <span className={estimate.safetyStatus === 'VALID' ? 'text-emerald-400' : 'text-amber-400'}>
                  {estimate.safetyStatus === 'VALID'
                    ? '✓ live pool quote received'
                    : `received — ${estimate.safetyStatus}`}
                </span>
              </p>
            )}
          </div>

          {/* ── Pre-Flight Swap Review ─────────────────────────────────────
               Everything the operator must review is stacked above the
               confirm button: which asset sells to which (issuer-aware),
               how much raw (sell units), its XRP-value, and the estimate-
               only receive amount. Form rows fill instantly from state;
               numeric rows land when the quote returns (or show —). */}
          <div className="p-3 rounded-lg border border-cyan-900/40 bg-cyan-950/20
                          text-[10px] font-mono space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400 tracking-[0.15em] uppercase">
                {estimate && !estimating ? '✓ ' : ''}
                ③ Position Preview
              </span>
              <span className={estimate
                ? (estimate.safetyStatus === 'VALID' ? 'text-emerald-400' : 'text-red-400')
                : 'text-zinc-600'}>
                {estimating
                  ? 'quoting…'
                  : estimate?.safetyStatus ?? 'awaiting inputs'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">From (sell)</span>
              <span className="text-zinc-100">
                {inputAsset ? assetShortLabel(inputAsset) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">To (buy)</span>
              <span className="text-cyan-400">
                {outputAsset ? assetShortLabel(outputAsset) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Spend (raw units)</span>
              <span className="text-zinc-100">
                {amount ? `${amount} ${splitAssetKey(inputAsset).currency}` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">≈ XRP value (pool quote)</span>
              <span className="text-zinc-300">
                {estimate?.xrpValue != null
                  ? `${formatQuotedValue(estimate.xrpValue)} XRP`
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-cyan-900/40 pt-1">
              <span className="text-zinc-500">Est. receive (approx only)</span>
              <span className="text-cyan-400">
                {estimate?.estimatedOutput != null
                  ? formatQuotedValue(estimate.estimatedOutput)
                  : '—'}{' '}
                {outputAsset ? splitAssetKey(outputAsset).currency : ''}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Est. impact (approx)</span>
              <span
                className={
                  estimate?.priceImpactPct != null
                    ? estimate.priceImpactPct <= 3
                      ? 'text-emerald-400'
                      : estimate.priceImpactPct <= 5
                        ? 'text-amber-400'
                        : 'text-red-400'
                    : 'text-zinc-500'
                }
              >
                {estimate?.priceImpactPct != null
                  ? `${estimate.priceImpactPct.toFixed(1)}%`
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Price source</span>
              <span className="text-zinc-400">{estimate?.priceSource ?? '—'}</span>
            </div>
            {/* Open-mesh venue inventory — the funnel's own pick, not a guess */}
            <div className="flex items-center justify-between border-t border-cyan-900/40 pt-1">
              <span className="text-zinc-500">Venue (open mesh)</span>
              <span
                title={venueProbe?.summary ?? undefined}
                className={
                  venueProbe
                    ? venueProbe.executable
                      ? 'text-emerald-400'
                      : 'text-red-400'
                    : 'text-zinc-500'
                }
              >
                {venueProbe
                  ? venueProbe.executable
                    ? `${venueProbe.venue} · ${formatQuotedValue(
                        venueProbe.quotedCost ?? null,
                      )} ${splitAssetKey(inputAsset).currency}`
                    : `${venueProbe.venue ?? 'NONE'} — would skip (no fee)`
                  : estimating
                    ? 'probing…'
                    : '—'}
              </span>
            </div>
          </div>

          {/* Quote not VALID → warn, don't block: the backend re-prices the
              whole route at execution time and refuses/skips safely. */}
          {estimate && estimate.safetyStatus && estimate.safetyStatus !== 'VALID' && (
            <p className="text-[9px] font-mono text-amber-400 leading-relaxed">
              ⚠ Quote is not VALID ({estimate.safetyStatus}) — the bot re-prices
              the route at execution and may refuse or skip; a skip burns no TX
              fee.
            </p>
          )}

          {venueProbe && venueProbe.executable === false && (
            <p className="text-[9px] font-mono text-red-400/90 leading-relaxed">
              ✗ No executable venue on the open mesh at this size — own-pool
              chains, the direct book, and the XRP bridge all failed to price.
              An injection now would skip safely (no TX fee).
            </p>
          )}

          {/* ── Xaman scan-QR rescue (push undelivered → scan to sign) ──────── */}
          {pendingQr && !result?.xamanUuid && (
            <div className="p-3 rounded-lg border border-amber-800/40 bg-amber-950/20 text-[9px] font-mono leading-relaxed">
              <p className="uppercase tracking-widest text-amber-400">
                ✦ Unpushed Xaman payload waiting
                {pendingQr.extra > 0 ? ` (newest of ${pendingQr.extra + 1})` : ''}
              </p>
              <p className="mt-0.5 text-amber-300/90 break-all">{pendingQr.label}</p>
              <p className="text-zinc-500 mt-0.5">
                created {pendingQr.ageSeconds}s ago · quote was fresh at
                creation (5-min gate passed) — sign promptly, execution
                re-prices within the capped SendMax
              </p>
              <button
                onClick={() => setQrUrl(pendingQr.qrUrl)}
                className="mt-2 w-full py-2 rounded-md border border-amber-600/50
                           bg-amber-500/10 text-[10px] text-amber-300 uppercase
                           tracking-widest hover:border-amber-500 transition-all"
              >
                Show scan QR
              </button>
            </div>
          )}

          {/* ── Xaman scan-QR tile ───────────────────────────────────────── */}
          {qrUrl && (
            <div className="p-3 rounded-lg border border-cyan-800/40 bg-cyan-950/20">
              <p className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest text-center">
                Scan with the Xaman app → review → sign
              </p>
              <div className="mx-auto mt-2 w-[170px] p-2 bg-white rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrUrl} alt="Xaman payload scan QR" className="w-full h-auto block" />
              </div>
              <div className="mt-2 flex justify-center">
                <button
                  onClick={copyQrSignAddress}
                  className="px-3 py-1 rounded-md border border-cyan-700/60 bg-cyan-500/10
                             font-mono text-[9px] uppercase tracking-widest text-cyan-300
                             hover:border-cyan-500 transition-colors"
                >
                  {qrSignCopied ? '✓ copied' : 'copy sign address'}
                </button>
              </div>
              <p className="mt-2 text-[9px] font-mono text-zinc-500 text-center leading-relaxed">
                The payload keeps the frozen bot-mirror contract: Amount =
                <br />
                est×2.0 deliver ceiling · SendMax = raw spend · Flags 131072 ·
                <br />
                no Paths. First scan may ask to allow notifications for this
                <br />
                app — allowing it restores push delivery.
              </p>
            </div>
          )}

          {/* ── Result Display ───────────────────────────────────────────── */}
          {result && (
            <div
              className={`p-3 rounded-lg border text-[10px] font-mono ${
                result.success
                  ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-400'
                  : result.status === 'SKIPPED'
                    ? 'bg-amber-950/20 border-amber-800/40 text-amber-400'
                    : result.status === 'QUEUED'
                      ? 'bg-cyan-950/20 border-cyan-800/40 text-cyan-300'
                      : 'bg-red-950/20 border-red-800/40 text-red-400'
              }`}
            >
              <p className="leading-relaxed">
                {result.xamanUuid
                  ? result.pushed === false
                    ? 'Silently staged — payload created on Xaman (push undelivered). Scan the QR below to sign.'
                    : 'Silently staged — payload created on Xaman. Scan the QR below to sign (the app push also arrived).'
                  : result.message}
              </p>
              {result.txHash && (
                <p className="mt-1 text-zinc-500 break-all">
                  TX: <span className="text-zinc-400">{result.txHash}</span>
                </p>
              )}

            </div>
          )}

          {/* ── Hold-to-Confirm Button ─────────────────────────────────────
               The old single-click "Deploy to Engine" (plus its Ctrl+Enter
               instant-execute bypass) fired a live TES swap with no gate.
               Same deliberate pattern as the MPT Opps hold-to-confirm now. */}
          <button
            onMouseDown={startHold}
            onMouseUp={cancelHold}
            onMouseLeave={cancelHold}
            onTouchStart={startHold}
            onTouchEnd={cancelHold}
            disabled={!allChecks || submitting}
            className={`w-full py-3 rounded-lg border-2 font-mono text-[10px]
                        uppercase tracking-widest
                        transition-all duration-200 relative overflow-hidden
                        flex items-center justify-center gap-2 ${isHolding
                          ? holdProgress >= 100
                            ? 'bg-emerald-500 border-emerald-400 text-white shadow-[0_0_12px_rgba(16,185,129,0.6)]'
                            : 'bg-amber-500/20 border-amber-500 text-amber-400'
                          : 'bg-cyan-900/30 border-cyan-700/50 text-cyan-400 hover:border-cyan-600/60 hover:shadow-[0_0_20px_rgba(34,211,238,0.15)]'}`}
          >
            {/* Progress overlay */}
            {isHolding && (
              <div
                className="absolute inset-0 bg-emerald-500 transition-all duration-75"
                style={{ width: `${holdProgress}%` }}
              />
            )}
            {/* Text overlay (always on top) */}
            <span className="relative z-10">
              {submitting
                ? 'Deploying…'
                : isHolding
                  ? holdProgress >= 100
                    ? '✓ Executing…'
                    : `Holding… ${Math.round(holdProgress)}%`
                  : !allChecks
                    ? '✗ checks pending — legs + amount, then fetch a quote'
                    : 'Hold 3s to Confirm Injection'}
            </span>
          </button>
          <p className="text-[7px] font-mono text-zinc-600 text-center leading-relaxed">
            Check-offs green, then hold 3 seconds — live TES swap through the
            bot wallet (execution re-prices the route and may skip safely;
            a skip burns no TX fee)
          </p>
        </div>
      </div>
    </div>
  )
}