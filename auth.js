(function () {
  const config = window.SUPABASE_CONFIG || {};
  const missingConfig =
    !config.url ||
    !config.publishableKey ||
    config.publishableKey === "YOUR_SUPABASE_PUBLISHABLE_KEY";

  const client =
    !missingConfig && window.supabase
      ? window.supabase.createClient(config.url, config.publishableKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
          }
        })
      : null;

  const auth = {
    client,
    missingConfig,
    async getSession() {
      if (!client) return null;
      const { data } = await client.auth.getSession();
      return data.session || null;
    },
    async getUser() {
      if (!client) return null;
      const { data } = await client.auth.getUser();
      return data.user || null;
    },
    async signOut() {
      if (!client) return;
      await client.auth.signOut();
      window.location.href = "auth.html";
    }
  };

  window.portfolioAuth = auth;

  function getRedirectTarget() {
    const params = new URLSearchParams(window.location.search);
    return params.get("redirect") || "protected.html";
  }

  function setMessage(text, tone = "info") {
    const message = document.querySelector("[data-auth-message]");
    if (!message) return;
    message.textContent = text;
    message.dataset.tone = tone;
  }

  function showConfigState() {
    if (!missingConfig) return;
    setMessage("请先在 supabase-config.js 中填写 publishable key，然后再登录。", "warn");
    document.querySelectorAll("[data-auth-action]").forEach((button) => {
      button.disabled = true;
    });
  }

  async function protectRoute() {
    const protectedPage = document.body.dataset.route === "protected";
    const authPage = document.body.dataset.route === "auth";

    if (!client) {
      if (protectedPage) {
        setMessage("Supabase 配置未完成，暂时无法进入受保护页面。", "warn");
      }
      return;
    }

    const session = await auth.getSession();

    if (protectedPage && !session) {
      const redirect = encodeURIComponent(window.location.pathname.split("/").pop() || "protected.html");
      window.location.href = `auth.html?redirect=${redirect}`;
      return;
    }

    if (authPage && session) {
      window.location.href = getRedirectTarget();
    }
  }

  async function hydrateAuthUI() {
    const session = await auth.getSession();
    const user = session?.user || null;

    document.querySelectorAll("[data-auth-email]").forEach((node) => {
      node.textContent = user?.email || "未登录";
    });

    document.querySelectorAll("[data-auth-link]").forEach((link) => {
      if (user) {
        link.textContent = "控制台";
        link.setAttribute("href", "protected.html");
      } else {
        link.textContent = "登录";
        link.setAttribute("href", "auth.html");
      }
    });

    document.querySelectorAll("[data-auth-visible]").forEach((node) => {
      const mode = node.dataset.authVisible;
      node.hidden = (mode === "signed-in" && !user) || (mode === "signed-out" && user);
    });
  }

  function setupAuthForms() {
    const form = document.querySelector("[data-auth-form]");
    if (!form || !client) return;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const submitter = event.submitter;
      const action = submitter?.dataset.authAction || "signin";
      const formData = new FormData(form);
      const email = String(formData.get("email") || "").trim();
      const password = String(formData.get("password") || "");

      setMessage("正在连接身份服务...", "info");

      try {
        let result;
        if (action === "signup") {
          result = await client.auth.signUp({ email, password });
        } else if (action === "magic") {
          result = await client.auth.signInWithOtp({
            email,
            options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` }
          });
        } else {
          result = await client.auth.signInWithPassword({ email, password });
        }

        if (result.error) throw result.error;

        if (action === "magic" || (action === "signup" && !result.data.session)) {
          setMessage("已发送确认邮件，请检查邮箱完成登录。", "success");
          return;
        }

        window.location.href = getRedirectTarget();
      } catch (error) {
        setMessage(error.message || "登录失败，请检查账号信息。", "error");
      }
    });
  }

  function setupSignOut() {
    document.querySelectorAll("[data-sign-out]").forEach((button) => {
      button.addEventListener("click", () => auth.signOut());
    });
  }

  async function initAuth() {
    showConfigState();
    setupAuthForms();
    setupSignOut();
    await protectRoute();
    await hydrateAuthUI();

    if (client) {
      client.auth.onAuthStateChange(() => {
        hydrateAuthUI();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAuth);
  } else {
    initAuth();
  }
})();
