// backend/routes/promoRoutes.js
const express = require('express');
const router = express.Router();
const promoController = require('../controllers/promoController');

router.get('/', promoController.getAllPromos);
router.post('/', promoController.createPromo);
router.post('/validate', promoController.validatePromo);
router.patch('/:code/status', promoController.togglePromoStatus);
router.delete('/:code', promoController.deletePromo);

module.exports = router;