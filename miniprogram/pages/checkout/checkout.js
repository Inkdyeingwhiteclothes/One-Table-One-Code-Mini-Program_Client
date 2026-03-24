"use strict";
const common_vendor = require("../../common/vendor.js");
const packFee = "0.00";
function createClientRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
const _sfc_main = {
  __name: "checkout",
  setup(__props) {
    const lines = common_vendor.ref([]);
    const serviceMode = common_vendor.ref("pickup");
    const tableNo = common_vendor.ref("");
    const submitting = common_vendor.ref(false);
    const shopName = common_vendor.ref("小饭堂农家院");
    common_vendor.onLoad(() => {
      try {
        const raw = common_vendor.index.getStorageSync("checkoutDraft");
        if (!raw) {
          common_vendor.index.showToast({ title: "没有待结算商品", icon: "none" });
          setTimeout(() => common_vendor.index.navigateBack(), 400);
          return;
        }
        const d = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!d.lines || !Array.isArray(d.lines) || d.lines.length === 0) {
          common_vendor.index.showToast({ title: "没有待结算商品", icon: "none" });
          setTimeout(() => common_vendor.index.navigateBack(), 400);
          return;
        }
        lines.value = d.lines.map((l) => ({
          id: l.id,
          title: l.title,
          price: String(l.price),
          qty: Number(l.qty) || 0
        }));
        if (d.serviceMode === "delivery" || d.serviceMode === "pickup" || d.serviceMode === "dine") {
          serviceMode.value = d.serviceMode;
        }
        if (d.tableNo) {
          tableNo.value = String(d.tableNo).trim();
        }
        if (d.shopName) {
          shopName.value = d.shopName;
        }
      } catch (e) {
        common_vendor.index.showToast({ title: "数据异常", icon: "none" });
        setTimeout(() => common_vendor.index.navigateBack(), 400);
      }
    });
    const deliveryTitle = common_vendor.computed(
      () => serviceMode.value === "delivery" ? "外卖配送" : serviceMode.value === "dine" ? "堂食点餐" : "到店自取"
    );
    const deliverySub = common_vendor.computed(
      () => {
        if (serviceMode.value === "delivery")
          return "地址待完善，可在「我的」中修改收货地址";
        if (serviceMode.value === "dine")
          return tableNo.value ? `当前桌号：${tableNo.value}` : "请先扫码选择桌号";
        return "请凭取餐号至门店取餐";
      }
    );
    function lineSubtotal(line) {
      const n = parseFloat(line.price) * line.qty;
      return n.toFixed(2);
    }
    const goodsTotal = common_vendor.computed(() => {
      const t = lines.value.reduce(
        (s, line) => s + parseFloat(line.price) * line.qty,
        0
      );
      return t.toFixed(2);
    });
    const deliveryFeeNum = common_vendor.computed(() => {
      if (serviceMode.value === "pickup" || serviceMode.value === "dine")
        return 0;
      return 0;
    });
    const deliveryFeeText = common_vendor.computed(
      () => serviceMode.value === "delivery" ? "免配送费" : "无需配送费"
    );
    const payTotal = common_vendor.computed(() => {
      const g = parseFloat(goodsTotal.value);
      const d = deliveryFeeNum.value;
      const p = parseFloat(packFee);
      return (g + d + p).toFixed(2);
    });
    function onDeliveryTap() {
      common_vendor.index.showActionSheet({
        itemList: ["堂食", "到店自取", "外卖配送"],
        success(res) {
          if (res.tapIndex === 0) {
            if (!tableNo.value) {
              common_vendor.index.showToast({ title: "请先扫码桌号", icon: "none" });
              return;
            }
            serviceMode.value = "dine";
          } else if (res.tapIndex === 1) {
            serviceMode.value = "pickup";
          } else if (res.tapIndex === 2) {
            serviceMode.value = "delivery";
          }
        }
      });
    }
    function onSubmit() {
      if (submitting.value) {
        return;
      }
      if (lines.value.length === 0)
        return;
      if (serviceMode.value === "dine" && !tableNo.value.trim()) {
        common_vendor.index.showToast({ title: "堂食请先扫码桌号", icon: "none" });
        return;
      }
      const submitTableNo = serviceMode.value === "dine" ? tableNo.value.trim() : serviceMode.value === "pickup" ? "PICKUP" : "DELIVERY";
      const orderType = serviceMode.value === "dine" ? "DINE_IN" : serviceMode.value === "pickup" ? "PICKUP" : "DELIVERY";
      const items = lines.value.map((line) => {
        const qty = Number(line.qty) || 0;
        const price = Number(line.price) || 0;
        const subtotal = Number((qty * price).toFixed(2));
        return [
          String(line.id || ""),
          String(line.title || ""),
          qty,
          price,
          "份",
          subtotal,
          ""
        ];
      });
      const totalAmount = Number(payTotal.value);
      const clientRequestId = createClientRequestId();
      submitting.value = true;
      common_vendor.index.showLoading({ title: "提交中...", mask: true });
      wx.cloud.callFunction({
        name: "ordersCreate",
        data: {
          tableNo: submitTableNo,
          items,
          totalAmount,
          orderType,
          payStatus: "UNPAID",
          clientRequestId
        }
      }).then((res) => {
        const result = res && res.result ? res.result : {};
        if (!result.success) {
          common_vendor.index.showToast({
            title: result.errorMessage || "下单失败",
            icon: "none"
          });
          return;
        }
        const orderId = result.orderId || result._id || "";
        if (!orderId) {
          common_vendor.index.showToast({ title: "下单成功但订单号缺失", icon: "none" });
          return;
        }
        const url = `/pages/pay-confirm/pay-confirm?orderId=${encodeURIComponent(orderId)}&amount=${encodeURIComponent(payTotal.value)}&serviceMode=${encodeURIComponent(serviceMode.value)}&tableNo=${encodeURIComponent(tableNo.value || "")}`;
        common_vendor.index.navigateTo({ url });
      }).catch((err) => {
        common_vendor.index.showToast({
          title: err && err.message ? err.message : "网络异常，请重试",
          icon: "none"
        });
      }).finally(() => {
        submitting.value = false;
        common_vendor.index.hideLoading();
      });
    }
    return (_ctx, _cache) => {
      return {
        a: common_vendor.t(serviceMode.value === "delivery" ? "送" : serviceMode.value === "dine" ? "堂" : "取"),
        b: common_vendor.t(deliveryTitle.value),
        c: common_vendor.t(deliverySub.value),
        d: common_vendor.o(onDeliveryTap, "e7"),
        e: common_vendor.t(shopName.value),
        f: common_vendor.f(lines.value, (line, idx, i0) => {
          return {
            a: common_vendor.t(line.title),
            b: common_vendor.t(line.price),
            c: common_vendor.t(line.qty),
            d: common_vendor.t(lineSubtotal(line)),
            e: line.id + "-" + idx
          };
        }),
        g: common_vendor.t(goodsTotal.value),
        h: common_vendor.t(deliveryFeeText.value),
        i: common_vendor.t(packFee),
        j: common_vendor.t(payTotal.value),
        k: common_vendor.t(payTotal.value),
        l: common_vendor.t(submitting.value ? "提交中..." : "提交订单"),
        m: common_vendor.o(onSubmit, "6a")
      };
    };
  }
};
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-fd186f5c"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/checkout/checkout.js.map
