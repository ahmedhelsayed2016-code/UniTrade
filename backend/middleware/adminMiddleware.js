export function requireModerator(req, res, next) {
  if (req.student.role !== 'moderator') return res.status(403).json({ message: 'Moderator access required.' });
  next();
}
