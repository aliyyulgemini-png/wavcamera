// controllers/owner/setting-controller.js
import settingService from "../../services/owner/setting-service.js";

const getOnline = async (req, res, next) => {
  try {
    res.status(200).json({ data: await settingService.getOnlineSetting() });
  } catch (e) {
    next(e);
  }
};

const updateOnline = async (req, res, next) => {
  try {
    res
      .status(200)
      .json({ data: await settingService.updateOnlineSetting(req.body) });
  } catch (e) {
    next(e);
  }
};

export default { getOnline, updateOnline };
