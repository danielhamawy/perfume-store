const Perfume = require('../models/Perfume');
const Category = require('../models/Category');

exports.listCategories = (req, res, next) => {
  try {
    const categories = Category.findAll(false);
    res.json({ categories: categories.map((c) => c.toJSON()) });
  } catch (err) {
    next(err);
  }
};

exports.listPerfumes = (req, res, next) => {
  try {
    const { q = '', category = '', concentration = '', minPrice = '', maxPrice = '' } = req.query;
    const perfumes = Perfume.findAll({
      keyword: q,
      category,
      concentration,
      minPrice,
      maxPrice,
      includeInactive: false
    });
    res.json({ perfumes: perfumes.map((p) => p.toJSON()) });
  } catch (err) {
    next(err);
  }
};

exports.getPerfume = (req, res, next) => {
  try {
    const perfume = Perfume.findById(req.params.id, { includeInactive: false });
    if (!perfume) {
      return res.status(404).json({ error: 'Perfume not found.' });
    }
    res.json({ perfume: perfume.toJSON() });
  } catch (err) {
    next(err);
  }
};

exports.scentQuiz = (req, res, next) => {
  try {
    const { occasion = '', scentFamily = '', intensity = '', budget = '' } = req.body || {};
    const result = Perfume.recommendForQuiz({
      occasion,
      scentFamily,
      intensity,
      budget
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
};
