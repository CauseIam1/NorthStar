import { NextRequest, NextResponse } from 'next/server'

const BACKEND_URL = 'http://trading-bot:8080'

/**
 * Splits an asset identifier into its currency + issuer parts.
 * Accepts "CURRENCY|ISSUER" (InjectionModal), bare "CURRENCY" (XRP), and the
 * legacy "CURRENCY:ISSUER" colon form defensively.
 */
function splitAsset(asset: unknown): { currency: string; issuer: string } {
  const s = String(asset ?? '').trim()
  const pipe = s.indexOf('|')
  if (pipe > 0) {
    return { currency: s.slice(0, pipe).trim(), issuer: s.slice(pipe + 1).trim() }
  }
  const colon = s.indexOf(':')
  if (colon > 0) {
    return { currency: s.slice(0, colon).trim(), issuer: s.slice(colon + 1).trim() }
  }
  return { currency: s, issuer: '' }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Normalize to canonical camelCase and forward AS-IS to the backend.
    // It accepts both its native keys (inputCurrency/…/swapAmount) and the
    // modal's compact asset form; no snake_case translation here — the old
    // input_asset/swap_amount transform was a guaranteed 400.
    const input = splitAsset(body.inputCurrency ?? body.inputAsset)
    const output = splitAsset(body.outputCurrency ?? body.outputAsset)
    // Dedicated issuer fields ALWAYS win when present: the simplified portal
    // (Oct 8) and the MPT reverse-swap send issuers as separate fields, not
    // pipes inside the currency string — re-splitting the bare currency
    // silently produced empty issuers, the oracle returns 0 on a blank
    // issuer (AmmPriceOracle.getTokenXrpPrice), and the backend refused with
    // a misleading "No active AMM pool found" 400 even though the pool
    // exists (verified live: SGB/LGX 52,242 SGB / 70,878 LGX @ 0.05%).
    // splitAsset stays for legacy compact "CUR|ISSUER" / "CUR:ISSUER" keys.
    const explicitInputIssuer =
      typeof body.inputIssuer === 'string' ? body.inputIssuer.trim() : ''
    const explicitOutputIssuer =
      typeof body.outputIssuer === 'string' ? body.outputIssuer.trim() : ''
    if (explicitInputIssuer) input.issuer = explicitInputIssuer
    if (explicitOutputIssuer) output.issuer = explicitOutputIssuer
    const swapAmount = Number(body.swapAmount ?? body.amount ?? 0)

    if (!input.currency || !output.currency || !Number.isFinite(swapAmount) || swapAmount <= 0) {
      return NextResponse.json(
        { error: 'Missing required fields: inputCurrency/inputAsset, outputCurrency/outputAsset, swapAmount/amount' },
        { status: 400 }
      )
    }

    const payload = {
      inputCurrency: input.currency,
      inputIssuer: input.issuer,
      outputCurrency: output.currency,
      outputIssuer: output.issuer,
      swapAmount,
      amountType: body.amountType === 'xrp' ? 'xrp' : 'raw',
      customVariance: body.customVariance ?? 0.0,
      targetThreshold: body.targetThreshold ?? 0.0,
    }

    const res = await fetch(`${BACKEND_URL}/api/trading-bot/inject-swap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(60000),
    })

    if (!res.ok) {
      const errorText = await res.text()
      return NextResponse.json(
        { error: `Backend rejected: ${res.status} — ${errorText}` },
        { status: res.status }
      )
    }

    const result = await res.json()
    return NextResponse.json(result)
  } catch (error) {
    console.error('Inject swap proxy error:', error)
    return NextResponse.json(
      { error: 'Failed to forward inject-swap to backend' },
      { status: 502 }
    )
  }
}