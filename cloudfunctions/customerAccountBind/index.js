const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function safeString(v) {
  return v === undefined || v === null ? "" : String(v);
}

function makeCustomerNo() {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const rand = Math.floor(Math.random() * 9e5 + 1e5);
  return `C${datePart}${rand}`;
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

    const profileData = {
      nickName: safeString(userInfo.nickName).trim(),
      avatarUrl: safeString(userInfo.avatarUrl).trim(),
      gender: Number(userInfo.gender) || 0,
      country: safeString(userInfo.country).trim(),
      province: safeString(userInfo.province).trim(),
      city: safeString(userInfo.city).trim(),
      updatedAt: now,
    };

    const found = await db.collection("shop_customers").where({ openid }).limit(1).get();
    const existing = found && found.data && found.data[0];
    if (existing && existing._id) {
      await db.collection("shop_customers").doc(existing._id).update({
        data: profileData,
      });
      return {
        success: true,
        customerId: existing._id,
        customerNo: safeString(existing.customerNo).trim(),
        isNewCustomer: false,
      };
    }

    const customerNo = makeCustomerNo();
    const addRes = await db.collection("shop_customers").add({
      data: {
        openid,
        customerNo,
        source: "miniprogram_wechat",
        status: "ACTIVE",
        ...profileData,
        createdAt: now,
      },
    });

    return {
      success: true,
      customerId: addRes._id,
      customerNo,
      isNewCustomer: true,
    };
  } catch (err) {
    return {
      success: false,
      errorMessage: (err && err.message) || String(err),
    };
  }
};

