/**
 * Creates role authorization middleware for the supplied roles.
 *
 * @param {...string} allowedRoles - Roles that may access the route.
 * @returns {import('express').RequestHandler} Role authorization middleware.
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!allowedRoles.includes(req.user.role)) return res.status(403).json({ error: 'Insufficient permissions' });
    next();
  };
}
