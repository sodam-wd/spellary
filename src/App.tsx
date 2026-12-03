import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';

const HomePage = lazy(() => import('./pages/HomePage'));
const AtelierPage = lazy(() => import('./pages/AtelierPage'));
const LibraryPage = lazy(() => import('./pages/LibraryPage'));
const PostPage = lazy(() => import('./pages/PostPage'));
const DecodePage = lazy(() => import('./pages/DecodePage'));

export default function App() {
  return (
    <HashRouter>
      <AppShell>
        <Suspense fallback={<p className="route-loading" role="status">마법을 불러오는 중…</p>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/atelier" element={<AtelierPage />} />
            <Route path="/atelier/:bookId" element={<AtelierPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/library/:bookId" element={<LibraryPage />} />
            <Route path="/post" element={<PostPage />} />
            <Route path="/decode" element={<DecodePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>
    </HashRouter>
  );
}
