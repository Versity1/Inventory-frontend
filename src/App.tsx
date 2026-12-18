import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AppProvider, useApp } from './context/AppContext';
import { ToastProvider } from './context/ToastContext';
import { AccountingPage } from './pages/AccountingPage';
import { AuditPage } from './pages/AuditPage';
import { BankReconciliationPage } from './pages/BankReconciliationPage';
import { CatalogPage } from './pages/CatalogPage';
import { ClosingPage } from './pages/ClosingPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { LoginPage } from './pages/LoginPage';
import { OpeningImportsPage } from './pages/OpeningImportsPage';
import { OrganizationPage } from './pages/OrganizationPage';
import { PartiesPage } from './pages/PartiesPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { StockBalancesPage } from './pages/StockBalancesPage';
import { TaxationPage } from './pages/TaxationPage';

const AppRoutes: React.FC = () => {
  const { user, loadingAuth } = useApp();

  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-base-200 flex flex-col items-center justify-center gap-3">
        <span className="loading loading-spinner loading-lg text-primary" />
        <p className="text-xs font-mono text-base-content/60">Connecting to Versity Stock API...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route
          path="/sales"
          element={
            <DocumentsPage
              title="Sales & Invoicing"
              subtitle="Create sales orders and taxable sales invoices with automated delivery and weighted-average COGS."
              allowedResources={['sales-orders', 'sales-invoices']}
              defaultResource="sales-invoices"
            />
          }
        />
        <Route
          path="/purchasing"
          element={
            <DocumentsPage
              title="Purchasing & Goods Receipts"
              subtitle="Manage purchase orders, warehouse receipts (GRNI), and matched supplier invoices."
              allowedResources={['purchase-orders', 'goods-receipts', 'supplier-invoices']}
              defaultResource="goods-receipts"
            />
          }
        />
        <Route
          path="/returns"
          element={
            <DocumentsPage
              title="Returns, Inspections & Credit Notes"
              subtitle="Process customer returns, quarantine inspections, credit notes, supplier returns, and supplier credits."
              allowedResources={[
                'customer-returns',
                'return-inspections',
                'credit-notes',
                'supplier-returns',
                'supplier-credits',
              ]}
              defaultResource="customer-returns"
            />
          }
        />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/inventory/balances" element={<StockBalancesPage />} />
        <Route
          path="/inventory/operations"
          element={
            <DocumentsPage
              title="Stock Operations & Valuation Controls"
              subtitle="Transfers, transfer receipts, physical stock counts (bucket freeze), adjustments, openings, variances, and impairments."
              allowedResources={[
                'stock/transfers',
                'stock/transfer-receipts',
                'stock/counts',
                'stock/adjustments',
                'stock/openings',
                'stock/cost-variances',
                'stock/impairments',
              ]}
              defaultResource="stock/transfers"
            />
          }
        />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/parties" element={<PartiesPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/accounting" element={<AccountingPage />} />
        <Route path="/bank-reconciliation" element={<BankReconciliationPage />} />
        <Route path="/taxation" element={<TaxationPage />} />
        <Route path="/closing" element={<ClosingPage />} />
        <Route path="/imports" element={<OpeningImportsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/audit" element={<AuditPage />} />
        <Route path="/organization" element={<OrganizationPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppProvider>
          <AppRoutes />
        </AppProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
