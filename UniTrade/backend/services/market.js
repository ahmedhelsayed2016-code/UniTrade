import mongoose from 'mongoose';
export function fail(status, message) { throw Object.assign(new Error(message), { status }); }
export const same = (a,b) => String(a?._id ?? a) === String(b?._id ?? b);
export function id(value) { if (typeof value !== 'string' || !mongoose.isObjectIdOrHexString(value)) fail(400,'Invalid ID.'); return value; }
export function text(value, max, label, optional = false) {
  if (optional && value === undefined) return '';
  if (typeof value !== 'string' || (!optional && !value.trim()) || value.trim().length > max) fail(400,`Enter a valid ${label} (max ${max} characters).`);
  return value.trim();
}
export function number(value, min, max, label, integer = false) {
  if ((typeof value !== 'number' && typeof value !== 'string') || (typeof value === 'string' && !value.trim())) fail(400,`Invalid ${label}.`);
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) fail(400,`Invalid ${label}.`);
  return n;
}
export const money = n => Math.round(n * 100) / 100;
export const publicStudent = 'firstName lastName username university';
export async function transaction(fn) { return mongoose.connection.transaction(fn); }
export function marketErrors(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request too large.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON.' });
  if (error.status && error.status < 500) return res.status(error.status).json({ message: error.message });
  if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Invalid input.' });
  if (error.name === 'VersionError' || error.code === 11000) return res.status(409).json({ message: 'Data changed. Refresh and retry.' });
  console.error('Marketplace error:', error.name, error.code ?? '');
  return res.status(500).json({ message: 'Could not complete the request.' });
}
