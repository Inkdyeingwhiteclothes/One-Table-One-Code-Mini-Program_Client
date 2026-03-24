"use strict";
const common_vendor = require("../../common/vendor.js");
const noticeText = "精品菜肴大放送, 特色推荐毛血旺、外婆粉蒸肉、外婆红烧肉等欢迎品尝";
const DEFAULT_BANNER = "/static/banner.jpg";
const DEFAULT_DISH_IMAGE = "/static/news.jpg";
const _sfc_main = {
  __name: "order",
  setup(__props) {
    const serviceMode = common_vendor.ref("pickup");
    const dineTableNo = common_vendor.ref("");
    const categories = common_vendor.ref([]);
    const activeCatId = common_vendor.ref("");
    const isLoading = common_vendor.ref(true);
    async function loadMenuFromCloud() {
      try {
        if (typeof wx === "undefined" || !wx.cloud) {
          isLoading.value = false;
          return;
        }
        isLoading.value = true;
        const res = await wx.cloud.callFunction({
          name: "menuList",
          data: { onlyActive: true }
        });
        const result = res && res.result ? res.result : {};
        if (!result.success || !Array.isArray(result.categories)) {
          throw new Error(result.errorMessage || "菜单数据加载失败");
        }
        const mappedCategories = result.categories.map((cat, idx) => {
          const categoryNo = cat && cat.categoryNo !== void 0 ? String(cat.categoryNo) : "";
          const goods = Array.isArray(cat.dishes) ? cat.dishes.map((dish, dishIdx) => {
            const image = dish && (dish.coverImage || dish.image || dish.pic || dish.picUrl) ? String(dish.coverImage || dish.image || dish.pic || dish.picUrl) : DEFAULT_DISH_IMAGE;
            const priceNum = Number(dish && dish.price);
            const originNum = Number(dish && (dish.originPrice || dish.originalPrice));
            return {
              id: String(dish && (dish._id || dish.dishNo || dish.id || `${categoryNo}_${dishIdx}`)),
              title: String(dish && dish.name || "未命名菜品"),
              desc: String(dish && (dish.desc || dish.remark || dish.name || "")),
              sales: Number(dish && (dish.sales || dish.monthSales || 0)) || 0,
              price: Number.isFinite(priceNum) ? priceNum.toFixed(2) : "0.00",
              originPrice: Number.isFinite(originNum) && originNum > priceNum ? originNum.toFixed(2) : "",
              image
            };
          }) : [];
          return {
            id: categoryNo || String(idx),
            name: String(cat && cat.name || "未分类"),
            banner: DEFAULT_BANNER,
            goods
          };
        });
        if (!mappedCategories.length) {
          throw new Error("菜单为空，请先在云数据库添加分类和菜品");
        }
        categories.value = mappedCategories;
        if (!activeCatId.value || !mappedCategories.find((x) => x.id === activeCatId.value)) {
          activeCatId.value = mappedCategories[0] ? mappedCategories[0].id : "";
        }
      } catch (err) {
        common_vendor.index.showToast({
          title: (err && err.message) || "加载菜单失败",
          icon: "none"
        });
      } finally {
        isLoading.value = false;
      }
    }
    const activeCategory = common_vendor.computed(() => {
      const c = categories.value.find((x) => x.id === activeCatId.value);
      return c || categories.value[0] || {
        id: "",
        name: "",
        banner: DEFAULT_BANNER,
        goods: []
      };
    });
    const cartLines = common_vendor.ref([]);
    const showTableBar = common_vendor.computed(
      () => Boolean(dineTableNo.value) && serviceMode.value === "dine"
    );
    common_vendor.onShow(() => {
      try {
        const m = common_vendor.index.getStorageSync("orderServiceMode");
        if (m === "delivery" || m === "pickup" || m === "dine") {
          serviceMode.value = m;
          common_vendor.index.removeStorageSync("orderServiceMode");
        }
      } catch (e) {
      }
      try {
        const tn = common_vendor.index.getStorageSync("dineTableNo");
        dineTableNo.value = tn ? String(tn) : "";
      } catch (e) {
        dineTableNo.value = "";
      }
      try {
        if (common_vendor.index.getStorageSync("clearOrderCart")) {
          cartLines.value = [];
          common_vendor.index.removeStorageSync("clearOrderCart");
        }
      } catch (e) {
      }
      loadMenuFromCloud();
    });
    const cartCount = common_vendor.computed(
      () => cartLines.value.reduce((sum, line) => sum + line.qty, 0)
    );
    const cartTotal = common_vendor.computed(() => {
      const t = cartLines.value.reduce(
        (sum, line) => sum + parseFloat(line.price) * line.qty,
        0
      );
      return t.toFixed(2);
    });
    function getQty(itemId) {
      const line = cartLines.value.find((l) => l.id === itemId);
      return line ? line.qty : 0;
    }
    function onAdd(item) {
      const line = cartLines.value.find((l) => l.id === item.id);
      if (line) {
        line.qty += 1;
      } else {
        cartLines.value.push({
          id: item.id,
          title: item.title,
          price: item.price,
          qty: 1
        });
      }
    }
    function onMinus(item) {
      const idx = cartLines.value.findIndex((l) => l.id === item.id);
      if (idx < 0)
        return;
      const line = cartLines.value[idx];
      if (line.qty > 1) {
        line.qty -= 1;
      } else {
        cartLines.value.splice(idx, 1);
      }
    }
    function setServiceMode(mode) {
      if (mode === "dine") {
        if (!dineTableNo.value || !String(dineTableNo.value).trim()) {
          common_vendor.index.navigateTo({ url: "/pages/dine-scan/dine-scan" });
          return;
        }
      }
      serviceMode.value = mode;
    }
    
    function onCheckout() {
      if (cartCount.value === 0) {
        common_vendor.index.showToast({ title: "请先选购商品", icon: "none" });
        return;
      }
      const draft = {
        lines: cartLines.value.map((l) => ({
          id: l.id,
          title: l.title,
          price: l.price,
          qty: l.qty
        })),
        serviceMode: serviceMode.value,
        tableNo: serviceMode.value === "dine" ? String(dineTableNo.value || "").trim() : "",
        shopName: "小饭堂农家院"
      };
      try {
        common_vendor.index.setStorageSync("checkoutDraft", JSON.stringify(draft));
      } catch (e) {
        common_vendor.index.showToast({ title: "暂存失败", icon: "none" });
        return;
      }
      common_vendor.index.navigateTo({ url: "/pages/checkout/checkout" });
    }
    return (_ctx, _cache) => {
      return common_vendor.e({
        a: showTableBar.value
      }, showTableBar.value ? {
        b: common_vendor.t(dineTableNo.value)
      } : {}, {
        c: serviceMode.value === "dine" ? 1 : "",
        d: common_vendor.o(($event) => setServiceMode("dine"), "90"),
        e: serviceMode.value === "pickup" ? 1 : "",
        f: common_vendor.o(($event) => setServiceMode("pickup"), "a4"),
        g: serviceMode.value === "delivery" ? 1 : "",
        h: common_vendor.o(($event) => setServiceMode("delivery"), "b8"),
        i: common_vendor.t(noticeText),
        j: common_vendor.t(noticeText),
        k: common_vendor.f(categories.value, (cat, k0, i0) => {
          return {
            a: common_vendor.t(cat.name),
            b: cat.id,
            c: activeCatId.value === cat.id ? 1 : "",
            d: common_vendor.o(($event) => activeCatId.value = cat.id, cat.id)
          };
        }),
        l: activeCategory.value.banner,
        m: common_vendor.t(activeCategory.value.name),
        n: activeCategory.value.goods.length
      }, activeCategory.value.goods.length ? {
        o: common_vendor.f(activeCategory.value.goods, (item, k0, i0) => {
          return common_vendor.e({
            a: item.image,
            b: common_vendor.t(item.title),
            c: common_vendor.f(5, (n, k1, i1) => {
              return {
                a: n
              };
            }),
            d: common_vendor.t(item.desc),
            e: common_vendor.t(item.sales),
            f: common_vendor.t(item.price),
            g: item.originPrice
          }, item.originPrice ? {
            h: common_vendor.t(item.originPrice)
          } : {}, {
            i: getQty(item.id) === 0
          }, getQty(item.id) === 0 ? {
            j: common_vendor.o(($event) => onAdd(item), item.id)
          } : {
            k: common_vendor.o(($event) => onMinus(item), item.id),
            l: common_vendor.t(getQty(item.id)),
            m: common_vendor.o(($event) => onAdd(item), item.id)
          }, {
            n: item.id
          });
        })
      } : {}, {
        p: cartCount.value > 0
      }, cartCount.value > 0 ? {
        q: common_vendor.t(cartCount.value)
      } : {}, {
        r: cartCount.value === 0,
        s: cartTotal.value,
        t: isLoading.value || cartCount.value === 0 ? 1 : "",
        v: common_vendor.o(onCheckout, "e3")
      });
    };
  }
};
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["__scopeId", "data-v-93207a4f"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/order/order.js.map
