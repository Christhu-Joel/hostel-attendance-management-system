const dashboardModel = require('../models/dashboardModel');
const { asyncHandler } = require('../utils/errors');
const { validateDate } = require('../utils/validators');

const getDashboard = asyncHandler(async (req, res) => {
  const todayDate = req.query.date
    ? validateDate(req.query.date, 'dashboard date')
    : new Date().toISOString().slice(0, 10);

  const data = await dashboardModel.getDashboardStats(todayDate);
  res.json({
    success: true,
    data
  });
});

module.exports = {
  getDashboard
};
