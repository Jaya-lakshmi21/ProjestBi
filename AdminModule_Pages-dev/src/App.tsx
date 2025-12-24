import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from '@/context/AppContext';
import { AuthProvider } from '@/components/auth/LocalAuthWrapper';
// import ProtectedRoute from '@/components/auth/LocalProtectedRoute';
import AppLayout from '@/components/AppLayout';
import Login from '@/pages/SubLogin';
import ConsumerDashboard from '@/pages/ConsumerDashboard';
import AssetManagement from '@/pages/AssetManagement';
import DataLogger from '@/pages/DataLogger';
import MetersList from '@/pages/MetersList';
import MeterDetails from '@/pages/MeterDetails';
import Prepaid from '@/pages/Prepaid';
import Postpaid from '@/pages/Postpaid';
import Tickets from '@/pages/Tickets';
import TicketView from '@/pages/TicketView';
import AddTicket from '@/pages/AddTicket';
import Users from '@/pages/Users';
import UserDetail from '@/pages/UserDetail';
import AddUser from '@/pages/AddUser';
import AddConsumer from '@/pages/AddConsumer';
import RoleManagement from '@/pages/RoleManagement';
const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/*"
              element={
                // <ProtectedRoute>
                  <AppLayout>
                    <Suspense fallback={<div className="flex items-center justify-center h-screen">Loading...</div>}>
                      <Routes>
                        <Route path="/" element={<ConsumerDashboard />} />
              <Route path="/asset-management" element={<AssetManagement />} />
              <Route path="/data-logger" element={<DataLogger />} />
              <Route path="/meters" element={<MetersList />} />
              <Route path="/meter-details/:meterId" element={<MeterDetails />} />
              <Route path="/bills/prepaid" element={<Prepaid />} />
              <Route path="/bills/postpaid" element={<Postpaid />} />
              <Route path="/tickets" element={<Tickets />} />
              <Route path="/tickets/:ticketNumber" element={<TicketView />} />
              <Route path="/add-ticket" element={<AddTicket />} />
              <Route path="/users" element={<Users />} />
              <Route path="/users/:userId" element={<UserDetail />} />
              <Route path="/add-user" element={<AddUser />} />
              <Route path="/add-consumer" element={<AddConsumer />} />
              <Route path="/role-management" element={<RoleManagement />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                      </Routes>
                    </Suspense>
                  </AppLayout>
                // </ProtectedRoute>
              }
            />
          </Routes>
        </Router>
      </AppProvider>
    </AuthProvider>
  );
};
export default App;