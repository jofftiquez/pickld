import CoreLocation
import ExpoModulesCore
import MapKit

// Places near a point for the Place sticker's "Places near you" (FR-CAP-05): Apple Maps' on-device points of
// interest search (free, no key). Only the name the user picks goes on the sticker; the coordinates stay here.
public class PickldPlacesModule: Module {
  // Kept while iOS shows the precise location prompt, so its answer has somewhere to go.
  private var manager: CLLocationManager?

  public func definition() -> ModuleDefinition {
    Name("PickldPlaces")

    // Places within `radius` metres of the point, nearest first, at most 12. Kinds nobody tags a moment with
    // (cash machines, parking, police, hospitals) are left out.
    AsyncFunction("nearby") { (latitude: Double, longitude: Double, radius: Double, promise: Promise) in
      DispatchQueue.main.async {
        let center = CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
        let request = MKLocalPointsOfInterestRequest(center: center, radius: radius)
        request.pointOfInterestFilter = MKPointOfInterestFilter(excluding: [
          .atm, .bank, .carRental, .evCharger, .fireStation, .gasStation, .hospital, .parking, .pharmacy,
          .police, .postOffice, .publicTransport, .restroom,
        ])
        MKLocalSearch(request: request).start { response, error in
          if let error = error as NSError? {
            // No places at all is an answer, not a failure.
            if error.domain == MKErrorDomain && error.code == Int(MKError.placemarkNotFound.rawValue) {
              promise.resolve([])
            } else {
              promise.reject("E_PLACES", error.localizedDescription)
            }
            return
          }
          let here = CLLocation(latitude: latitude, longitude: longitude)
          let places: [[String: Any]] = (response?.mapItems ?? []).compactMap { item in
            guard let name = item.name?.trimmingCharacters(in: .whitespaces), !name.isEmpty else { return nil }
            let mark = item.placemark
            let distance = mark.location.map { here.distance(from: $0) } ?? radius
            return ["name": name, "area": mark.subLocality ?? mark.locality ?? "", "distance": distance]
          }
          let sorted = places.sorted { ($0["distance"] as? Double ?? 0) < ($1["distance"] as? Double ?? 0) }
          promise.resolve(Array(sorted.prefix(12)))
        }
      }
    }

    // True once Pickld may read a precise fix: asks iOS for precise location for this use only (the purpose
    // string expo-location's plugin writes) when Precise Location is off for Pickld.
    AsyncFunction("requestPreciseLocation") { (promise: Promise) in
      DispatchQueue.main.async {
        let manager = CLLocationManager()
        if manager.accuracyAuthorization == .fullAccuracy {
          promise.resolve(true)
          return
        }
        self.manager = manager
        manager.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "ExpoLocationFullAccuracy") { _ in
          promise.resolve(manager.accuracyAuthorization == .fullAccuracy)
          self.manager = nil
        }
      }
    }
  }
}
