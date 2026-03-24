"use strict";
const common_vendor = require("../../common/vendor.js");
const _sfc_main = {
  __name: "dine-scan",
  setup(__props) {
    const tableNo = common_vendor.ref("");
    const canStart = common_vendor.computed(() => tableNo.value.trim().length > 0);
    function parseTableFromScanResult(raw) {
      if (!raw)
        return "";
      const s = String(raw).trim();
      if (s.indexOf("=") > 0 && s.indexOf("?") < 0 && s.indexOf("/") < 0) {
        const pair = s.split("&");
        for (const part of pair) {
          const eq = part.indexOf("=");
          if (eq < 0)
            continue;
          const k = part.slice(0, eq);
          const v = decodeURIComponent(part.slice(eq + 1));
          if (k === "t" || k === "table" || k === "desk" || k === "no" || k === "tableNo") {
            return v.trim();
          }
        }
      }
      const q = s.indexOf("?");
      if (q >= 0) {
        const query = s.slice(q + 1).split("&");
        for (const part of query) {
          const eq = part.indexOf("=");
          const k = eq >= 0 ? part.slice(0, eq) : part;
          const v = eq >= 0 ? decodeURIComponent(part.slice(eq + 1)) : "";
          if (k === "t" || k === "table" || k === "desk" || k === "no" || k === "tableNo") {
            return v.trim() || s;
          }
          if (k === "scene" && v) {
            const inner = parseTableFromScanResult(v);
            if (inner)
              return inner;
          }
        }
      }
      return s;
    }
    function onScan() {
      common_vendor.index.scanCode({
        onlyFromCamera: false,
        scanType: ["qrCode", "barCode"],
        success(res) {
          const raw = res && (res.result || res.path || "");
          tableNo.value = parseTableFromScanResult(raw);
          if (!tableNo.value.trim()) {
            common_vendor.index.showToast({ title: "未识别到桌号", icon: "none" });
          }
        },
        fail() {
          common_vendor.index.showToast({ title: "扫码取消或失败", icon: "none" });
        }
      });
    }
    function onStart() {
      const t = tableNo.value.trim();
      if (!t) {
        common_vendor.index.showToast({ title: "请先扫码或输入桌号", icon: "none" });
        return;
      }
      try {
        common_vendor.index.setStorageSync("dineTableNo", t);
        common_vendor.index.setStorageSync("orderServiceMode", "dine");
      } catch (e) {
        common_vendor.index.showToast({ title: "保存失败", icon: "none" });
        return;
      }
      common_vendor.index.switchTab({ url: "/pages/order/order" });
    }
    return (_ctx, _cache) => {
      return {
        a: tableNo.value,
        b: common_vendor.o(($event) => tableNo.value = $event.detail.value, "45"),
        c: common_vendor.o(onScan, "0e"),
        d: !canStart.value ? 1 : "",
        e: common_vendor.o(onStart, "e7")
      };
    };
  }
};
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-1fff6f03"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/dine-scan/dine-scan.js.map
