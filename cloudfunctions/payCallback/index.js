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
    const outTradeNo = safeString(event.outTradeNo || event.out_trade_no).trim();
    if (!outTradeNo) {
      return { code: "FAIL", message: "missing outTradeNo" };
    }

    const returnCode = safeString(event.returnCode || event.return_code).toUpperCase();
    const resultCode = safeString(event.resultCode || event.result_code).toUpperCase();
    const paid = returnCode === "SUCCESS" && resultCode === "SUCCESS";

    const orderRes = await db.collection("orders").where({ outTradeNo }).limit(1).get();
    const order = orderRes && orderRes.data && orderRes.data[0];
    if (!order || !order._id) {
      return { code: "FAIL", message: "order not found" };
    }

    const updateData = {
      updatedAt: db.serverDate(),
      payChannel: "wechat",
      wxPayCallback: event,
    };
    if (paid) {
      updateData.payStatus = "PAID";
      updateData.orderStatus = "CONFIRMED";
      updateData.paidAt = db.serverDate();
    } else {
      updateData.payStatus = "UNPAID";
    }

    await db.collection("orders").doc(order._id).update({ data: updateData });
    return { code: "SUCCESS", message: "OK" };
  } catch (err) {
    return { code: "FAIL", message: (err && err.message) || String(err) };
  }
};

