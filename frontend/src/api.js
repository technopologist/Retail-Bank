// Talks to the Express API served by the same origin. Session is an httpOnly cookie.
async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const login = (username, password) => call('POST', '/api/login', { username, password });
export const logout = () => call('POST', '/api/logout');
export const me = () => call('GET', '/api/me');
export const getAccounts = () => call('GET', '/api/accounts');
export const getProfile = () => call('GET', '/api/profile');
export const submitAddressChange = (address) => call('POST', '/api/address-requests', address);
export const listAddressRequests = () => call('GET', '/api/address-requests');
export const submitChequebookRequest = ({ accountId, leaves }) =>
  call('POST', '/api/chequebook-requests', { accountId, leaves });
export const listChequebookRequests = () => call('GET', '/api/chequebook-requests');
export const askSupport = (question) => call('POST', '/api/support', { question });
