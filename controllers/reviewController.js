const Perfume = require('../models/Perfume');
const Review = require('../models/Review');

exports.listReviews = (req, res, next) => {
  try {
    const perfume = Perfume.findById(req.params.id, { includeInactive: false });
    if (!perfume) {
      return res.status(404).json({ error: 'Perfume not found.' });
    }

    const reviews = Review.findByPerfumeId(perfume.perfume_id);
    const avgRating = perfume.calculateAvgRating();

    let canReview = false;
    let alreadyReviewed = false;
    if (req.user && req.user.role === 'CUSTOMER') {
      alreadyReviewed = Review.existsForUserAndPerfume(req.user.user_id, perfume.perfume_id);
      canReview =
        !alreadyReviewed && Review.hasDeliveredPurchase(req.user.user_id, perfume.perfume_id);
    }

    res.json({
      reviews: reviews.map((r) => r.toJSON()),
      avg_rating: avgRating,
      review_count: reviews.length,
      can_review: canReview,
      already_reviewed: alreadyReviewed
    });
  } catch (err) {
    next(err);
  }
};

exports.createReview = (req, res, next) => {
  try {
    const perfume = Perfume.findById(req.params.id, { includeInactive: false });
    if (!perfume) {
      return res.status(404).json({ error: 'Perfume not found.' });
    }

    const { rating, comment = '' } = req.body || {};
    const review = req.user.writeReview(perfume, rating, comment);
    const avgRating = perfume.calculateAvgRating();
    const reviewCount = Review.findByPerfumeId(perfume.perfume_id).length;

    res.status(201).json({
      message: 'Review submitted successfully.',
      review: review.toJSON(),
      avg_rating: avgRating,
      review_count: reviewCount
    });
  } catch (err) {
    next(err);
  }
};
