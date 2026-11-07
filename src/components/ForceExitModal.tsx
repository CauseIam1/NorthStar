'use client'

import { useState, useEffect, useCallback } from 'react'

interface ForceExitModalProps {
  open: boolean
  onClose: () => void
  pairKey?: string
  pnl?: number
}

interface ForceExitResult {
  success: boolean
  message: string
  transactionHash?: string
  pairKey?: string
  pnlCaptured?: number
}

export default function ForceExitModal({ open, onClose, pairKey, pnl }: ForceExitModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<ForceExitResult | null>(null)
  const [confirmationText, setConfirmationText] = useState('')

  useEffect(() => {
    if (!open) {
      setResult(null)
      setConfirmationText('')
      setSubmitting(false)
    }
  }, [open])

  const handleForceExit = useCallback(async () => {
    if (!pairKey || confirmationText.toUpperCase() !== 'FORCE EXIT') return
    setSubmitting(true)
    setResult(null)
    try {
      const res = await fetch('/api/mpt/force-exit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pairKey }),
        signal: AbortSignal.timeout(30000),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setResult({
          success: true,
          message: data.data?.message || 'Force exit executed successfully',
          transactionHash: data.data?.transactionHash,
          pairKey: data.data?.pairKey,
          pnlCaptured: data.data?.pnlCaptured,
        })
      } else {
        setResult({ success: false, message: data.error || data.message || 'Force exit failed' })
      }
    } catch (error: any) {
      setResult({ success: false, message: error.message || 'Network error' })
    } finally {
      setSubmitting(false)
    }
  }, [pairKey, confirmationText])

  const pnlClass = pnl !== undefined && pnl >= 0 ? 'text-emerald-400' : 'text-red-400'
  const resultBoxClass = result?.success ? 'bg-emerald-950/30 border-emerald-800/50' : 'bg-red-950/30 border-red-800/50'
  const resultTextClass = result?.success ? 'text-emerald-400' : 'text-red-400'

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="bg-zinc-900 border border-zinc-700 rounded-lg p-6 max-w-md w-full shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-mono font-bold text-red-400 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
            FORCE EXIT POSITION
          </h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-100 text-xl font-mono">x</button>
        </div>
        {pairKey && (
          <div className="bg-zinc-950/50 border border-zinc-800 rounded p-3 mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-zinc-500">Position</span>
              <span className="text-sm font-mono font-bold text-cyan-400">{pairKey}</span>
            </div>
            {pnl !== undefined && (
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-zinc-500">Current PnL</span>
                <span className={"text-sm font-mono font-bold " + pnlClass}>
                  {pnl >= 0 ? '+' : ''}{(pnl * 100).toFixed(2)}%
                </span>
              </div>
            )}
          </div>
        )}
        <div className="bg-red-950/30 border border-red-800/50 rounded p-3 mb-4">
          <p className="text-xs font-mono text-red-300">
            WARNING: This will immediately execute a reverse swap, bypassing the trailing-stop mechanism. Only use for stagnant high-profit positions.
          </p>
        </div>
        {!result && (
          <div className="mb-4">
            <label className="block text-xs font-mono text-zinc-400 mb-2">Type FORCE EXIT to confirm:</label>
            <input type="text" value={confirmationText} onChange={(e) => setConfirmationText(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm font-mono text-zinc-100 focus:outline-none focus:border-red-500"
              placeholder="FORCE EXIT" disabled={submitting} />
          </div>
        )}
        {result && (
          <div className={"mb-4 p-3 rounded border " + resultBoxClass}>
            <p className={"text-sm font-mono mb-2 " + resultTextClass}>
              {result.success ? 'SUCCESS' : 'FAILED'}
            </p>
            <p className="text-xs font-mono text-zinc-300 mb-2">{result.message}</p>
            {result.transactionHash && (<p className="text-[11px] font-mono text-zinc-500 break-all">Hash: {result.transactionHash}</p>)}
            {result.pnlCaptured !== undefined && (<p className="text-xs font-mono text-emerald-400">PnL Captured: {(result.pnlCaptured * 100).toFixed(2)}%</p>)}
          </div>
        )}
        <div className="flex gap-2">
          {!result ? (<>
            <button onClick={onClose} disabled={submitting} className="flex-1 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded text-sm font-mono disabled:opacity-50">Cancel</button>
            <button onClick={handleForceExit} disabled={submitting || confirmationText.toUpperCase() !== 'FORCE EXIT'}
              className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded text-sm font-mono disabled:opacity-50 disabled:cursor-not-allowed">
              {submitting ? 'EXECUTING...' : 'FORCE EXIT'}
            </button>
          </>) : (<button onClick={onClose} className="flex-1 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded text-sm font-mono">Close</button>)}
        </div>
      </div>
    </div>
  )
}
