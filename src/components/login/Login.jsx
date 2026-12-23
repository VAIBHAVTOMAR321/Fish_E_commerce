import React, { useContext, useState } from "react";
import { Eye, EyeOff, LockKeyhole, Phone, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { apiClient, setAccessToken } from "../../api";
import { AuthContext } from "../../auth_contax/AuthContax.jsx";
import "./Login.css";

// Role values must match the backend `role` field exactly.
const roles = [
  { value: "", label: "Select Role" },
  // { value: "farmer", label: "Farmer & Vendor" },
  { value: "inventory", label: "Inventory Manager (Warehouse)" },
  // { value: "district-admin", label: "District Admin" },
  { value: "delivery", label: "Delivery" },
  { value: "admin", label: "Technical Login" },
  { value: "fish-buyer", label: "Fish Buyer" },
];

// Redirect by the role returned in the login response.
// district-admin has no dedicated dashboard yet, so it uses the admin
// dashboard; delivery uses the existing deliveries workspace.
const ROLE_REDIRECTS = {
  admin: "/AdminDashBoard",
  "district-admin": "/DistrictDashBoard",
  farmer: "/FarmarDashBoard",
  inventory: "/InventoryDashBoard",
  delivery: "/DeliveryOrders",
  "fish-buyer": "/FishBuyerDashBoard",
};

// Accept the old frontend values (e.g. from Navbar) and map them to backend roles.
const LEGACY_ROLE_VALUES = {
  "farmer-vendor": "farmer",
  buyer: "fish-buyer",
};

const toBackendRole = (value) => LEGACY_ROLE_VALUES[value] || value;

export default function Login({ initialRole = "farmer", onSuccess }) {
  const navigate = useNavigate();
  const auth = useContext(AuthContext);
  const [role, setRole] = useState(() => {
    const initial = toBackendRole(initialRole);
    return roles.some((item) => item.value === initial) ? initial : "farmer";
  });
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitLogin = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    setError("");
    setIsSubmitting(true);

    try {
      const response = await apiClient.post("login/", {
        email_or_phone: emailOrPhone.trim(),
        password,
        role,
      });

      const data = response.data || {};

      if (data.success === false) {
        setError(
          data.message ||
            data.detail ||
            data.error ||
            "Login failed. Please check your details and try again.",
        );
        return;
      }

      setAccessToken(
        data.access_token ||
          data.access ||
          data.token ||
          data.data?.access_token ||
          data.data?.access ||
          data.data?.token
      );

      const returnedRole = toBackendRole(data.role || role);
      const user = {
        name: data.username || "",
        username: data.username || "",
        role: returnedRole,
        unique_id: data.unique_id || "",
        email_or_phone: emailOrPhone.trim(),
      };
      if (auth?.login) {
        auth.login(user);
      }

      if (onSuccess) onSuccess(user);
      navigate(ROLE_REDIRECTS[returnedRole] || "/");
    } catch (loginError) {
      const data = loginError.response?.data;
      setError(
        data?.message ||
          data?.detail ||
          data?.error ||
          "Unable to connect to the server. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="login-form" onSubmit={submitLogin}>
      <label className="login-field" htmlFor="login-role">
        <span>Login as</span>
        <div className="login-input">
          <UserRound size={16} aria-hidden="true" />
          <select
            id="login-role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            disabled={isSubmitting}
          >
            {roles.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </label>
      <label className="login-field" htmlFor="login-email-or-phone">
        <span>Email or phone number</span>
        <div className="login-input">
          <Phone size={16} aria-hidden="true" />
          <input
            id="login-email-or-phone"
            name="email_or_phone"
            type="text"
            inputMode="tel"
            placeholder="Enter your email or phone number"
            value={emailOrPhone}
            onChange={(event) => setEmailOrPhone(event.target.value)}
            disabled={isSubmitting}
            required
          />
        </div>
      </label>
      <label className="login-field" htmlFor="login-password">
        <span>Password</span>
        <div className="login-input">
          <LockKeyhole size={16} aria-hidden="true" />
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={isSubmitting}
            required
          />
          <button
            type="button"
            className="login-password-toggle"
            onClick={() => setShowPassword((visible) => !visible)}
            disabled={isSubmitting}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            title={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff size={16} aria-hidden="true" />
            ) : (
              <Eye size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </label>
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
      <button className="login-submit" type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
