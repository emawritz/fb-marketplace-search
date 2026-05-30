import { useCallback, useEffect, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'

interface Props {
  file: File | null
  onFile: (file: File | null) => void
  disabled?: boolean
}

export function Dropzone({ file, onFile, disabled }: Props) {
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const onDrop = useCallback(
    (accepted: File[]) => {
      if (accepted[0]) onFile(accepted[0])
    },
    [onFile],
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] },
    multiple: false,
    disabled,
    noClick: !!file,
  })

  return (
    <div
      {...getRootProps()}
      className={`group relative overflow-hidden rounded-xl border border-dashed transition-colors duration-300 ${
        isDragActive
          ? 'border-[var(--color-accent)] bg-[var(--color-accent-glow)]'
          : 'border-[var(--color-line)] bg-[var(--color-surface)] hover:border-[var(--color-accent-dim)]'
      } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
    >
      <input {...getInputProps()} />

      <div className="crosshair-bg pointer-events-none absolute inset-0 opacity-30" />

      <AnimatePresence mode="wait">
        {!preview ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative flex min-h-[260px] cursor-pointer flex-col items-center justify-center gap-4 px-8 py-12 text-center"
          >
            <div className="text-mono text-[0.7rem] uppercase tracking-[0.2em] text-[var(--color-text-dim)]">
              [01] Referencia visual
            </div>
            <div className="text-display text-3xl text-[var(--color-text)] sm:text-4xl">
              arrastra <span className="italic text-[var(--color-text-muted)]">una imagen</span>
            </div>
            <p className="max-w-[36ch] text-sm text-[var(--color-text-muted)]">
              JPG / PNG / WEBP — la usamos como query visual contra los listings de Marketplace
            </p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-[var(--color-bg-deep)] px-4 py-1.5 text-mono text-xs uppercase tracking-[0.14em] text-[var(--color-text-muted)] group-hover:border-[var(--color-accent-dim)] group-hover:text-[var(--color-accent)]">
              o click para seleccionar
              <span aria-hidden>→</span>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="preview"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="relative grid grid-cols-1 gap-4 p-4 sm:grid-cols-[180px_1fr]"
          >
            <div className="relative aspect-square overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-bg-deep)]">
              <img src={preview} alt="referencia" className="h-full w-full object-cover" />
              <span className="absolute left-2 top-2 text-mono text-[0.65rem] uppercase tracking-[0.18em] text-[var(--color-accent)]">
                REF
              </span>
            </div>
            <div className="flex flex-col justify-between gap-3 py-1">
              <div>
                <div className="text-mono text-[0.7rem] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
                  Archivo
                </div>
                <div className="mt-1 break-all text-[var(--color-text)]">{file?.name}</div>
                <div className="mt-1 text-mono text-xs text-[var(--color-text-muted)]">
                  {file ? `${(file.size / 1024).toFixed(0)} KB · ${file.type}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onFile(null)
                }}
                className="self-start text-mono text-xs uppercase tracking-[0.14em] text-[var(--color-text-muted)] underline underline-offset-4 transition-colors hover:text-[var(--color-accent)]"
              >
                cambiar imagen
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
