import { Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import toast, { Toaster, resolveValue, type Toast } from 'react-hot-toast'
import '@fontsource/plus-jakarta-sans/400.css'
import '@fontsource/plus-jakarta-sans/500.css'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import './index.css'
import i18n from './lib/i18n'
import Landing from './pages/Landing.tsx'
import LoadingScreen from './components/common/LoadingScreen'
import { AuthProvider, useAuth } from './lib/auth/AuthContext'
import { useRealtimeQuerySync } from './lib/socket/useRealtimeQuerySync'
import { ApiError } from './lib/api/client'
import type { ToastKey, ToastMeta } from './lib/api/factory'
import { AlertCircleIcon, CheckIcon, CloseIcon, InfoIcon } from './components/layout/icons'
import PullToRefresh from './components/common/PullToRefresh'

// Landing ilk ekran olduğu için ana pakette; 3D sahne (three.js, R3F, postprocessing) ve panel
// kendi parçalarında — ana sayfayı açan biri sahne kodunu indirmek zorunda kalmasın.
const App = lazy(() => import('./App.tsx'))
// Mağaza tarafı: three.js içermez, sahneden bağımsız parçalar.
const ArtworkCatalog = lazy(() => import('./pages/ArtworkCatalog.tsx'))
const ArtworkPage = lazy(() => import('./pages/ArtworkPage.tsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.tsx'))
// iyzico'dan dönüş — sadece ödeme yapan bir alıcının açtığı ekran, kendi parçasında.
const LegalKvkk = lazy(() => import('./pages/LegalKvkk.tsx'))
const PaymentResult = lazy(() => import('./pages/PaymentResult.tsx'))
// Salon tasarımlarını backend'siz denemek için — koşul sabit olduğundan canlı pakete hiç girmez.
const DevRoomPage = import.meta.env.DEV ? lazy(() => import('./dev/DevRoomPage.tsx')) : null

// Yeni bir deploy eski parça dosyalarını kaldırınca, önceden açılmış bir sekme olmayan bir parçayı
// ister ve sayfa boş kalır — o durumda yeni index.html'i almak için bir kez yenile. sessionStorage
// bayrağı, parça gerçekten bozuksa sonsuz yenileme döngüsünü engelliyor.
const CHUNK_RELOAD_KEY = 'vea:chunk-reload'
window.addEventListener('vite:preloadError', (event) => {
  if (sessionStorage.getItem(CHUNK_RELOAD_KEY)) return
  sessionStorage.setItem(CHUNK_RELOAD_KEY, '1')
  event.preventDefault()
  window.location.reload()
})
window.addEventListener('load', () => sessionStorage.removeItem(CHUNK_RELOAD_KEY))

const TOAST_DURATION_MS = 4000

// bi-frontend'deki (ortak referans) components/ui/toast.tsx ile aynı görsel dil:
// kartın köşesinde büyük silik ikon, alt kenarda otomatik-kapanma ilerleme çubuğu,
// sağ üstte kapatma butonu — tek fark, arka planın gradyan yerine düz "sütlü kahve"
// (brand-100) olması. Konum/animasyon tarafı react-hot-toast'ın kendi yerleşimi
// yerine burada elle sürülüyor (sağdan kayarak giriş/çıkış, bkz. index.css).
function renderToast(t: Toast) {
  const Icon = t.type === 'error' ? AlertCircleIcon : t.type === 'success' ? CheckIcon : InfoIcon
  const duration = t.duration ?? TOAST_DURATION_MS
  // İlerleme çubuğu işlemin sonucunu da taşısın diye success/error'da nötr
  // brand rengi yerine yeşil/kırmızı — projenin diğer yerlerinde zaten
  // success/error için kullanılan aynı green-600/red-600 ikilisi.
  const progressColor =
    t.type === 'error' ? 'bg-red-600/70' : t.type === 'success' ? 'bg-green-600/70' : 'bg-brand-700/70'
  return (
    <div
      role="status"
      className={`group pointer-events-auto relative flex min-h-[4.5rem] w-full max-w-sm items-center gap-3 overflow-hidden rounded-md border border-brand-300 bg-brand-100 px-4 py-5 pr-9 text-sm text-brand-900 shadow-xl ${
        t.visible ? 'toast-slide-in-right' : 'toast-slide-out-right'
      }`}
      style={{
        animationDuration: '0.32s',
        animationTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        animationFillMode: 'forwards',
      }}
    >
      <Icon className="pointer-events-none absolute -left-5 top-1/2 h-24 w-24 -translate-y-1/2 text-brand-400/40" />
      <p className="relative z-10 flex-1 pl-2 font-medium">{resolveValue(t.message, t)}</p>
      <button
        type="button"
        onClick={() => toast.remove(t.id)}
        className="absolute right-2 top-2 shrink-0 cursor-pointer text-brand-700/70 transition-transform hover:scale-125 hover:text-brand-900"
        aria-label={i18n.t('toastClose')}
      >
        <CloseIcon className="h-5 w-5" />
      </button>
      <span className="absolute inset-x-0 bottom-0 h-1 bg-brand-300/50">
        <span
          className={`block h-full origin-left [animation-fill-mode:forwards] group-hover:[animation-play-state:paused] ${progressColor}`}
          style={{
            animationName: t.visible ? 'toast-progress' : 'none',
            animationDuration: `${duration}ms`,
            animationTimingFunction: 'linear',
          }}
        />
      </span>
    </div>
  )
}

// Her mutasyonun başarı/hata toast'ı burada merkezi olarak tetikleniyor —
// tek tek useMutation çağrı yerlerine onSuccess/onError eklemek yerine. Her
// mutasyon kendi `meta.successKey`/`meta.errorKey` i18n anahtarlarını
// tanımlar (bkz. src/lib/api/factory.ts'teki ToastMeta) — "ne yapıldıysa ona
// dair" bir mesaj çıksın diye backend'in (her zaman İngilizce) hata metni
// yerine bu anahtarlar öncelikli; hiçbiri tanımlı değilse genel bir metne
// düşülür. `meta.silentToast` bir üst akışın ara adımı olan mutasyonları
// (ör. eser oluşturmadan önceki görsel yükleme) tamamen sessize alır.
function resolveToastKey(key: ToastKey | undefined, variables: unknown): string | undefined {
  return typeof key === 'function' ? key(variables) : key
}

const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onSuccess: (_data, variables, _context, mutation) => {
      const meta = mutation.options.meta as ToastMeta | undefined
      if (meta?.silentToast) return
      toast.success(i18n.t(resolveToastKey(meta?.successKey, variables) ?? 'toastMutationSuccess'))
    },
    onError: (error, variables, _context, mutation) => {
      const meta = mutation.options.meta as ToastMeta | undefined
      if (meta?.silentToast) return
      const errorKey = resolveToastKey(meta?.errorKey, variables)
      if (errorKey) {
        toast.error(i18n.t(errorKey))
        return
      }
      const message = error instanceof ApiError ? error.message : i18n.t('toastMutationError')
      toast.error(message)
    },
  }),
})

// No StrictMode: @react-three/fiber bridges it into every Canvas (the exhibition scene in App and the panel's
// preview in Dashboard), and its dev-only mount → cleanup → mount freed the room's baked light maps
// (picture-lamp wash, ceiling-fixture light) after their one-shot bake — locally the room rendered darker than
// production (2026-11-25). Production never ran StrictMode's double effects anyway.
// Kişisel bildirim/teklif canlı güncellemesi route'lardan bağımsız tek yerde bağlanır: /dashboard/*
// App'in dışında bir route olduğu için hook App'te kalınca panelde (ör. satıcının teklif tablosu)
// hiç çalışmıyordu; sayfa geçişlerinde de socket'in gereksiz yeniden bağlanmasını önler.
function RealtimeSync() {
  const { isAuthenticated } = useAuth()
  useRealtimeQuerySync(isAuthenticated)
  return null
}

createRoot(document.getElementById('root')!).render(
  <>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RealtimeSync />
        <BrowserRouter>
          {/* bi-frontend'deki referans toast'la aynı görsel: büyük silik ikon, alt kenarda
              otomatik-kapanma ilerleme çubuğu, sağ üstte kapatma butonu — bkz. renderToast
              yukarıda. Konum sağ üst, giriş/çıkış sağdan kayarak (src/index.css). */}
          <Toaster position="bottom-right" gutter={12} toastOptions={{ duration: TOAST_DURATION_MS }}>
            {renderToast}
          </Toaster>
          <PullToRefresh />
          <Suspense fallback={<LoadingScreen />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/home" element={<App />} />
              <Route path="/exhibition/:id" element={<App />} />
              <Route path="/artworks" element={<ArtworkCatalog />} />
              <Route path="/artworks/:id" element={<ArtworkPage />} />
              <Route path="/dashboard/*" element={<Dashboard />} />
              <Route path="/legal/kvkk" element={<LegalKvkk />} />
              <Route path="/payment/result" element={<PaymentResult />} />
              {DevRoomPage && <Route path="/dev/rooms/:id" element={<DevRoomPage />} />}
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </>,
)
