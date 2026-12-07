import {
  AccountManagementError, changeDosenRole, getDosenAccount, listDosenAccounts, listManageableRoles, listRoleHistory,
} from '../services/manajemen-akun.service.js';
import { MasterDosenError } from '../services/dosen.service.js';

const MAX_INT = 2_147_483_647;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 150;
const MAX_REASON_LENGTH = 500;
const ACCOUNT_STATUSES = ['AKTIF', 'NONAKTIF'];

function invalid() {
  return new AccountManagementError(400, 'VALIDATION_ERROR', 'Input manajemen akun tidak valid.');
}

function positiveInteger(value) {
  const parsed = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : 0;
  if (!parsed || parsed > MAX_INT) throw invalid();
  return parsed;
}

function parsePage(query, filters = []) {
  const allowed = ['page', 'limit', ...filters];
  if (Object.keys(query).some((key) => !allowed.includes(key))) throw invalid();
  const page = positiveInteger(query.page ?? '1');
  const limit = positiveInteger(query.limit ?? '20');
  if (limit > MAX_LIMIT || (page - 1) * limit > MAX_INT) throw invalid();
  return { page, limit };
}

function parseAccountsQuery(query) {
  const page = parsePage(query, ['type', 'search', 'status']);
  const { type = 'DOSEN', search = '', status } = query;
  if (type !== 'DOSEN' || typeof search !== 'string' || search.length > MAX_SEARCH_LENGTH ||
      (status !== undefined && !ACCOUNT_STATUSES.includes(status))) throw invalid();
  return { ...page, search: search.trim(), status };
}

function parseRoleChange(request, revoke) {
  const body = request.body ?? (revoke ? {} : undefined);
  const allowed = revoke ? ['reason'] : ['reason', 'role_code'];
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some((key) => !allowed.includes(key))) throw invalid();
  const defaultReason = revoke ? 'Dicabut melalui Manajemen Akun.' : 'Ditambahkan melalui Manajemen Akun.';
  const reason = body.reason === undefined ? defaultReason : typeof body.reason === 'string' ? body.reason.trim() : '';
  const roleCode = revoke ? request.params.roleCode : body.role_code;
  if (!reason || reason.length > MAX_REASON_LENGTH || typeof roleCode !== 'string' ||
      !/^[A-Z][A-Z0-9_]{0,29}$/.test(roleCode)) throw invalid();
  return { actorUserId: request.auth.user.id, userId: positiveInteger(request.params.userId), roleCode, reason, revoke };
}

function send(action, status = 200) {
  return async (request, response, next) => {
    try {
      const data = await action(request);
      response.status(status).json({ success: true, data });
    } catch (error) {
      if (error instanceof AccountManagementError || error instanceof MasterDosenError) {
        response.status(error.status).json({ success: false, error: { code: error.code, message: error.message } });
      } else next(error);
    }
  };
}

export const listAccountsController = (db) => send((request) => listDosenAccounts(db, parseAccountsQuery(request.query)));
export const getAccountController = (db) => send((request) => getDosenAccount(db, positiveInteger(request.params.userId)));
export const listManageableRolesController = (db) => send(() => listManageableRoles(db));
export const listRoleHistoryController = (db) => send((request) =>
  listRoleHistory(db, positiveInteger(request.params.userId), parsePage(request.query)));
export const addRoleController = (db) => send((request) => changeDosenRole(db, parseRoleChange(request, false)), 201);
export const revokeRoleController = (db) => send((request) => changeDosenRole(db, parseRoleChange(request, true)));
