
export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Encaminhar para a página de autenticação do PlayerBoost.
export const startLogin = (): void => {
  window.location.href = "/login";
};
