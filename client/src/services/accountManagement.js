import api from './api.js';

const ROOT = '/api/admin-prodi';
const accountPath = (id) => `${ROOT}/accounts/${encodeURIComponent(id)}`;

async function read(path, config) {
  return (await api.get(path, config)).data.data;
}

export const fetchAccounts = (params, signal) => read(`${ROOT}/accounts`, { params, signal });
export const fetchAccount = (id, signal) => read(accountPath(id), { signal });
export const fetchManageableRoles = (signal) => read(`${ROOT}/manageable-roles`, { signal });
export async function changeAccountRole(id, { code, revoke }) {
  const path = `${accountPath(id)}/roles`;
  const response = revoke
    ? await api.post(`${path}/${encodeURIComponent(code)}/revoke`, {})
    : await api.post(path, { role_code: code });
  return response.data.data;
}
