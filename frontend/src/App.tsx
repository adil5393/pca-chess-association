import { Navigate, Route, Routes } from "react-router-dom";
import { PortalLayout } from "@/components/PortalLayout";
import { AuthLayout, PublicLayout } from "@/components/PublicLayout";
import { RequireRole } from "@/components/RequireRole";
import Home from "@/pages/public/Home";
import Register from "@/pages/public/Register";
import Login from "@/pages/auth/Login";
import Registered from "@/pages/auth/Registered";
import ResetPassword from "@/pages/auth/ResetPassword";
import SchoolDashboard from "@/pages/school/Dashboard";
import SchoolPlayers from "@/pages/school/Players";
import AddPlayers from "@/pages/school/AddPlayers";
import PlayerForm from "@/pages/school/PlayerForm";
import SchoolProfile from "@/pages/school/Profile";
import AdminOverview from "@/pages/admin/Overview";
import AdminApprovals from "@/pages/admin/Approvals";
import AdminSchools from "@/pages/admin/Schools";
import AdminSchoolDetail from "@/pages/admin/SchoolDetail";
import AdminUsers from "@/pages/admin/Users";
import AdminSettings from "@/pages/admin/Settings";
import AdminNotifications from "@/pages/admin/Notifications";
import { STAFF_ROLES } from "@/lib/types";
import AdminPlayers from "@/pages/admin/Players";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
      </Route>
      <Route element={<AuthLayout aside={{ to: "/login", label: "Already registered? Sign in" }} />}>
        <Route path="/register" element={<Register />} />
        <Route path="/registered" element={<Registered />} />
      </Route>
      <Route element={<AuthLayout aside={{ to: "/register", label: "Register a school" }} />}>
        <Route path="/login" element={<Login />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      <Route element={<RequireRole roles={["school"]} />}>
        <Route element={<PortalLayout variant="school" />}>
          <Route path="/school" element={<SchoolDashboard />} />
          <Route path="/school/players" element={<SchoolPlayers />} />
          <Route path="/school/players/new" element={<AddPlayers />} />
          <Route path="/school/players/:id" element={<PlayerForm />} />
          <Route path="/school/profile" element={<SchoolProfile />} />
        </Route>
      </Route>

      <Route element={<RequireRole roles={STAFF_ROLES} />}>
        <Route element={<PortalLayout variant="admin" />}>
          <Route path="/admin" element={<AdminOverview />} />
          <Route path="/admin/approvals" element={<AdminApprovals />} />
          <Route path="/admin/schools" element={<AdminSchools />} />
          <Route path="/admin/schools/:id" element={<AdminSchoolDetail />} />
          <Route path="/admin/players" element={<AdminPlayers />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
          <Route path="/admin/notifications" element={<AdminNotifications />} />
          <Route element={<RequireRole roles={["admin"]} />}>
            <Route path="/admin/users" element={<AdminUsers />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
