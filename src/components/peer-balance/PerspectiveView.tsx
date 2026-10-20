import React from 'react';
import {
  EntityPerspectiveSummary,
  ExchangeRateInfo,
  PEER_ENTITIES,
  PeerEntityId
} from '../../types/peerBalance';
import { formatCurrencyAmount } from '../../services/peerBalanceService';
import { User, ArrowUpRight, ArrowDownLeft, Scale, CheckCircle, AlertTriangle } from 'lucide-react';

interface PerspectiveViewProps {
  summary: EntityPerspectiveSummary;
  selectedEntityId: PeerEntityId;
  onSelectEntity: (id: PeerEntityId) => void;
  exchangeRate: ExchangeRateInfo;
}

export const PerspectiveView: React.FC<PerspectiveViewProps> = ({
  summary,
  selectedEntityId,
  onSelectEntity,
  exchangeRate
}) => {
  const currentEntity = PEER_ENTITIES.find((e) => e.id === selectedEntityId);

  const isNetPositive = summary.netBalanceEur > 0.01;
  const isNetNegative = summary.netBalanceEur < -0.01;
  const isNetZero = !isNetPositive && !isNetNegative;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Entity Selector Bar */}
      <div
        className="card"
        style={{
          padding: '1rem 1.25rem',
          backgroundColor: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            👁️ Punto de Vista:
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {PEER_ENTITIES.map((ent) => {
              const isSelected = ent.id === selectedEntityId;
              return (
                <button
                  key={ent.id}
                  onClick={() => onSelectEntity(ent.id)}
                  style={{
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    border: isSelected ? `2px solid ${ent.color}` : '1px solid #e2e8f0',
                    backgroundColor: isSelected ? '#f0f9ff' : '#ffffff',
                    color: isSelected ? '#0369a1' : 'var(--text-main)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>{ent.avatarIcon}</span>
                  <span>{ent.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
          Tipo de cambio activo: <strong>1 EUR = ${exchangeRate.rateEurToClp.toLocaleString('es-CL')} CLP</strong>
        </div>
      </div>

      {/* Perspective Summary KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
        {/* Total Owed To Me */}
        <div
          className="card"
          style={{
            padding: '1.25rem',
            backgroundColor: '#ffffff',
            borderLeft: '4px solid #10b981'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#059669', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <ArrowDownLeft size={16} /> ME DEBEN (A Mi Favor)
            </span>
            <span style={{ fontSize: '0.75rem', backgroundColor: '#dcfce7', color: '#15803d', padding: '0.15rem 0.45rem', borderRadius: '4px', fontWeight: 700 }}>
              Por Cobrar
            </span>
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#111827', margin: '0.25rem 0' }}>
            {formatCurrencyAmount(
              summary.totalOwedToMeEur + (exchangeRate.rateEurToClp > 0 ? summary.totalOwedToMeClp / exchangeRate.rateEurToClp : 0),
              'EUR'
            )}
          </div>
          <div style={{ fontSize: '0.85rem', color: '#059669', fontWeight: 600 }}>
            ≈ {formatCurrencyAmount(
              summary.totalOwedToMeClp + summary.totalOwedToMeEur * exchangeRate.rateEurToClp,
              'CLP'
            )}
          </div>
          <div style={{ marginTop: '0.75rem', fontSize: '0.75rem', color: '#64748b', borderTop: '1px dashed #e2e8f0', paddingTop: '0.5rem' }}>
            Desglose nativo: {formatCurrencyAmount(summary.totalOwedToMeEur, 'EUR')} + {formatCurrencyAmount(summary.totalOwedToMeClp, 'CLP')}
          </div>
        </div>

        {/* Total I Owe */}
        <div
          className="card"
          style={{
            padding: '1.25rem',
            backgroundColor: '#ffffff',
            borderLeft: '4px solid #ef4444'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <ArrowUpRight size={16} /> YO DEBO (Obligaciones)
            </span>
            <span style={{ fontSize: '0.75rem', backgroundColor: '#fee2e2', color: '#b91c1c', padding: '0.15rem 0.45rem', borderRadius: '4px', fontWeight: 700 }}>
              Por Pagar
            </span>
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#111827', margin: '0.25rem 0' }}>
            {formatCurrencyAmount(
              summary.totalIOweEur + (exchangeRate.rateEurToClp > 0 ? summary.totalIOweClp / exchangeRate.rateEurToClp : 0),
              'EUR'
            )}
          </div>
          <div style={{ fontSize: '0.85rem', color: '#dc2626', fontWeight: 600 }}>
            ≈ {formatCurrencyAmount(
              summary.totalIOweClp + summary.totalIOweEur * exchangeRate.rateEurToClp,
              'CLP'
            )}
          </div>
          <div style={{ marginTop: '0.75rem', fontSize: '0.75rem', color: '#64748b', borderTop: '1px dashed #e2e8f0', paddingTop: '0.5rem' }}>
            Desglose nativo: {formatCurrencyAmount(summary.totalIOweEur, 'EUR')} + {formatCurrencyAmount(summary.totalIOweClp, 'CLP')}
          </div>
        </div>

        {/* Consolidated Net Balance */}
        <div
          className="card"
          style={{
            padding: '1.25rem',
            backgroundColor: isNetPositive ? '#f0fdf4' : isNetNegative ? '#fef2f2' : '#f8fafc',
            borderLeft: `4px solid ${isNetPositive ? '#16a34a' : isNetNegative ? '#dc2626' : '#64748b'}`
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 800,
                color: isNetPositive ? '#15803d' : isNetNegative ? '#b91c1c' : '#475569',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              <Scale size={16} /> RESULTADO NETO ({summary.entityName})
            </span>
            <span
              style={{
                fontSize: '0.75rem',
                backgroundColor: isNetPositive ? '#dcfce7' : isNetNegative ? '#fee2e2' : '#e2e8f0',
                color: isNetPositive ? '#15803d' : isNetNegative ? '#b91c1c' : '#334155',
                padding: '0.15rem 0.45rem',
                borderRadius: '4px',
                fontWeight: 800
              }}
            >
              {isNetPositive ? 'A TU FAVOR' : isNetNegative ? 'DEBES PAGAR' : 'SALDADO'}
            </span>
          </div>
          <div
            style={{
              fontSize: '1.65rem',
              fontWeight: 900,
              color: isNetPositive ? '#15803d' : isNetNegative ? '#b91c1c' : '#334155',
              margin: '0.25rem 0'
            }}
          >
            {isNetNegative ? '-' : '+'}
            {formatCurrencyAmount(Math.abs(summary.netBalanceEur), 'EUR')}
          </div>
          <div
            style={{
              fontSize: '0.9rem',
              fontWeight: 700,
              color: isNetPositive ? '#16a34a' : isNetNegative ? '#dc2626' : '#64748b'
            }}
          >
            ≈ {isNetNegative ? '-' : '+'}
            {formatCurrencyAmount(Math.abs(summary.netBalanceClp), 'CLP')}
          </div>
          <div style={{ marginTop: '0.75rem', fontSize: '0.75rem', color: '#475569', borderTop: '1px dashed #cbd5e1', paddingTop: '0.5rem' }}>
            {isNetPositive
              ? `En total ${summary.entityName} debe recibir este monto neto.`
              : isNetNegative
              ? `En total ${summary.entityName} debe transferir este monto neto para quedar en cero.`
              : `Todas las cuentas de ${summary.entityName} están saldadas.`}
          </div>
        </div>
      </div>

      {/* Breakdown with Each Peer */}
      <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '0.25rem', color: '#0f172a' }}>
          Desglose y Liquidación Directa con Cada Par
        </h3>
        <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1.25rem' }}>
          Cómo queda la resta uno a uno entre {summary.entityName} y cada una de las demás entidades:
        </p>

        {summary.balancesWithOthers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#94a3b8' }}>
            <CheckCircle size={36} style={{ color: '#10b981', opacity: 0.8, marginBottom: '0.75rem' }} />
            <p style={{ fontSize: '0.95rem', fontWeight: 700, color: '#334155', margin: 0 }}>
              No existen deudas pendientes ni cruzadas para {summary.entityName}
            </p>
            <span style={{ fontSize: '0.8rem' }}>El balance está completamente en cero con todos los participantes.</span>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1rem' }}>
            {summary.balancesWithOthers.map((item) => {
              const other = PEER_ENTITIES.find((e) => e.id === item.otherEntityId);
              const theyOweMore = item.netEur > 0.01;
              const iOweMore = item.netEur < -0.01;

              return (
                <div
                  key={item.otherEntityId}
                  style={{
                    backgroundColor: '#ffffff',
                    border: `1px solid ${theyOweMore ? '#86efac' : iOweMore ? '#fca5a5' : '#e2e8f0'}`,
                    borderRadius: '12px',
                    padding: '1.15rem',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  {/* Status Strip */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: '4px',
                      backgroundColor: theyOweMore ? '#16a34a' : iOweMore ? '#dc2626' : '#94a3b8'
                    }}
                  />

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '1.25rem' }}>{other?.avatarIcon || '👤'}</span>
                        <div>
                          <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>{item.otherEntityName}</strong>
                          <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{other?.country || 'Chile'}</div>
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          padding: '0.2rem 0.5rem',
                          borderRadius: '6px',
                          backgroundColor: theyOweMore ? '#dcfce7' : iOweMore ? '#fee2e2' : '#f1f5f9',
                          color: theyOweMore ? '#15803d' : iOweMore ? '#b91c1c' : '#475569'
                        }}
                      >
                        {theyOweMore ? 'TE DEBE' : iOweMore ? 'LE DEBES' : 'SALDADO'}
                      </span>
                    </div>

                    {/* Pre-netting rows */}
                    <div
                      style={{
                        backgroundColor: '#f8fafc',
                        padding: '0.75rem',
                        borderRadius: '8px',
                        fontSize: '0.8rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.4rem',
                        marginBottom: '0.9rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#059669', fontWeight: 600 }}>Te debe ({item.otherEntityName} → Tú):</span>
                        <strong style={{ color: '#059669' }}>
                          {formatCurrencyAmount(item.theyOweMeEur, 'EUR')} + {formatCurrencyAmount(item.theyOweMeClp, 'CLP')}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#dc2626', fontWeight: 600 }}>Le debes (Tú → {item.otherEntityName}):</span>
                        <strong style={{ color: '#dc2626' }}>
                          {formatCurrencyAmount(item.iOweThemEur, 'EUR')} + {formatCurrencyAmount(item.iOweThemClp, 'CLP')}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Net result box */}
                  <div
                    style={{
                      borderTop: '1px solid #f1f5f9',
                      paddingTop: '0.75rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                        Diferencia Neta Tras Compensar:
                      </div>
                      <div
                        style={{
                          fontSize: '1.15rem',
                          fontWeight: 800,
                          color: theyOweMore ? '#15803d' : iOweMore ? '#b91c1c' : '#334155'
                        }}
                      >
                        {formatCurrencyAmount(Math.abs(item.netEur), 'EUR')}{' '}
                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>
                          (ó {formatCurrencyAmount(Math.abs(item.netClp), 'CLP')})
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
