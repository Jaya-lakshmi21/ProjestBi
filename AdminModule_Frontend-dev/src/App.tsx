import { AppProvider } from '@context/AppContext';
import { AuthProvider } from '@context/AuthContext';
import { FilterStyleProvider } from '@contexts/FilterStyleContext';
import { ReduxContextBridge } from '@contexts/ReduxContextBridge';
import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store';
import MainLayout from '@components/layout/MainLayout';
import AppManagement from '@pages/Apps_module/AppManagement';
import Login from '@pages/Login';
import SuperAdminDashboard from '@pages/SuperAdminDashboard';
import Applications from '@pages/Applications';
import Modules from '@pages/Modules';
import IssuesList from '@pages/MaintenanceApplication/IssuesList';
import PendingIssues from '@pages/MaintenanceApplication/PendingIssues';
import ResolvedIssues from '@pages/MaintenanceApplication/ResolvedIssues';
import MeterIssueDetail from '@pages/MaintenanceApplication/MeterIssueDetail';
import DisconnectedModems from '@pages/MaintenanceApplication/DisconnectedModems';
import IssueStatusBoard from '@pages/MaintenanceApplication/IssueStatusBoard';
import FieldOfficerDetail from '@pages/MaintenanceApplication/FieldOfficerDetail';
import FieldOfficersList from '@pages/MaintenanceApplication/FieldOfficersList';
import Users from '@pages/Users';
import Tickets from '@pages/Tickets';
import MaintenanceApplication from '@pages/MaintenanceApplication';

const App: React.FC = () => {
  return (
    <Provider store={store}>
      <AppProvider>
        <AuthProvider>
          <FilterStyleProvider initialStyle='BRAND_GREEN'>
            <ReduxContextBridge>
              <BrowserRouter basename='/admin'>
                <Routes>
                  <Route path='/login' element={<Login />} />
                  <Route element={<MainLayout />}>
                    <Route path='/' element={<SuperAdminDashboard />} />
                    <Route path='/superadmin' element={<SuperAdminDashboard />} />
                    <Route path='/applications' element={<Applications />} />
                    <Route path='/apps' element={<AppManagement />} />
                    <Route path='/modules' element={<Modules />} />
                    <Route path='/maintenance-application' element={<IssuesList />} />
                    {/* Specific routes for meters and modems must come before the generic :assetType route */}
                    <Route
                      path='/maintenance-application/meters'
                      element={<MaintenanceApplication />}
                    />
                    <Route
                      path='/maintenance-application/modems'
                      element={<MaintenanceApplication />}
                    />
                    <Route path='/maintenance-application/:assetType' element={<IssuesList />} />
                    <Route path='/maintenance-application/issues_list' element={<IssuesList />} />
                    <Route
                      path='/maintenance-application/:assetType/issues_list'
                      element={<IssuesList />}
                    />
                    <Route
                      path='/maintenance-application/issues/:assetId'
                      element={<MeterIssueDetail />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/issues/:assetId'
                      element={<MeterIssueDetail />}
                    />
                    <Route
                      path='/maintenance-application/issue-status'
                      element={<IssueStatusBoard />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/issue-status'
                      element={<IssueStatusBoard />}
                    />
                    <Route
                      path='/maintenance-application/field-officers'
                      element={<FieldOfficersList />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/field-officers'
                      element={<FieldOfficersList />}
                    />
                    <Route
                      path='/maintenance-application/officer/:officerId'
                      element={<FieldOfficerDetail />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/officer/:officerId'
                      element={<FieldOfficerDetail />}
                    />
                    <Route
                      path='/maintenance-application/pending-issues'
                      element={<PendingIssues />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/pending-issues'
                      element={<PendingIssues />}
                    />
                    <Route
                      path='/maintenance-application/pending-issues/:issueId'
                      element={<PendingIssues />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/pending-issues/:issueId'
                      element={<PendingIssues />}
                    />
                    <Route
                      path='/maintenance-application/resolved-issues'
                      element={<ResolvedIssues />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/resolved-issues'
                      element={<ResolvedIssues />}
                    />
                    <Route
                      path='/maintenance-application/resolved-issues/:issueId'
                      element={<ResolvedIssues />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/resolved-issues/:issueId'
                      element={<ResolvedIssues />}
                    />
                    <Route
                      path='/maintenance-application/disconnected-modems'
                      element={<DisconnectedModems />}
                    />
                    <Route
                      path='/maintenance-application/disconnected-modems/:deviceId'
                      element={<DisconnectedModems />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/disconnected-devices'
                      element={<DisconnectedModems />}
                    />
                    <Route
                      path='/maintenance-application/:assetType/disconnected-devices/:deviceId'
                      element={<DisconnectedModems />}
                    />
                    <Route path='/users' element={<Users />} />
                    <Route path='/users/:id' element={<Users />} />
                    <Route path='/tickets' element={<Tickets />} />
                    <Route path='/tickets/:ticketId' element={<Tickets />} />
                  </Route>
                </Routes>
              </BrowserRouter>
            </ReduxContextBridge>
          </FilterStyleProvider>
        </AuthProvider>
      </AppProvider>
    </Provider>
  );
};

export default App;
