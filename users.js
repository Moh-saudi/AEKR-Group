import "./users.css";

// Admin user directory: search, filters, per-account editing, password reset and sessions.
// UI helpers are passed in from main.js so markup stays consistent with the rest of the portal.
const filter = { q: "", role: "", status: "" };

export function userDirectory(h) {
  const { db, me, tr, esc, roles, form, input, list, block, button, bankName, bankOptions, time } = h;
  const users = db.users;
  const active = users.filter((u) => u.active).length;
  const count = (r) => users.filter((u) => u.role === r).length;
  const val = (v) => 'value="' + esc(v ?? "") + '"';
  const when = (s) => (s ? time(s) : tr("—"));
  const centers = (u) =>
    list("bank", tr("المركز (لموظف المركز فقط)"), { 0: tr("اختر مركزًا"), ...bankOptions() }, u.bank || 0);
  const initials = (name) =>
    esc(String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join(""));
  const secret = (label) =>
    `<label>${label}<span class="passRow"><input type="text" name="password" required minlength="12" maxlength="128" autocomplete="new-password" dir="ltr" spellcheck="false"><button type="button" class="ghost" data-generate>${tr("توليد")}</button></span></label>`;

  const card = (u) => {
    const self = u.id === me.id;
    const search = [u.name, u.email, "#" + u.id, u.id].join(" ").toLowerCase();
    const edit = form(
      "editUser",
      input("name", tr("الاسم"), "text", val(u.name)) +
        input("email", tr("البريد الإلكتروني"), "email", val(u.email) + ' dir="ltr"') +
        (self
          ? `<p class="hint">${tr("لا يمكنك تغيير دور حسابك الحالي.")}</p>`
          : list("role", tr("الدور"), roles, u.role) + centers(u)),
      tr("حفظ التعديلات"),
      u.id,
    );
    const actions = self
      ? block(tr("تعديل بياناتي"), edit)
      : block(tr("تعديل البيانات والدور"), edit) +
        block(
          tr("إعادة تعيين كلمة المرور"),
          `<p class="hint">${tr("سيُسجَّل خروج المستخدم من كل الأجهزة. أرسل له كلمة المرور الجديدة بطريقة آمنة.")}</p>` +
            form("resetPassword", secret(tr("كلمة المرور الجديدة")), tr("تعيين كلمة المرور"), u.id),
        ) +
        `<div class="userButtons">${button("toggleUser", u.active ? tr("إيقاف الحساب") : tr("تفعيل الحساب"), u.id)}${
          u.sessions ? button("endSessions", tr("تسجيل الخروج من كل الأجهزة"), u.id) : ""
        }</div>`;
    return `<article class="userCard${u.active ? "" : " off"}" data-search="${esc(search)}" data-role="${u.role}" data-status="${u.active ? "active" : "off"}">
<div class="userHead"><span class="avatar" aria-hidden="true">${initials(u.name)}</span><div><strong>${esc(u.name)}</strong><bdi dir="ltr">${esc(u.email)}</bdi></div>
<span class="badges"><em class="role ${u.role}">${roles[u.role]}</em>${u.active ? "" : `<em class="state">${tr("موقوف")}</em>`}${self ? `<em class="state you">${tr("حسابك")}</em>` : ""}</span></div>
<dl><div><dt>${tr("رقم الحساب")}</dt><dd>#${u.id}</dd></div>${u.bank ? `<div><dt>${tr("المركز")}</dt><dd>${bankName(u.bank)}</dd></div>` : ""}<div><dt>${tr("تاريخ الإنشاء")}</dt><dd>${when(u.created)}</dd></div><div><dt>${tr("آخر دخول")}</dt><dd>${when(u.last_login)}</dd></div><div><dt>${tr("جلسات نشطة")}</dt><dd>${u.sessions || 0}</dd></div></dl>
${actions}</article>`;
  };

  const option = (v, t, cur) => `<option value="${v}" ${cur === v ? "selected" : ""}>${esc(t)}</option>`;
  return `<section class="userAdmin" aria-labelledby="usersTitle">
<h2 id="usersTitle">${tr("الحسابات")}</h2>
<div class="roleChips">${`<span><b>${users.length}</b>${tr("إجمالي")}</span><span><b>${active}</b>${tr("نشط")}</span><span><b>${users.length - active}</b>${tr("موقوف")}</span>`}${Object.keys(roles)
    .map((r) => `<span><b>${count(r)}</b>${roles[r]}</span>`)
    .join("")}</div>
${block(
  tr("إضافة حساب جديد"),
  form(
    "user",
    input("name", tr("الاسم")) +
      input("email", tr("البريد الإلكتروني"), "email", 'dir="ltr"') +
      secret(tr("كلمة المرور (12 حرفًا على الأقل)")) +
      list("role", tr("الدور"), roles, "member") +
      centers({}),
    tr("إنشاء الحساب"),
  ),
)}
<div class="userFilters" role="search">
<label>${tr("بحث")}<input type="search" data-user-filter="q" placeholder="${tr("الاسم أو البريد أو رقم الحساب")}" value="${esc(filter.q)}"></label>
<label>${tr("الدور")}<select data-user-filter="role">${option("", tr("كل الأدوار"), filter.role)}${Object.entries(roles)
    .map(([v, t]) => option(v, t, filter.role))
    .join("")}</select></label>
<label>${tr("الحالة")}<select data-user-filter="status">${option("", tr("الكل"), filter.status)}${option("active", tr("نشط"), filter.status)}${option("off", tr("موقوف"), filter.status)}</select></label>
</div>
<p class="userCount" aria-live="polite"></p>
<div class="userList">${users.map(card).join("")}</div>
<p class="empty userNone" hidden>${tr("لا توجد حسابات مطابقة")}</p>
</section>`;
}

export function applyUserFilter(root, tr) {
  const list = root.querySelector(".userList");
  if (!list) return;
  const q = filter.q.trim().toLowerCase();
  let shown = 0;
  for (const c of list.children) {
    const ok =
      (!q || c.dataset.search.includes(q)) &&
      (!filter.role || c.dataset.role === filter.role) &&
      (!filter.status || c.dataset.status === filter.status);
    c.hidden = !ok;
    shown += ok;
  }
  root.querySelector(".userCount").textContent = tr("عدد الحسابات المعروضة") + ": " + shown + " / " + list.children.length;
  root.querySelector(".userNone").hidden = shown > 0;
}

export function bindUserDirectory(root, tr) {
  root.addEventListener("input", (e) => {
    const key = e.target.dataset?.userFilter;
    if (!key) return;
    filter[key] = e.target.value;
    applyUserFilter(root, tr);
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-generate]");
    if (!b) return;
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    const field = b.parentElement.querySelector("input");
    field.value = [...bytes].map((x) => abc[x % abc.length]).join("").replace(/(.{6})(?=.)/g, "$1-");
    field.select();
  });
}
