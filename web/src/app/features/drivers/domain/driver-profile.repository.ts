import { Observable } from 'rxjs';
import { CareerResult, DriverInfo, SeasonStanding, SprintPoints } from './driver-profile';

/** Source of the data of one driver's career. Implementations live in the data layer. */
export abstract class DriverProfileRepository {
  /** Who the driver is, or `null` when the data service does not know that driver. */
  abstract getInfo(driverId: string): Observable<DriverInfo | null>;

  /** How the driver finished every season of the championship, oldest first. */
  abstract getSeasons(driverId: string): Observable<readonly SeasonStanding[]>;

  /** The result of the driver in every race he took part in, oldest first. */
  abstract getCareer(driverId: string): Observable<readonly CareerResult[]>;

  /**
   * The points the driver scored in each sprint, oldest first. Empty for a driver who never took
   * part in one, as there were none before 2021.
   */
  abstract getSprints(driverId: string): Observable<readonly SprintPoints[]>;
}
