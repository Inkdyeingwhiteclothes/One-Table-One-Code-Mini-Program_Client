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
    const tableNo = safeString(event.tableNo).trim();
    if (tableNo) {
      const result = await db.collection("tables").where({ tableNo }).limit(1).get();
      const table = result && result.data && result.data[0];
      if (!table) {
        return {
          success: false,
          errorCode: "TABLE_NOT_FOUND",
          errorMessage: "桌号不存在",
        };
      }
      return {
        success: true,
        data: [table],
      };
    }

    const result = await db.collection("tables").get();
    return {
      success: true,
      data: result.data || [],
    };
  } catch (err) {
    return {
      success: false,
      errorMessage: (err && err.message) || String(err),
    };
  }
};
