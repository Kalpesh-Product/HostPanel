import React, { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import {
    getPendingPaymentVerifications,
    confirmTenantCreditRequestPayment,
} from '../../services/tenant-companies';
import PageShell from '../../components/page/PageShell';
import ModuleHeader from '../../components/page/ModuleHeader';
import DataTable, { type DataColumn } from '../../components/page/DataTable';
import UnitScopeSelector from '../../components/UnitScopeSelector';
import useUnitReadScope from '../../hooks/useUnitReadScope';

interface CreditRequest {
    id: string;
    tenantCompanyId: string;
    requestedCredits: number;
    approvedCredits: number;
    totalAmount: number;
    paymentTransactionId: string;
    paymentProofFileUrl: string;
    paymentSubmittedAt: string;
}

const PendingPaymentVerifications: React.FC = () => {
    const { unitScope, setUnitScope, isFounder, unitParams } = useUnitReadScope();
    const [requests, setRequests] = useState<CreditRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [confirming, setConfirming] = useState<string | null>(null);

    const fetchPendingPayments = async () => {
        try {
            const res = await getPendingPaymentVerifications(unitParams);
            setRequests(res.data?.data || []);
        } catch (error) {
            console.error('Error fetching pending payments:', error);
        } finally {
            setLoading(false);
        }
    };

    const confirmPayment = async (tenantCompanyId: string, requestId: string) => {
        setConfirming(requestId);
        try {
            await confirmTenantCreditRequestPayment(
                tenantCompanyId,
                requestId,
                { financeNote: 'Payment verified successfully.' }
            );
            alert('Payment confirmed successfully!');
            fetchPendingPayments(); // Refresh list
        } catch (error: any) {
            alert(error?.response?.data?.message || 'Failed to confirm payment');
        } finally {
            setConfirming(null);
        }
    };


    useEffect(() => {
        fetchPendingPayments();
    }, [unitScope, isFounder]); // eslint-disable-line react-hooks/exhaustive-deps

    const columns: DataColumn<CreditRequest>[] = [
        { key: 'tenantCompanyId', header: 'Tenant Company', render: (req) => req.tenantCompanyId },
        { key: 'requestedCredits', header: 'Requested', render: (req) => req.requestedCredits },
        { key: 'approvedCredits', header: 'Approved', render: (req) => req.approvedCredits },
        { key: 'totalAmount', header: 'Amount', render: (req) => `₹${req.totalAmount}` },
        { key: 'paymentTransactionId', header: 'Transaction ID', render: (req) => req.paymentTransactionId },
        {
            key: 'paymentProofFileUrl',
            header: 'Proof',
            render: (req) =>
                req.paymentProofFileUrl ? (
                    <a
                        href={req.paymentProofFileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                    >
                        View Proof
                    </a>
                ) : (
                    'N/A'
                ),
        },
        {
            key: 'paymentSubmittedAt',
            header: 'Submitted',
            render: (req) => new Date(req.paymentSubmittedAt).toLocaleDateString(),
        },
    ];

    return (
        <PageShell>
            <ModuleHeader
                icon={Wallet}
                title="Pending Payment Verifications"
                subtitle="Confirm tenant credit-request payments awaiting finance verification."
                actions={
                    isFounder ? (
                        <div data-tour="sales-pending-payments-unit-scope">
                            <UnitScopeSelector value={unitScope} onChange={setUnitScope} allowAllUnits={false} />
                        </div>
                    ) : null
                }
            />
            <DataTable
                columns={columns}
                rows={requests}
                rowKey={(req) => req.id}
                loading={loading}
                emptyText="No pending payments to verify."
                actions={(req) => (
                    <button
                        onClick={() => confirmPayment(req.tenantCompanyId, req.id)}
                        disabled={confirming === req.id}
                        className="bg-green-600 text-white px-4 py-1.5 rounded hover:bg-green-700 disabled:opacity-50"
                    >
                        {confirming === req.id ? 'Confirming...' : 'Confirm Payment'}
                    </button>
                )}
            />
        </PageShell>
    );
};

export default PendingPaymentVerifications;
