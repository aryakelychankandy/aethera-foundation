import { Route, Routes } from 'react-router-dom';
import { AdminLayout, PublicLayout, RequireAuth, ScrollTop } from './components/Layouts.jsx';
import Landing from './pages/Landing.jsx';
import Explore from './pages/Explore.jsx';
import CauseDetail from './pages/CauseDetail.jsx';
import BeneficiaryDetail from './pages/BeneficiaryDetail.jsx';
import Auth from './pages/Auth.jsx';
import Donate from './pages/Donate.jsx';
import Dashboard from './pages/Dashboard.jsx';
import DonationDetail from './pages/DonationDetail.jsx';
import Certificate from './pages/Certificate.jsx';
import Verify from './pages/Verify.jsx';
import Track from './pages/Track.jsx';
import Transparency from './pages/Transparency.jsx';
import NotFound from './pages/NotFound.jsx';
import AdminOverview from './pages/admin/AdminOverview.jsx';
import AdminBeneficiaries from './pages/admin/AdminBeneficiaries.jsx';
import AdminCauses from './pages/admin/AdminCauses.jsx';
import AdminDonations from './pages/admin/AdminDonations.jsx';
import AdminUtilization from './pages/admin/AdminUtilization.jsx';
import AdminApprovals from './pages/admin/AdminApprovals.jsx';
import AdminMilestones from './pages/admin/AdminMilestones.jsx';
import AdminDeliveries from './pages/admin/AdminDeliveries.jsx';
import AdminDonors from './pages/admin/AdminDonors.jsx';
import AdminLedger from './pages/admin/AdminLedger.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<><ScrollTop /><Landing /></>} />

      <Route element={<PublicLayout />}>
        <Route path="/causes" element={<Explore kind="causes" />} />
        <Route path="/causes/:id" element={<CauseDetail />} />
        <Route path="/beneficiaries" element={<Explore kind="beneficiaries" />} />
        <Route path="/beneficiaries/:id" element={<BeneficiaryDetail />} />
        <Route path="/transparency" element={<Transparency />} />
        <Route path="/verify" element={<Verify />} />
        <Route path="/verify/:code" element={<Verify />} />
        <Route path="/track/:code" element={<Track />} />
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/signup" element={<Auth mode="signup" />} />
        <Route path="/donate" element={<RequireAuth><Donate /></RequireAuth>} />
        <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/dashboard/donations/:id" element={<RequireAuth><DonationDetail /></RequireAuth>} />
        <Route path="/certificate/:id" element={<RequireAuth><Certificate /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="/admin" element={<RequireAuth admin><AdminLayout /></RequireAuth>}>
        <Route index element={<AdminOverview />} />
        <Route path="donations" element={<AdminDonations />} />
        <Route path="beneficiaries" element={<AdminBeneficiaries />} />
        <Route path="causes" element={<AdminCauses />} />
        <Route path="utilization" element={<AdminUtilization />} />
        <Route path="approvals" element={<AdminApprovals />} />
        <Route path="milestones" element={<AdminMilestones />} />
        <Route path="deliveries" element={<AdminDeliveries />} />
        <Route path="donors" element={<AdminDonors />} />
        <Route path="ledger" element={<AdminLedger />} />
      </Route>
    </Routes>
  );
}
