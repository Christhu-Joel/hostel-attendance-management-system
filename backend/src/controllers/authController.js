const authService = require('../services/authService');
const { asyncHandler } = require('../utils/errors');

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  res.json({
    success: true,
    message: 'Login successful.',
    ...result
  });
});

const getProfile = asyncHandler(async (req, res) => {
  const warden = await authService.getProfile(req.warden.id);
  res.json({
    success: true,
    warden
  });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.warden.id);
  res.json({
    success: true,
    message: 'Logged out successfully.'
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { token } = await authService.changePassword(req.warden.id, req.body);
  res.json({
    success: true,
    message: 'Password updated successfully.',
    token
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.forgotPassword(req.body);
  res.json({
    success: true,
    ...result
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  res.json({
    success: true,
    message: 'Password has been reset successfully. Please log in with your new password.'
  });
});

module.exports = {
  login,
  getProfile,
  logout,
  changePassword,
  forgotPassword,
  resetPassword
};
