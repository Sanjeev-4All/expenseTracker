const Subscription = require('../models/Subscription');
const { SUBSCRIPTION_PLANS } = require('../services/paymentService');

/**
 * @desc Get currently logged-in user's subscription
 * @route GET /api/subscriptions/me
 * @access Private
 */
const getMySubscription = async (req, res) => {
  try {
    let subscription = await Subscription.findOne({ userId: req.user.id })
      .populate('lastPaymentId', 'amount currency createdAt receiptNumber gatewayPaymentId');

    // If no subscription recorded yet, generate default Free plan
    if (!subscription) {
      subscription = await Subscription.create({
        userId: req.user.id,
        plan: 'Free',
        status: 'active',
        startDate: new Date(),
        expiryDate: null,
        features: SUBSCRIPTION_PLANS.Free.features,
      });
    }

    // Check if expired
    let isExpired = false;
    let daysRemaining = null;

    if (subscription.expiryDate) {
      const now = new Date();
      const expiry = new Date(subscription.expiryDate);
      const diffTime = expiry - now;
      daysRemaining = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

      if (diffTime <= 0 && subscription.status === 'active') {
        subscription.status = 'expired';
        await subscription.save();
        isExpired = true;
      }
    }

    res.status(200).json({
      success: true,
      subscription: {
        ...subscription.toObject(),
        isActive: subscription.plan === 'Free' ? true : !isExpired && subscription.status === 'active',
        daysRemaining,
      },
      availablePlans: SUBSCRIPTION_PLANS,
    });
  } catch (error) {
    console.error('Error getting subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve subscription profile',
    });
  }
};

/**
 * @desc Cancel active subscription
 * @route POST /api/subscriptions/cancel
 * @access Private
 */
const cancelSubscription = async (req, res) => {
  try {
    const { reason = 'User requested cancellation' } = req.body;

    const subscription = await Subscription.findOne({ userId: req.user.id });

    if (!subscription || subscription.plan === 'Free') {
      return res.status(400).json({
        success: false,
        message: 'No active paid subscription found to cancel.',
      });
    }

    if (subscription.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Subscription is already cancelled.',
      });
    }

    subscription.status = 'cancelled';
    subscription.autoRenew = false;
    subscription.cancellationDate = new Date();
    subscription.cancellationReason = reason;
    await subscription.save();

    res.status(200).json({
      success: true,
      message: 'Subscription cancelled. You will retain premium access until the current billing cycle expires.',
      subscription,
    });
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to cancel subscription',
    });
  }
};

/**
 * @desc Get all public pricing plans
 * @route GET /api/subscriptions/plans
 * @access Public
 */
const getPublicPlans = (req, res) => {
  res.status(200).json({
    success: true,
    plans: SUBSCRIPTION_PLANS,
  });
};

module.exports = {
  getMySubscription,
  cancelSubscription,
  getPublicPlans,
};
