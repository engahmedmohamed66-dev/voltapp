(() => {
  const CFG = window.VOLTRA_CONFIG || {
    appName: "Voltra",
    subscriptionsEnabled: true,
    defaultServerUrl: "https://toi.ommeq.com",
  };

  const STORE_SETTINGS = "voltra_app_settings_v1";
  const STORE_SUBS = "voltra_annual_subs_v1";
  const ANNUAL_DAYS = 365;
  const EXPIRING_SOON_DAYS = 14;

  const DEMO_DEVICES = [
    {
      id: "demo-strip-1",
      mac: "AA:11:22:33:44:55",
      name: "مشترك المكتب",
      online: true,
      firmwareVersion: "1.4.2",
      outletNames: { 1: "الشاشة", 2: "اللابتوب", 3: "الإضاءة", 4: "الشاحن" },
      outlets: {
        1: { state: "on", power: 68.5 },
        2: { state: "on", power: 94.0 },
        3: { state: "off", power: 0 },
        4: { state: "on", power: 22.4 },
      },
      total: { power: 184.9 },
    },
    {
      id: "demo-strip-2",
      mac: "BB:66:77:88:99:00",
      name: "مشترك غرفة المعيشة",
      online: true,
      firmwareVersion: "1.4.2",
      outletNames: { 1: "التلفاز", 2: "الراوتر", 3: "الدفاية", 4: "مخرج 4" },
      outlets: {
        1: { state: "on", power: 112.0 },
        2: { state: "on", power: 14.5 },
        3: { state: "off", power: 0 },
        4: { state: "off", power: 0 },
      },
      total: { power: 126.5 },
    },
  ];

  let settings = loadJson(STORE_SETTINGS, {
    theme: "dark",
    demoMode: true,
    serverUrl: CFG.defaultServerUrl,
    token: "",
  });

  let subs = loadArray(STORE_SUBS, [
    {
      id: "sub_demo1",
      customerName: "عميل المعادي",
      mac: "AA:11:22:33:44:55",
      contact: "01000000000",
      paymentStatus: "pending",
      paidAt: null,
      expiresAt: null,
      cancelled: false,
      note: "",
    },
    {
      id: "sub_demo2",
      customerName: "مكتب المهندسين",
      mac: "BB:66:77:88:99:00",
      contact: "01200000000",
      paymentStatus: "paid",
      paidAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 310 * 86400000).toISOString(),
      cancelled: false,
      note: "تم التأكيد",
    },
  ]);

  let devices = structuredClone ? structuredClone(DEMO_DEVICES) : JSON.parse(JSON.stringify(DEMO_DEVICES));
  let subFilter = "all";

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
    } catch {
      return fallback;
    }
  }

  function loadArray(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function saveSettings() {
    localStorage.setItem(STORE_SETTINGS, JSON.stringify(settings));
  }

  function saveSubs() {
    localStorage.setItem(STORE_SUBS, JSON.stringify(subs));
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", settings.theme === "light" ? "light" : "dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", settings.theme === "light" ? "#F1F5F9" : "#0B1120");
    document.getElementById("theme-dark").style.borderColor =
      settings.theme === "dark" ? "var(--accent)" : "var(--border)";
    document.getElementById("theme-light").style.borderColor =
      settings.theme === "light" ? "var(--accent)" : "var(--border)";
  }

  function subStatus(s) {
    if (s.cancelled) return "cancelled";
    if (s.paymentStatus !== "paid" || !s.expiresAt) return "pending_payment";
    const diffMs = new Date(s.expiresAt).getTime() - Date.now();
    if (diffMs <= 0) return "expired";
    if (diffMs <= EXPIRING_SOON_DAYS * 86400000) return "expiring_soon";
    return "active";
  }

  function daysLeft(s) {
    if (!s.expiresAt) return null;
    const diffMs = new Date(s.expiresAt).getTime() - Date.now();
    if (diffMs <= 0) return 0;
    return Math.ceil(diffMs / 86400000);
  }

  function statusMeta(st) {
    switch (st) {
      case "active":
        return { label: "مدفوع ونشط", cls: "on" };
      case "pending_payment":
        return { label: "بانتظار تأكيد الدفع", cls: "" };
      case "expiring_soon":
        return { label: "قريب الانتهاء", cls: "warn" };
      case "expired":
        return { label: "منتهي", cls: "danger" };
      default:
        return { label: "ملغي", cls: "muted" };
    }
  }

  async function apiRequest(method, path) {
    const base = (settings.serverUrl || CFG.defaultServerUrl).replace(/\/+$/, "");
    const resp = await fetch(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${settings.token}`,
        Accept: "application/json",
      },
    });
    if (resp.status === 401) throw new Error("انتهت صلاحية الـ Token — يرجى التحديث من الإعدادات");
    if (resp.status === 403) throw new Error("رفض السيرفر الطلب (HTTP 403)");
    if (resp.status === 429) throw new Error("تم إرسال أوامر بسرعة كبيرة — انتظر قليلاً");
    if (!resp.ok) throw new Error(`خطأ من السيرفر (${resp.status})`);
    return resp.status === 204 ? null : resp.json();
  }

  async function refreshDevices() {
    const badge = document.getElementById("mode-badge");
    if (settings.demoMode) {
      badge.textContent = "تجريبي";
      badge.className = "badge";
      renderDevices();
      return;
    }
    if (!settings.token.trim()) {
      badge.textContent = "بدون Token";
      badge.className = "badge warn";
      toast("أدخل Access Token من الإعدادات أو فعّل الوضع التجريبي");
      return;
    }
    try {
      const data = await apiRequest("GET", "/api/state");
      devices = Array.isArray(data.devices) ? data.devices : [];
      badge.textContent = "متصل";
      badge.className = "badge on";
      renderDevices();
      toast("تم تحديث الأجهزة");
    } catch (err) {
      badge.textContent = "غير متصل";
      badge.className = "badge danger";
      toast(err.message || "تعذر الاتصال بالسيرفر");
    }
  }

  async function toggleOutlet(deviceId, outlet) {
    const dev = devices.find((d) => String(d.id) === String(deviceId));
    if (!dev || !dev.online) return;
    const current = (dev.outlets && dev.outlets[outlet] && dev.outlets[outlet].state) === "on";
    const next = !current;

    if (settings.demoMode) {
      dev.outlets[outlet].state = next ? "on" : "off";
      dev.outlets[outlet].power = next ? Number((15 + Math.random() * 90).toFixed(1)) : 0;
      const sum = ["1", "2", "3", "4"].reduce((acc, k) => acc + (dev.outlets[k]?.power || 0), 0);
      dev.total = { power: Number(sum.toFixed(1)) };
      renderDevices();
      return;
    }

    try {
      await apiRequest("POST", `/api/device/${deviceId}/outlet/${outlet}/${next ? "on" : "off"}`);
      dev.outlets[outlet].state = next ? "on" : "off";
      renderDevices();
      toast(next ? "تم التشغيل" : "تم الإيقاف");
    } catch (err) {
      toast(err.message || "تعذر تنفيذ الأمر");
    }
  }

  function renderDevices() {
    const container = document.getElementById("devices-list");
    if (!devices.length) {
      container.innerHTML = `<div class="empty">لا توجد أجهزة معروضة حالياً.</div>`;
      return;
    }

    container.innerHTML = devices
      .map((dev) => {
        const total = Number(dev.total?.power || 0);
        const pct = Math.min(100, (total / 2500) * 100);
        const barColor = total >= 2000 ? "var(--danger)" : total >= 1200 ? "var(--warn)" : "var(--accent)";
        const statusBadge = dev.online
          ? `<span class="badge on">متصل</span>`
          : `<span class="badge danger">غير متصل</span>`;

        const outletsHtml = ["1", "2", "3", "4"]
          .map((o) => {
            const name = (dev.outletNames && dev.outletNames[o]) || `مخرج ${o}`;
            const data = (dev.outlets && dev.outlets[o]) || {};
            const isOn = data.state === "on";
            const power = typeof data.power === "number" ? data.power.toFixed(1) : "—";
            return `
              <button type="button" class="outlet ${isOn ? "on" : ""} ${dev.online ? "" : "offline"}"
                data-dev="${dev.id}" data-outlet="${o}">
                <div class="outlet-top">
                  <span class="outlet-name">${escapeHtml(name)}</span>
                  <span class="dot"></span>
                </div>
                <div class="outlet-bottom">
                  <span class="outlet-state">${isOn ? "تشغيل" : "إيقاف"}</span>
                  <span class="outlet-watts">${power} W</span>
                </div>
              </button>
            `;
          })
          .join("");

        return `
          <div class="card" style="margin-bottom:14px;">
            <div class="card-header">
              <span class="card-title">${escapeHtml(dev.name || dev.mac)}</span>
              ${statusBadge}
            </div>
            <div class="meter">
              <div class="meter-top">
                <span class="meter-label">إجمالي القدرة</span>
                <span class="meter-val">${total.toFixed(1)}<span class="meter-unit">W</span></span>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${pct}%; background:${barColor};"></div>
              </div>
            </div>
            <div class="outlets">${outletsHtml}</div>
          </div>
        `;
      })
      .join("");

    container.querySelectorAll(".outlet").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleOutlet(btn.getAttribute("data-dev"), btn.getAttribute("data-outlet"));
      });
    });
  }

  function renderSubs() {
    if (!CFG.subscriptionsEnabled) return;
    const stats = { total: subs.length, active: 0, pending: 0, soon: 0 };
    subs.forEach((s) => {
      const st = subStatus(s);
      if (st === "active") stats.active++;
      else if (st === "pending_payment") stats.pending++;
      else if (st === "expiring_soon") stats.soon++;
    });

    document.getElementById("sub-stats").innerHTML = [
      { label: "إجمالي العملاء", val: stats.total, color: "var(--accent)" },
      { label: "مدفوع ونشط", val: stats.active, color: "var(--on)" },
      { label: "بانتظار الدفع", val: stats.pending, color: "var(--accent)" },
      { label: "قريب الانتهاء", val: stats.soon, color: "var(--warn)" },
    ]
      .map(
        (x) => `
      <div class="stat">
        <div class="stat-label">${x.label}</div>
        <div class="stat-value" style="color:${x.color};">${x.val}</div>
      </div>`
      )
      .join("");

    const filtered = subFilter === "all" ? subs : subs.filter((s) => subStatus(s) === subFilter);
    const listEl = document.getElementById("subs-list");
    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty">لا توجد اشتراكات مطابقة.</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((s) => {
        const st = subStatus(s);
        const meta = statusMeta(st);
        const d = daysLeft(s);
        const daysText = d === null ? "لم يبدأ بعد" : `متبقي: ${d} يوم`;
        const confirmLabel = st === "pending_payment" ? "✓ تم الدفع" : "تجديد سنة";
        return `
          <div class="sub-item">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:14px;">${escapeHtml(s.customerName)}</strong>
              <span class="badge ${meta.cls}">${meta.label}</span>
            </div>
            <div class="sub-meta">
              <span>سنوي (365 يوم)</span>
              <span>${daysText}</span>
              ${s.mac ? `<span dir="ltr">${escapeHtml(s.mac)}</span>` : ""}
              ${s.contact ? `<span>${escapeHtml(s.contact)}</span>` : ""}
            </div>
            <div class="sub-actions">
              <button type="button" class="btn-sm btn-confirm" data-act="confirm" data-id="${s.id}">${confirmLabel}</button>
              ${st !== "cancelled" ? `<button type="button" class="btn-sm btn-warn" data-act="cancel" data-id="${s.id}">إلغاء</button>` : ""}
              <button type="button" class="btn-sm btn-danger" data-act="delete" data-id="${s.id}">حذف</button>
            </div>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll("button[data-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const act = btn.getAttribute("data-act");
        const item = subs.find((x) => x.id === id);
        if (!item) return;

        if (act === "confirm") {
          const currentExp = item.expiresAt ? new Date(item.expiresAt).getTime() : 0;
          const base = currentExp > Date.now() && !item.cancelled ? currentExp : Date.now();
          item.paymentStatus = "paid";
          item.cancelled = false;
          item.paidAt = new Date().toISOString();
          item.expiresAt = new Date(base + ANNUAL_DAYS * 86400000).toISOString();
          saveSubs();
          renderSubs();
          toast("تم تأكيد الدفع السنوي وتفعيل 365 يوم");
        } else if (act === "cancel") {
          item.cancelled = true;
          saveSubs();
          renderSubs();
          toast("تم إلغاء الاشتراك");
        } else if (act === "delete") {
          subs = subs.filter((x) => x.id !== id);
          saveSubs();
          renderSubs();
          toast("تم حذف السجل");
        }
      });
    });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => {
      const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return map[ch];
    });
  }

  // Init UI
  document.getElementById("app-title").textContent = CFG.appName;
  document.title = CFG.appName;
  if (!CFG.subscriptionsEnabled) {
    document.getElementById("nav-subs").classList.add("hidden");
    document.getElementById("tab-subs").classList.add("hidden");
  }

  document.getElementById("cfg-demo").checked = Boolean(settings.demoMode);
  document.getElementById("cfg-url").value = settings.serverUrl || CFG.defaultServerUrl;
  document.getElementById("cfg-token").value = settings.token || "";

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-tab");
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".tab-panel").forEach((p) => {
        p.classList.toggle("active", p.id === `tab-${tab}`);
      });
    });
  });

  document.getElementById("btn-refresh").addEventListener("click", refreshDevices);
  document.getElementById("theme-dark").addEventListener("click", () => {
    settings.theme = "dark";
    saveSettings();
    applyTheme();
  });
  document.getElementById("theme-light").addEventListener("click", () => {
    settings.theme = "light";
    saveSettings();
    applyTheme();
  });

  document.getElementById("settings-form").addEventListener("submit", (e) => {
    e.preventDefault();
    settings.demoMode = document.getElementById("cfg-demo").checked;
    settings.serverUrl = document.getElementById("cfg-url").value.trim() || CFG.defaultServerUrl;
    settings.token = document.getElementById("cfg-token").value.trim();
    saveSettings();
    if (settings.demoMode) {
      devices = JSON.parse(JSON.stringify(DEMO_DEVICES));
    }
    refreshDevices();
    toast("تم حفظ الإعدادات");
  });

  document.getElementById("sub-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!CFG.subscriptionsEnabled) return;
    const customerName = document.getElementById("sub-name").value.trim();
    if (!customerName) return;
    const paid = document.getElementById("sub-paid").checked;
    const now = new Date();
    subs.unshift({
      id: "sub_" + Math.random().toString(16).slice(2, 8),
      customerName,
      mac: document.getElementById("sub-mac").value.trim(),
      contact: document.getElementById("sub-contact").value.trim(),
      note: document.getElementById("sub-note").value.trim(),
      paymentStatus: paid ? "paid" : "pending",
      paidAt: paid ? now.toISOString() : null,
      expiresAt: paid ? new Date(now.getTime() + ANNUAL_DAYS * 86400000).toISOString() : null,
      cancelled: false,
    });
    saveSubs();
    e.target.reset();
    renderSubs();
    toast(paid ? "تمت الإضافة وتأكيد الدفع السنوي" : "تمت الإضافة (بانتظار تأكيد الدفع)");
  });

  document.querySelectorAll("#sub-filters .filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      subFilter = btn.getAttribute("data-filter");
      document.querySelectorAll("#sub-filters .filter-btn").forEach((b) => b.classList.toggle("active", b === btn));
      renderSubs();
    });
  });

  applyTheme();
  renderSubs();
  refreshDevices();
})();
