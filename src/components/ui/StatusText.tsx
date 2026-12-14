import React from 'react';
import { AlertCircle, CheckCircle2, Clock, MinusCircle } from 'lucide-react';
import { InvoiceStatus } from '../../types/paychase';
import { getStatusLabel } from '../../utils/formatters';

interface StatusTextProps {
  status: InvoiceStatus;
}

export const StatusText: React.FC<StatusTextProps> = ({ status }) => {
  const config: Record<
    InvoiceStatus,
    { textColor: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    paid: {
      textColor: 'text-emerald-700',
      Icon: CheckCircle2,
    },
    partially_paid: {
      textColor: 'text-blue-700',
      Icon: MinusCircle,
    },
    unpaid: {
      textColor: 'text-amber-700',
      Icon: Clock,
    },
    overdue: {
      textColor: 'text-red-700',
      Icon: AlertCircle,
    },
  };

  const { textColor, Icon } = config[status] || config.unpaid;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${textColor}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{getStatusLabel(status)}</span>
    </span>
  );
};
