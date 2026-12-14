import React from 'react';
import { ArrowLeft, Ban, ShieldAlert } from 'lucide-react';
import { usePayChase } from '../../context/PayChaseContext';

export const UnauthorizedAdminScreen: React.FC = () => {
  const { profile, navigateToPath } = usePayChase();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#0B1E3B]">
          403 · Administrator Access Required
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          The <span className="font-mono font-semibold">/admin</span> console is restricted exclusively to the designated PayChase founder account. Your account ({profile?.email}) has the <span className="font-mono font-semibold">{profile?.role || 'CUSTOMER'}</span> role.
        </p>
        <button
          type="button"
          onClick={() => navigateToPath('/')}
          className="w-full min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to My Dashboard</span>
        </button>
      </div>
    </div>
  );
};

export const SuspendedAccountScreen: React.FC = () => {
  const { profile, platformSettings, logout } = usePayChase();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <Ban className="w-6 h-6" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#0B1E3B]">Account Suspended</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Your workspace ({profile?.email}) has been suspended by the platform administrator. Please contact{' '}
          <span className="font-semibold text-[#0B1E3B]">{platformSettings.supportEmail}</span> for assistance.
        </p>
        <button
          type="button"
          onClick={() => logout()}
          className="w-full min-h-[44px] px-5 py-2.5 bg-[#0B1E3B] hover:bg-[#132E57] text-white text-sm font-semibold rounded-lg"
        >
          Log out
        </button>
      </div>
    </div>
  );
};
