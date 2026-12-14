import { Routes } from '@angular/router';
import { JolpicaDriverProfileRepository } from './data/jolpica-driver-profile.repository';
import { DriverProfileRepository } from './domain/driver-profile.repository';

export const DRIVERS_ROUTES: Routes = [
  {
    path: '',
    providers: [{ provide: DriverProfileRepository, useClass: JolpicaDriverProfileRepository }],
    children: [
      {
        path: '',
        loadComponent: () => import('./presentation/drivers-page').then((m) => m.DriversPage),
      },
      {
        path: ':id',
        loadComponent: () =>
          import('./presentation/driver-profile/driver-profile-page').then(
            (m) => m.DriverProfilePage,
          ),
      },
    ],
  },
];
