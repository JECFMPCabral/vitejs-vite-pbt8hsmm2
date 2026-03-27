// src/pages/AdminHome.tsx
import Dashboard from "../components/Dashboard";

export default function AdminHome() {
  return <Dashboard unread={0} onReadAll={() => {}} />;
}
