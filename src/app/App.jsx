import { Route, Routes } from 'react-router-dom'
import Layout from '../components/layout/Layout.jsx'
import HomePage from '../pages/public/HomePage.jsx'
import FindLovedOnePage from '../pages/public/FindLovedOnePage.jsx'
import NotFoundPage from '../pages/public/NotFoundPage.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="find" element={<FindLovedOnePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
