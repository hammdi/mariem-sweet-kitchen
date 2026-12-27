import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

// Layout
import MainLayout from './components/layout/MainLayout';

// Pages
import HomePage from './pages/HomePage';
import RecipesPage from './pages/RecipesPage';
import RecipeDetailPage from './pages/RecipeDetailPage';
import NotFoundPage from './pages/NotFoundPage';
import { theme } from './theme/theme';

// Espace admin et connexion chargés à la demande : le site client reste léger
const StoryPage = lazy(() => import('./pages/StoryPage'));
const CraftPage = lazy(() => import('./pages/CraftPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/admin/DashboardPage'));
const AdminRecipesPage = lazy(() => import('./pages/admin/RecipesPage'));
const RecipeFormPage = lazy(() => import('./pages/admin/RecipeFormPage'));
const IngredientsPage = lazy(() => import('./pages/admin/IngredientsPage'));
const AppliancesPage = lazy(() => import('./pages/admin/AppliancesPage'));
const OrdersPage = lazy(() => import('./pages/admin/OrdersPage'));
const OrderDetailPage = lazy(() => import('./pages/admin/OrderDetailPage'));
const StockPage = lazy(() => import('./pages/admin/StockPage'));
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage'));
const CalendarPage = lazy(() => import('./pages/admin/CalendarPage'));
const ManualOrderPage = lazy(() => import('./pages/admin/ManualOrderPage'));
const ShoppingListPage = lazy(() => import('./pages/admin/ShoppingListPage'));
const ClientsPage = lazy(() => import('./pages/admin/ClientsPage'));
const ClientDetailPage = lazy(() => import('./pages/admin/ClientDetailPage'));
const PurchaseSourcesPage = lazy(() => import('./pages/admin/PurchaseSourcesPage'));
const IngredientDetailPage = lazy(() => import('./pages/admin/IngredientDetailPage'));
const PriceCalculatorPage = lazy(() => import('./pages/admin/PriceCalculatorPage'));
const CashPage = lazy(() => import('./pages/admin/CashPage'));
const StatisticsPage = lazy(() => import('./pages/admin/StatisticsPage'));
const ProtectedRoute = lazy(() => import('./components/common/ProtectedRoute'));

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Suspense fallback={null}>
        <Routes>
          {/* Pages publiques */}
          <Route path="/" element={<MainLayout />}>
            <Route index element={<HomePage />} />
            <Route path="catalogue" element={<RecipesPage />} />
            <Route path="catalogue/:slug" element={<RecipeDetailPage />} />
            <Route path="notre-histoire" element={<StoryPage />} />
            <Route path="savoir-faire" element={<CraftPage />} />
            <Route path="contact" element={<ContactPage />} />
            <Route path="*" element={<NotFoundPage />} />
            {/* anciennes adresses */}
            <Route path="recipes" element={<Navigate to="/catalogue" replace />} />
            <Route path="recipes/:slug" element={<RecipeDetailPage />} />
          </Route>

          {/* Login admin */}
          <Route path="/auth/login" element={<LoginPage />} />

          {/* Admin — protégé par authentification */}
          <Route path="/admin" element={<ProtectedRoute />}>
            <Route index element={<DashboardPage />} />
            <Route path="recipes" element={<AdminRecipesPage />} />
            <Route path="recipes/new" element={<RecipeFormPage />} />
            <Route path="recipes/:id/edit" element={<RecipeFormPage />} />
            <Route path="ingredients" element={<IngredientsPage key="ingredient" />} />
            <Route path="ingredients/:id" element={<IngredientDetailPage />} />
            <Route
              path="packaging"
              element={<IngredientsPage key="packaging" kind="packaging" />}
            />
            <Route path="packaging/:id" element={<IngredientDetailPage />} />
            <Route path="calculator" element={<PriceCalculatorPage />} />
            <Route path="appliances" element={<AppliancesPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/new" element={<ManualOrderPage />} />
            <Route path="orders/:id" element={<OrderDetailPage />} />
            <Route path="stock" element={<StockPage />} />
            {/* Catégories : gérées dans Paramètres */}
            <Route
              path="categories"
              element={<Navigate to="/admin/settings?tab=categories" replace />}
            />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="shopping-list" element={<ShoppingListPage />} />
            <Route path="clients" element={<ClientsPage />} />
            <Route path="clients/:id" element={<ClientDetailPage />} />
            <Route path="sources" element={<PurchaseSourcesPage />} />
            {/* Ventes et caisse fusionnees : l'ancienne page Ventes ouvre la Caisse */}
            <Route path="sales" element={<Navigate to="/admin/cash?tab=receivables" replace />} />
            <Route path="cash" element={<CashPage />} />
            <Route path="statistics" element={<StatisticsPage />} />
          </Route>

          {/* 404 */}
        </Routes>
      </Suspense>
    </ThemeProvider>
  );
}

export default App;
