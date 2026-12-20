import * as authService from '../services/authService.js';
import { clearAuthCookie, setAuthCookie } from '../utils/jwt.js';
import { sendSuccess } from '../utils/response.js';

export async function login(req, res, next) {
  try {
    const result = await authService.loginUser({
      email: req.body.email,
      password: req.body.password,
      rememberMe: req.body.rememberMe,
      ipAddress: req.ip,
    });
    setAuthCookie(res, result.token, Boolean(req.body.rememberMe));
    return sendSuccess(res, result, 'Signed in successfully');
  } catch (err) {
    return next(err);
  }
}

export async function register(req, res, next) {
  try {
    const result = await authService.registerUser({ ...req.body, ipAddress: req.ip });
    setAuthCookie(res, result.token, false);
    return sendSuccess(res, result, 'Account created successfully', 201);
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const data = await authService.getSessionProfile(req.user._id);
    return sendSuccess(res, data, 'Session active');
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res) {
  clearAuthCookie(res);
  return sendSuccess(res, { loggedOut: true }, 'Signed out successfully');
}

export async function forgotPassword(req, res, next) {
  try {
    const data = await authService.requestPasswordReset(req.body.email);
    return sendSuccess(res, data, data.message);
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const data = await authService.resetPasswordWithToken(req.body);
    return sendSuccess(res, data, 'Password updated successfully');
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const data = await authService.changePassword(req.user._id, req.body);
    return sendSuccess(res, data, 'Password changed successfully');
  } catch (err) {
    return next(err);
  }
}
