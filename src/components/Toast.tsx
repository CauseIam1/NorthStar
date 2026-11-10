'use client'

import { useEffect } from 'react'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastMessage {
  id: string
  type: ToastType
  message: string
}

export interface ToastProps {
  toast: ToastMessage
  onDismiss: (id: string) => void
}

export default function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id)
    }, 4000)

    return () => clearTimeout(timer)
  }, [toast.id, onDismiss])

  const bgColor = {
    success: 'bg-emerald-900/90 border-emerald-500/50 text-emerald-400',
    error: 'bg-red-900/90 border-red-500/50 text-red-400',
    info: 'bg-blue-900/90 border-blue-500/50 text-blue-400',
  }[toast.type]

  const icon = {
    success: '✓',
    error: '✗',
    info: 'ℹ',
  }[toast.type]

  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 rounded border shadow-lg backdrop-blur-sm font-mono text-sm ${bgColor} animate-in slide-in-from-right-full`}
    >
      <span className="font-bold">{icon}</span>
      <span className="flex-1">{toast.message}</span>
      <button
        onClick={() => onDismiss(toast.id)}
        className="text-current/60 hover:text-current transition-colors text-lg"
      >
        ×
      </button>
    </div>
  )
}