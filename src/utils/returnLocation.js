const roleRoutes = {
  attendee: '/attendee',
  organizer: '/organizer',
  exhibitor: '/exhibitor'
};

export function getSafeReturnLocation(from) {
  if (typeof from === 'string') {
    return from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/\\') ? from : '/';
  }

  if (!from || typeof from.pathname !== 'string') return '/';
  if (!from.pathname.startsWith('/') || from.pathname.startsWith('//') || from.pathname.startsWith('/\\')) return '/';

  return {
    pathname: from.pathname,
    search: typeof from.search === 'string' ? from.search : '',
    hash: typeof from.hash === 'string' ? from.hash : ''
  };
}

export function getPostAuthDestination(user, from) {
  return user?.role === 'attendee'
    ? getSafeReturnLocation(from)
    : roleRoutes[user?.role] || '/';
}
