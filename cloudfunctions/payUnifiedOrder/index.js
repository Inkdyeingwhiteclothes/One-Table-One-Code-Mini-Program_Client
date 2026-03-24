const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function safeString(v) {
  return v === undefined || v === null ? "" : String(v);
}

function safeNumber(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

exports.main = async (event = {}) => {
  try {
    const orderId = safeString(event.orderId).trim();
    if (!orderId) {
      return { success: false, errorMessage: "缺少 orderId" };
    }

    const rowRes = await db.collection("orders").doc(orderId).get();
    const order = rowRes && rowRes.data;
    if (!order) {
      return { success: false, errorMessage: "订单不存在" };
    }

    const feeFromOrder = Math.max(1, Math.round(safeNumber(order.totalAmount, 0) * 100));
    const totalFee = Math.max(1, Math.round(safeNumber(event.totalFee, feeFromOrder)));
    if (totalFee !== feeFromOrder) {
      return { success: false, errorMessage: "支付金额与订单金额不一致" };
    }

    const subMchId = safeString(event.subMchId || process.env.WX_PAY_SUB_MCH_ID).trim();
    if (!subMchId) {
      return { success: false, errorMessage: "未配置微信支付商户号 subMchId" };
    }

    const now = Date.now();
    const outTradeNo = safeString(order.outTradeNo).trim() || `ORD_${orderId.slice(-12)}_${now}`;
    const envId = process.env.TCB_ENV || process.env.SCF_NAMESPACE || "";
    const functionName = safeString(event.callbackFunctionName).trim() || "payCallback";
    const body = safeString(event.body).trim() || `餐厅点餐订单-${orderId.slice(-6)}`;

    const unifiedRes = await cloud.cloudPay.unifiedOrder({
      body,
      outTradeNo,
      spbillCreateIp: "127.0.0.1",
      subMchId,
      totalFee,
      envId,
      functionName,
    });

    await db.collection("orders").doc(orderId).update({
      data: {
        outTradeNo,
        payChannel: "wechat",
        payStatus: safeString(order.payStatus).trim() || "UNPAID",
        updatedAt: db.serverDate(),
      },
    });

    return {
      success: true,
      orderId,
      outTradeNo,
      payment: unifiedRes && unifiedRes.payment ? unifiedRes.payment : null,
      raw: unifiedRes,
    };
  } catch (err) {
    return {
      success: false,
      errorMessage: (err && err.message) || String(err),
    };
  }
};

