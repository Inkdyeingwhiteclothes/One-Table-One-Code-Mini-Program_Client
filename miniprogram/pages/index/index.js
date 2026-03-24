"use strict";
const common_vendor = require("../../common/vendor.js");
const common_assets = require("../../common/assets.js");
const _sfc_main = {
  __name: "index",
  setup(__props) {
    const loginTitle = common_vendor.ref("未登录");
    const loginDesc = common_vendor.ref("入会积分,享更多优惠");
    const loginBtnText = common_vendor.ref("注册/登录");
    const loginAvatarUrl = common_vendor.ref("");
    function refreshCustomerState() {
      try {
        const profile = common_vendor.index.getStorageSync("userProfile");
        const customer = common_vendor.index.getStorageSync("customerAccount");
        const hasBoundCustomer = !!(customer && customer.customerId);
        if (hasBoundCustomer && profile && profile.nickName) {
          loginTitle.value = String(profile.nickName);
          loginAvatarUrl.value = profile.avatarUrl ? String(profile.avatarUrl) : "";
          loginDesc.value = "已绑定店铺顾客账号";
          loginBtnText.value = "已登录";
          return;
        }
      } catch (e) {
      }
      loginTitle.value = "未登录";
      loginDesc.value = "入会积分,享更多优惠";
      loginBtnText.value = "注册/登录";
      loginAvatarUrl.value = "";
    }
    common_vendor.onShow(() => {
      refreshCustomerState();
    });
    function onLoginTap() {
      if (loginBtnText.value === "已登录") {
        common_vendor.index.showToast({ title: "已完成登录绑定", icon: "none" });
        return;
      }
      if (typeof wx === "undefined" || !wx.getUserProfile) {
        common_vendor.index.showToast({ title: "当前版本不支持微信登录", icon: "none" });
        return;
      }
      wx.getUserProfile({
        desc: "用于创建店铺顾客账号",
        success: (res) => {
          const userInfo = res && res.userInfo ? res.userInfo : {};
          wx.cloud.callFunction({
            name: "userLogin",
            data: { userInfo }
          }).then((userRes) => {
            const userResult = userRes && userRes.result ? userRes.result : {};
            if (!userResult.success) {
              throw new Error(userResult.errorMessage || "用户登录失败");
            }
            return wx.cloud.callFunction({
              name: "customerAccountBind",
              data: { userInfo }
            }).then((customerRes) => {
              const customerResult = customerRes && customerRes.result ? customerRes.result : {};
              if (!customerResult.success) {
                throw new Error(customerResult.errorMessage || "顾客账号绑定失败");
              }
              try {
                common_vendor.index.setStorageSync("userProfile", {
                  nickName: userInfo.nickName || "",
                  avatarUrl: userInfo.avatarUrl || "",
                  gender: userInfo.gender || 0,
                  country: userInfo.country || "",
                  province: userInfo.province || "",
                  city: userInfo.city || "",
                  openid: userResult.openid || ""
                });
                common_vendor.index.setStorageSync("customerAccount", {
                  customerId: customerResult.customerId || "",
                  customerNo: customerResult.customerNo || "",
                  isNewCustomer: !!customerResult.isNewCustomer,
                  isLoggedIn: true
                });
              } catch (e) {
              }
              refreshCustomerState();
              common_vendor.index.showToast({ title: "登录并绑定成功", icon: "success" });
            });
          }).catch((err) => {
            common_vendor.index.showToast({
              title: err && err.message ? err.message : "登录失败",
              icon: "none"
            });
          });
        },
        fail: () => {
          common_vendor.index.showToast({ title: "你已取消登录", icon: "none" });
        }
      });
    }
    function onDineTap() {
      function parseTableFromScanResult(raw) {
        if (!raw)
          return "";
        const s = String(raw).trim();
        // 兼容直接扫到 scene 纯字符串：t=A01 或 table=A01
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
            // 兼容 scene=t=A01 或 scene=t%3DA01
            if (k === "scene" && v) {
              const inner = parseTableFromScanResult(v);
              if (inner)
                return inner;
            }
          }
        }
        return s;
      }
      function gotoOrder() {
        // “点单”是 tabBar 页面，用 switchTab 进入更合理
        common_vendor.index.switchTab({ url: "/pages/order/order" });
      }
      function startScan() {
        common_vendor.index.scanCode({
          onlyFromCamera: true,
          scanType: ["qrCode", "barCode"],
          success(res) {
            const raw = res && (res.result || res.path || "");
            const t = parseTableFromScanResult(raw).trim();
            if (!t) {
              common_vendor.index.showToast({ title: "未识别到桌号", icon: "none" });
              return;
            }
            try {
              common_vendor.index.setStorageSync("dineTableNo", t);
              common_vendor.index.setStorageSync("orderServiceMode", "dine");
            } catch (e) {
              common_vendor.index.showToast({ title: "保存失败", icon: "none" });
              return;
            }
            gotoOrder();
          },
          fail() {
            common_vendor.index.showToast({ title: "扫码取消或失败", icon: "none" });
          }
        });
      }
      // 点击“一桌一码”后：若已存在桌号则直接点单；否则直接相机扫码
      let tn = "";
      try {
        tn = common_vendor.index.getStorageSync("dineTableNo");
      } catch (e) {
        tn = "";
      }
      const tableNo = tn ? String(tn).trim() : "";
      if (tableNo) {
        try {
          common_vendor.index.setStorageSync("orderServiceMode", "dine");
        } catch (e) {
        }
        gotoOrder();
        return;
      }
      startScan();
    }
    function onTakeoutTap() {
      common_vendor.index.navigateTo({ url: "/pages/takeout/takeout" });
    }
    function onNewsMoreTap() {
      common_vendor.index.showToast({ title: "查看全部", icon: "none" });
    }
    function onNewsTap() {
      common_vendor.index.showToast({ title: "活动详情", icon: "none" });
    }
    return (_ctx, _cache) => {
      return {
        a: common_assets._imports_0,
        b: loginAvatarUrl.value,
        c: !loginAvatarUrl.value,
        d: common_vendor.t(loginTitle.value),
        e: common_vendor.t(loginDesc.value),
        f: common_vendor.t(loginBtnText.value),
        g: common_vendor.o(onLoginTap, "be"),
        h: common_vendor.o(onDineTap, "66"),
        i: common_vendor.o(onTakeoutTap, "87"),
        j: common_vendor.o(onNewsMoreTap, "ce"),
        k: common_assets._imports_1,
        l: common_vendor.o(onNewsTap, "22")
      };
    };
  }
};
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-1cf27b2a"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/index/index.js.map
