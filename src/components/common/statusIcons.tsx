import React from 'react';
import { 
  Inbox, 
  Search, 
  HelpCircle, 
  PackageCheck,
  UserCheck, 
  CheckCircle2, 
  Archive,
  Layers
} from 'lucide-react';
import { TicketStatus } from '../../types/ticket';

export const renderStatusIcon = (status: TicketStatus, size: number = 14) => {
  switch (status) {
    case 'abierto':
      return <Inbox size={size} />;
    case 'en_revision':
      return <Search size={size} />;
    case 'requiere_info':
      return <HelpCircle size={size} />;
    case 'pendiente_despliegue':
      return <PackageCheck size={size} />;
    case 'validar_usuario':
      return <UserCheck size={size} />;
    case 'backlog':
      return <Layers size={size} />;
    case 'resuelto':
      return <CheckCircle2 size={size} />;
    case 'cerrado':
      return <Archive size={size} />;
    default:
      return <Inbox size={size} />;
  }
};
