import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import { StorefrontScope } from '../../storefront/theme';

/** Site client : en-tête, page, pied de page, aux couleurs de la marque. */
const MainLayout = () => (
  <StorefrontScope>
    <a href="#contenu" className="sf-skip">
      Aller au contenu
    </a>
    <Header />
    <main id="contenu" tabIndex={-1} style={{ flex: 1, outline: 'none' }}>
      <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
        <Outlet />
      </Suspense>
    </main>
    <Footer />
  </StorefrontScope>
);

export default MainLayout;
