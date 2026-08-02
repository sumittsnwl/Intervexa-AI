import axios from "axios";
import { auth } from "./firebase";

// Setup base axios client pointing to FastAPI endpoints
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1",
  headers: {
    "Content-Type": "application/json",
  }
});

// Axios Request Interceptor to inject the active user's JWT
api.interceptors.request.use(
  async (config) => {
    const user = auth.currentUser;
    if (user) {
      try {
        // Request fresh ID token from Firebase
        const token = await user.getIdToken();
        config.headers.Authorization = `Bearer ${token}`;
      } catch (error) {
        console.error("Failed to fetch Firebase auth token", error);
      }
    } else {
      // Only attach a token that was actually issued by a real (or, in local
      // dev, deliberately-chosen sandbox) sign-in. We no longer fabricate a
      // bearer token just because no session exists -- that was the client
      // half of the "anyone can log in" bug.
      const storedToken = localStorage.getItem("token");
      if (storedToken) {
        config.headers.Authorization = `Bearer ${storedToken}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default api;
