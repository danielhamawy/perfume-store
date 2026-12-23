const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { requireAdmin } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

// All /api/admin/* endpoints strictly enforce role = ADMIN (REQ-ADM-1 -> HTTP 403)
router.use(requireAdmin);

router.get('/overview', adminController.getOverview);

router.get('/perfumes', adminController.listPerfumes);
router.post('/perfumes', upload.single('image'), adminController.createPerfume);
router.put('/perfumes/:id', upload.single('image'), adminController.updatePerfume);
router.patch('/perfumes/:id/stock', adminController.updateStock);
router.delete('/perfumes/:id', adminController.archivePerfume);
router.patch('/perfumes/:id/restore', adminController.restorePerfume);

router.get('/categories', adminController.listCategories);
router.post('/categories', adminController.createCategory);
router.put('/categories/:id', adminController.updateCategory);
router.delete('/categories/:id', adminController.archiveCategory);
router.patch('/categories/:id/restore', adminController.restoreCategory);

router.get('/orders', adminController.listOrders);
router.put('/orders/:id/status', adminController.updateOrderStatus);

router.get('/promos', adminController.listPromos);
router.post('/promos', adminController.createPromo);
router.patch('/promos/:code/toggle', adminController.togglePromo);

router.get('/reviews', adminController.listReviews);
router.delete('/reviews/:id', adminController.deleteReview);

module.exports = router;
