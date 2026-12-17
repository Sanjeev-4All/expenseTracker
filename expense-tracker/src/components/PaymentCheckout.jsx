import React, { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/auth-context';
import {
  createPaymentOrder,
  loadRazorpayScript,
  verifyPayment
} from '../utils/paymentApi';
import SandboxCheckoutModal from './SandboxCheckoutModal';

/**
 * PaymentCheckout Component
 * Securely launches Razorpay Checkout popup modal or Sandbox simulator
 */
const PaymentCheckout = ({
  isOpen,
  onClose,
  amount,
  plan,
  paymentType = 'wallet_topup',
  onSuccess,
  onFailure,
}) => {
  const { currentUser } = useContext(AuthContext);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sandboxModalOpen, setSandboxModalOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setSandboxModalOpen(false);
      setActiveOrder(null);
      setError('');
      setLoading(false);
      return;
    }

    const initiateCheckout = async () => {
      setLoading(true);
      setError('');

      try {
        // 1. Create Order on the Backend
        const order = await createPaymentOrder({
          amount,
          plan,
          paymentType,
        });

        if (!order || !order.orderId) {
          throw new Error('Failed to create payment order. Please try again.');
        }

        setActiveOrder(order);

        // 2. Check if Razorpay live SDK is available and key is configured
        const hasScript = await loadRazorpayScript();
        const isLiveKey =
          order.keyId &&
          !order.keyId.includes('mock') &&
          !order.keyId.includes('sandbox') &&
          !order.isSandbox;

        if (hasScript && isLiveKey && window.Razorpay) {
          // Open Real Razorpay Checkout modal
          const options = {
            key: order.keyId,
            amount: order.amountInPaise,
            currency: order.currency || 'INR',
            name: 'ExpenseTrack Technologies',
            description: paymentType === 'wallet_topup' ? 'Wallet Top-up' : `Plan: ${order.plan}`,
            order_id: order.orderId,
            prefill: {
              name: currentUser?.name || 'Account Holder',
              email: currentUser?.email || 'user@example.com',
            },
            theme: {
              color: '#4f46e5',
            },
            handler: async (response) => {
              try {
                const verifyRes = await verifyPayment({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  amount: order.amount,
                  plan: order.plan,
                  paymentType,
                  paymentMethod: 'UPI / Card',
                });

                if (onSuccess) onSuccess(verifyRes.payment, verifyRes.wallet);
              } catch (vErr) {
                if (onFailure) onFailure(vErr.message);
              } finally {
                onClose();
              }
            },
            modal: {
              ondismiss: () => {
                onClose();
              },
            },
          };

          const rzpInstance = new window.Razorpay(options);
          rzpInstance.on('payment.failed', (failResp) => {
            const msg = failResp.error?.description || 'Payment failed';
            if (onFailure) onFailure(msg);
            onClose();
          });
          rzpInstance.open();
        } else {
          // Open interactive sandbox checkout simulator for local dev testing
          setSandboxModalOpen(true);
        }
      } catch (err) {
        console.error('Checkout initiation error:', err);
        setError(err.message || 'Could not initiate checkout');
        if (onFailure) onFailure(err.message);
      } finally {
        setLoading(false);
      }
    };

    initiateCheckout();
  }, [isOpen]);

  // Handler for sandbox simulated checkout
  const handleSandboxSuccess = async (sandboxPayload) => {
    try {
      const verifyRes = await verifyPayment({
        ...sandboxPayload,
        amount: activeOrder?.amount,
        plan: activeOrder?.plan,
        paymentType,
      });

      setSandboxModalOpen(false);
      if (onSuccess) onSuccess(verifyRes.payment, verifyRes.wallet);
    } catch (err) {
      if (onFailure) onFailure(err.message);
    } finally {
      onClose();
    }
  };

  const handleSandboxFailure = (msg) => {
    setSandboxModalOpen(false);
    if (onFailure) onFailure(msg);
    onClose();
  };

  if (sandboxModalOpen && activeOrder) {
    return (
      <SandboxCheckoutModal
        isOpen={sandboxModalOpen}
        onClose={() => {
          setSandboxModalOpen(false);
          onClose();
        }}
        orderData={activeOrder}
        onSuccess={handleSandboxSuccess}
        onFailure={handleSandboxFailure}
      />
    );
  }

  return null;
};

export default PaymentCheckout;
