const express = require('express');
const { register, login, createStaffAccount } = require('../controllers/authController');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/staff', auth, authorize('manager'), createStaffAccount);
router.get('/validate', auth, (req, res) => {
  // If we reach here, the token is valid (auth middleware passed)
  res.json({ 
    valid: true, 
    user: {
      _id: req.user._id,
      username: req.user.username,
      email: req.user.email,
      role: req.user.role,
      isWorking: req.user.isWorking
    }
  });
});

module.exports = router;
