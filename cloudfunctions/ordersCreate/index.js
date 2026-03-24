const cloud = require("wx-server-sdk");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();
const MONEY_EPSILON = 0.01;

function safeString(v) {
  return v === undefined || v === null ? "" : String(v);
}

function safeNumber(v, fallback = 0) {
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function roundMoney(v) {
  return Math.round(safeNumber(v, 0) * 100) / 100;
}

function almostEqualMoney(a, b) {
  return Math.abs(roundMoney(a) - roundMoney(b)) <= MONEY_EPSILON;
}

function normalizeItemGroups(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  if (Array.isArray(items[0])) {
    return items.filter((group) => Array.isArray(group));
  }
  const groups = [];
  for (let i = 0; i + 6 < items.length; i += 7) {
    groups.push(items.slice(i, i + 7));
  }
  return groups;
}

function validateItems(items) {
  const groups = normalizeItemGroups(items);
  if (!groups.length) {
    return { ok: false, errorMessage: "items 格式无效" };
  }

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    if (group.length < 7) {
      return { ok: false, errorMessage: `items[${i}] 字段不完整` };
    }
    const quantity = safeNumber(group[2], NaN);
    const price = safeNumber(group[3], NaN);
    const subtotal = safeNumber(group[5], NaN);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { ok: false, errorMessage: `items[${i}] quantity 必须大于 0` };
    }
    if (!Number.isFinite(price) || price < 0) {
      return { ok: false, errorMessage: `items[${i}] price 必须大于等于 0` };
    }
    if (!Number.isFinite(subtotal) || subtotal < 0) {
      return { ok: false, errorMessage: `items[${i}] subtotal 必须大于等于 0` };
    }

    const expectedSubtotal = roundMoney(quantity * price);
    if (!almostEqualMoney(subtotal, expectedSubtotal)) {
      return { ok: false, errorMessage: `items[${i}] subtotal 与 quantity*price 不一致` };
    }
  }
  return { ok: true, groups };
}

function computeAmountFromItems(items) {
  if (!Array.isArray(items) || items.length === 0) return 0;

  let sum = 0;

  const groups = normalizeItemGroups(items);
  for (const group of groups) {
    const amount = safeNumber(group[5], 0);
    sum += amount;
  }
  return roundMoney(sum);
}

function shouldSetPaidAt(payStatus) {
  const p = safeString(payStatus).toUpperCase();
  return p.includes("PAID");
}

function shouldSetCancelledAt(orderStatus) {
  const s = safeString(orderStatus).toUpperCase();
  return s.includes("CANCEL");
}

function shouldSetCompletedAt(orderStatus) {
  const s = safeString(orderStatus).toUpperCase();
  return s.includes("COMPLETE");
}

async function increaseTableOrderCount(tableNo, now) {
  const trimmedTableNo = safeString(tableNo).trim();
  console.log('[increaseTableOrderCount] 开始处理桌号:', trimmedTableNo);
  if (!trimmedTableNo) return { success: false, reason: "empty_table_no" };

  try {
    const tableRes = await db.collection("tables").where({ tableNo: trimmedTableNo }).limit(1).get();
    console.log('[increaseTableOrderCount] 查询 tables 结果:', JSON.stringify(tableRes));
    const current = tableRes && tableRes.data && tableRes.data[0];

    if (current && current._id) {
      const prevCount = safeNumber(current.ordercout, 0);
      const nextCount = prevCount + 1;
      console.log(`[increaseTableOrderCount] 更新已有桌号: _id=${current._id}, 原计次=${prevCount}, 新计次=${nextCount}`);

      const updateRes = await db.collection("tables").doc(current._id).update({
        data: {
          ordercout: nextCount,
          updatedAt: now,
        },
      });
      console.log('[increaseTableOrderCount] 更新操作结果:', JSON.stringify(updateRes));
      return { success: true, action: "updated", tableId: current._id, ordercout: nextCount };
    }

    console.log('[increaseTableOrderCount] 未找到匹配桌号，尝试创建新记录');
    const addRes = await db.collection("tables").add({
      data: {
        tableNo: trimmedTableNo,
        ordercout: 1,
        createdAt: now,
        updatedAt: now,
      },
    });
    console.log('[increaseTableOrderCount] 创建新记录结果:', JSON.stringify(addRes));
    return { success: true, action: "created", tableId: addRes._id, ordercout: 1 };
  } catch (err) {
    console.error('[increaseTableOrderCount] 执行异常:', err);
    throw err;
  }
}

exports.main = async (event = {}) => {
  try {
    const tableNo = safeString(event.tableNo).trim();
    if (!tableNo) {
      return { success: false, errorCode: "INVALID_PARAM", errorMessage: "缺少 tableNo" };
    }

    const items = event.items;
    if (!Array.isArray(items) || items.length === 0) {
      return { success: false, errorCode: "INVALID_PARAM", errorMessage: "缺少 items" };
    }
    const itemsValidation = validateItems(items);
    if (!itemsValidation.ok) {
      return { success: false, errorCode: "INVALID_PARAM", errorMessage: itemsValidation.errorMessage };
    }

    // 小程序订单由小程序端创建，云端从上下文获取 openid
    const wxContext = cloud.getWXContext();
    const openid = safeString(wxContext.OPENID).trim();
    if (!openid) {
      return { success: false, errorCode: "UNAUTHORIZED", errorMessage: "用户身份无效，请重新进入小程序" };
    }

    const payStatus = safeString(event.payStatus).trim() || "UNPAID";
    const orderStatus = safeString(event.orderStatus).trim() || "CREATED";
    const orderType = safeString(event.orderType).trim() || "DINE_IN";
    const scene = safeString(event.scene).trim();

    const discountAmount = event.discountAmount === undefined || event.discountAmount === null ? 0 : safeNumber(event.discountAmount, 0);

    const computedAmount = computeAmountFromItems(items);
    const hasClientTotalAmount = !(event.totalAmount === undefined || event.totalAmount === null || event.totalAmount === "");
    const clientTotalAmount = safeNumber(event.totalAmount, computedAmount);
    if (hasClientTotalAmount && !almostEqualMoney(clientTotalAmount, computedAmount)) {
      return { success: false, errorCode: "AMOUNT_MISMATCH", errorMessage: "totalAmount 与 items 计算金额不一致" };
    }
    const totalAmount = roundMoney(hasClientTotalAmount ? clientTotalAmount : computedAmount);

    const clientRequestId = safeString(event.clientRequestId).trim();
    if (clientRequestId) {
      const idempotentRes = await db
        .collection("orders")
        .where({ openid, tableNo, clientRequestId })
        .limit(1)
        .get();
      const existing = idempotentRes && idempotentRes.data && idempotentRes.data[0];
      if (existing && existing._id) {
        return {
          success: true,
          orderId: existing._id,
          _id: existing._id,
          idempotentHit: true,
        };
      }
    }

    const now = db.serverDate();

    const data = {
      tableNo,
      openid,
      items,
      totalAmount,
      discountAmount,
      payStatus,
      orderStatus,
      orderType,
      scene,
      clientRequestId,
      createdAt: now,
      updatedAt: now,
    };

    // 按“新状态”写入时间字段
    if (shouldSetPaidAt(payStatus)) data.paidAt = now;
    if (shouldSetCancelledAt(orderStatus)) data.cancelledAt = now;
    if (shouldSetCompletedAt(orderStatus)) data.completedAt = now;

    const addRes = await db.collection("orders").add({ data });
    console.log('[main] 订单创建成功, _id:', addRes._id);

    let tableCounter;
    try {
      console.log('[main] 准备调用 increaseTableOrderCount, tableNo:', tableNo);
      tableCounter = await increaseTableOrderCount(tableNo, now);
      console.log('[main] increaseTableOrderCount 返回结果:', JSON.stringify(tableCounter));
    } catch (e) {
      console.error('[main] increaseTableOrderCount 执行失败:', e);
      tableCounter = {
        success: false,
        reason: (e && e.message) || String(e),
      };
    }

    const result = {
      success: true,
      orderId: addRes._id,
      _id: addRes._id,
      tableCounter,
    };
    console.log('[main] 最终返回结果:', JSON.stringify(result));
    return result;
  } catch (err) {
    return {
      success: false,
      errorMessage: (err && err.message) || String(err),
    };
  }
};

