"use strict";
const common_vendor = require("../../common/vendor.js");
const _sfc_main = {
  __name: "pay-confirm",
  setup(__props) {
    const orderId = common_vendor.ref("");
    const amount = common_vendor.ref("0.00");
    const serviceMode = common_vendor.ref("pickup");
    const tableNo = common_vendor.ref("");
    const paying = common_vendor.ref(false);
    const selectedPayChannel = common_vendor.ref("wechat");
    common_vendor.onLoad((query) => {
      orderId.value = query && query.orderId ? decodeURIComponent(query.orderId) : "";
      amount.value = query && query.amount ? decodeURIComponent(query.amount) : "0.00";
      serviceMode.value = query && query.serviceMode ? decodeURIComponent(query.serviceMode) : "pickup";
      tableNo.value = query && query.tableNo ? decodeURIComponent(query.tableNo) : "";
      if (!orderId.value) {
        common_vendor.index.showToast({ title: "订单号缺失", icon: "none" });
        setTimeout(() => common_vendor.index.navigateBack(), 400);
      }
    });
    const modeText = common_vendor.computed(() => {
      if (serviceMode.value === "dine")
        return tableNo.value ? `堂食（桌号 ${tableNo.value}）` : "堂食";
      if (serviceMode.value === "delivery")
        return "外卖";
      return "自取";
    });
    function clearDraftAfterPaid() {
      try {
        common_vendor.index.setStorageSync("clearOrderCart", "1");
        common_vendor.index.removeStorageSync("checkoutDraft");
        common_vendor.index.setStorageSync("orderServiceMode", serviceMode.value);
      } catch (e) {
      }
    }
    function onConfirmPay() {
      if (!orderId.value || paying.value)
        return;
      if (selectedPayChannel.value !== "wechat") {
        common_vendor.index.showToast({ title: "支付宝暂未接入，请先使用微信支付", icon: "none" });
        return;
      }
      paying.value = true;
      common_vendor.index.showLoading({ title: "拉起微信支付...", mask: true });
      wx.cloud.callFunction({
        name: "payUnifiedOrder",
        data: {
          orderId: orderId.value,
          totalFee: Math.max(1, Math.round(Number(amount.value || 0) * 100))
        }
      }).then((res) => {
        const result = res && res.result ? res.result : {};
        if (!result.success) {
          common_vendor.index.showToast({
            title: result.errorMessage || "统一下单失败",
            icon: "none"
          });
          return;
        }
        const payment = result.payment || {};
        return new Promise((resolve, reject) => {
          wx.requestPayment({
            ...payment,
            success: resolve,
            fail: reject
          });
        }).then((payRes) => {
          return wx.cloud.callFunction({
            name: "ordersUpdateStatus",
            data: {
              orderId: orderId.value,
              payChannel: "wechat",
              outTradeNo: result.outTradeNo || "",
              transactionId: payRes && (payRes.transactionId || payRes.transaction_id) ? payRes.transactionId || payRes.transaction_id : "",
              payStatus: "PAID",
              orderStatus: "CONFIRMED"
            }
          });
        }).then((statusRes) => {
          const statusResult = statusRes && statusRes.result ? statusRes.result : {};
          if (!statusResult.success) {
            common_vendor.index.showToast({ title: statusResult.errorMessage || "支付结果回写失败", icon: "none" });
            return;
          }
          clearDraftAfterPaid();
          common_vendor.index.showToast({ title: "支付成功", icon: "success" });
          setTimeout(() => {
            common_vendor.index.reLaunch({ url: "/pages/order/order" });
          }, 500);
        }).catch((payErr) => {
          const errMsg = payErr && payErr.errMsg ? payErr.errMsg : "";
          const isCancel = errMsg.includes("cancel");
          common_vendor.index.showToast({
            title: isCancel ? "已取消支付" : "支付失败，请重试",
            icon: "none"
          });
          return wx.cloud.callFunction({
            name: "ordersUpdateStatus",
            data: {
              orderId: orderId.value,
              payChannel: "wechat",
              outTradeNo: result.outTradeNo || "",
              payStatus: "UNPAID",
              orderStatus: "CREATED"
            }
          });
        });
      }).catch((err) => {
        common_vendor.index.showToast({
          title: err && err.message ? err.message : "网络异常，请重试",
          icon: "none"
        });
      }).finally(() => {
        paying.value = false;
        common_vendor.index.hideLoading();
      });
    }
    function onCancelPay() {
      if (!orderId.value || paying.value)
        return;
      common_vendor.index.showModal({
        title: "取消支付",
        content: "确认暂不支付？订单将保留为未支付状态。",
        success: (res) => {
          if (!res.confirm)
            return;
          paying.value = true;
          common_vendor.index.showLoading({ title: "处理中...", mask: true });
          wx.cloud.callFunction({
            name: "ordersUpdateStatus",
            data: {
              orderId: orderId.value,
              payChannel: selectedPayChannel.value,
              payStatus: "UNPAID",
              orderStatus: "CREATED"
            }
          }).then((resp) => {
            const result = resp && resp.result ? resp.result : {};
            if (!result.success) {
              common_vendor.index.showToast({
                title: result.errorMessage || "取消失败",
                icon: "none"
              });
              return;
            }
            common_vendor.index.showToast({ title: "已取消支付", icon: "none" });
            setTimeout(() => {
              common_vendor.index.navigateBack();
            }, 400);
          }).catch((err) => {
            common_vendor.index.showToast({
              title: err && err.message ? err.message : "网络异常，请重试",
              icon: "none"
            });
          }).finally(() => {
            paying.value = false;
            common_vendor.index.hideLoading();
          });
        }
      });
    }
    return (_ctx, _cache) => {
      return {
        a: common_vendor.t(orderId.value),
        b: common_vendor.t(modeText.value),
        c: selectedPayChannel.value === "wechat" ? 1 : "",
        d: common_vendor.o(($event) => selectedPayChannel.value = "wechat", "f6"),
        e: selectedPayChannel.value === "alipay" ? 1 : "",
        f: common_vendor.o(($event) => selectedPayChannel.value = "alipay", "5d"),
        g: common_vendor.t(amount.value),
        h: common_vendor.t(paying.value ? "支付中..." : `确认${selectedPayChannel.value === "wechat" ? "微信" : "支付宝"}支付`),
        i: common_vendor.o(onConfirmPay, "de"),
        j: common_vendor.o(onCancelPay, "9c")
      };
    };
  }
};
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-2afbe32c"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/pay-confirm/pay-confirm.js.map
