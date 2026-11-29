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

type IconKey =
  | TicketStatus
  | 'inbox'
  | 'search'
  | 'helpCircle'
  | 'packageCheck'
  | 'userCheck'
  | 'checkCircle'
  | 'archive'
  | 'layers';

export const renderStatusIcon = (statusOrIcon: IconKey, size: number = 14) => {
  switch (statusOrIcon) {
    case 'submitted':
    case 'inbox':
      return <Inbox size={size} />;
    case 'tech_review':
    case 'search':
      return <Search size={size} />;
    case 'needs_info':
    case 'helpCircle':
      return <HelpCircle size={size} />;
    case 'quote_approval':
    case 'layers':
      return <Layers size={size} />;
    case 'in_execution':
    case 'packageCheck':
      return <PackageCheck size={size} />;
    case 'captain_validation':
    case 'userCheck':
      return <UserCheck size={size} />;
    case 'closed':
    case 'checkCircle':
      return <CheckCircle2 size={size} />;
    case 'rejected':
    case 'archive':
      return <Archive size={size} />;
    default:
      return <Inbox size={size} />;
  }
};
