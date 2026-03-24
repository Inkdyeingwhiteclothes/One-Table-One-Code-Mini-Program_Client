const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function safeString(v) {
  return v === undefined || v === null ? "" : String(v);
}

exports.main = async (event = {}) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = safeString(wxContext.OPENID).trim();
    if (!openid) {
      return { success: false, errorMessage: "未获取到 openid" };
    }

    const userInfo = event.userInfo && typeof event.userInfo === "object" ? event.userInfo : {};
    const now = db.serverDate();

    const profile = {
      nickName: safeString(userInfo.nickName).trim(),
      avatarUrl: safeString(userInfo.avatarUrl).trim(),
      gender: Number(userInfo.gender) || 0,
      country: safeString(userInfo.country).trim(),
      province: safeString(userInfo.province).trim(),
      city: safeString(userInfo.city).trim(),
      language: safeString(userInfo.language).trim(),
      updatedAt: now,
    };

    const found = await db.collection("user").where({ openid }).limit(1).get();
    const existing = found && found.data && found.data[0];

    if (existing && existing._id) {
      await db.collection("user").doc(existing._id).update({
        data: profile,
      });
      return {
        success: true,
        openid,
        userId: existing._id,
        isNewUser: false,
      };
    }

    const addRes = await db.collection("user").add({
      data: {
        openid,
        ...profile,
        createdAt: now,
      },
    });
    return {
      success: true,
      openid,
      userId: addRes._id,
      isNewUser: true,
    };
  } catch (err) {
    return {
      success: false,
      errorMessage: (err && err.message) || String(err),
    };
  }
};

