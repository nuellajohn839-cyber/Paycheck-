import React, { useState } from 'react';
import { ProfilePage } from './components/account/ProfilePage';
import { SettingsPage } from './components/account/SettingsPage';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { SuspendedAccountScreen, UnauthorizedAdminScreen } from './components/auth/AccessGuards';
import { AuthPages, ResetPasswordScreen } from './components/auth/AuthPages';
import { CustomerDetailModal } from './components/customers/CustomerDetailModal';
import { CustomerFormModal } from './components/customers/CustomerFormModal';
import { CustomersPage } from './components/customers/CustomersPage';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { InvoiceDetailModal } from './components/invoices/InvoiceDetailModal';
import { InvoiceFormModal } from './components/invoices/InvoiceFormModal';
import { InvoicesPage } from './components/invoices/InvoicesPage';
import { RecordPaymentModal } from './components/invoices/RecordPaymentModal';
import { AppShell } from './components/layout/AppShell';
import { PricingPage } from './components/pricing/PricingPage';
import { RemindersPage } from './components/reminders/RemindersPage';
import { ReportsPage } from './components/reports/ReportsPage';
import { SupportPage } from './components/support/SupportPage';
import { PayChaseProvider, usePayChase } from './context/PayChaseContext';
import { AppRoute, Customer, Invoice } from './types/paychase';

const PayChaseWorkspace: React.FC = () => {
  const {
    isLoading,
    isAuthenticated,
    isPasswordRecovery,
    isOwner,
    isSuspended,
    currentPath,
  } = usePayChase();

  const [activeRoute, setActiveRoute] = useState<AppRoute>('dashboard');

  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [invoiceFormOpen, setInvoiceFormOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [preselectedCustomerId, setPreselectedCustomerId] = useState<string | undefined>(undefined);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [paymentTargetInvoice, setPaymentTargetInvoice] = useState<Invoice | null>(null);
  const [reminderInvoiceId, setReminderInvoiceId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="w-10 h-10 rounded-lg bg-[#0B1E3B] text-white font-display font-bold flex items-center justify-center text-lg">
          P
        </div>
        <p className="mt-3 text-sm font-medium text-slate-600">Loading PayChase workspace...</p>
      </div>
    );
  }

  if (isPasswordRecovery) {
    return <ResetPasswordScreen />;
  }

  if (!isAuthenticated) {
    return <AuthPages />;
  }

  if (isSuspended) {
    return <SuspendedAccountScreen />;
  }

  // Strictly enforce /admin access control
  if (currentPath === '/admin') {
    if (!isOwner) {
      return <UnauthorizedAdminScreen />;
    }
    return <AdminDashboard />;
  }

  const openCreateCustomer = () => {
    setEditingCustomer(null);
    setCustomerFormOpen(true);
  };

  const openEditCustomer = (customer: Customer) => {
    setEditingCustomer(customer);
    setCustomerFormOpen(true);
  };

  const openCreateInvoice = (customerId?: string) => {
    setEditingInvoice(null);
    setPreselectedCustomerId(customerId);
    setInvoiceFormOpen(true);
  };

  const openEditInvoice = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setPreselectedCustomerId(undefined);
    setInvoiceFormOpen(true);
  };

  const handleSendReminder = (invoice: Invoice) => {
    setReminderInvoiceId(invoice.id);
    setActiveRoute('reminders');
  };

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      onQuickCreateInvoice={() => openCreateInvoice()}
    >
      {activeRoute === 'dashboard' && (
        <DashboardPage
          onNavigate={setActiveRoute}
          onCreateInvoice={() => openCreateInvoice()}
          onAddCustomer={openCreateCustomer}
          onViewInvoice={(inv) => setSelectedInvoice(inv)}
          onRecordPayment={(inv) => setPaymentTargetInvoice(inv)}
          onSendReminder={handleSendReminder}
        />
      )}

      {activeRoute === 'customers' && (
        <CustomersPage
          onAddCustomer={openCreateCustomer}
          onEditCustomer={openEditCustomer}
          onSelectCustomer={(c) => setSelectedCustomer(c)}
        />
      )}

      {activeRoute === 'invoices' && (
        <InvoicesPage
          onCreateInvoice={() => openCreateInvoice()}
          onEditInvoice={openEditInvoice}
          onViewInvoice={(inv) => setSelectedInvoice(inv)}
          onRecordPayment={(inv) => setPaymentTargetInvoice(inv)}
          onSendReminder={handleSendReminder}
        />
      )}

      {activeRoute === 'reminders' && <RemindersPage initialInvoiceId={reminderInvoiceId} />}

      {activeRoute === 'reports' && <ReportsPage />}

      {activeRoute === 'pricing' && <PricingPage />}

      {activeRoute === 'support' && <SupportPage />}

      {activeRoute === 'profile' && <ProfilePage />}

      {activeRoute === 'settings' && <SettingsPage />}

      {/* Modals */}
      <CustomerFormModal
        isOpen={customerFormOpen}
        onClose={() => setCustomerFormOpen(false)}
        editingCustomer={editingCustomer}
      />

      <CustomerDetailModal
        customer={selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
        onEditCustomer={openEditCustomer}
        onCreateInvoiceForCustomer={(custId) => openCreateInvoice(custId)}
        onSelectInvoice={(inv) => setSelectedInvoice(inv)}
      />

      <InvoiceFormModal
        isOpen={invoiceFormOpen}
        onClose={() => setInvoiceFormOpen(false)}
        editingInvoice={editingInvoice}
        preselectedCustomerId={preselectedCustomerId}
      />

      <InvoiceDetailModal
        invoice={selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
        onEdit={openEditInvoice}
        onRecordPayment={(inv) => setPaymentTargetInvoice(inv)}
        onSendReminder={handleSendReminder}
      />

      <RecordPaymentModal
        invoice={paymentTargetInvoice}
        onClose={() => setPaymentTargetInvoice(null)}
      />
    </AppShell>
  );
};

export default function App() {
  return (
    <PayChaseProvider>
      <PayChaseWorkspace />
    </PayChaseProvider>
  );
}
