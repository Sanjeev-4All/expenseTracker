const crypto = require('crypto');
const User = require('../models/User');
const {
  sendWelcomeEmail,
  sendEmailVerificationEmail,
  sendPasswordResetEmail,
} = require('../services/emailService');

// @desc Register user
// @route POST /api/auth/register
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (typeof name !== 'string' || !name.trim() ||
        typeof email !== 'string' || !email.trim() ||
        typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email and password',
      });
    }
    const normalizedEmail = email.toLowerCase().trim();
    if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address' });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email already exists',
      });
    }

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
    });
    const verificationToken = user.getEmailVerificationToken();
    await user.save({ validateBeforeSave: false });

    const token = user.generateAuthToken();

    // Trigger Welcome Email in background (non-blocking)
    sendWelcomeEmail({ user }).catch((err) => {
      console.warn('Welcome email could not be delivered:', err.code || 'EMAIL_DELIVERY_FAILED');
    });
    sendEmailVerificationEmail({ user, verificationToken }).then((delivery) => {
      if (!delivery?.success) {
        console.warn('Email verification message could not be delivered:', delivery?.error || 'EMAIL_DELIVERY_FAILED');
      }
    }).catch((err) => {
      console.warn('Email verification message could not be delivered:', err.code || 'EMAIL_DELIVERY_FAILED');
    });

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during registration',
    });
  }
};

const verifyEmail = async (req, res) => {
  try {
    const { token } = req.body || {};
    if (typeof token !== 'string' || !/^[a-f\d]{64}$/i.test(token)) {
      return res.status(400).json({ success: false, message: 'A valid email verification token is required' });
    }
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpire: { $gt: Date.now() },
    }).select('+emailVerificationToken +emailVerificationExpire');
    if (!user) {
      return res.status(400).json({ success: false, message: 'This verification link is invalid or expired. Request a new one.' });
    }
    user.emailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpire = undefined;
    await user.save({ validateBeforeSave: false });
    return res.status(200).json({ success: true, message: 'Email address verified. Email notifications are now available.' });
  } catch (error) {
    console.error('Email verification failed:', error.code || 'EMAIL_VERIFICATION_FAILED');
    return res.status(500).json({ success: false, message: 'Could not verify this email address' });
  }
};

const resendEmailVerification = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.emailVerified) {
      return res.status(400).json({ success: false, message: 'This email address is already verified' });
    }
    const verificationToken = user.getEmailVerificationToken();
    await user.save({ validateBeforeSave: false });
    const delivery = await sendEmailVerificationEmail({ user, verificationToken });
    if (!delivery?.success) {
      return res.status(502).json({
        success: false,
        message: delivery?.error || 'Could not send the verification email',
      });
    }
    return res.status(200).json({ success: true, message: 'A new verification link has been sent to your email address' });
  } catch (error) {
    console.error('Could not resend verification email:', error.code || 'EMAIL_VERIFICATION_FAILED');
    return res.status(500).json({ success: false, message: 'Could not send the verification email' });
  }
};

// @desc Login user
// @route POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    const token = user.generateAuthToken();

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during login',
    });
  }
};

// @desc Get current user profile
// @route GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc Forgot password - generate reset token & email link
// @route POST /api/auth/forgot-password
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your registered email address',
      });
    }
    if (typeof email !== 'string' || email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    const genericResetMessage =
      'If an account exists with that email address, a password reset link has been dispatched.';

    // Always respond with a generic message to prevent email enumeration
    if (!user) {
      return res.status(200).json({
        success: true,
        message: genericResetMessage,
      });
    }

    // Generate secure token & hash in DB
    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    // Dispatch email
    try {
      const delivery = await sendPasswordResetEmail({ user, resetToken });
      if (!delivery?.success) {
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save({ validateBeforeSave: false });
        return res.status(200).json({ success: true, message: genericResetMessage });
      }

      res.status(200).json({
        success: true,
        message: genericResetMessage,
      });
    } catch (emailErr) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });

      console.warn('Password reset email delivery failed');
      return res.status(200).json({ success: true, message: genericResetMessage });
    }
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during forgot password',
    });
  }
};

// @desc Reset password using token
// @route POST /api/auth/reset-password
const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    if (typeof token !== 'string' || !/^[a-f\d]{64}$/i.test(token) ||
        typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'A valid reset token and new password are required',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }

    // Hash token to compare with database
    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    }).select('+password +resetPasswordToken +resetPasswordExpire');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset token. Please request a new one.',
      });
    }

    // Set new password
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    const authToken = user.generateAuthToken();

    res.status(200).json({
      success: true,
      message: 'Password has been reset successfully. You are now logged in.',
      token: authToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during password reset',
    });
  }
};

module.exports = {
  register,
  login,
  getMe,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendEmailVerification,
};
