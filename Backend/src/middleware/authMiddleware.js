import User from '../models/User.js';
import { verifyAuthToken } from '../utils/jwt.js';
import { sendError } from '../utils/response.js';

export async function requireAuth(req, res, next) {
  try {
    let token = req.cookies?.ret_token || '';
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7).trim();
    }

    if (!token) {
      return sendError(res, 'Authentication required. Please sign in.', 401);
    }

    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub).lean();
    if (!user || user.status !== 'active') {
      return sendError(res, 'Session is no longer valid. Please sign in again.', 401);
    }

    req.user = user;
    return next();
  } catch (err) {
    return sendError(res, 'Session expired or invalid token. Please sign in again.', 401);
  }
}
