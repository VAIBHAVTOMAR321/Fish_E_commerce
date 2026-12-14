import React, { useState } from "react";
import { LockKeyhole, Phone, UserRound } from "lucide-react";
import "./Login.css";

const roles = [
  { value: "farmer", label: "Farmer" },
  { value: "inventory", label: "Inventory Manager (Warehouse)" },
  { value: "district-admin", label: "District Admin" },
  { value: "delivery", label: "Delivery" },
  { value: "vendor", label: "Vendor" },
  { value: "admin", label: "Admin (Overall Access)" },
  { value: "buyer", label: "Fish Buyer" },
];

export default function Login({ initialRole = "farmer" }) {
  const [role, setRole] = useState(
    roles.some((item) => item.value === initialRole) ? initialRole : "farmer",
  );

  return (
    <form className="login-form" onSubmit={(event) => event.preventDefault()}>
      <label className="login-field" htmlFor="login-role">
        <span>Login as</span>
        <div className="login-input">
          <UserRound size={16} aria-hidden="true" />
          <select
            id="login-role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            {roles.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </label>
      <label className="login-field" htmlFor="login-phone">
        <span>Phone number</span>
        <div className="login-input">
          <Phone size={16} aria-hidden="true" />
          <input
            id="login-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Enter your phone number"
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
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
          />
        </div>
      </label>
      <button className="login-submit" type="submit">
        Sign in
      </button>
    </form>
  );
}