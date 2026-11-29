import { describe, it, expect } from 'vitest';
import {
  getInitialWaitingFor,
  getTicketWaitingFor,
  getWaitingForAfterStatusChange,
  getWaitingForAfterComment,
  getWaitingForLabel
} from '../../src/utils/ticketFlow';

describe('getInitialWaitingFor', () => {
  it('routes provisions directly to owner even if initialTarget is tech', () => {
    expect(getInitialWaitingFor('provisions', 'tech')).toBe('owner');
    expect(getInitialWaitingFor('provisions', 'owner')).toBe('owner');
  });

  it('routes maintenance and spare_parts to owner by default or tech if direct', () => {
    expect(getInitialWaitingFor('maintenance')).toBe('owner');
    expect(getInitialWaitingFor('maintenance', 'tech')).toBe('tech');
    expect(getInitialWaitingFor('spare_parts', 'tech')).toBe('tech');
  });
});

describe('getTicketWaitingFor', () => {
  it('returns none when closed or rejected', () => {
    expect(getTicketWaitingFor({ status: 'closed', category: 'maintenance', waitingFor: 'owner' })).toBe('none');
    expect(getTicketWaitingFor({ status: 'rejected', category: 'spare_parts', waitingFor: 'tech' })).toBe('none');
  });

  it('respects explicit waitingFor when active', () => {
    expect(getTicketWaitingFor({ status: 'tech_review', category: 'maintenance', waitingFor: 'tech' })).toBe('tech');
    expect(getTicketWaitingFor({ status: 'submitted', category: 'provisions', waitingFor: 'owner' })).toBe('owner');
    expect(getTicketWaitingFor({ status: 'needs_info', category: 'maintenance', waitingFor: 'captain' })).toBe('captain');
  });

  it('infers waitingFor from status when waitingFor is omitted', () => {
    expect(getTicketWaitingFor({ status: 'submitted', category: 'maintenance' })).toBe('owner');
    expect(getTicketWaitingFor({ status: 'submitted', category: 'maintenance', initialTarget: 'tech' })).toBe('tech');
    expect(getTicketWaitingFor({ status: 'tech_review', category: 'maintenance' })).toBe('tech');
    expect(getTicketWaitingFor({ status: 'quote_approval', category: 'spare_parts' })).toBe('owner');
    expect(getTicketWaitingFor({ status: 'in_execution', category: 'maintenance' })).toBe('tech');
    expect(getTicketWaitingFor({ status: 'in_execution', category: 'provisions' })).toBe('owner');
    expect(getTicketWaitingFor({ status: 'captain_validation', category: 'maintenance' })).toBe('captain');
  });
});

describe('getWaitingForAfterStatusChange', () => {
  it('routes needs_info to targetRole (captain or owner)', () => {
    expect(getWaitingForAfterStatusChange({ category: 'maintenance' }, 'needs_info', 'captain')).toBe('captain');
    expect(getWaitingForAfterStatusChange({ category: 'maintenance' }, 'needs_info', 'owner')).toBe('owner');
  });

  it('routes quote_approval to owner and captain_validation to captain', () => {
    expect(getWaitingForAfterStatusChange({ category: 'spare_parts' }, 'quote_approval')).toBe('owner');
    expect(getWaitingForAfterStatusChange({ category: 'spare_parts' }, 'captain_validation')).toBe('captain');
  });
});

describe('getWaitingForAfterComment & getWaitingForLabel', () => {
  it('handles comment handoffs and labels', () => {
    expect(getWaitingForAfterComment('captain', undefined, 'provisions')).toBe('owner');
    expect(getWaitingForAfterComment('tech', 'quote_approval', 'maintenance')).toBe('owner');
    expect(getWaitingForLabel('captain', 'Ledra Ena')).toBe('Captain (Ledra Ena)');
    expect(getWaitingForLabel('owner')).toBe('Owner');
    expect(getWaitingForLabel('tech')).toBe('Tech Dept');
  });
});
