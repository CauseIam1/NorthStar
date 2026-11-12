'use client'

import { useState, useCallback } from 'react'
import { ToastMessage, ToastType } from '@/components/Toast'

let globalToastId = 0

export function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const addToast = useCallback((type: ToastType, message: string) => {
    const id = `toast-${++globalToastId}`
    setToasts((prev) => [...prev, { id, type, message }])
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const success = useCallback((message: string) => {
    addToast('success', message)
  }, [addToast])

  const error = useCallback((message: string) => {
    addToast('error', message)
  }, [addToast])

  const info = useCallback((message: string) => {
    addToast('info', message)
  }, [addToast])

  return { toasts, success, error, info, dismissToast }
}