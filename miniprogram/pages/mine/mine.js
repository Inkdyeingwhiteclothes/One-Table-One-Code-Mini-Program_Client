"use strict";
const common_vendor = require("../../common/vendor.js");
const _sfc_main = {
  __name: "mine",
  setup(__props) {
    const loginTip = common_vendor.ref("点击登录");
    const avatarMark = common_vendor.ref("!");
    const avatarUrl = common_vendor.ref("");
    function refreshLoginState() {
      try {
        const info = common_vendor.index.getStorageSync("userProfile");
        if (info && typeof info === "object" && info.nickName) {
          loginTip.value = info.nickName;
          avatarMark.value = String(info.nickName).slice(0, 1) || "!";
          avatarUrl.value = info.avatarUrl ? String(info.avatarUrl) : "";
          return;
        }
      } catch (e) {
      }
      loginTip.value = "点击登录";
      avatarMark.value = "!";
      avatarUrl.value = "";
    }
    common_vendor.onShow(() => {
      refreshLoginState();
    });
    function toast(title) {
      common_vendor.index.showToast({ title, icon: "none" });
    }
    function onLoginTap() {
      if (typeof wx === "undefined" || !wx.getUserProfile) {
        toast("当前版本不支持微信登录");
        return;
      }
      wx.getUserProfile({
        desc: "用于完善会员资料",
        success: (res) => {
          const userInfo = res && res.userInfo ? res.userInfo : {};
          wx.cloud.callFunction({
            name: "userLogin",
            data: {
              userInfo
            }
          }).then((cfRes) => {
            const result = cfRes && cfRes.result ? cfRes.result : {};
            if (!result.success) {
              toast(result.errorMessage || "登录失败");
              return;
            }
            try {
              common_vendor.index.setStorageSync("userProfile", {
                nickName: userInfo.nickName || "",
                avatarUrl: userInfo.avatarUrl || "",
                gender: userInfo.gender || 0,
                country: userInfo.country || "",
                province: userInfo.province || "",
                city: userInfo.city || "",
                openid: result.openid || ""
              });
            } catch (e) {
            }
            refreshLoginState();
            common_vendor.index.showToast({ title: "登录成功", icon: "success" });
          }).catch((err) => {
            toast(err && err.message ? err.message : "登录失败");
          });
        },
        fail: () => {
          toast("你已取消登录");
        }
      });
    }
    function onChooseAvatar(e) {
      const { avatarUrl: newAvatarUrl } = e.detail;
      const suffix = newAvatarUrl.split(".").pop() || "png";
      const cloudPath = `avatars/${Date.now()}-${Math.floor(Math.random() * 1000)}.${suffix}`;
      
      common_vendor.index.showLoading({ title: "上传中..." });
      
      wx.cloud.uploadFile({
        cloudPath,
        filePath: newAvatarUrl,
        success: (res) => {
          const fileID = res.fileID;
          avatarUrl.value = fileID;
          
          // 更新本地缓存
          const info = common_vendor.index.getStorageSync("userProfile") || {};
          info.avatarUrl = fileID;
          common_vendor.index.setStorageSync("userProfile", info);
          
          // 更新数据库
          wx.cloud.callFunction({
            name: "userLogin",
            data: {
              userInfo: info
            }
          }).then(() => {
            common_vendor.index.hideLoading();
            toast("头像更新成功");
            refreshLoginState();
          }).catch((err) => {
            common_vendor.index.hideLoading();
            toast("数据库更新失败");
          });
        },
        fail: (err) => {
          common_vendor.index.hideLoading();
          toast("上传失败");
        }
      });
    }
    function onMemberCodeTap() {
      toast("会员码");
    }
    function onStatTap(key) {
      const map = { balance: "余额", coupon: "优惠券", points: "积分" };
      toast(map[key] || "");
    }
    function onOrdersAllTap() {
      toast("查看全部订单");
    }
    function onOrderTap(key) {
      const map = {
        unpaid: "待付款",
        paid: "已支付",
        done: "已完成",
        cancel: "已取消"
      };
      toast(map[key] || "");
    }
    function onServiceTap(key) {
      const map = {
        mall: "积分商城",
        "coupon-center": "领券中心",
        wallet: "我的钱包",
        "my-coupon": "我的优惠券",
        "my-points": "我的积分",
        address: "收货地址",
        settings: "设置"
      };
      toast(map[key] || "");
    }
    return (_ctx, _cache) => {
      return {
        a: common_vendor.o(onMemberCodeTap, "ce"),
        onChooseAvatar,
        avatarUrl: avatarUrl.value,
        avatarMark: avatarMark.value,
        b: common_vendor.o(onLoginTap, "32"),
        u: common_vendor.t(loginTip.value),
        c: common_vendor.o(($event) => onStatTap("balance"), "64"),
        d: common_vendor.o(($event) => onStatTap("coupon"), "ba"),
        e: common_vendor.o(($event) => onStatTap("points"), "6b"),
        f: common_vendor.o(onOrdersAllTap, "d4"),
        g: common_vendor.o(($event) => onOrderTap("unpaid"), "51"),
        h: common_vendor.o(($event) => onOrderTap("paid"), "41"),
        i: common_vendor.o(($event) => onOrderTap("done"), "65"),
        j: common_vendor.o(($event) => onOrderTap("cancel"), "0a"),
        k: common_vendor.o(($event) => onServiceTap("mall"), "ee"),
        l: common_vendor.o(($event) => onServiceTap("coupon-center"), "dc"),
        m: common_vendor.o(($event) => onServiceTap("wallet"), "ec"),
        n: common_vendor.o(($event) => onServiceTap("my-coupon"), "0a"),
        o: common_vendor.o(($event) => onServiceTap("my-points"), "5c"),
        p: common_vendor.o(($event) => onServiceTap("address"), "71"),
        q: common_vendor.o(($event) => onServiceTap("settings"), "36")
      };
    };
  }
};
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-7c2ebfa5"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/mine/mine.js.map
