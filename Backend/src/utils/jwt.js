import jwt from 'jsonwebtoken';
import { env } from '../config/environment.js';

export function signAuthToken(payload, rememberMe = false) {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: rememberMe ? env.jwtRememberExpiresIn : env.jwtExpiresIn,
  });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

export function setAuthCookie(res, token, rememberMe = false) {
  const maxAgeMs = (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000;
  res.cookie('ret_token', token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSecure ? 'none' : 'lax',
    maxAge: maxAgeMs,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie('ret_token', {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSecure ? 'none' : 'lax',
    path: '/',
  });
}
