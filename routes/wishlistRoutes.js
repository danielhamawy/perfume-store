const express = require('express');
const router = express.Router();
const wishlistController = require('../controllers/wishlistController');
const { requireCustomer } = require('../middleware/auth');

router.use(requireCustomer);

router.get('/', wishlistController.getWishlist);
router.post('/toggle', wishlistController.toggleWishlist);
router.post('/:perfumeId/move-to-cart', wishlistController.moveToCart);

module.exports = router;
