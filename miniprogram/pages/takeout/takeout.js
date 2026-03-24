"use strict";
const common_vendor = require("../../common/vendor.js");
const _sfc_main = {
  __name: "takeout",
  setup(__props) {
    function onAddressTap() {
      common_vendor.index.showToast({ title: "请选择地址", icon: "none" });
    }
    function goOrder() {
      try {
        common_vendor.index.setStorageSync("orderServiceMode", "delivery");
      } catch (e) {
      }
      common_vendor.index.switchTab({ url: "/pages/order/order" });
    }
    return (_ctx, _cache) => {
      return {
        a: common_vendor.o(onAddressTap, "62"),
        b: common_vendor.o(goOrder, "0b")
      };
    };
  }
};
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-db7790d6"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/takeout/takeout.js.map
