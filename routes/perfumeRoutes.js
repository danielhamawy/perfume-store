const express = require('express');
const router = express.Router();
const perfumeController = require('../controllers/perfumeController');

router.get('/categories', perfumeController.listCategories);
router.get('/perfumes', perfumeController.listPerfumes);
router.post('/perfumes/quiz', perfumeController.scentQuiz);
router.get('/perfumes/:id', perfumeController.getPerfume);

module.exports = router;
