import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { CustomerLocationProvider } from '@/areas/customer/components/CustomerLocationProvider'
import { SearchPage } from '@/areas/customer/pages/SearchPage'

const PharmacyDetailPage = lazy(() => import('@/areas/customer/pages/PharmacyDetailPage'))

function DetailLoading() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background">
      <p role="status" className="text-sm text-muted-foreground">
        Loading pharmacy details…
      </p>
    </main>
  )
}

export default function CustomerArea() {
  return (
    <CustomerLocationProvider>
      <Routes>
        <Route index element={<SearchPage />} />
        <Route
          path="pharmacies/:branchId"
          element={
            <Suspense fallback={<DetailLoading />}>
              <PharmacyDetailPage />
            </Suspense>
          }
        />
      </Routes>
    </CustomerLocationProvider>
  )
}
