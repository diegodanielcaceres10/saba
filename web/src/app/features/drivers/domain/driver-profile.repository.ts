import { Observable } from 'rxjs';
import { CareerResult, DriverInfo, SeasonStanding } from './driver-profile';

/** Source of the data of one driver's career. Implementations live in the data layer. */
export abstract class DriverProfileRepository {
  /** Who the driver is, or `null` when the data service does not know that driver. */
  abstract getInfo(driverId: string): Observable<DriverInfo | null>;

  /** How the driver finished every season of the championship, oldest first. */
  abstract getSeasons(driverId: string): Observable<readonly SeasonStanding[]>;

  /** The result of the driver in every race he took part in, oldest first. */
  abstract getCareer(driverId: string): Observable<readonly CareerResult[]>;
}
