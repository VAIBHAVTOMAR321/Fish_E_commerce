const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "https://mahadevaaya.com/fisheriesecommerce/fisheriesecommerce_bakend/api"
).replace(/\/+$/, "");

export const CSRF_TOKEN = "Qlov9t6OyUVgmD6P4Wwi23KU9cNegAXi";

export const apiUrl = (path = "") => {
  const cleanPath = String(path).replace(/^\/+/, "");
  return cleanPath ? `${API_BASE_URL}/${cleanPath}` : API_BASE_URL;
};

export const getCookie = (name) => {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

export const getCsrfToken = () => getCookie("csrftoken") || CSRF_TOKEN;
