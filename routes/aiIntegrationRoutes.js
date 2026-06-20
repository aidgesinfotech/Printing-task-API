const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/aiIntegrationController');
const chatCtrl = require('../controllers/aiDesignChatController');
const { auth } = require('../middlewares/auth');

router.get('/schema', ctrl.getSchema);
router.get('/status', auth, ctrl.getStatus);

router.get('/providers', auth, ctrl.listProviders);
router.put('/providers/:id', auth, ctrl.updateProvider);

router.get('/credentials', auth, ctrl.listCredentials);
router.post('/credentials', auth, ctrl.createCredential);
router.post('/credentials/:id/test', auth, ctrl.testCredential);
router.put('/credentials/:id', auth, ctrl.updateCredential);
router.delete('/credentials/:id', auth, ctrl.deleteCredential);

router.get('/routing-stats', auth, ctrl.getRoutingStats);
router.get('/usage/summary', auth, ctrl.getUsageSummary);
router.get('/usage/customers', auth, ctrl.getCustomerUsage);
router.get('/usage/audit-log', auth, ctrl.getAuditLog);
router.post('/chat', auth, ctrl.chat);
router.post('/design/generate', auth, ctrl.generateDesign);

router.get('/chats/store', auth, chatCtrl.getChatStore);
router.post('/chats/threads', auth, chatCtrl.createThread);
router.put('/chats/threads/:publicId', auth, chatCtrl.renameThread);
router.delete('/chats/threads/:publicId', auth, chatCtrl.deleteThread);
router.put('/chats/active', auth, chatCtrl.setActiveThread);
router.put('/chats/threads/:publicId/messages', auth, chatCtrl.syncThreadMessages);
router.post('/chats/migrate-scope', auth, chatCtrl.migrateScope);

module.exports = router;
