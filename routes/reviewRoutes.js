const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { requireCustomer } = require('../middleware/auth');

router.get('/perfumes/:id/reviews', reviewController.listReviews);
router.post('/perfumes/:id/reviews', requireCustomer, reviewController.createReview);

module.exports = router;
