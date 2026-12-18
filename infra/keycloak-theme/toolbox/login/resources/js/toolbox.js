addEventListener("DOMContentLoaded", () => {
  const redirect = new URLSearchParams(location.search).get("redirect_uri");
  if (redirect) sessionStorage.setItem("toolbox-site", new URL(redirect).origin);
  const site = sessionStorage.getItem("toolbox-site");
  const form = document.querySelector("#kc-form-login");
  if (!site || !form) return;
  const line = document.createElement("p");
  line.className = "toolbox-register";
  line.append("Нет аккаунта? ");
  const link = document.createElement("a");
  link.href = site + "/register";
  link.textContent = "Зарегистрироваться";
  line.append(link);
  form.after(line);
});
