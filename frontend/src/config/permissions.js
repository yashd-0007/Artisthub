/**
 * Centralized Frontend RBAC & Route Permission Matrix.
 * Mirrors backend/app/core/permissions.py.
 */

export const VALID_ROLES = ['artist', 'producer', 'teacher', 'venue_owner', 'admin'];

export const ROLE_DEFAULT_HOME = {
  artist: '/dashboard/artist',
  producer: '/dashboard/producer',
  teacher: '/dashboard/teacher',
  venue_owner: '/dashboard/venue',
  admin: '/admin',
};

export const ROUTE_ACCESS = {
  '/discover': ['producer', 'admin'],
  '/browse': ['producer', 'admin'],
  '/projects': ['producer', 'admin'],
  '/saved-artists': ['producer', 'admin'],
  '/producer/settings': ['producer', 'admin'],
  '/dashboard/producer': ['producer', 'admin'],
  '/dashboard/artist': ['artist', 'admin'],
  '/me/profile': ['artist', 'admin'],
  '/artist/availability': ['artist', 'admin'],
  '/artist/settings': ['artist', 'admin'],
  '/dashboard/teacher': ['teacher', 'admin'],
  '/dashboard/venue': ['venue_owner', 'admin'],
  '/admin': ['admin'],
  '/billing': ['artist', 'producer', 'teacher', 'venue_owner', 'admin'],
  '/messages': ['artist', 'producer', 'teacher', 'venue_owner', 'admin'],
  '/notifications': ['artist', 'producer', 'teacher', 'venue_owner', 'admin'],
  '/casting-calls': ['artist', 'producer', 'admin'],
  '/auditions': ['artist', 'producer', 'admin'],
};

export const canAccessRoute = (role, path) => {
  if (!role) return false;
  if (role === 'admin') return true;
  const matchedPrefix = Object.keys(ROUTE_ACCESS).find((prefix) => path.startsWith(prefix));
  if (!matchedPrefix) return true;
  return ROUTE_ACCESS[matchedPrefix].includes(role);
};
