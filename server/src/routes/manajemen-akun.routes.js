import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { authorizeRoles } from '../middlewares/authorize-roles.js';
import {
  addRoleController, getAccountController, listAccountsController, listManageableRolesController,
  listRoleHistoryController, revokeRoleController,
} from '../controllers/manajemen-akun.controller.js';

export function createAccountManagementRoutes({ prisma }) {
  const router = Router();
  router.use(['/accounts', '/manageable-roles'], authenticate(prisma), authorizeRoles('ADMIN_PRODI'));
  router.get('/accounts', listAccountsController(prisma));
  router.get('/accounts/:userId', getAccountController(prisma));
  router.get('/manageable-roles', listManageableRolesController(prisma));
  router.post('/accounts/:userId/roles', addRoleController(prisma));
  router.post('/accounts/:userId/roles/:roleCode/revoke', revokeRoleController(prisma));
  router.get('/accounts/:userId/role-history', listRoleHistoryController(prisma));
  return router;
}
