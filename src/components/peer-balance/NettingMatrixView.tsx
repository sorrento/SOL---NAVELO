import React from 'react';
import {
  NettingPairBalance,
  ExchangeRateInfo,
  PEER_ENTITIES
} from '../../types/peerBalance';
import { formatCurrencyAmount } from '../../services/peerBalanceService';
import { ArrowRight, CheckCircle2, TrendingDown, Scale, ShieldCheck } from 'lucide-react';

interface NettingMatrixViewProps {
  nettingPairs: NettingPairBalance[];
  exchangeRate: ExchangeRateInfo;
}

export const NettingMatrixView: React.FC<NettingMatrixViewProps> = ({
  nettingPairs,
  exchangeRate
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Explanation Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#ffffff',
          borderRadius: '14px',
          padding: '1.25rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div>
          <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Scale size={20} color="#38bdf8" /> Mecanismo de Neteo Multilateral Automático
          </h3>
          <p style={{ margin: 0, fontSize: '0.82rem', color: '#94a3b8', maxWidth: '750px', lineHeight: 1.4 }}>
            Compensa todas las deudas cruzadas en Euros (€) y Pesos Chilenos ($) aplicando la tasa oficial del día.
            Si A le debe a B y B le debe a A, calcula la resta exacta indicando quién transfiere a quién para liquidar todo en 1 solo pago.
          </p>
        </div>

        <div style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)', padding: '0.6rem 1rem', borderRadius: '10px', textAlign: 'right' }}>
          <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Tasa de Liquidación</div>
          <div style={{ fontSize: '1rem', fontWeight: 800, color: '#38bdf8' }}>
            1 EUR = ${exchangeRate.rateEurToClp.toLocaleString('es-CL')} CLP
          </div>
        </div>
      </div>

      {/* Netting Pairs Cards */}
      <div className="card" style={{ padding: '1.5rem', backgroundColor: '#ffffff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Pares Cruzados con Deudas Activas ({nettingPairs.length})
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Relaciones con deudas pendientes registradas en el sistema
            </span>
          </div>
        </div>

        {nettingPairs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#94a3b8' }}>
            <CheckCircle2 size={44} style={{ color: '#10b981', marginBottom: '0.75rem' }} />
            <h4 style={{ margin: 0, fontSize: '1.05rem', color: '#334155', fontWeight: 800 }}>¡Todo Saldado!</h4>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem' }}>
              No existen obligaciones de pago cruzadas pendientes entre los participantes.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(440px, 1fr))', gap: '1.25rem' }}>
            {nettingPairs.map((pair, idx) => {
              const entA = PEER_ENTITIES.find((e) => e.id === pair.entityAId);
              const entB = PEER_ENTITIES.find((e) => e.id === pair.entityBId);

              const debtorEnt = PEER_ENTITIES.find((e) => e.id === pair.debtorId);
              const creditorEnt = PEER_ENTITIES.find((e) => e.id === pair.creditorId);

              const isEven = pair.netAmountEur < 0.01;

              return (
                <div
                  key={`${pair.entityAId}_${pair.entityBId}_${idx}`}
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '1.25rem',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem'
                  }}
                >
                  {/* Pair Header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1.25rem' }}>{entA?.avatarIcon || '👤'}</span>
                      <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>{pair.entityAName}</strong>
                      <span style={{ color: '#94a3b8', fontWeight: 700, fontSize: '0.8rem' }}>↔</span>
                      <span style={{ fontSize: '1.25rem' }}>{entB?.avatarIcon || '👤'}</span>
                      <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>{pair.entityBName}</strong>
                    </div>
                  </div>

                  {/* 2-Way Debts Table */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    {/* A -> B */}
                    <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, marginBottom: '0.35rem' }}>
                        {pair.entityAName} le debe a {pair.entityBName}:
                      </div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#dc2626' }}>
                        {formatCurrencyAmount(pair.aOwesB_EUR, 'EUR')} + {formatCurrencyAmount(pair.aOwesB_CLP, 'CLP')}
                      </div>
                    </div>

                    {/* B -> A */}
                    <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, marginBottom: '0.35rem' }}>
                        {pair.entityBName} le debe a {pair.entityAName}:
                      </div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#059669' }}>
                        {formatCurrencyAmount(pair.bOwesA_EUR, 'EUR')} + {formatCurrencyAmount(pair.bOwesA_CLP, 'CLP')}
                      </div>
                    </div>
                  </div>

                  {/* Net Result Settlement Card */}
                  <div
                    style={{
                      backgroundColor: isEven ? '#f8fafc' : '#eff6ff',
                      border: `1px solid ${isEven ? '#e2e8f0' : '#bfdbfe'}`,
                      borderRadius: '10px',
                      padding: '0.85rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.5rem'
                    }}
                  >
                    {isEven ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748b', fontWeight: 700, fontSize: '0.85rem' }}>
                        <CheckCircle2 size={18} color="#10b981" /> Ambas deudas están completamente compensadas ($0 neto)
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span style={{ fontSize: '1.2rem' }}>{debtorEnt?.avatarIcon}</span>
                          <div>
                            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#1e40af', textTransform: 'uppercase' }}>
                              Solución de Neteo (1 solo pago):
                            </div>
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a' }}>
                              <strong>{debtorEnt?.name}</strong> debe pagar a <strong>{creditorEnt?.name}</strong>
                            </div>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0284c7' }}>
                            {formatCurrencyAmount(pair.netAmountEur, 'EUR')}
                          </div>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>
                            ó {formatCurrencyAmount(pair.netAmountClp, 'CLP')}
                          </div>
                        </div>
                      </>
                    )}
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
