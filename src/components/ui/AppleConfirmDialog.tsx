import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import AppleButton from '@/components/ui/AppleButton'

const ease = [0.25, 0.1, 0.25, 1] as const

interface AppleConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function AppleConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  destructive = true,
  loading = false,
  onConfirm,
  onCancel,
}: AppleConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    cancelRef.current?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, onCancel])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease }}
            className="absolute inset-0 bg-black/40 backdrop-blur-frost"
            onClick={onCancel}
            aria-hidden="true"
          />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-message"
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.25, ease }}
            className="relative bg-canvas border border-hairline rounded-xl max-w-[320px] w-full p-5"
          >
            <h2 id="confirm-dialog-title" className="text-body-strong font-semibold text-ink">
              {title}
            </h2>
            <p id="confirm-dialog-message" className="text-caption text-ink-80 mt-2">
              {message}
            </p>
            <div className="flex flex-col-reverse sm:flex-row gap-2 mt-5">
              <AppleButton
                ref={cancelRef}
                size="sm"
                variant="ghost"
                className="flex-1"
                onClick={onCancel}
                disabled={loading}
              >
                {cancelLabel}
              </AppleButton>
              <AppleButton
                size="sm"
                variant={destructive ? 'danger' : 'primary'}
                className="flex-1"
                onClick={onConfirm}
                loading={loading}
              >
                {confirmLabel}
              </AppleButton>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
