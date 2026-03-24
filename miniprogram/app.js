"use strict";
// 由 uni-app 编译生成，请勿手动编辑；云开发配置见 ../小程序/cloud-env.js 与 云开发-控制台复制用/（重新编译后若丢失请补回）
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
const common_vendor = require("./common/vendor.js");
if (!Math) {
  "./pages/index/index.js";
  "./pages/order/order.js";
  "./pages/mine/mine.js";
  "./pages/dine-scan/dine-scan.js";
  "./pages/takeout/takeout.js";
  "./pages/checkout/checkout.js";
  "./pages/pay-confirm/pay-confirm.js";
}
const _sfc_main = {
  onLaunch: function() {
    common_vendor.index.__f__("log", "at App.vue:4", "App Launch");
    try {
      common_vendor.index.removeStorageSync("dineTableNo");
    } catch (e) {
    }
    if (typeof wx !== "undefined") {
      if (!wx.cloud) {
        console.error("请使用 2.2.3 或以上的基础库以使用云能力");
      } else {
        wx.cloud.init({
          env: "cloud1-7g1j2vyv4f47b773",
          traceUser: true
        });
      }
    }
  },
  onShow: function() {
    common_vendor.index.__f__("log", "at App.vue:7", "App Show");
  },
  onHide: function() {
    common_vendor.index.__f__("log", "at App.vue:10", "App Hide");
  }
};
function createApp() {
  const app = common_vendor.createSSRApp(_sfc_main);
  return {
    app
  };
}
createApp().app.mount("#app");
exports.createApp = createApp;
