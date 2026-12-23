const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');

router.get('/', cartController.getCart);
router.post('/items', cartController.addItem);
router.put('/items/:perfumeId', cartController.updateItem);
router.delete('/items/:perfumeId', cartController.removeItem);
router.post('/sync', cartController.syncCart);

module.exports = router;
