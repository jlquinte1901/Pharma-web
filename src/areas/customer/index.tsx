import { Route, Routes } from 'react-router-dom'
import { PublicSearchPage } from '@/areas/customer/pages/PublicSearchPage'

export default function CustomerArea() {
  return (
    <Routes>
      <Route index element={<PublicSearchPage />} />
    </Routes>
  )
}
