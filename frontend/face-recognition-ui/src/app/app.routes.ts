import { Routes } from '@angular/router';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { HistoryComponent } from './pages/history/history.component';
import { LiveRecognitionComponent } from './pages/live-recognition/live-recognition.component';
import { RegistrationComponent } from './pages/registration/registration.component';
import { SettingsComponent } from './pages/settings/settings.component';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', component: DashboardComponent, title: 'Dashboard | FaceSphere AI' },
  { path: 'register', component: RegistrationComponent, title: 'Face Registration | FaceSphere AI' },
  { path: 'live', component: LiveRecognitionComponent, title: 'Live Recognition | FaceSphere AI' },
  { path: 'history', component: HistoryComponent, title: 'Recognition History | FaceSphere AI' },
  { path: 'settings', component: SettingsComponent, title: 'Settings | FaceSphere AI' },
  { path: '**', redirectTo: 'dashboard' }
];
