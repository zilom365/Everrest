import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Camera, CameraOff, Flashlight, FlashlightOff, ImageUp, Link2, QrCode, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

function allowedOrigins() {
  const values = [window.location.origin, import.meta.env.VITE_SITE_URL?.trim()].filter(Boolean)
  return new Set(values.map((value) => {
    try { return new URL(value).origin } catch { return '' }
  }).filter(Boolean))
}

function tokenFromQrText(value) {
  const text = String(value ?? '').trim()
  if (TOKEN_PATTERN.test(text)) return text
  let url
  try { url = new URL(text) } catch { throw new Error('This QR code does not contain a valid EverRest link.') }
  if (!allowedOrigins().has(url.origin)) throw new Error('For your safety, this scanner only opens QR codes from the official EverRest website.')
  const match = url.pathname.match(/^\/q\/([A-Za-z0-9_-]{43})\/?$/)
  if (!match) throw new Error('This QR code is not an EverRest memorial code.')
  return match[1]
}

async function loadZxingReader() {
  // ZXing is loaded only in browsers without native BarcodeDetector support (notably Safari).
  // Keeping it as a runtime fallback avoids adding an unavailable package to the existing lockfile.
  const module = await import(/* @vite-ignore */ 'https://esm.sh/@zxing/browser@0.1.5?bundle')
  if (!module.BrowserQRCodeReader) throw new Error('The QR scanning library could not be loaded.')
  return new module.BrowserQRCodeReader()
}

export default function QrScanPage() {
  const navigate = useNavigate()
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const animationRef = useRef(0)
  const zxingControlsRef = useRef(null)
  const zxingReaderRef = useRef(null)
  const processingRef = useRef(false)
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState('')
  const [manualValue, setManualValue] = useState('')
  const [starting, setStarting] = useState(false)
  const [torchAvailable, setTorchAvailable] = useState(false)
  const [torchOn, setTorchOn] = useState(false)

  function stopScanner() {
    cancelAnimationFrame(animationRef.current)
    animationRef.current = 0
    try { zxingControlsRef.current?.stop() } catch { /* Camera may already be stopped. */ }
    zxingControlsRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setScanning(false)
    setTorchAvailable(false)
    setTorchOn(false)
  }

  function getActiveVideoTrack() {
    return streamRef.current?.getVideoTracks?.()[0] ?? videoRef.current?.srcObject?.getVideoTracks?.()[0] ?? null
  }

  function syncTorchSupport(stream) {
    try {
      const track = stream?.getVideoTracks?.()[0] ?? getActiveVideoTrack()
      const capabilities = track?.getCapabilities?.()
      const supported = Boolean(capabilities?.torch)
      setTorchAvailable(supported)
      if (!supported) setTorchOn(false)
    } catch {
      setTorchAvailable(false)
      setTorchOn(false)
    }
  }

  async function toggleTorch() {
    const track = getActiveVideoTrack()
    if (!track?.getCapabilities?.().torch) {
      setTorchAvailable(false)
      setTorchOn(false)
      return
    }
    const nextValue = !torchOn
    try {
      await track.applyConstraints({ advanced: [{ torch: nextValue }] })
      setTorchOn(nextValue)
      setError('')
    } catch {
      setError('The flashlight could not be changed on this device.')
    }
  }

  function openQrText(value) {
    if (processingRef.current) return
    processingRef.current = true
    try {
      const token = tokenFromQrText(value)
      stopScanner()
      navigate(`/q/${token}`)
    } catch (parseError) {
      processingRef.current = false
      setError(parseError.message || 'Could not read this QR code.')
    }
  }

  async function startNativeScanner() {
    const Detector = window.BarcodeDetector
    const detector = new Detector({ formats: ['qr_code'] })
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    streamRef.current = stream
    if (!videoRef.current) throw new Error('Camera preview is unavailable.')
    videoRef.current.srcObject = stream
    await videoRef.current.play()
    syncTorchSupport(stream)
    setScanning(true)
    const scanFrame = async () => {
      if (!streamRef.current || processingRef.current) return
      try {
        if (videoRef.current?.readyState >= 2) {
          const results = await detector.detect(videoRef.current)
          if (results.length) { openQrText(results[0].rawValue); return }
        }
      } catch {
        // Ignore a single frame decoding failure and try the next frame.
      }
      animationRef.current = requestAnimationFrame(scanFrame)
    }
    animationRef.current = requestAnimationFrame(scanFrame)
  }

  async function startZxingScanner() {
    const reader = await loadZxingReader()
    zxingReaderRef.current = reader
    const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (result) => {
      if (result) openQrText(result.getText())
    })
    zxingControlsRef.current = controls
    syncTorchSupport(videoRef.current?.srcObject)
    setScanning(true)
  }

  async function startScanner() {
    setError('')
    setStarting(true)
    processingRef.current = false
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires a secure HTTPS website and a supported browser. You can also use your phone camera app or enter the QR link below.')
      if ('BarcodeDetector' in window) {
        try {
          const formats = await window.BarcodeDetector.getSupportedFormats()
          if (formats.includes('qr_code')) await startNativeScanner()
          else await startZxingScanner()
        } catch (nativeError) {
          // Some browsers expose BarcodeDetector but do not implement QR detection.
          if (nativeError?.name === 'NotAllowedError' || nativeError?.name === 'NotFoundError') throw nativeError
          await startZxingScanner()
        }
      } else await startZxingScanner()
    } catch (startError) {
      stopScanner()
      setError(startError.message || 'Could not start the camera. Check browser camera permission.')
    } finally {
      setStarting(false)
    }
  }

  async function handleImageUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    try {
      const objectUrl = URL.createObjectURL(file)
      try {
        const image = new Image()
        image.src = objectUrl
        await image.decode()
        if ('BarcodeDetector' in window) {
          const bitmap = await createImageBitmap(file)
          try {
            const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
            const results = await detector.detect(bitmap)
            if (!results.length) throw new Error('No QR code was found in this image.')
            openQrText(results[0].rawValue)
          } finally { bitmap.close?.() }
        } else {
          const reader = await loadZxingReader()
          const result = await reader.decodeFromImageElement(image)
          openQrText(result.getText())
        }
      } finally { URL.revokeObjectURL(objectUrl) }
    } catch (uploadError) {
      setError(uploadError.message || 'Could not read a QR code from this image.')
    }
  }

  function handleManualSubmit(event) {
    event.preventDefault()
    setError('')
    openQrText(manualValue)
  }

  useEffect(() => () => {
    cancelAnimationFrame(animationRef.current)
    try { zxingControlsRef.current?.stop() } catch { /* Ignore unmount cleanup errors. */ }
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  return <section className="page-shell max-w-4xl py-10 sm:py-14">
    <div className="mx-auto max-w-2xl text-center"><span className="mx-auto grid size-14 place-items-center rounded-2xl bg-sage-light text-forest"><QrCode size={28} /></span><p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">EverRest memorial scanner</p><h1 className="mt-3 font-display text-4xl text-forest sm:text-5xl">Scan to remember</h1><p className="mt-4 text-sm leading-7 text-stone">Scan the QR plaque at a resting place to open that person's public digital memorial. You can also use your phone's regular camera app.</p></div>

    <div className="mx-auto mt-8 max-w-2xl rounded-3xl border border-stone-light bg-paper p-5 shadow-sm sm:p-7">
      <div className="relative overflow-hidden rounded-2xl bg-forest/95" style={{ aspectRatio: '4 / 3' }}>
        <video ref={videoRef} muted playsInline className={`h-full w-full object-cover ${scanning ? 'block' : 'hidden'}`} />
        {!scanning && <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-paper"><Camera size={42} strokeWidth={1.3} /><p className="mt-4 font-semibold">Camera preview</p><p className="mt-1 max-w-sm text-xs leading-5 text-paper/75">Press Start camera to scan an EverRest QR code. Camera permission will be requested only after you start.</p></div>}
        {scanning && <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-white/80 shadow-[0_0_0_999px_rgba(0,0,0,0.12)]"><span className="absolute -left-1 -top-1 size-5 border-l-4 border-t-4 border-sage-light"/><span className="absolute -right-1 -top-1 size-5 border-r-4 border-t-4 border-sage-light"/><span className="absolute -bottom-1 -left-1 size-5 border-b-4 border-l-4 border-sage-light"/><span className="absolute -bottom-1 -right-1 size-5 border-b-4 border-r-4 border-sage-light"/></div>}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {!scanning ? <button type="button" onClick={() => void startScanner()} disabled={starting} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-50"><Camera size={17} />{starting ? 'Starting camera…' : 'Start camera'}</button> : <><button type="button" onClick={stopScanner} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/20 px-5 text-sm font-semibold text-forest"><CameraOff size={17} />Stop camera</button>{torchAvailable && <button type="button" onClick={() => void toggleTorch()} aria-pressed={torchOn} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-forest/20 px-5 text-sm font-semibold text-forest">{torchOn ? <FlashlightOff size={17} /> : <Flashlight size={17} />}{torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}</button>}</>}
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-forest/20 px-5 text-sm font-semibold text-forest"><ImageUp size={17} />Upload QR image<input className="sr-only" type="file" accept="image/*" onChange={(event) => void handleImageUpload(event)} /></label>
      </div>
      {error && <p className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert"><AlertCircle className="mt-0.5 shrink-0" size={17}/>{error}</p>}
      <div className="my-6 border-t border-stone-light" />
      <form onSubmit={handleManualSubmit}>
        <label htmlFor="manual-qr-link" className="text-sm font-semibold text-forest">Or paste an EverRest QR link</label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row"><div className="relative flex-1"><Link2 size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone"/><input id="manual-qr-link" value={manualValue} onChange={(event) => setManualValue(event.target.value)} placeholder="https://your-site.com/q/…" className="min-h-11 w-full rounded-xl border border-stone-light bg-white pl-9 pr-3 text-sm" /></div><button type="submit" disabled={!manualValue.trim()} className="min-h-11 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-50">Open memorial</button></div>
      </form>
      <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-stone"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-forest"/>For safety, this scanner only accepts QR links from the configured EverRest website. If camera scanning is unavailable, open your phone's camera app and point it at the printed QR code.</p>
    </div>
  </section>
}
